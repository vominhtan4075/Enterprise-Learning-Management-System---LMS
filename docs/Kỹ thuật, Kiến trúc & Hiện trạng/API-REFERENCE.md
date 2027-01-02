# Tài Liệu Đặc Tả API (API Reference) — Corporate LMS

## 1. Phạm vi và thông tin kết nối

Tài liệu này là nguồn chuẩn duy nhất trong `docs/` mô tả toàn bộ **16 controllers / 91 REST endpoints** của backend NestJS dưới tiền tố `/api/v1`, đối chiếu trực tiếp với mã nguồn nhánh `develop` tại commit `9489640` (ngày `02/01/2027`, sau PR #101–#131). Chi tiết JSON request/response mẫu, tham số truy vấn, ràng buộc DTO và mã trạng thái HTTP từng phân hệ xem tại [API-CONTRACT-EXAMPLES.md](./API-CONTRACT-EXAMPLES.md).

Thuật ngữ nghiệp vụ thống nhất xem tại [GLOSSARY.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/GLOSSARY.md).

| Môi trường | Base URL | Reverse Proxy & Swagger |
| :--- | :--- | :--- |
| Local / Docker / CI | `http://localhost:3000/api/v1` | `PORT=3000`, `TRUST_PROXY_HOPS=0`, `ENABLE_SWAGGER=true` (`/api/docs`) |
| Docker Staging cục bộ | `http://localhost:8080/api/v1` | 1 lớp Nginx (`TRUST_PROXY_HOPS=1`), `ENABLE_SWAGGER=true` |
| Azure VM Staging | `https://novatech-lms.duckdns.org/api/v1` | 2 lớp Caddy v2 (HTTPS) → Nginx `127.0.0.1:8080` (`TRUST_PROXY_HOPS=2`), `ENABLE_SWAGGER=true` |
| Production (mặc định) | Theo tên miền triển khai | `ENABLE_SWAGGER=false` (tắt mặc định khi `NODE_ENV=production`) |

## 2. Cơ chế xác thực, bảo mật HTTP và quy ước chung

### 2.1 Xác thực, phiên 8 giờ và bảo vệ CSRF
- Mọi endpoint mặc định yêu cầu `Authorization: Bearer <accessToken>` (JWT HS256, hạn `JWT_EXPIRES_IN=45m`, lưu trong `sessionStorage` phía frontend). Ngoại lệ duy nhất không cần xác thực là `GET /api/v1/health`, `POST /api/v1/auth/login` và `POST /api/v1/auth/refresh`.
- Hai endpoint `/api/v1/hrm/employees` và `/api/v1/hrm/sync-users` dùng `@AllowApiKey()` kết hợp `ApiKeyGuard`, chấp nhận header `x-api-key` (so khớp hằng thời gian `timingSafeEqual` với `HRM_API_KEY`) hoặc JWT của vai trò `HR`/`ADMIN`. Request không xác thực bị từ chối `401`.
- Đăng nhập tạo bản ghi `AuthSession` trên PostgreSQL có hạn cố định **8 giờ** (`SESSION_MS`) và đặt cookie `lms_refresh` (`HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/v1/auth`, kèm `Cache-Control: no-store`).
- Gọi `POST /api/v1/auth/refresh` bắt buộc gửi kèm cookie `lms_refresh` và header `X-LMS-Session: <sessionId>`. Backend kiểm tra `Origin` (dựa trên `request.protocol` sau `TRUST_PROXY_HOPS`) đối chiếu `CORS_ORIGINS`, xoay vòng `refreshHash` nguyên tử (compare-and-swap) và giữ nguyên mốc hết hạn 8 giờ ban đầu. Phía frontend (`frontend/src/lib/api-client.ts`) dùng `navigator.locks` theo `lms-refresh-{sessionId}` để tránh nhiều tab cùng xoay vòng token, và chỉ bật `credentials: 'include'` cho các đường dẫn `/auth/*`.

### 2.2 Giới hạn tốc độ, dung lượng tải lên và bảo mật vận hành
- Chuỗi 4 Global Guards chạy theo thứ tự: `ThrottlerGuard` → `JwtAuthGuard` → `MustChangePasswordGuard` → `RolesGuard`.
- Giới hạn tần suất:
  - Toàn cục: cấu hình qua `THROTTLE_GLOBAL_LIMIT` (mặc định `200` yêu cầu / 60 giây / IP, dùng `TRUST_PROXY_HOPS` lấy IP thật).
  - `POST /api/v1/auth/login`: `10` yêu cầu / 60 giây / IP (nới lên `30/phút` khi `NODE_ENV=test && LMS_E2E=true`), kết hợp khóa đăng nhập sai 5 lần / 15 phút theo cặp `IP + Email` trên Redis (`lms:login-fail:*`).
  - `POST /api/v1/auth/refresh`: `30` yêu cầu / 60 giây / IP.
  - `POST /api/v1/ai/chat`: `15` câu hỏi / 60 giây / `userId` (sliding-window Lua script trên Redis; trả `503` nếu Redis gián đoạn).
- Giới hạn payload và tệp tải lên: JSON/URL-encoded tối đa `1 MB`; tệp `.md` tối đa `1 MB` (UTF-8 hợp lệ, không chứa byte null); tệp Excel import tối đa `5 MB` / `500` câu hỏi (kiểm tra chữ ký ZIP `PK\x03\x04`); tệp PDF tối đa `20 MB` (kiểm tra magic bytes `%PDF-`; Nginx `client_max_body_size 25M`).
- Validation đầu vào: `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` tự động từ chối (`400`) mọi trường không khai báo trong DTO.
- Bảo mật tầng HTTP và log: bật `helmet()`, `compression()`, CORS theo `CORS_ORIGINS` (`credentials: true`); Nginx bổ sung `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`. Mọi request gắn header `x-request-id`; Pino log tự động che `authorization`, `cookie`, `set-cookie`, `x-api-key` và các trường mật khẩu.

### 2.3 Định dạng phân trang và phản hồi
- `RESPONSE_ENVELOPE` mặc định `false`: API thành công trả JSON gốc (xem [ADR-004](../adr/004-raw-json-api-and-immutable-quiz-snapshot.md)).
- Danh sách phân trang chuẩn dùng cấu trúc `{ data, total, page, limit, totalPages }`. Ngoại lệ:
  - `GET /api/v1/learning-paths` trả mảng `[]`.
  - `GET /api/v1/hrm/employees` trả `{ mockEmployees, data: { total, mockEmployees } }`.
  - `GET /api/v1/users`: `ADMIN` và `HR` nhận mảng `[]` nếu không truyền query và nhận phân trang nếu có query; `TRAINER` luôn nhận cấu trúc phân trang `{ data, total, page, limit, totalPages }`.
  - `GET /api/v1/notifications` trả phân trang chuẩn kèm trường `unreadCount`.

---

## 3. Danh mục đầy đủ 91 REST Endpoints (16 Controllers)

Quyền trong bảng bám sát `@Roles`, `@Public`, `@AllowApiKey` và kiểm tra phạm vi trong service. `JWT (scope)` nghĩa là cần JWT hợp lệ và backend lọc tiếp dữ liệu theo vai trò hoặc quyền sở hữu.

### 3.1 Health và Xác thực (7 endpoints — `health`, `auth`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Kiểm tra trạng thái backend, uptime, PostgreSQL và Redis *(lưu ý kỹ thuật ở Mục 6 khi DB lỗi)*. |
| `POST` | `/api/v1/auth/login` | Public | Đăng nhập (10 req/phút, kiểm tra Origin), tạo `AuthSession` 8 giờ, đặt cookie `lms_refresh` và trả JWT `45m`, `session`, `user`. |
| `POST` | `/api/v1/auth/refresh` | Public (cookie + `X-LMS-Session`) | Xoay vòng refresh token nguyên tử (30 req/phút, kiểm tra Origin), cấp JWT mới giữ nguyên hạn 8 giờ. |
| `GET` | `/api/v1/auth/me` | JWT | Trả hồ sơ người đang đăng nhập (gọi được cả khi `mustChangePassword = true`). |
| `PUT` | `/api/v1/auth/me` | JWT | Cập nhật họ tên hiển thị (`fullName`, 2–100 ký tự). |
| `POST` | `/api/v1/auth/change-password` | JWT | Đổi mật khẩu (khác mật khẩu cũ, đủ 5 quy tắc mạnh), tăng `tokenVersion`, xóa mọi `auth_sessions` của user và xóa cookie `lms_refresh`. |
| `POST` | `/api/v1/auth/logout` | JWT | Xóa riêng phiên trình duyệt hiện tại (`sid`) trong `auth_sessions` và xóa cookie `lms_refresh`. |

### 3.2 Người dùng, Phòng ban và Nhật ký quản trị (12 endpoints — `users`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/departments` | `ADMIN`, `HR`, `TRAINER` | Danh mục phòng ban chuẩn hóa; trường `userCount` chỉ trả về cho `ADMIN`. |
| `POST` | `/api/v1/users/departments` | `ADMIN` | Tạo phòng ban mới (tối đa 120 ký tự, duy nhất không phân biệt hoa/thường, cấm `"unassigned"`), ghi `DEPARTMENT_CREATE`. |
| `PATCH` | `/api/v1/users/departments/:id` | `ADMIN` | Đổi tên phòng ban, tự đồng bộ `users.department` qua FK `ON UPDATE CASCADE`, ghi `DEPARTMENT_RENAME`. |
| `POST` | `/api/v1/users/departments/:id/transfer` | `ADMIN` | Chuyển nhân sự (`scope: 'ALL' | 'SELECTED'`, `expectedCount`, `userIds?`) trong transaction `Serializable` (lệch trả `409`), ghi `PROFILE_UPDATE`. |
| `DELETE` | `/api/v1/users/departments/:id` | `ADMIN` | Xóa phòng ban và ghi `DEPARTMENT_DELETE`; chặn `409` nếu còn tài khoản chưa xóa mềm. |
| `POST` | `/api/v1/users` | `ADMIN` | Tạo tài khoản; bỏ trống mật khẩu sẽ tự sinh `temporaryPassword` mạnh và bật `mustChangePassword = true`. |
| `GET` | `/api/v1/users` | `ADMIN`, `HR`, `TRAINER` | Tìm kiếm, lọc, phân trang; `TRAINER` chỉ thấy danh sách `EMPLOYEE` active rút gọn (luôn dạng phân trang). |
| `GET` | `/api/v1/users/audit-logs` | `ADMIN` | Tra cứu nhật ký quản trị 35 hành động (`Cache-Control: private, no-store`), lọc `search`, `action`, `from`/`to` (giờ VN). |
| `PUT` | `/api/v1/users/:id` | `ADMIN` | Cập nhật `email?`, `fullName?`, `position?`, `jobTitle?`, `department?`, `password?` *(không nhận `employeeCode`, `role`, `roleId` — truyền vào sẽ bị từ chối `400`)*. |
| `PATCH` | `/api/v1/users/:id/role` | `ADMIN` | Đổi vai trò (chặn tự hạ quyền hoặc hạ Admin cuối cùng), ghi `ROLE_CHANGE`. |
| `PATCH` | `/api/v1/users/:id/status` | `ADMIN` | Khóa/mở khóa tài khoản (chặn tự khóa hoặc khóa Admin cuối cùng), ghi `LOCK`/`UNLOCK`. |
| `DELETE` | `/api/v1/users/:id` | `ADMIN` | Xóa mềm tài khoản, thu hồi phiên và ghi `DELETE`. |

### 3.3 Khóa học, Học phần, Bài giảng và Tệp PDF (17 endpoints — `courses`, `modules`, `lessons`, `files`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/courses` | `TRAINER`, `ADMIN` | Tạo khóa học nháp; bắt buộc `skillName` thuộc 4 nhóm `COURSE_SKILLS` (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`). |
| `GET` | `/api/v1/courses` | JWT (scope) | Danh sách khóa học (`ADMIN`: tất cả; `HR`: published; `TRAINER`: khóa mình tạo; `EMPLOYEE`: khóa được giao). |
| `GET` | `/api/v1/courses/:id` | JWT (scope) | Cây `Course → Module → Lesson + Quiz`; học viên nhận trạng thái mở khóa `BR-02` và bị ẩn `contentUrl`/`contentText`/`fileId`. |
| `PUT` | `/api/v1/courses/:id` | `TRAINER` (owner), `ADMIN` | Cập nhật khóa học (`TRAINER` không đổi được `code` khi đã có học viên ghi danh). |
| `PATCH` | `/api/v1/courses/:id/publish` | `TRAINER` (owner), `ADMIN` | Xuất bản/ẩn nháp (bắt buộc `>= 1` học phần và `>= 1` bài giảng cho mọi vai trò). |
| `DELETE` | `/api/v1/courses/:id` | `TRAINER` (owner), `ADMIN` | Xóa mềm khóa học (`TRAINER` bị chặn khi đang có người học hoặc thuộc lộ trình active). |
| `POST` | `/api/v1/courses/:id/modules` | `TRAINER` (owner), `ADMIN` | Tạo học phần (`dayEnd >= dayStart`). |
| `PUT` | `/api/v1/modules/:id` | `TRAINER` (owner), `ADMIN` | Cập nhật học phần. |
| `DELETE` | `/api/v1/modules/:id` | `TRAINER` (owner), `ADMIN` | Xóa mềm học phần theo ràng buộc tiến độ/quiz. |
| `PUT` | `/api/v1/courses/:id/modules/order` | `TRAINER` (owner), `ADMIN` | Sắp xếp thứ tự học phần (`{ orderedIds }`). |
| `POST` | `/api/v1/modules/:id/lessons` | `TRAINER` (owner), `ADMIN` | Tạo bài `VIDEO`/`PDF`/`MARKDOWN`; hỗ trợ multipart PDF (`<= 20 MB`) hoặc `.md` UTF-8 (`<= 1 MB`); chặn link video ở loại PDF. |
| `GET` | `/api/v1/lessons/:id` | JWT (scope) | Chi tiết nội dung bài học; kiểm tra `NOT_ENROLLED` (`403`) và `BR02_LOCK_CONSTRAINT` (`422`) với `EMPLOYEE`. |
| `PUT` | `/api/v1/lessons/:id` | `TRAINER` (owner), `ADMIN` | Cập nhật bài học (hỗ trợ thay tệp PDF/`.md`; đổi `contentType` không tái sử dụng nguồn cũ). |
| `DELETE` | `/api/v1/lessons/:id` | `TRAINER` (owner), `ADMIN` | Xóa mềm bài học, trả kèm `referencedQuestionsCount`. |
| `PUT` | `/api/v1/modules/:id/lessons/order` | `TRAINER` (owner), `ADMIN` | Sắp xếp thứ tự bài học (`{ orderedIds }`). |
| `POST` | `/api/v1/files` | `TRAINER`, `ADMIN` | Upload PDF (`multipart/form-data`, field `file`, `%PDF-`, `<= 20 MB`), lưu SHA-256 checksum. |
| `GET` | `/api/v1/files/:id` | JWT (scope) | Stream PDF inline; kiểm tra ghi danh/`BR-02` với `EMPLOYEE` và quyền sở hữu với `TRAINER`. |

### 3.4 Lộ trình học tập (9 endpoints — `learning-paths`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/learning-paths` | JWT (scope) | Trả mảng lộ trình theo phạm vi vai trò, lọc `targetPosition`, `isMandatory`, `search`. |
| `POST` | `/api/v1/learning-paths` | `HR`, `ADMIN` | Tạo lộ trình mới theo `PositionLevel`. |
| `GET` | `/api/v1/learning-paths/:id` | JWT (scope) | Chi tiết lộ trình (nhận UUID hoặc `code`); `TRAINER` bị ẩn `modules: []` của khóa giảng viên khác. |
| `GET` | `/api/v1/learning-paths/:id/validation` | `HR`, `ADMIN`, `TRAINER` (scope) | Kiểm định cấu trúc (mọi khóa đã xuất bản, không có học phần rỗng, học phần cuối có quiz xuất bản). |
| `PUT` | `/api/v1/learning-paths/:id` | `HR`, `ADMIN` | Cập nhật thông tin lộ trình. |
| `DELETE` | `/api/v1/learning-paths/:id` | `HR`, `ADMIN` | Lưu trữ lộ trình (`archivedAt`, chặn `PATH_IN_USE` với `HR`). |
| `POST` | `/api/v1/learning-paths/:id/courses` | `HR`, `ADMIN` | Thêm khóa học đã xuất bản vào lộ trình. |
| `PUT` | `/api/v1/learning-paths/:id/courses/order` | `HR`, `ADMIN` | Sắp xếp thứ tự khóa học (`{ orderedCourseIds }`). |
| `DELETE` | `/api/v1/learning-paths/:id/courses/:courseId` | `HR`, `ADMIN` | Gỡ khóa học khỏi lộ trình. |

### 3.5 Ghi danh, Gia hạn và Tiến độ (8 endpoints — `enrollments`, `progress`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/enrollments` | `HR`, `TRAINER`, `ADMIN` | Giao khóa học lẻ theo `userId`, `userIds`, `department` hoặc `position` (tối đa 500 người/lần). |
| `POST` | `/api/v1/assignments/path` | `HR`, `ADMIN` | Giao lộ trình cho cá nhân hoặc nhóm (kiểm tra validator; `ADMIN` hỗ trợ `allowIncomplete`). |
| `GET` | `/api/v1/enrollments` | JWT (scope) | Danh sách ghi danh theo phạm vi; hỗ trợ `search` server-side (escape `%`/`_`/`\`), `from`/`to` (giờ VN), `department`, `status`, `overdue`, `type`, `courseId`, `pathId`, `userId`. |
| `POST` | `/api/v1/enrollments/extend` | `HR`, `TRAINER` (scope), `ADMIN` | Gia hạn hàng loạt nguyên tử (`COURSE`, `PATH`, `MIXED`) kèm `previousDeadline` (`409`), reset `reminder:<id>:*`, tạo `DEADLINE_REMINDER` và ghi `DEADLINE_CHANGE`; `TRAINER` bị chặn `403` trên `PATH`. |
| `PUT` | `/api/v1/enrollments/:id` | `HR`, `TRAINER` (scope), `ADMIN` | Gia hạn một ghi danh kèm `previousDeadline` khóa lạc quan. |
| `DELETE` | `/api/v1/enrollments/:id` | `HR`, `ADMIN` | Hủy ghi danh, bảo toàn `UserProgress`/`QuizAttempt`, ghi `UNENROLL` kèm snapshot JSONB `enrollment`. |
| `GET` | `/api/v1/progress/my-progress` | JWT | Tiến độ cá nhân (`paths`, `courses`, `nextUp`, `upcomingDeadlines`); tự kích hoạt onboarding cho `EMPLOYEE` nếu chưa có lộ trình. |
| `POST` | `/api/v1/progress/update` | `EMPLOYEE` | Đánh dấu hoàn thành bài học (`isCompleted: true`) và cập nhật trạng thái mở khóa theo `requiredLessons`. |

### 3.6 Đề kiểm tra và Câu hỏi (14 endpoints — `quiz`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/modules/:moduleId/quiz` | `TRAINER` (owner), `ADMIN` | Tạo quiz (1-1 với học phần), hỗ trợ `shuffleQuestions` (boolean, mặc định `true`), `timeLimitMin` cho phép `null`. |
| `GET` | `/api/v1/quizzes/questions-template` | `TRAINER`, `ADMIN` | Tải tệp mẫu `mau-nhap-cau-hoi-quiz.xlsx`. |
| `GET` | `/api/v1/quizzes/:id` | JWT (scope) | `EMPLOYEE` chưa mở phiên chỉ nhận thông tin đề, `questionCount`, lịch sử và `questions: []`; trong phiên nhận câu hỏi ẩn đáp án; `HR` xem đề ẩn đáp án (khóa published); `TRAINER` owner/`ADMIN` xem đầy đủ. |
| `GET` | `/api/v1/quizzes/:id/retake-suggestions` | JWT | Trả gợi ý bài học ôn tập từ lượt thi gần nhất của người gọi *(API backend, không gọi từ FE)*. |
| `PUT` | `/api/v1/quizzes/:id` | `TRAINER` (owner), `ADMIN` | Cập nhật từng phần cấu hình kèm khóa lạc quan `expected` (`409` nếu lệch, không ghi audit), ghi `QUIZ_SETTINGS_CHANGE`. |
| `GET` | `/api/v1/quizzes/:id/versions` | `TRAINER` (owner), `ADMIN` | Danh sách phiên bản đề (`{ id, firstUsed, attempts }`) đã có lượt thi. |
| `GET` | `/api/v1/quizzes/:id/versions/:versionId` | `TRAINER` (owner), `ADMIN` | Đọc `QuizSnapshot` đóng băng (thứ tự biên soạn UUID v7) của phiên bản tương ứng. |
| `DELETE` | `/api/v1/quizzes/:id` | `TRAINER` (owner), `ADMIN` | Xóa đề thi; chặn `422` với cả `ADMIN` lẫn `TRAINER` nếu đã có `QuizAttempt` hoặc `QuizSession` đang mở. |
| `POST` | `/api/v1/quizzes/:id/start` | `EMPLOYEE` | Mở hoặc khôi phục phiên thi `QuizSession` bền vững trên PostgreSQL; trộn câu 1 lần bằng Fisher–Yates khi tạo phiên mới nếu `shuffleQuestions = true`. |
| `POST` | `/api/v1/quizzes/:id/submit` | `EMPLOYEE` | Nộp bài với `{ attemptId, answers }` (idempotent theo `attemptId`), chấm trực tiếp từ `QuizSession.snapshot`, tính `versionId` theo thứ tự UUID v7; quá hạn + 15s ghi `EXPIRED` (`0%`, `422`). |
| `POST` | `/api/v1/quizzes/:id/questions` | `TRAINER` (owner), `ADMIN` | Tạo câu hỏi trắc nghiệm MCQ (`2–6` phương án `A–F`). |
| `PUT` | `/api/v1/questions/:id` | `TRAINER` (owner), `ADMIN` | Cập nhật câu hỏi. |
| `DELETE` | `/api/v1/questions/:id` | `TRAINER` (owner), `ADMIN` | Xóa mềm câu hỏi (`deletedAt`, `isActive: false`) để bảo toàn snapshot cũ. |
| `POST` | `/api/v1/quizzes/:id/questions/import-excel` | `TRAINER` (owner), `ADMIN` | Import `.xlsx` (`<= 5 MB`, `<= 500` câu), `mode=append|replace`, atomic rollback nếu có dòng lỗi. |

### 3.7 Thông báo, Báo cáo và Năng lực (12 endpoints — `notifications`, `reports`, `competency`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | JWT (cá nhân) | Danh sách thông báo phân trang kèm `unreadCount`, lọc `unreadOnly`. |
| `PATCH` | `/api/v1/notifications/:id/read` | JWT (cá nhân) | Đánh dấu 1 thông báo đã đọc. |
| `PATCH` | `/api/v1/notifications/read-all` | JWT (cá nhân) | Đánh dấu toàn bộ thông báo của mình đã đọc. |
| `POST` | `/api/v1/notifications/reminders/run` | `HR`, `ADMIN` | Kích hoạt quét nhắc hạn (`D-3`, `D-1`, `D-0`) và chuyển trạng thái `OVERDUE`. |
| `GET` | `/api/v1/reports/dashboard` | JWT (theo vai trò) | Dashboard `ADMIN/HR`, `TRAINER` hoặc `EMPLOYEE` (cache `v6`), lọc `from`/`to`, bản quản trị trả thêm `roster` và `monthlyAttempts`. |
| `GET` | `/api/v1/reports/competency-matrix/me` | JWT (cá nhân) | Hồ sơ năng lực cá nhân theo 4 nhóm kỹ năng `COURSE_SKILLS`. |
| `GET` | `/api/v1/reports/competency-matrix` | `HR`, `ADMIN`, `TRAINER` (scope) | Ma trận năng lực trên 4 kỹ năng chuẩn, bỏ `EXPIRED`; hỗ trợ `department` (alias `departmentId`), `position`, `learningPathId`; `positionSummary` tổng hợp trước khi lọc `position`. |
| `GET` | `/api/v1/reports/competency-matrix/export` | `HR`, `ADMIN`, `TRAINER` (scope) | Xuất `.xlsx` khớp đủ 5 bộ lọc (`department`, `position`, `learningPathId`, `status`, `search`) kèm sheet `Position Summary` sau lọc (`MT-037`). |
| `GET` | `/api/v1/reports/course-options` | `HR`, `ADMIN`, `TRAINER` (scope) | Danh sách khóa học dùng cho bộ lọc báo cáo (gồm khóa đã xóa mềm nhưng còn lịch sử). |
| `GET` | `/api/v1/reports/completion` | `HR`, `ADMIN`, `TRAINER` (scope) | Báo cáo hoàn thành/quá hạn, lọc `department`, `position`, `courseId`, `learningPathId`, `year`, `quarter` (UTC+7). |
| `GET` | `/api/v1/reports/quiz-scores` | `HR`, `ADMIN`, `TRAINER` (scope) | Báo cáo điểm quiz theo lượt thi (`Attempt-based`), lọc hiệu lực theo `courseId`, `learningPathId`, `year`, `quarter` *(xem lưu ý Mục 6 về `department`/`position`)*. |
| `POST` | `/api/v1/competency/recalculate` | `HR`, `ADMIN` | Tính lại toàn bộ bảng `competency_matrices` từ `quiz_attempts`. |

### 3.8 Đồng bộ HRM mô phỏng (5 endpoints — `hrm`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/hrm/employees` | `x-api-key` hoặc JWT `HR`/`ADMIN` | Lấy danh sách nhân sự mẫu, lọc `department`, `status` (`ACTIVE`/`RESIGNED`). |
| `POST` | `/api/v1/hrm/sync-users` | `x-api-key` hoặc JWT `HR`/`ADMIN` | Đồng bộ vào `users`, kiểm tra `departments`, giữ nguyên tài khoản khóa (`isActive: false`), từ chối tài khoản đã xóa mềm (`FAILED`), ghi `hrm_sync_logs`. |
| `GET` | `/api/v1/hrm/sync-logs` | `HR`, `ADMIN` | Lịch sử đồng bộ phân trang, lọc theo trạng thái/từ khóa. |
| `GET` | `/api/v1/hrm/sync-logs/:id` | `HR`, `ADMIN` | Chi tiết bản ghi `HrmSyncLog` kèm `payload` gốc. |
| `GET` | `/api/v1/hrm/training-status` | `HR`, `ADMIN` | Trạng thái đào tạo tổng hợp theo nhân viên; hỗ trợ `search` server-side (escape wildcard), `department`, bảo toàn lịch sử `COMPLETED` của khóa đã xóa. |

### 3.9 Trợ lý AI Tutor RAG (7 endpoints — `ai`)

| Method | Endpoint | Quyền | Chức năng chính |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/ai/status` | `EMPLOYEE` | Kiểm tra sẵn sàng theo phạm vi (`?courseId=&lessonId=`), trả `state` (`READY`, `NOT_CONFIGURED`, `NO_ACCESSIBLE_LESSONS`, `NO_INDEXED_CONTENT`, `RATE_LIMIT_UNAVAILABLE`, `STORAGE_UNAVAILABLE`) và `ready`. |
| `POST` | `/api/v1/ai/chat` | `EMPLOYEE` | Hỏi đáp RAG qua `pgvector` + Gemini (`gemini-3.5-flash-lite`); `courseId?` và `lessonId?` tùy chọn; giới hạn 15 câu/60s/userId; kiểm tra `BR-02` và xác minh `[Nguồn X]`. |
| `GET` | `/api/v1/ai/sessions` | `EMPLOYEE` | Danh sách phiên hội thoại AI của chính học viên. |
| `GET` | `/api/v1/ai/sessions/:id` | `EMPLOYEE` | Lịch sử tin nhắn của một phiên (xác minh lại quyền trên mọi `lessonId` trong `citations`, chặn `403` nếu hết quyền). |
| `DELETE` | `/api/v1/ai/sessions/:id` | `EMPLOYEE` | Xóa mềm một phiên hội thoại AI của chính học viên. |
| `POST` | `/api/v1/ai/index/lesson/:lessonId` | `TRAINER` (owner), `ADMIN` | Nhúng lại vector cho một bài học cụ thể *(chỉ khóa giảng viên sở hữu; gọi qua Ops/Swagger)*. |
| `POST` | `/api/v1/ai/index/rebuild` | `ADMIN` | Quét và nhúng lại vector toàn bộ học liệu đang hoạt động hoặc theo `courseId` *(gọi qua Ops/Swagger)*. |

---

## 4. Bảng đầy đủ 16 mã lỗi (`ErrorCode`) và ánh xạ lỗi Prisma

Mọi phản hồi lỗi được chuẩn hóa bởi `AllExceptionsFilter` (`backend/src/common/filters/all-exceptions.filter.ts`) theo cấu trúc:
```json
{
  "statusCode": 422,
  "message": "Mô tả lỗi cụ thể bằng tiếng Việt",
  "errorCode": "BR02_LOCK_CONSTRAINT",
  "timestamp": "2027-01-02T01:30:00.000Z",
  "path": "/api/v1/lessons/...",
  "method": "GET",
  "requestId": "req-uuid",
  "details": []
}
```

### 4.1 Danh mục đủ 16 mã lỗi trong `backend/src/common/constants/error-codes.ts`

| HTTP | `errorCode` | Tình huống phát sinh |
| :---: | :--- | :--- |
| `400` | `BAD_REQUEST` | Dữ liệu đầu vào sai DTO (`ValidationPipe`), trường lạ (`forbidNonWhitelisted`), sai định dạng tệp PDF/`.md`/`.xlsx`, hạn chót trong quá khứ hoặc thiếu `year` khi truyền `quarter`. |
| `401` | `AUTH_UNAUTHORIZED` | Thiếu hoặc sai JWT/API key, token hết hạn (`45m`), phiên `auth_sessions` đã hết 8 giờ hoặc bị thu hồi sau đăng xuất/đổi mật khẩu. |
| `403` | `AUTH_FORBIDDEN` | Vai trò không đủ quyền (`RolesGuard`), sai quyền sở hữu tài nguyên, sai `Origin` khi refresh hoặc mất quyền xem `citations` AI. |
| `403` | `AUTH_MUST_CHANGE_PASSWORD` | Tài khoản có `mustChangePassword = true` gọi API ngoài nhóm `/auth/me`, `/auth/change-password`, `/auth/logout`, `/health`. |
| `403` | `NOT_ENROLLED` | Học viên truy cập khóa học, bài giảng, tệp PDF, quiz hoặc hỏi AI về học liệu chưa được giao. |
| `404` | `NOT_FOUND` | Không tìm thấy tài nguyên, đã bị xóa mềm, hoặc nằm ngoài phạm vi xem của vai trò (ví dụ `TRAINER` truy cập khóa của giảng viên khác). |
| `409` | `CONFLICT` | Trùng mã duy nhất (`email`, `code`, tên phòng ban), ghi danh đơn trùng, khóa lạc quan thất bại (`expectedCount`, `previousDeadline`, `expected` trên quiz) hoặc xóa phòng ban còn nhân sự. |
| `422` | `BR02_LOCK_CONSTRAINT` | Truy cập bài giảng, tệp PDF, quiz hoặc AI Tutor của nội dung chưa mở khóa tuần tự theo `BR-02`. |
| `422` | `PATH_IN_USE` | Sửa cấu trúc hoặc lưu trữ lộ trình đang có học viên `IN_PROGRESS` (áp dụng với `HR`). |
| `422` | `PATH_STRUCTURE_INVALID` | Giao lộ trình có khóa chưa xuất bản, học phần rỗng hoặc học phần cuối chưa có quiz xuất bản. |
| `422` | `QUIZ_MAX_ATTEMPTS_REACHED` | Học viên bắt đầu hoặc nộp bài khi đã dùng hết `maxAttempts`. |
| `422` | `UNPROCESSABLE_ENTITY` | Vi phạm ràng buộc nghiệp vụ khác: xóa quiz đã có lượt/phiên thi (cả `ADMIN`), nộp quiz quá hạn (`EXPIRED`), xuất bản khóa/đề rỗng, hạ quyền/khóa `ADMIN` cuối cùng, gửi `isCompleted=false`. |
| `429` | `TOO_MANY_REQUESTS` | Vượt `THROTTLE_GLOBAL_LIMIT`, vượt giới hạn `/auth/login` (10/phút), `/auth/refresh` (30/phút) hoặc bị khóa 15 phút sau 5 lần đăng nhập sai. |
| `429` | `AI_RATE_LIMIT_EXCEEDED` | Vượt quá 15 câu hỏi / 60 giây / `userId` trên `POST /api/v1/ai/chat`. |
| `503` | `AI_SERVICE_UNAVAILABLE` | Chưa cấu hình `GEMINI_API_KEY`, nhà cung cấp AI lỗi hoặc Redis rate-limit tạm thời gián đoạn. |
| `500` | `INTERNAL_SERVER_ERROR` | Lỗi không xác định phía máy chủ (không lộ stack trace ra client). |

### 4.2 Ánh xạ lỗi cơ sở dữ liệu Prisma (`AllExceptionsFilter`)
- `P2002` (Unique constraint violation) → HTTP `409 CONFLICT`.
- `P2025` (Record not found) → HTTP `404 NOT_FOUND`.
- `P2003` (Foreign key constraint failed) → HTTP `422 UNPROCESSABLE_ENTITY`.

---

## 5. Ánh xạ 12 Frontend Services ↔ 91 Backend Endpoints

Toàn bộ giao diện Next.js (`frontend/src/services/*.ts` cùng `frontend/src/lib/api-client.ts`) tiêu thụ **87/91 endpoints**; còn lại **4 endpoints** phục vụ vận hành/Swagger/CLI:

| Tệp dịch vụ Frontend | Nhóm endpoint sử dụng | Số endpoint |
| :--- | :--- | :---: |
| `lib/api-client.ts` + `auth.service.ts` | `/auth/login`, `/auth/refresh`, `/auth/me` (GET/PUT), `/auth/change-password`, `/auth/logout` | 6 |
| `users.service.ts` | `/users/*`, `/users/departments*` | 11 |
| `audit-logs.service.ts` | `GET /users/audit-logs` | 1 |
| `courses.service.ts` | `/courses*`, `/modules*`, `/lessons*`, `/files*` | 17 |
| `learning-paths.service.ts` | `/learning-paths*` | 9 |
| `enrollments.service.ts` | `/enrollments*`, `/assignments/path` | 6 |
| `progress.service.ts` | `/progress/my-progress`, `/progress/update` | 2 |
| `quizzes.service.ts` | `/modules/:moduleId/quiz`, `/quizzes/*` (trừ `retake-suggestions`), `/questions/:id` | 13 |
| `notifications.service.ts` | `/notifications*` | 4 |
| `reports.service.ts` | `/reports/*`, `/competency/recalculate` | 8 |
| `hrm.service.ts` | `/hrm/*` | 5 |
| `ai.service.ts` | `/ai/status`, `/ai/chat`, `/ai/sessions*` | 5 |
| **4 endpoints không gọi trực tiếp từ FE** | `GET /health` (Docker/CD healthcheck), `GET /quizzes/:id/retake-suggestions` (UI dùng cây bài học trong học phần theo `DEC-QUIZ-04`), `POST /ai/index/lesson/:lessonId` và `POST /ai/index/rebuild` (Ops/Swagger; FE dựa trên event `lesson.content.changed`) | 4 |

---

## 6. Ghi chú đối chiếu mã nguồn cần lưu ý khi viết báo cáo

1. **`GET /api/v1/reports/quiz-scores`:** `TrainingReportDto` kế thừa `QueryReportsDto` nên chấp nhận `department`/`position`, nhưng `ReportsService.getQuizScoresReport()` hiện chỉ áp dụng lọc `courseId`, `learningPathId`, `year` và `quarter` (hai tham số `department`/`position` không tác động vào truy vấn; giao diện FE cũng không gửi).
2. **`GET /api/v1/health` khi CSDL lỗi:** `HealthController` ném `HttpException({ status: 'error', database, redis }, 503)` nhưng không kèm trường `message`, nên bị `AllExceptionsFilter` chuẩn hóa lại thành `503` với `errorCode: 'INTERNAL_SERVER_ERROR'` (mất chi tiết `database`/`redis`). Đã ghi nhận tại [PROJECT-GAPS.md](./PROJECT-GAPS.md) (`GAP-03`).
3. **Cổng mặc định:** `env.validation.ts`, `backend/.env.example`, `docker-compose.yml` và CI đều thống nhất `PORT=3000`.
4. **Tài liệu bổ trợ:** Xem ví dụ JSON request/response và ràng buộc chi tiết tại [API-CONTRACT-EXAMPLES.md](./API-CONTRACT-EXAMPLES.md); sơ đồ dữ liệu 24 bảng tại [ERD.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ERD.md).
