# Đặc tả yêu cầu phần mềm (SRS)

## Corporate LMS — NovaTech Solutions

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.5 — đồng bộ hiện trạng repository |
| Ngày lập | 10/12/2026 (Đồng bộ mã nguồn ngày 02/01/2027, nhánh `develop` sau PR #101–#131, commit `9489640`) |
| Mã dự án | DT02 |
| Trạng thái | Bản đồng bộ theo mã nguồn hiện hành; các điểm mở cho Production tại Mục 9 cần PO xác nhận trước khi vận hành chính thức |
| Căn cứ | Mã nguồn frontend/backend, Prisma schema (24 bảng, 10 enum, 11 migrations), `API-REFERENCE.md` (16 controllers / 91 endpoints), CI/CD workflows, 279/279 Jest unit tests (17 suites) + 4 NestJS Supertest E2E, Playwright E2E (27 API + 26 UI Smoke trên CI), báo cáo chịu tải `k6` 150 VU + diễn tập Backup/Restore RTO `2.00s` và Content Bank 20 khóa / 380 câu + AI RAG 43/43 bài trên Azure Staging |

## 1. Giới thiệu

### 1.1 Mục đích

Tài liệu mô tả yêu cầu chức năng và phi chức năng của Corporate LMS, nền tảng quản lý đào tạo nội bộ và đánh giá năng lực nhân viên NovaTech Solutions. Tài liệu được tổng hợp từ hệ thống hiện có để làm cơ sở trao đổi, nghiệm thu và phát triển tiếp; không thay thế quyết định nghiệp vụ của chủ sở hữu sản phẩm.

### 1.2 Phạm vi sản phẩm

Hệ thống cung cấp cổng web và REST API để:

- Quản lý tài khoản, vai trò, danh mục phòng ban (kèm điều chuyển nhân sự) và hồ sơ nhân viên.
- Tạo khóa học (gắn 4 nhóm kỹ năng chuẩn cố định), học phần, bài học và bài kiểm tra trắc nghiệm có lưu phiên thi bền vững và lịch sử phiên bản đề.
- Tạo lộ trình học tập, giao khóa học/lộ trình, gia hạn hàng loạt đa khóa/lộ trình và theo dõi tiến độ.
- Chấm điểm bài kiểm tra, đề xuất bài học cần ôn tập và tổng hợp năng lực theo 4 nhóm kỹ năng chuẩn.
- Hỗ trợ hỏi đáp học liệu qua trợ lý **AI Tutor (RAG + `pgvector` + Gemini)** dành cho học viên trong phạm vi nội dung đã mở khóa (PR #64–#66).
- Cung cấp thông báo, báo cáo, dashboard vận hành tương tác, nhật ký quản trị hệ thống (35 loại thao tác) và tích hợp HRM dạng mô phỏng.

Phạm vi hiện tại không chứng minh có tích hợp với một HRM sản xuất thực tế, hệ thống thanh toán, lớp học trực tuyến đồng bộ hoặc ứng dụng di động riêng (ứng dụng web hỗ trợ giao diện responsive mobile với Bottom Navigation Bar cho học viên từ PR #74 & #77).

Tài liệu đầu vào đặt mục tiêu dữ liệu tối thiểu cho MVP là 20 khóa học, 100 tài khoản, 200 câu hỏi và 5 lộ trình. Trong repository hiện có hai bộ dữ liệu tách biệt: bộ seed mẫu `prisma/seed.ts` (100 tài khoản, 20 khóa học, 5 lộ trình, 230 câu hỏi) phục vụ chạy tự động trên CI, và bộ Content Bank thực tế `prisma/import-training-data.ts` đã nạp trên Azure Staging (150 học viên thuộc 4 phòng ban, 20 khóa học thật, 40 học phần, 64 bài học kèm 20 tệp PDF `6.4 MB`, 28 đề Quiz với 380 câu hỏi, 13 lộ trình và chỉ mục AI Tutor RAG trên 43/43 bài học). Về dạng câu hỏi, MVP v1.0 chốt chỉ hỗ trợ trắc nghiệm một đáp án đúng (MCQ từ 2 đến 6 lựa chọn A–F); câu tự luận ngắn chuyển sang Phase 2 (`DEC-QUIZ-01`).

### 1.3 Thuật ngữ

| Thuật ngữ | Ý nghĩa |
|---|---|
| LMS | Learning Management System — hệ thống quản lý học tập |
| Lộ trình | Tập hợp khóa học được sắp thứ tự và giao cho nhân viên |
| Ghi danh / giao bài | Liên kết một nhân viên hoặc nhóm nhân viên với khóa học/lộ trình và hạn hoàn thành |
| Học phần (module) | Phần nội dung trong một khóa học; có thể có bài học và bài kiểm tra |
| Quiz | Bài kiểm tra trắc nghiệm lựa chọn đáp án |
| RBAC | Kiểm soát truy cập dựa trên vai trò |
| HRM | Hệ thống quản lý nhân sự; trong repository hiện tại là nguồn dữ liệu mô phỏng |
| Ma trận năng lực | Tổng hợp kết quả đánh giá theo 4 nhóm kỹ năng chuẩn (`COURSE_SKILLS`), nhân viên và cấp bậc |
| Phiên thi bền vững | Bản ghi `QuizSession` lưu trong PostgreSQL kèm ảnh chụp đề thi (`quizSnapshot`) và mã phiên bản (`versionId` SHA-256) |
| AI Tutor (RAG) | Trợ lý hỏi đáp học liệu sử dụng tìm kiếm vector (`pgvector(768)` trên `document_chunks`) kết hợp Gemini AI, chỉ trả lời từ nội dung đã mở khóa kèm trích dẫn nguồn |

## 2. Mô tả tổng thể

### 2.1 Bối cảnh hệ thống

Hệ thống là ứng dụng web gồm frontend Next.js (App Router, 20 trang), backend REST API NestJS (16 controllers / 91 endpoints), cơ sở dữ liệu PostgreSQL kèm extension `pgvector` (24 bảng, xem [ERD.md](./ERD.md)) và Redis. API dùng tiền tố `/api/v1`; Swagger UI tại `/api/docs` được bật hoặc tắt qua biến môi trường `ENABLE_SWAGGER` (mặc định tắt ở `production`, bật ở `development`, `test` và `staging`). Docker Compose dựng môi trường cục bộ và Staging (5 container qua Nginx reverse proxy), còn luồng CD tự động triển khai lên Azure VM đứng sau lớp Caddy v2 (HTTPS) với `TRUST_PROXY_HOPS=2` và kiểm tra tự động `/nginx-health`, `/api/v1/health`, `/login` và `/api/docs`.

### 2.2 Nhóm người dùng

| Vai trò | Mục tiêu và phạm vi chính |
|---|---|
| **EMPLOYEE — Học viên** | Xem công việc học được giao, học nội dung được mở khóa, làm bài kiểm tra, theo dõi tiến độ/năng lực và quản lý thông báo/hồ sơ cá nhân. |
| **TRAINER — Giảng viên** | Soạn khóa học, học liệu và quiz trong phạm vi được phân quyền; giao khóa học; theo dõi báo cáo thuộc phạm vi của mình. |
| **HR — Nhân sự/đào tạo** | Quản lý lộ trình, giao khóa học/lộ trình, theo dõi ghi danh, báo cáo, ma trận năng lực và đồng bộ HRM. |
| **ADMIN — Quản trị viên** | Quản trị người dùng và vai trò; có quyền quản trị toàn hệ thống đối với nội dung, lộ trình, giao bài, báo cáo và HRM. |

### 2.3 Môi trường và giới hạn

- Frontend: Next.js, chạy trên trình duyệt web hiện đại (Desktop & Mobile responsive; lưu phiên JWT trong `sessionStorage`, giữ phiên kèm banner mất kết nối khi Backend `502`/offline — PR #71).
- Backend: Node.js/NestJS; dữ liệu chính lưu ở PostgreSQL (`pgvector` 768 chiều cho AI Tutor, `departments` cho danh mục phòng ban, `quiz_sessions` cho phiên làm bài bền vững thay thế lưu trữ phiên thi trên Redis, `auth_sessions` cho phiên đăng nhập 8 giờ, `user_audit_logs` cho nhật ký quản trị 35 loại thao tác); Redis được sử dụng cho cache, khóa đăng nhập sai và giới hạn tần suất AI Tutor; JWT Access Token hết hạn theo `JWT_EXPIRES_IN=45m` và tự cấp lại qua HttpOnly cookie `lms_refresh` trong khung phiên cố định 8 giờ từ lúc đăng nhập (PR #84).
- Nội dung bài học hỗ trợ VIDEO, PDF và MARKDOWN. PDF được stream qua API; bài MARKDOWN hỗ trợ soạn trực tiếp hoặc tải lên tệp `.md` UTF-8 tối đa 1 MB (PR #93).
- File PDF tải lên tối đa 20 MB (chặn nhập nhầm đường dẫn video vào bài PDF — PR #93).
- Dịch vụ AI Tutor (RAG) phụ thuộc cấu hình `GEMINI_API_KEY`; khi chưa cấu hình hoặc gián đoạn, API trả `503` mà không làm ảnh hưởng luồng học chính.
- Bộ dữ liệu seed và tài khoản demo phục vụ phát triển/kiểm thử, không phải dữ liệu sản xuất (trang `/login` không tự điền sẵn mật khẩu demo — PR #71).

### 2.4 Giả định và phụ thuộc

- Mỗi người dùng có một vai trò chính trong số EMPLOYEE, TRAINER, HR và ADMIN.
- Mỗi tài khoản gắn với một cấp bậc nhân sự: INTERN, FRESHER, JUNIOR, SENIOR hoặc LEAD.
- Chức năng phụ thuộc vào PostgreSQL; một số chức năng phụ thuộc Redis.
- HRM hiện được thể hiện là mock API/dữ liệu mô phỏng; hợp đồng với HRM thật chưa được xác định.
- Các quy tắc chi tiết trong tài liệu này phản ánh hành vi/thiết kế hiện có. Những điểm được nêu ở mục 9 cần được xác nhận trước khi coi là cam kết nghiệp vụ cuối cùng.

## 3. Yêu cầu chức năng

Mức ưu tiên: **Cao** = thiết yếu cho luồng LMS; **Trung bình** = hỗ trợ vận hành; **Thấp** = tiện ích/phụ thuộc xác nhận.

### 3.1 Xác thực, tài khoản và phân quyền

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-001 | Hệ thống phải cho phép người dùng đăng nhập bằng email và mật khẩu, tạo phiên đăng nhập (`auth_sessions`) hạn cố định **8 giờ**, cấp JWT Access Token (`JWT_EXPIRES_IN=45m`) kèm HttpOnly/Secure/SameSite=Strict cookie `lms_refresh` để tự động làm mới token (`POST /api/v1/auth/refresh`, xoay vòng 1 lần) mà không gián đoạn thao tác; không tự điền sẵn mật khẩu demo trên màn hình đăng nhập. | Tất cả | Cao |
| FR-002 | Hệ thống phải cho phép người dùng xem/cập nhật tên hiển thị, đổi mật khẩu (thu hồi toàn bộ phiên trên mọi trình duyệt) và đăng xuất (thu hồi riêng phiên trình duyệt hiện tại, không phụ thuộc Redis). | Tất cả | Cao |
| FR-003 | Khi tài khoản yêu cầu đổi mật khẩu lần đầu, hệ thống phải giới hạn truy cập cho đến khi đổi mật khẩu thành công; trang `/change-password` bắt buộc có auth guard (chưa đăng nhập tự chuyển về `/login`). | Tất cả | Cao |
| FR-004 | ADMIN phải có thể tạo, xem, cập nhật, phân vai, khóa/mở khóa và xóa mềm tài khoản (có hộp thoại xác nhận cho thao tác đổi vai trò, khóa/mở khóa và xóa). Hệ thống phải ngăn tự khóa/tự hạ quyền và thao tác làm mất ADMIN cuối cùng theo các ràng buộc hiện hành. | ADMIN | Cao |
| FR-005 | Danh sách người dùng phải hỗ trợ tìm kiếm, lọc, phân trang và chọn số dòng/trang (`10/15/25/50`); TRAINER chỉ được xem thông tin học viên rút gọn theo phạm vi API. | ADMIN, HR, TRAINER | Trung bình |
| FR-006 | Hệ thống phải kiểm tra quyền ở backend cho từng thao tác; giao diện chỉ hiển thị các mục phù hợp nhưng không thay thế kiểm tra quyền phía server. | Tất cả | Cao |
| FR-007 | Hệ thống phải tự động ghi nhận nhật ký quản trị bất biến (`user_audit_logs`) trong cùng giao dịch cho **35 loại thao tác (`UserAuditAction`) thuộc 6 nhóm**: Tài khoản (`CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE`), Ghi danh (`ENROLL`, `DEADLINE_CHANGE`, `UNENROLL`, kèm `enrollment` JSON), Phòng ban (`DEPARTMENT_CREATE`, `DEPARTMENT_RENAME`, `DEPARTMENT_DELETE`), Khóa học/Nội dung (`COURSE_CREATE`, `COURSE_SKILL_CHANGE`, `COURSE_PUBLISH`, `COURSE_UNPUBLISH`, `COURSE_DELETE`, `MODULE_DELETE`, `LESSON_DELETE`, `LESSON_CONTENT_CHANGE`), Quiz/Câu hỏi (`QUIZ_CREATE`, `QUIZ_DELETE`, `QUIZ_PUBLISH`, `QUIZ_UNPUBLISH`, `QUIZ_SETTINGS_CHANGE` gồm cả tùy chọn `shuffleQuestions`, `QUESTION_CREATE`, `QUESTION_UPDATE`, `QUESTION_DELETE`, `QUESTIONS_IMPORT`) và Lộ trình (`PATH_CREATE`, `PATH_UPDATE`, `PATH_ARCHIVE`, `PATH_COURSE_ADD`, `PATH_COURSE_REMOVE`, `PATH_REORDER`), không lưu mật khẩu/mã băm (`targetEmail` là tùy chọn cho đối tượng quản trị không phải tài khoản) và cung cấp màn hình `/audit-logs` (`Nhật ký quản trị`, `GET /api/v1/users/audit-logs`) cho `ADMIN` tìm kiếm, lọc theo hành động và khoảng ngày theo giờ Việt Nam. | ADMIN | Cao |
| FR-008 | ADMIN phải quản trị được danh mục phòng ban (`departments`, 5 endpoint `/api/v1/users/departments*`): tạo mới (không phân biệt hoa/thường, cấm chuỗi rỗng), đổi tên (tự động đồng bộ sang `users.department` qua `ON UPDATE CASCADE`), xóa phòng ban khi không còn nhân sự trực thuộc (`ON DELETE RESTRICT`) và điều chuyển nhân sự hàng loạt hoặc theo danh sách chọn lọc sang phòng ban khác trong giao dịch `Serializable` có đối chiếu `expectedCount`. | ADMIN | Trung bình |

### 3.2 Quản lý nội dung đào tạo

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-010 | TRAINER được tạo, sửa, xuất bản và xóa mềm khóa học do mình sở hữu; ADMIN được quản trị mọi khóa học. | TRAINER, ADMIN | Cao |
| FR-011 | Khóa học phải hỗ trợ mã, tên, mô tả, kỹ năng liên quan thuộc **4 nhóm kỹ năng chuẩn cố định (`COURSE_SKILLS`)**: `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps` (kiểm tra đồng bộ tại backend `CreateCourseDto`/`competency.constants.ts` và frontend `courses.service.ts`), thời lượng dự kiến và trạng thái xuất bản; danh sách hỗ trợ tìm kiếm/lọc/phân trang. | TRAINER, HR, ADMIN; EMPLOYEE theo quyền xem | Cao |
| FR-012 | Người có quyền biên soạn phải thêm, sửa, xóa và sắp thứ tự học phần trong khóa học. | TRAINER, ADMIN | Cao |
| FR-013 | Người có quyền biên soạn phải tạo, sửa, xóa và sắp thứ tự bài học; bài học có một trong các loại VIDEO, PDF hoặc MARKDOWN (loại MARKDOWN hỗ trợ tải lên tệp `.md` UTF-8 tối đa 1 MB; loại PDF chặn đường dẫn video — PR #93). | TRAINER, ADMIN | Cao |
| FR-014 | Hệ thống phải hỗ trợ tải lên, lưu trữ/stream và xóa file PDF, đồng thời kiểm tra loại file và giới hạn dung lượng. | TRAINER, ADMIN; người học đủ quyền được xem | Trung bình |
| FR-015 | Hệ thống phải ngăn học viên chưa được ghi danh hoặc chưa mở khóa truy cập nội dung được bảo vệ. | EMPLOYEE | Cao |
| FR-016 | Hệ thống phải hạn chế thay đổi cấu trúc nội dung có thể ảnh hưởng người đang học hoặc lịch sử đánh giá: chặn xóa quiz (`422`) đối với **cả `ADMIN` và `TRAINER`** khi quiz đã có lượt thi (`QuizAttempt`) hoặc phiên thi đang hoạt động (`QuizSession`); xóa câu hỏi dùng xóa mềm để bảo toàn snapshot các lượt thi lịch sử; các giới hạn nghiệp vụ khác tuân theo phân quyền trong API guide. | TRAINER, ADMIN | Cao |

### 3.3 Lộ trình, giao bài và ghi danh

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-020 | HR và ADMIN phải tạo, xem, cập nhật, lưu trữ lộ trình, gắn khóa học và sắp xếp thứ tự khóa học. | HR, ADMIN | Cao |
| FR-021 | Hệ thống phải kiểm định lộ trình và báo các vấn đề cấu trúc; lộ trình được giao phải đáp ứng điều kiện xuất bản và bài kiểm tra cuối theo validator hiện hành. | HR, ADMIN; TRAINER xem kiểm định | Cao |
| FR-022 | HR, TRAINER và ADMIN phải có thể giao khóa học cho một nhân viên hoặc nhóm được xác định theo người dùng, phòng ban hay cấp bậc, kèm hạn hoàn thành. | HR, TRAINER, ADMIN | Cao |
| FR-023 | HR và ADMIN phải có thể giao lộ trình theo nhân viên/nhóm phù hợp, kèm hạn hoàn thành. | HR, ADMIN | Cao |
| FR-024 | Hệ thống phải ghi nhận nguồn giao bài (thủ công, HRM hoặc onboarding tự động), trạng thái, người giao và hạn hoàn thành. | Hệ thống | Trung bình |
| FR-025 | Người dùng được phép phải xem danh sách ghi danh đang hoạt động trong phạm vi vai trò; người giao phù hợp được gia hạn đơn lẻ hoặc **gia hạn hàng loạt đa khóa học/lộ trình** (`POST /api/v1/enrollments/extend`) hỗ trợ 3 chế độ `COURSE`, `PATH`, `MIXED` với kiểm soát xung đột đồng thời bằng khóa lạc quan (`previousDeadline`), hoàn tác nguyên tử (atomic rollback) khi gặp lỗi, gửi thông báo gia hạn (`DEADLINE_REMINDER`) và ghi nhật ký `DEADLINE_CHANGE` (`TRAINER` bị chặn gia hạn theo `PATH`); HR/ADMIN được hủy ghi danh mà vẫn giữ lịch sử học/thi. Khi khóa học bị xóa mềm, hệ thống ẩn ghi danh khỏi danh sách học/nhắc hạn nhưng vẫn giữ lịch sử các lượt `COMPLETED` trong báo cáo và đối soát HRM (PR #97). | Tất cả theo phạm vi | Cao |
| FR-026 | Hệ thống phải tự áp dụng lộ trình onboarding mặc định cho người FRESHER chưa có lộ trình theo cấu hình hiện tại. | Hệ thống | Trung bình |

### 3.4 Học tập, tiến độ và mở khóa

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-030 | Học viên phải xem được các khóa học/lộ trình được giao, trạng thái, phần trăm tiến độ, nội dung tiếp theo và các hạn sắp đến. | EMPLOYEE | Cao |
| FR-031 | Học viên phải có thể đánh dấu bài học hoàn thành; hệ thống lưu thời điểm hoàn thành và cập nhật trạng thái học tập theo công thức tiến độ thống nhất `requiredLessons(lessons, hasPublishedQuiz)` (nếu học phần không có quiz đã xuất bản và toàn bộ bài học đều là tùy chọn thì toàn bộ bài học được tính vào tiến độ và điều kiện mở khóa). | EMPLOYEE | Cao |
| FR-032 | Hệ thống phải trả trạng thái khóa học/học phần/bài học phù hợp, gồm LOCKED, UNLOCKED hoặc COMPLETED, cùng lý do khóa khi có. | Hệ thống | Cao |
| FR-033 | Hệ thống phải thực thi quy tắc thứ tự học và chặn truy cập tài nguyên chưa mở khóa khi cấu hình áp dụng quy tắc này. | EMPLOYEE | Cao |

### 3.5 Quiz và đánh giá

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-040 | TRAINER (trong phạm vi khóa sở hữu) và ADMIN phải tạo/cấu hình quiz gắn với học phần, đặt điểm đạt, thời gian làm bài, số lượt tối đa, tùy chọn trộn thứ tự câu hỏi và trạng thái xuất bản. Chỉ cập nhật trường đã sửa và báo xung đột khi giá trị gốc của trường đó đã thay đổi. Thao tác với câu hỏi phải giữ nguyên cấu hình chưa lưu. | TRAINER, ADMIN | Cao |
| FR-041 | Người biên soạn phải quản lý câu hỏi trắc nghiệm 1 đáp án đúng (MCQ) gồm nội dung, 2–6 phương án (`A–F`), đáp án đúng và giải thích (nhãn kỹ năng đánh giá kế thừa từ `Course.skillName`); thứ tự câu hỏi được cố định theo khóa UUID v7 (PR #70 `ST-01`); xóa câu hỏi dùng xóa mềm để bảo toàn snapshot lượt thi lịch sử; hỗ trợ nhập câu hỏi từ Excel theo mẫu (`append`/`replace`). | TRAINER, ADMIN | Cao |
| FR-042 | Trước khi bắt đầu, học viên chỉ nhận thông tin đề, số câu đang hoạt động và lịch sử lượt thi. Nội dung câu hỏi và lựa chọn chỉ được trả về khi bắt đầu hoặc tiếp tục phiên làm bài, không kèm đáp án đúng hay lời giải. | EMPLOYEE | Cao |
| FR-043 | Hệ thống phải chấm điểm theo ngưỡng đạt động cấu hình trên từng đề (`quiz.passingScore`, PR #70 `CF-03`), xác định đạt/không đạt, ghi lại lượt thi và số lượt còn lại; không cho nộp vượt quá số lượt tối đa. | EMPLOYEE | Cao |
| FR-044 | Hệ thống phải khởi tạo/khôi phục phiên làm bài bền vững trên PostgreSQL (`quiz_sessions`, duy nhất theo `(quizId, userId)` thay thế Redis) qua `POST /quizzes/:id/start`, chụp ảnh đề thi (`quizSnapshot` lưu thứ tự câu hỏi của phiên, đã trộn nếu bật `shuffleQuestions`), tính mã phiên bản (`versionId` SHA-256 trên thứ tự biên soạn UUID v7 nên trộn câu không tạo phiên bản mới), lưu `totalQuestions`/`correctCount` vào `quiz_attempts`, hiển thị đồng hồ đếm ngược khi có `timeLimitMin`, giữ đáp án/timer/thứ tự câu khi tải lại trang (F5) và tự nộp khi hết giờ; đồng thời cung cấp tra cứu lịch sử phiên bản đề (`GET /quizzes/:id/versions` và `GET /quizzes/:id/versions/:versionId` theo thứ tự biên soạn UUID v7). | EMPLOYEE; TRAINER (chủ khóa), ADMIN xem phiên bản | Cao |
| FR-045 | Khi học viên không đạt (điểm dưới `quiz.passingScore`), hệ thống phải cung cấp gợi ý bài học liên quan để ôn tập; khi đạt, kết quả phải được dùng cập nhật tiến độ (mở khóa theo `unlock-engine`) và dữ liệu năng lực (`overallAvgScore` chuẩn hóa tại PR #70 `CF-02`). | EMPLOYEE, hệ thống | Cao |

### 3.6 Thông báo

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-050 | Hệ thống phải tạo và hiển thị thông báo liên quan đến chào mừng, giao bài, nhắc hạn (gồm cả thông báo gia hạn từ thao tác gia hạn hàng loạt `DEADLINE_REMINDER`), quá hạn và kết quả quiz theo các loại đã định nghĩa. | Tất cả | Trung bình |
| FR-051 | Người dùng phải xem danh sách thông báo, số lượng chưa đọc và đánh dấu từng thông báo hoặc toàn bộ là đã đọc. | Tất cả | Trung bình |
| FR-052 | Hệ thống phải quét hạn định kỳ theo cấu hình và hỗ trợ HR/ADMIN chạy quét thủ công; quy tắc hiện được tài liệu hóa gồm nhắc D-3, D-1, D-0 và đánh dấu quá hạn. | Hệ thống; HR, ADMIN | Trung bình |

### 3.7 Báo cáo và năng lực

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-060 | Dashboard phải hiển thị số liệu theo vai trò: giao diện vận hành (`/dashboard` — `Tổng quan đào tạo`) cho HR/ADMIN (toàn hệ thống) và TRAINER (phạm vi khóa học phụ trách) hỗ trợ bộ lọc Năm/Quý, biểu ngữ quá hạn có drill-down và 5 biểu đồ tương tác (gồm `roster` và `monthlyAttempts`); giao diện cá nhân cho EMPLOYEE hiển thị tiến độ và năng lực cá nhân. | Tất cả | Cao |
| FR-061 | Người có quyền phải xem báo cáo hoàn thành, tiến độ, quá hạn và điểm quiz; bộ lọc hỗ trợ phòng ban, cấp bậc, khóa học (kể cả khóa đã xóa mềm còn lịch sử qua `GET /reports/course-options`), lộ trình, năm và quý theo giờ Việt Nam (`year`, `quarter` — PR #97). | HR, ADMIN, TRAINER theo phạm vi | Cao |
| FR-062 | Hệ thống phải tổng hợp ma trận năng lực cố định theo **4 nhóm kỹ năng chuẩn (`COURSE_SKILLS`)**: `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`, chỉ tính cho tài khoản `EMPLOYEE` đang hoạt động (`isActive = true`), bỏ qua các lượt thi `EXPIRED`, lấy điểm cao nhất (`max score`) của từng quiz rồi tính trung bình theo nhóm kỹ năng, kèm trạng thái đạt/thiếu hụt so với chuẩn cấp bậc; phạm vi của `TRAINER` giới hạn trong khóa học sở hữu và học viên liên quan. | HR, ADMIN, TRAINER theo phạm vi | Cao |
| FR-063 | Học viên phải xem hồ sơ năng lực cá nhân; HR/ADMIN phải có thể yêu cầu tính lại ma trận từ kết quả quiz. | EMPLOYEE; HR, ADMIN | Trung bình |
| FR-064 | Hệ thống phải cho phép xuất ma trận năng lực thành tệp Excel cho người có quyền, khớp đủ 5 bộ lọc hiện hành (`department`, `position`, `learningPathId`, `status`, `search` — PR #91). | HR, ADMIN, TRAINER theo phạm vi | Trung bình |

### 3.8 HRM

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-070 | Hệ thống hiện tại phải cung cấp API dữ liệu nhân sự mô phỏng và chức năng đồng bộ hồ sơ nhân viên vào LMS (`POST /hrm/sync-users`); đồng bộ phải phân loại tạo mới, cập nhật, thay đổi cấp bậc, vô hiệu hóa, bỏ qua và lỗi; bảo toàn trạng thái tài khoản đang bị khóa (`isActive: false`) và không tự động gán lộ trình cho tài khoản bị khóa; kiểm tra hợp lệ tên phòng ban theo danh mục `departments` và từ chối tài khoản đã xóa mềm (`FAILED`). | Tích hợp HRM | Trung bình |
| FR-071 | HR/ADMIN phải xem nhật ký đồng bộ và trạng thái đào tạo tổng hợp của nhân viên. | HR, ADMIN | Trung bình |

### 3.9 Trợ lý học tập AI Tutor (RAG)

| ID | Yêu cầu | Vai trò | Ưu tiên |
|---|---|---|---|
| FR-080 | *(PR #64–#66, #82)* EMPLOYEE có thể kiểm tra trạng thái AI theo phạm vi (`GET /ai/status?courseId=&lessonId=` trả `state` & `ready`) và hỏi đáp trợ lý AI Tutor (`POST /ai/chat`, RAG + `pgvector` + Gemini mặc định `gemini-3.5-flash-lite`) trong phạm vi học liệu đã được giao và mở khóa, kèm xác minh trích dẫn `[Nguồn X]`, cô lập phạm vi phiên và giới hạn tần suất sliding-window trên Redis (15 câu/60 giây/`userId`). | EMPLOYEE | Trung bình |
| FR-081 | *(PR #64–#66)* EMPLOYEE có thể xem danh sách, chi tiết lịch sử tin nhắn và xóa mềm các phiên hội thoại AI của chính mình (`GET/DELETE /ai/sessions`). | EMPLOYEE | Thấp |
| FR-082 | *(PR #64–#66)* TRAINER (chủ khóa) và ADMIN có thể lập chỉ mục vector lại cho một bài học (`POST /ai/index/lesson/:lessonId`); ADMIN có thể tái lập chỉ mục toàn hệ thống (`POST /ai/index/rebuild`). | TRAINER, ADMIN | Thấp |

## 4. Quy tắc nghiệp vụ

| ID | Quy tắc |
|---|---|
| BR-01 | Điểm đạt quiz mặc định là 70%, cấu hình trên từng đề trong khoảng 70–100% và áp dụng trong chấm điểm, `unlock-engine` và gợi ý ôn tập (PR #70 `CF-03`). Học viên được thi lại để cải thiện `bestScore` khi còn lượt (`DEC-QUIZ-02`). Màn hình biên soạn và lịch sử phiên bản giữ thứ tự câu hỏi theo UUID v7 (PR #70 `ST-01`). Mặc định bật trộn câu hỏi cho từng đề. Khi tắt, học viên làm bài theo thứ tự biên soạn. Thay đổi chỉ áp dụng cho lượt mới. Thứ tự câu hỏi trong phiên đang làm và thứ tự các phương án luôn được giữ nguyên. Việc trộn câu hỏi không tạo phiên bản đề mới. |
| BR-02 | Hệ thống có cơ chế mở khóa tuần tự và trả lỗi `BR02_LOCK_CONSTRAINT` khi học viên truy cập nội dung, quiz hoặc hỏi AI Tutor về bài bị khóa. Giá trị `STRICT_LESSON_ORDER` hiện có thể cấu hình; cần xác nhận cách bật trong từng môi trường. |
| BR-03 | Khi học viên không đạt (điểm thấp hơn `quiz.passingScore`), tầng API trả gợi ý bài học theo `relatedLessonId` của câu sai (fallback bài đầu module), còn tầng UI lớp học hiển thị danh sách bài giảng của học phần vừa trượt để ôn tập nhanh (`DEC-QUIZ-04`, PR #70 & #77). |
| BR-04 | Số lượt thi bị giới hạn bởi `maxAttempts`; giá trị mặc định trong schema là 3 (cấu hình 1–20). |
| BR-05 | Ngưỡng năng lực theo vị trí được tài liệu hóa: INTERN 60%, FRESHER 70%, JUNIOR 75%, SENIOR 85%, LEAD 90%. Ma trận năng lực đã chuẩn hóa cố định trên 4 nhóm kỹ năng `COURSE_SKILLS` (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), chỉ tính `EMPLOYEE` đang hoạt động, bỏ qua lượt `EXPIRED`, lấy điểm cao nhất mỗi quiz rồi lấy trung bình theo kỹ năng; còn Báo cáo điểm Quiz tính theo lượt thi (`Attempt-based`). |
| BR-06 | Trạng thái ghi danh gồm IN_PROGRESS, COMPLETED và OVERDUE. |
| BR-07 | Mỗi học phần có tối đa một quiz (`1-1`). Trong MVP v1.0, hệ thống đối xử đồng nhất mọi quiz theo cấp học phần (học phần cuối lộ trình bắt buộc có quiz published; tách riêng `FINAL` & `FINAL_FAILED_ALERT` dời sang Phase 2 theo `DEC-QUIZ-03`). |
| BR-08 | Nội dung học liệu hỗ trợ VIDEO, PDF và MARKDOWN; upload PDF giới hạn 20 MB và kiểm tra magic bytes `%PDF-` (chặn đường dẫn video khi nhập URL PDF); upload `.md` giới hạn 1 MB, mã hóa UTF-8 hợp lệ không chứa byte null (PR #93). |
| BR-09 | API dùng JWT và RBAC; backend áp dụng giới hạn tốc độ toàn cục cấu hình qua `THROTTLE_GLOBAL_LIMIT` (mặc định 200 yêu cầu mỗi 60 giây theo IP) và nhận diện IP thật phía sau reverse proxy qua `TRUST_PROXY_HOPS` (`0` chạy trực tiếp, `1` qua Nginx, `2` trên Azure qua Caddy và Nginx — PR #129). |
| BR-10 | Cấp bậc, vai trò và nguồn ghi danh được giới hạn bởi các enum tương ứng trong dữ liệu. |
| BR-11 | *(AI Tutor RAG — PR #64–#66, #82)* Chỉ `EMPLOYEE` được phép gọi `/ai/chat`, `/ai/status`, `/ai/sessions`; bắt buộc kiểm tra `NOT_ENROLLED` (`403`) và `BR02_LOCK_CONSTRAINT` (`422`) trước khi truy vấn `pgvector`; xác minh lại quyền truy cập mọi `lessonId` trong lịch sử `citations` (`403 AUTH_FORBIDDEN` nếu không còn quyền) và xác minh trích dẫn `[Nguồn X]` trước khi trả lời; giới hạn 15 câu hỏi / 60 giây / `userId` qua Redis Lua script (`429 AI_RATE_LIMIT_EXCEEDED`, hoặc `503 AI_SERVICE_UNAVAILABLE` khi Redis gián đoạn). |
| BR-12 | *(Phòng ban & Đồng bộ HRM — PR #101–#106)* Phòng ban được chuẩn hóa tại bảng `departments` (`btrim(name) <> ''`, duy nhất không phân biệt hoa/thường); đổi tên phòng ban đồng bộ sang `users.department` (`ON UPDATE CASCADE`), cấm xóa khi còn nhân sự (`ON DELETE RESTRICT`), điều chuyển nhân sự chạy trong giao dịch `Serializable` kèm `expectedCount`. Đồng bộ HRM (`POST /hrm/sync-users`) phải kiểm tra phòng ban tồn tại trong danh mục, bảo toàn trạng thái `isActive: false`, không gán lộ trình tự động cho tài khoản đang khóa và trả `FAILED` với tài khoản đã xóa mềm. |
| BR-13 | *(Phiên thi bền vững & Bảo toàn phiên bản đề — PR #101–#106, #124)* Mỗi học viên chỉ có tối đa một phiên thi đang mở (`quiz_sessions`) cho mỗi quiz; khi bắt đầu làm bài, `QuizSession.snapshot` đóng băng đề theo thứ tự câu hỏi của phiên (đã trộn một lần bằng Fisher–Yates nếu `shuffleQuestions = true`, giữ nguyên phương án), còn khi nộp bài `versionId` được băm SHA-256 trên thứ tự biên soạn gốc UUID v7 (`versionSnapshot`) nên việc trộn câu không tạo phiên bản đề mới. Chặn xóa quiz (`422`) với cả `ADMIN` và `TRAINER` nếu quiz đã có lượt thi hoặc phiên thi đang mở; xóa câu hỏi dùng xóa mềm để lịch sử chấm điểm và phiên bản đề không bị sai lệch. |
| BR-14 | *(Tiến độ thống nhất & Gia hạn hàng loạt — PR #101–#106)* Tính tiến độ và điều kiện mở khóa áp dụng chung hàm `requiredLessons(lessons, hasPublishedQuiz)` (khi học phần không có quiz xuất bản và mọi bài học đều tùy chọn, toàn bộ bài học được tính vào tiến độ/mở khóa). Gia hạn hàng loạt (`POST /enrollments/extend`) bắt buộc đối chiếu `previousDeadline` (khóa lạc quan) và hoàn tác nguyên tử toàn bộ lô khi phát sinh xung đột hoặc lỗi; `TRAINER` không được gia hạn theo lộ trình (`PATH`). |

## 5. Yêu cầu giao diện và giao tiếp

### 5.1 Giao diện người dùng

Các khu vực chức năng hiện diện trong frontend (20 trang App Router) gồm đăng nhập/đổi mật khẩu, dashboard, học tập của tôi, khóa học & AI Tutor Drawer, builder khóa học, quiz, lộ trình, ghi danh, tiến độ, thông báo, hồ sơ, báo cáo, ma trận năng lực, HRM, quản trị người dùng/phòng ban và nhật ký quản trị (`/audit-logs`).

Giao diện cần:

- Ẩn/hiện điều hướng theo vai trò: Employee dùng Top Header trên desktop và Bottom Navigation Bar cố định dưới đáy trên mobile kèm biến `--learner-nav` cho Toast/Sticky Bar và nút tròn nổi kéo-thả đổi góc `AiTutorButton` (PR #74, #77, #82); Staff dùng Sidebar thu gọn / Mobile Drawer tổ chức thành **3 nhóm** với nhãn chuẩn hóa (PR #106):
  - **Đào tạo:** `Tổng quan đào tạo` (`/dashboard`), `Quản lý khóa học` (`/courses`), `Quản lý lộ trình` (`/learning-paths`), `Quản lý ghi danh` (`/enrollments`).
  - **Theo dõi và báo cáo:** `Ma trận năng lực` (`/competency`), `Báo cáo đào tạo` (`/reports`).
  - **Quản trị hệ thống:** `Đồng bộ nhân sự` (`/hrm`), `Quản lý người dùng` (`/users`), `Nhật ký quản trị` (`/audit-logs`).
- Chuyển người dùng chưa xác thực đến trang đăng nhập (`/login`).
- Dashboard học viên hiển thị Hero Card có vòng tiến độ SVG, thẻ Hạn sắp tới / Hạn cần xử lý và danh sách Khóa học của tôi kèm ảnh bìa tối ưu (PR #74, #81); phòng học Classroom có breadcrumbs, trình xem học liệu và thông tin quiz + gợi ý ôn tập tối ưu mobile (PR #77, #81).
- Hiển thị trạng thái tải (`Skeleton`), lỗi (kèm banner mất kết nối Backend giữ nguyên phiên khi `502`/offline — PR #71), dữ liệu rỗng (`EmptyState`) và thông báo kết quả thao tác (`Toast`).
- Không hiển thị đáp án đúng/lời giải quiz cho học viên trước khi nộp.
- Phản ánh trạng thái khóa/mở khóa, hoàn thành, quá hạn và số lượt thi.

### 5.2 Giao diện phần mềm

- REST/JSON API dưới `/api/v1`.
- Xác thực API bằng `Authorization: Bearer <JWT>`, trừ endpoint được đánh dấu public.
- PostgreSQL lưu dữ liệu nghiệp vụ; Redis cung cấp cache.
- Tệp PDF được truyền dưới dạng multipart khi tải lên và binary khi đọc.
- Báo cáo ma trận năng lực hỗ trợ xuất Excel `.xlsx`.
- Health endpoint cung cấp trạng thái backend, PostgreSQL và Redis.

### 5.3 Quy ước phản hồi API

- Danh sách phân trang theo cấu trúc `{ data, total, page, limit, totalPages }`, trừ các ngoại lệ được mô tả trong API guide.
- Lỗi API có `statusCode`, `message`, `errorCode`, `timestamp`, `path`, `method` và `requestId`; `details` có thể xuất hiện.
- Mã lỗi quan trọng gồm `AUTH_UNAUTHORIZED`, `AUTH_MUST_CHANGE_PASSWORD`, `AUTH_FORBIDDEN`, `NOT_ENROLLED`, `BR02_LOCK_CONSTRAINT`, `QUIZ_MAX_ATTEMPTS_REACHED`, `PATH_IN_USE`, `PATH_STRUCTURE_INVALID`, `AI_RATE_LIMIT_EXCEEDED` và `AI_SERVICE_UNAVAILABLE`.

## 6. Yêu cầu phi chức năng

| ID | Yêu cầu |
|---|---|
| NFR-001 — Bảo mật | Mật khẩu phải được băm; API cần xác thực JWT và phân quyền theo vai trò. Mật khẩu mới theo yêu cầu hiện tại phải dài tối thiểu 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt. |
| NFR-002 — Bảo mật | Token phải có thời hạn; đổi mật khẩu/đăng xuất phải vô hiệu hóa token theo cơ chế token version hiện có. |
| NFR-003 — Bảo mật | Không trả đáp án đúng và lời giải quiz cho học viên trước khi nộp; kiểm tra quyền đọc file và nội dung học tập ở backend. |
| NFR-004 (Bảo mật cấu hình) | Môi trường production phải cung cấp `JWT_SECRET` (>= 32 ký tự) và thông tin kết nối riêng; tắt Swagger mặc định khi `NODE_ENV=production` qua biến `ENABLE_SWAGGER` (PR #129); cấu hình `TRUST_PROXY_HOPS` đúng số lớp proxy để tránh giả mạo IP; Pino log tự che `authorization`, `cookie`, `set-cookie`, `x-api-key` và các trường mật khẩu. |
| NFR-005 (Tính toàn vẹn) | CSDL duy trì ràng buộc quan hệ (gồm `departments` với `ON UPDATE CASCADE`/`ON DELETE RESTRICT` trên `users.department`, `quiz_sessions` với `ON DELETE RESTRICT` trên `quizzes`) và bảo toàn lịch sử ghi danh, lượt thi, snapshot và phiên bản đề; xóa người dùng, nội dung và câu hỏi dùng xóa mềm theo thiết kế. |
| NFR-006 (Khả năng quan sát) | Backend ghi structured JSON log kèm `x-request-id`; healthcheck `/api/v1/health` báo trạng thái backend, PostgreSQL và Redis; Nginx có `/nginx-health`. |
| NFR-007 (Tương thích API) | API trả lỗi theo cấu trúc thống nhất (16 mã `ErrorCode` trong `error-codes.ts`) và hỗ trợ phân trang, lọc cho các danh sách lớn theo hợp đồng hiện hành. |
| NFR-008 (Giới hạn tải tệp) | JSON body tối đa 1 MB; tệp `.md` tối đa 1 MB (UTF-8 hợp lệ, không chứa byte null); tệp Excel import tối đa 5 MB / 500 câu; tệp PDF tối đa 20 MB và xác minh magic bytes `%PDF-` ở backend. |
| NFR-009 (Kiểm thử tự động) | CI Gate chạy bắt buộc trên `main` và `develop`: Frontend ESLint nghiêm ngặt và `next build`, Backend `oxlint`, build, migration/seed, **279/279 Jest unit tests** (17 suites, tăng +10 test ở PR #129 cho cấu hình HTTP), kiểm tra cấu hình Docker Staging, **27/27 Playwright API E2E** (đóng `GAP-07` và `GAP-08`) và **26 Playwright UI Smoke E2E** (ngoài ra có 4 ca NestJS Supertest tại `backend/test/app.e2e-spec.ts` chạy riêng cục bộ). |
| NFR-010 (Triển khai) | Chạy bằng Docker Compose (4 container local, 5 container Staging qua Nginx reverse proxy); luồng CD tự động triển khai Azure VM đứng sau Caddy v2 (HTTPS) với `STAGING_HTTP_PORT=127.0.0.1:8080`, `TRUST_PROXY_HOPS=2`, `THROTTLE_GLOBAL_LIMIT=200`, `ENABLE_SWAGGER=true` (Staging) và tự kiểm tra sau deploy. |
| NFR-011 (Hiệu năng và độ sẵn sàng) | Đã có bằng chứng định lượng trên Azure Staging (`Standard_B2ls_v2`, 2 vCPU / 4 GiB RAM — PR #131): kịch bản `k6` 150 người dùng đồng thời trong 2 phút 30 giây đạt **16,113 yêu cầu** (`97.36 req/s`), **0.00% lỗi**, `100%` checks đạt, **`p95 = 809.76 ms`** (`< 1,500 ms`), **`p99 = 1.32s`** (`< 3,000 ms`), còn dư `1,832 MiB` RAM; diễn tập sao lưu/khôi phục (`pg_dump` + `staging_uploads`) đạt **Data Restore RTO `2.00s`**, khớp 100% 11/11 bảng (675 đoạn `pgvector`) và 20/20 tệp PDF (`6.4 MB`). Các cam kết SLA uptime, RPO, backup tự động off-site và failover dài hạn vẫn cần phê duyệt trước khi vận hành Production. |
| NFR-012 (Khả năng sử dụng) | Giao diện tách biệt rõ khu vực học viên (xanh lục, Top Tabs/Bottom Nav) và quản trị (xanh dương, Sidebar 3 nhóm), phản hồi thao tác bằng `Skeleton`, `EmptyState`, `Toast`, `ConfirmDialog` và điều hướng đúng theo vai trò. |

### 6.1 Bảng tổng hợp kiểm chứng NFR theo bằng chứng thực tế

| Mã NFR | Trạng thái kiểm chứng | Bằng chứng trực tiếp trong repository |
| :--- | :--- | :--- |
| `NFR-001` | Đã kiểm chứng | `auth.service.ts` (bcrypt 10 vòng, rule mật khẩu 5 tiêu chí), `jwt-auth.guard.ts`, `roles.guard.ts`, `week10-rbac-matrix.spec.ts` |
| `NFR-002` | Đã kiểm chứng | `auth_sessions` hạn cố định 8 giờ, JWT `45m`, xoay vòng refresh token, `auth-session.spec.ts` và `session.spec.ts` |
| `NFR-003` | Đã kiểm chứng | Ẩn câu hỏi trước `/start`, ẩn `correctAnswer`/`explanation` với `EMPLOYEE`/`HR`, kiểm tra `NOT_ENROLLED`/`BR-02` ở `files.service.ts` và `rag-retrieval.service.ts` |
| `NFR-004` | Đã kiểm chứng (MVP) | `env.validation.ts` (`JWT_SECRET`, `ENABLE_SWAGGER`, `TRUST_PROXY_HOPS`), `common.spec.ts` (17 test), `app.module.ts` Pino redact |
| `NFR-005` | Đã kiểm chứng | `schema.prisma` (24 bảng, 11 migrations), `ON UPDATE CASCADE`/`ON DELETE RESTRICT`, `quiz_sessions`, `user_audit_logs` (35 hành động) |
| `NFR-006` | Đã kiểm chứng | `nestjs-pino` gắn `x-request-id`, `all-exceptions.filter.ts`, `GET /api/v1/health`, `/nginx-health` |
| `NFR-007` | Đã kiểm chứng | 16 mã trong `error-codes.ts`, `AllExceptionsFilter`, phân trang chuẩn và `API-REFERENCE.md` (91 endpoints) |
| `NFR-008` | Đã kiểm chứng | `main.ts` (`1mb`), `files.service.ts` (`%PDF-`, 20 MB), `lessons.service.ts` (`.md` UTF-8 <= 1 MB), `quiz.service.ts` (Excel <= 5 MB / 500 câu) |
| `NFR-009` | Đã kiểm chứng trên CI | `.github/workflows/ci.yml`: ESLint/oxlint, `279/279` Jest (17 suites), `27/27` API E2E, `26/26` UI Smoke |
| `NFR-010` | Đã kiểm chứng trên Staging | `docker-compose.staging.yml`, `nginx/nginx.conf`, `.github/workflows/cd.yml`, `staging-demo-runbook.md` |
| `NFR-011` | Đạt Staging; mở cho Production | `LOAD-TEST-150VU-REPORT.md` (`150 VU`, `0%` lỗi, `p95 = 809.76 ms`), `staging-demo-runbook.md` Mục 5.4 (RTO `2.00s`); SLA/RPO Production chờ chốt |
| `NFR-012` | Đã kiểm chứng (121/122 UI/UX) | `UI-UX-TEST-PLAN.md` (`121/122` PASS, còn 1 mục chờ dữ liệu >15 thông báo `BUG-UI-04`), `e2e/ui-tests/` (26 kịch bản) |

## 7. Ma trận quyền ở mức nghiệp vụ

| Chức năng | EMPLOYEE | TRAINER | HR | ADMIN |
|---|---:|---:|---:|---:|
| Học nội dung được giao / nộp quiz | Có | Không (xem trước) | Không (xem trước) | Không (xem trước) |
| Biên soạn khóa học, học liệu, quiz | Không | Khóa do mình sở hữu | Không (xem kho) | Toàn quyền |
| Quản lý lộ trình | Xem lộ trình của mình | Kiểm định cấu trúc | Quản lý | Toàn quyền |
| Giao khóa học | Không | Có | Có | Có |
| Giao lộ trình | Không | Không | Có | Có |
| Gia hạn ghi danh hàng loạt (`/enrollments/extend`) | Không | Khóa sở hữu (không gồm `PATH`) | `COURSE`, `PATH`, `MIXED` | `COURSE`, `PATH`, `MIXED` |
| Dashboard/báo cáo | Cá nhân | Phạm vi đào tạo | Toàn hệ thống | Toàn hệ thống |
| Ma trận năng lực | Cá nhân | Báo cáo theo quyền | Quản lý/tính lại | Quản lý/tính lại |
| Đồng bộ HRM | Không | Không | Có | Có |
| Quản trị người dùng, vai trò và danh mục phòng ban | Không | Không | Không | Có |
| Xem nhật ký quản trị hệ thống (35 loại thao tác) | Không | Không | Không | Có |
| Thông báo/hồ sơ | Cá nhân | Cá nhân | Cá nhân | Cá nhân |
| Hỏi đáp AI Tutor (RAG) | Có (bài đã mở khóa) | Không (`403`) | Không (`403`) | Không (`403`) |
| Lập chỉ mục vector AI Tutor | Không | Khóa sở hữu | Không | Toàn hệ thống |

Quyền cụ thể phải được quyết định bởi backend; bảng này là tóm tắt nghiệp vụ từ API guide và cấu hình RBAC hiện tại.

## 8. Tiêu chí nghiệm thu tổng quát

1. Tài khoản ở từng vai trò chỉ thực hiện được các thao tác được cấp quyền; các thao tác không được phép bị backend từ chối.
2. Người học xem được tiến độ/giao bài; truy cập nội dung chưa được giao hoặc chưa mở khóa bị chặn đúng mã lỗi.
3. Hoàn thành bài học làm cập nhật tiến độ; quiz ghi nhận điểm, trạng thái đạt/không đạt và số lượt còn lại.
4. Học viên không thể xem đáp án trước khi nộp; không thể làm vượt số lượt tối đa.
5. Giao bài có hạn hoàn thành; danh sách ghi danh và báo cáo phản ánh trạng thái, quá hạn và tiến độ.
6. Đồng bộ HRM ghi nhận kết quả từng nhân viên và có thể tra cứu qua nhật ký.
7. Các chức năng cốt lõi có thể kiểm thử qua API và các luồng hồi quy frontend/backend hiện có.

## 9. Điểm cần xác nhận với chủ sở hữu nghiệp vụ

1. **Cấu trúc và phân loại lộ trình (đã chốt baseline MVP v1.0 tại `TBC-03`, giữ mở cho Production):** Baseline MVP áp dụng 13 lộ trình đào tạo theo 5 cấp bậc (`INTERN` đến `LEAD`) kết hợp chuyên môn (5 lộ trình `isMandatory=true` cho tự động gán HRM), số chặng linh hoạt có Quiz bắt buộc ở học phần cuối (`validatePathStructure`). Nếu lên Production cần áp cấu trúc cứng (ví dụ 4 MODULE + 1 FINAL), PO cần phê duyệt riêng.
2. **Quy tắc thứ tự học:** cấu hình `STRICT_LESSON_ORDER` mặc định là `false`, trong khi mô tả sản phẩm và E2E có nhắc đến khóa tuần tự theo lộ trình. Cần chốt quy tắc mặc định và phạm vi tuần tự (bài học, học phần hay khóa học).
3. **Phân quyền HRM:** API guide trước đây ghi hai route mock là public; controller hiện dùng `@AllowApiKey()` + `ApiKeyGuard`, chấp nhận API key hoặc JWT HR/ADMIN. Cần xác nhận chính sách này có phù hợp khi tích hợp HRM thật.
4. **Tích hợp HRM:** hiện là mock; cần chốt giao thức, xác thực, lịch đồng bộ, ánh xạ dữ liệu, xử lý nhân viên nghỉ việc và chính sách retry khi kết nối HRM thật. Tài liệu kỹ thuật có đề xuất dùng Redis cache khi HRM lỗi, nhưng chưa thấy luồng gọi HRM ngoài hoặc fallback này trong service hiện hành.
5. **Định nghĩa điểm năng lực:** hiện mã nguồn đã chuẩn hóa cố định theo 4 nhóm kỹ năng `COURSE_SKILLS` (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), chỉ tính `EMPLOYEE` đang hoạt động, bỏ qua lượt `EXPIRED`, lấy điểm cao nhất của mỗi quiz rồi tính trung bình theo nhóm kỹ năng, với các trạng thái `PASSED`/`GAP`/`NOT_ASSESSED` và mức `UNRATED` khi chưa đánh giá. Cần PO xác nhận chính thức nếu có điều chỉnh công thức hoặc mở rộng danh mục kỹ năng.
6. **Nhắc hạn:** cần xác nhận múi giờ, thời điểm gửi, kênh gửi (trong ứng dụng/email), chống gửi trùng và cách xử lý ngày nghỉ. Cấu hình hiện có cron mặc định 08:00 `Asia/Ho_Chi_Minh`; API guide mô tả mốc D-3/D-1/D-0.
7. **Tiêu chí vận hành production:** cần đặt mục tiêu hiệu năng, tải đồng thời, uptime, sao lưu/khôi phục, lưu trữ dữ liệu và trình duyệt được hỗ trợ.
8. **Các vai trò xem trước:** cần chốt liệu HR/ADMIN/TRAINER có chỉ được xem nội dung/quiz hay có quyền truy cập toàn bộ file và đáp án cho mọi khóa.
9. **Dạng câu hỏi MVP (`Đã chốt — DEC-QUIZ-01`):** Chốt MVP v1.0 chỉ hỗ trợ trắc nghiệm 1 đáp án đúng (MCQ từ `2–6` lựa chọn `A–F`); dạng nhiều đáp án đúng và tự luận ngắn chuyển sang ngoài phạm vi MVP (Phase 2). Chi tiết xem [QUIZ-STATUS-AND-DECISIONS.md](../archive/QUIZ-STATUS-AND-DECISIONS.md).
10. **Bảo vệ tài liệu đào tạo:** tài liệu kỹ thuật yêu cầu mã hóa dữ liệu nhạy cảm, gồm tài liệu nội bộ; cần xác định mã hóa ở tầng lưu trữ hay ứng dụng và yêu cầu quản lý khóa. Hiện file service ghi PDF trực tiếp vào thư mục upload; cần xác nhận thêm cấu hình mã hóa ở hạ tầng lưu trữ.
11. **Chuẩn API (đã đồng bộ hợp đồng triển khai tại `GAP-03`):** `API-REFERENCE.md`, `API-CONTRACT-EXAMPLES.md` và Swagger OpenAPI 3.0 sinh từ backend tại `/api/docs` là nguồn hợp đồng duy nhất cho 91 endpoints. Các tệp Word nguồn cũ trong `doc/tai-lieu-he-thong/` (`api-contract.docx`, `CongNgheSuDung.docx`) chỉ giữ ở trạng thái lưu trữ lịch sử, không dùng làm hợp đồng tích hợp.

## 10. Tài liệu và dấu vết tham chiếu

- [Sơ đồ Thực thể – Liên kết (`ERD.md`)](./ERD.md): mô hình dữ liệu 24 bảng, 10 Enum, khóa ngoại và ràng buộc theo `schema.prisma`.
- [Trạng thái & Quyết định phân hệ Quiz (`QUIZ-STATUS-AND-DECISIONS.md`)](../archive/QUIZ-STATUS-AND-DECISIONS.md): 5 quyết định đã chốt cho MVP v1.0 (`DEC-QUIZ-01..05`).
- [Stakeholder & Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md): stakeholder, trách nhiệm và quyền theo vai trò.
- [Project Vision / Scope](./PROJECT-VISION-SCOPE.md): bối cảnh, tầm nhìn, ranh giới phạm vi và tiêu chí thành công đề xuất.
- [Business Process / BPMN](./BUSINESS-PROCESS.md): quy trình AS-IS mức giả thuyết, TO-BE và các luồng ngoại lệ cần xác nhận.
- [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md): quy tắc chi tiết về quiz, mở khóa, deadline và chuẩn năng lực, có phân biệt hiện trạng/cấu hình/điểm cần chốt.
- [User Stories & Acceptance Criteria](./ACCEPTANCE-CRITERIA.md): tiêu chí nghiệm thu Given/When/Then cho từng Use Case.
- [Glossary](./GLOSSARY.md): thuật ngữ chuẩn và cách phân biệt tên nghiệp vụ với tên code/API.
- [Traceability Matrix](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md): truy vết FR/NFR đến Use Case, API, Acceptance Criteria và test/evidence.
- [Project Gap Analysis](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/PROJECT-GAPS.md): vấn đề còn thiếu, mức ưu tiên, bằng chứng và điều kiện đóng.
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md): endpoint, quyền hiện hành và mô hình dữ liệu API.
- [Use Case](./USE-CASES.md): tác nhân, Use Case, luồng chính/ngoại lệ, đối tượng nghiệp vụ và truy vết API.
- [Sơ đồ tổng quan và luồng nghiệp vụ](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/SYSTEM-FLOWS.md): kiến trúc, luồng chức năng và mô hình đối tượng.
- [README.md](../../README.md): mục tiêu sản phẩm, kiến trúc, triển khai và CI.
- [backend/guideAPI.md](../../backend/guideAPI.md): hợp đồng REST API, phân quyền và quy tắc nghiệp vụ.
- [backend/prisma/schema.prisma](../../backend/prisma/schema.prisma): mô hình dữ liệu, trạng thái và enum.
- [frontend/frontend_devplan.md](../../frontend/frontend_devplan.md): cấu trúc giao diện, vai trò và luồng người dùng.
- [frontend/src/lib/rbac.ts](../../frontend/src/lib/rbac.ts) và [frontend/src/components/layout/app-shell.tsx](../../frontend/src/components/layout/app-shell.tsx): điều hướng, nhãn tab học viên và ma trận quyền frontend.
- [e2e/tests/week5-regression.spec.ts](../../e2e/tests/week5-regression.spec.ts): kiểm thử hồi quy về seed data, khóa tuần tự, ma trận năng lực và RBAC.
