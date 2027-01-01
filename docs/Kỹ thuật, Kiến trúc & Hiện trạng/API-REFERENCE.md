# API Reference — Corporate LMS

## 1. Phạm vi và cách dùng

Tài liệu này là danh mục tra cứu API backend hiện được triển khai (**16 controller / 91 endpoint REST**, đồng bộ tới **01/01/2027**, nhánh `develop` sau PR #101–#124). Endpoint đầy đủ request/response chi tiết được mô tả trong [backend/guideAPI.md](../../backend/guideAPI.md); các API được triển khai bằng controller NestJS và đặt dưới tiền tố `/api/v1`.

Thuật ngữ nghiệp vụ và cách dịch thống nhất xem tại [Glossary](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/GLOSSARY.md).

| Môi trường | Base URL | Ghi chú |
|---|---|---|
| Local Docker | `http://localhost:3000/api/v1` | Có thể đổi qua biến môi trường `PORT`. |
| Local backend theo `backend/README.md` | `http://localhost:5000/api/v1` | README local đặt `PORT=5000`. |
| Staging | `http://localhost:8080/api/v1` | Đi qua Nginx reverse proxy theo cấu hình mặc định. |
| Swagger UI | `<HOST>/api/docs` | Đọc schema OpenAPI được tạo khi backend chạy. |

### Xác thực và định dạng

- Mặc định API cần `Authorization: Bearer <accessToken>`.
- `GET /api/v1/health` là public.
- Hai endpoint `/api/v1/hrm/employees` và `/api/v1/hrm/sync-users` cho phép hệ thống HRM dùng `x-api-key`; đồng thời có thể dùng JWT của HR/ADMIN. Đây **không** phải endpoint public không xác thực.
- JSON request body tối đa 1 MB theo bootstrap backend; PDF tải lên tối đa 20 MB.
- API có validation whitelist: trường không được khai báo trong DTO bị từ chối.
- Danh sách thường phân trang theo `{ data, total, page, limit, totalPages }`; có ngoại lệ riêng được ghi trong API guide.
- Lỗi có dạng `{ statusCode, message, errorCode, timestamp, path, method, requestId, details? }`.
- `RESPONSE_ENVELOPE` có thể cấu hình để bật/tắt response envelope.

## 2. Danh mục endpoint

Quyền trong bảng dưới đây theo controller và guard backend. `JWT — scope` nghĩa là cần JWT hợp lệ và service tiếp tục giới hạn dữ liệu theo người dùng/chủ sở hữu.

### 2.1 Health và xác thực

| Method | Endpoint | Quyền | Chức năng / đối tượng trả về |
|---|---|---|---|
| GET | `/api/v1/health` | Public | Health, uptime và trạng thái PostgreSQL/Redis. |
| POST | `/api/v1/auth/login` | Public | Nhận email/mật khẩu (rate limit 10/phút; kiểm tra Origin); tạo `AuthSession` (hạn cố định 8 giờ), set HttpOnly/Secure/SameSite=Strict cookie `lms_refresh` và trả JWT Access Token (`45m`), `session` (`id`, `expiresAt`) cùng hồ sơ người dùng. |
| POST | `/api/v1/auth/refresh` | Public (cookie `lms_refresh` + header `x-lms-session`) | Xoay vòng refresh token (compare-and-swap, rate limit 30/phút, kiểm tra Origin), cấp lại JWT Access Token mới và giữ nguyên mốc hết hạn phiên 8 giờ từ lúc đăng nhập. |
| GET | `/api/v1/auth/me` | JWT | Hồ sơ người đang đăng nhập. |
| PUT | `/api/v1/auth/me` | JWT | Cập nhật tên hiển thị (`fullName`). |
| POST | `/api/v1/auth/change-password` | JWT | Đổi mật khẩu; tăng `tokenVersion`, xóa toàn bộ `auth_sessions` của user và xóa cookie `lms_refresh`. |
| POST | `/api/v1/auth/logout` | JWT | Xóa riêng phiên trình duyệt hiện tại (`sid`) khỏi `auth_sessions` và xóa cookie `lms_refresh` (cô lập phiên giữa các trình duyệt). |

### 2.2 Người dùng và phòng ban

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| GET | `/api/v1/users/departments` | ADMIN, HR, TRAINER | Danh mục phòng ban chuẩn hóa; trường `userCount` chỉ trả về cho `ADMIN`. |
| POST | `/api/v1/users/departments` | ADMIN | Tạo phòng ban mới (tên duy nhất không phân biệt hoa thường, không rỗng) và ghi nhật ký `DEPARTMENT_CREATE`. |
| PATCH | `/api/v1/users/departments/:id` | ADMIN | Đổi tên phòng ban, tự động đồng bộ tên mới sang toàn bộ tài khoản liên kết qua FK `ON UPDATE CASCADE` và ghi `DEPARTMENT_RENAME`. |
| POST | `/api/v1/users/departments/:id/transfer` | ADMIN | Chuyển toàn bộ (`scope: 'ALL'`) hoặc nhóm tài khoản chọn lọc (`scope: 'SELECTED'`, `userIds`) sang phòng ban đích trong giao dịch `Serializable` (kiểm tra `expectedCount`, trả `409` nếu lệch số lượng, ghi `PROFILE_UPDATE`). |
| DELETE | `/api/v1/users/departments/:id` | ADMIN | Xóa phòng ban và ghi `DEPARTMENT_DELETE`; trả `409` nếu vẫn còn bất kỳ tài khoản chưa xóa mềm nào thuộc phòng ban đó. |
| POST | `/api/v1/users` | ADMIN | Tạo `User`; có thể sinh mật khẩu tạm và buộc đổi mật khẩu lần đầu. |
| GET | `/api/v1/users` | ADMIN, HR, TRAINER | Tìm kiếm/lọc/phân trang. TRAINER chỉ thấy danh sách EMPLOYEE rút gọn. |
| GET | `/api/v1/users/audit-logs` | ADMIN | Tra cứu nhật ký quản trị toàn hệ thống theo thời gian từ mới đến cũ (35 hành động `UserAuditAction` thuộc 6 nhóm). |
| PUT | `/api/v1/users/:id` | ADMIN | Cập nhật thông tin người dùng. |
| PATCH | `/api/v1/users/:id/role` | ADMIN | Thay đổi vai trò. |
| PATCH | `/api/v1/users/:id/status` | ADMIN | Khóa/mở khóa tài khoản. |
| DELETE | `/api/v1/users/:id` | ADMIN | Xóa mềm tài khoản. |

Query danh sách người dùng: `page`, `limit`, `search`, `role`, `position`, `department`, `isActive`.

Body chuyển phòng ban (`POST /api/v1/users/departments/:id/transfer`): `{ targetDepartmentId, scope: 'ALL' | 'SELECTED', expectedCount, userIds? }`.

Nhật ký hỗ trợ `page`, `limit` (mặc định 25, tối đa 100), `search` (tên/email người thực hiện hoặc đối tượng, mã nhân viên, mã/tiêu đề khóa học hoặc lộ trình trong cột `enrollment`), `action` (35 giá trị `UserAuditAction` thuộc 6 nhóm: Tài khoản, Ghi danh, Phòng ban, Khóa học & học liệu, Đề kiểm tra, Lộ trình), `from` và `to` (YYYY-MM-DD, bao gồm cả hai ngày theo giờ Việt Nam). Mỗi thay đổi thành công được ghi trong cùng giao dịch với thao tác quản trị tương ứng; nhật ký không lưu mật khẩu hoặc mã băm.

### 2.3 Khóa học, học phần, bài học và file

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| POST | `/api/v1/courses` | TRAINER, ADMIN | Tạo `Course` nháp; bắt buộc chọn `skillName` thuộc 4 nhóm kỹ năng chuẩn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`). |
| GET | `/api/v1/courses` | JWT — scope | Tìm kiếm/lọc/phân trang (ADMIN: tất cả; HR: khóa published; TRAINER: chỉ khóa mình tạo; EMPLOYEE: chỉ khóa được giao). |
| GET | `/api/v1/courses/:id` | JWT — scope | Cây `Course → Module → Lesson + Quiz`; học viên nhận trạng thái mở khóa và nội dung nhạy cảm bị ẩn trong cây. |
| PUT | `/api/v1/courses/:id` | TRAINER chủ khóa, ADMIN | Cập nhật khóa học. |
| PATCH | `/api/v1/courses/:id/publish` | TRAINER chủ khóa, ADMIN | Xuất bản/hủy xuất bản khóa học. |
| DELETE | `/api/v1/courses/:id` | TRAINER chủ khóa, ADMIN | Xóa mềm khóa học theo các ràng buộc đang học/lộ trình. |
| POST | `/api/v1/courses/:id/modules` | TRAINER chủ khóa, ADMIN | Tạo `Module`. |
| PUT | `/api/v1/modules/:id` | TRAINER chủ khóa, ADMIN | Cập nhật học phần. |
| DELETE | `/api/v1/modules/:id` | TRAINER chủ khóa, ADMIN | Xóa học phần theo ràng buộc tiến độ/quiz. |
| PUT | `/api/v1/courses/:id/modules/order` | TRAINER chủ khóa, ADMIN | Sắp thứ tự module. |
| POST | `/api/v1/modules/:id/lessons` | TRAINER chủ khóa, ADMIN | Tạo `Lesson` dạng VIDEO/PDF/MARKDOWN; hỗ trợ upload multipart tệp PDF (`<= 20 MB`) hoặc tệp `.md` UTF-8 (`<= 1 MB`); chặn link video ở loại PDF. |
| GET | `/api/v1/lessons/:id` | JWT — scope | Chi tiết và nội dung bài học; kiểm tra ghi danh và trạng thái mở khóa. |
| PUT | `/api/v1/lessons/:id` | TRAINER chủ khóa, ADMIN | Cập nhật bài học (hỗ trợ upload thay thế tệp PDF hoặc `.md` UTF-8 `<= 1 MB`; đổi `contentType` không tái sử dụng nguồn nội dung cũ). |
| DELETE | `/api/v1/lessons/:id` | TRAINER chủ khóa, ADMIN | Xóa bài học theo ràng buộc bài học/câu hỏi tham chiếu. |
| PUT | `/api/v1/modules/:id/lessons/order` | TRAINER chủ khóa, ADMIN | Sắp thứ tự bài học. |
| POST | `/api/v1/files` | TRAINER, ADMIN | Upload PDF (`multipart/form-data`, field `file`). |
| GET | `/api/v1/files/:id` | JWT — scope | Stream PDF inline; kiểm tra ghi danh/mở khóa với EMPLOYEE và quyền sở hữu với TRAINER. |

Các trường chính:

- `Course`: `code`, `title`, `description`, `skillName` (bắt buộc thuộc 4 nhóm chuẩn: `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), `estimatedHours`, `isPublished`.
- `Module`: `title`, `description`, `moduleOrder`, `dayStart`, `dayEnd`.
- `Lesson`: `title`, `contentType`, `contentUrl`, `contentText`, `fileId`, `lessonOrder`, `durationMinutes`, `isRequired`.
- `File`: `id`, `originalName`, `mimeType`, `sizeBytes`, `checksum`, `storageKey`.

