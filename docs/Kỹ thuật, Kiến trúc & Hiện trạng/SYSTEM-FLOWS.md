# Sơ đồ tổng quan và luồng nghiệp vụ Corporate LMS

> Các sơ đồ mô tả luồng và đối tượng theo repository hiện tại, không phải thiết kế tương lai. Mã nguồn là căn cứ khi tài liệu thiết kế và hành vi triển khai khác nhau. Mermaid có thể xem trực tiếp trên GitHub hoặc trong Markdown preview của VS Code.

## 1. Sơ đồ tổng quan hệ thống

```mermaid
flowchart LR
    subgraph Actors["Người dùng"]
        EMP["EMPLOYEE<br/>Học viên"]
        TR["TRAINER<br/>Giảng viên"]
        HR["HR<br/>Nhân sự / đào tạo"]
        ADM["ADMIN<br/>Quản trị"]
    end

    subgraph Client["Tầng giao diện"]
        Browser["Trình duyệt"]
        FE["Next.js Web App<br/>Dashboard · học tập · quản trị"]
    end

    subgraph Edge["Cổng truy cập"]
        NG["Nginx Reverse Proxy<br/>(staging)"]
    end

    subgraph Server["Backend NestJS · REST /api/v1"]
        Guards["Rate limit → JWT →<br/>đổi mật khẩu bắt buộc → RBAC"]
        API["API modules"]
        Auth["Auth / Users"]
        Learning["Courses · Modules · Lessons<br/>Paths · Enrollments · Progress"]
        Assessment["Quizzes · Questions<br/>Competency · Reports"]
        AIRag["AI Tutor (RAG)<br/>Embedding · Chat"]
        Ops["Notifications · HRM · Files<br/>Health"]
        HRMMock["Mock HRM endpoints"]
    end

    subgraph Data["Tầng dữ liệu và lưu trữ"]
        PG[("PostgreSQL 16 + pgvector<br/>22 bảng · auth_sessions · audit_logs · vector chunks")]
        Redis[("Redis<br/>cache · login lockout · AI rate limit")]
        Uploads[("Volume lưu PDF")]
        SMTP["SMTP / email<br/>(nếu cấu hình)"]
        Gemini["Google Gemini API<br/>(embedding & chat)"]
    end

    EMP --> Browser
    TR --> Browser
    HR --> Browser
    ADM --> Browser
    Browser --> FE
    FE -->|"HTTP / JSON + Bearer JWT"| NG
    NG -->|"Staging: chuyển tiếp"| API
    FE -. "Local dev: gọi API trực tiếp" .-> API
    API --> Guards --> Auth
    Guards --> Learning
    Guards --> Assessment
    Guards --> AIRag
    Guards --> Ops
    Ops --> HRMMock
    Auth --> PG
    Learning --> PG
    Assessment --> PG
    AIRag --> PG
    AIRag -. "gọi khi cấu hình key" .-> Gemini
    Ops --> PG
    API --> Redis
    Ops --> Uploads
    Ops -. "gửi email khi cấu hình" .-> SMTP
```

**Ghi chú:** Local Docker Compose công bố frontend cổng 3001 và backend cổng 3000. Staging đưa frontend và API qua Nginx, mặc định cổng 8080. Mock HRM hiện là một phân hệ API trong backend, không phải hệ thống HRM bên ngoài đã tích hợp.

**Mô tả sơ đồ:** Người dùng thao tác trong trình duyệt thông qua ứng dụng Next.js. Ứng dụng gọi REST API của NestJS; trên staging, Nginx nhận request và chuyển tiếp đến các dịch vụ phía sau. Backend áp dụng các lớp kiểm soát truy cập trước khi chuyển request đến phân hệ nghiệp vụ. PostgreSQL lưu dữ liệu chính, Redis phục vụ cache, còn file PDF được lưu qua vùng lưu trữ của ứng dụng. Luồng local phát triển có thể gọi API trực tiếp, không đi qua Nginx.

## 2. Sơ đồ vai trò và nhóm chức năng

