# Sơ đồ tổng quan và luồng nghiệp vụ Corporate LMS

> Các sơ đồ mô tả luồng và đối tượng theo repository hiện tại (đồng bộ ngày `02/01/2027`, nhánh `develop` sau PR #101–#131, commit `9489640`), không phải thiết kế tương lai. Mã nguồn là căn cứ khi tài liệu thiết kế và hành vi triển khai khác nhau. Mermaid có thể xem trực tiếp trên GitHub hoặc trong Markdown preview của VS Code.

## 1. Sơ đồ tổng quan hệ thống

```mermaid
flowchart LR
    subgraph Actors["Người dùng"]
        EMP["EMPLOYEE - Học viên"]
        TR["TRAINER - Giảng viên"]
        HR["HR - Nhân sự và đào tạo"]
        ADM["ADMIN - Quản trị"]
    end

    subgraph Client["Tầng giao diện"]
        Browser["Trình duyệt"]
        FE["Next.js Web App - Dashboard, học tập, quản trị"]
    end

    subgraph Edge["Cổng truy cập (Azure Staging)"]
        Caddy["Caddy v2 (HTTPS / TLS termination)"]
        NG["Nginx Reverse Proxy (127.0.0.1:8080, X-Forwarded-Proto)"]
    end

    subgraph Server["Backend NestJS - REST /api/v1 (16 controllers, 91 endpoints)"]
        Guards["Rate limit -> JWT -> đổi mật khẩu bắt buộc -> RBAC"]
        API["API modules"]
        Auth["Auth, Users, Departments"]
        Learning["Courses, Modules, Lessons, Paths, Enrollments, Progress"]
        Assessment["Quizzes, Questions, Competency, Reports"]
        AIRag["AI Tutor (RAG) - Embedding, Chat"]
        Ops["Notifications, HRM, Files, Health"]
        HRMMock["Mock HRM endpoints"]
    end

    subgraph Data["Tầng dữ liệu và lưu trữ"]
        PG[("PostgreSQL 16 + pgvector (24 bảng: departments, quiz_sessions, auth_sessions, user_audit_logs, vector chunks)")]
        Redis[("Redis (cache v6, login lockout, AI rate limit)")]
        Uploads[("Volume lưu PDF")]
        SMTP["SMTP / email (nếu cấu hình)"]
        Gemini["Google Gemini API (embedding và chat)"]
    end

    EMP --> Browser
    TR --> Browser
    HR --> Browser
    ADM --> Browser
    Browser --> FE
    FE -->|"HTTPS / JSON + Bearer JWT"| Caddy
    Caddy -->|"HTTP nội bộ"| NG
    NG -->|"Staging (TRUST_PROXY_HOPS=2)"| API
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

**Ghi chú:** Local Docker Compose công bố frontend cổng 3001 và backend cổng 3000 (`TRUST_PROXY_HOPS=0`). Docker Staging cục bộ đưa frontend và API qua Nginx cổng 8080 (`TRUST_PROXY_HOPS=1`). Trên Azure VM Staging, Caddy v2 chịu trách nhiệm TLS/HTTPS rồi chuyển vào Nginx ở `127.0.0.1:8080` (`TRUST_PROXY_HOPS=2`, `nginx.conf` ánh xạ `$http_x_forwarded_proto`). Mock HRM hiện là một phân hệ API trong backend, không phải hệ thống HRM bên ngoài đã tích hợp.

**Mô tả sơ đồ:** Người dùng thao tác trong trình duyệt thông qua ứng dụng Next.js. Ứng dụng gọi REST API của NestJS; trên staging, Nginx nhận request và chuyển tiếp đến các dịch vụ phía sau. Backend áp dụng các lớp kiểm soát truy cập trước khi chuyển request đến phân hệ nghiệp vụ. PostgreSQL lưu dữ liệu chính, Redis phục vụ cache, còn file PDF được lưu qua vùng lưu trữ của ứng dụng. Luồng local phát triển có thể gọi API trực tiếp, không đi qua Nginx.

## 2. Sơ đồ vai trò và nhóm chức năng

```mermaid
flowchart LR
    EMP["EMPLOYEE"] --> Learn["Học nội dung được giao, xem lộ trình và tiến độ, làm quiz, xem năng lực cá nhân, hỏi đáp AI Tutor (RAG)"]
    EMP --> Self["Hồ sơ cá nhân, Thông báo"]

    TR["TRAINER"] --> Author["Soạn khóa học mình sở hữu (học phần, bài học, quiz, phiên bản đề)"]
    TR --> AssignCourse["Giao và gia hạn khóa học trong phạm vi"]
    TR --> TrainerReports["Báo cáo và Ma trận năng lực theo phạm vi"]
    TR --> Self

    HR["HR"] --> Paths["Quản lý lộ trình và kiểm định cấu trúc"]
    HR --> AssignAll["Giao và gia hạn khóa học, lộ trình"]
    HR --> Ops["Theo dõi ghi danh, báo cáo, ma trận năng lực"]
    HR --> HrmOps["Đồng bộ nhân sự HRM, log, trạng thái đào tạo"]
    HR --> Self

    ADM["ADMIN"] --> All["Quản trị toàn hệ thống (nội dung, lộ trình, ghi danh)"]
    ADM --> Users["Quản lý người dùng, phòng ban, nhật ký quản trị (35 hành động)"]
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
    Login --> Valid{"Thông tin hợp lệ, tài khoản đang hoạt động?"}
    Valid -- "Không" --> LoginErr["Trả lỗi xác thực"]
    Valid -- "Có" --> Token["Tạo AuthSession (8h) + set cookie lms_refresh; cấp JWT Access Token (45m) + hồ sơ + vai trò"]
    Token --> Must{"mustChangePassword?"}
    Must -- "Có" --> Change["Chỉ cho phép luồng đổi mật khẩu"]
    Change --> ChangeOk{"Mật khẩu hiện tại đúng và mật khẩu mới đạt chính sách?"}
    ChangeOk -- "Không" --> Change
    ChangeOk -- "Có" --> Revoke["Tăng tokenVersion và xóa toàn bộ auth_sessions; xóa cookie lms_refresh"]
    Revoke --> ReLogin["Đăng nhập lại bằng mật khẩu mới"]
    Must -- "Không" --> Request["Frontend gọi API kèm Bearer JWT"]
    ReLogin --> Request
    Request --> Throttle["Kiểm tra giới hạn tốc độ"]
    Throttle --> Jwt{"JWT hợp lệ?"}
    Jwt -- "Không" --> E401["401 AUTH_UNAUTHORIZED"]
    Jwt -- "Có" --> PasswordGate{"Đã hoàn thành đổi mật khẩu bắt buộc?"}
    PasswordGate -- "Không" --> E403["403 AUTH_MUST_CHANGE_PASSWORD"]
    PasswordGate -- "Có" --> Role{"Vai trò được phép thực hiện API?"}
    Role -- "Không" --> Forbidden["403 AUTH_FORBIDDEN"]
    Role -- "Có" --> Handler["Thực thi nghiệp vụ"]
    Handler --> Logout["POST /auth/logout thu hồi phiên/token"]
```

**Mô tả luồng:** Người dùng xác thực bằng email và mật khẩu. Nếu tài khoản yêu cầu đổi mật khẩu lần đầu, hệ thống đưa người dùng qua luồng đổi mật khẩu trước khi sử dụng các API được bảo vệ. Với mỗi request tiếp theo, backend lần lượt kiểm tra giới hạn tốc độ, JWT, trạng thái đổi mật khẩu bắt buộc và quyền vai trò. Request không đạt điều kiện bị từ chối bằng lỗi phù hợp; request hợp lệ mới được chuyển đến xử lý nghiệp vụ. Đổi mật khẩu (hoặc đổi vai trò, khóa tài khoản) làm tăng `tokenVersion` và thu hồi toàn bộ phiên của tài khoản; còn đăng xuất (`POST /auth/logout`) chỉ xóa bản ghi `auth_sessions` của phiên trình duyệt hiện tại và xóa cookie `lms_refresh` để cô lập phiên giữa các trình duyệt.

## 4. Luồng biên soạn và xuất bản khóa học

```mermaid
flowchart TD
    Author["TRAINER hoặc ADMIN"] --> Create["Tạo khóa mới (chọn skillName trong 4 nhóm chuẩn) hoặc chọn khóa cần biên soạn"]
    Create --> Ownership{"ADMIN hoặc TRAINER sở hữu khóa?"}
    Ownership -- "Không" --> Deny["Từ chối thao tác"]
    Ownership -- "Có" --> Structure["Thêm học phần"]
    Structure --> Content["Thêm và sắp xếp bài học (VIDEO, PDF, MARKDOWN)"]
    Content --> Quiz["Tạo quiz cho học phần và thêm câu hỏi trắc nghiệm"]
    Quiz --> PublishCheck{"Đủ điều kiện xuất bản? (Khóa có module/lesson; quiz có câu hỏi active)"}
    PublishCheck -- "Chưa đủ" --> Fix["Báo lỗi điều kiện; bổ sung nội dung"]
    Fix --> PublishCheck
    PublishCheck -- "Đủ" --> Publish["Xuất bản khóa học hoặc quiz"]
    Publish --> Available["Khóa học sẵn sàng để giao hoặc thêm vào lộ trình"]
    Content -. "PDF upload, <= 20 MB" .-> File["Files API xác thực PDF và lưu file"]
    File --> Content
```

**Mô tả luồng:** TRAINER tạo khóa mới hoặc chọn khóa được mình sở hữu; ADMIN có thể quản trị khóa của mọi người. Người biên soạn thêm học phần, bài học và quiz, trong đó PDF được tải qua Files API. Trước khi xuất bản, backend kiểm tra các điều kiện nội dung tương ứng; nếu thiếu, người biên soạn phải bổ sung rồi kiểm tra lại. Khóa đã xuất bản có thể được giao trực tiếp hoặc gắn vào lộ trình.

## 5. Luồng tạo lộ trình và giao đào tạo

```mermaid
flowchart TD
    Start["HR / ADMIN tạo hoặc chọn lộ trình"] --> Compose["Gắn khóa học và sắp thứ tự"]
    Compose --> Validate["Kiểm định cấu trúc lộ trình"]
    Validate --> Valid{"Các khóa học đã xuất bản và điều kiện quiz cuối đạt?"}
    Valid -- "Không" --> Fix["Hiển thị vấn đề cấu trúc; sửa lộ trình hoặc nội dung"]
    Fix --> Compose
    Valid -- "Có" --> Choose["Chọn nhân viên / nhóm / phòng ban / cấp bậc + deadline"]
    Choose --> AssignType{"Loại nội dung giao"}
    AssignType -- "Khóa học đơn" --> CourseAssign["HR / TRAINER / ADMIN gọi POST /enrollments"]
    AssignType -- "Lộ trình" --> PathAssign["HR / ADMIN gọi POST /assignments/path"]
    CourseAssign --> Resolve["Backend tìm đối tượng phù hợp; kiểm tra trùng và quyền"]
    PathAssign --> Resolve
    Resolve --> Results["Tạo ghi danh; báo created / skipped / failed"]
    Results --> Notify["Tạo thông báo giao bài"]
    Notify --> Learner["Học viên thấy khóa/lộ trình, deadline và tiến độ"]
    Results -. "Lưu người giao, nguồn, deadline và trạng thái" .-> Enrollment[("CourseEnrollment hoặc PathEnrollment")]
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

    Path --> PC["PathCourse (stepOrder)"]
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
    Learner["EMPLOYEE mở Học tập của tôi"] --> Assignment["Chọn khóa hoặc lộ trình đã giao"]
    Assignment --> Enrollment{"Đã ghi danh và còn quyền truy cập?"}
    Enrollment -- "Không" --> NotEnrolled["403 NOT_ENROLLED"]
    Enrollment -- "Có" --> Unlock{"Nội dung đã mở khóa theo BR-02?"}
    Unlock -- "Chưa" --> Locked["422 BR02_LOCK_CONSTRAINT hiển thị lý do khóa"]
    Unlock -- "Đã" --> Study["Mở bài học VIDEO / PDF / MARKDOWN"]
    Study --> Complete["Đánh dấu hoàn thành"]
    Complete --> SaveProgress["POST /progress/update lưu UserProgress"]
    SaveProgress --> Next{"Còn nội dung cần học hoặc quiz đã mở?"}
    Next -- "Còn bài học" --> Study
    Next -- "Quiz mở" --> QuizInfo["GET /quizzes/:id xem questionCount và lịch sử (chưa trả câu hỏi trước khi bắt đầu)"]
    Next -- "Hết nội dung" --> CompleteEnrollment["Đối soát điều kiện hoàn tất, cập nhật ghi danh nếu đạt"]
    QuizInfo --> Limit{"Còn lượt thi và quiz có thể làm?"}
    Limit -- "Không" --> BlockQuiz["Chặn làm bài (hết lượt hoặc chưa mở khóa)"]
    Limit -- "Có" --> StartQuiz["POST /quizzes/:id/start tạo hoặc khôi phục QuizSession (trộn câu hỏi nếu shuffleQuestions=true)"]
    StartQuiz --> Snapshot["Trả attemptId và QuizSnapshot đóng băng (ẩn correctAnswer, giữ nguyên thứ tự khi F5)"]
    Snapshot --> Take["Chọn đáp án và theo dõi đồng hồ từ expiresAt"]
    Take --> Submit["POST /quizzes/:id/submit với attemptId và answers (idempotent)"]
    Submit --> ExpiredCheck{"Quá hạn expiresAt + 15 giây trễ mạng?"}
    ExpiredCheck -- "Có" --> RecordExpired["Lưu QuizAttempt EXPIRED (0%, trả 422)"]
    ExpiredCheck -- "Không" --> Grade["Chấm từ QuizSession.snapshot, tính versionId theo UUID v7, lưu QuizAttempt"]
    Grade --> Passed{"Điểm >= passingScore?"}
    Passed -- "Có" --> PassedFlow["Đánh dấu đạt, cập nhật tiến độ và ma trận năng lực"]
    Passed -- "Không" --> Suggest["Trả gợi ý bài học liên quan để ôn tập (BR-03)"]
    PassedFlow --> Update["Cập nhật ghi danh, dashboard và tạo thông báo kết quả"]
    Suggest --> Update
    RecordExpired --> Update
    Update --> Next
```

**Mô tả luồng:** Học viên chỉ truy cập khóa học mình được giao. Backend kiểm tra enrollment và trạng thái mở khóa trước khi trả nội dung. Khi hoàn thành bài, tiến độ được ghi vào `UserProgress`, sau đó hệ thống xác định nội dung tiếp theo hoặc quiz sẵn sàng làm.

**Phiên thi bền vững, trộn câu hỏi và đóng băng phiên bản đề (`QuizSession` & `QuizSnapshot`):** Khi `EMPLOYEE` mở trang đề thi trước khi bắt đầu phiên, `GET /quizzes/:id` chỉ trả thông tin đề, `questionCount`, lịch sử lượt thi và `questions: []`. Khi bắt đầu làm bài, `POST /quizzes/:id/start` khởi tạo hoặc khôi phục bản ghi `QuizSession` trên PostgreSQL kèm mốc `expiresAt` và bản chụp `QuizSnapshot` bất biến (ẩn `correctAnswer`), trả về `attemptId`. Nếu `shuffleQuestions = true` (mặc định từ PR #124), hệ thống trộn thứ tự câu hỏi một lần bằng Fisher–Yates khi tạo phiên mới (giữ nguyên thứ tự các phương án `options`, giữ nguyên thứ tự câu khi F5/tiếp tục phiên, thay đổi cài đặt chỉ áp dụng cho lượt mới). Khi nộp bài qua `POST /quizzes/:id/submit`, backend yêu cầu `{ attemptId, answers }` và đảm bảo idempotent theo `idempotencyKey = attemptId`, chấm điểm trực tiếp từ `QuizSession.snapshot`, tính mã băm SHA-256 `versionId` trên `versionSnapshot` đã sắp lại theo thứ tự biên soạn UUID v7 (do đó việc trộn câu không tạo phiên bản đề mới) và lưu `quizSnapshot`, `totalQuestions`, `correctCount` vào `QuizAttempt`. Nếu nộp vượt quá `expiresAt` kèm 15 giây trễ mạng, lượt thi bị ghi nhận `EXPIRED` (`0%`, `422`). Để bảo toàn lịch sử thi, `DELETE /quizzes/:id` chặn cả `ADMIN` lẫn `TRAINER` (`422`) khi đề đã có lượt thi hoặc phiên thi đang mở (hướng dẫn hủy xuất bản thay thế); `DELETE /questions/:id` thực hiện xóa mềm (`deletedAt`, `isActive: false`); giảng viên chủ khóa và `ADMIN` có thể tra cứu lịch sử phiên bản đề qua `GET /quizzes/:id/versions` và `GET /quizzes/:id/versions/:versionId` (trả theo thứ tự biên soạn UUID v7). Khi sửa cấu hình đề qua `PUT /quizzes/:id`, backend hỗ trợ trường `expected` khóa lạc quan (`409 CONFLICT` nếu giá trị gốc đã thay đổi đồng thời) và ghi nhận thêm `shuffleQuestions` vào nhật ký `QUIZ_SETTINGS_CHANGE`.

**Quy tắc mở khóa và tính bài học bắt buộc (`requiredLessons`):** Hàm `requiredLessons(lessons, hasPublishedQuiz)` trong `unlock-engine.ts` được dùng thống nhất trên `unlock-engine`, `courses`, `enrollments` và `learning-paths`: nếu một học phần không có quiz xuất bản và tất cả bài học trong học phần đều đánh dấu tùy chọn (`isRequired = false`), toàn bộ bài học trong học phần đó vẫn được tính vào tiến độ và điều kiện mở khóa để học phần không tự hoàn thành khống ở mức 0%. Cấu hình `STRICT_LESSON_ORDER` mặc định là `false`.

## 7. Luồng HRM mô phỏng và onboarding

```mermaid
flowchart TD
    Source["Dữ liệu nhân viên mock HRM"] --> List["GET /hrm/employees"]
    List --> Sync["POST /hrm/sync-users"]
    Sync --> DeletedCheck{"Email trùng tài khoản đã xóa mềm?"}
    DeletedCheck -- "Có" --> FailDeleted["Ghi HrmSyncLog FAILED"]
    DeletedCheck -- "Không" --> ResignedCheck{"employmentStatus = RESIGNED?"}
    ResignedCheck -- "Có" --> Deactivate["Khóa tài khoản isActive=false, thu hồi phiên, ghi log"]
    ResignedCheck -- "Không" --> DeptCheck{"Phòng ban có trong danh mục departments?"}
    DeptCheck -- "Không" --> FailDept["Từ chối bản ghi, ghi HrmSyncLog FAILED"]
    DeptCheck -- "Có" --> Match{"Tìm User theo email"}
    Match -- "Chưa có" --> Create["Tạo User (mustChangePassword=true) và gán lộ trình theo PositionLevel"]
    Match -- "Đã có" --> LockedCheck{"Tài khoản đang bị khóa (isActive=false)?"}
    LockedCheck -- "Có" --> KeepLocked["Cập nhật hồ sơ, giữ nguyên isActive=false và bỏ qua gán lộ trình"]
    LockedCheck -- "Không" --> Update["Cập nhật hồ sơ, phòng ban, cấp bậc và gán lộ trình phù hợp"]
    Create --> Log["Ghi HrmSyncLog (INITIATED)"]
    KeepLocked --> Log
    Update --> Log
    Deactivate --> Status["HR / ADMIN xem Sync Logs và Training Status"]
    FailDeleted --> Status
    FailDept --> Status
    Log --> Status
```

**Mô tả luồng:** Dữ liệu nhân viên được lấy từ API mock rồi gửi đến `POST /hrm/sync-users`. Backend kiểm tra phòng ban phải tồn tại trong danh mục chuẩn `departments` (từ chối `FAILED` nếu không khớp), đồng thời từ chối mọi tài khoản đã xóa mềm (`FAILED`). Với tài khoản đang tồn tại nhưng bị khóa thủ công (`isActive = false`), đồng bộ giữ nguyên trạng thái khóa, không tự mở khóa và bỏ qua việc gán lộ trình tự động. Với nhân sự mới hoặc nhân sự đang hoạt động có đổi vị trí, hệ thống tạo/cập nhật hồ sơ, gán lộ trình phù hợp và ghi `HrmSyncLog`.

**Ghi chú bảo mật/triển khai:** controller hiện bảo vệ endpoint liệt kê nhân viên mock và đồng bộ bằng `ApiKeyGuard`: hệ thống có thể gửi `x-api-key`, hoặc người dùng HR/ADMIN gọi bằng JWT. Cần xác nhận chính sách này trước khi tích hợp HRM thật.

## 8. Luồng nhắc hạn và thông báo

```mermaid
flowchart TD
    Cron["Scheduler @Cron('0 8 * * *', Asia/Ho_Chi_Minh) chạy 08:00 hằng ngày"] --> Scan["Quét ghi danh và deadline"]
    HRAction["HR / ADMIN chạy thủ công"] --> Scan
    Scan --> Due{"Đến mốc nhắc D-3 / D-1 / D-0?"}
    Due -- "Có" --> Reminder["Tạo DEADLINE_REMINDER"]
    Due -- "Không" --> Overdue{"Đã quá hạn và chưa hoàn thành?"}
    Overdue -- "Có" --> Mark["Đánh dấu OVERDUE; tạo ENROLLMENT_OVERDUE"]
    Overdue -- "Không" --> Finish["Không cần cập nhật"]
    Reminder --> Dedupe["Kiểm tra dedupeKey để hạn chế gửi trùng"]
    Mark --> Dedupe
    Dedupe --> Inbox["Lưu Notification; hiển thị unreadCount"]
    Inbox --> Read["Người nhận đánh dấu đã đọc hoặc đọc tất cả"]
```

**Mô tả luồng:** Scheduler quét enrollment theo cấu hình lịch; HR/ADMIN cũng có thể chủ động chạy quét. Nếu deadline rơi vào mốc nhắc, hệ thống tạo thông báo nhắc hạn; nếu đã quá hạn mà chưa hoàn tất, enrollment được đánh dấu OVERDUE và phát sinh thông báo tương ứng. Khóa chống trùng giúp tránh tạo thông báo lặp. Người nhận xem thông báo trong ứng dụng và có thể đánh dấu đã đọc. Việc gửi email phụ thuộc cấu hình mailer.

## 9. Luồng báo cáo và ma trận năng lực

```mermaid
flowchart LR
    Learning["UserProgress (hoàn thành bài học)"] --> Reports["Reports service"]
    Attempts["QuizAttempt (điểm, đạt/không đạt, bỏ qua EXPIRED)"] --> Reports
    Course["Course.skillName (4 nhóm chuẩn)"] --> Reports
    User["User (EMPLOYEE hoạt động, position, department)"] --> Reports

    Reports --> Dashboard["Dashboard theo vai trò (cache v6, roster, monthlyAttempts)"]
    Reports --> Completion["Báo cáo tiến độ, hoàn thành và quá hạn"]
    Reports --> QuizReport["Báo cáo điểm quiz"]
    Reports --> Matrix["Ma trận năng lực theo 4 nhóm kỹ năng chuẩn"]
    Matrix --> Personal["EMPLOYEE: hồ sơ năng lực cá nhân"]
    Matrix --> Org["HR / ADMIN / TRAINER: lọc theo phạm vi"]
    Org --> Export["Xuất Excel"]
    HR["HR / ADMIN yêu cầu tính lại"] --> Recalc["POST /competency/recalculate"]
    Recalc --> Matrix
```

**Mô tả luồng:** Dịch vụ báo cáo tổng hợp tiến độ bài học, lượt thi (bỏ qua lượt `EXPIRED`), nhóm kỹ năng chuẩn của khóa học và thuộc tính nhân viên (`EMPLOYEE` đang hoạt động). `GET /api/v1/reports/dashboard` (cache `v6`) cung cấp số liệu theo vai trò; giao diện quản trị bổ sung `roster` (khớp ghi danh đang hoạt động) và `monthlyAttempts` (lượt thi đạt/chưa đạt theo từng tháng giờ Việt Nam UTC+7) phục vụ 5 biểu đồ tương tác và bộ lọc Năm/Quý. Ma trận năng lực chuẩn hóa trên đúng 4 nhóm kỹ năng cố định (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), lấy điểm cao nhất của mỗi bài quiz và tính trung bình cộng trong từng nhóm kỹ năng; với `TRAINER`, dữ liệu được giới hạn đồng thời theo học viên thuộc lớp phụ trách và bài quiz trong khóa học của chính giảng viên đó.

Các ngưỡng năng lực theo cấp bậc hiện có: INTERN 60%, FRESHER 70%, JUNIOR 75%, SENIOR 85%, LEAD 90%.

## 10. Luồng quản trị phòng ban, gia hạn hàng loạt và nhật ký hệ thống

### 10.1 Quản trị danh mục phòng ban và chuyển nhân sự

```mermaid
flowchart TD
    Admin["ADMIN thao tác tại /users"] --> Action{"Thao tác phòng ban"}
    Action -- "Tạo mới" --> CreateDept["POST /users/departments kiểm tra tên duy nhất không phân biệt hoa thường"]
    CreateDept --> AuditDept1["Ghi UserAuditLog DEPARTMENT_CREATE"]
    Action -- "Đổi tên" --> RenameDept["PATCH /users/departments/:id cập nhật bảng departments"]
    RenameDept --> Cascade["PostgreSQL FK ON UPDATE CASCADE đồng bộ sang User.department"]
    Cascade --> AuditDept2["Ghi UserAuditLog DEPARTMENT_RENAME"]
    Action -- "Chuyển nhân sự" --> Transfer["POST /users/departments/:id/transfer trong giao dịch Serializable"]
    Transfer --> CountCheck{"Số tài khoản khớp expectedCount?"}
    CountCheck -- "Không" --> Err409["409 CONFLICT dữ liệu đã thay đổi"]
    CountCheck -- "Có" --> UpdateUsers["Cập nhật department cho ALL hoặc SELECTED (userIds)"]
    UpdateUsers --> AuditTransfer["Ghi UserAuditLog PROFILE_UPDATE cho từng tài khoản"]
    Action -- "Xóa phòng ban" --> DeleteCheck{"Còn tài khoản chưa xóa mềm?"}
    DeleteCheck -- "Có" --> ErrDelete409["409 CONFLICT từ chối xóa"]
    DeleteCheck -- "Không" --> DeleteDept["DELETE /users/departments/:id và ghi DEPARTMENT_DELETE"]
```

**Mô tả luồng:** Bảng `departments` đóng vai trò danh mục phòng ban chuẩn hóa liên kết tới `users.department` qua ràng buộc khóa ngoại `users_department_fkey` (`ON UPDATE CASCADE`, `ON DELETE RESTRICT`). Việc đổi tên phòng ban tự động lan truyền đến mọi tài khoản liên kết; thao tác chuyển nhân sự chạy trong giao dịch `Serializable` có kiểm tra `expectedCount` để chống tranh chấp ghi đồng thời; việc xóa phòng ban bị chặn với mã `409` nếu còn bất kỳ tài khoản chưa xóa mềm nào.

### 10.2 Gia hạn hạn chót hàng loạt đa chương trình

```mermaid
flowchart TD
    Staff["HR / ADMIN / TRAINER chọn ghi danh cần gia hạn"] --> Call["POST /enrollments/extend (COURSE, PATH hoặc MIXED)"]
    Call --> ScopeCheck{"TRAINER gia hạn mục PATH hoặc ngoài phạm vi?"}
    ScopeCheck -- "Có" --> Err403["403 AUTH_FORBIDDEN"]
    ScopeCheck -- "Không" --> LockCheck{"previousDeadline khớp bản ghi hiện tại?"}
    LockCheck -- "Không" --> ErrLock409["409 CONFLICT dữ liệu đã bị sửa bởi người khác"]
    LockCheck -- "Có" --> Atomic["Giao dịch nguyên tử: cập nhật deadline, đưa OVERDUE về IN_PROGRESS"]
    Atomic --> ClearRem["Xóa khóa nhắc hạn cũ reminder:<id>:*"]
    ClearRem --> NotifyExt["Tạo Notification DEADLINE_REMINDER (extension:<type>:<id>:<iso>)"]
    NotifyExt --> AuditExt["Ghi UserAuditLog DEADLINE_CHANGE kèm snapshot enrollment"]
```

**Mô tả luồng:** `POST /api/v1/enrollments/extend` cho phép gia hạn đồng thời nhiều ghi danh thuộc một khóa học (`COURSE`), một lộ trình (`PATH`) hoặc hỗn hợp nhiều chương trình (`MIXED`) trong một giao dịch nguyên tử. Mọi mục gia hạn (cả `PUT /enrollments/:id` và `POST /enrollments/extend`) hỗ trợ khóa lạc quan `previousDeadline` (`409` khi lệch), đưa bản ghi `OVERDUE` về `IN_PROGRESS`, xóa dấu nhắc hạn cũ, gửi thông báo gia hạn cho học viên và ghi nhật ký `DEADLINE_CHANGE`.

### 10.3 Nhật ký quản trị hệ thống mở rộng (35 hành động)

Bảng `user_audit_logs` được mở rộng từ 6 lên **35 giá trị `UserAuditAction`** ghi nhận trong cùng giao dịch trên 7 service quản trị (`targetEmail` cho phép `null` đối với tài nguyên quản trị phi tài khoản; cột `enrollment` JSONB lưu bản chụp mã/tiêu đề chương trình khi ghi danh, gia hạn hoặc hủy ghi danh):

| Nhóm quản trị | Số lượng | Các hành động `UserAuditAction` |
|---|---|---|
| Tài khoản | 6 | `CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE` |
| Ghi danh | 3 | `ENROLL`, `DEADLINE_CHANGE`, `UNENROLL` |
| Phòng ban | 3 | `DEPARTMENT_CREATE`, `DEPARTMENT_RENAME`, `DEPARTMENT_DELETE` |
| Khóa học và học liệu | 8 | `COURSE_CREATE`, `COURSE_SKILL_CHANGE`, `COURSE_PUBLISH`, `COURSE_UNPUBLISH`, `COURSE_DELETE`, `MODULE_DELETE`, `LESSON_DELETE`, `LESSON_CONTENT_CHANGE` |
| Đề kiểm tra | 9 | `QUIZ_CREATE`, `QUIZ_DELETE`, `QUIZ_PUBLISH`, `QUIZ_UNPUBLISH`, `QUIZ_SETTINGS_CHANGE`, `QUESTION_CREATE`, `QUESTION_UPDATE`, `QUESTION_DELETE`, `QUESTIONS_IMPORT` |
| Lộ trình | 6 | `PATH_CREATE`, `PATH_UPDATE`, `PATH_ARCHIVE`, `PATH_COURSE_ADD`, `PATH_COURSE_REMOVE`, `PATH_REORDER` |

## 11. Sơ đồ đối tượng / quan hệ dữ liệu (24 bảng)

> Xem đầy đủ sơ đồ ERD chi tiết thuộc tính, 10 Enum và danh mục ràng buộc/chỉ mục (11 migrations) tại [ERD.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ERD.md).

```mermaid
erDiagram
    ROLE ||--o{ USER : "có"
    DEPARTMENT o|--o{ USER : "quản lý phòng ban"
    USER ||--o{ AUTH_SESSION : "có phiên đăng nhập"
    USER ||--o{ COURSE : "tạo"
    COURSE ||--o{ MODULE : "gồm"
    MODULE ||--o{ LESSON : "gồm"
    MODULE ||--o| QUIZ : "có tối đa một"
    QUIZ ||--o{ QUESTION : "gồm"
    LESSON o|--o{ QUESTION : "bài học liên quan"
    QUIZ ||--o{ QUIZ_SESSION : "có phiên đang thi"
    USER ||--o{ QUIZ_SESSION : "đang làm bài"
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

### Mô tả các đối tượng cốt lõi (24 bảng)

| Đối tượng | Vai trò trong hệ thống |
|---|---|
| `Role`, `Department`, `User` | Danh tính, quyền, vị trí, danh mục phòng ban chuẩn hóa (`ON UPDATE CASCADE`, `ON DELETE RESTRICT`) và trạng thái nhân sự. |
| `AuthSession`, `UserAuditLog` | Phiên đăng nhập trình duyệt 8 giờ trên PostgreSQL và nhật ký quản trị bất biến cho 35 hành động `UserAuditAction` (kèm `enrollment` JSONB). |
| `Course`, `Module`, `Lesson`, `File` | Cấu trúc khóa học (4 nhóm kỹ năng chuẩn) và học liệu; PDF được lưu ngoài DB, metadata lưu trong bảng `File`. |
| `Quiz`, `Question`, `QuizSession`, `QuizAttempt` | Cấu hình đề thi (gồm cờ `shuffleQuestions`), câu hỏi xóa mềm, phiên thi bền vững lưu `snapshot` trên PostgreSQL và kết quả lượt thi lưu `quizSnapshot`, `versionId` (SHA-256 theo thứ tự biên soạn UUID v7), `totalQuestions`, `correctCount`. |
| `LearningPath`, `PathCourse` | Lộ trình và các khóa học được sắp thứ tự bằng `stepOrder`. |
| `CourseEnrollment`, `PathEnrollment` | Giao khóa/lộ trình cho một người, kèm deadline, trạng thái, tiến độ, nguồn và người giao. |
| `UserProgress` | Trạng thái hoàn thành bài học của từng người. |
| `CompetencyMatrix` | Điểm năng lực theo người dùng và nhóm kỹ năng. |
| `Notification` | Thông báo theo người dùng; hỗ trợ liên kết đối tượng và chống trùng (`dedupeKey`). |
| `HrmSyncLog` | Payload và kết quả từng bản ghi đồng bộ HRM. |
| `DocumentChunk`, `AiChatSession`, `AiChatMessage` | Phân hệ AI Tutor (RAG): đoạn học liệu nhúng `pgvector(768)`, phiên hội thoại và tin nhắn kèm trích dẫn nguồn. |

**Giới hạn mô hình:** trong Prisma schema hiện tại, `UserAuditLog`, `HrmSyncLog`, `QuizAttempt.userId`, `DocumentChunk.courseId`/`moduleId` và `AiChatSession.courseId`/`lessonId` là dữ liệu định danh hoặc bản chụp độc lập không khai báo quan hệ Prisma/FK cứng. Vì vậy sơ đồ ERD chỉ nối các quan hệ có khai báo FK trong Prisma; xem chi tiết tại [ERD.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ERD.md).

## 12. Nguồn đối chiếu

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
