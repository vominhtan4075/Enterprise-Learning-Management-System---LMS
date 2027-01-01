# Đặc Tả Payload JSON, Query & Validation API — Corporate LMS

Tài liệu bổ sung cho [API-REFERENCE.md](./API-REFERENCE.md), cung cấp cấu trúc Request/Response JSON mẫu, danh sách query parameters, ràng buộc validation DTO và bảng mã trạng thái HTTP cho **16 phân hệ (91 REST endpoints)**, đối chiếu trực tiếp từ mã nguồn `backend/src/**/*.dto.ts` và `*.controller.ts` tại commit `9489640` (`02/01/2027`).

---

## 1. Quy ước chung

- Tiền tố toàn cục: `/api/v1`.
- Validation toàn cục: `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Mọi trường không khai báo trong DTO đều bị từ chối với HTTP `400 BAD_REQUEST`.
- Chuẩn thời gian: ISO-8601 UTC khi truyền timestamp; chuỗi ngày `YYYY-MM-DD` (lọc nhật ký, báo cáo, hạn chót) quy đổi theo múi giờ Việt Nam `Asia/Ho_Chi_Minh` (`UTC+7`). Hạn chót dạng `YYYY-MM-DD` được chuẩn hóa thành `23:59:59.999+07:00`.
- Response phân trang chuẩn:
```json
{
  "data": [],
  "total": 42,
  "page": 1,
  "limit": 15,
  "totalPages": 3
}
```

---

## 2. Health & Auth (`/api/v1/health`, `/api/v1/auth`)

### `GET /api/v1/health` (Public)
- Status: `200 OK` (healthy) · `503 Service Unavailable` (DB lỗi).
- Response `200`:
```json
{
  "status": "ok",
  "uptime": 1842.5,
  "timestamp": "2027-01-02T01:30:00.000Z",
  "database": { "status": "connected" },
  "redis": { "status": "connected" }
}
```

### `POST /api/v1/auth/login` (Public · 10 req/phút/IP · kiểm tra Origin)
- Request: `{ "email": "admin@novatech.com", "password": "Password123!" }` (`email` hợp lệ, `password` không rỗng).
- Status: `200 OK` · `400` · `401` (sai thông tin hoặc tài khoản khóa) · `403` (sai Origin) · `429` (quá 10 req/phút hoặc khóa 15 phút sau 5 lần sai).
- Response `200` *(kèm header `Set-Cookie: lms_refresh=...; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`)*:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "tokenType": "Bearer",
  "expiresIn": "45m",
  "session": {
    "id": "019426f0-...",
    "expiresAt": "2027-01-02T09:30:00.000Z"
  },
  "user": {
    "id": "uuid",
    "email": "admin@novatech.com",
    "fullName": "Quản trị viên Hệ thống",
    "role": "ADMIN",
    "position": "LEAD",
    "department": "Ban Giám Đốc",
    "mustChangePassword": false
  }
}
```

### `POST /api/v1/auth/refresh` (Public · 30 req/phút/IP · Cookie `lms_refresh` + Header `X-LMS-Session`)
- Status: `200 OK` · `401` (thiếu/sai cookie, token đã xoay vòng hoặc hết hạn 8 giờ) · `403` (sai Origin) · `429`.
- Response `200`: Trả `accessToken`, `tokenType`, `expiresIn`, `session` (giữ nguyên `expiresAt` gốc) và `user`; đồng thời phát cookie `lms_refresh` mới.

### `GET /api/v1/auth/me`, `PUT /api/v1/auth/me`, `POST /api/v1/auth/change-password`, `POST /api/v1/auth/logout`
- **`PUT /auth/me`:** `{ "fullName": "Nguyễn Văn An" }` (`2–100` ký tự) → `200 OK`.
- **`POST /auth/change-password`:** `{ "currentPassword": "OldPass1!", "newPassword": "NewPass2@" }` (`>= 8` ký tự, có `A-Z`, `a-z`, `0-9`, ký tự đặc biệt và khác mật khẩu cũ) → `200 OK`: `{ "message": "...", "mustChangePassword": false }`. Thu hồi toàn bộ `auth_sessions` của tài khoản.
- **`POST /auth/logout`:** Không cần body → `200 OK`. Chỉ xóa bản ghi phiên trình duyệt hiện tại (`sid`).

