# Tài Liệu API Backend – Corporate LMS NovaTech (DT02)

> **Tài liệu tra cứu nhanh cho lập trình viên Backend/Frontend.** Khớp mã nguồn Backend hiện hành (**16 Controllers / 91 REST Endpoints**, cập nhật `02/01/2027` @ `9489640`, sau PR #101–#131) và Swagger OpenAPI (`/api/docs`, điều khiển qua `ENABLE_SWAGGER`). Bản đặc tả chuẩn phục vụ báo cáo và ví dụ JSON chi tiết nằm tại [`docs/Kỹ thuật, Kiến trúc & Hiện trạng/API-REFERENCE.md`](../docs/K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md) và [`API-CONTRACT-EXAMPLES.md`](../docs/K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-CONTRACT-EXAMPLES.md).

---

## 1. Thông Tin Kết Nối & Quy Ước Chung

| Mục | Giá trị mặc định | Ghi chú tích hợp Frontend |
| :--- | :--- | :--- |
| **Base URL (Local / Docker / CI)** | `http://localhost:3000/api/v1` | Đồng bộ `PORT=3000` trên cả `backend/.env` và `docker-compose.yml` |
| **Swagger UI** | `http://localhost:3000/api/docs` | Điều khiển qua `ENABLE_SWAGGER` (mặc định tắt ở `production`, bật ở dev/test/staging); cấu hình proxy qua `TRUST_PROXY_HOPS` và giới hạn tốc độ qua `THROTTLE_GLOBAL_LIMIT` (PR #129) |
| **Xác thực & Phiên** | `Authorization: Bearer <accessToken>` | Access Token **`45m`** (`sessionStorage`) + Phiên cố định **8 giờ** (`auth_sessions`) với HttpOnly cookie `lms_refresh` tự xoay vòng qua `POST /auth/refresh` |
| **Upload & Giới hạn** | JSON `<= 1 MB`, Markdown `.md` `<= 1 MB`, PDF `<= 20 MB`, Excel `<= 5 MB` | Upload dùng `multipart/form-data` với field tên `file` |

### 1.1. Tài khoản Demo (`npm run db:seed` — Mật khẩu chung: `Password123!`)
| Role (`RoleCode`) | Email | Cấp bậc | Ghi chú |
| :--- | :--- | :--- | :--- |
| **`ADMIN`** | `admin@novatech.com` | `LEAD` | Toàn quyền hệ thống + Quản lý Users (`/users`) + Rebuild AI Vector Index |
| **`HR`** | `hr@novatech.com` | `SENIOR` | Lộ trình, Giao bài, Báo cáo, Ma trận năng lực, Đồng bộ HRM |
| **`TRAINER`** | `trainer@novatech.com` | `SENIOR` | Tạo/Sửa Khóa học của mình, Học phần, Bài học, PDF, Quiz & Báo cáo lớp |
| **`EMPLOYEE`** | `fresher.java@novatech.com` | `FRESHER` | Học viên chuẩn (đã gán lộ trình `path-fresher-java`) |
| **`EMPLOYEE`** | `huan.nguyen@novatech.com` | `JUNIOR` | Học viên có dữ liệu thi trượt demo **BR-03** |
| **`EMPLOYEE`** | `khanh.nguyen3@novatech.com` | `INTERN` | Học viên dùng trong kịch bản E2E `TC06` |

### 1.2. Enum & Hằng số
- **`RoleCode`:** `'EMPLOYEE' | 'TRAINER' | 'HR' | 'ADMIN'` (DB `roleId`: `1=EMPLOYEE`, `2=TRAINER`, `3=HR`, `4=ADMIN`).
- **`PositionLevel`:** `'INTERN' | 'FRESHER' | 'JUNIOR' | 'SENIOR' | 'LEAD'` (Điểm chuẩn năng lực: `60 | 70 | 75 | 85 | 90`).
- **`ContentType`:** `'VIDEO' | 'PDF' | 'MARKDOWN'` | **`QuizType`:** `'MODULE' | 'FINAL'` *(MVP v1.0 xử lý đồng nhất mọi Quiz theo cấp Học phần)*.
- **`EnrollmentStatus`:** `'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE'` | **`UnlockState`:** `'LOCKED' | 'UNLOCKED' | 'COMPLETED'` | **`COURSE_SKILLS`:** `'Onboarding' | 'Java Backend' | 'React Frontend' | 'Cloud & DevOps'`.
- **`UserAuditAction` (35 hành động thuộc 6 nhóm):**
  - *Tài khoản (6):* `CREATE | PROFILE_UPDATE | ROLE_CHANGE | LOCK | UNLOCK | DELETE`
  - *Ghi danh (3):* `ENROLL | DEADLINE_CHANGE | UNENROLL`
  - *Phòng ban (3):* `DEPARTMENT_CREATE | DEPARTMENT_RENAME | DEPARTMENT_DELETE`
  - *Khóa học & học liệu (8):* `COURSE_CREATE | COURSE_SKILL_CHANGE | COURSE_PUBLISH | COURSE_UNPUBLISH | COURSE_DELETE | MODULE_DELETE | LESSON_DELETE | LESSON_CONTENT_CHANGE`
  - *Đề kiểm tra (9):* `QUIZ_CREATE | QUIZ_DELETE | QUIZ_PUBLISH | QUIZ_UNPUBLISH | QUIZ_SETTINGS_CHANGE | QUESTION_CREATE | QUESTION_UPDATE | QUESTION_DELETE | QUESTIONS_IMPORT`
  - *Lộ trình (6):* `PATH_CREATE | PATH_UPDATE | PATH_ARCHIVE | PATH_COURSE_ADD | PATH_COURSE_REMOVE | PATH_REORDER`

### 1.3. Chuẩn Phân Trang & Lỗi
- **Phân trang chuẩn:** `{ data: T[], total: number, page: number, limit: number, totalPages: number }`.
  *(Ngoại lệ: `GET /learning-paths` trả mảng `[]`; `GET /hrm/employees` trả `{ mockEmployees, data: { total, mockEmployees } }`; `GET /users` trả mảng `[]` cho `ADMIN`/`HR` khi không truyền query, còn `TRAINER` luôn nhận cấu trúc phân trang chuẩn).*
- **JSON Lỗi chuẩn:** `{ statusCode, message, errorCode, timestamp, path, method, requestId, details? }`.
- **Đủ 16 mã `errorCode` (`error-codes.ts`):** `BAD_REQUEST` (`400`), `AUTH_UNAUTHORIZED` (`401`), `AUTH_FORBIDDEN` (`403`), `AUTH_MUST_CHANGE_PASSWORD` (`403`), `NOT_ENROLLED` (`403`), `NOT_FOUND` (`404`), `CONFLICT` (`409`), `BR02_LOCK_CONSTRAINT` (`422`), `PATH_IN_USE` (`422`), `PATH_STRUCTURE_INVALID` (`422`), `QUIZ_MAX_ATTEMPTS_REACHED` (`422`), `UNPROCESSABLE_ENTITY` (`422`), `TOO_MANY_REQUESTS` (`429`), `AI_RATE_LIMIT_EXCEEDED` (`429`), `AI_SERVICE_UNAVAILABLE` (`503`), `INTERNAL_SERVER_ERROR` (`500`).

---

## 2. Bảng Tổng Hợp Toàn Bộ 91 REST Endpoints Theo Quyền (`RoleCode`)

| Module | Endpoint | Quyền truy cập | Chức năng chính |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /health` | Public | Trạng thái Server, PostgreSQL, Redis |
| **Auth** | `POST /auth/login` | Public | Đăng nhập tạo `AuthSession` (hạn cố định 8 giờ), đặt cookie `lms_refresh` và trả JWT (`45m`) + `session` + `user` |
| | `POST /auth/refresh` | Public *(cookie `lms_refresh` + header `x-lms-session`)* | Xoay vòng refresh token nguyên tử (compare-and-swap) và cấp JWT mới trong khung 8 giờ |
| | `GET /auth/me`, `PUT /auth/me` | Mọi Role | Xem hồ sơ (kể cả lúc đổi MK lần đầu) / Sửa `fullName` |
| | `POST /auth/change-password`, `POST /auth/logout` | Mọi Role | Đổi mật khẩu (tăng `tokenVersion`, xóa toàn bộ `auth_sessions`) / Đăng xuất (xóa riêng `sid` hiện tại) |
| **Users** | `GET /users/departments` | `ADMIN, HR, TRAINER` | Danh mục phòng ban chuẩn hóa (`userCount` chỉ trả về cho `ADMIN`) |
| | `POST /users/departments`, `PATCH /users/departments/:id`, `POST /users/departments/:id/transfer`, `DELETE /users/departments/:id` | `ADMIN` | CRUD phòng ban (đổi tên đồng bộ `ON UPDATE CASCADE`, xóa chặn `409` khi còn user) & chuyển nhân sự `ALL`/`SELECTED` (giao dịch `Serializable`, kiểm tra `expectedCount`) |
| | `POST /users`, `PUT /users/:id`, `DELETE /users/:id` | `ADMIN` | Tạo (mật khẩu mạnh hoặc tự sinh tạm), sửa, xóa mềm user *(ghi vết `user_audit_logs` trong transaction)* |
| | `PATCH /users/:id/role`, `PATCH /users/:id/status` | `ADMIN` | Phân quyền `role`, khóa/mở khóa (chặn Admin cuối cùng; ghi vết `user_audit_logs`) |
| | `GET /users/audit-logs` | `ADMIN` | Tra cứu nhật ký quản trị toàn hệ thống phân trang (35 hành động thuộc 6 nhóm), lọc theo hành động, từ khóa và khoảng ngày (UTC+7) |
| | `GET /users` | `ADMIN, HR, TRAINER` | Danh sách lọc & phân trang (`TRAINER` chỉ thấy `EMPLOYEE` active rút gọn) |
| **Courses** | `GET /courses`, `GET /courses/:id` | Mọi Role *(theo scope)* | `ADMIN`: tất cả; `HR`: đã publish; `TRAINER`: chỉ khóa mình tạo; `EMPLOYEE`: khóa đã giao + `BR-02` |
| | `POST /courses`, `PUT /courses/:id`, `PATCH /courses/:id/publish`, `DELETE /courses/:id` | `TRAINER` *(owner)*, `ADMIN` | Tạo/sửa/xuất bản (bắt buộc `>= 1` module & `>= 1` lesson cho mọi role)/xóa mềm |
| **Modules** | `POST /courses/:id/modules`, `PUT /modules/:id`, `DELETE /modules/:id`, `PUT /courses/:id/modules/order` | `TRAINER` *(owner)*, `ADMIN` | CRUD học phần & kéo-thả sắp xếp thứ tự |
| **Files** | `POST /files` | `TRAINER, ADMIN` | Upload PDF `<= 20MB` (kiểm tra magic bytes `%PDF-`) |
| | `GET /files/:id` | Mọi Role *(theo scope)* | Stream PDF inline (`EMPLOYEE` kiểm tra ghi danh + `BR-02`; `TRAINER` chỉ khóa mình tạo) |
| **Lessons** | `POST /modules/:id/lessons`, `PUT /lessons/:id`, `DELETE /lessons/:id`, `PUT /modules/:id/lessons/order` | `TRAINER` *(owner)*, `ADMIN` | CRUD bài học (`VIDEO`, `PDF`, `MARKDOWN`) & kéo-thả |
| | `GET /lessons/:id` | Mọi Role *(theo scope)* | Lấy chi tiết & nội dung bài học (kiểm tra ghi danh + `BR-02` với `EMPLOYEE`) |
| **Paths** | `GET /learning-paths`, `GET /learning-paths/:id` | Mọi Role *(theo scope)* | `EMPLOYEE`: lộ trình đã giao; `TRAINER`: chỉ lộ trình chứa khóa mình tạo; `HR/ADMIN`: toàn bộ |
| | `GET /learning-paths/:id/validation` | `HR, ADMIN, TRAINER` | Kiểm tra cấu trúc lộ trình (`TRAINER` chỉ lộ trình chứa khóa mình tạo) |
| | `POST/PUT/DELETE /learning-paths`, `POST/DELETE/PUT .../courses` | `HR, ADMIN` | CRUD lộ trình & thêm/gỡ/kéo-thả khóa học (`PATH_IN_USE`) |
| **Enroll** | `POST /enrollments` | `HR, TRAINER, ADMIN` | Giao **Khóa học lẻ** (`TRAINER` chỉ giao khóa đã publish do mình tạo) |
| | `POST /assignments/path` | `HR, ADMIN` | Giao **Lộ trình** (`pathId`) (kiểm tra `PATH_STRUCTURE_INVALID`) |
| | `GET /enrollments` | Mọi Role *(theo scope)* | `HR/ADMIN`: toàn bộ; `TRAINER`: bài mình giao/khóa mình tạo; `EMPLOYEE`: của mình |
| | `PUT /enrollments/:id` | `HR, TRAINER, ADMIN` | Gia hạn `deadline` đơn lẻ (`previousDeadline` khóa lạc quan; `TRAINER` chỉ bài mình giao hoặc thuộc khóa mình tạo) |
| | `POST /enrollments/extend` | `HR, TRAINER, ADMIN` | Gia hạn `deadline` hàng loạt nguyên tử (`COURSE \| PATH \| MIXED`, `previousDeadline`, gửi `DEADLINE_REMINDER` & ghi `DEADLINE_CHANGE`; `TRAINER` giới hạn khóa mình quản lý) |
| | `DELETE /enrollments/:id` | `HR, ADMIN` | Hủy ghi danh (giữ lịch sử học/thi) |
| **Progress** | `GET /progress/my-progress` | Mọi Role | Tổng quan tiến độ học tập cá nhân (`nextUp`, `upcomingDeadlines`) |
| | `POST /progress/update` | `EMPLOYEE` | Đánh dấu hoàn thành bài học (kiểm tra `BR-02`) |
| **Notif** | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | Mọi Role | Danh sách thông báo (`unreadCount`) & đánh dấu đã đọc |
| | `POST /notifications/reminders/run` | `ADMIN, HR` | Chạy thủ công tiến trình quét nhắc hạn (`D-3, D-1, D-0`) & đánh dấu `OVERDUE` |
| **Quizzes** | `GET /quizzes/:id` | Mọi Role *(theo scope)* | `EMPLOYEE`: chưa mở phiên chỉ nhận `questionCount` + lịch sử + `questions: []`, trong phiên nhận câu hỏi ẩn đáp án + `activeSession`; `HR`: ẩn đáp án (khóa đã publish); `TRAINER` *(owner)* / `ADMIN`: đầy đủ đáp án & cấu hình (`TRAINER` khác nhận `404`) |
| | `POST /quizzes/:id/start`, `POST /quizzes/:id/submit` | `EMPLOYEE` | Khởi tạo/khôi phục phiên đếm ngược (trộn câu hỏi nếu `shuffleQuestions=true`, chống F5) & Nộp bài chấm điểm (`BR-01`, `maxAttempts`, `versionId` theo UUID v7) |
| | `GET /quizzes/:id/retake-suggestions` | Mọi Role *(lịch sử cá nhân)* | Gợi ý bài học cần ôn tập từ lượt thi chưa đạt (`BR-03`) |
| | `POST /modules/:moduleId/quiz`, `PUT/DELETE /quizzes/:id` | `TRAINER` *(owner)*, `ADMIN` | Tạo (`1-1` Module, gồm `shuffleQuestions`), cấu hình/xuất bản (khóa lạc quan `expected` trả `409`, cả `ADMIN` cần `>= 1` câu active), xóa đề (chặn cả `ADMIN` khi đã có lượt thi/phiên thi) |
| | `GET /quizzes/:id/versions`, `GET /quizzes/:id/versions/:versionId` | `TRAINER` *(owner)*, `ADMIN` | Danh sách các phiên bản đề đã có kết quả & xem lại `QuizSnapshot` đóng băng (câu hỏi và đáp án gốc theo thứ tự UUID v7) |
| | `POST /quizzes/:id/questions`, `PUT/DELETE /questions/:id` | `TRAINER` *(owner)*, `ADMIN` | Thêm, sửa, xóa mềm câu hỏi trắc nghiệm MCQ (`2–6` phương án) |
| | `GET /quizzes/questions-template`, `POST /quizzes/:id/questions/import-excel` | `TRAINER` *(owner)*, `ADMIN` | Tải file Excel mẫu & Nhập hàng loạt bộ câu hỏi từ `.xlsx` |
| **Reports** | `GET /reports/dashboard`, `GET /reports/competency-matrix/me` | Mọi Role | Dashboard theo 4 Role & Hồ sơ năng lực cá nhân (`NOT_ASSESSED` cho môn chưa thi) |
| | `GET /reports/course-options` | `HR, ADMIN, TRAINER` | Danh sách khóa học tra cứu báo cáo, bao gồm cả khóa đã xóa mềm còn lịch sử ghi danh/lượt thi |
| | `GET /reports/competency-matrix`, `.../export`, `GET /reports/completion`, `GET /reports/quiz-scores` | `HR, ADMIN, TRAINER` | Báo cáo (lọc `year`/`quarter` UTC+7) & Xuất Excel `.xlsx` 5 bộ lọc (`TRAINER` giới hạn phạm vi lớp mình) |
| | `POST /competency/recalculate` | `ADMIN, HR` | Tính lại toàn bộ bảng `CompetencyMatrix` từ `QuizAttempt` |
| **HRM** | `GET /hrm/employees`, `POST /hrm/sync-users` | `x-api-key` hoặc `ADMIN, HR` | Danh sách nhân sự Mock HRM & Đồng bộ vào LMS (`ApiKeyGuard`) |
| | `GET /hrm/sync-logs`, `GET /hrm/sync-logs/:id`, `GET /hrm/training-status` | `ADMIN, HR` | Lịch sử đồng bộ phân trang & Đối soát trạng thái đào tạo |
| **AI Tutor** | `GET /ai/status`, `POST /ai/chat`, `GET /ai/sessions`, `GET /ai/sessions/:id`, `DELETE /ai/sessions/:id` | `EMPLOYEE` | Trợ lý hỏi đáp học liệu RAG (Gemini + `pgvector`), tuân thủ khóa tuần tự `BR-02` |
| | `POST /ai/index/lesson/:lessonId` | `TRAINER` *(owner)*, `ADMIN` | Nhúng lại vector cho 1 bài học cụ thể |
| | `POST /ai/index/rebuild` | `ADMIN` | Quét và nhúng vector toàn bộ học liệu đang hoạt động |

---

## 3. Đặc Tả Request / Response Chính Xác Từng Module

### MODULE 0 & 1: HEALTH & AUTH (`/api/v1/health`, `/api/v1/auth`)
- **`GET /health`:** `{ status: "ok" | "error", uptime, timestamp, database: { status }, redis: { status } }`
- **`POST /auth/login`**
  - Body: `{ "email": "admin@novatech.com", "password": "Password123!" }`
  - `200 OK`: `{ accessToken, tokenType: "Bearer", expiresIn: "45m", session: { id, expiresAt }, user: { id, email, fullName, role, position, department, mustChangePassword } }` kèm HttpOnly/Secure/SameSite=Strict cookie `lms_refresh` (hạn cố định 8 giờ).
  - Khi `EMPLOYEE` đăng nhập lần đầu chưa có lộ trình, tự động kích hoạt `EnrollmentsService.ensureOnboardingPath` (hạn `23:59:59+07:00` + thông báo chào mừng).
- **`POST /auth/refresh`**: Đọc cookie `lms_refresh` + header `x-lms-session` (rate limit 30/phút, kiểm tra Origin), xoay vòng refresh token nguyên tử trên `auth_sessions` và cấp lại `accessToken` mới giữ nguyên mốc 8 giờ.
- **`GET /auth/me`:** Trả `user` kèm `employeeCode, jobTitle, isActive, lastLoginAt, createdAt` *(gọi được cả khi `mustChangePassword = true`)*.
- **`PUT /auth/me`:** Body `{ "fullName": "..." }` → trả hồ sơ đã cập nhật.
- **`POST /auth/change-password`:** Body `{ "currentPassword": "...", "newPassword": "..." }` *(>= 8 ký tự, có chữ hoa, chữ thường, số, ký tự đặc biệt)* → tăng `tokenVersion`, xóa toàn bộ `auth_sessions` của user, xóa cookie `lms_refresh` và trả `{ message, mustChangePassword: false }`.
- **`POST /auth/logout`:** Xóa riêng bản ghi phiên hiện tại (`sid`) trong `auth_sessions` trên PostgreSQL (cô lập trình duyệt, không phụ thuộc Redis) và xóa cookie `lms_refresh` (`200 OK`).

---

### MODULE 2: USERS & DEPARTMENTS (`/api/v1/users`)
- **`GET /users/departments`** (`ADMIN, HR, TRAINER`): Danh mục phòng ban chuẩn hóa (`userCount` chỉ trả về cho `ADMIN`).
- **`POST /users/departments`** (`ADMIN`): Body `{ "name": "Phát triển phần mềm" }` *(tên duy nhất không phân biệt hoa thường, tối đa 120 ký tự, không nhận `"unassigned"`)* → tạo phòng ban và ghi nhật ký `DEPARTMENT_CREATE`.
- **`PATCH /users/departments/:id`** (`ADMIN`): Body `{ "name": "..." }` → đổi tên phòng ban, tự động đồng bộ sang toàn bộ tài khoản liên kết qua FK `ON UPDATE CASCADE` và ghi `DEPARTMENT_RENAME`.
- **`POST /users/departments/:id/transfer`** (`ADMIN`, `200 OK`): Body `{ targetDepartmentId, scope: 'ALL' | 'SELECTED', expectedCount, userIds? }` → chuyển toàn bộ hoặc nhóm tài khoản chọn lọc sang phòng ban đích trong giao dịch `Serializable` (kiểm tra `expectedCount`, lệch trả `409`, ghi `PROFILE_UPDATE`).
- **`DELETE /users/departments/:id`** (`ADMIN`): Xóa phòng ban và ghi `DEPARTMENT_DELETE`; trả `409` nếu vẫn còn tài khoản chưa xóa mềm thuộc phòng ban đó.
- **`POST /users`** (`ADMIN`):
  - Body: `{ email, fullName, role?: RoleCode, roleId?: number, position: PositionLevel, password?, department?, employeeCode?, jobTitle? }`
  - `201`: User mới (bỏ trống `password` sẽ tự sinh mật khẩu tạm mạnh và trả kèm `temporaryPassword` + `mustChangePassword: true`).
- **`GET /users`** (`ADMIN, HR, TRAINER`):
  - Query: `page=1, limit=20, search?, role?, position?, department?, isActive?`
  - `TRAINER` chỉ nhận danh sách `EMPLOYEE` đang active rút gọn: `{ id, email, fullName, position, department }`.
- **`GET /users/audit-logs`** (`ADMIN`, `Cache-Control: private, no-store`):
  - Query: `page=1, limit=25 (tối đa 100), search?, action?: UserAuditAction, from?, to? (YYYY-MM-DD giờ Việt Nam)`.
  - Trả nhật ký quản trị bất biến trên 35 hành động thuộc 6 nhóm (`actor`, `target` với `targetEmail` có thể `null` cho tài nguyên quản trị, `action`, `previousValue`, `newValue`, `changedFields`, `enrollment` JSONB; không lưu mật khẩu/mã băm).
- **`PUT /users/:id`** (`ADMIN`): `{ email?, fullName?, position?, jobTitle?, department?, password? }` *(không nhận `employeeCode`, `role`, `roleId` — truyền vào bị `ValidationPipe` từ chối `400`)*.
- **`DELETE /users/:id`** (`ADMIN`): Xóa mềm & vô hiệu hóa phiên đăng nhập.
- **`PATCH /users/:id/role`** (`ADMIN`): Body `{ "role": "TRAINER" }` *(chặn tự đổi quyền mình / hạ Admin cuối cùng)*.
- **`PATCH /users/:id/status`** (`ADMIN`): Body `{ "isActive": false }` *(chặn tự khóa / khóa Admin cuối cùng)*.

---

### MODULE 3–6: COURSES, MODULES, FILES & LESSONS
> **Quy tắc vận hành:** Mọi vai trò (kể cả `ADMIN`) khi **Xuất bản** khóa học đều bắt buộc có `>= 1` học phần và `>= 1` bài giảng. Với các thao tác sửa/ẩn/xóa học liệu đang có học viên `IN_PROGRESS`, hệ thống chặn `TRAINER` bằng `422` nhưng cho phép `ADMIN` thực thi quyền quản trị khẩn cấp. `TRAINER` chỉ nhìn thấy và thao tác trên các khóa học do chính mình tạo.

- **Courses (`/courses`):**
  - `POST /courses`: `{ code, title, skillName, description?, estimatedHours? }` (`code` tự viết hoa, regex `^[A-Z0-9_-]{3,40}$`; `skillName` bắt buộc chọn trong 4 nhóm kỹ năng chuẩn `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps` cho Ma trận năng lực).
  - `GET /courses`: Query `page, limit, search, isPublished, mine`. Trả phân trang kèm `_count: { modules, courseEnrollments }`.
  - `GET /courses/:id`: Trả cây `modules[] -> lessons[] + quiz`. Với `EMPLOYEE`, tự gắn `state` (`LOCKED | UNLOCKED | COMPLETED`) & `lockedReason`, đồng thời ẩn `contentUrl / contentText / fileId` trong cây (gọi `GET /lessons/:id` để lấy nội dung bài đã mở khóa).
  - `PUT /courses/:id`, `PATCH /courses/:id/publish` (`{ isPublished: boolean }`), `DELETE /courses/:id`.
- **Modules:**
  - `POST /courses/:id/modules`: `{ title, description?, moduleOrder?, dayStart?, dayEnd? }` (`dayEnd >= dayStart`; khi có người học `IN_PROGRESS`, `TRAINER` chỉ thêm nối tiếp vào cuối khóa).
  - `PUT /modules/:id`, `DELETE /modules/:id`, `PUT /courses/:id/modules/order` (`{ orderedIds: string[] }`).
- **Files (`/files`):**
  - `POST /files` (`multipart/form-data`, field `file`): Chỉ nhận PDF thật (`%PDF-`, `<= 20MB`). Trả `{ id, originalName, sizeBytes, url: "/api/v1/files/:id", ... }`.
  - `GET /files/:id`: Trả binary PDF (`Content-Disposition: inline`). Kiểm tra `NOT_ENROLLED` (`403`) và `BR-02` (`422`) với `EMPLOYEE`.
- **Lessons:**
  - `POST /modules/:id/lessons`: Hỗ trợ JSON hoặc `multipart/form-data` (trường `file` nhị phân). Chung `{ title, contentType, durationMinutes?, lessonOrder?, isRequired? }`:
    - `VIDEO`: truyền `contentUrl` (`http://` hoặc `https://`).
    - `PDF`: truyền `fileId`, gửi kèm multipart `file`, hoặc `contentUrl` hợp lệ *(chặn URL YouTube và tệp video `.mp4/.webm/.mov/.m4v/.m3u8` trả `400`)*.
    - `MARKDOWN`: truyền `contentText` hoặc tải lên tệp `.md` mã hóa UTF-8 hợp lệ, không chứa byte null, dung lượng tối đa **`1 MB`** *(vi phạm trả `400`)*.
  - `GET /lessons/:id`: Trả chi tiết kèm `contentUrl, contentText, fileId` (+ `state, isCompleted` cho `EMPLOYEE`).
  - `PUT /lessons/:id` *(hỗ trợ upload thay thế PDF hoặc `.md` `<= 1 MB`; đổi `contentType` không tái sử dụng nguồn nội dung cũ)*, `DELETE /lessons/:id` *(trả kèm `referencedQuestionsCount`; chặn `TRAINER` xóa bài cuối cùng của khóa đang publish)*, `PUT /modules/:id/lessons/order` (`{ orderedIds: string[] }`).

---

### MODULE 7: LEARNING PATHS (`/api/v1/learning-paths`)
- `GET /learning-paths`: Query `targetPosition?, isMandatory?, search?` → **Trả trực tiếp mảng `[]`**: `{ id, code, title, targetPosition, description, isMandatory, estimatedDays, totalCourses, totalUnits, hasFinal }`. (`TRAINER` chỉ nhận các lộ trình có chứa ít nhất 1 khóa học active do chính mình tạo).
- `POST /learning-paths` (`HR, ADMIN`): `{ title, targetPosition, description?, isMandatory?, estimatedDays?, code? }`.
- `GET /learning-paths/:id` (nhận UUID hoặc `code` như `path-fresher-java`): Cây `pathCourses[] -> course -> modules[] -> lessons[] + quiz` (`TRAINER` xem lộ trình dùng chung sẽ bị ẩn `modules: []` của các khóa học do giảng viên khác tạo).
- `GET /learning-paths/:id/validation` (`HR, ADMIN, TRAINER`): `{ valid, unitCount, expectedUnits, hasFinal, finalIsLast, issues: [...] }` *(các khóa học phải publish và học phần cuối cùng có Quiz đã publish)*.
- `PUT /learning-paths/:id`, `DELETE /learning-paths/:id` (`HR, ADMIN`).
- `POST /learning-paths/:id/courses` (`{ courseId, stepOrder? }`), `PUT /learning-paths/:id/courses/order` (`{ orderedCourseIds }`), `DELETE /learning-paths/:id/courses/:courseId` (`HR, ADMIN`).

---

### MODULE 8: ENROLLMENTS & PATH ASSIGNMENTS (`/api/v1/enrollments`, `/api/v1/assignments/path`)
- **`POST /enrollments`** (`HR, TRAINER, ADMIN` — **Giao khóa học lẻ**):
  - Body: `{ courseId, deadline, userId? | userIds? | department? | position? }`.
- **`POST /assignments/path`** (`HR, ADMIN` — **Giao lộ trình**, kiểm tra `PathStructureValidator` với `HR`, `ADMIN` hỗ trợ `allowIncomplete`):
  - Body: `{ pathId, deadline, userId? | userIds? | department? | targetPosition?, allowIncomplete? }`.
  - **Response `201` chung của 2 API giao bài:** `{ createdCount, skippedCount, matched, enrollmentIds[], skipped: [{ userId, reason }], enrollmentId?, assignedAt?, deadline?, status? }`. *(Giao đơn lẻ bị trùng trả `409 CONFLICT`)*.
- **`GET /enrollments`**: Query `page, limit, search, type: 'COURSE'|'PATH', userId, courseId, pathId, department, status, overdue`. `HR/ADMIN` xem toàn bộ, `TRAINER` xem bài mình giao hoặc thuộc khóa mình tạo, `EMPLOYEE` xem bài của chính mình.
  - `from` và `to` lọc theo ngày giao, bao gồm cả hai ngày theo giờ Việt Nam (`YYYY-MM-DD`).
- **`PUT /enrollments/:id`** nhận `{ deadline, previousDeadline? }` cho một ghi danh. Chỉ chấp nhận hạn mới trong tương lai, sau hạn hiện tại và chưa hoàn thành.
- **`POST /enrollments/extend`** nhận `{ type, targetId, changes: [{ id, previousDeadline, deadline }] }`. Mỗi `id` là mã ghi danh trực tiếp của khóa (`COURSE`) hoặc lộ trình (`PATH`). Gửi nguyên mốc `previousDeadline` từ danh sách. HR và Admin có thể gia hạn cả hai loại. Trainer chỉ được gia hạn khóa mình giao hoặc quản lý.
  - Tab **Theo học viên** dùng cùng API với `{ type: 'MIXED', changes: [{ id, type, previousDeadline, deadline }] }`. Mỗi dòng chỉ rõ `COURSE` hoặc `PATH`. Không truyền `targetId` ở chế độ này. Backend kiểm tra quyền và hạn cũ của từng ghi danh, rồi cập nhật tất cả trong một giao dịch. `updatedCount` đếm lượt ghi danh, một người có thể có nhiều lượt.
  - Người quản trị chọn ngày hạn mới theo giờ Việt Nam. Chỉ gửi các ghi danh có hạn sớm hơn ngày đã chọn.
  - Kết quả `{ updatedCount }`. Nếu một bản ghi không còn hợp lệ, toàn bộ giao dịch bị hủy. Tải lại danh sách trước khi xác nhận lại. Mỗi thay đổi thành công được ghi nhật ký và xóa nhắc hạn cũ của cả người học và người giao.
  - Cả hai API gia hạn đều tạo một thông báo `DEADLINE_REMINDER` trong hệ thống cho mỗi học viên được đổi hạn. Thông báo ghi hạn cũ và mới theo giờ Việt Nam, kèm `refType` và `refId` trỏ đến khóa học hoặc lộ trình. Các lần gia hạn tiếp theo giữ lại thông báo này.
- **`DELETE /enrollments/:id`** (`HR, ADMIN`): Hủy ghi danh nhưng bảo toàn lịch sử `UserProgress` và `QuizAttempt`.

---

### MODULE 9 & 10: PROGRESS & NOTIFICATIONS
- **`GET /progress/my-progress`**: Trả `{ userId, paths[], courses[], nextUp, upcomingDeadlines[] }` *(tự động gán lộ trình chuẩn theo cấp bậc nếu `EMPLOYEE` chưa có `PathEnrollment`)*.
- **`POST /progress/update`** (`EMPLOYEE`): Body `{ "lessonId": "...", "isCompleted": true }` → `{ lessonId, isCompleted, completedAt, moduleState, quizUnlocked, nextUnlocked }`.
- **`GET /notifications`**: Query `page, limit, unreadOnly` → phân trang chuẩn `{ data[], total, page, limit, totalPages }` + **`unreadCount`**.
- **`PATCH /notifications/:id/read`**, **`PATCH /notifications/read-all`** (`{ updatedCount, readAt }`), **`POST /notifications/reminders/run`** (`ADMIN, HR` → `{ scannedCount, remindersSent, overdueMarked }`).

---

**Ghi danh và báo cáo**

- Nhật ký quản trị ghi nhận giao bài thủ công, đổi hạn và hủy ghi danh theo từng người với các mã `ENROLL`, `DEADLINE_CHANGE`, `UNENROLL`. Có thể tìm theo mã hoặc tên khóa và lộ trình. Khi hủy, hệ thống lưu trạng thái, hạn, tiến độ và ngày hoàn thành trước khi gỡ. Điểm thi và tiến độ từng bài vẫn được giữ.
- Nếu một học phần không có quiz đã xuất bản và chỉ có bài tự chọn, mọi bài trong học phần đó đều tính vào tiến độ và điều kiện mở khóa. Nếu có quiz đã xuất bản, chỉ các bài bắt buộc và quiz được tính.
- Ma trận hiển thị nhân viên đang hoạt động. Trainer xem học viên được mình giao khóa hoặc thuộc khóa mình quản lý. Điểm ma trận và Excel của Trainer chỉ tính quiz thuộc khóa của Trainer. HRM và ma trận dùng điểm cao nhất từng quiz đã nộp, sau đó tính trung bình theo nhóm kỹ năng.
- Đồng bộ HRM giữ nguyên khóa tài khoản. Nhân sự đã khóa không được tự gán lộ trình khi đồng bộ và không nhận nhắc hạn.

### MODULE 11: QUIZZES & QUESTIONS (`/api/v1/quizzes`, `/api/v1/modules/:moduleId/quiz`, `/api/v1/questions`)
> Hệ thống MVP v1.0 sử dụng câu hỏi **trắc nghiệm 1 đáp án đúng (MCQ `2–6` lựa chọn `A–F`)** (`options: [{ key, text }]` + `selectedOption`). Màn hình biên soạn và lịch sử phiên bản giữ thứ tự câu hỏi cố định theo ID tuần tự thời gian (UUID v7, `orderBy: { id: 'asc' }`). Từ PR #124, mỗi đề có cờ `shuffleQuestions` (mặc định `true`) trộn thứ tự câu hỏi 1 lần bằng Fisher–Yates khi bắt đầu phiên mới (giữ nguyên khi F5/resume, giữ nguyên thứ tự phương án `options`, chỉ áp dụng cho lượt mới và không tạo `versionId` mới).

- **`GET /quizzes/:id`**:
  - **`EMPLOYEE`:** Kiểm tra mở khóa `BR-02`. Trả `{ id, moduleId, title, passingScore, timeLimitMin, quizType, maxAttempts, shuffleQuestions, isPublished, attemptsUsed, remainingAttempts, bestScore, hasPassed, attemptHistory[], activeSession, questionCount, module: { id, title, moduleOrder, courseId }, questions }` — **khi chưa có phiên đang làm (`activeSession === null`), `questions` là mảng rỗng `[]`**; chỉ trả nội dung câu hỏi (ẩn hoàn toàn `correctAnswer` & `explanation`) trong phiên đang làm.
  - **`HR`:** Chỉ xem được đề của khóa học đã xuất bản và **bị ẩn hoàn toàn `correctAnswer` & `explanation`**.
  - **`TRAINER` (chủ khóa học) & `ADMIN`:** Trả đầy đủ cả `shuffleQuestions`, câu hỏi `isActive = false`, `correctAnswer`, `explanation`, `relatedLesson { id, title, lessonOrder }` và `_count: { quizAttempts }`. (`TRAINER` không phải chủ khóa học nhận `404`).
- **`POST /quizzes/:id/start`** (`EMPLOYEE`):
  - Mỗi cặp học viên và đề chỉ có một phiên đang mở trên PostgreSQL. Nếu `shuffleQuestions = true`, câu hỏi được trộn 1 lần bằng Fisher–Yates khi tạo phiên mới; mở lại/F5 trả về cùng mã phiên, cùng thứ tự câu hỏi đã đóng băng, ngưỡng điểm và mốc thời gian ban đầu.
  - `200 OK` trả `{ attemptId, quizId, startedAt, expiresAt, remainingSeconds, title, passingScore, maxAttempts, timeLimitMin, questions }`. Câu hỏi không chứa đáp án đúng. Hết lượt trả `422 QUIZ_MAX_ATTEMPTS_REACHED`.
- **`POST /quizzes/:id/submit`** (`EMPLOYEE`):
  - Body: `{ "attemptId": "<mã từ /start>", "answers": [{ "questionId": "...", "selectedOption": "A" }] }`
  - Gửi lại cùng `attemptId` trả kết quả đã lưu, không chấm lại. Thiếu mã trả `400`, mã lạ hoặc sai người dùng trả `409`. Chấm điểm theo `questionId` từ `QuizSession.snapshot` và tính `versionId` (SHA-256) trên thứ tự biên soạn UUID v7 nên trộn câu không tạo phiên bản đề mới.
  - `201`: `{ attemptId, score, isPassed, attemptNumber, maxAttempts, remainingAttempts, suggestedLessons: [{ lessonId, lessonTitle }] }` *(chặn `422 QUIZ_MAX_ATTEMPTS_REACHED` nếu hết lượt; quá hạn giờ + 15s ân hạn mạng sẽ ghi nhận 1 lượt `EXPIRED`, `0%` và trả `422`)*.
- **`GET /quizzes/:id/retake-suggestions`**:
  - `{ quizId?, lastAttemptScore?, message, suggestedLessons: [{ lessonId, lessonTitle }] }` *(nếu học viên đã có bất kỳ lượt nào Đạt thì trả thông báo đã hoàn thành kèm `suggestedLessons: []`; nếu chưa đạt thì hiển thị theo đúng `passingScore` cấu hình của đề)*.
- **Quản trị Đề thi & Câu hỏi (`TRAINER` owner / `ADMIN`):**
  - `POST /modules/:moduleId/quiz`: `{ title, passingScore?: 70..100, timeLimitMin?: 1..240 | null, maxAttempts?: 1..20, shuffleQuestions?: boolean (default true), isPublished?: false }` *(quan hệ 1-1 với học phần, trùng trả `409`; chỉ `timeLimitMin` cho phép `null`)*.
  - `PUT /quizzes/:id`: Cập nhật từng phần cấu hình (`title`, `quizType`, `passingScore`, `timeLimitMin` cho phép `null`, `maxAttempts`, `shuffleQuestions`, `isPublished`) kèm tùy chọn khóa lạc quan `expected` chứa giá trị gốc của các trường đang sửa — nếu giá trị gốc đã thay đổi đồng thời trả `409 CONFLICT` và không ghi audit; khi thành công ghi `QUIZ_SETTINGS_CHANGE` gồm cả `shuffleQuestions` (`Bật`/`Tắt`) *(bắt buộc `>= 1` câu hỏi `isActive = true` khi bật `isPublished: true` đối với cả `TRAINER` và `ADMIN`; chặn `TRAINER` hủy xuất bản khi khóa học đang có học viên `IN_PROGRESS`)*.
  - `DELETE /quizzes/:id` chặn cả Admin và Trainer khi có phiên đang mở hoặc có kết quả. Trainer còn bị chặn khi đề đang xuất bản và có người học.
  - `GET /quizzes/:id/versions` liệt kê các phiên bản đã có kết quả. `GET /quizzes/:id/versions/:versionId` trả đề và đáp án gốc (theo thứ tự biên soạn UUID v7) cho Admin hoặc Trainer phụ trách. Lượt thi cũ thiếu bản chụp vẫn giữ điểm.
  - `POST /quizzes/:id/questions`: `{ questionText, options: [{ key, text }] (2–6 lựa chọn), correctAnswer, relatedLessonId?, skillName?, explanation?, conceptTag?, isActive? }` *(tự động kế thừa `Course.skillName` nếu bỏ trống `skillName`)*.
  - `PUT /questions/:id`, `DELETE /questions/:id` *(xóa mềm; chặn `TRAINER` tắt/xóa câu active cuối cùng nếu đề đang `isPublished: true`)*.
  - `GET /quizzes/questions-template`: Tải file mẫu `mau-nhap-cau-hoi-quiz.xlsx`.
  - `POST /quizzes/:id/questions/import-excel` (`multipart/form-data`: `file`, `mode?: 'append' | 'replace'`, tối đa `5 MB` / `500` câu).

---

### MODULE 12: REPORTS & COMPETENCY MATRIX (`/api/v1/reports`, `/api/v1/competency`)
- **`GET /reports/dashboard`**: Query `from?, to?` (`YYYY-MM-DD`). Trả cấu trúc tự động theo 4 Role (`ADMIN/HR`, `TRAINER`, `EMPLOYEE`).
  - Với Admin, HR và Trainer, `roster` tổng hợp trạng thái hiện tại của các lượt ghi danh được giao trong kỳ và còn hiển thị ở trang Ghi danh. Các nhóm `departments` và `programs` xếp theo số lượt quá hạn giảm dần. Trainer chỉ quản lý ghi danh khóa học thuộc phạm vi của mình. Số liệu báo cáo lịch sử vẫn giữ các lượt hoàn thành của chương trình đã gỡ.
- **`GET /reports/competency-matrix`** (`HR, ADMIN, TRAINER` — query `department?, learningPathId?, position?`):
  - Đo mức độ thành thạo theo **`MAX(score)` (`bestScore`)** của từng học viên trên mỗi kỹ năng (`PASSED | GAP | NOT_ASSESSED`).
- **`GET /reports/competency-matrix/me`**: Hồ sơ năng lực cá nhân của người đang đăng nhập (tổng hợp cả Lộ trình lẫn Khóa học lẻ; kỹ năng chưa thi giữ `score: null`, `status: 'NOT_ASSESSED'`).
- **`GET /reports/competency-matrix/export`** (`HR, ADMIN, TRAINER` — query `department?, position?, learningPathId?, status?: 'PASSED'|'GAP'|'NOT_ASSESSED', search?`): Tải tệp `.xlsx` khớp đủ 5 bộ lọc cùng sheet `Position Summary` đồng bộ; ô chưa thi hiển thị `"Chưa đánh giá"`.
- **`GET /reports/course-options`** (`HR, ADMIN, TRAINER`): Danh sách khóa học dùng tra cứu báo cáo, bao gồm cả khóa đã xóa mềm nhưng còn lịch sử ghi danh hoặc lượt thi.
- **`GET /reports/completion`** (`HR, ADMIN, TRAINER` — query `department?, position?, learningPathId?, courseId?, year?, quarter?`): Hỗ trợ lọc theo năm/quý giờ Việt Nam (`quarter` bắt buộc kèm `year`, thiếu `year` trả `400`); bảo toàn lịch sử các ghi danh `COMPLETED` của khóa đã xóa mềm.
- **`GET /reports/quiz-scores`** (`HR, ADMIN, TRAINER` — query hiệu lực `courseId?, learningPathId?, year?, quarter?`; *lưu ý `department`/`position` hiện chưa được áp dụng lọc trong `reports.service.ts`*):
  - Đo hiệu suất theo toàn bộ lượt thi (`Attempt-based`); `overallAvgScore` chỉ tính trung bình trên các đề đã có ít nhất 1 lượt làm bài (`totalAttempts > 0`).
- **`POST /competency/recalculate`** (`ADMIN, HR`): `{ processedUsers, updatedRecords }`.

---

### MODULE 13: HRM INTEGRATION (`/api/v1/hrm`)
- **`GET /hrm/employees`** (Header `x-api-key` hoặc JWT `ADMIN, HR`; query `department?, status?: 'ACTIVE'|'RESIGNED'`).
- **`POST /hrm/sync-users`** (Header `x-api-key` hoặc JWT `ADMIN, HR`): Đồng bộ tạo mới, đổi chức danh hoặc vô hiệu hóa nhân sự nghỉ việc và ghi `hrm_sync_logs`.
- **`GET /hrm/sync-logs`**, **`GET /hrm/sync-logs/:id`**, **`GET /hrm/training-status`** (JWT `ADMIN, HR`; trang 1 không lọc của `training-status` trả kèm mảng `departments[]` và bảo toàn lịch sử `COMPLETED` của khóa đã xóa).

---

### MODULE 14: AI TUTOR – RAG (`/api/v1/ai`)
- **`GET /ai/status`** (`EMPLOYEE` — query `courseId?, lessonId?`): Kiểm tra trạng thái sẵn sàng theo phạm vi (`state`, `ready`, số lượng bài giảng / đoạn học liệu đã nhúng vector).
- **`POST /ai/chat`** (`EMPLOYEE`): Body `{ question, courseId?, lessonId?, sessionId? }` → Trả lời học liệu qua `pgvector` kèm trích dẫn `citations[]` (chỉ truy xuất trên các bài giảng thuộc khóa đã ghi danh và đã mở khóa `BR-02`; giới hạn tần suất câu hỏi/phút).
- **`GET /ai/sessions`**, **`GET /ai/sessions/:id`**, **`DELETE /ai/sessions/:id`** (`EMPLOYEE`): Quản lý lịch sử phiên hội thoại AI của chính học viên.
- **`POST /ai/index/lesson/:lessonId`** (`TRAINER` owner, `ADMIN`): Lập chỉ mục vector thủ công cho 1 bài học.
- **`POST /ai/index/rebuild`** (`ADMIN`): Body `{ courseId?, force? }` → Đồng bộ chỉ mục vector toàn hệ thống (dùng sau khi `db:seed`).
