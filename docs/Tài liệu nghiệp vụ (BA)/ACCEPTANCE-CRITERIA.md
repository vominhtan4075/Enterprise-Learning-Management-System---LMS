# User Stories & Acceptance Criteria — Corporate LMS

## 1. Mục đích và quy ước

Tài liệu này bổ sung tiêu chí nghiệm thu có thể kiểm thử cho 14 Use Case trong [Use Cases](./USE-CASES.md). Mỗi AC dùng dạng **Given / When / Then** và bám theo hành vi hiện có trong repository; các chính sách chưa thống nhất được ghi **Cần xác nhận** thay vì coi là tiêu chí đã phê duyệt.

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
| AC-UC01-05 | **Given** môi trường cấu hình `JWT_EXPIRES_IN=45m` (**đã chốt `45m`** + lưu `sessionStorage` từ commit `14a0364`; Tân đang cập nhật Staging/CI từ `86400` sang `45m` tại `BUG-OPS-02`), **When** người dùng đăng nhập thành công, **Then** access token có thời hạn `45 phút` kể từ lúc phát hành; API chấp nhận token còn hạn và từ chối token hết hạn. Đăng xuất hoặc đổi mật khẩu vô hiệu hóa token sớm hơn. | Đã chốt `45m` — chờ cập nhật Staging (`BUG-OPS-02`) |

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

### UC-04 — Biên soạn và xuất bản khóa học

**User Story:** Là TRAINER sở hữu khóa học hoặc ADMIN, tôi muốn biên soạn nội dung và chỉ xuất bản khóa đủ điều kiện.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC04-01 | **Given** TRAINER sở hữu khóa học hoặc người dùng là ADMIN, **When** tạo/sửa cấu trúc khóa học, **Then** thao tác được phép; TRAINER không thể sửa khóa ngoài quyền sở hữu. | Đang triển khai |
| AC-UC04-02 | **Given** khóa học thiếu cấu phần bắt buộc để publish, **When** yêu cầu xuất bản, **Then** backend từ chối và trả lý do validation. | Đang triển khai |
| AC-UC04-03 | **Given** tải lên PDF hợp lệ có dung lượng không quá 20 MB, **When** gửi file, **Then** hệ thống lưu file và metadata; file sai định dạng hoặc quá giới hạn bị từ chối. | Đang triển khai |
| AC-UC04-04 | **Given** nội dung lesson không thuộc VIDEO/PDF/MARKDOWN hoặc dữ liệu không hợp lệ, **When** lưu lesson, **Then** backend trả lỗi validation và không lưu nội dung sai. | Đang triển khai |
| AC-UC04-05 | **Given** khóa học đang được giao hoặc có lịch sử học/thi, **When** TRAINER thực hiện thay đổi cấu trúc bị hạn chế, **Then** backend chặn thao tác; ADMIN chỉ được vượt chặn theo quyền được định nghĩa. | Đang triển khai |

### UC-05 — Quản lý quiz và ngân hàng câu hỏi