### 2.4 Lộ trình học tập

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| GET | `/api/v1/learning-paths` | JWT — scope | Danh sách `LearningPath`, lọc theo vị trí/bắt buộc/từ khóa. |
| POST | `/api/v1/learning-paths` | HR, ADMIN | Tạo lộ trình. |
| GET | `/api/v1/learning-paths/:id` | JWT — scope | Chi tiết lộ trình; `:id` chấp nhận UUID hoặc `code`. |
| GET | `/api/v1/learning-paths/:id/validation` | HR, ADMIN, TRAINER | Kiểm định cấu trúc lộ trình. |
| PUT | `/api/v1/learning-paths/:id` | HR, ADMIN | Cập nhật lộ trình. |
| DELETE | `/api/v1/learning-paths/:id` | HR, ADMIN | Lưu trữ lộ trình. |
| POST | `/api/v1/learning-paths/:id/courses` | HR, ADMIN | Thêm Course vào `LearningPath`. |
| PUT | `/api/v1/learning-paths/:id/courses/order` | HR, ADMIN | Sắp thứ tự khóa học trong lộ trình. |
| DELETE | `/api/v1/learning-paths/:id/courses/:courseId` | HR, ADMIN | Gỡ khóa học khỏi lộ trình. |

Body chính: `title`, `code`, `targetPosition`, `description`, `isMandatory`, `estimatedDays`; quan hệ khóa học lưu qua `PathCourse` và `stepOrder`.