```mermaid
flowchart LR
    EMP["EMPLOYEE"] --> Learn["Học nội dung được giao<br/>Xem lộ trình · tiến độ<br/>Làm quiz · xem năng lực cá nhân<br/>Hỏi đáp AI Tutor (RAG)"]
    EMP --> Self["Hồ sơ cá nhân<br/>Thông báo"]

    TR["TRAINER"] --> Author["Soạn khóa học mình sở hữu<br/>Học phần · bài học · quiz"]
    TR --> AssignCourse["Giao khóa học"]
    TR --> TrainerReports["Báo cáo trong phạm vi<br/>Ma trận năng lực theo quyền"]
    TR --> Self

    HR["HR"] --> Paths["Quản lý lộ trình<br/>Kiểm định cấu trúc"]
    HR --> AssignAll["Giao khóa học và lộ trình"]
    HR --> Ops["Theo dõi ghi danh<br/>Báo cáo · năng lực"]
    HR --> HrmOps["Đồng bộ HRM<br/>Log · trạng thái đào tạo"]
    HR --> Self

    ADM["ADMIN"] --> All["Quản trị toàn hệ thống<br/>Nội dung · lộ trình · giao bài"]
    ADM --> Users["Quản lý người dùng<br/>Vai trò · trạng thái · Nhật ký quản trị"]
    ADM --> Ops
    ADM --> HrmOps
    ADM --> Self
```

Sơ đồ thể hiện nhóm quyền chính; backend mới là nơi quyết định cho phép hay từ chối từng API. TRAINER chỉ sửa nội dung của khóa mình sở hữu; quyền báo cáo của TRAINER bị giới hạn theo phạm vi.

**Mô tả theo vai trò:**

- **EMPLOYEE** chỉ học nội dung được giao, làm quiz trong phạm vi được mở và xem tiến độ/năng lực cá nhân.
- **TRAINER** biên soạn khóa mình sở hữu, giao khóa học và xem báo cáo theo phạm vi được cấp; không quản lý lộ trình hoặc đồng bộ HRM.
- **HR** quản lý lộ trình, giao khóa/lộ trình, theo dõi báo cáo và đồng bộ dữ liệu HRM.
- **ADMIN** quản trị người dùng và có quyền quản trị toàn hệ thống. Các quyền chi tiết vẫn phải được xác minh bởi backend, không chỉ dựa vào menu frontend.

## 3. Luồng đăng nhập và kiểm tra quyền

```mermaid
flowchart TD
    Start["Người dùng gửi email + mật khẩu"] --> Login["POST /auth/login"]
    Login --> Valid{"Thông tin hợp lệ,<br/>tài khoản đang hoạt động?"}
    Valid -- "Không" --> LoginErr["Trả lỗi xác thực"]
    Valid -- "Có" --> Token["Tạo AuthSession (8h) + set cookie lms_refresh<br/>Cấp JWT Access Token (45m) + hồ sơ + vai trò"]
    Token --> Must{"mustChangePassword?"}
    Must -- "Có" --> Change["Chỉ cho phép luồng đổi mật khẩu"]
    Change --> ChangeOk{"Mật khẩu hiện tại đúng<br/>và mật khẩu mới đạt chính sách?"}
    ChangeOk -- "Không" --> Change
    ChangeOk -- "Có" --> Revoke["Tăng tokenVersion & xóa toàn bộ auth_sessions;<br/>xóa cookie lms_refresh"]
    Revoke --> ReLogin["Đăng nhập lại bằng mật khẩu mới"]
    Must -- "Không" --> Request["Frontend gọi API kèm Bearer JWT"]
    ReLogin --> Request
    Request --> Throttle["Kiểm tra giới hạn tốc độ"]
    Throttle --> Jwt{"JWT hợp lệ?"}
    Jwt -- "Không" --> E401["401 AUTH_UNAUTHORIZED"]
    Jwt -- "Có" --> PasswordGate{"Đã hoàn thành đổi mật khẩu<br/>bắt buộc?"}
    PasswordGate -- "Không" --> E403["403 AUTH_MUST_CHANGE_PASSWORD"]
    PasswordGate -- "Có" --> Role{"Vai trò được phép<br/>thực hiện API?"}
    Role -- "Không" --> Forbidden["403 AUTH_FORBIDDEN"]
    Role -- "Có" --> Handler["Thực thi nghiệp vụ"]
    Handler --> Logout["POST /auth/logout<br/>thu hồi phiên/token"]
```