**User Story:** Là TRAINER sở hữu khóa học hoặc ADMIN, tôi muốn cấu hình quiz và câu hỏi để đánh giá người học.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC05-01 | **Given** module đã có quiz, **When** tạo quiz thứ hai cho cùng module, **Then** API từ chối do quan hệ một quiz trên mỗi module. | Đang triển khai |
| AC-UC05-02 | **Given** TRAINER hoặc ADMIN xuất bản quiz chưa có câu hỏi active, **When** yêu cầu publish, **Then** API từ chối (`422 UNPROCESSABLE_ENTITY`); quiz phải có ít nhất một câu active mới đủ điều kiện xuất bản (`DEC-QUIZ-05`). | Đã chốt & triển khai |
| AC-UC05-03 | **Given** học viên (hoặc HR) xem quiz trước khi nộp, **When** lấy chi tiết quiz, **Then** dữ liệu không chứa `correctAnswer` hoặc `explanation`. | Đã triển khai |
| AC-UC05-04 | **Given** cấu hình quiz, **When** lưu `passingScore` ngoài 70–100 hoặc `maxAttempts` ngoài 1–20, **Then** backend từ chối validation. | Đã triển khai |
| AC-UC05-05 | **Given** ADMIN publish quiz chưa có câu active, **When** lưu quiz, **Then** backend chặn đồng nhất như luồng TRAINER (`422`, xác minh bằng unit test `quiz.service.spec.ts` và chốt tại `DEC-QUIZ-05`). | Đã chốt & triển khai |
| AC-UC05-06 | **Given** quiz đã có lượt thi, **When** TRAINER xóa quiz, **Then** backend chặn thao tác; ADMIN có thể quản trị vượt giới hạn này theo hành vi hiện tại. | Đang triển khai |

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
| AC-UC07-02 | **Given** deadline là ngày `YYYY-MM-DD`, **When** hệ thống chuẩn hóa deadline, **Then** ngày đó được hiểu đến 23:59:59.999 theo `Asia/Ho_Chi_Minh`; deadline quá khứ/hiện tại bị từ chối. | Đang triển khai |
| AC-UC07-03 | **Given** giao đơn lẻ cho người đã có enrollment trùng, **When** gửi request, **Then** backend trả xung đột; với giao hàng loạt, bản ghi trùng được đưa vào danh sách bỏ qua theo kết quả API. | Đang triển khai |
| AC-UC07-04 | **Given** EMPLOYEE không có quyền giao khóa học, **When** gọi endpoint assignment, **Then** backend từ chối dù giao diện có thể ẩn thao tác. | Đang triển khai |
| AC-UC07-05 | **Given** người dùng được phép xem enrollment, **When** truy vấn danh sách/chi tiết, **Then** response chỉ bao gồm dữ liệu trong phạm vi vai trò và quyền sở hữu hiện hành. | Đang triển khai |
| AC-UC07-06 | **Given** người có quyền cập nhật deadline gửi deadline mới hợp lệ, **When** lưu thay đổi, **Then** deadline được cập nhật và nhắc hạn cũ được reset; TRAINER chỉ được sửa assignment thuộc phạm vi của mình. | Đang triển khai |
| AC-UC07-07 | **Given** HR/ADMIN hủy enrollment, **When** xóa bản ghi giao bài, **Then** enrollment bị xóa nhưng lịch sử `UserProgress` và `QuizAttempt` vẫn được giữ. | Đang triển khai |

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

### UC-10 — Làm quiz và xem kết quả

**User Story:** Là EMPLOYEE, tôi muốn làm quiz đã mở khóa, nhận điểm và biết nội dung cần ôn tập nếu chưa đạt.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC10-01 | **Given** EMPLOYEE có quyền truy cập quiz và còn lượt, **When** nộp câu trả lời, **Then** backend chấm trên các câu active, lưu QuizAttempt, trả điểm/đạt-không đạt và số lượt còn lại. | Đang triển khai |
| AC-UC10-02 | **Given** điểm bằng hoặc cao hơn `passingScore`, **When** quiz được chấm, **Then** `isPassed=true`; điểm thấp hơn ngưỡng trả `isPassed=false`. | Đang triển khai |
| AC-UC10-03 | **Given** quiz chưa mở khóa hoặc đã dùng hết lượt, **When** EMPLOYEE nộp bài, **Then** backend lần lượt trả `BR02_LOCK_CONSTRAINT` hoặc `QUIZ_MAX_ATTEMPTS_REACHED`. | Đang triển khai |
| AC-UC10-04 | **Given** EMPLOYEE không đạt, **When** nhận kết quả, **Then** API trả `suggestedLessons` theo `relatedLessonId` (fallback bài đầu module) và UI lớp học hiển thị danh sách bài giảng của học phần vừa trượt (`DEC-QUIZ-04`); khi đạt, danh sách gợi ý rỗng. Nếu còn lượt sau khi đạt, học viên vẫn được phép làm lại cải thiện `bestScore` (`DEC-QUIZ-02`). | Đã chốt & triển khai |
| AC-UC10-05 | **Given** người gọi là TRAINER/HR/ADMIN, **When** gửi bài thi tính điểm qua endpoint submit, **Then** backend từ chối; xem trước nội dung không tạo QuizAttempt. | Đang triển khai |
| AC-UC10-06 | **Given** quiz có `timeLimitMin` và phiên thi đã khởi tạo qua `POST /quizzes/:id/start`, **When** hết thời gian, **Then** hệ thống tự nộp bài và kiểm tra thời hạn phía server theo mốc bắt đầu của phiên thi. | Đã triển khai (commit `f9eb786`; `MT-031` PASS) |
| AC-UC10-07 | **Given** EMPLOYEE đang làm quiz và đã chọn một hoặc nhiều đáp án, **When** tải lại trang bằng F5, **Then** các đáp án đã chọn được khôi phục và thời gian còn lại tiếp tục theo phiên làm bài ban đầu từ server; tải lại không xóa bài hoặc đặt lại thời lượng quiz. | Đã triển khai (commit `f9eb786`; `MT-031` PASS) |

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
| AC-UC12-03 | **Given** HR/ADMIN gọi báo cáo tổ chức, **When** truy vấn ma trận/tiến độ, **Then** response phản ánh dữ liệu hiện có và hỗ trợ bộ lọc được API cung cấp. | Đang triển khai |
| AC-UC12-04 | **Given** người dùng được phép xuất ma trận, **When** yêu cầu export, **Then** hệ thống trả tệp Excel; người không đủ quyền bị từ chối. | Đang triển khai |
| AC-UC12-05 | **Given** quiz results đã được ghi nhận, **When** tính năng lực, **Then** điểm dùng best score từng quiz, trung bình theo kỹ năng và ngưỡng theo cấp bậc như [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md). | Đang triển khai |
| AC-UC12-06 | **Given** người gọi là HR/ADMIN, **When** yêu cầu tính lại competency, **Then** hệ thống cập nhật ma trận từ các kết quả quiz hiện có và trả thống kê xử lý; vai trò khác bị từ chối. | Đang triển khai |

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

