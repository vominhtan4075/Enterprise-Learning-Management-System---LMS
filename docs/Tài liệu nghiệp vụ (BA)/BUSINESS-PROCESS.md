# Business Process / BPMN — Corporate LMS

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.3 — đồng bộ hiện trạng repository (24 bảng, 91 REST endpoints, 20 trang App Router) |
| Ngày cập nhật | 02/01/2027 (nhánh `develop` sau PR #101–#131, commit `9489640`) |
| Mã dự án | DT02 — Corporate LMS (NovaTech Solutions) |

## 1. Mục đích và quy ước

Tài liệu mô tả quy trình hiện tại (AS-IS) ở mức thông tin khảo sát ban đầu và quy trình mục tiêu (TO-BE) theo đúng chức năng backend/frontend đang vận hành trong repository. Các sơ đồ dùng Mermaid flowchart với swimlane, task, event và gateway theo quy ước BPMN để dễ xem trong GitHub/VS Code; đây không phải tệp BPMN 2.0 XML.

| Ký hiệu sơ đồ | Ý nghĩa |
|---|---|
| `((...))` | Start/end event hoặc sự kiện nghiệp vụ |
| `[...]` | Tác vụ người dùng hoặc tác vụ hệ thống |
| `{...}` | Gateway — điểm rẽ nhánh theo điều kiện |
| Mũi tên liền | Luồng trình tự |
| Swimlane | Vai trò/đơn vị chịu trách nhiệm thực hiện bước |

### Căn cứ mô tả AS-IS

README xác nhận việc quản lý trước đây dựa nhiều vào bảng tính và thao tác thủ công. Repository không có mô tả đã được nghiệm thu về các bước chi tiết, biểu mẫu, người phê duyệt, kênh thông báo hoặc thời gian xử lý của quy trình cũ. Sơ đồ AS-IS dưới đây là **giả định khảo sát ban đầu**, cần HR xác nhận thêm.

## 2. AS-IS — Quy trình đào tạo thủ công hiện trạng (Giả định)

```mermaid
flowchart LR
    Start(("Bắt đầu đợt đào tạo"))

    subgraph HR["HR / người phụ trách đào tạo"]
        Need["Xác định nhu cầu đào tạo"]
        Sheet["Tổng hợp kế hoạch, nhân viên, nội dung và hạn trong bảng tính"]
        Assign["Thông báo và phân công đào tạo thủ công"]
        Collect["Thu thập trạng thái học và kết quả đánh giá"]
        ManualReport["Tổng hợp báo cáo và năng lực thủ công"]
    end

    subgraph Trainer["TRAINER / người tạo nội dung"]
        Content["Chuẩn bị học liệu và câu hỏi đánh giá"]
    end

    subgraph Employee["Nhân viên"]
        Learn["Nhận hướng dẫn và tự theo dõi nội dung"]
        Complete["Hoàn thành nội dung và bài đánh giá"]
        ReportBack["Gửi xác nhận kết quả"]
    end

    End(("Kết thúc chu kỳ đào tạo"))

    Start --> Need --> Sheet
    Content --> Sheet
    Sheet --> Assign --> Learn --> Complete --> ReportBack
    ReportBack --> Collect --> ManualReport --> End
    ManualReport -. "Nếu thiếu hoặc sai lệch dữ liệu thì đối chiếu thủ công" .-> Collect
```

### Mô tả AS-IS

1. Người phụ trách xác định nhu cầu và tập hợp kế hoạch, nội dung, danh sách nhân viên.
2. Thông tin được theo dõi qua bảng tính và các thao tác thủ công.
3. Nhân viên học và làm đánh giá theo hướng dẫn hiện hữu.
4. Trạng thái và kết quả được thu thập để tổng hợp báo cáo/năng lực.
5. Dữ liệu thiếu hoặc sai lệch phải đối chiếu thủ công giữa HR, giảng viên và nhân viên.

**Cần xác nhận / TBC với HR:** công cụ đang dùng, người phê duyệt, nơi lưu học liệu, quy trình nhắc hạn, số lần đối chiếu và baseline thời gian/tỷ lệ sai lệch.

## 3. TO-BE — Quy trình tổng thể giao lộ trình, học, làm quiz và đánh giá năng lực

Trạng thái: **Đã triển khai**.

```mermaid
flowchart LR
    Start(("Bắt đầu nhu cầu đào tạo"))

    subgraph Trainer["TRAINER / ADMIN — Biên soạn"]
        Course["Tạo khóa học (chọn 4 kỹ năng chuẩn), Module, Lesson và Quiz"]
        Publish["Xuất bản khóa học và quiz"]
    end

    subgraph HR["HR / ADMIN — Thiết kế và giao bài"]
        Path["Tạo LearningPath và sắp thứ tự khóa học"]
        Validate["Kiểm định cấu trúc lộ trình"]
        Valid{"Lộ trình hợp lệ?"}
        Choose["Chọn nhân viên/nhóm và deadline"]
        Assign["Giao lộ trình hoặc khóa học đơn"]
    end

    subgraph LMS["LMS — Xử lý tự động"]
        StoreContent["Lưu nội dung và ghi nhật ký quản trị"]
        CheckPath["Kiểm tra khóa published và quiz ở học phần cuối"]
        CreateEnrollment["Tạo Enrollment, lưu nguồn/người giao và ghi ENROLL"]
        Notify["Tạo thông báo giao bài"]
        ShowWork["Hiển thị trên Trang chủ và Khóa học của tôi"]
        Access{"Đã ghi danh và mở khóa?"}
        Deny["Từ chối truy cập (403/422)"]
        SaveProgress["Ghi UserProgress và tính tiến độ theo requiredLessons"]
        QuizDue{"Đã đến bước quiz?"}
        StartSession["Khởi tạo QuizSession trên PostgreSQL, trộn câu hỏi nếu bật và đóng băng QuizSnapshot"]
        Attempts{"Còn lượt và chưa hết giờ?"}
        DenyAttempt["Chặn nộp hoặc ghi EXPIRED (0%, 422)"]
        Grade["Chấm điểm theo snapshot, lưu QuizAttempt và versionId (UUID v7)"]
        Pass{"Điểm đạt passingScore?"}
        Suggest["Trả bài học gợi ý ôn tập"]
        UpdateCompetency["Cập nhật CompetencyMatrix theo 4 kỹ năng chuẩn"]
        PathComplete{"Hoàn thành mọi mục bắt buộc?"}
        Reconcile["Đánh dấu COMPLETED và cập nhật báo cáo"]
    end

    subgraph Employee["EMPLOYEE — Học viên"]
        OpenAssignment["Mở khóa học hoặc lộ trình"]
        Study["Học bài đã mở khóa"]
        MarkDone["Đánh dấu hoàn thành bài"]
        TakeQuiz["Làm và nộp quiz kèm attemptId"]
        Review["Ôn bài được gợi ý"]
    end

    QuizStopped(("Dừng lượt thi hiện tại"))

    subgraph HRReview["TRAINER / HR / ADMIN — Theo dõi và báo cáo"]
        ReviewReport["Xem Tổng quan đào tạo, Báo cáo và Ma trận năng lực"]
        Recalculate["Tính lại năng lực (HR/ADMIN)"]
    end

    End(("Kết thúc kỳ đào tạo"))

    Start --> Course --> Publish --> StoreContent --> Path
    Path --> Validate --> CheckPath --> Valid
    Valid -- "Không" --> Path
    Valid -- "Có" --> Choose --> Assign --> CreateEnrollment --> Notify --> ShowWork
    ShowWork --> OpenAssignment --> Access
    Access -- "Không" --> Deny
    Access -- "Có" --> Study --> MarkDone --> SaveProgress
    SaveProgress --> QuizDue
    QuizDue -- "Không" --> Study
    QuizDue -- "Có" --> StartSession --> TakeQuiz --> Attempts
    Attempts -- "Không" --> DenyAttempt --> QuizStopped
    Attempts -- "Có" --> Grade --> Pass
    Pass -- "Không" --> Suggest --> Review --> Study
    Pass -- "Có" --> UpdateCompetency --> PathComplete
    PathComplete -- "Không" --> Study
    PathComplete -- "Có" --> Reconcile --> ReviewReport
    ReviewReport --> Recalculate --> UpdateCompetency
    ReviewReport --> End
```

### Mô tả TO-BE

1. TRAINER/ADMIN vào mục `Quản lý khóa học` (`/courses`), tạo khóa học với 1 trong **4 kỹ năng chuẩn (`COURSE_SKILLS`: `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`)**, biên soạn học phần/bài học/quiz và xuất bản.
2. HR/ADMIN vào mục `Quản lý lộ trình` (`/learning-paths`) để tổ chức lộ trình và kiểm định cấu trúc (các khóa phải published và học phần cuối có quiz published).
3. HR/ADMIN (hoặc TRAINER đối với khóa học đơn) vào mục `Quản lý ghi danh` (`/enrollments`) để giao bài theo cá nhân, danh sách, phòng ban hoặc cấp bậc kèm deadline; hệ thống ghi audit log `ENROLL` và gửi thông báo.
4. Nhân viên mở `Trang chủ` (`/dashboard`), `Khóa học của tôi` (`/my-learning`) hoặc `Tiến độ học tập` (`/progress`). Backend kiểm tra ghi danh và điều kiện mở khóa trước khi trả nội dung.
5. Khi hoàn thành bài, LMS ghi `UserProgress` và tính tiến độ thống nhất theo quy tắc `requiredLessons` (nếu học phần không có quiz đã xuất bản và mọi bài có `isRequired = false` thì mọi bài đều được tính; nếu học phần có quiz đã xuất bản thì chỉ tính các bài `isRequired = true` và quiz đó).
6. Trước khi vào phiên thi, `GET /quizzes/:id` với `EMPLOYEE` chỉ trả `questionCount`, lịch sử lượt thi và `questions: []`. Khi vào thi, `POST /quizzes/:id/start` khởi tạo/khôi phục **`QuizSession`** bền vững trên PostgreSQL (ân hạn 15 giây), trộn thứ tự câu hỏi 1 lần bằng Fisher–Yates nếu `shuffleQuestions = true` (giữ nguyên thứ tự các phương án và giữ nguyên thứ tự câu khi F5/tiếp tục phiên), đóng băng `QuizSnapshot` và trả `attemptId`. Khi nộp bài (`POST /quizzes/:id/submit`), backend chấm điểm từ snapshot đã đóng băng, dùng `attemptId` làm `idempotencyKey`, tính `versionId = sha256(versionSnapshot)` trên thứ tự biên soạn UUID v7 (trộn câu không tạo phiên bản mới) và lưu `QuizAttempt`. Nộp quá hạn + 15 giây ghi 1 lượt `EXPIRED` (`0%`, HTTP `422`).
7. Nếu chưa đạt, LMS trả gợi ý bài học để ôn tập. Nếu đạt, điểm cao nhất của mỗi quiz (bỏ qua lượt `EXPIRED`, chỉ tính `EMPLOYEE` đang hoạt động) được tổng hợp vào **Ma trận năng lực** theo 4 nhóm kỹ năng chuẩn.
8. Staff theo dõi trên `Tổng quan đào tạo` (`/dashboard` với 5 biểu đồ và drill-down), `Ma trận năng lực` (`/competency`) và `Báo cáo đào tạo` (`/reports`).

## 4. BPMN — Biên soạn nội dung, vòng đời Quiz và chuẩn bị lộ trình

Trạng thái: **Đã triển khai**.

```mermaid
flowchart LR
    Start(("Bắt đầu chuẩn bị nội dung"))

    subgraph Trainer["TRAINER / ADMIN"]
        CreateCourse["Tạo Course và chọn 1 trong 4 kỹ năng chuẩn"]
        AddModules["Thêm và sắp xếp Module"]
        AddLessons["Thêm Lesson VIDEO, PDF hoặc MARKDOWN"]
        AddQuiz["Tạo Quiz và câu hỏi"]
        TrainerPublish["Xuất bản Course và Quiz"]
        ManageLifecycle["Chỉnh sửa, hủy xuất bản hoặc xem phiên bản đề"]
    end

    subgraph System["LMS"]
        Upload["Kiểm tra file PDF (<= 20 MB) hoặc .md (<= 1 MB)"]
        ValidateQuiz{"Quiz có ít nhất 1 câu active?"}
        ValidateCourse{"Course đủ điều kiện publish?"}
        Reject["Trả lỗi validation"]
        Published[["Nội dung đã xuất bản"]]
        CheckHistory{"Xóa Quiz đã có QuizAttempt hoặc QuizSession?"}
        BlockDelete["Chặn xóa (422) cho cả ADMIN và TRAINER; yêu cầu unpublish"]
        SoftDeleteQ["Xóa câu hỏi dạng soft-delete (deletedAt, isActive=false)"]
        InspectVer["Trả danh sách và snapshot phiên bản đề (versions)"]
        AuditLog["Ghi nhật ký quản trị (user_audit_logs)"]
    end

    subgraph HR["HR / ADMIN"]
        CreatePath["Tạo LearningPath"]
        AddCourse["Thêm Course và sắp thứ tự stepOrder"]
        ValidatePath["Chạy PathStructureValidator"]
        PathValid{"Lộ trình hợp lệ?"}
        Revise["Chỉnh nội dung hoặc lộ trình"]
        Ready[["Lộ trình sẵn sàng giao"]]
    end

    End(("Kết thúc"))

    Start --> CreateCourse --> AddModules --> AddLessons
    AddLessons -. "Tải file PDF hoặc .md" .-> Upload
    Upload --> AddLessons
    AddLessons --> AddQuiz --> ValidateQuiz
    ValidateQuiz -- "Không" --> Reject --> AddQuiz
    ValidateQuiz -- "Có" --> TrainerPublish --> ValidateCourse
    ValidateCourse -- "Không" --> Reject
    ValidateCourse -- "Có" --> Published --> AuditLog
    Published --> ManageLifecycle
    ManageLifecycle --> CheckHistory
    CheckHistory -- "Có lịch sử thi" --> BlockDelete
    ManageLifecycle --> SoftDeleteQ --> AuditLog
    ManageLifecycle --> InspectVer
    Published --> CreatePath --> AddCourse --> ValidatePath --> PathValid
    PathValid -- "Không" --> Revise --> AddCourse
    PathValid -- "Có" --> Ready --> End
```

### Đầu vào, đầu ra và kiểm soát

| Giai đoạn | Đầu vào | Đầu ra | Kiểm soát chính |
|---|---|---|---|
| Biên soạn Course | Mã, tên, `skillName` (4 nhóm chuẩn), module, bài học | Course draft/published và log `COURSE_*` | Bắt buộc chọn 1 trong 4 `COURSE_SKILLS`; TRAINER chủ khóa hoặc ADMIN |
| Tải học liệu | File PDF hoặc Markdown `.md` | `File` metadata hoặc nội dung Markdown | PDF tối đa 20 MB (chặn URL video); `.md` UTF-8 không null byte, tối đa 1 MB |
| Biên soạn và bảo toàn Quiz | Điểm đạt, thời gian (`null` bỏ giới hạn), lượt, `shuffleQuestions`, câu hỏi | Quiz/Question, lịch sử phiên bản đề | Mỗi Module tối đa 1 Quiz; hỗ trợ `shuffleQuestions` (mặc định bật, chỉ áp dụng cho lượt mới) và khóa lạc quan `expected` trả `409` khi chỉnh sửa đồng thời (ghi `QUIZ_SETTINGS_CHANGE` gồm `shuffleQuestions`); **chặn xóa Quiz (`422`) cho cả ADMIN và TRAINER** khi có `QuizAttempt` hoặc `QuizSession` (phải `unpublish`); `DELETE /questions/:id` xóa mềm; tra cứu phiên bản đề qua `/quizzes/:id/versions*` (theo thứ tự UUID v7) |
| Kiểm định lộ trình | Danh sách khóa đã sắp thứ tự | `valid`, danh sách issues | Course phải published; học phần cuối có quiz published; ghi log `PATH_*` |

## 5. BPMN — Nhắc hạn, gia hạn hàng loạt và hủy ghi danh

Trạng thái: **Đã triển khai**.

```mermaid
flowchart LR
    Start(("Lịch cron 08:00, chạy thủ công hoặc thao tác ghi danh"))

    subgraph Staff["Scheduler / TRAINER / HR / ADMIN"]
        TriggerScan["Kích hoạt quét nhắc hạn"]
        BulkExtend["Gia hạn hàng loạt (COURSE / PATH / MIXED)"]
        UnenrollAction["Hủy ghi danh (HR / ADMIN)"]
    end

    subgraph LMS["LMS"]
        Scan["Quét các ghi danh đang hoạt động"]
        ReminderGw{"Đến mốc D-3, D-1, D-0?"}
        CreateRem["Tạo DEADLINE_REMINDER"]
        OverdueGw{"Quá hạn và chưa COMPLETED?"}
        MarkOverdue["Đánh dấu OVERDUE và tạo ENROLLMENT_OVERDUE"]
        ValidateBatch{"Kiểm tra quyền, previousDeadline và trạng thái batch?"}
        RejectBatch["Rollback toàn batch (400 / 403 / 409)"]
        ApplyExtend["Cập nhật deadline, chuyển OVERDUE -> IN_PROGRESS, xóa reminder:*"]
        ExtNotify["Tạo DEADLINE_REMINDER với khóa extension:* và ghi DEADLINE_CHANGE"]
        DeleteKeepHist["Xóa bản ghi ghi danh, bảo toàn UserProgress và QuizAttempt"]
        LogUnenroll["Ghi UNENROLL kèm JSONB enrollment snapshot"]
        Dedupe["Kiểm tra dedupeKey và lưu Notification"]
    end

    subgraph User["Người nhận"]
        Inbox["Xem thông báo tại /notifications và đánh dấu đã đọc"]
    end

    End(("Kết thúc"))

    Start --> TriggerScan --> Scan --> ReminderGw
    ReminderGw -- "Có" --> CreateRem --> Dedupe --> Inbox --> End
    ReminderGw -- "Không" --> OverdueGw
    OverdueGw -- "Có" --> MarkOverdue --> Dedupe
    OverdueGw -- "Không" --> End

    Start --> BulkExtend --> ValidateBatch
    ValidateBatch -- "Không hợp lệ" --> RejectBatch --> End
    ValidateBatch -- "Hợp lệ" --> ApplyExtend --> ExtNotify --> Dedupe

    Start --> UnenrollAction --> DeleteKeepHist --> LogUnenroll --> End
```

### Quy tắc kiểm soát chính

- **Quét nhắc hạn**: cron mặc định `08:00` theo `Asia/Ho_Chi_Minh`, xử lý D-3/D-1/D-0 và đánh dấu `OVERDUE`. Kênh email phụ thuộc cấu hình mailer; lịch ngày nghỉ và SLA xử lý là điểm cần xác nhận.
- **Gia hạn hàng loạt (`POST /enrollments/extend`)**: thực thi nguyên tử cho `COURSE`, `PATH`, `MIXED`; kiểm tra `previousDeadline` của từng mục (sai lệch trả `409`); từ chối mục `COMPLETED` hoặc `deadline <= currentDeadline` (`400`); `TRAINER` bị chặn `403` với lộ trình và chỉ gia hạn được khóa phụ trách; chuyển `OVERDUE -> IN_PROGRESS`, xóa `reminder:<id>:*`, phát thông báo `DEADLINE_REMINDER` với khóa `extension:<type>:<id>:<iso>`, ghi audit `DEADLINE_CHANGE`.
- **Hủy ghi danh (`DELETE /enrollments/:id`)**: chỉ `HR` và `ADMIN`; bảo toàn toàn bộ `UserProgress` và `QuizAttempt`, ghi audit `UNENROLL` kèm JSONB `enrollment`.

## 6. Quy trình Đồng bộ HRM, Quản trị phòng ban và Kiểm toán quản trị

### 6.1 TO-BE — Đồng bộ nhân sự từ Mock HRM (`POST /hrm/sync-users`)

Trạng thái: **Đã triển khai** (tích hợp HRM thật thuộc giai đoạn sau).

```mermaid
flowchart LR
    Start(("HR/ADMIN kích hoạt tại Đồng bộ nhân sự (/hrm)"))

    subgraph LMS["LMS — Xử lý từng bản ghi nhân sự"]
        Fetch["Nhận payload nhân sự từ Mock HRM"]
        DeletedGw{"Tài khoản đã xóa mềm?"}
        FailLog["Từ chối và ghi HrmSyncLog = FAILED"]
        StatusGw{"Nhân sự đang làm việc hay nghỉ việc?"}
        DeptGw{"Phòng ban có trong bảng departments?"}
        LockedGw{"Tài khoản đang bị khóa thủ công (isActive=false)?"}
        KeepLocked["Cập nhật hồ sơ, giữ isActive=false, không gán lộ trình (INITIATED)"]
        SyncActive["Tạo/cập nhật hồ sơ và tự gán onboarding path nếu FRESHER"]
        Offboard["Đặt isActive=false, tăng tokenVersion, giữ nguyên department"]
        WriteLog["Lưu HrmSyncLog (INITIATED / SKIPPED / FAILED)"]
    end

    End(("HR/ADMIN xem Sync Logs và Training Status"))

    Start --> Fetch --> DeletedGw
    DeletedGw -- "Có" --> FailLog --> End
    DeletedGw -- "Không" --> StatusGw
    StatusGw -- "Nghỉ việc" --> Offboard --> WriteLog --> End
    StatusGw -- "Đang làm việc" --> DeptGw
    DeptGw -- "Không tồn tại" --> FailLog
    DeptGw -- "Hợp lệ" --> LockedGw
    LockedGw -- "Có" --> KeepLocked --> WriteLog
    LockedGw -- "Không" --> SyncActive --> WriteLog
```

| Tình huống đồng bộ | Hành vi hệ thống | Trạng thái log |
|---|---|---|
| Tài khoản đã xóa mềm (`deletedAt != null`) | Từ chối đồng bộ để không tái kích hoạt ngoài ý muốn | `FAILED` |
| Nhân sự đang làm việc nhưng `department` không thuộc `departments` | Từ chối tạo/cập nhật hồ sơ sai danh mục phòng ban | `FAILED` |
| Tài khoản đang bị khóa thủ công (`isActive: false`) | Chỉ cập nhật thông tin hồ sơ, **giữ nguyên `isActive: false`**, không tự gán lộ trình (`assignedPathId: null`), thông điệp `'Đã cập nhật hồ sơ, giữ nguyên trạng thái khóa và không giao lộ trình.'` | `INITIATED` |
| Nhân sự đang làm việc, tài khoản hoạt động bình thường | Tạo mới/cập nhật hồ sơ; tự động gán lộ trình onboarding nếu `FRESHER` đủ điều kiện | `INITIATED` hoặc `SKIPPED` |
| Nhân sự nghỉ việc (offboarding) | Đặt `isActive: false`, tăng `tokenVersion` thu hồi mọi phiên, không ghi đè `department` | `INITIATED` |

### 6.2 TO-BE — Quản trị danh mục và chuyển đổi phòng ban (`ADMIN`)

Trạng thái: **Đã triển khai**.

```mermaid
flowchart LR
    Start(("ADMIN thao tác tại Quản lý người dùng (/users)"))

    subgraph AdminOps["Nghiệp vụ phòng ban"]
        CreateDept["Tạo phòng ban mới"]
        RenameDept["Đổi tên phòng ban"]
        TransferDept["Chuyển nhân sự (ALL hoặc SELECTED)"]
        DeleteDept["Xóa phòng ban"]
    end

    subgraph LMS["LMS — Kiểm soát toàn vẹn"]
        CheckName{"Tên hợp lệ, không trùng, khác unassigned?"}
        SaveDept["Lưu departments và ghi DEPARTMENT_CREATE"]
        CascadeRename["Đổi tên, tự đồng bộ users.department qua ON UPDATE CASCADE và ghi DEPARTMENT_RENAME"]
        CheckCount{"Transaction Serializable: expectedCount khớp?"}
        MoveUsers["Chuyển nhân sự (gồm cả user bị khóa), giữ lịch sử học/thi, ghi PROFILE_UPDATE từng user"]
        CheckEmpty{"Còn user chưa xóa mềm?"}
        ClearSoft["Đặt department=null cho user đã xóa mềm, xóa phòng ban, ghi DEPARTMENT_DELETE"]
        Conflict["Trả lỗi 400 hoặc 409 Conflict"]
    end

    End(("Hoàn tất cập nhật cơ cấu"))

    Start --> CreateDept --> CheckName
    CheckName -- "Không" --> Conflict --> End
    CheckName -- "Có" --> SaveDept --> End

    Start --> RenameDept --> CheckName
    CheckName -- "Có" --> CascadeRename --> End

    Start --> TransferDept --> CheckCount
    CheckCount -- "Không" --> Conflict
    CheckCount -- "Có" --> MoveUsers --> End

    Start --> DeleteDept --> CheckEmpty
    CheckEmpty -- "Có" --> Conflict
    CheckEmpty -- "Không" --> ClearSoft --> End
```

### 6.3 Luồng kiểm toán quản trị 35 hành động (`Nhật ký quản trị` — `/audit-logs`)

Mọi thao tác quản trị cốt lõi trên 3 phân khu điều hướng Staff (`Đào tạo`, `Theo dõi và báo cáo`, `Quản trị hệ thống`) đều được ghi nhận bất biến vào `user_audit_logs` trong cùng transaction với dữ liệu nghiệp vụ và chỉ `ADMIN` được tra cứu tại `/audit-logs`:

| Nhóm kiểm toán | Số hành động | Danh sách `UserAuditAction` | Màn hình khởi phát chính |
|---|---:|---|---|
| Tài khoản | 6 | `CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE` | `Quản lý người dùng` (`/users`) |
| Ghi danh | 3 | `ENROLL`, `DEADLINE_CHANGE`, `UNENROLL` (kèm JSONB `enrollment`) | `Quản lý ghi danh` (`/enrollments`) |
| Phòng ban | 3 | `DEPARTMENT_CREATE`, `DEPARTMENT_RENAME`, `DEPARTMENT_DELETE` | `Quản lý người dùng` (`/users`) |
| Khóa học & học liệu | 8 | `COURSE_CREATE`, `COURSE_SKILL_CHANGE`, `COURSE_PUBLISH`, `COURSE_UNPUBLISH`, `COURSE_DELETE`, `MODULE_DELETE`, `LESSON_DELETE`, `LESSON_CONTENT_CHANGE` | `Quản lý khóa học` (`/courses`, `/courses/[id]/builder`) |
| Đề kiểm tra | 9 | `QUIZ_CREATE`, `QUIZ_DELETE`, `QUIZ_PUBLISH`, `QUIZ_UNPUBLISH`, `QUIZ_SETTINGS_CHANGE`, `QUESTION_CREATE`, `QUESTION_UPDATE`, `QUESTION_DELETE`, `QUESTIONS_IMPORT` | Trình biên soạn khóa học (`/courses/[id]/builder`) |
| Lộ trình | 6 | `PATH_CREATE`, `PATH_UPDATE`, `PATH_ARCHIVE`, `PATH_COURSE_ADD`, `PATH_COURSE_REMOVE`, `PATH_REORDER` | `Quản lý lộ trình` (`/learning-paths`) |

## 7. Vai trò, hệ thống và dữ liệu tham gia

| Thành phần | Vai trò trong quy trình |
|---|---|
| TRAINER | Tạo/duy trì nội dung khóa học và quiz sở hữu; xem phiên bản đề; giao và gia hạn khóa học đơn phụ trách; xem báo cáo và ma trận năng lực theo scope. |
| HR | Quản lý lộ trình; giao, gia hạn hàng loạt và hủy ghi danh; theo dõi báo cáo toàn tổ chức; vận hành `Đồng bộ nhân sự` (`/hrm`). |
| ADMIN | Quản trị người dùng, danh mục/chuyển đổi phòng ban, tra cứu `Nhật ký quản trị` (`/audit-logs`) 35 hành động và quản trị toàn hệ thống (vẫn tuân thủ chặn xóa quiz đã có lịch sử thi). |
| EMPLOYEE | Học nội dung được giao trên `Trang chủ`, `Khóa học của tôi`, `Tiến độ học tập`, cập nhật tiến độ, làm quiz qua `QuizSession` và hỏi đáp AI Tutor. |
| LMS | Thực thi xác thực/RBAC, validator, quy tắc mở khóa/tiến độ `requiredLessons`, phiên thi `QuizSession`, gửi thông báo, tổng hợp báo cáo và ghi nhật ký quản trị. |
| Mock HRM | Nguồn dữ liệu nhân viên mô phỏng; không phải hệ thống HRM production. |
| PostgreSQL | Lưu 24 bảng dữ liệu gồm `Role`, `Department`, `User`, `AuthSession`, `UserAuditLog`, `Course`, `Module`, `Lesson`, `File`, `LearningPath`, `PathCourse`, `CourseEnrollment`, `PathEnrollment`, `UserProgress`, `Quiz`, `Question`, `QuizSession`, `QuizAttempt`, `CompetencyMatrix`, `Notification`, `HrmSyncLog`, `DocumentChunk`, `AiChatSession`, `AiChatMessage`. |
| Redis / File storage | Redis phục vụ cache và rate-limit AI Tutor; file PDF lưu trong vùng lưu trữ file của ứng dụng. |

## 8. Chỉ số quy trình đề xuất

Các chỉ số sau cần có baseline trước khi đặt target:

| KPI | Công thức gợi ý | Nguồn dữ liệu |
|---|---|---|
| Tỷ lệ hoàn thành đúng hạn | Enrollment hoàn thành trước deadline / enrollment đến hạn | `CourseEnrollment`, `PathEnrollment` |
| Thời gian từ giao đến bắt đầu học | Thời điểm tiến độ đầu tiên trừ thời điểm giao | Enrollment, `UserProgress` |
| Tỷ lệ đạt quiz lần đầu | Học viên đạt ở lượt đầu / học viên có lượt đầu | `QuizAttempt` |
| Tỷ lệ hoàn thành lộ trình | `PathEnrollment` COMPLETED / `PathEnrollment` đến hạn | `PathEnrollment` |
| Mức bao phủ năng lực | Nhân viên active đã được đánh giá trên 4 nhóm kỹ năng / nhân viên thuộc phạm vi | `CompetencyMatrix`, `User` |
| Tỷ lệ nhắc hạn không trùng | Notification nhắc hạn hợp lệ / số enrollment đủ điều kiện nhắc | `Notification`, Enrollment |

Không suy ra target số từ dữ liệu seed/demo; HR và Sponsor cần thống nhất đối tượng, kỳ đo và baseline thực tế.

## 9. Giả định và câu hỏi cần xác nhận

1. Xác nhận từng bước AS-IS với HR: bảng tính đang dùng, người phê duyệt và kênh trao đổi hiện hữu. *(Cần xác nhận / TBC)*
2. Baseline MVP v1.0 đã chốt cấu trúc lộ trình linh hoạt có Quiz ở học phần cuối (`TBC-03`); chỉ cần rà soát lại nếu vận hành Production yêu cầu số bước cố định. *(Cần xác nhận trước Production)*
3. Chốt phạm vi và mặc định của `STRICT_LESSON_ORDER`. *(Cần xác nhận / TBC)*
4. Chốt quy trình xử lý ngoại lệ khi học viên hết toàn bộ lượt thi quiz (giao lại khóa, mở thêm lượt hay HR phê duyệt). *(Cần xác nhận / TBC)*
5. Chốt kênh nhắc hạn (trong ứng dụng/email), lịch ngày nghỉ lễ và SLA xử lý quá hạn. *(Cần xác nhận / TBC)*
6. Xác định hợp đồng tích hợp và cơ chế xác thực riêng cho hệ thống HRM thật ở giai đoạn production. *(Cần xác nhận / TBC)*

## 10. Tài liệu tham chiếu

- [Glossary](./GLOSSARY.md)
- [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md)
- [Project Vision / Scope](./PROJECT-VISION-SCOPE.md)
- [Stakeholder & Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md)
- [SRS](./SRS.md)
- [Use Cases](./USE-CASES.md)
- [Sơ đồ luồng hệ thống](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/SYSTEM-FLOWS.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [Prisma schema](../../backend/prisma/schema.prisma)
- [Frontend RBAC](../../frontend/src/lib/rbac.ts)
- [README dự án](../../README.md)