**Mô tả luồng:** Người dùng xác thực bằng email và mật khẩu. Nếu tài khoản yêu cầu đổi mật khẩu lần đầu, hệ thống đưa người dùng qua luồng đổi mật khẩu trước khi sử dụng các API được bảo vệ. Với mỗi request tiếp theo, backend lần lượt kiểm tra giới hạn tốc độ, JWT, trạng thái đổi mật khẩu bắt buộc và quyền vai trò. Request không đạt điều kiện bị từ chối bằng lỗi phù hợp; request hợp lệ mới được chuyển đến xử lý nghiệp vụ. Đăng xuất hoặc đổi mật khẩu làm token hiện tại mất hiệu lực theo cơ chế token version.

## 4. Luồng biên soạn và xuất bản khóa học

```mermaid
flowchart TD
    Author["TRAINER hoặc ADMIN"] --> Create["Tạo khóa mới<br/>hoặc chọn khóa cần biên soạn"]
    Create --> Ownership{"ADMIN hoặc TRAINER<br/>sở hữu khóa?"}
    Ownership -- "Không" --> Deny["Từ chối thao tác"]
    Ownership -- "Có" --> Structure["Thêm học phần"]
    Structure --> Content["Thêm/sắp xếp bài học<br/>VIDEO · PDF · MARKDOWN"]
    Content --> Quiz["Tạo quiz cho học phần<br/>thêm câu hỏi trắc nghiệm"]
    Quiz --> PublishCheck{"Đủ điều kiện xuất bản?<br/>Khóa có module/lesson;<br/>quiz có câu hỏi active"}
    PublishCheck -- "Chưa đủ" --> Fix["Báo lỗi điều kiện;<br/>bổ sung nội dung"]
    Fix --> PublishCheck
    PublishCheck -- "Đủ" --> Publish["Xuất bản khóa học / quiz"]
    Publish --> Available["Khóa học sẵn sàng<br/>để giao hoặc thêm vào lộ trình"]
    Content -. "PDF upload, <= 20 MB" .-> File["Files API<br/>xác thực PDF + lưu file"]
    File --> Content
```

**Mô tả luồng:** TRAINER tạo khóa mới hoặc chọn khóa được mình sở hữu; ADMIN có thể quản trị khóa của mọi người. Người biên soạn thêm học phần, bài học và quiz, trong đó PDF được tải qua Files API. Trước khi xuất bản, backend kiểm tra các điều kiện nội dung tương ứng; nếu thiếu, người biên soạn phải bổ sung rồi kiểm tra lại. Khóa đã xuất bản có thể được giao trực tiếp hoặc gắn vào lộ trình.

## 5. Luồng tạo lộ trình và giao đào tạo

```mermaid
flowchart TD
    Start["HR / ADMIN tạo hoặc chọn lộ trình"] --> Compose["Gắn khóa học và sắp thứ tự"]
    Compose --> Validate["Kiểm định cấu trúc lộ trình"]
    Validate --> Valid{"Các khóa học đã xuất bản<br/>và điều kiện quiz cuối đạt?"}
    Valid -- "Không" --> Fix["Hiển thị vấn đề cấu trúc;<br/>sửa lộ trình hoặc nội dung"]
    Fix --> Compose
    Valid -- "Có" --> Choose["Chọn nhân viên / nhóm<br/>phòng ban / cấp bậc + deadline"]
    Choose --> AssignType{"Loại nội dung giao"}
    AssignType -- "Khóa học đơn" --> CourseAssign["HR / TRAINER / ADMIN<br/>POST /enrollments"]
    AssignType -- "Lộ trình" --> PathAssign["HR / ADMIN<br/>POST /assignments/path"]
    CourseAssign --> Resolve["Backend tìm đối tượng phù hợp;<br/>kiểm tra trùng và quyền"]
    PathAssign --> Resolve
    Resolve --> Results["Tạo ghi danh;<br/>báo created / skipped / failed"]
    Results --> Notify["Tạo thông báo giao bài"]
    Notify --> Learner["Học viên thấy khóa/lộ trình,<br/>deadline và tiến độ"]
    Results -. "Lưu người giao, nguồn,<br/>deadline và trạng thái" .-> Enrollment[("CourseEnrollment<br/>hoặc PathEnrollment")]
```

