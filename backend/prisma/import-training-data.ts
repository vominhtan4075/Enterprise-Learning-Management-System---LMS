/**
 * One-off test dataset for Azure Staging. Run inside the built backend during maintenance.
 * npx tsx prisma/import-training-data.ts                              (check files only)
 * npx tsx prisma/import-training-data.ts --confirm-reset=postgres:5432/corporate_lms
 * npx tsx prisma/import-training-data.ts --top-up=localhost:5432/corporate_lms
 * npx tsx prisma/import-training-data.ts --ai-only                     (resume, no reset)
 * --top-up only adds missing demo learners and their training on an existing bank.
 * --confirm-reset replaces training results and the catalog with four learner departments.
 * New accounts use SEED_DEMO_PASSWORD if supplied, otherwise random passwords.
 * Admin, HR and Trainer accounts keep their roles and have no department.
 * Do not include it in startup, migrations or regular CD.
 */
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { fakerVI } from '@faker-js/faker';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import { ConfigService } from '@nestjs/config';
import ExcelJS from 'exceljs';
import { Redis } from 'ioredis';
import { extractText } from 'unpdf';
import { setTimeout as delay } from 'node:timers/promises';
import type { Prisma } from '../src/generated/prisma/client.js';
import type { PrismaService as Database } from '../src/prisma.service.js';
import type { QuizSnapshot } from '../src/quiz/quiz.service.js';

// Docker runner contains dist and prisma, but not the application TypeScript sources.
const { PositionLevel } =
  require('../dist/generated/prisma/client.js') as typeof import('../src/generated/prisma/client.js');
const { PrismaService } = require('../dist/prisma.service.js') as typeof import('../src/prisma.service.js');
const { QuizService } = require('../dist/quiz/quiz.service.js') as typeof import('../src/quiz/quiz.service.js');
const { COURSE_SKILLS, COMPETENCY_CACHE_PREFIX } =
  require('../dist/competency/competency.constants.js') as typeof import('../src/competency/competency.constants.js');
const { CompetencyService } =
  require('../dist/competency/competency.service.js') as typeof import('../src/competency/competency.service.js');
const { GeminiProvider, EMBEDDING_DIMENSION, normalizeL2Vector } =
  require('../dist/ai/gemini.provider.js') as typeof import('../src/ai/gemini.provider.js');
const { RagIngestionService } =
  require('../dist/ai/rag-ingestion.service.js') as typeof import('../src/ai/rag-ingestion.service.js');
const { CoursesService } =
  require('../dist/courses/courses.service.js') as typeof import('../src/courses/courses.service.js');
const { RedisService } =
  require('../dist/common/redis/redis.service.js') as typeof import('../src/common/redis/redis.service.js');
const { validatePathStructure } =
  require('../dist/learning-paths/path-structure.validator.js') as typeof import('../src/learning-paths/path-structure.validator.js');
const { requiredLessons } =
  require('../dist/progress/unlock-engine.js') as typeof import('../src/progress/unlock-engine.js');
const { calculateProgressPercentage, computeEffectiveStatus } =
  require('../dist/enrollments/enrollment.helpers.js') as typeof import('../src/enrollments/enrollment.helpers.js');

const uploads = resolve(process.env.UPLOAD_DIR || './uploads');
const db = new PrismaService();

function rows(book: ExcelJS.Workbook, name: string) {
  const sheet = book.getWorksheet(name);
  assert(sheet && sheet.actualRowCount > 1, 'Thiếu dữ liệu sheet ' + name);
  const records: Record<string, string>[] = [];
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    const record: Record<string, string> = {};
    sheet.getRow(1).eachCell((header, col) => {
      record[header.text.trim()] = row.getCell(col).text.trim();
    });
    assert(record.title, name + ' thiếu tiêu đề ở dòng ' + index);
    records.push(record);
  });
  return records;
}

function positive(value: string) {
  assert(Number.isSafeInteger(+value) && +value > 0, 'Số nguyên không hợp lệ: ' + value);
  return +value;
}

function bool(value: string) {
  assert(['true', 'false'].includes(value.toLowerCase()), 'Boolean không hợp lệ: ' + value);
  return value.toLowerCase() === 'true';
}