---

## 3. Users, Departments & Audit Logs (`/api/v1/users`)

### Quản trị người dùng
- **`GET /api/v1/users`** (`ADMIN`, `HR`, `TRAINER`):
  - Query: `page` (int >= 1), `limit` (int 1..100), `search`, `role` (`RoleCode`), `position` (`PositionLevel`), `department`, `isActive` (`boolean`).
  - Lưu ý response: `ADMIN`/`HR` không truyền query trả mảng `[]`, có query trả phân trang; `TRAINER` luôn trả phân trang gồm các `EMPLOYEE` active với 5 trường rút gọn `{ id, email, fullName, position, department }`.
- **`POST /api/v1/users`** (`ADMIN` → `201`, `400`, `409`):
```json
{
  "email": "an.nguyen@novatech.com",
  "fullName": "Nguyễn Văn An",
  "role": "EMPLOYEE",
  "position": "FRESHER",
  "department": "Engineering",
  "employeeCode": "NV151",
  "jobTitle": "Java Developer"
}
```
  - Bỏ trống `password` sẽ tự sinh mật khẩu tạm mạnh (`temporaryPassword`) và đặt `mustChangePassword = true`.
- **`PUT /api/v1/users/:id`** (`ADMIN` → `200`, `400`, `404`, `409`):
  - Chấp nhận: `{ email?, fullName?, position?, jobTitle?, department?, password? }`.
  - Từ chối `400`: `employeeCode`, `role`, `roleId` (bị loại trong `UpdateUserDto`).
- **`PATCH /api/v1/users/:id/role`** (`ADMIN`): `{ "role": "TRAINER" }` → `200` · `422` (tự đổi hoặc hạ Admin cuối).
- **`PATCH /api/v1/users/:id/status`** (`ADMIN`): `{ "isActive": false }` → `200` · `422` (tự khóa hoặc khóa Admin cuối).
- **`DELETE /api/v1/users/:id`** (`ADMIN`): Xóa mềm → `200` · `422`.

### Quản trị phòng ban (`/api/v1/users/departments*`)
- **`GET /users/departments`** (`ADMIN`, `HR`, `TRAINER`): Trả mảng `{ id, name, userCount? }` (`userCount` chỉ có với `ADMIN`).
- **`POST /users/departments`** (`ADMIN` → `201`, `400`, `409`): `{ "name": "Phát triển phần mềm" }` (tối đa 120 ký tự, cấm `"unassigned"`).
- **`PATCH /users/departments/:id`** (`ADMIN` → `200`, `400`, `404`, `409`): `{ "name": "Kỹ thuật Phần mềm" }` (`ON UPDATE CASCADE`).
- **`POST /users/departments/:id/transfer`** (`ADMIN` → `200`, `400`, `404`, `409`):
```json
{
  "targetDepartmentId": "uuid-phong-ban-dich",
  "scope": "SELECTED",
  "expectedCount": 2,
  "userIds": ["uuid-user-1", "uuid-user-2"]
}
```
  - Chạy giao dịch `Serializable`; nếu số nhân sự thực tế khác `expectedCount`, trả `409 CONFLICT`.
- **`DELETE /users/departments/:id`** (`ADMIN` → `200`, `404`, `409` nếu còn nhân sự chưa xóa mềm).

### Nhật ký quản trị (`GET /api/v1/users/audit-logs` — chỉ `ADMIN`, `Cache-Control: private, no-store`)
- Query: `page` (mặc định `1`), `limit` (`1..100`, mặc định `25`), `search`, `action` (1 trong 35 giá trị `UserAuditAction`), `from`, `to` (`YYYY-MM-DD`, giờ Việt Nam).
- Response `200`: Phân trang chuẩn gồm các bản ghi `{ id, createdAt, action, actorId, actorName, actorEmail, targetId, targetName, targetEmail, employeeCode, previousValue, newValue, changedFields[], enrollment }`.

---

## 4. Courses, Modules, Lessons & Files