### Đối tượng giao bài

```mermaid
flowchart LR
    User["User"] --> CE["CourseEnrollment"]
    Course["Course"] --> CE
    Assigner["assignedBy: User"] -.-> CE

    User --> PE["PathEnrollment"]
    Path["LearningPath"] --> PE
    Assigner -.-> PE

    Path --> PC["PathCourse<br/>stepOrder"]
    Course --> PC
    Course --> Module["Module"]
    Module --> Lesson["Lesson"]
    Module --> Quiz["Quiz (0..1)"]
```

**Mô tả luồng giao bài:** HR/ADMIN chọn hoặc tạo lộ trình, thêm các khóa học theo thứ tự, rồi yêu cầu backend kiểm định. Sau khi hợp lệ, người giao chọn một hay nhiều nhân viên theo tiêu chí hỗ trợ và đặt deadline. Giao khóa học đơn cho phép TRAINER tham gia; giao lộ trình chỉ dành cho HR/ADMIN. Backend kiểm tra quyền, đối tượng phù hợp và bản ghi trùng, sau đó trả kết quả tạo/bỏ qua và lưu enrollment tương ứng.

**Mô tả sơ đồ đối tượng giao bài:** `CourseEnrollment` nối một người dùng với một khóa học; `PathEnrollment` nối người dùng với lộ trình. Mỗi bản ghi ghi lại hạn, trạng thái, tiến độ, nguồn giao và người giao. `PathCourse` là bảng nối giữa lộ trình và khóa học, đồng thời lưu thứ tự `stepOrder`; các học phần và bài học thuộc cây cấu trúc khóa học.

> Validator hiện tại không bắt buộc mọi lộ trình có đúng 4 học phần và 1 bài thi cuối. Điều kiện số lượng linh hoạt; nội dung cần xuất bản và quiz cuối phải thỏa các điều kiện validator. Quy tắc số lượng cố định còn cần chủ sở hữu nghiệp vụ xác nhận.

## 6. Luồng học tập, mở khóa và hoàn thành quiz

```mermaid
flowchart TD
    Learner["EMPLOYEE mở Học tập của tôi"] --> Assignment["Chọn khóa/lộ trình đã giao"]
    Assignment --> Enrollment{"Đã ghi danh<br/>và còn quyền truy cập?"}
    Enrollment -- "Không" --> NotEnrolled["403 NOT_ENROLLED"]
    Enrollment -- "Có" --> Unlock{"Nội dung đã mở khóa<br/>theo tiến độ và cấu hình?"}
    Unlock -- "Chưa" --> Locked["422 BR02_LOCK_CONSTRAINT<br/>hiển thị lý do khóa"]
    Unlock -- "Đã" --> Study["Mở bài học VIDEO / PDF / MARKDOWN"]
    Study --> Complete["Đánh dấu hoàn thành"]
    Complete --> SaveProgress["POST /progress/update<br/>lưu UserProgress"]
    SaveProgress --> Next{"Còn nội dung cần học<br/>hoặc quiz đã mở?"}
    Next -- "Còn bài học" --> Study
    Next -- "Quiz mở" --> QuizInfo["Đọc quiz; đáp án đúng bị ẩn"]
    Next -- "Hết nội dung" --> CompleteEnrollment["Đối soát điều kiện hoàn tất;<br/>cập nhật ghi danh nếu đạt"]
    QuizInfo --> Limit{"Còn lượt thi<br/>và quiz có thể làm?"}
    Limit -- "Không" --> BlockQuiz["Chặn làm bài<br/>hết lượt / chưa mở khóa"]
    Limit -- "Có" --> Take["Chọn đáp án;<br/>đồng hồ nếu có giới hạn"]
    Take --> Submit["POST /quizzes/:id/submit"]
    Submit --> Grade["Chấm điểm và lưu QuizAttempt"]
    Grade --> Passed{"Điểm >= passingScore?"}
    Passed -- "Có" --> PassedFlow["Đánh dấu đạt;<br/>cập nhật tiến độ và năng lực"]
    Passed -- "Không" --> Suggest["Trả gợi ý bài học liên quan<br/>để ôn tập (BR-03)"]
    PassedFlow --> Update["Cập nhật ghi danh / dashboard;<br/>có thể tạo thông báo kết quả"]
    Suggest --> Update
    Update --> Next
```