// Read all 92 source files before writes. QuizService validates answers inside the DB transaction.
async function readBank() {
  const root = await realpath('prisma/content-bank');
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(join(root, '00-master-metadata/LMS_Content_Master.xlsx'));

  const courses = rows(book, 'Courses').map((c) => {
    assert(
      c.code && c.ownerTrainerCode && COURSE_SKILLS.some((s) => s === c.skillName),
      'Khóa học không hợp lệ: ' + c.code,
    );
    return {
      id: randomUUID(),
      code: c.code,
      title: c.title,
      description: c.description,
      skillName: c.skillName,
      estimatedHours: positive(c.estimatedHours),
      isPublished: bool(c.isPublished),
      owner: c.ownerTrainerCode,
    };
  });
  function course(code: string) {
    const c = courses.find((x) => x.code === code);
    assert(c, 'Không có khóa học ' + code);
    return c;
  }
  const modules = rows(book, 'Modules').map((m) => ({
    id: randomUUID(),
    courseId: course(m.courseCode).id,
    title: m.title,
    description: m.description,
    moduleOrder: positive(m.moduleOrder),
    dayStart: positive(m.dayStart),
    dayEnd: positive(m.dayEnd),
  }));
  const lessons: Prisma.LessonCreateManyInput[] = [];
  const quizzes: Prisma.QuizCreateManyInput[] = [];
  const sheets: {
    id: string;
    buffer: Buffer;
    originalname: string;
    count: number;
  }[] = [];
  const files = new Map<
    string,
    {
      id: string;
      owner: string;
      bytes: Buffer;
      originalName: string;
      checksum: string;
    }
  >();
  for (const row of rows(book, 'Lessons_And_Quizzes')) {
    const c = course(row.courseCode);
    const mod = modules.find((m) => m.courseId === c.id && m.moduleOrder === +row.moduleOrder);
    const { relativeFilePath: source, title, contentType } = row;
    assert(
      mod && /^(01-onboarding|02-java|03-react|04-cloud)\//.test(source),
      'Sai học phần hoặc file: ' + source,
    );
    const path = await realpath(join(root, source));
    assert(path.startsWith(root + sep), 'File ngoài Content Bank');
    const bytes = await readFile(path);
    assert(bytes.length, 'File rỗng: ' + source);
    const id = randomUUID();
    const moduleId = mod.id;
    if (row.itemKind === 'QUIZ') {
      assert(contentType === 'QUIZ' && !quizzes.some((q) => q.moduleId === moduleId), source);
      sheets.push({
        id,
        buffer: bytes,
        originalname: basename(path),
        count: positive(row.quizQuestionCount),
      });
      quizzes.push({
        id,
        moduleId,
        title,
        quizType: /^Quiz cuối khóa/i.test(title) ? 'FINAL' : 'MODULE',
        passingScore: positive(row.passingScore),
        timeLimitMin: positive(row.timeLimitMin),
        maxAttempts: positive(row.maxAttempts),
        isPublished: true,
      });
      continue;
    }
    assert(row.itemKind === 'LESSON', source);
    const common = {
      id,
      moduleId,
      title,
      lessonOrder: positive(row.lessonOrder),
      isRequired: bool(row.isRequired),
      durationMinutes: positive(row.durationMinutes),
    };
    if (contentType === 'PDF') {
      const checksum = createHash('sha256').update(bytes).digest('hex');
      const key = checksum + '.pdf';
      if (!files.has(key)) {
        const { text } = await extractText(new Uint8Array(bytes), {
          mergePages: true,
        });
        assert(text.trim(), 'PDF không có văn bản để đồng bộ AI: ' + source);
        files.set(key, {
          id: randomUUID(),
          owner: c.owner,
          bytes,
          originalName: basename(path),
          checksum,
        });
      }
      const fileId = files.get(key)!.id;
      lessons.push({
        ...common,
        contentType,
        fileId,
        contentUrl: '/api/v1/files/' + fileId,
      });
    } else if (contentType === 'VIDEO') {
      const contentUrl = bytes.toString('utf8').trim();
      assert(/^https?:\/\/(?:[\w-]+\.)?(?:youtube\.com|youtu\.be)\/\S+$/i.test(contentUrl), source);
      lessons.push({ ...common, contentType, contentUrl });
    } else {
      const contentText = bytes.toString('utf8');
      assert(contentType === 'MARKDOWN' && contentText.trim(), source);
      lessons.push({
        ...common,
        contentType,
        contentText,
        contentUrl: '/api/v1/lessons/' + id,
      });
    }
  }
  const links: Prisma.PathCourseCreateManyInput[] = [];
  const paths = rows(book, 'Learning_Paths').map((p) => {
    const id = randomUUID();
    const position = Object.values(PositionLevel).find((v) => v === p.targetPosition);
    assert(position && p.code && p.course1, 'Lộ trình không hợp lệ: ' + p.code);
    for (const field of Object.keys(p).filter((k) => /^course\d+$/.test(k) && p[k])) {
      links.push({
        pathId: id,
        courseId: course(p[field]).id,
        stepOrder: positive(field.slice(6)),
      });
    }
    return {
      id,
      code: p.code,
      title: p.title,
      description: p.description,
      targetPosition: position,
      isMandatory: bool(p.isMandatory),
      estimatedDays: positive(p.estimatedDays),
    };
  });
  for (const keys of [
    courses.map((c) => c.code),
    modules.map((m) => m.courseId + ':' + m.moduleOrder),
    lessons.map((l) => l.moduleId + ':' + l.lessonOrder),
    paths.map((p) => p.code),
    links.map((l) => l.pathId + ':' + l.courseId),
  ]) {
    assert(keys.length && new Set(keys).size === keys.length, 'Dữ liệu trùng hoặc trống');
  }
  for (const c of courses)
    assert(
      modules.some((m) => m.courseId === c.id),
      c.code,
    );
  for (const m of modules)
    assert(lessons.some((l) => l.moduleId === m.id) || quizzes.some((q) => q.moduleId === m.id), m.title);
  console.log({
    courses: courses.length,
    modules: modules.length,
    lessons: lessons.length,
    pdfs: files.size,
    quizzes: quizzes.length,
    questions: sheets.reduce((n, s) => n + s.count, 0),
    paths: paths.length,
    links: links.length,
  });
  // This script targets one release. Do not clear staging for a truncated workbook.
  assert.deepEqual(
    [
      courses.length,
      modules.length,
      lessons.length,
      files.size,
      quizzes.length,
      sheets.reduce((n, s) => n + s.count, 0),
      paths.length,
      links.length,
    ],
    [20, 40, 64, 20, 28, 380, 13, 51],
  );
  for (const { name } of teams) {
    for (const position of Object.values(PositionLevel)) {
      const plan = curriculum[name][position];
      for (const code of plan.paths) {
        assert(
          paths.some((p) => p.code === code && p.targetPosition === position),
          'Sai cấp bậc lộ trình ' + code,
        );
      }
      for (const code of plan.courses) assert(course(code).isPublished, 'Khóa chưa xuất bản ' + code);
    }
  }
  return { courses, modules, lessons, files, quizzes, sheets, paths, links };
}