### Courses (`/api/v1/courses`)
- **`POST /courses`** (`TRAINER`, `ADMIN` → `201`, `400`, `409`):
```json
{
  "code": "JAV-L2-03",
  "title": "Spring Security nâng cao",
  "skillName": "Java Backend",
  "description": "Xác thực JWT và bảo vệ REST API.",
  "estimatedHours": 6
}
```
  - `code`: regex `^[A-Z0-9_-]{3,40}$` (tự chuyển in hoa); `title`: `3–200` ký tự; `skillName`: bắt buộc thuộc `Onboarding | Java Backend | React Frontend | Cloud & DevOps`; `estimatedHours`: int `>= 0`.
- **`GET /courses`** (JWT scope): Query `page`, `limit`, `search`, `isPublished` (`boolean`), `mine` (`boolean`).
- **`GET /courses/:id`** (JWT scope): Trả cây `modules[] -> lessons[] + quiz`; với `EMPLOYEE`, gắn `state` (`LOCKED | UNLOCKED | COMPLETED`) và ẩn `contentUrl`, `contentText`, `fileId`.
- **`PUT /courses/:id`**, **`PATCH /courses/:id/publish`** (`{ "isPublished": true }`), **`DELETE /courses/:id`**.

### Modules (`/api/v1/courses/:id/modules`, `/api/v1/modules/:id`)
- **`POST /courses/:id/modules`:** `{ "title": "Học phần 1", "description?": "...", "moduleOrder?": 1, "dayStart?": 1, "dayEnd?": 5 }` (`title`: `2–200`, `dayEnd >= dayStart`).
- **`PUT /courses/:id/modules/order`:** `{ "orderedIds": ["mod-1", "mod-2"] }`.

### Lessons & Files (`/api/v1/modules/:id/lessons`, `/api/v1/lessons/:id`, `/api/v1/files`)
- **`POST /files`** (`TRAINER`, `ADMIN` → `201`, `400`): `multipart/form-data`, trường `file` là PDF thật (`%PDF-`, `<= 20 MB`). Trả `{ id, originalName, mimeType, sizeBytes, checksum, url: "/api/v1/files/<id>" }`.
- **`GET /files/:id`** (JWT scope → `200` `application/pdf` inline · `403 NOT_ENROLLED` · `422 BR02_LOCK_CONSTRAINT`).
- **`POST /modules/:id/lessons`** & **`PUT /lessons/:id`**: Nhận JSON hoặc `multipart/form-data` (trường `file`):
  - `title` (`2–200`), `contentType` (`VIDEO | PDF | MARKDOWN`), `durationMinutes?` (`>= 0`), `lessonOrder?` (`>= 1`), `isRequired?` (mặc định `true`).
  - `VIDEO`: `contentUrl` bắt buộc dùng `http://` hoặc `https://`.
  - `PDF`: truyền `fileId`, upload `file` PDF, hoặc `contentUrl` không phải link video (chặn YouTube và `.mp4/.webm/.mov/.m4v/.m3u8`).
  - `MARKDOWN`: truyền `contentText` hoặc upload tệp `.md` UTF-8 hợp lệ không chứa byte null (`<= 1 MB`).
- **`PUT /modules/:id/lessons/order`:** `{ "orderedIds": ["les-1", "les-2"] }`.

---

## 5. Learning Paths (`/api/v1/learning-paths`)

- **`GET /learning-paths`** (JWT scope): Query `targetPosition?`, `isMandatory?`, `search?` → trả mảng `[]`.
- **`POST /learning-paths`** (`HR`, `ADMIN` → `201`, `400`, `409`):
```json
{
  "code": "lp-frs-02",
  "title": "Lộ trình Fresher React Frontend",
  "targetPosition": "FRESHER",
  "description": "Chương trình 30 ngày cho Fresher Frontend",
  "isMandatory": false,
  "estimatedDays": 30
}
```
  - `code?`: regex `^[a-z0-9_-]{3,60}$` (tự sinh slug nếu bỏ trống); `title`: `3–200`; `estimatedDays`: int `>= 0`.