**Mô tả luồng:** Học viên chỉ truy cập khóa học mình được giao. Backend kiểm tra enrollment và trạng thái mở khóa trước khi trả nội dung. Khi hoàn thành bài, tiến độ được ghi vào `UserProgress`, sau đó hệ thống xác định nội dung tiếp theo hoặc quiz sẵn sàng làm. Quiz trả câu hỏi nhưng không trả đáp án đúng; khi nộp, backend chấm điểm, ghi lượt thi và kiểm tra số lượt còn lại. Đạt điểm chuẩn cập nhật kết quả học tập/năng lực; chưa đạt thì trả gợi ý bài học liên quan. Khi hết nội dung, hệ thống đối soát điều kiện hoàn thành enrollment.

**Lưu ý:** việc mở khóa tuần tự có cấu hình `STRICT_LESSON_ORDER`; mặc định trong cấu hình backend là `false`. E2E có kiểm thử khóa nội dung theo lộ trình, do đó hành vi triển khai phụ thuộc cấu hình môi trường và dữ liệu ghi danh.

## 7. Luồng HRM mô phỏng và onboarding

```mermaid
flowchart TD
    Source["Dữ liệu nhân viên mock HRM"] --> List["GET /hrm/employees"]
    List --> Sync["POST /hrm/sync-users"]
    Sync --> Match{"Tìm theo employeeCode/email"}
    Match -- "Chưa có" --> Create["Tạo User"]
    Match -- "Đã có" --> Update["Cập nhật hồ sơ,<br/>cấp bậc, phòng ban, trạng thái"]
    Create --> Log["Ghi HrmSyncLog<br/>created/updated/skipped/failed"]
    Update --> Log
    Log --> Position{"Nhân viên là FRESHER<br/>chưa có onboarding path?"}
    Position -- "Có" --> AutoAssign["Gán lộ trình onboarding<br/>theo cấu hình"]
    Position -- "Không" --> Done["Hoàn tất đồng bộ"]
    AutoAssign --> Notify["Tạo thông báo/giao bài"]
    Notify --> Done
    Done --> Status["HR / ADMIN xem Sync Logs<br/>và Training Status"]
```

**Mô tả luồng:** Dữ liệu nhân viên được lấy từ API mock rồi gửi đến API đồng bộ. Backend đối chiếu mã nhân viên/email để tạo mới hoặc cập nhật hồ sơ và ghi log từng kết quả. Người FRESHER chưa có lộ trình có thể được gán onboarding theo cấu hình. HR/ADMIN dùng log đồng bộ để điều tra kết quả và màn hình Training Status để theo dõi tình trạng đào tạo. Đồng bộ HRM hiện không chứng minh kết nối đến một HRM bên ngoài.

**Ghi chú bảo mật/triển khai:** controller hiện bảo vệ endpoint liệt kê nhân viên mock và đồng bộ bằng `ApiKeyGuard`: hệ thống có thể gửi `x-api-key`, hoặc người dùng HR/ADMIN gọi bằng JWT. Cần xác nhận chính sách này trước khi tích hợp HRM thật.

## 8. Luồng nhắc hạn và thông báo

```mermaid
flowchart TD
    Cron["Scheduler theo REMINDER_CRON<br/>(mặc định 08:00, Asia/Ho_Chi_Minh)"] --> Scan["Quét ghi danh và deadline"]
    HRAction["HR / ADMIN chạy thủ công"] --> Scan
    Scan --> Due{"Đến mốc nhắc<br/>D-3 / D-1 / D-0?"}
    Due -- "Có" --> Reminder["Tạo DEADLINE_REMINDER"]
    Due -- "Không" --> Overdue{"Đã quá hạn<br/>và chưa hoàn thành?"}
    Overdue -- "Có" --> Mark["Đánh dấu OVERDUE;<br/>tạo ENROLLMENT_OVERDUE"]
    Overdue -- "Không" --> Finish["Không cần cập nhật"]
    Reminder --> Dedupe["Kiểm tra dedupeKey<br/>để hạn chế gửi trùng"]
    Mark --> Dedupe
    Dedupe --> Inbox["Lưu Notification;<br/>hiển thị unreadCount"]
    Inbox --> Read["Người nhận đánh dấu<br/>đã đọc / đọc tất cả"]
```