async function invalidate(redis: Redis) {
  for (const pattern of [
    'lms:courses:list:*',
    'lms:structure:*',
    'lms:paths:list*',
    'lms:dash:*',
    'lms:user:*',
    'lms:ai:qvec:*',
    COMPETENCY_CACHE_PREFIX + ':*',
  ]) {
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
      if (keys.length) await redis.del(...keys);
      cursor = next;
    } while (cursor !== '0');
  }
}

const DAY = 86400000;
const now = Date.now();
const catalogDate = new Date(now - 550 * DAY);

async function replaceBank(bank: Awaited<ReturnType<typeof readBank>>) {
  const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
    lazyConnect: true,
    retryStrategy: () => null,
  });
  try {
    await redis.connect();
    await redis.ping();
    const { courses, modules, lessons, quizzes, sheets, files, paths, links } = bank;
    const trainers = await db.user.findMany({
      where: { isActive: true, deletedAt: null, role: { code: 'TRAINER' } },
      select: { id: true, employeeCode: true },
    });
    function trainer(code: string) {
      const user = trainers.find((t) => t.employeeCode === code);
      assert(user, 'Thiếu giảng viên đang hoạt động: ' + code);
      return user.id;
    }
    const courseRows = courses.map(({ owner, ...data }) => ({
      ...data,
      createdAt: catalogDate,
      createdById: trainer(owner),
    }));
    const fileRows = Array.from(files, ([storageKey, { bytes, owner, ...data }]) => ({
      ...data,
      createdAt: catalogDate,
      storageKey,
      sizeBytes: bytes.length,
      uploadedById: trainer(owner),
      mimeType: 'application/pdf',
    }));
    // Only touch LMS PDFs that existed before this run, never purge the volume.
    await mkdir(uploads, { recursive: true });
    const registered = new Set(
      (await db.file.findMany({ select: { storageKey: true } })).map((f) => f.storageKey),
    );
    const obsolete = (await readdir(uploads, { withFileTypes: true })).filter(
      (f) =>
        f.isFile() &&
        /\.pdf$/i.test(f.name) &&
        !files.has(f.name) &&
        (registered.has(f.name) || /^(?:[a-f0-9]{64}|[a-f0-9-]{36})\.pdf$/i.test(f.name)),
    );
    for (const [key, { bytes }] of files) {
      const output = join(uploads, key);
      const temp = output + '.' + randomUUID() + '.tmp';
      try {
        await writeFile(temp, bytes, { flag: 'wx' });
        await rename(temp, output);
      } finally {
        await rm(temp, { force: true });
      }
    }
    await db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;
        // RESTRICT fails on unexpected dependencies. The department changes below
        // share this transaction with the training reset and simulation.
        await tx.$executeRaw`TRUNCATE TABLE
        ai_chat_messages, ai_chat_sessions, document_chunks, notifications,
        user_audit_logs, hrm_sync_logs, competency_matrices, user_progresses,
        quiz_sessions, quiz_attempts, questions, quizzes, lessons, modules,
        course_enrollments, path_enrollments, path_courses, learning_paths,
        courses, files RESTRICT`;
        await tx.course.createMany({ data: courseRows });
        await tx.file.createMany({ data: fileRows });
        await tx.module.createMany({
          data: modules.map((m) => ({ ...m, createdAt: catalogDate })),
        });
        await tx.lesson.createMany({
          data: lessons.map((l) => ({ ...l, createdAt: catalogDate })),
        });
        await tx.quiz.createMany({
          data: quizzes.map((q) => ({ ...q, createdAt: catalogDate })),
        });
        // The public Excel importer opens its own transaction. Route that callback to this
        // transaction so an invalid answer also rolls back the reset and all previous sheets.
        const database = new Proxy(tx, {
          get(target, key) {
            if (key === '$transaction')
              return (fn: (client: Prisma.TransactionClient) => Promise<unknown>) => fn(tx);
            return Reflect.get(target, key);
          },
        }) as Database;
        const importer = new QuizService(database);
        for (const { id, buffer, originalname, count } of sheets) {
          const result = await importer.importQuestionsFromExcel(
            id,
            {
              originalname,
              buffer,
              size: buffer.length,
              mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            },
            'append',
            {
              id: 'system:training-import',
              fullName: 'Nạp Content Bank',
              email: 'training-import@example.invalid',
              role: 'ADMIN',
              department: null,
              position: 'LEAD',
              mustChangePassword: false,
              tokenVersion: 0,
            },
          );
          assert.equal(result.importedCount, count, originalname);
        }
        await tx.learningPath.createMany({
          data: paths.map((p) => ({ ...p, createdAt: catalogDate })),
        });
        await tx.pathCourse.createMany({ data: links });
        await addMissingLearners(tx);
        await generateActivity(tx, database, await allocateDepartments(tx));
      },
      { timeout: 120000 },
    );
    console.log('Đã thay dữ liệu đào tạo. Đang dọn cache và PDF cũ.');
    await invalidate(redis);
    for (const file of obsolete) await rm(join(uploads, file.name), { force: true });
    console.log('Đã xóa ' + obsolete.length + ' PDF cũ.');
  } finally {
    redis.disconnect();
  }
}