- **`GET /learning-paths/:id`** (nhận UUID hoặc `code`), **`GET /learning-paths/:id/validation`** → `{ valid, unitCount, expectedUnits, hasFinal, finalIsLast, issues[] }`.
- **`POST /learning-paths/:id/courses`:** `{ "courseId": "uuid", "stepOrder?": 1 }`.
- **`PUT /learning-paths/:id/courses/order`:** `{ "orderedCourseIds": ["c1", "c2"] }`.

---

## 6. Enrollments & Progress (`/api/v1/enrollments`, `/api/v1/assignments/path`, `/api/v1/progress`)

### Giao khóa học / lộ trình (`201`, `400`, `403`, `409`, `422`)
- **`POST /api/v1/enrollments`** (`HR`, `TRAINER`, `ADMIN`):
```json
{
  "courseId": "uuid-course",
  "deadline": "2027-02-01",
  "userIds": ["uuid-emp-1", "uuid-emp-2"]
}
```
  - Chọn 1 tiêu chí nhận: `userId` | `userIds[]` | `department` | `position` (tối đa 500 học viên active/lần).
- **`POST /api/v1/assignments/path`** (`HR`, `ADMIN`): `{ pathId, deadline, userId? | userIds? | department? | targetPosition?, allowIncomplete? }`.
- **Response `201` chung:**
```json
{
  "createdCount": 2,
  "skippedCount": 0,
  "matched": 2,
  "enrollmentIds": ["enr-1", "enr-2"],
  "skipped": []
}
```

### Tra cứu và gia hạn ghi danh
- **`GET /api/v1/enrollments`** (JWT scope): Query `page`, `limit`, `search`, `type` (`COURSE | PATH`), `userId`, `courseId`, `pathId`, `department`, `status` (`IN_PROGRESS | COMPLETED | OVERDUE`), `overdue` (`boolean`), `from`, `to` (`YYYY-MM-DD`, giờ VN).
- **`PUT /api/v1/enrollments/:id`:** `{ "deadline": "2027-02-15", "previousDeadline?": "2027-01-31T16:59:59.999Z" }` → `200`, `400`, `403`, `409`.
- **`POST /api/v1/enrollments/extend`** (`200`, `400`, `403`, `409`):
```json
{
  "type": "MIXED",
  "changes": [
    {
      "id": "uuid-course-enrollment",
      "type": "COURSE",
      "previousDeadline": "2027-01-15T16:59:59.999Z",
      "deadline": "2027-02-15"
    },
    {
      "id": "uuid-path-enrollment",
      "type": "PATH",
      "previousDeadline": "2027-01-20T16:59:59.999Z",
      "deadline": "2027-02-15"
    }
  ]
}
```
  - Chế độ `COURSE` hoặc `PATH` truyền kèm `targetId`; chế độ `MIXED` không truyền `targetId` và mỗi phần tử trong `changes[]` nêu rõ `type`. Response `200`: `{ "updatedCount": 2 }`.

### Tiến độ học tập
- **`GET /api/v1/progress/my-progress`** (JWT): Trả `{ userId, paths[], courses[], nextUp, upcomingDeadlines[] }`.
- **`POST /api/v1/progress/update`** (`EMPLOYEE` → `201`, `403`, `422`): `{ "lessonId": "uuid", "isCompleted": true }` → `{ lessonId, isCompleted, completedAt, moduleState, quizUnlocked, nextUnlocked }`.

---

## 7. Quizzes & Questions (`/api/v1/quizzes`, `/api/v1/modules/:moduleId/quiz`, `/api/v1/questions`)

### Tạo và cấu hình đề thi (`TRAINER` owner, `ADMIN`)
- **`POST /api/v1/modules/:moduleId/quiz`** (`201`, `400`, `409`):
```json
{
  "title": "Kiểm tra Học phần 1",
  "passingScore": 70,
  "timeLimitMin": 15,
  "maxAttempts": 3,
  "shuffleQuestions": true,
  "isPublished": false
}
```
  - `passingScore`: `70–100`; `timeLimitMin`: `1–240` hoặc `null`; `maxAttempts`: `1–20`; `shuffleQuestions`: boolean chặt (mặc định `true`).