**Quy tắc validator thực thi:** số lượng khóa học/học phần linh hoạt (ít nhất một khóa học và một học phần); mọi khóa học trong lộ trình phải published; học phần cuối phải có quiz published. Không bắt buộc Quiz cuối có `quizType = FINAL` — các loại quiz được validator đối xử đồng nhất.

### 2.5 Giao khóa học/lộ trình và tiến độ

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| POST | `/api/v1/enrollments` | HR, TRAINER, ADMIN | Giao khóa học đơn theo người dùng, danh sách, phòng ban hoặc cấp bậc. |
| POST | `/api/v1/assignments/path` | HR, ADMIN | Giao lộ trình cho cá nhân/nhóm; kiểm tra validator. |
| GET | `/api/v1/enrollments` | JWT — scope | Danh sách CourseEnrollment/PathEnrollment theo phạm vi (TRAINER: do mình giao hoặc thuộc khóa mình tạo); hỗ trợ tìm kiếm server-side `search` (theo họ tên/email/mã NV hoặc mã/tên khóa học, lộ trình; khi đã chọn chương trình thì chỉ tìm học viên, có escape ký tự wildcard `%`/`_`/`\`), lọc khoảng ngày `from`/`to` (giờ Việt Nam), khớp chính xác `department` (không phân biệt hoa thường), trả kèm `course.isPublished`. |
| POST | `/api/v1/enrollments/extend` | HR, TRAINER, ADMIN theo scope | Gia hạn hạn chót hàng loạt nguyên tử theo chế độ `COURSE`, `PATH` hoặc `MIXED` (hỗ trợ `previousDeadline` khóa lạc quan `409`; TRAINER bị chặn `403` với mục lộ trình và giới hạn theo khóa mình tạo/giao; đưa `OVERDUE -> IN_PROGRESS`, xóa `reminder:<id>:*`, tạo thông báo gia hạn `DEADLINE_REMINDER` và ghi `DEADLINE_CHANGE`). |
| PUT | `/api/v1/enrollments/:id` | HR, TRAINER, ADMIN theo scope | Gia hạn deadline; hỗ trợ `previousDeadline` khóa lạc quan (`409`), đưa `OVERDUE -> IN_PROGRESS`, gửi thông báo gia hạn cho học viên và ghi `DEADLINE_CHANGE`; TRAINER chỉ sửa bài mình giao hoặc thuộc khóa mình tạo. |
| DELETE | `/api/v1/enrollments/:id` | HR, ADMIN | Hủy enrollment, giữ lịch sử `UserProgress`/`QuizAttempt`, ghi nhật ký `UNENROLL` kèm snapshot JSONB `enrollment`. |
| GET | `/api/v1/progress/my-progress` | JWT | Tiến độ của người đang đăng nhập, mục học tiếp theo và hạn sắp tới. |
| POST | `/api/v1/progress/update` | EMPLOYEE | Đánh dấu bài học hoàn thành và cập nhật trạng thái mở khóa. |

Body giao khóa: `{ courseId, deadline, userId? | userIds? | department? | position? }`.

Body giao lộ trình: `{ pathId, deadline, userId? | userIds? | department? | targetPosition?, allowIncomplete? }`.

Body gia hạn hàng loạt (`POST /api/v1/enrollments/extend`): `{ type: 'COURSE' | 'PATH' | 'MIXED', targetId?, changes: [{ id, type?, deadline, previousDeadline? }] }`.

Body cập nhật tiến độ: `{ lessonId, isCompleted: true }`. Controller hiện giới hạn endpoint cập nhật tiến độ cho EMPLOYEE; endpoint đọc tiến độ yêu cầu JWT nhưng không có `@Roles` riêng. Quy tắc tính bài học bắt buộc áp dụng thống nhất `requiredLessons(lessons, hasPublishedQuiz)` trên `unlock-engine`, `courses`, `enrollments` và `learning-paths` (nếu học phần không có quiz xuất bản và mọi bài học đều đánh dấu tùy chọn thì toàn bộ bài học đều được tính vào tiến độ và mở khóa).

### 2.6 Quiz và câu hỏi

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| POST | `/api/v1/modules/:moduleId/quiz` | TRAINER chủ khóa, ADMIN | Tạo Quiz (một quiz tối đa trên một module); hỗ trợ `shuffleQuestions` (boolean, mặc định `true`), `timeLimitMin` có thể truyền `null` để bỏ giới hạn thời gian. |
| GET | `/api/v1/quizzes/questions-template` | TRAINER, ADMIN | Tải mẫu Excel nhập câu hỏi. |
| GET | `/api/v1/quizzes/:id` | JWT — scope | Chi tiết quiz theo vai trò: EMPLOYEE chưa mở phiên chỉ nhận thông tin đề, `questionCount`, lịch sử lượt thi và `questions: []` (chỉ nhận danh sách câu hỏi ẩn đáp án trong phiên đang làm); HR nhận đề ẩn đáp án (khóa published); TRAINER chủ khóa / ADMIN nhận đầy đủ cấu hình (gồm `shuffleQuestions`) và đáp án. |
| GET | `/api/v1/quizzes/:id/retake-suggestions` | JWT | Gợi ý bài học ôn tập sau khi thi. |
| PUT | `/api/v1/quizzes/:id` | TRAINER chủ khóa, ADMIN | Cập nhật từng phần cấu hình (`title`, `quizType`, `passingScore`, `timeLimitMin` cho phép `null`, `maxAttempts`, `shuffleQuestions`, `isPublished`); hỗ trợ `expected` khóa lạc quan (`409 CONFLICT` nếu giá trị gốc đã thay đổi bởi người khác, không ghi audit) và ghi nhận `shuffleQuestions` (`Bật`/`Tắt`) trong `QUIZ_SETTINGS_CHANGE`. |
| GET | `/api/v1/quizzes/:id/versions` | TRAINER chủ khóa, ADMIN | Danh sách các phiên bản đề (`{ id, firstUsed, attempts }`) đã phát sinh lượt thi. |
| GET | `/api/v1/quizzes/:id/versions/:versionId` | TRAINER chủ khóa, ADMIN | Đọc lại `QuizSnapshot` đóng băng (câu hỏi và đáp án đúng theo thứ tự biên soạn UUID v7) đã dùng để chấm điểm ở phiên bản tương ứng. |
| DELETE | `/api/v1/quizzes/:id` | TRAINER chủ khóa, ADMIN | Xóa quiz; chặn **cả ADMIN lẫn TRAINER** (`422`) nếu đã có lượt thi (`QuizAttempt`) hoặc phiên thi đang mở (`QuizSession`) để bảo toàn lịch sử (hướng dẫn hủy xuất bản thay thế). |
| POST | `/api/v1/quizzes/:id/start` | EMPLOYEE | Khởi tạo hoặc khôi phục phiên thi bền vững `QuizSession` trên PostgreSQL (độ trễ mạng cho phép 15 giây); khi tạo phiên mới và `shuffleQuestions = true`, trộn thứ tự câu hỏi 1 lần bằng Fisher–Yates (giữ nguyên thứ tự phương án và giữ nguyên thứ tự câu khi khôi phục phiên), trả về `attemptId` và `QuizSnapshot` bất biến (ẩn `correctAnswer`). |
| POST | `/api/v1/quizzes/:id/submit` | EMPLOYEE | Nộp bài với `{ attemptId, answers }` (idempotent theo `idempotencyKey = attemptId`); chấm điểm trực tiếp từ `QuizSession.snapshot`, tính `versionId` (SHA-256 trên thứ tự biên soạn UUID v7 nên trộn câu không tạo phiên bản đề mới), lưu `quizSnapshot`/`totalQuestions`/`correctCount`; phiên hết hạn bị ghi `EXPIRED` (`0%`, `422`). |
| POST | `/api/v1/quizzes/:id/questions` | TRAINER chủ khóa, ADMIN | Tạo Question. |
| PUT | `/api/v1/questions/:id` | TRAINER chủ khóa, ADMIN | Cập nhật Question. |
| DELETE | `/api/v1/questions/:id` | TRAINER chủ khóa, ADMIN | Xóa mềm Question (`deletedAt`, `isActive: false`) nhằm bảo toàn snapshot các lượt thi lịch sử. |
| POST | `/api/v1/quizzes/:id/questions/import-excel` | TRAINER chủ khóa, ADMIN | Nhập câu hỏi `.xlsx`, `mode=append|replace`. |

Đối tượng chính:

- `Quiz`: `moduleId`, `title`, `passingScore`, `timeLimitMin`, `quizType`, `maxAttempts`, `shuffleQuestions` (mặc định `true`), `isPublished`.
- `Question`: `questionText`, `options`, `correctAnswer`, `relatedLessonId`, `skillName`, `explanation`, `conceptTag`, `isActive`.
- `QuizSession`: `id`, `quizId`, `userId`, `startedAt`, `expiresAt`, `snapshot` (`JsonB`), unique `(quizId, userId)`.
- `QuizAttempt`: `userId`, `quizId`, `score`, `isPassed`, `attemptNumber`, `status`, `answers`, `quizSnapshot`, `versionId`, `totalQuestions`, `correctCount`, `idempotencyKey`, các mốc thời gian.

Body nộp bài: `{ attemptId, answers: [{ questionId, selectedOption }] }`. API từ chối học viên đã dùng hết lượt (`QUIZ_MAX_ATTEMPTS_REACHED`), quiz chưa mở khóa (`BR02_LOCK_CONSTRAINT`) hoặc phiên thi quá hạn (`EXPIRED`, `0%`, `422`).

### 2.7 Thông báo, báo cáo và năng lực

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| GET | `/api/v1/notifications` | JWT — dữ liệu cá nhân | Danh sách thông báo, lọc chưa đọc, unread count. |
| PATCH | `/api/v1/notifications/:id/read` | JWT — dữ liệu cá nhân | Đánh dấu một thông báo đã đọc. |
| PATCH | `/api/v1/notifications/read-all` | JWT — dữ liệu cá nhân | Đánh dấu toàn bộ đã đọc. |
| POST | `/api/v1/notifications/reminders/run` | HR, ADMIN | Quét nhắc hạn thủ công/quá hạn. |
| GET | `/api/v1/reports/dashboard` | JWT — nội dung theo vai trò | Dashboard ADMIN/HR, TRAINER hoặc EMPLOYEE (cache `v6`); hỗ trợ `from`/`to`, bản quản trị trả thêm `roster` (khớp ghi danh đang hoạt động) và `monthlyAttempts` (đạt/chưa đạt theo tháng giờ Việt Nam UTC+7). |
| GET | `/api/v1/reports/competency-matrix/me` | JWT — dữ liệu cá nhân | Hồ sơ năng lực người đang đăng nhập theo 4 nhóm kỹ năng chuẩn. |
| GET | `/api/v1/reports/competency-matrix` | HR, ADMIN, TRAINER theo scope | Báo cáo ma trận năng lực trên 4 nhóm kỹ năng cố định (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), chỉ tính `EMPLOYEE` đang hoạt động, bỏ qua lượt `EXPIRED`; TRAINER giới hạn theo học viên và quiz thuộc khóa mình tạo. Từ PR #121, `positionSummary` (5 cấp bậc) được tổng hợp trên tập nhân sự theo `department`/`learningPathId`/phạm vi `TRAINER` **trước** khi lọc danh sách `employees` theo `position`. |
| GET | `/api/v1/reports/competency-matrix/export` | HR, ADMIN, TRAINER theo scope | Tải ma trận năng lực `.xlsx` (hỗ trợ đủ 5 bộ lọc `department`, `position`, `learningPathId`, `status` [`PASSED\|GAP\|NOT_ASSESSED`], `search`; sheet `Position Summary` luôn tổng hợp theo danh sách **sau lọc** đúng `MT-037`). |
| GET | `/api/v1/reports/course-options` | HR, ADMIN, TRAINER theo scope | Danh sách khóa học dùng tra cứu báo cáo, bao gồm cả khóa đã xóa mềm nhưng còn lịch sử ghi danh hoặc lượt thi. |
| GET | `/api/v1/reports/completion` | HR, ADMIN, TRAINER theo scope | Báo cáo hoàn thành/quá hạn (hỗ trợ lọc `department`, `position`, `courseId`, `learningPathId` và theo kỳ `year`, `quarter` giờ Việt Nam). |
| GET | `/api/v1/reports/quiz-scores` | HR, ADMIN, TRAINER theo scope | Báo cáo điểm quiz (hỗ trợ lọc `department`, `position`, `courseId`, `learningPathId`, `year`, `quarter` giờ Việt Nam; truyền `quarter` không có `year` trả `400`). |
| POST | `/api/v1/competency/recalculate` | HR, ADMIN | Tính lại ma trận năng lực từ kết quả đánh giá. |

### 2.8 Tích hợp HRM mô phỏng

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| GET | `/api/v1/hrm/employees` | `x-api-key` hợp lệ hoặc JWT HR/ADMIN | Lấy nhân viên mock; lọc `department`, `status`. |
| POST | `/api/v1/hrm/sync-users` | `x-api-key` hợp lệ hoặc JWT HR/ADMIN | Đồng bộ nhân viên vào `User` và ghi log; kiểm tra phòng ban phải thuộc danh mục `departments`, giữ nguyên trạng thái khóa (`isActive: false`, không tự mở khóa và bỏ qua gán lộ trình tự động), từ chối tài khoản đã xóa mềm (`FAILED`). |
| GET | `/api/v1/hrm/sync-logs` | HR, ADMIN | Danh sách log đồng bộ có phân trang/lọc. |
| GET | `/api/v1/hrm/sync-logs/:id` | HR, ADMIN | Chi tiết `HrmSyncLog`, gồm payload. |
| GET | `/api/v1/hrm/training-status` | HR, ADMIN | Trạng thái đào tạo tổng hợp theo nhân viên; hỗ trợ tìm kiếm server-side `search` (họ tên, email, mã nhân viên — escape wildcard `%`/`_`/`\`), lọc `department`, giữ lịch sử `COMPLETED` của khóa đã xóa; trang 1 không lọc trả thêm `departments` phục vụ bộ lọc phòng ban. |

`x-api-key` dùng header `x-api-key: <HRM_API_KEY>`. Nếu không gửi API key, các route cho phép API key vẫn chấp nhận JWT của HR/ADMIN; request không xác thực bị từ chối.

### 2.9 Trợ lý AI Tutor (RAG & pgvector)

| Method | Endpoint | Quyền | Chức năng / đối tượng |
|---|---|---|---|
| GET | `/api/v1/ai/status` | EMPLOYEE | Kiểm tra trạng thái AI Tutor theo phạm vi học liệu được phép (`?courseId=&lessonId=`), trả `state` (`READY`, `NOT_CONFIGURED`, `NO_ACCESSIBLE_LESSONS`, `NO_INDEXED_CONTENT`, `RATE_LIMIT_UNAVAILABLE`, `STORAGE_UNAVAILABLE`) và `ready`. |
| POST | `/api/v1/ai/chat` | EMPLOYEE | Hỏi đáp AI Tutor dựa trên học liệu đã mở khóa (RAG + `pgvector`, model chat mặc định `gemini-3.5-flash-lite`, giới hạn sliding-window 15 câu/60s/userId qua Redis Lua script; xác minh trích dẫn `[Nguồn X]` & quyền lịch sử `citations`; cô lập phạm vi phiên). |
| GET | `/api/v1/ai/sessions` | EMPLOYEE | Danh sách phiên hội thoại AI của chính học viên. |
| GET | `/api/v1/ai/sessions/:id` | EMPLOYEE | Lịch sử tin nhắn chi tiết của một phiên hội thoại AI (có xác minh lại quyền truy cập mọi `lessonId` trong `citations`, trả `403 AUTH_FORBIDDEN` nếu học viên không còn quyền). |
| DELETE | `/api/v1/ai/sessions/:id` | EMPLOYEE | Xóa một phiên hội thoại AI của chính học viên. |
| POST | `/api/v1/ai/index/lesson/:lessonId` | TRAINER, ADMIN | Lập chỉ mục vector (embedding) lại cho một bài học cụ thể. |
| POST | `/api/v1/ai/index/rebuild` | ADMIN | Quét và tái lập chỉ mục vector toàn bộ bài học đã xuất bản. |

## 3. Mô hình dữ liệu/API chính (24 bảng, 10 enum, 11 migrations)

| Đối tượng | Mô tả | Quan hệ chính |
|---|---|---|
| `Role` | Mã vai trò: EMPLOYEE, TRAINER, HR, ADMIN. | Một Role có nhiều User. |
| `Department` | Danh mục phòng ban chuẩn hóa (`id`, `name` duy nhất không phân biệt hoa thường, không rỗng). | Liên kết 1-nhiều tới `User.department` qua FK `users_department_fkey` (`ON UPDATE CASCADE`, `ON DELETE RESTRICT`). |
| `User` | Tài khoản, hồ sơ, vị trí, phòng ban, trạng thái và token version. | Thuộc `Role`, tùy chọn thuộc `Department`; tạo `Course`; ghi danh; tiến độ; phiên thi `QuizSession`; năng lực; thông báo; upload file; có nhiều `AuthSession`. |
| `AuthSession` | Phiên đăng nhập trình duyệt (hạn cố định 8 giờ), lưu `refreshHash` (SHA-256) và `tokenVersion`. | Thuộc `User` (`onDelete: Cascade`); tự động dọn phiên hết hạn theo cron mỗi giờ (`17 * * * *`). |
| `UserAuditLog` | Nhật ký quản trị hệ thống lưu snapshot bất biến (actor, target với `targetEmail` có thể null cho tài nguyên quản trị, 35 `action`, `previousValue`, `newValue`, `changedFields`, `enrollment` JSONB). | Ghi trong cùng transaction trên 7 service (tài khoản, ghi danh, phòng ban, khóa học/học liệu, đề thi/câu hỏi, lộ trình); bảo toàn lịch sử kể cả sau đổi tên hoặc xóa mềm. |
| `Course` | Khóa học, mã, trạng thái publish và nhóm kỹ năng chuẩn (`skillName`). | Có nhiều Module; nối Path qua PathCourse. |
| `Module` | Học phần có thứ tự trong Course. | Có Lesson và tối đa một Quiz. |
| `Lesson` | Nội dung VIDEO/PDF/MARKDOWN. | Thuộc Module; có thể dùng File và được Question tham chiếu. |
| `File` | Metadata file tải lên; file vật lý được lưu ngoài DB. | Do User upload; có thể được Lesson tham chiếu. |
| `LearningPath` | Lộ trình nhắm tới một `PositionLevel`. | Nối Course qua PathCourse; được giao qua PathEnrollment. |
| `PathCourse` | Quan hệ lộ trình-khóa học với `stepOrder`. | Nối LearningPath và Course. |
| `CourseEnrollment` | Giao Course cho User, có deadline/status/progress/source/assigner. | Nối User và Course. |
| `PathEnrollment` | Giao LearningPath cho User, có deadline/status/progress/source/assigner. | Nối User và LearningPath. |
| `UserProgress` | Hoàn thành bài học của một người. | Nối User và Lesson; unique theo cặp. |
| `Quiz` | Cấu hình đề thi, điểm đạt, thời gian, lượt tối đa và tùy chọn trộn câu hỏi (`shuffleQuestions`). | Gắn duy nhất với Module; có Question, `QuizSession` và `QuizAttempt`. |
| `Question` | Nội dung, lựa chọn, đáp án và kỹ năng của câu hỏi. | Thuộc Quiz; tùy chọn liên kết Lesson; xóa mềm (`deletedAt`, `isActive: false`) để bảo toàn snapshot. |
| `QuizSession` | Phiên làm bài thi bền vững trên PostgreSQL (`startedAt`, `expiresAt`, `snapshot` JSONB). | Thuộc `Quiz` (`onDelete: Restrict`) và `User` (`onDelete: Cascade`); unique theo `(quizId, userId)`. |
| `QuizAttempt` | Kết quả từng lượt làm quiz, `answers`, `quizSnapshot`, `versionId` (SHA-256), `totalQuestions`, `correctCount`, `idempotencyKey`. | Thuộc `Quiz`; `userId` không khai báo Prisma relation cứng tới `User`. |
| `CompetencyMatrix` | Điểm kỹ năng theo User. | Unique theo `(userId, skillName)`. |
| `Notification` | Thông báo và trạng thái đã đọc của User. | Có thể tham chiếu đối tượng qua `refType/refId` và chống trùng qua `dedupeKey`. |
| `HrmSyncLog` | Payload và kết quả đồng bộ từng nhân viên. | Có `userId`/`assignedPathId` dạng định danh; schema không khai báo Prisma relation trực tiếp. |
| `DocumentChunk` | Đoạn văn bản tách từ bài học/PDF kèm vector embedding (`pgvector`). | Gắn với `Lesson` và `Course` phục vụ truy vấn RAG. |
| `AiChatSession` | Phiên hội thoại AI Tutor của học viên. | Thuộc `User`, có nhiều `AiChatMessage`. |
| `AiChatMessage` | Tin nhắn người dùng/trợ lý AI và trích dẫn nguồn học liệu. | Thuộc `AiChatSession`, dùng enum `ChatRole`. |

### Danh mục 10 Enum trong Prisma Schema

- `RoleCode`: `EMPLOYEE | TRAINER | HR | ADMIN`.
- `PositionLevel`: `INTERN | FRESHER | JUNIOR | SENIOR | LEAD`.
- `ContentType`: `VIDEO | PDF | MARKDOWN`.
- `QuizType`: `MODULE | FINAL`.
- `EnrollmentStatus`: `IN_PROGRESS | COMPLETED | OVERDUE`.
- `EnrollmentSource`: `MANUAL | HRM | AUTO_ONBOARDING`.
- `NotificationType`: `WELCOME | ENROLLMENT_ASSIGNED | DEADLINE_REMINDER | ENROLLMENT_OVERDUE | FINAL_FAILED_ALERT | QUIZ_PASSED | QUIZ_FAILED`.
- `HrmSyncStatus`: `INITIATED | SKIPPED | FAILED`.
- `ChatRole`: `USER | ASSISTANT`.
- `UserAuditAction` (35 hành động thuộc 6 nhóm):
  - Tài khoản (6): `CREATE | PROFILE_UPDATE | ROLE_CHANGE | LOCK | UNLOCK | DELETE`.
  - Ghi danh (3): `ENROLL | DEADLINE_CHANGE | UNENROLL`.
  - Phòng ban (3): `DEPARTMENT_CREATE | DEPARTMENT_RENAME | DEPARTMENT_DELETE`.
  - Khóa học và học liệu (8): `COURSE_CREATE | COURSE_SKILL_CHANGE | COURSE_PUBLISH | COURSE_UNPUBLISH | COURSE_DELETE | MODULE_DELETE | LESSON_DELETE | LESSON_CONTENT_CHANGE`.
  - Đề kiểm tra (9): `QUIZ_CREATE | QUIZ_DELETE | QUIZ_PUBLISH | QUIZ_UNPUBLISH | QUIZ_SETTINGS_CHANGE | QUESTION_CREATE | QUESTION_UPDATE | QUESTION_DELETE | QUESTIONS_IMPORT`.
  - Lộ trình (6): `PATH_CREATE | PATH_UPDATE | PATH_ARCHIVE | PATH_COURSE_ADD | PATH_COURSE_REMOVE | PATH_REORDER`.

## 4. Lỗi API thường gặp

| HTTP | `errorCode` | Ý nghĩa |
|---:|---|---|
| 401 | `AUTH_UNAUTHORIZED` | Thiếu/sai JWT hoặc API key; token hết hạn/thu hồi. |
| 403 | `AUTH_FORBIDDEN` | Vai trò hoặc phạm vi truy cập không phù hợp. |
| 403 | `AUTH_MUST_CHANGE_PASSWORD` | Tài khoản phải đổi mật khẩu trước. |
| 403 | `NOT_ENROLLED` | Học viên chưa được giao nội dung. |
| 409 | `CONFLICT` | Trùng dữ liệu hoặc trạng thái xung đột. |
| 422 | `BR02_LOCK_CONSTRAINT` | Nội dung/quiz chưa được mở khóa. |
| 422 | `QUIZ_MAX_ATTEMPTS_REACHED` | Đã dùng hết lượt làm quiz. |
| 422 | `PATH_IN_USE` | Lộ trình đang được học viên sử dụng và thao tác bị hạn chế. |
| 422 | `PATH_STRUCTURE_INVALID` | Lộ trình chưa đạt validator. |
| 429 | `AI_RATE_LIMIT_EXCEEDED` | Vượt quá giới hạn 15 câu hỏi / 60 giây / userId khi gọi `/api/v1/ai/chat`. |
| 503 | `AI_SERVICE_UNAVAILABLE` | Trợ lý AI chưa cấu hình `GEMINI_API_KEY`, lỗi từ nhà cung cấp AI, hoặc Redis rate-limit tạm thời gián đoạn. |

## 5. Đối chiếu và điểm cần lưu ý

- Route và quyền trong tài liệu này ưu tiên controller/guard hiện tại. [backend/guideAPI.md](../../backend/guideAPI.md) là hướng dẫn payload chi tiết nhưng có một số dòng quyền đã cũ; khác biệt được nêu dưới đây.
- `POST /api/v1/progress/update` và `POST /api/v1/quizzes/:id/submit` hiện gắn `@Roles(RoleCode.EMPLOYEE)`.
- `GET /api/v1/progress/my-progress` không gắn `@Roles`, nhưng vẫn cần JWT do guard toàn cục.
- Hai endpoint HRM mock không có `@Public()`: dùng `@AllowApiKey()` + `ApiKeyGuard`; hỗ trợ API key hoặc JWT của HR/ADMIN.
- `LearningPath` validator hiện thực thi số lượng linh hoạt, khóa học published và quiz published ở học phần cuối; không áp dụng bắt buộc đúng 4 MODULE + 1 FINAL.
- Cấu hình `PORT` mặc định trong backend là 3000; hướng dẫn local có thể chọn 5000. Dùng port thực tế trong `.env`/Docker.

## 6. Nguồn tham chiếu

- [Stakeholder & Role Matrix](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/STAKEHOLDER-ROLE-MATRIX.md)
- [Backend API guide](../../backend/guideAPI.md)
- [OpenAPI/Swagger bootstrap](../../backend/src/main.ts)
- [Controllers](../../backend/src)
- [Prisma schema](../../backend/prisma/schema.prisma)
- [SRS](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md)
- [Use Cases](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md)
- [Sơ đồ luồng hệ thống](./SYSTEM-FLOWS.md)