// Names and weights apply to this staging dataset. Keep role, position and job title intact.
const teams = [
  { name: 'Backend Development', weight: 56 },
  { name: 'Frontend Development', weight: 44 },
  { name: 'Fullstack Development', weight: 28 },
  { name: 'DevOps & Cloud', weight: 22 },
] as const;
const targetLearners = teams.reduce((sum, t) => sum + t.weight, 0);
type Team = (typeof teams)[number]['name'];
type Rank = keyof typeof PositionLevel;
type Learner = { id: string; team: Team; position: Rank; startDate: Date | null };
type Plan = { paths: string[]; courses: string[] };

// Paths are alternatives at the target rank. Courses supplement the chosen path.
// An empty path list means the bank has no suitable track for this specialty and rank.
const curriculum: Record<Team, Record<Rank, Plan>> = {
  'Backend Development': {
    INTERN: { paths: ['lp-int-01'], courses: ['JAV-L1-01', 'CLD-L1-01'] },
    FRESHER: { paths: ['lp-frs-01', 'lp-frs-04'], courses: ['CLD-L1-01', 'ONB-L1-02', 'ONB-L2-01'] },
    JUNIOR: { paths: ['lp-jun-01', 'lp-jun-03'], courses: ['JAV-L2-01', 'CLD-L2-02', 'ONB-L2-01'] },
    SENIOR: { paths: ['lp-sen-01', 'lp-sen-03'], courses: ['JAV-L2-02', 'CLD-L2-02', 'CLD-L2-01'] },
    LEAD: { paths: ['lp-led-01'], courses: ['JAV-L3-01', 'ONB-L3-01'] },
  },
  'Frontend Development': {
    INTERN: { paths: ['lp-int-01'], courses: ['REA-L1-01', 'CLD-L1-01'] },
    FRESHER: { paths: ['lp-frs-02'], courses: ['ONB-L1-02', 'CLD-L1-01'] },
    JUNIOR: { paths: ['lp-jun-02'], courses: ['REA-L2-01', 'CLD-L1-01'] },
    SENIOR: { paths: ['lp-sen-02'], courses: ['REA-L2-02', 'CLD-L2-02'] },
    LEAD: { paths: [], courses: ['ONB-L4-01', 'REA-L4-01', 'REA-L3-01', 'ONB-L3-01'] },
  },
  'Fullstack Development': {
    INTERN: { paths: ['lp-int-01'], courses: ['JAV-L1-01', 'REA-L1-01'] },
    FRESHER: { paths: ['lp-frs-01', 'lp-frs-02'], courses: ['JAV-L1-01', 'REA-L1-01', 'CLD-L1-01'] },
    JUNIOR: { paths: ['lp-jun-01', 'lp-jun-02'], courses: ['JAV-L2-02', 'REA-L2-02', 'CLD-L2-02'] },
    SENIOR: { paths: ['lp-sen-01', 'lp-sen-02'], courses: ['JAV-L3-01', 'REA-L3-01', 'CLD-L2-02'] },
    LEAD: { paths: ['lp-led-02'], courses: ['JAV-L3-01', 'REA-L3-01'] },
  },
  'DevOps & Cloud': {
    INTERN: { paths: ['lp-int-01'], courses: ['CLD-L1-01'] },
    FRESHER: { paths: ['lp-frs-03'], courses: ['ONB-L1-02', 'CLD-L2-02'] },
    JUNIOR: { paths: [], courses: ['CLD-L2-01', 'CLD-L2-02', 'ONB-L2-01'] },
    SENIOR: { paths: [], courses: ['CLD-L3-01', 'CLD-L2-02', 'ONB-L3-01'] },
    LEAD: { paths: [], courses: ['CLD-L4-01', 'CLD-L3-01', 'ONB-L4-01'] },
  },
};

function preferredTeam(label: string | null): Team | undefined {
  if (!label) return;
  if (/full[ -]?stack/i.test(label)) return 'Fullstack Development';
  if (/devops|cloud|infra|sre/i.test(label)) return 'DevOps & Cloud';
  if (/front[ -]?end|react|mobile/i.test(label)) return 'Frontend Development';
  if (/back[ -]?end|java\b/i.test(label)) return 'Backend Development';
}