- **`PUT /api/v1/quizzes/:id`** (`200`, `400`, `409`, `422`): Gửi các trường thay đổi kèm khóa lạc quan `expected`:
```json
{
  "passingScore": 80,
  "shuffleQuestions": false,
  "expected": {
    "passingScore": 70,
    "shuffleQuestions": true
  }
}
```
  - Nếu giá trị gốc trong DB đã bị người khác sửa khác `expected`, trả `409 CONFLICT` và không ghi audit log.
- **`DELETE /api/v1/quizzes/:id`**: Chặn `422` cho cả `ADMIN` và `TRAINER` nếu đã có `QuizAttempt` hoặc `QuizSession`.
- **`GET /api/v1/quizzes/:id/versions`** và **`GET /api/v1/quizzes/:id/versions/:versionId`**: Trả danh sách phiên bản `{ id, firstUsed, attempts }` và `QuizSnapshot` gốc theo thứ tự UUID v7.

### Làm bài và nộp bài (`EMPLOYEE`)
- **`POST /api/v1/quizzes/:id/start`** (`200`, `403`, `422`): Khởi tạo hoặc khôi phục `QuizSession`:
```json
{
  "attemptId": "0194270a-...",
  "quizId": "uuid-quiz",
  "startedAt": "2027-01-02T01:30:00.000Z",
  "expiresAt": "2027-01-02T01:45:00.000Z",
  "remainingSeconds": 900,
  "title": "Kiểm tra Học phần 1",
  "passingScore": 70,
  "maxAttempts": 3,
  "timeLimitMin": 15,
  "questions": [
    {
      "id": "uuid-v7",
      "questionText": "Nội dung câu hỏi...",
      "options": [
        { "key": "A", "text": "Phương án A" },
        { "key": "B", "text": "Phương án B" }
      ]
    }
  ]
}
```
- **`POST /api/v1/quizzes/:id/submit`** (`201`, `400`, `403`, `409`, `422`):
```json
{
  "attemptId": "0194270a-...",
  "answers": [
    { "questionId": "uuid-v7", "selectedOption": "A" }
  ]
}
```
  - **Response `201`:** `{ attemptId, score, isPassed, attemptNumber, maxAttempts, remainingAttempts, suggestedLessons: [{ lessonId, lessonTitle }] }`.
  - Gửi lại cùng `attemptId` trả kết quả cũ (idempotent). Nộp sau `expiresAt + 15s` ghi 1 lượt `EXPIRED` (`0%`) và trả `422`.

### Quản lý câu hỏi và Import Excel (`TRAINER` owner, `ADMIN`)
- **`POST /api/v1/quizzes/:id/questions`** & **`PUT /api/v1/questions/:id`**:
```json
{
  "questionText": "HTTP status nào báo xung đột khóa lạc quan?",
  "options": [
    { "key": "A", "text": "400 Bad Request" },
    { "key": "B", "text": "409 Conflict" }
  ],
  "correctAnswer": "B",
  "relatedLessonId": "uuid-lesson",
  "explanation": "409 Conflict dùng cho xung đột trạng thái hoặc dữ liệu.",
  "isActive": true
}
```
  - `options`: `2–6` phần tử, `key` duy nhất tối đa `10` ký tự, `text` tối đa `1000` ký tự.
- **`POST /api/v1/quizzes/:id/questions/import-excel`**: `multipart/form-data` gồm `file` (`.xlsx <= 5 MB`, tối đa `500` dòng, sheet `Cau_Hoi`) và `mode` (`append | replace`).

---

## 8. Notifications, Reports & Competency

### Notifications (`/api/v1/notifications`)
- **`GET /notifications`**: Query `page`, `limit`, `unreadOnly` (`boolean`) → `{ data[], total, page, limit, totalPages, unreadCount }`.
- **`PATCH /notifications/:id/read`** → `200`, **`PATCH /notifications/read-all`** → `{ updatedCount, readAt }`.
- **`POST /notifications/reminders/run`** (`HR`, `ADMIN`) → `{ scannedCount, remindersSent, overdueMarked }`.

