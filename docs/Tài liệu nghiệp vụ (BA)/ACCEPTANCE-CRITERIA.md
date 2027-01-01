# User Stories & Acceptance Criteria — Corporate LMS

## 1. Mục đích và quy ước

Tài liệu này bổ sung tiêu chí nghiệm thu có thể kiểm thử cho 15 Use Case trong [Use Cases](./USE-CASES.md) (đồng bộ `develop`, ngày `01/01/2027`, sau PR #101–#124). Mỗi AC dùng dạng **Given / When / Then** và bám theo hành vi hiện có trong repository; các chính sách chưa thống nhất được ghi **Cần xác nhận** thay vì coi là tiêu chí đã phê duyệt.

- **Đang triển khai:** tiêu chí phản ánh hành vi backend/frontend hiện có.
- **Cần xác nhận:** cần Product Owner/HR quyết định trước khi dùng làm tiêu chí nghiệm thu chính thức.
- Mã `AC-UCxx-nn` truy vết tới Use Case tương ứng.
- Quyền backend là nguồn chuẩn; việc ẩn nút trên frontend không thay thế kiểm tra quyền API.

## 2. Tiêu chí nghiệm thu

### UC-01 — Đăng nhập, đổi mật khẩu bắt buộc và đăng xuất

**User Story:** Là người dùng LMS, tôi muốn đăng nhập an toàn và hoàn tất đổi mật khẩu bắt buộc để truy cập đúng chức năng theo vai trò.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC01-01 | **Given** tài khoản đang hoạt động và thông tin đăng nhập hợp lệ, **When** gửi yêu cầu đăng nhập, **Then** hệ thống trả JWT cùng vai trò và trạng thái `mustChangePassword`. | Đang triển khai |
| AC-UC01-02 | **Given** email/mật khẩu sai hoặc tài khoản không hoạt động, **When** đăng nhập, **Then** API từ chối và không trả JWT truy cập hợp lệ. | Đang triển khai |
| AC-UC01-03 | **Given** tài khoản có `mustChangePassword=true`, **When** gọi chức năng được bảo vệ trước khi đổi mật khẩu, **Then** hệ thống từ chối; sau khi đổi mật khẩu đúng chính sách, người dùng đăng nhập lại bằng thông tin mới. | Đang triển khai |
| AC-UC01-04 | **Given** người dùng đã đăng xuất hoặc đổi mật khẩu, **When** tiếp tục dùng token cũ, **Then** API từ chối token đã bị vô hiệu hóa. | Đang triển khai |
| AC-UC01-05 | **Given** môi trường cấu hình `JWT_EXPIRES_IN=45m` cùng cơ chế phiên 8 giờ `auth_sessions` & HttpOnly cookie `lms_refresh` (PR #68 & PR #84), **When** người dùng đăng nhập thành công và tiếp tục sử dụng quá 45 phút, **Then** access token có thời hạn `45 phút` và được tự động làm mới qua `POST /api/v1/auth/refresh` (xoay vòng token) trong tối đa **8 giờ** kể từ lúc đăng nhập; đăng xuất hủy riêng phiên hiện tại, còn đổi mật khẩu vô hiệu hóa toàn bộ phiên trên mọi trình duyệt. | Đã chốt & kiểm chứng (`MT-001`, `auth-session.spec.ts`, `session.spec.ts`) |

### UC-02 — Xem và cập nhật hồ sơ cá nhân

**User Story:** Là người dùng, tôi muốn xem và cập nhật hồ sơ của mình mà không thể tự thay đổi quyền hệ thống.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC02-01 | **Given** JWT hợp lệ, **When** gọi xem hồ sơ, **Then** response chỉ chứa hồ sơ của tài khoản đang đăng nhập. | Đang triển khai |
| AC-UC02-02 | **Given** người dùng gửi các trường hồ sơ được phép cập nhật với dữ liệu hợp lệ, **When** lưu thay đổi, **Then** API trả hồ sơ mới và dữ liệu được lưu. | Đang triển khai |
| AC-UC02-03 | **Given** request chứa trường ngoài phạm vi hồ sơ cá nhân hoặc thiếu xác thực, **When** gọi API cập nhật, **Then** hệ thống không cho phép đổi vai trò/tài khoản khác và trả lỗi phù hợp. | Đang triển khai |

### UC-03 — Quản trị người dùng và vai trò

**User Story:** Là ADMIN, tôi muốn tạo và quản lý tài khoản để duy trì danh sách người dùng và quyền truy cập LMS.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC03-01 | **Given** ADMIN có dữ liệu người dùng hợp lệ, **When** tạo hoặc cập nhật tài khoản, **Then** hệ thống lưu các thuộc tính được phép và trả bản ghi cập nhật. | Đang triển khai |
| AC-UC03-02 | **Given** tài khoản đã có cùng email hoặc mã nhân viên, **When** tạo bản ghi trùng, **Then** API từ chối do xung đột và không tạo tài khoản thứ hai. | Đang triển khai |
| AC-UC03-03 | **Given** người gọi không phải ADMIN, **When** gọi thao tác quản trị người dùng, **Then** backend từ chối với lỗi phân quyền. | Đang triển khai |
| AC-UC03-04 | **Given** thao tác sẽ khóa/hạ quyền/quản lý khiến hệ thống không còn ADMIN hoạt động, **When** ADMIN gửi yêu cầu, **Then** backend từ chối để bảo vệ tài khoản ADMIN cuối cùng. | Đang triển khai |
| AC-UC03-05 | **Given** ADMIN thực hiện các thao tác quản trị hệ thống (35 hành động thuộc 6 nhóm trong `UserAuditAction`, gồm cả đối tượng tài khoản lẫn đối tượng phi tài khoản có `targetEmail = null`), **When** ADMIN tra cứu `/audit-logs` (`GET /api/v1/users/audit-logs`), **Then** nhật ký bất biến `user_audit_logs` hiển thị đầy đủ hành động, người thực hiện, đối tượng, giá trị trước/sau (không lưu mật khẩu/mã băm) và hỗ trợ lọc theo 6 nhóm / 35 hành động, khoảng ngày giờ Việt Nam, từ khóa (người thực hiện, đối tượng, mã/tên ghi danh); các vai trò ngoài ADMIN bị chặn `403`. | Đã triển khai (`PR #87`, `PR #101–#106`, `audit-logs.spec.ts`) |
| AC-UC03-06 | **Given** ADMIN thao tác danh mục phòng ban (`/api/v1/users/departments*`), **When** tạo mới, đổi tên hoặc xóa phòng ban, **Then** tạo/đổi tên hợp lệ được lưu và đổi tên đồng bộ tới người dùng liên kết qua FK; xóa phòng ban còn nhân sự đang hoạt động (chưa xóa mềm) bị chặn `409 CONFLICT`. | Đã triển khai (`PR #101–#106`) |
| AC-UC03-07 | **Given** ADMIN điều chuyển nhân sự giữa các phòng ban ở chế độ `ALL` hoặc `SELECTED`, **When** gửi yêu cầu kèm `expectedCount`, **Then** hệ thống thực thi trong transaction `Serializable`, trả `409 CONFLICT` nếu `expectedCount` lệch số lượng thực tế, chuyển cả tài khoản đang bị khóa, bảo toàn tiến độ học tập và điểm thi, đồng thời ghi nhật ký `PROFILE_UPDATE`. | Đã triển khai (`PR #101–#106`) |

### UC-04 — Biên soạn và xuất bản khóa học

**User Story:** Là TRAINER sở hữu khóa học hoặc ADMIN, tôi muốn biên soạn nội dung và chỉ xuất bản khóa đủ điều kiện.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC04-01 | **Given** TRAINER sở hữu khóa học hoặc người dùng là ADMIN, **When** tạo/sửa cấu trúc khóa học, **Then** thao tác được phép; TRAINER không thể sửa khóa ngoài quyền sở hữu. | Đang triển khai |
| AC-UC04-02 | **Given** khóa học thiếu cấu phần bắt buộc để publish, **When** yêu cầu xuất bản, **Then** backend từ chối và trả lý do validation. | Đang triển khai |
| AC-UC04-03 | **Given** tải lên PDF hợp lệ có dung lượng không quá 20 MB, **When** gửi file, **Then** hệ thống lưu file và metadata; file sai định dạng hoặc quá giới hạn bị từ chối. | Đang triển khai |
| AC-UC04-04 | **Given** nội dung lesson thuộc VIDEO/PDF/MARKDOWN, **When** lưu lesson kèm dữ liệu không hợp lệ (file `.md` sai đuôi/không phải UTF-8/vượt 1 MB, hoặc URL video nhập vào loại PDF — PR #93), **Then** backend trả lỗi `400 BAD_REQUEST` và không lưu nội dung sai; khi tải tệp `.md` UTF-8 hợp lệ (`<= 1 MB`), hệ thống trích nội dung lưu vào `contentText`. | Đã triển khai (`PR #93`, `lessons.service.spec.ts`) |
| AC-UC04-05 | **Given** khóa học đang được giao hoặc có lịch sử học/thi, **When** TRAINER thực hiện thay đổi cấu trúc bị hạn chế, **Then** backend chặn thao tác; ADMIN chỉ được vượt chặn theo quyền được định nghĩa. | Đang triển khai |
| AC-UC04-06 | **Given** TRAINER hoặc ADMIN tạo mới khóa học qua `POST /api/v1/courses`, **When** gửi trường `skillName`, **Then** backend chỉ chấp nhận 1 trong 4 kỹ năng chuẩn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`) và từ chối `400 BAD_REQUEST` nếu thiếu hoặc nằm ngoài danh mục chuẩn. | Đã triển khai (`PR #101–#106`) |

### UC-05 — Quản lý quiz và ngân hàng câu hỏi

**User Story:** Là TRAINER sở hữu khóa học hoặc ADMIN, tôi muốn cấu hình quiz và câu hỏi để đánh giá người học.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC05-01 | **Given** module đã có quiz, **When** tạo quiz thứ hai cho cùng module, **Then** API từ chối do quan hệ một quiz trên mỗi module. | Đang triển khai |
| AC-UC05-02 | **Given** TRAINER hoặc ADMIN xuất bản quiz chưa có câu hỏi active, **When** yêu cầu publish, **Then** API từ chối (`422 UNPROCESSABLE_ENTITY`); quiz phải có ít nhất một câu active mới đủ điều kiện xuất bản (`DEC-QUIZ-05`). | Đã chốt & triển khai |
| AC-UC05-03 | **Given** học viên (hoặc HR) xem quiz trước khi nộp, **When** lấy chi tiết quiz qua `GET /api/v1/quizzes/:id`, **Then** `EMPLOYEE` chưa bắt đầu phiên chỉ nhận `questionCount`, lịch sử lượt thi và `questions: []`; trong phiên đang mở (`POST /start` hoặc `GET` khi có `activeSession`) và ở chế độ xem trước của `HR` (khóa published), dữ liệu câu hỏi không chứa `correctAnswer` hoặc `explanation`. | Đã triển khai (`PR #124`) |
| AC-UC05-04 | **Given** cấu hình quiz, **When** lưu `passingScore` ngoài 70–100, `maxAttempts` ngoài 1–20 hoặc `shuffleQuestions` không phải kiểu boolean (`null`/chuỗi/số), **Then** backend từ chối validation (`400`); chỉ `timeLimitMin` cho phép truyền `null` để bỏ giới hạn thời gian. | Đã triển khai (`PR #124`) |
| AC-UC05-05 | **Given** ADMIN publish quiz chưa có câu active, **When** lưu quiz, **Then** backend chặn đồng nhất như luồng TRAINER (`422`, xác minh bằng unit test `quiz.service.spec.ts` và chốt tại `DEC-QUIZ-05`). | Đã chốt & triển khai |
| AC-UC05-06 | **Given** quiz đã có lượt thi hoặc còn phiên thi đang mở (`QuizSession`), **When** TRAINER hoặc ADMIN gửi `DELETE /api/v1/quizzes/:id`, **Then** backend chặn **cả ADMIN và TRAINER** (`422 UNPROCESSABLE_ENTITY`) để bảo toàn dữ liệu đánh giá; thao tác `DELETE /api/v1/questions/:id` xóa mềm câu hỏi và vẫn giữ nguyên snapshot của các lượt thi cũ. | Đã triển khai (`PR #101`, `quiz.service.spec.ts`) |
| AC-UC05-07 | **Given** quiz đã phát sinh phiên bản snapshot từ các lượt làm bài, **When** ADMIN hoặc TRAINER chủ khóa gọi `GET /api/v1/quizzes/:id/versions` và `GET /api/v1/quizzes/:id/versions/:versionId`, **Then** hệ thống trả danh sách và nội dung đề thi lịch sử theo `versionId` (SHA-256) với thứ tự câu hỏi biên soạn UUID v7; vai trò không hợp lệ (gồm `HR`) hoặc TRAINER không sở hữu khóa bị từ chối. | Đã triển khai (`PR #101`, `PR #124`, `quiz.service.spec.ts`) |
| AC-UC05-08 | **Given** hai người biên soạn mở cùng cấu hình đề thi trên `QuizManagerPanel`, **When** gửi `PUT /api/v1/quizzes/:id` chỉ gồm các trường đã sửa kèm khóa lạc quan `expected`, **Then** các thay đổi trên trường độc lập được lưu bình thường (`200`, ghi `QUIZ_SETTINGS_CHANGE` gồm cả `shuffleQuestions` `Bật`/`Tắt`), còn ghi đè lên trường có giá trị gốc đã thay đổi trả `409 CONFLICT` và không ghi audit; thao tác thêm/sửa/xóa câu hỏi giữ nguyên cấu hình chưa lưu. | Đã triển khai (`PR #124`, `quiz.service.spec.ts`, `week10-rbac-matrix.spec.ts`) |

### UC-06 — Quản lý và kiểm định lộ trình

**User Story:** Là HR/ADMIN, tôi muốn tổ chức khóa học thành lộ trình và kiểm định cấu trúc trước khi giao.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC06-01 | **Given** HR/ADMIN có quyền quản lý lộ trình, **When** thêm/xóa/sắp xếp khóa học, **Then** hệ thống lưu thứ tự và trả cấu trúc đã cập nhật. | Đang triển khai |
| AC-UC06-02 | **Given** lộ trình chứa khóa chưa published hoặc thiếu quiz published tại học phần cuối theo validator, **When** kiểm định/giao lộ trình, **Then** backend trả `PATH_STRUCTURE_INVALID` cùng thông tin vấn đề và không tạo assignment. | Đang triển khai |
| AC-UC06-03 | **Given** TRAINER gọi chức năng kiểm định, **When** gửi cấu trúc cần kiểm tra, **Then** có thể nhận kết quả validation nhưng không thể tạo/sửa/xóa lộ trình. | Đang triển khai |
| AC-UC06-04 | **Given** cấu trúc lộ trình đang có học viên theo học, **When** HR sửa cấu trúc, **Then** backend trả `PATH_IN_USE`; ADMIN có thể vượt chặn theo API guide hiện tại, cần kiểm tra kịch bản này trong UAT. | Đang triển khai |

### UC-07 — Giao khóa học đơn

**User Story:** Là HR, TRAINER hoặc ADMIN có quyền phù hợp, tôi muốn giao khóa học cho nhân viên/nhóm với deadline để theo dõi việc hoàn thành.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC07-01 | **Given** người giao có quyền, khóa học hợp lệ, đối tượng tồn tại và deadline trong tương lai, **When** giao khóa học, **Then** hệ thống tạo enrollment, lưu người giao/deadline và trả số lượng tạo thành công. | Đang triển khai |
| AC-UC07-02 | **Given** deadline là ngày `YYYY-MM-DD`, **When** hệ thống chuẩn hóa deadline, **Then** ngày đó được hiểu đến `23:59:59.999` theo `Asia/Ho_Chi_Minh` (nên chọn ngày hôm nay được chấp nhận `201` khớp mốc nhắc hạn `D-0` theo policy `MT-019`); deadline trong quá khứ (`<= now`) bị từ chối `400`. | Đã chốt & triển khai (`MT-019`) |
| AC-UC07-03 | **Given** giao đơn lẻ cho người đã có enrollment trùng, **When** gửi request, **Then** backend trả xung đột; với giao hàng loạt, bản ghi trùng được đưa vào danh sách bỏ qua theo kết quả API. | Đang triển khai |
| AC-UC07-04 | **Given** EMPLOYEE không có quyền giao khóa học, **When** gọi endpoint assignment, **Then** backend từ chối dù giao diện có thể ẩn thao tác. | Đang triển khai |
| AC-UC07-05 | **Given** người dùng được phép xem enrollment, **When** truy vấn danh sách/chi tiết, **Then** response chỉ bao gồm dữ liệu trong phạm vi vai trò và quyền sở hữu hiện hành. | Đang triển khai |
| AC-UC07-06 | **Given** người có quyền cập nhật deadline gửi deadline mới hợp lệ, **When** lưu thay đổi, **Then** deadline được cập nhật và nhắc hạn cũ được reset; TRAINER chỉ được sửa assignment thuộc phạm vi của mình. | Đang triển khai |
| AC-UC07-07 | **Given** HR/ADMIN hủy enrollment qua `DELETE /api/v1/enrollments/:id`, **When** xóa bản ghi giao bài, **Then** enrollment bị xóa nhưng lịch sử `UserProgress` và `QuizAttempt` vẫn được bảo toàn, đồng thời hệ thống ghi nhật ký kiểm toán `UNENROLL` kèm snapshot JSONB của bản ghi `enrollment`. | Đã triển khai (`PR #101–#106`) |
| AC-UC07-08 | **Given** một khóa học bị xóa mềm sau khi đã có học viên ghi danh, **When** truy vấn danh sách ghi danh/học tập hoặc chạy job nhắc hạn, **Then** khóa đã xóa không còn tạo tác vụ học/nhắc hạn; đồng thời các ghi danh đã `COMPLETED` vẫn được bảo toàn trong báo cáo và đối soát HRM (PR #97). | Đã triển khai (`PR #97`, `reports.service.spec.ts`, `notifications.service.spec.ts`) |
| AC-UC07-09 | **Given** HR/ADMIN (chế độ `COURSE`, `PATH`, `MIXED`) hoặc TRAINER (chỉ `COURSE` thuộc phạm vi phụ trách/sở hữu) gọi `POST /api/v1/enrollments/extend` kèm `previousDeadline`, **When** gia hạn đơn lẻ hoặc hàng loạt, **Then** backend kiểm tra lạc quan `previousDeadline` (`409` nếu xung đột), từ chối `400` với bản ghi `COMPLETED` hoặc `newDeadline <= currentDeadline`, chặn `403` nếu TRAINER gia hạn lộ trình hoặc khóa ngoài phạm vi, rollback toàn phần khi có lỗi; khi thành công sẽ chuyển `OVERDUE` về `IN_PROGRESS`, xóa khóa nhắc cũ `reminder:<id>:*`, tạo thông báo gia hạn `DEADLINE_REMINDER` (`extension:<type>:<id>:<iso>`) và ghi nhật ký `DEADLINE_CHANGE`. | Đã triển khai (`PR #101–#106`) |

### UC-08 — Giao lộ trình

**User Story:** Là HR/ADMIN, tôi muốn giao lộ trình hợp lệ cho nhân viên/nhóm với deadline.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC08-01 | **Given** lộ trình hợp lệ, người nhận phù hợp và deadline tương lai, **When** HR/ADMIN giao lộ trình, **Then** hệ thống tạo `PathEnrollment`, ghi người giao/nguồn và trả kết quả tạo/bỏ qua. | Đang triển khai |
| AC-UC08-02 | **Given** lộ trình không đạt validator, **When** gửi yêu cầu giao, **Then** backend trả `PATH_STRUCTURE_INVALID` và không tạo enrollment cho lộ trình đó. | Đang triển khai |
| AC-UC08-03 | **Given** người gọi là TRAINER, **When** gọi endpoint giao lộ trình, **Then** backend từ chối thao tác. | Đang triển khai |

### UC-09 — Học nội dung và cập nhật tiến độ

**User Story:** Là EMPLOYEE, tôi muốn học nội dung được giao và theo dõi tiến độ cũng như nội dung tiếp theo được mở.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC09-01 | **Given** EMPLOYEE có enrollment hợp lệ, **When** mở bài học đang được mở khóa, **Then** backend trả nội dung và trạng thái tiến độ phù hợp. | Đang triển khai |
| AC-UC09-02 | **Given** EMPLOYEE chưa được giao nội dung, **When** truy cập lesson/quiz, **Then** backend trả `NOT_ENROLLED` (403). | Đang triển khai |
| AC-UC09-03 | **Given** nội dung thuộc enrollment nhưng chưa được mở khóa, **When** truy cập, **Then** backend trả `BR02_LOCK_CONSTRAINT` (422) và lý do khóa. | Đang triển khai |
| AC-UC09-04 | **Given** EMPLOYEE đánh dấu một lesson hoàn thành, **When** gửi `isCompleted=true`, **Then** UserProgress được lưu và tiến độ enrollment được tính lại; request `isCompleted=false` bị từ chối trong MVP. | Đang triển khai |
| AC-UC09-05 | **Given** `STRICT_LESSON_ORDER` không được bật, **When** học viên đang trong cùng module, **Then** bài học không bị buộc mở theo thứ tự từng bài; thứ tự module/course trong lộ trình vẫn được áp dụng. Phạm vi và cấu hình mặc định phải được PO/HR xác nhận trước khi dùng làm tiêu chí nghiệm thu. | Cần xác nhận |
| AC-UC09-06 | **Given** EMPLOYEE mở trang tiến độ, **When** yêu cầu `my-progress`, **Then** response thể hiện enrollment, phần trăm hoàn thành, deadline, trạng thái mở khóa và nội dung tiếp theo có thể học theo dữ liệu hiện tại. | Đang triển khai |
| AC-UC09-07 | **Given** một học phần không có quiz đã xuất bản và toàn bộ bài học trong học phần đều có `isRequired = false`, **When** hệ thống tính tiến độ khóa học/lộ trình và điều kiện mở khóa, **Then** toàn bộ bài học của học phần đó được tính vào tập bài bắt buộc (`requiredLessons`) đồng nhất trên `unlock-engine`, `courses`, `enrollments` và `learning-paths`. | Đã triển khai (`PR #101–#106`) |

### UC-10 — Làm quiz và xem kết quả

**User Story:** Là EMPLOYEE, tôi muốn làm quiz đã mở khóa, nhận điểm và biết nội dung cần ôn tập nếu chưa đạt.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC10-01 | **Given** EMPLOYEE đã khởi tạo phiên thi (`QuizSession`) qua `POST /quizzes/:id/start` và còn lượt, **When** nộp câu trả lời kèm `attemptId`, **Then** backend chấm điểm theo `QuizSnapshot` bất biến của phiên, chống gửi đúp bằng `idempotencyKey = attemptId`, lưu `QuizAttempt` kèm `versionId` (SHA-256) và `quizSnapshot`, trả điểm/đạt-không đạt và số lượt còn lại. | Đã triển khai (`PR #101`, `quiz.service.spec.ts`) |
| AC-UC10-02 | **Given** điểm bằng hoặc cao hơn `passingScore`, **When** quiz được chấm, **Then** `isPassed=true`; điểm thấp hơn ngưỡng trả `isPassed=false`. | Đang triển khai |
| AC-UC10-03 | **Given** quiz chưa mở khóa hoặc đã dùng hết lượt, **When** EMPLOYEE nộp bài, **Then** backend lần lượt trả `BR02_LOCK_CONSTRAINT` hoặc `QUIZ_MAX_ATTEMPTS_REACHED`. | Đang triển khai |
| AC-UC10-04 | **Given** EMPLOYEE không đạt, **When** nhận kết quả, **Then** API trả `suggestedLessons` theo `relatedLessonId` (fallback bài đầu module) và UI lớp học hiển thị danh sách bài giảng của học phần vừa trượt (`DEC-QUIZ-04`); khi đạt, danh sách gợi ý rỗng. Nếu còn lượt sau khi đạt, học viên vẫn được phép làm lại cải thiện `bestScore` (`DEC-QUIZ-02`). | Đã chốt & triển khai |
| AC-UC10-05 | **Given** người gọi là TRAINER/HR/ADMIN, **When** gửi bài thi tính điểm qua endpoint submit, **Then** backend từ chối; xem trước nội dung không tạo QuizAttempt. | Đang triển khai |
| AC-UC10-06 | **Given** phiên thi được khởi tạo hoặc khôi phục qua `POST /quizzes/:id/start` lưu bền vững trong bảng PostgreSQL `QuizSession` kèm `QuizSnapshot` bất biến và `attemptId`, **When** gọi `POST /quizzes/:id/submit`, **Then** request bắt buộc truyền `attemptId`; nếu quá hạn `expiresAt` (+ `15 giây` ân hạn mạng), server ghi nhận lượt thi `EXPIRED` (`0%`) và trả `422`. | Đã triển khai (`PR #101`, `quiz.service.spec.ts`, `MT-031` PASS) |
| AC-UC10-07 | **Given** EMPLOYEE đang làm quiz trong một `QuizSession` đang mở và đã chọn đáp án, **When** tải lại trang bằng F5 (hoặc ngay cả khi khởi động lại dịch vụ cache), **Then** phiên thi cùng `QuizSnapshot` (giữ nguyên thứ tự câu hỏi của phiên) và mốc thời gian gốc được khôi phục từ PostgreSQL `QuizSession`, các đáp án đã chọn không bị mất và thời lượng không bị đặt lại. | Đã triển khai (`PR #101`, `PR #124`, `quiz.service.spec.ts`, `MT-031` PASS) |
| AC-UC10-08 | **Given** đề thi có cờ `shuffleQuestions` (mặc định `true`), **When** học viên bắt đầu lượt thi mới qua `POST /quizzes/:id/start` và nộp bài, **Then** khi bật trộn câu hỏi, thứ tự câu được xáo 1 lần bằng Fisher–Yates cho phiên mới (giữ nguyên thứ tự các phương án `options`, giữ nguyên khi F5/resume, thay đổi cấu hình chỉ áp dụng cho lượt mới); khi tắt, câu hỏi giữ thứ tự biên soạn UUID v7; chấm điểm tính theo `questionId` và `versionId` tính theo thứ tự UUID v7 nên trộn câu không tạo phiên bản đề mới. | Đã triển khai (`PR #124`, `quiz.service.spec.ts`) |

### UC-11 — Xem thông báo và chạy nhắc hạn

**User Story:** Là người dùng, tôi muốn xem thông báo liên quan đến mình; là HR/ADMIN, tôi muốn chạy quét deadline khi cần.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC11-01 | **Given** người dùng đã đăng nhập và có thông báo, **When** xem danh sách/unread count hoặc đánh dấu đã đọc, **Then** chỉ dữ liệu thông báo của người dùng được trả/cập nhật. | Đang triển khai |
| AC-UC11-02 | **Given** enrollment IN_PROGRESS có deadline đúng mốc D-3, D-1 hoặc D-0 theo ngày lịch Việt Nam, **When** job chạy, **Then** hệ thống tạo thông báo nhắc hạn một lần cho người học. | Đang triển khai |
| AC-UC11-03 | **Given** enrollment IN_PROGRESS đã quá deadline, **When** job chạy, **Then** trạng thái chuyển OVERDUE và hệ thống tạo thông báo cho người học; người giao cũng được thông báo nếu khác người học. | Đang triển khai |
| AC-UC11-04 | **Given** cùng enrollment/ngày deadline/người nhận đã có thông báo tương ứng, **When** job chạy lại, **Then** không tạo thông báo trùng. | Đang triển khai |
| AC-UC11-05 | **Given** cấu hình mặc định, **When** scheduler chạy tự động, **Then** lịch là 08:00 `Asia/Ho_Chi_Minh`; gửi email phụ thuộc mailer được cấu hình. | Đang triển khai |

### UC-12 — Xem dashboard, báo cáo và ma trận năng lực

**User Story:** Là EMPLOYEE/TRAINER/HR/ADMIN, tôi muốn xem dữ liệu đào tạo trong đúng phạm vi vai trò của mình.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC12-01 | **Given** EMPLOYEE gọi báo cáo cá nhân, **When** lấy tiến độ/năng lực, **Then** chỉ dữ liệu của chính người đó được trả. | Đang triển khai |
| AC-UC12-02 | **Given** TRAINER gọi báo cáo, **When** lọc dữ liệu, **Then** kết quả không vượt phạm vi đào tạo được cấp quyền. | Đang triển khai |
| AC-UC12-03 | **Given** HR/ADMIN gọi báo cáo tổ chức, **When** truy vấn ma trận/tiến độ/điểm quiz kèm bộ lọc phòng ban, cấp bậc, khóa học (kể cả khóa đã xóa còn lịch sử từ `GET /reports/course-options`), lộ trình, năm hoặc quý (`year`, `quarter` giờ Việt Nam — PR #97), **Then** response phản ánh đúng phạm vi và từ chối `400` nếu truyền `quarter` mà không có `year`. | Đã triển khai (`PR #97`) |
| AC-UC12-04 | **Given** người dùng được phép xuất ma trận năng lực, **When** yêu cầu export kèm đủ 5 bộ lọc (`department`, `position`, `learningPathId`, `status`, `search` — PR #91), **Then** hệ thống trả tệp Excel `.xlsx` khớp danh sách đang lọc với 4 cột kỹ năng cố định, hiển thị `"Chưa đánh giá"` cho ô chưa có điểm (UI hiển thị `"—"`) cùng sheet `Position Summary` đồng bộ; người không đủ quyền bị từ chối. | Đã triển khai (`PR #91`, `PR #101–#106`, `MT-037`) |
| AC-UC12-05 | **Given** kết quả quiz của nhân viên `EMPLOYEE` đang hoạt động đã được ghi nhận, **When** tổng hợp Ma trận năng lực trên 4 cột kỹ năng chuẩn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), **Then** hệ thống loại trừ các lượt `EXPIRED`, lấy điểm cao nhất (`bestScore`) từng quiz rồi tính trung bình theo nhóm kỹ năng và đối chiếu ngưỡng theo cấp bậc như [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md); `TRAINER` chỉ thấy học viên và quiz thuộc phạm vi phụ trách. | Đã triển khai (`PR #101–#106`) |
| AC-UC12-06 | **Given** người gọi là HR/ADMIN, **When** yêu cầu tính lại competency, **Then** hệ thống cập nhật ma trận từ các kết quả quiz hiện có và trả thống kê xử lý; vai trò khác bị từ chối. | Đang triển khai |
| AC-UC12-07 | **Given** người dùng thuộc nhóm quản trị/đào tạo (`ADMIN`, `HR`, `TRAINER`) truy cập `/dashboard` (`Tổng quan đào tạo`), **When** chọn bộ lọc Năm/Quý hoặc tương tác banner cảnh báo quá hạn và 5 biểu đồ (`roster`, `monthlyAttempts`, tiến độ, phân bổ), **Then** dữ liệu hiển thị đúng phạm vi vai trò, banner quá hạn hỗ trợ drill-down tới danh sách liên quan, và thanh điều hướng phân 3 nhóm (`Đào tạo`, `Theo dõi và báo cáo`, `Quản trị hệ thống`) theo tiêu đề chuẩn `STAFF_TITLES`. | Đã triển khai (`PR #106`) |

### UC-13 — Đồng bộ nhân sự từ Mock HRM

**User Story:** Là HR/ADMIN, tôi muốn đồng bộ dữ liệu nhân viên mock vào LMS và xem kết quả xử lý từng bản ghi.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC13-01 | **Given** request có API key hợp lệ hoặc JWT HR/ADMIN, **When** gọi endpoint Mock HRM, **Then** endpoint chấp nhận request; thiếu quyền/credential hợp lệ thì bị từ chối. | Đang triển khai |
| AC-UC13-02 | **Given** nhân viên có dữ liệu hợp lệ, **When** đồng bộ, **Then** LMS tạo mới hoặc cập nhật hồ sơ theo định danh và ghi log kết quả. | Đang triển khai |
| AC-UC13-03 | **Given** một bản ghi không hợp lệ hoặc bị bỏ qua, **When** batch sync hoàn tất, **Then** log thể hiện trạng thái/lý do cho bản ghi đó mà không làm mất kết quả của các bản ghi khác. | Đang triển khai |
| AC-UC13-04 | **Given** hệ thống đang dùng Mock HRM, **When** nghiệm thu tích hợp, **Then** không coi đây là kết nối HRM production hoặc bằng chứng cho retry/tính nhất quán với hệ thống ngoài. | Cần xác nhận phạm vi production |
| AC-UC13-05 | **Given** HR/ADMIN đã đồng bộ nhân viên, **When** xem Sync Logs hoặc Training Status, **Then** chỉ vai trò được phép truy cập và hệ thống hiển thị kết quả đồng bộ/trạng thái đào tạo của nhân viên. | Đang triển khai |
| AC-UC13-06 | **Given** nhân viên FRESHER đủ điều kiện và chưa có onboarding path, **When** tạo/đồng bộ tài khoản theo cấu hình, **Then** hệ thống gán onboarding path mặc định và deadline theo số ngày cấu hình. | Đang triển khai |
| AC-UC13-07 | **Given** `POST /api/v1/hrm/sync-users` nhận bản ghi đồng bộ nhân sự, **When** đối chiếu tài khoản hiện có và danh mục phòng ban, **Then** tài khoản đã bị khóa thủ công (`isActive = false`) được giữ nguyên trạng thái khóa (chỉ cập nhật hồ sơ, không tự động gán lộ trình mới và ghi log `INITIATED` kèm thông điệp rõ ràng), phòng ban nhân sự đang hoạt động phải tồn tại trong danh mục `departments`, và tài khoản đã xóa mềm bị từ chối (`FAILED`). | Đã triển khai (`PR #101–#106`) |

### UC-14 — Kiểm tra tình trạng hệ thống

**User Story:** Là hệ thống giám sát hoặc người vận hành, tôi muốn biết API và các phụ thuộc thiết yếu có sẵn sàng hay không.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC14-01 | **Given** backend hoạt động và PostgreSQL/Redis sẵn sàng, **When** gọi health endpoint public, **Then** response thể hiện trạng thái healthy của dịch vụ và các phụ thuộc được kiểm tra. | Đang triển khai |
| AC-UC14-02 | **Given** PostgreSQL hoặc Redis không sẵn sàng, **When** gọi health endpoint, **Then** response phản ánh phụ thuộc lỗi để hệ thống giám sát phát hiện. | Đang triển khai |

### UC-15 — Hỏi đáp trợ lý AI Tutor (RAG) & Quyết định phạm vi MVP

| ID | Tiêu chí / Quyết định | Trạng thái |
|---|---|---|
| AC-UC15-01 | **Given** EMPLOYEE đã ghi danh và mở khóa bài học (`BR-02`), **When** kiểm tra `GET /api/v1/ai/status` và gửi câu hỏi tới `POST /api/v1/ai/chat`, **Then** hệ thống chỉ truy xuất học liệu thuộc phạm vi đã mở khóa, trả câu trả lời kèm nguồn trích dẫn đã xác minh và giới hạn 15 câu/60s/`userId`; các vai trò ngoài `EMPLOYEE` bị chặn `403`. | Đã triển khai & verify Staging (`PR #82`, `ai-tutor.spec.ts`, `PR #100`) |
| DEC-MVP-01 | **Quyết định phạm vi UAT MVP:** AI Tutor (RAG) đã triển khai đầy đủ Backend + UI + Playwright UI E2E và verify PASS trên Azure Staging với `GEMINI_API_KEY` thật, nhưng **vẫn giữ là mục bổ sung ngoài 44 ca UAT chức năng MVP đợt này (`N/A`)**. | Đã chốt |

## 3. Điều kiện áp dụng trong UAT

1. Chủ sở hữu nghiệp vụ phê duyệt các mục **Cần xác nhận** trước khi dùng làm tiêu chí pass/fail.
2. Với tiêu chí phụ thuộc môi trường (email, `STRICT_LESSON_ORDER`, Mock HRM), test case phải ghi rõ cấu hình và dữ liệu trước khi chạy.
3. Kết quả kiểm thử phải lưu request/dữ liệu đầu vào, kết quả mong đợi, kết quả thực tế và bằng chứng; không suy luận pass chỉ từ việc giao diện hiển thị thành công.
4. Các ngưỡng quiz, deadline và năng lực cần thống nhất theo [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md).
5. AC-UC10-06, AC-UC10-07 và AC-UC10-08 đã được triển khai, nâng cấp sang bảng PostgreSQL `QuizSession` kèm `QuizSnapshot` tại PR #101, bổ sung trộn câu hỏi `shuffleQuestions` / khóa lạc quan `expected` tại PR #124 và kiểm chứng trong bộ kiểm thử tự động trên CI (`269/269` Jest unit tests / 17 suites gồm `26` ca Quiz trong `quiz.service.spec.ts`, `27/27` API E2E và `26` ca Playwright UI Smoke E2E).

## 4. Tài liệu liên quan

- [Traceability Matrix](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md)
- [Glossary](./GLOSSARY.md)
- [Use Cases](./USE-CASES.md)
- [SRS](./SRS.md)
- [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md)
- [Stakeholder & Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md)
- [Business Process / BPMN](./BUSINESS-PROCESS.md)