async function addMissingLearners(tx: Prisma.TransactionClient): Promise<Learner[]> {
  // Serialize concurrent imports before checking capacity and reserving unique employee codes.
  await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;
  await tx.$executeRaw`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`;
  const role = await tx.role.findUniqueOrThrow({ where: { code: 'EMPLOYEE' } });
  const active = await tx.user.findMany({
    where: {
      roleId: role.id,
      isActive: true,
      deletedAt: null,
      OR: [{ startDate: null }, { startDate: { lte: new Date(now) } }],
    },
    select: { department: true, position: true },
  });
  const missing = targetLearners - active.length;
  console.log('Học viên đang hoạt động:', active.length, '· Cần bổ sung:', Math.max(0, missing));
  if (missing <= 0) return [];

  const existing = await tx.user.findMany({ select: { email: true, employeeCode: true, fullName: true } });
  const codes = new Set(existing.map((u) => u.employeeCode?.toUpperCase()));
  const emails = new Set(existing.map((u) => u.email.toLowerCase()));
  const names = new Set(existing.map((u) => u.fullName));
  await tx.department.createMany({ data: teams.map(({ name }) => ({ name })), skipDuplicates: true });
  const rows: Prisma.UserCreateManyInput[] = [];
  const added: Learner[] = [];
  fakerVI.seed(150);
  let sequence = 0;
  for (let i = 0; i < missing; i++) {
    const gap = (t: (typeof teams)[number]) => t.weight - active.filter((u) => u.department === t.name).length;
    const team = teams.reduce((a, b) => (gap(a) >= gap(b) ? a : b)).name;
    // Balance ranks across the workforce, breaking ties by the specific department.
    const count = (rank: Rank) => active.filter((u) => u.position === rank);
    const position = Object.values(PositionLevel).sort(
      (a, b) =>
        count(a).length - count(b).length ||
        count(a).filter((u) => u.department === team).length -
          count(b).filter((u) => u.department === team).length,
    )[0];
    let employeeCode, email;
    do {
      employeeCode = 'NV' + String(++sequence).padStart(3, '0');
      email = 'demo.' + employeeCode.toLowerCase() + '@example.invalid';
    } while (codes.has(employeeCode) || emails.has(email));
    let fullName;
    do {
      fullName = fakerVI.person.lastName() + ' ' + fakerVI.person.firstName();
    } while (names.has(fullName));
    names.add(fullName);
    const id = randomUUID();
    const startDate = catalogDate;
    const password = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || randomUUID(), 10);
    rows.push({
      id,
      email,
      employeeCode,
      fullName,
      password,
      position,
      startDate,
      createdAt: startDate,
      department: team,
      roleId: role.id,
      isActive: true,
      mustChangePassword: !process.env.SEED_DEMO_PASSWORD,
    });
    active.push({ department: team, position });
    added.push({ id, team, position, startDate });
  }
  const inserted = await tx.user.createMany({ data: rows });
  assert.equal(inserted.count, missing);
  return added;
}

async function allocateDepartments(tx: Prisma.TransactionClient) {
  const users = await tx.user.findMany({
    select: {
      id: true,
      role: { select: { code: true } },
      position: true,
      department: true,
      jobTitle: true,
      startDate: true,
      isActive: true,
      deletedAt: true,
    },
    orderBy: [{ employeeCode: 'asc' }, { id: 'asc' }],
  });
  type User = (typeof users)[number];
  const eligible = (user: User) => user.isActive && !user.deletedAt && (!user.startDate || +user.startDate <= now);
  const employees: (User & { team: Team })[] = [];
  const names = teams.map((t) => t.name);
  const changes = new Map<Team | null, string[]>([...names, null].map((name) => [name, []]));
  function assign(user: User, department: Team | null) {
    if (user.department !== department) changes.get(department)!.push(user.id);
  }
  const learners = users.filter((u) => u.role.code === 'EMPLOYEE');
  for (const u of users) if (u.role.code !== 'EMPLOYEE') assign(u, null);

  // Scale the 56/44/28/22 split if staging already has more than 150 learners.
  const counts = new Map<Team, number>(teams.map((t) => [t.name, 0]));
  let seats = 0;
  for (const position of Object.values(PositionLevel)) {
    const group = learners.filter((u) => eligible(u) && u.position === position);
    const remaining = new Map<Team, number>(teams.map((t) => [t.name, 0]));
    for (let i = 0; i < group.length; i++) {
      seats++;
      const deficit = (t: (typeof teams)[number]) => seats * t.weight - counts.get(t.name)! * targetLearners;
      const team = teams.reduce((a, b) => (deficit(a) >= deficit(b) ? a : b)).name;
      counts.set(team, counts.get(team)! + 1);
      remaining.set(team, remaining.get(team)! + 1);
    }
    // Give specific job titles first choice, then retain matching departments.
    const allocated = new Set<string>();
    for (const preference of [
      (u: User) => preferredTeam(u.jobTitle),
      (u: User) => preferredTeam(u.department),
      () => teams.find((t) => remaining.get(t.name)! > 0)?.name,
    ]) {
      for (const u of group) {
        if (allocated.has(u.id)) continue;
        const team = preference(u);
        if (!team || !remaining.get(team)) continue;
        assign(u, team);
        remaining.set(team, remaining.get(team)! - 1);
        employees.push({ ...u, team });
        allocated.add(u.id);
      }
    }
    assert.equal(allocated.size, group.length);
  }
  // Retain inactive accounts, but never generate learning activity for them.
  for (const u of learners.filter((u) => !eligible(u))) {
    assign(u, preferredTeam(u.jobTitle) ?? preferredTeam(u.department) ?? teams[0].name);
  }
  assert(employees.length, 'Không có học viên đủ điều kiện');
  await tx.department.createMany({ data: names.map((name) => ({ name })), skipDuplicates: true });
  for (const [department, ids] of changes) {
    if (ids.length) await tx.user.updateMany({ where: { id: { in: ids } }, data: { department } });
  }
  await tx.department.deleteMany({ where: { name: { notIn: names }, users: { none: {} } } });
  assert.equal(await tx.department.count(), names.length);
  console.log('Học viên đủ điều kiện theo phòng ban', Object.fromEntries(counts));
  return employees;
}