### Reports & Competency (`/api/v1/reports`, `/api/v1/competency`)
- **`GET /reports/dashboard`**: Query `from?`, `to?` (`YYYY-MM-DD`). Trả payload theo vai trò (với Staff gồm `summary`, `roster`, `monthlyAttempts`, `overdueEnrollments`, `departments`, `programs`).
- **`GET /reports/competency-matrix`** (`HR`, `ADMIN`, `TRAINER`): Query `department?` (hoặc `departmentId?`), `position?`, `learningPathId?`. Trả `{ skills: ["Onboarding","Java Backend","React Frontend","Cloud & DevOps"], positionSummary[], employees[] }`.
- **`GET /reports/competency-matrix/export`**: Query `department?`, `position?`, `learningPathId?`, `status?` (`PASSED | GAP | NOT_ASSESSED`), `search?` → binary `.xlsx`.
- **`GET /reports/completion`**: Query `department?`, `position?`, `courseId?`, `learningPathId?`, `year?` (`1900..9999`), `quarter?` (`1..4`, bắt buộc kèm `year`).
- **`GET /reports/quiz-scores`**: Query hiệu lực `courseId?`, `learningPathId?`, `year?`, `quarter?` *(lưu ý: `department`/`position` không lọc ở service hiện tại)*.
- **`POST /competency/recalculate`** (`HR`, `ADMIN`): Không cần body → `{ processedUsers, updatedRecords }`.

---

## 9. HRM Integration (`/api/v1/hrm`)

- **`GET /hrm/employees`** (`x-api-key` hoặc JWT `HR`/`ADMIN`): Query `department?`, `status?` (`ACTIVE | RESIGNED`).
- **`POST /hrm/sync-users`** (`x-api-key` hoặc JWT `HR`/`ADMIN`):
```json
{
  "employees": [
    {
      "employeeCode": "NV-2026-099",
      "email": "binh.tran@novatech.com",
      "fullName": "Trần Bình",
      "department": "Engineering",
      "jobTitle": "Fresher Java",
      "status": "ACTIVE"
    }
  ]
}
```
  - Trả tổng hợp `{ total, initiated, skipped, failed, results[] }` và ghi từng dòng vào `hrm_sync_logs`.
- **`GET /hrm/sync-logs`**: Query `page`, `limit`, `status?`, `search?`.
- **`GET /hrm/training-status`**: Query `page`, `limit`, `search?`, `department?` (trang 1 không lọc trả kèm `departments[]`).

---

## 10. AI Tutor RAG (`/api/v1/ai`)

- **`GET /ai/status`** (`EMPLOYEE`): Query `courseId?`, `lessonId?` → `{ configured, ready, state, indexedLessons, indexedChunks, chatModel }`.
- **`POST /ai/chat`** (`EMPLOYEE` · 15 req/60s/userId · `201`, `400`, `403`, `422`, `429`, `503`):
```json
{
  "question": "Quy tắc mở khóa tuần tự BR-02 áp dụng như thế nào?",
  "courseId": "uuid-course",
  "lessonId": "uuid-lesson",
  "sessionId": "uuid-session-cu-neu-co"
}
```
  - `question`: `2–2000` ký tự; `courseId?`, `lessonId?`, `sessionId?` đều tùy chọn.
  - **Response `201`:**
```json
{
  "sessionId": "uuid-session",
  "answer": "Theo tài liệu [Nguồn 1], học viên cần hoàn thành bài bắt buộc và đạt bài kiểm tra...",
  "citations": [
    {
      "sourceIndex": 1,
      "courseId": "uuid-course",
      "lessonId": "uuid-lesson",
      "lessonTitle": "Quy trình đào tạo nội bộ",
      "heading": "Quy tắc BR-02",
      "similarity": 0.84
    }
  ],
  "latencyMs": 1120
}
```
- **`GET /ai/sessions`**, **`GET /ai/sessions/:id`** (xác minh lại quyền `citations`), **`DELETE /ai/sessions/:id`** (`EMPLOYEE`).
- **`POST /ai/index/lesson/:lessonId`** (`TRAINER` owner, `ADMIN`), **`POST /ai/index/rebuild`** (`ADMIN`, body `{ "courseId?": "uuid", "force?": false }`).