### UC-14 — Kiểm tra tình trạng hệ thống

**User Story:** Là hệ thống giám sát hoặc người vận hành, tôi muốn biết API và các phụ thuộc thiết yếu có sẵn sàng hay không.

| ID | Tiêu chí nghiệm thu | Trạng thái |
|---|---|---|
| AC-UC14-01 | **Given** backend hoạt động và PostgreSQL/Redis sẵn sàng, **When** gọi health endpoint public, **Then** response thể hiện trạng thái healthy của dịch vụ và các phụ thuộc được kiểm tra. | Đang triển khai |
| AC-UC14-02 | **Given** PostgreSQL hoặc Redis không sẵn sàng, **When** gọi health endpoint, **Then** response phản ánh phụ thuộc lỗi để hệ thống giám sát phát hiện. | Đang triển khai |

### Quyết định phạm vi MVP — AI Tutor

| ID | Quyết định cần chốt | Hiện trạng / đề xuất |
|---|---|---|
| DEC-MVP-01 | AI Tutor có đưa vào phạm vi nghiệm thu UAT chính thức không? | **Đã chốt:** Backend AI RAG ([PR #64](https://github.com/vominhtan4075/Enterprise-Learning-Management-System---LMS/pull/64)) và Frontend drawer `ai-tutor-drawer.tsx` (PR #65–#66, chỉ hiển thị cho `EMPLOYEE`) đã triển khai, nhưng **tạm tính là mục bổ sung ngoài 44 ca UAT MVP đợt này (`N/A`)**. |

## 3. Điều kiện áp dụng trong UAT

1. Chủ sở hữu nghiệp vụ phê duyệt các mục **Cần xác nhận** trước khi dùng làm tiêu chí pass/fail.
2. Với tiêu chí phụ thuộc môi trường (email, `STRICT_LESSON_ORDER`, Mock HRM), test case phải ghi rõ cấu hình và dữ liệu trước khi chạy.
3. Kết quả kiểm thử phải lưu request/dữ liệu đầu vào, kết quả mong đợi, kết quả thực tế và bằng chứng; không suy luận pass chỉ từ việc giao diện hiển thị thành công.
4. Các ngưỡng quiz, deadline và năng lực cần thống nhất theo [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md).
5. AC-UC10-06 và AC-UC10-07 đã được triển khai (commit `f9eb786`) và kiểm thử **PASS** ở `MT-031`.

## 4. Tài liệu liên quan

- [Traceability Matrix](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md)
- [Glossary](./GLOSSARY.md)
- [Use Cases](./USE-CASES.md)
- [SRS](./SRS.md)
- [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md)
- [Stakeholder & Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md)
- [Business Process / BPMN](./BUSINESS-PROCESS.md)