**Mô tả luồng:** Scheduler quét enrollment theo cấu hình lịch; HR/ADMIN cũng có thể chủ động chạy quét. Nếu deadline rơi vào mốc nhắc, hệ thống tạo thông báo nhắc hạn; nếu đã quá hạn mà chưa hoàn tất, enrollment được đánh dấu OVERDUE và phát sinh thông báo tương ứng. Khóa chống trùng giúp tránh tạo thông báo lặp. Người nhận xem thông báo trong ứng dụng và có thể đánh dấu đã đọc. Việc gửi email phụ thuộc cấu hình mailer.

## 9. Luồng báo cáo và ma trận năng lực

```mermaid
flowchart LR
    Learning["UserProgress<br/>hoàn thành bài học"] --> Reports["Reports service"]
    Attempts["QuizAttempt<br/>điểm · đạt/không đạt"] --> Reports
    Course["Course.skillName"] --> Reports
    Question["Question.skillName"] --> Reports
    User["User<br/>position · department"] --> Reports

    Reports --> Dashboard["Dashboard theo vai trò"]
    Reports --> Completion["Báo cáo tiến độ,<br/>hoàn thành và quá hạn"]
    Reports --> QuizReport["Báo cáo điểm quiz"]
    Reports --> Matrix["Ma trận năng lực<br/>theo nhân viên và kỹ năng"]
    Matrix --> Personal["EMPLOYEE:<br/>hồ sơ năng lực cá nhân"]
    Matrix --> Org["HR / ADMIN / TRAINER:<br/>lọc theo phạm vi"]
    Org --> Export["Xuất Excel"]
    HR["HR / ADMIN yêu cầu tính lại"] --> Recalc["POST /competency/recalculate"]
    Recalc --> Matrix
```

**Mô tả luồng:** Dịch vụ báo cáo tổng hợp tiến độ bài học, lượt thi, kỹ năng của khóa/câu hỏi và thuộc tính nhân viên như cấp bậc/phòng ban. Từ dữ liệu đó, hệ thống cung cấp dashboard, báo cáo hoàn thành, báo cáo điểm quiz và ma trận năng lực. Học viên chỉ xem hồ sơ cá nhân; báo cáo tổ chức được giới hạn theo vai trò/phạm vi và có thể xuất Excel. HR/ADMIN có thể yêu cầu tính lại ma trận. Sơ đồ không đặc tả công thức tính điểm chi tiết vì cần chủ sở hữu nghiệp vụ xác nhận.

Các ngưỡng năng lực theo cấp bậc hiện có: INTERN 60%, FRESHER 70%, JUNIOR 75%, SENIOR 85%, LEAD 90%. Chi tiết công thức tổng hợp điểm cần được xác nhận nghiệp vụ.

## 10. Sơ đồ đối tượng / quan hệ dữ liệu (22 bảng)

> Xem đầy đủ sơ đồ ERD chi tiết thuộc tính, 9 Enum và danh mục ràng buộc/chỉ mục tại [ERD.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ERD.md).