// Historical imports may predate LMS account creation, but never the employee's start date.
// Keep path steps out of direct assignments to avoid double counting reports or unlocking later steps.
async function generateActivity(tx: Prisma.TransactionClient, database: Database, employees: Learner[]) {
  const courses = await tx.course.findMany({
    orderBy: { code: 'asc' },
    include: {
      modules: {
        orderBy: { moduleOrder: 'asc' },
        include: {
          lessons: {
            orderBy: { lessonOrder: 'asc' },
            select: { id: true, title: true, isRequired: true },
          },
          quiz: {
            include: {
              questions: {
                orderBy: { id: 'asc' },
                select: {
                  id: true,
                  questionText: true,
                  correctAnswer: true,
                  options: true,
                  relatedLesson: { select: { id: true, title: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  type Course = (typeof courses)[number];
  type Quiz = NonNullable<Course['modules'][number]['quiz']>;
  const paths = await tx.learningPath.findMany({
    orderBy: { code: 'asc' },
    include: { pathCourses: { orderBy: { stepOrder: 'asc' } } },
  });
  const tracks = paths.map((p) => {
    const pathCourses = p.pathCourses.map((link) => ({
      ...link,
      course: courses.find((c) => c.id === link.courseId)!,
    }));
    const validation = validatePathStructure({ ...p, pathCourses });
    assert(validation.valid, p.code + ' ' + validation.issues.map((i) => i.message).join(', '));
    return { ...p, steps: pathCourses.map((s) => s.course) };
  });
  const snapshots = new Map<string, { snapshot: QuizSnapshot; versionId: string }>();
  for (const course of courses)
    for (const mod of course.modules) {
      const q = mod.quiz;
      if (!q) continue;
      assert(q.isPublished && q.questions.length && q.timeLimitMin && q.maxAttempts > 0, q.title);
      const raw: QuizSnapshot = {
        title: q.title,
        quizType: q.quizType,
        courseId: course.id,
        moduleId: mod.id,
        passingScore: Number(q.passingScore),
        maxAttempts: q.maxAttempts,
        timeLimitMin: q.timeLimitMin,
        questions: q.questions,
        module: {
          lessons: mod.lessons.slice(0, 1).map(({ id, title }) => ({ id, title })),
        },
      };
      // Match the JSONB key order read from a normal quiz session before computing its version.
      const [{ snapshot }] = await tx.$queryRaw<
        { snapshot: QuizSnapshot }[]
      >`SELECT ${JSON.stringify(raw)}::jsonb AS snapshot`;
      snapshots.set(q.id, {
        snapshot,
        versionId: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'),
      });
    }
  const attempts: Prisma.QuizAttemptCreateManyInput[] = [];
  const progress: Prisma.UserProgressCreateManyInput[] = [];
  const ce: Prisma.CourseEnrollmentCreateManyInput[] = [];
  const pe: Prisma.PathEnrollmentCreateManyInput[] = [];
  // A fixed stream keeps the demo distribution reproducible across environments.
  let seed = 4721;
  function pick(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  }
  function attempt(userId: string, q: Quiz, attemptNumber: number, pass: boolean, submittedAt: Date) {
    const { snapshot, versionId } = snapshots.get(q.id)!;
    const totalQuestions = q.questions.length;
    const minimum = Math.ceil((snapshot.passingScore * totalQuestions) / 100);
    const target = pass ? minimum + pick(totalQuestions - minimum + 1) : Math.max(0, minimum - 1 - pick(3));
    let remaining = target;
    const answers = q.questions.map((question, index) => {
      const correct = pick(totalQuestions - index) < remaining;
      if (correct) remaining--;
      const wrong = (question.options as { key: string }[]).filter((o) => o.key !== question.correctAnswer);
      return {
        questionId: question.id,
        selectedOption: correct ? question.correctAnswer : wrong[pick(wrong.length)].key,
      };
    });
    const correctCount = answers.filter((a, i) => a.selectedOption === q.questions[i].correctAnswer).length;
    const score = (100 * correctCount) / totalQuestions;
    const isPassed = score >= snapshot.passingScore;
    assert.equal(isPassed, pass);
    const limit = q.timeLimitMin! * 60000;
    const startedAt = new Date(+submittedAt - Math.floor((limit * (45 + pick(45))) / 100));
    const id = randomUUID();
    attempts.push({
      id,
      idempotencyKey: id,
      userId,
      quizId: q.id,
      attemptNumber,
      score,
      isPassed,
      answers,
      quizSnapshot: snapshot as unknown as Prisma.InputJsonValue,
      versionId,
      totalQuestions,
      correctCount,
      startedAt,
      expiresAt: new Date(+startedAt + limit),
      submittedAt,
      createdAt: submittedAt,
      status: 'SUBMITTED',
    });
  }
  function simulate(employee: (typeof employees)[number], steps: Course[], days: number, scenario: number) {
    const userId = employee.id;
    const tasks = steps.flatMap((c) =>
      c.modules.flatMap((m) => {
        const items: ({ lessonId: string } | { quiz: Quiz })[] = requiredLessons(m.lessons, !!m.quiz).map((l) => ({
          lessonId: l.id,
        }));
        if (m.quiz) items.push({ quiz: m.quiz });
        return items;
      }),
    );
    const total = tasks.length;
    assert(total);
    // 5 completed, 2 overdue, 2 in progress and 1 not started in each ten assignments.
    const age =
      scenario < 5
        ? days + pick(500)
        : scenario < 7
          ? days + 2 + pick(55)
          : scenario === 7
            ? days - 2
            : scenario === 8
              ? 7
              : 1;
    const createdAt = new Date(Math.max(now - age * DAY, employee.startDate?.getTime() ?? 0));
    const deadline = new Date(+createdAt + days * DAY);
    const span = Math.min(now - +createdAt, days * DAY);
    const completed = scenario < 5 && span >= 3 * DAY;
    const target = completed ? total : scenario === 9 || span < 2 * DAY ? 0 : 1 + pick(total - 1);
    let done = 0;
    let last = createdAt;
    for (const task of tasks) {
      const at = new Date(+createdAt + Math.floor((span * (done + 1)) / (target + 2)));
      if (done === target) {
        if (target && 'quiz' in task) {
          const tries = scenario === 5 ? task.quiz.maxAttempts : 1;
          for (let n = 1; n <= tries; n++)
            attempt(userId, task.quiz, n, false, new Date(+at - (tries - n) * 3600000));
        }
        break;
      }
      if ('lessonId' in task) {
        progress.push({
          userId,
          lessonId: task.lessonId,
          isCompleted: true,
          completedAt: at,
          createdAt: at,
        });
      } else {
        const retry = task.quiz.maxAttempts > 1 && pick(4) === 0;
        if (retry) attempt(userId, task.quiz, 1, false, new Date(+at - 3600000));
        attempt(userId, task.quiz, retry ? 2 : 1, true, at);
      }
      last = at;
      done++;
    }
    const completedAt = done === total ? last : null;
    const status = computeEffectiveStatus(completedAt ? 'COMPLETED' : 'IN_PROGRESS', deadline, new Date(now));
    return {
      userId,
      createdAt,
      deadline,
      status,
      completedAt,
      progressPercentage: calculateProgressPercentage(total, done),
    };
  }
  const rotations = new Map<string, number>();
  for (const [i, employee] of employees.entries()) {
    const { team, position } = employee;
    const plan = curriculum[team][position];
    const key = team + '/' + position;
    const index = rotations.get(key) ?? 0;
    rotations.set(key, index + 1);
    const path = plan.paths.length
      ? tracks.find((p) => p.code === plan.paths[index % plan.paths.length])
      : undefined;
    assert(!plan.paths.length || path, 'Thiếu lộ trình cho ' + key);
    if (path) {
      pe.push({
        ...simulate(employee, path.steps, path.estimatedDays, i % 10),
        pathId: path.id,
      });
    }
    const direct = plan.courses
      .filter((code) => !path?.steps.some((c) => c.code === code))
      .slice(0, path ? 2 : plan.courses.length);
    assert(direct.length, key);
    for (const [j, code] of direct.entries()) {
      const course = courses.find((c) => c.code === code);
      assert(course?.isPublished && !course.deletedAt, 'Thiếu khóa học đang hoạt động: ' + code);
      ce.push({
        ...simulate(employee, [course], 14, (i + 3 + j * 4) % 10),
        courseId: course.id,
        assignedById: course.createdById,
      });
    }
  }
  await tx.pathEnrollment.createMany({ data: pe });
  await tx.courseEnrollment.createMany({ data: ce });
  await tx.userProgress.createMany({ data: progress });
  await tx.quizAttempt.createMany({ data: attempts });
  const scores = await new CompetencyService(database).getTrainingScores(employees.map((e) => e.id));
  const matrix = Array.from(scores, ([userId, groups]) => groups.map((g) => ({ ...g, userId }))).flat();
  await tx.competencyMatrix.createMany({ data: matrix });
  const totals = {
    employees: employees.length,
    courseEnrollments: ce.length,
    pathEnrollments: pe.length,
    lessons: progress.length,
    attempts: attempts.length,
    competencies: matrix.length,
  };
  const where = { userId: { in: employees.map((e) => e.id) } };
  assert.deepEqual(
    await Promise.all([
      tx.courseEnrollment.count({ where }),
      tx.pathEnrollment.count({ where }),
      tx.userProgress.count({ where }),
      tx.quizAttempt.count({ where }),
      tx.competencyMatrix.count({ where }),
    ]),
    [ce.length, pe.length, progress.length, attempts.length, matrix.length],
  );
  console.log('Dữ liệu mô phỏng', totals);
}

// The SDK sends batchEmbedContents even for a single text. Some gateways only
// support embedContent. Keep this compatibility path limited to this one-off job.
class ImportGemini extends GeminiProvider {
  override async embedTexts(texts: string[], taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY') {
    const model = 'models/' + this.getModelInfo().embeddingModel.replace(/^models\//, '');
    const vectors: number[][] = [];
    for (const text of texts) {
      for (let retry = 0; ; retry++) {
        const response = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/' + model + ':embedContent',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': process.env.GEMINI_API_KEY!.trim(),
            },
            body: JSON.stringify({
              model,
              content: { parts: [{ text }] },
              taskType,
              outputDimensionality: EMBEDDING_DIMENSION,
            }),
            signal: AbortSignal.timeout(30000),
          },
        );
        if (response.status === 429 && retry < 3) {
          const seconds = Number(response.headers.get('retry-after')) || (retry === 0 ? 15 : 60);
          assert(seconds > 0 && seconds <= 180, 'Gemini 429. Thử lại --ai-only sau khi quota được cấp lại.');
          await response.body?.cancel();
          console.warn('Gemini 429, đợi ' + seconds + ' giây');
          await delay(seconds * 1000);
          continue;
        }
        assert(response.ok, 'Gemini HTTP ' + response.status);
        const data = (await response.json()) as {
          embedding?: { values: number[] };
        };
        const vector = data.embedding?.values;
        assert(
          vector &&
            vector.length === EMBEDDING_DIMENSION &&
            vector.every(Number.isFinite) &&
            vector.some((v) => v !== 0),
          'Gemini trả về vector không hợp lệ',
        );
        vectors.push(normalizeL2Vector(vector));
        break;
      }
    }
    return vectors;
  }
}

async function syncAI() {
  const config = new ConfigService();
  const redis = new RedisService();
  try {
    const rag = new RagIngestionService(db, config, new ImportGemini(config), new CoursesService(db, redis));
    const lessons = await db.lesson.findMany({
      where: {
        deletedAt: null,
        contentType: { in: ['PDF', 'MARKDOWN'] },
        module: { deletedAt: null, course: { deletedAt: null } },
      },
      orderBy: { id: 'asc' },
      select: { id: true },
    });
    assert(lessons.length, 'Không có học liệu để đồng bộ');
    let total = 0,
      added = 0;
    for (const [i, lesson] of lessons.entries()) {
      const result = await rag.indexLesson(lesson.id);
      assert(result.totalChunks > 0, 'Không đọc được bài ' + lesson.id);
      total += result.totalChunks;
      added += result.chunksIndexed;
      console.log('AI ' + (i + 1) + '/' + lessons.length + ' bài, ' + total + ' đoạn, ' + added + ' đoạn mới');
    }
  } catch (error) {
    console.error('Đồng bộ chưa hoàn tất. Chạy lại với --ai-only, KHÔNG chạy reset lần nữa.');
    throw error;
  } finally {
    await redis.onModuleDestroy();
  }
}

async function topUp() {
  assert(process.env.REDIS_URL, 'Thiếu REDIS_URL');
  const redis = new Redis(process.env.REDIS_URL, { lazyConnect: true, retryStrategy: () => null });
  try {
    await redis.connect();
    await redis.ping();
    const count = await db.$transaction(
      async (tx) => {
        const added = await addMissingLearners(tx);
        if (added.length) await generateActivity(tx, tx as Database, added);
        return added.length;
      },
      { timeout: 120000 },
    );
    if (count) await invalidate(redis);
    console.log('Đã bổ sung', count, 'học viên. Giữ nguyên dữ liệu cũ.');
  } finally {
    redis.disconnect();
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || (args.length === 1 && args[0] === '--check')) {
    await readBank();
    console.log('Đã kiểm tra file nguồn. Chưa thay đổi DB. Đáp án sẽ được kiểm tra khi nhập trong giao dịch.');
    return;
  }
  assert(process.env.DATABASE_URL, 'Thiếu DATABASE_URL');
  const url = new URL(process.env.DATABASE_URL);
  const target = url.hostname + ':' + (url.port || '5432') + url.pathname;
  if (args.length === 1 && args[0] === '--top-up=' + target) return topUp();
  assert(
    args.length === 1 && (args[0] === '--ai-only' || args[0] === '--confirm-reset=' + target),
    'Kiểm tra đích ' + target + ' và chọn --top-up, --confirm-reset hoặc --ai-only',
  );
  assert(process.env.GEMINI_API_KEY?.trim(), 'Thiếu GEMINI_API_KEY');
  if (args[0] !== '--ai-only') {
    assert(process.env.REDIS_URL, 'Thiếu REDIS_URL');
    console.log('Thay bộ dữ liệu thử nghiệm tại ' + target);
    await replaceBank(await readBank());
  }
  await syncAI();
  console.log('Hoàn thành tại ' + target);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Lỗi khi nhập dữ liệu');
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
