# Stakeholder & Role Matrix — Corporate LMS

## 1. Mục đích và cơ sở

Tài liệu xác định các bên liên quan của dự án, ma trận quyền hạn theo chức năng cho bốn vai trò ứng dụng (`EMPLOYEE`, `TRAINER`, `HR`, `ADMIN`) và bản đồ truy cập 20 trang giao diện App Router.

Ma trận quyền được tổng hợp từ controller/guard backend, API Reference, cấu hình phân quyền `frontend/src/lib/rbac.ts` và thanh điều hướng `frontend/src/components/layout/app-shell.tsx` (nơi khai báo nhãn `EMPLOYEE_HEADER_TABS` gồm `Khóa học của tôi`). Backend là nguồn thực thi quyền cuối cùng; việc ẩn/hiện menu trên frontend chỉ phục vụ trải nghiệm và không thay thế kiểm soát API.

| Thuộc tính | Giá trị |
|---|---|
| Dự án | Corporate LMS — NovaTech Solutions |
| Phiên bản | 1.3 — đồng bộ hiện trạng repository (24 bảng, 91 REST endpoints, 20 trang App Router) |
| Ngày cập nhật | 02/01/2027 (nhánh `develop` sau PR #101–#131, commit `9489640`) |
| Trạng thái | Đã triển khai theo baseline repository; các điểm mở cho Production ở mục 8 cần Product Owner xác nhận |
| Cơ sở kỹ thuật | API dưới `/api/v1` (16 controllers / 91 endpoints), JWT/RBAC, PostgreSQL (24 bảng) và Next.js App Router (20 trang) |

## 2. Stakeholder register

**Power/Interest:** Cao = có quyền quyết định hoặc chịu ảnh hưởng lớn; Trung bình = tham gia theo phạm vi chuyên môn/vận hành.

| Stakeholder | Vai trò trong dự án | Nhu cầu / mối quan tâm | Trách nhiệm đề xuất | Power | Interest | Cách phối hợp |
|---|---|---|---|---|---|---|
| Ban quản lý / Sponsor | Chủ sở hữu mục tiêu nghiệp vụ | Hiệu quả đào tạo, năng lực nhân sự, chi phí và lợi ích đầu tư | Phê duyệt mục tiêu, phạm vi, KPI và các thay đổi quan trọng | Cao | Cao | Duyệt Vision/Scope, xem báo cáo theo kỳ, quyết định các điểm mở |
| Product Owner / BA | Đại diện nghiệp vụ | Yêu cầu rõ ràng, ưu tiên và nhất quán giữa nghiệp vụ/API/UI | Thu thập yêu cầu, duy trì SRS/Use Case/Business Rules, xác nhận acceptance criteria và điều phối quyết định | Cao | Cao | Workshop, review tài liệu, quản lý issue/decision log |
| Nhân viên — EMPLOYEE | Người học cuối | Nội dung được giao, tiến độ, deadline, kết quả và năng lực cá nhân | Tham gia học, hoàn thành bài, làm quiz và phản hồi trải nghiệm | Trung bình | Cao | Phỏng vấn người dùng, usability review, UAT |
| Giảng viên nội bộ — TRAINER | Người tạo nội dung/đánh giá | Công cụ soạn khóa học, học liệu, quiz, tra cứu phiên bản đề và báo cáo lớp | Tạo/quản lý nội dung trong phạm vi sở hữu, giao/gia hạn khóa học đơn và theo dõi kết quả theo scope | Cao trong phạm vi nội dung | Cao | Review luồng biên soạn, kiểm thử quyền sở hữu và UAT |
| HR / Đào tạo — HR | Chủ vận hành đào tạo và dữ liệu nhân sự | Lộ trình theo vị trí, giao/gia hạn/hủy ghi danh, báo cáo, competency và HRM | Quản lý lộ trình, giao khóa/lộ trình, theo dõi enrollment, báo cáo và vận hành đồng bộ HRM theo quyền | Cao trong nghiệp vụ đào tạo | Cao | Chốt business rules, kiểm thử báo cáo và quy trình HRM |
| Quản trị hệ thống — ADMIN | Chủ quản trị hệ thống | Tài khoản, phòng ban, vai trò, nhật ký quản trị, tính ổn định và quyền quản trị tổng thể | Quản lý người dùng/phòng ban/vai trò, kiểm tra nhật ký quản trị 35 hành động và quản trị hệ thống theo quyền backend | Cao | Cao | Phê duyệt quản trị truy cập, hỗ trợ vận hành và nghiệm thu |
| Nhóm phát triển | BA, Backend, Frontend, Assessment, QA/DevOps | Phạm vi rõ, API/schema ổn định, môi trường kiểm thử | Phân tích, xây dựng, tích hợp, kiểm thử và triển khai | Trung bình | Cao | Backlog, pull request, CI, review và demo |
| Mock HRM / hệ thống nhân sự tương lai | Tác nhân tích hợp | Trao đổi dữ liệu nhân viên và trạng thái đào tạo | Mock HRM hiện cấp dữ liệu mẫu; HRM thật cần hợp đồng tích hợp riêng | Thấp trong bản mock | Trung bình | API key/JWT ở hiện trạng; thống nhất giao thức trước tích hợp thật |
| QA / Đại diện nghiệm thu | Đảm bảo chất lượng | Tiêu chí có thể kiểm chứng và dữ liệu test đại diện | Xây dựng test case, kiểm thử quyền và luồng end-to-end, ghi nhận lỗi | Trung bình | Cao | Test plan, regression, UAT sign-off theo phân công đã duyệt |

> Danh sách trên phân biệt stakeholder nghiệp vụ/vận hành với 4 `RoleCode` trong ứng dụng. Ban quản lý, Sponsor, BA, Developer và QA không phải vai trò tài khoản trong LMS hiện tại.

## 3. Mô tả quyền theo vai trò ứng dụng

### 3.1 EMPLOYEE — Học viên

- Sử dụng không gian học viên với 3 tab chính: `Trang chủ` (`/dashboard`), `Khóa học của tôi` (`/my-learning`), `Tiến độ học tập` (`/progress`).
- Xem khóa học/lộ trình được giao và phạm vi nội dung của bản thân.
- Đọc nội dung đã được mở; bị chặn nếu chưa ghi danh (`403 NOT_ENROLLED`) hoặc chưa mở khóa (`422 BR02_LOCK_CONSTRAINT`).
- Đánh dấu bài học hoàn thành và xem tiến độ cá nhân theo quy tắc thống nhất `requiredLessons`.
- Làm quiz chính thức qua phiên thi bền vững `QuizSession` (`POST /quizzes/:id/start`, `POST /quizzes/:id/submit` kèm `attemptId`), xem điểm/lượt thi còn lại và gợi ý ôn tập; trước khi bắt đầu phiên, `GET /quizzes/:id` chỉ trả thông tin đề, `questionCount`, lịch sử lượt thi và `questions: []`, chỉ trả câu hỏi (ẩn đáp án) khi bắt đầu/tiếp tục phiên.
- Sử dụng AI Tutor (`/ai/chat`, `/ai/sessions`) trong phạm vi học liệu đã mở khóa (15 câu/60 giây).
- Xem hồ sơ năng lực cá nhân, `Hồ sơ cá nhân` (`/profile`) và `Thông báo` (`/notifications`).
- Không được biên soạn khóa học/quiz, giao/gia hạn ghi danh hoặc quản trị người dùng/phòng ban.

### 3.2 TRAINER — Giảng viên

- Tạo và quản lý khóa học do mình sở hữu (bắt buộc chọn 1 trong 4 nhóm kỹ năng chuẩn `COURSE_SKILLS`); biên soạn module, lesson, file PDF/Markdown, quiz (gồm tùy chọn trộn câu hỏi `shuffleQuestions` và khóa lạc quan `expected` trả `409` khi chỉnh sửa đồng thời) và câu hỏi.
- Xem lịch sử phiên bản đề thi (`GET /quizzes/:id/versions` và `GET /quizzes/:id/versions/:versionId`) của các khóa do mình tạo.
- Bị chặn xóa quiz (`422`) nếu đề đã có `QuizAttempt` hoặc `QuizSession` hoạt động (phải dùng hủy xuất bản `unpublish`); xóa câu hỏi thực hiện xóa mềm (`deletedAt`, `isActive: false`).
- Giao khóa học đơn; xem và gia hạn deadline (kể cả hàng loạt qua `POST /enrollments/extend`) **chỉ trên các khóa học mình tạo hoặc trực tiếp phụ trách** — bị chặn `403` đối với mọi lộ trình và không có quyền hủy ghi danh (`DELETE /enrollments/:id`).
- Đọc danh sách `EMPLOYEE` rút gọn và đọc danh mục phòng ban (`GET /users/departments`, không có `userCount`) để phục vụ lọc/giao bài.
- Xem `Tổng quan đào tạo`, `Báo cáo đào tạo` và `Ma trận năng lực` theo phạm vi của mình (riêng Ma trận năng lực lọc đồng thời cả học viên thuộc phạm vi và quiz thuộc khóa của giảng viên).
- Có thể xem và kiểm định cấu trúc lộ trình nhưng không có quyền tạo/sửa/xóa lộ trình.
- Có thể xem trước quiz; không được bắt đầu/nộp quiz tính điểm chính thức (`403`).
- Không quản trị người dùng, phòng ban, nhật ký quản trị hoặc đồng bộ HRM.

### 3.3 HR — Nhân sự / Đào tạo

- Đọc danh sách người dùng và danh mục phòng ban (`GET /users/departments`, không có `userCount`) theo phạm vi API; không có quyền CRUD người dùng/phòng ban/vai trò hoặc xem `/audit-logs`.
- Tạo, sửa, lưu trữ (`archive`) lộ trình; thêm/gỡ/sắp thứ tự khóa học trong lộ trình theo ràng buộc `PATH_IN_USE`.
- Giao khóa học đơn và giao lộ trình; xem enrollment toàn phạm vi HR; gia hạn deadline đơn lẻ và hàng loạt (`POST /enrollments/extend` hỗ trợ `COURSE`, `PATH`, `MIXED`); hủy ghi danh (`DELETE /enrollments/:id`, bảo toàn `UserProgress` và `QuizAttempt`).
- Xem `Tổng quan đào tạo`, `Báo cáo đào tạo`, `Ma trận năng lực` toàn tổ chức và yêu cầu tính lại năng lực (`/competency/recalculate`).
- Xem quiz ở chế độ xem trước ẩn đáp án đối với khóa đã xuất bản; không được xem lịch sử phiên bản đề (`/quizzes/:id/versions*`) và không được nộp quiz chính thức.
- Vận hành `Đồng bộ nhân sự` (`/hrm`): đọc dữ liệu mock, đồng bộ nhân sự (tôn trọng khóa thủ công và danh mục phòng ban), tra cứu sync logs và training status.
- Không có quyền biên soạn khóa học như TRAINER hoặc quản trị hệ thống như ADMIN.

### 3.4 ADMIN — Quản trị viên

- Quản trị toàn bộ tài khoản người dùng (tạo/sửa/xóa mềm, đổi vai trò, khóa/mở khóa theo ràng buộc bảo vệ ADMIN cuối cùng).
- Quản trị danh mục phòng ban (`/users/departments*`): xem kèm `userCount`, tạo mới, đổi tên (`ON UPDATE CASCADE`), chuyển nhân sự nguyên tử (`POST /users/departments/:id/transfer` `Serializable`, `ALL`/`SELECTED`, `expectedCount`) và xóa phòng ban trống.
- Tra cứu độc quyền `Nhật ký quản trị` (`/audit-logs`, `GET /api/v1/users/audit-logs`) gồm **35 hành động quản trị** thuộc 6 nhóm.
- Quản trị mọi khóa học, học phần, bài học, file, quiz, câu hỏi và xem lịch sử phiên bản đề (`GET /quizzes/:id/versions*`).
- **Lưu ý bảo toàn lịch sử đánh giá:** `ADMIN` cũng bị chặn xóa quiz (`422`) khi đã có `QuizAttempt` hoặc `QuizSession` hoạt động (phải sử dụng `unpublish`); xóa câu hỏi là xóa mềm (`deletedAt`, `isActive: false`).
- Quản trị mọi lộ trình, giao đào tạo, gia hạn hàng loạt (`COURSE`/`PATH`/`MIXED`) và hủy ghi danh (bảo toàn lịch sử học/thi).
- Xem báo cáo toàn hệ thống, ma trận năng lực, yêu cầu tính lại và vận hành HRM.
- Không được bắt đầu/nộp quiz tính điểm chính thức hoặc dùng AI Tutor chat (`/ai/chat`).

## 4. Ma trận quyền theo chức năng

Ký hiệu:

- **Có**: chức năng được cho phép trong phạm vi của vai trò.
- **Scope**: chỉ dữ liệu cá nhân, khóa sở hữu, bài phụ trách hoặc scope do backend xác định.
- **Xem/validate**: chỉ đọc hoặc kiểm định, không có quyền chỉnh sửa.
- **Không**: không có quyền theo controller/guard backend hiện hành.
- **Toàn quyền**: quyền quản trị hệ thống, vẫn tuân thủ validation và các ràng buộc bảo toàn lịch sử.

| Chức năng | EMPLOYEE | TRAINER | HR | ADMIN |
|---|---|---|---|---|
| Đăng nhập, hồ sơ, đổi mật khẩu | Có — cá nhân | Có — cá nhân | Có — cá nhân | Có — cá nhân |
| Thông báo (`/notifications`) | Scope — của mình | Scope — của mình | Scope — của mình | Scope — của mình |
| Xem danh sách người dùng (`/users`) | Không | Scope — EMPLOYEE rút gọn | Đọc theo API | Toàn quyền |
| Tạo/sửa/xóa user, gán role, khóa/mở khóa tài khoản | Không | Không | Không | Toàn quyền |
| Đọc danh mục phòng ban (`GET /users/departments`) | Không | Có — không có `userCount` | Có — không có `userCount` | Toàn quyền — kèm `userCount` |
| Tạo/đổi tên/xóa phòng ban & chuyển nhân sự (`/users/departments*`) | Không | Không | Không | Toàn quyền |
| Tra cứu Nhật ký quản trị 35 hành động (`/audit-logs`) | Không | Không | Không | Toàn quyền |
| Xem danh mục/chi tiết khóa học | Scope — khóa được giao | Scope — khóa mình tạo | Scope — khóa đã publish | Toàn quyền |
| Tạo/sửa/xóa/publish khóa học (chọn 4 nhóm `COURSE_SKILLS`) | Không | Scope — khóa mình sở hữu | Không | Toàn quyền |
| Soạn module, lesson, upload file PDF / `.md` | Không | Scope — khóa mình sở hữu | Không | Toàn quyền |
| Xem bài học/PDF | Scope — cần enrollment và mở khóa | Theo quyền xem trước/scope | Theo quyền xem | Theo quyền quản trị |
| Tạo/sửa/publish/unpublish quiz (gồm `shuffleQuestions`, khóa lạc quan `expected`) và tạo/sửa/xóa mềm câu hỏi | Không | Scope — khóa mình sở hữu | Không | Toàn quyền |
| Xóa quiz đã có `QuizAttempt` hoặc `QuizSession` (`DELETE /quizzes/:id`) | Không | Bị chặn (`422` — dùng `unpublish`) | Không | Bị chặn (`422` — dùng `unpublish`) |
| Xem lịch sử phiên bản đề thi (`GET /quizzes/:id/versions*`) | Không | Scope — khóa mình tạo | Không | Toàn quyền |
| Xem quiz/đáp án cho mục đích quản trị | Không — trước phiên chỉ nhận `questionCount` & `questions: []`; trong phiên ẩn đáp án | Đầy đủ đáp án (khóa mình tạo) | Xem đề ẩn đáp án (khóa published) | Đầy đủ đáp án |
| Bắt đầu/nộp quiz chính thức (`QuizSession` / `attemptId`) | Có — nếu mở khóa và còn lượt | Không (`403`) | Không (`403`) | Không (`403`) |
| Xem lộ trình | Scope — lộ trình được giao | Có | Có | Có |
| Kiểm định lộ trình | Không | Xem/validate | Có | Có |
| Tạo/sửa/archive lộ trình | Không | Không | Có | Toàn quyền |
| Giao khóa học đơn (`POST /enrollments`) | Không | Có | Có | Có |
| Giao lộ trình (`POST /assignments/path`) | Không | Không | Có | Có |
| Xem ghi danh (`GET /enrollments`) | Scope — của mình | Scope — bài giao hoặc khóa mình tạo | Toàn phạm vi HR | Toàn hệ thống |
| Gia hạn deadline đơn lẻ & hàng loạt (`POST /enrollments/extend`) | Không | Scope — chỉ khóa mình tạo/giao (chặn `403` trên lộ trình) | Có (`COURSE`/`PATH`/`MIXED`) | Toàn quyền (`COURSE`/`PATH`/`MIXED`) |
| Hủy ghi danh (`DELETE /enrollments/:id`, giữ tiến độ & điểm thi) | Không | Không | Có | Toàn quyền |
| Cập nhật tiến độ bài học | Có — của mình | Không | Không | Không |
| Dashboard (`Trang chủ` / `Tổng quan đào tạo`) | Cá nhân | Theo phạm vi lớp/khóa (5 biểu đồ) | Tổ chức (5 biểu đồ) | Tổ chức (5 biểu đồ) |
| Báo cáo đào tạo (`/reports`) | Không | Theo scope | Toàn tổ chức | Toàn tổ chức |
| Ma trận năng lực (4 nhóm kỹ năng, `EMPLOYEE` active, bỏ `EXPIRED`) | Cá nhân | Scope — học viên & quiz thuộc khóa mình | Toàn tổ chức | Toàn tổ chức |
| Tính lại ma trận năng lực (`/competency/recalculate`) | Không | Không | Có | Có |
| Đồng bộ dữ liệu HRM (`POST /hrm/sync-users`) | Không | Không | Có — API key hoặc JWT HR | Có — API key hoặc JWT ADMIN |
| Xem HRM sync log / training status (`/hrm`) | Không | Không | Có | Có |
| Healthcheck | Public endpoint | Public endpoint | Public endpoint | Public endpoint |
| Hỏi đáp AI Tutor & phiên chat (`/ai/chat`, `/ai/sessions`) | Có — trong học liệu mở khóa (15 câu/60s) | Không (`403`) | Không (`403`) | Không (`403`) |
| Lập chỉ mục vector AI (`/ai/index/*`) | Không | Có — theo bài học | Không | Toàn quyền (bài học & toàn hệ thống) |

## 5. Bản đồ điều hướng và ma trận truy cập trang giao diện (PR #106 — 20 trang App Router)

### 5.1 Cấu trúc menu điều hướng theo không gian làm việc

| Không gian làm việc | Nhóm menu | Nhãn hiển thị | Đường dẫn | Vai trò thấy menu |
|---|---|---|---|---|
| **Staff Sidebar** | `Đào tạo` | `Tổng quan đào tạo` | `/dashboard` | TRAINER, HR, ADMIN |
| **Staff Sidebar** | `Đào tạo` | `Quản lý khóa học` | `/courses` | TRAINER, HR, ADMIN |
| **Staff Sidebar** | `Đào tạo` | `Quản lý lộ trình` | `/learning-paths` | TRAINER, HR, ADMIN |
| **Staff Sidebar** | `Đào tạo` | `Quản lý ghi danh` | `/enrollments` | TRAINER, HR, ADMIN |
| **Staff Sidebar** | `Theo dõi và báo cáo` | `Ma trận năng lực` | `/competency` | TRAINER, HR, ADMIN |
| **Staff Sidebar** | `Theo dõi và báo cáo` | `Báo cáo đào tạo` | `/reports` | TRAINER, HR, ADMIN |
| **Staff Sidebar** | `Quản trị hệ thống` | `Đồng bộ nhân sự` | `/hrm` | HR, ADMIN |
| **Staff Sidebar** | `Quản trị hệ thống` | `Quản lý người dùng` | `/users` | ADMIN |
| **Staff Sidebar** | `Quản trị hệ thống` | `Nhật ký quản trị` | `/audit-logs` | ADMIN |
| **Employee Top Tabs** | Chính | `Trang chủ` | `/dashboard` | EMPLOYEE |
| **Employee Top Tabs** | Chính | `Khóa học của tôi` | `/my-learning` | EMPLOYEE |
| **Employee Top Tabs** | Chính | `Tiến độ học tập` | `/progress` | EMPLOYEE |
| **Menu tài khoản** | Tài khoản | `Thông báo` | `/notifications` | EMPLOYEE, TRAINER, HR, ADMIN |
| **Menu tài khoản** | Tài khoản | `Hồ sơ cá nhân` | `/profile` | EMPLOYEE, TRAINER, HR, ADMIN |
| **Menu tài khoản** | Tài khoản | `Đăng xuất` | *(hành động logout)* | EMPLOYEE, TRAINER, HR, ADMIN |

### 5.2 Ma trận truy cập 20 trang App Router (`canAccessRoute`)

| # | Route App Router | Mục đích | Khách | EMPLOYEE | TRAINER | HR | ADMIN |
|---:|---|---|---|---|---|---|---|
| 1 | `/` | Điều hướng gốc sang `/login` hoặc `/dashboard` | Có | Có | Có | Có | Có |
| 2 | `/login` | Đăng nhập hệ thống | Có | Chuyển `/dashboard` | Chuyển `/dashboard` | Chuyển `/dashboard` | Chuyển `/dashboard` |
| 3 | `/change-password` | Đổi mật khẩu bắt buộc / chủ động | Chặn | Có | Có | Có | Có |
| 4 | `/dashboard` | `Trang chủ` (Employee) / `Tổng quan đào tạo` (Staff) | Chặn | Có | Có | Có | Có |
| 5 | `/my-learning` | `Khóa học của tôi` | Chặn | Có | Chặn | Chặn | Chặn |
| 6 | `/progress` | `Tiến độ học tập` | Chặn | Có | Chặn | Chặn | Chặn |
| 7 | `/courses` | `Quản lý khóa học` | Chặn | Chặn | Có | Có (chỉ xem khóa published) | Có |
| 8 | `/courses/[id]` | Phòng học khóa học / xem trước | Chặn | Có (khi đã ghi danh) | Có (khóa sở hữu) | Có (khóa published) | Có |
| 9 | `/courses/[id]/builder` | Trình biên soạn khóa học, bài học, quiz | Chặn | Chặn | Có (khóa sở hữu) | Chặn | Có |
| 10 | `/learning-paths` | `Quản lý lộ trình` | Chặn | Chặn | Có (xem/validate) | Có | Có |
| 11 | `/learning-paths/[id]` | Chi tiết lộ trình học tập | Chặn | Có (khi đã ghi danh) | Có | Có | Có |
| 12 | `/quizzes/[id]` | Làm bài kiểm tra / xem trước đề | Chặn | Có (làm bài chính thức) | Có (xem trước) | Có (xem trước ẩn đáp án) | Có (xem trước) |
| 13 | `/enrollments` | `Quản lý ghi danh` (giao, gia hạn hàng loạt, hủy) | Chặn | Chặn | Có (theo scope khóa) | Có | Có |
| 14 | `/competency` | `Ma trận năng lực` (4 nhóm kỹ năng chuẩn) | Chặn | Chặn | Có (theo scope) | Có | Có |
| 15 | `/reports` | `Báo cáo đào tạo` | Chặn | Chặn | Có (theo scope) | Có | Có |
| 16 | `/hrm` | `Đồng bộ nhân sự` | Chặn | Chặn | Chặn | Có | Có |
| 17 | `/users` | `Quản lý người dùng` và phòng ban | Chặn | Chặn | Chặn | Chặn | Có |
| 18 | `/audit-logs` | `Nhật ký quản trị` (35 hành động) | Chặn | Chặn | Chặn | Chặn | Có |
| 19 | `/notifications` | `Thông báo` | Chặn | Có | Có | Có | Có |
| 20 | `/profile` | `Hồ sơ cá nhân` | Chặn | Có | Có | Có | Có |

## 6. RACI đề xuất cho hoạt động nghiệp vụ

RACI dưới đây là đề xuất quản trị quy trình, không phải metadata được enforce bởi ứng dụng.

- **R (Responsible):** thực hiện công việc.
- **A (Accountable):** chịu trách nhiệm cuối cùng/phê duyệt.
- **C (Consulted):** được tham vấn.
- **I (Informed):** được thông báo.

| Hoạt động | Sponsor/PO | BA | TRAINER | HR | ADMIN | EMPLOYEE | QA |
|---|---:|---:|---:|---:|---:|---:|---:|
| Phê duyệt mục tiêu/phạm vi | A | R | C | C | C | I | I |
| Chốt quy tắc đào tạo/năng lực | A | R | C | R | C | C | I |
| Biên soạn học liệu/quiz | I | C | R/A* | C | C | I | C |
| Tạo và duy trì lộ trình | I | C | C | R/A* | C | I | C |
| Giao khóa/lộ trình và gia hạn | I | C | R (khóa đơn) | R | A* | I | C |
| Học và hoàn tất đánh giá | I | I | C | I | I | R | C |
| Quản trị người dùng, phòng ban và nhật ký | I | C | I | C | R/A* | I | C |
| Kiểm thử hệ thống/UAT | A* | C | C | C | C | C | R |
| Phê duyệt phát hành | A* | C | I | C | R | I | C |

`A*` cần được xác nhận bởi cơ cấu tổ chức dự án; backend chỉ enforce quyền thao tác, không định nghĩa người phê duyệt nghiệp vụ.

## 7. Nguyên tắc phân quyền và kiểm soát

1. **Least privilege:** chỉ cấp quyền đủ để hoàn thành nhiệm vụ của vai trò.
2. **Server is authoritative:** backend guard/service xác minh role, ownership, enrollment và data scope; frontend (`canAccessRoute`) chỉ hỗ trợ trải nghiệm.
3. **Ownership & dual scope:** TRAINER chỉ sửa nội dung khóa mình sở hữu, chỉ gia hạn khóa mình tạo/phụ trách (bị chặn trên lộ trình), và trên Ma trận năng lực bị giới hạn đồng thời theo cả học viên thuộc phạm vi và quiz thuộc khóa của mình.
4. **Personal data scope:** thông báo, tiến độ, phiên thi `QuizSession`, hồ sơ và dữ liệu năng lực cá nhân giới hạn theo người dùng đăng nhập.
5. **Admin separation:** chỉ ADMIN quản trị tài khoản, phòng ban, vai trò và tra cứu `Nhật ký quản trị` (35 hành động); hệ thống chặn tự khóa, tự hạ quyền hoặc xóa ADMIN cuối cùng.
6. **Bảo toàn lịch sử đánh giá kể cả với ADMIN:** hệ thống chặn xóa quiz (`422`) đối với cả `ADMIN` và `TRAINER` nếu đã có `QuizAttempt` hoặc `QuizSession` (phải `unpublish`); câu hỏi xóa mềm (`deletedAt`, `isActive: false`); hủy ghi danh bảo toàn `UserProgress`/`QuizAttempt` kèm log `UNENROLL`; đồng bộ HRM không tự mở khóa tài khoản đang bị khóa thủ công.
7. **HRM integration:** mock HRM hiện yêu cầu `x-api-key` hoặc JWT HR/ADMIN; hệ thống HRM thực tế cần threat model và cơ chế định danh riêng.
8. **Privileged answer visibility:** đáp án/lời giải quiz và lịch sử phiên bản đề (`/quizzes/:id/versions*`) chỉ trả cho `ADMIN` và `TRAINER` chủ khóa; không trả cho học viên trước khi nộp.

## 8. Điểm cần xác nhận

1. Ai là Sponsor/Product Owner có quyền phê duyệt Vision, KPI và thay đổi phạm vi? *(Cần xác nhận / TBC)*
2. HR có được xem toàn bộ thông tin nhân viên hay chỉ dữ liệu cần cho hoạt động đào tạo? *(Cần xác nhận / TBC)*
3. Ai là người chịu trách nhiệm cuối cùng phê duyệt nội dung học liệu, lộ trình và tiêu chí năng lực? *(Cần xác nhận / TBC)*
4. HRM thật sẽ dùng service account/API key, JWT hay cơ chế danh tính riêng? Có cần mở rộng bảng audit cho thao tác đồng bộ HRM ngoài `HrmSyncLog` không? *(Cần xác nhận / TBC)*
5. Việc `ADMIN` có quyền vượt qua chặn `PATH_IN_USE` trên lộ trình (trong khi xóa quiz có lịch sử đã được siết chặt với cả `ADMIN`) có cần bổ sung bước xác nhận nghiệp vụ bổ sung trước khi vận hành production không? *(Cần xác nhận / TBC)*

## 9. Tài liệu tham chiếu

- [Project Vision / Scope](./PROJECT-VISION-SCOPE.md)
- [SRS](./SRS.md)
- [Use Cases](./USE-CASES.md)
- [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md)
- [Business Process / BPMN](./BUSINESS-PROCESS.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [Frontend RBAC](../../frontend/src/lib/rbac.ts)
- [Backend controllers](../../backend/src)
- [API guide](../../backend/guideAPI.md)
- [Phân công nhóm trong README](../../README.md)