```mermaid
erDiagram
    ROLE ||--o{ USER : "có"
    USER ||--o{ COURSE : "tạo"
    COURSE ||--o{ MODULE : "gồm"
    MODULE ||--o{ LESSON : "gồm"
    MODULE ||--o| QUIZ : "có tối đa một"
    QUIZ ||--o{ QUESTION : "gồm"
    LESSON o|--o{ QUESTION : "bài học liên quan"
    QUIZ ||--o{ QUIZ_ATTEMPT : "được làm"
    USER ||--o{ COURSE_ENROLLMENT : "được giao khóa"
    COURSE ||--o{ COURSE_ENROLLMENT : "được giao"
    USER ||--o{ PATH_ENROLLMENT : "được giao lộ trình"
    LEARNING_PATH ||--o{ PATH_ENROLLMENT : "được giao"
    USER ||--o{ USER_PROGRESS : "có tiến độ"
    LESSON ||--o{ USER_PROGRESS : "được theo dõi"
    LEARNING_PATH ||--o{ PATH_COURSE : "chứa"
    COURSE ||--o{ PATH_COURSE : "thuộc lộ trình"
    USER ||--o{ COMPETENCY_MATRIX : "có năng lực"
    USER ||--o{ NOTIFICATION : "nhận"
    USER ||--o{ FILE : "tải lên"
    FILE o|--o{ LESSON : "được dùng"
    LESSON ||--o{ DOCUMENT_CHUNK : "nhúng vector RAG"
    USER ||--o{ AI_CHAT_SESSION : "tạo phiên AI"
    AI_CHAT_SESSION ||--o{ AI_CHAT_MESSAGE : "gồm tin nhắn"
```

**Cách đọc cardinality:** `||` biểu thị đúng một; `o|` biểu thị không hoặc một; `o{` biểu thị không hoặc nhiều. Ví dụ, một khóa học có thể có nhiều học phần, một học phần có thể có tối đa một quiz, và một nhân viên có thể có nhiều enrollment. `PathCourse` thể hiện quan hệ nhiều-nhiều giữa `LearningPath` và `Course`; `stepOrder` xác định vị trí khóa học trong lộ trình.

### Mô tả các đối tượng cốt lõi

| Đối tượng | Vai trò trong hệ thống |
|---|---|
| `Role`, `User` | Danh tính, quyền, vị trí, phòng ban và trạng thái nhân sự. |
| `Course`, `Module`, `Lesson`, `File` | Cấu trúc khóa học và học liệu; PDF được lưu ngoài DB, metadata được lưu trong bảng File. |
| `Quiz`, `Question`, `QuizAttempt` | Cấu hình đề thi, câu hỏi và kết quả từng lượt làm bài. |
| `LearningPath`, `PathCourse` | Lộ trình và các khóa học được sắp thứ tự bằng `stepOrder`. |
| `CourseEnrollment`, `PathEnrollment` | Giao khóa/lộ trình cho một người, kèm deadline, trạng thái, tiến độ, nguồn và người giao. |
| `UserProgress` | Trạng thái hoàn thành bài học của từng người. |
| `CompetencyMatrix` | Điểm năng lực theo người dùng và tên kỹ năng. |
| `Notification` | Thông báo theo người dùng; hỗ trợ liên kết đối tượng và chống trùng. |
| `HrmSyncLog` | Payload và kết quả từng bản ghi đồng bộ HRM. |
| `DocumentChunk`, `AiChatSession`, `AiChatMessage` | Phân hệ AI Tutor (RAG): đoạn học liệu nhúng `pgvector(768)`, phiên hội thoại và tin nhắn kèm trích dẫn nguồn. |

**Giới hạn mô hình:** trong Prisma schema hiện tại, `QuizAttempt.userId`, các trường tham chiếu trên `HrmSyncLog`, `DocumentChunk.courseId`/`moduleId` và `AiChatSession.courseId`/`lessonId` là dữ liệu định danh nhưng không khai báo quan hệ Prisma/FK cứng. Vì vậy sơ đồ không nối quan hệ DB trực tiếp từ `User` tới `QuizAttempt`, dù `userId` dùng để gắn lượt thi với học viên ở tầng nghiệp vụ. Sơ đồ chỉ vẽ quan hệ có khai báo trong Prisma; xem chi tiết tại [ERD.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ERD.md).

## 11. Nguồn đối chiếu

- [Business Process / BPMN](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-PROCESS.md)
- [API Reference](./API-REFERENCE.md)
- [Use Case](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md): mô tả tác nhân, luồng chức năng và đối tượng nghiệp vụ.
- [SRS dự án](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md)
- [API guide](../../backend/guideAPI.md)
- [Prisma schema](../../backend/prisma/schema.prisma)
- [Frontend RBAC](../../frontend/src/lib/rbac.ts)
- [Kiểm thử E2E hồi quy](../../e2e/tests/week5-regression.spec.ts)
- [Docker Compose local](../../docker-compose.yml)
- [Docker Compose staging](../../docker-compose.staging.yml)
