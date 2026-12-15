# Business Process / BPMN — Corporate LMS

## 1. Mục đích và quy ước

Tài liệu mô tả quy trình hiện tại (AS-IS) ở mức thông tin đã biết và quy trình mục tiêu (TO-BE) theo các chức năng backend/frontend đang có. Các sơ đồ dùng Mermaid flowchart với swimlane, task, event và gateway theo quy ước BPMN để dễ xem trong GitHub/VS Code; đây không phải tệp BPMN 2.0 XML có thể import trực tiếp vào công cụ BPMN.

| Ký hiệu sơ đồ | Ý nghĩa                                                 |
| ------------------ | --------------------------------------------------------- |
| `((...))`        | Start/end event hoặc sự kiện nghiệp vụ               |
| `[...]`          | Tác vụ người dùng hoặc tác vụ hệ thống          |
| `{...}`          | Gateway — điểm rẽ nhánh theo điều kiện            |
| Mũi tên liền    | Luồng trình tự                                         |
| Swimlane           | Vai trò/đơn vị chịu trách nhiệm thực hiện bước |

### Căn cứ mô tả AS-IS

README xác nhận việc quản lý hiện trạng dựa nhiều vào bảng tính và thao tác thủ công. Repository không có mô tả đã được xác nhận về các bước chi tiết, biểu mẫu, người phê duyệt, kênh thông báo hoặc thời gian xử lý của quy trình cũ. Vì vậy sơ đồ AS-IS dưới đây là **mô hình khảo sát ban đầu**, không phải quy trình đã được xác nhận với HR.

## 2. AS-IS — Quy trình đào tạo thủ công hiện trạng (mức giả thuyết)

```mermaid
flowchart LR
    Start((Bắt đầu đợt đào tạo))

    subgraph HR["HR / người phụ trách đào tạo"]
        Need["Xác định nhu cầu đào tạo"]
        Sheet["Tổng hợp kế hoạch, nhân viên,<br/>nội dung và hạn trong bảng tính"]
        Assign["Thông báo/phân công đào tạo<br/>theo cách đang áp dụng"]
        Collect["Thu thập trạng thái học<br/>và kết quả đánh giá"]
        ManualReport["Tổng hợp báo cáo<br/>và năng lực thủ công"]
    end

    subgraph Trainer["TRAINER / người tạo nội dung"]
        Content["Chuẩn bị học liệu<br/>và câu hỏi/đánh giá"]
    end

    subgraph Employee["Nhân viên"]
        Learn["Nhận hướng dẫn và<br/>tự theo dõi nội dung được giao"]
        Complete["Hoàn thành nội dung/<br/>bài đánh giá theo quy trình hiện hữu"]
        ReportBack["Gửi/xác nhận kết quả<br/>theo cách đang áp dụng"]
    end

    End((Kết thúc / chuyển sang đợt tiếp theo))

    Start --> Need --> Sheet
    Content --> Sheet
    Sheet --> Assign --> Learn --> Complete --> ReportBack
    ReportBack --> Collect --> ManualReport --> End
    ManualReport -. "Nếu thiếu hoặc sai lệch dữ liệu,<br/>cần đối chiếu thủ công" .-> Collect
```

### Mô tả AS-IS

1. Người phụ trách xác định nhu cầu và tập hợp kế hoạch/nội dung/nhân viên.
2. Thông tin được quản lý qua bảng tính và các thao tác thủ công.
3. Nhân viên thực hiện đào tạo theo hướng dẫn đang áp dụng.
4. Trạng thái và kết quả được thu thập để tổng hợp báo cáo/năng lực.
5. Thiếu dữ liệu hoặc sai lệch được xử lý bằng đối chiếu thủ công.

**Cần HR xác nhận:** công cụ đang dùng, ai là người giao/duyệt, học liệu lưu ở đâu, kết quả được xác nhận thế nào, quy trình nhắc hạn, số lần đối chiếu và baseline thời gian/tỷ lệ sai lệch.

## 3. TO-BE — Quy trình tổng thể giao lộ trình → học → thi → đánh giá năng lực

```mermaid
flowchart LR
    Start((Bắt đầu nhu cầu đào tạo))

    subgraph Trainer["TRAINER / ADMIN — biên soạn"]
        Course["Tạo Course, Module,<br/>Lesson và Quiz"]
        Publish["Xuất bản nội dung"]
    end

    subgraph HR["HR / ADMIN — thiết kế và giao"]
        Path["Tạo LearningPath;<br/>gắn và sắp thứ tự Course"]
        Validate["Yêu cầu kiểm định cấu trúc"]
        Valid{"Lộ trình hợp lệ?"}
        Choose["Chọn nhân viên/nhóm<br/>và deadline"]
        Assign["Giao lộ trình"]
    end

    subgraph LMS["LMS — xử lý tự động"]
        StoreContent["Lưu nội dung đã xuất bản"]
        CheckPath["Kiểm tra Course published<br/>và quiz ở học phần cuối"]
        CreateEnrollment["Tạo PathEnrollment;<br/>lưu deadline, source, assigner"]
        Notify["Tạo thông báo giao bài"]
        ShowWork["Cập nhật portal,<br/>tiến độ và hạn sắp tới"]
        Access{"Đã ghi danh<br/>và được mở khóa?"}
        Deny["Từ chối truy cập;<br/>trả lỗi phù hợp"]
        SaveProgress["Ghi UserProgress;<br/>xác định nội dung tiếp theo"]
        QuizDue{"Đã đến bước quiz?"}
        Attempts{"Còn lượt thi?"}
        DenyAttempt["Chặn nộp bài;<br/>QUIZ_MAX_ATTEMPTS_REACHED"]
        Grade["Chấm điểm;<br/>lưu QuizAttempt"]
        Pass{"Điểm đạt chuẩn?"}
        Suggest["Trả bài học liên quan<br/>để ôn tập"]
        UpdateCompetency["Cập nhật/ghi nhận<br/>CompetencyMatrix"]
        PathComplete{"Đã hoàn thành<br/>các bước trong path?"}
        Reconcile["Đối soát điều kiện hoàn thành<br/>và cập nhật báo cáo"]
    end

    subgraph Employee["EMPLOYEE — học viên"]
        OpenAssignment["Mở lộ trình được giao"]
        Study["Học bài đã mở khóa"]
        MarkDone["Đánh dấu hoàn thành"]
        TakeQuiz["Trả lời và nộp quiz"]
        Review["Ôn bài được gợi ý"]
    end

    QuizStopped((Dừng quiz; cách xử lý hết lượt cần xác nhận))
    subgraph HRReview["HR / quản lý đào tạo"]
        ReviewReport["Xem báo cáo tiến độ,<br/>kết quả và ma trận năng lực"]
        Recalculate["Yêu cầu tính lại competency<br/>(HR/ADMIN)"]
    end

    End((Kết thúc / theo dõi kỳ đào tạo))

    Start --> Course --> Publish --> StoreContent --> Path
    Path --> Validate --> CheckPath --> Valid
    Valid -- "Không" --> Path
    Valid -- "Có" --> Choose --> Assign --> CreateEnrollment --> Notify --> ShowWork
    ShowWork --> OpenAssignment --> Access
    Access -- "Không" --> Deny
    Access -- "Có" --> Study --> MarkDone --> SaveProgress
    SaveProgress --> QuizDue
    QuizDue -- "Không" --> Study
    QuizDue -- "Có" --> TakeQuiz --> Attempts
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

1. TRAINER/ADMIN chuẩn bị và xuất bản khóa học, học liệu và quiz.
2. HR/ADMIN tổ chức các khóa thành lộ trình và gọi validator. Validator hiện chấp nhận số lượng khóa/học phần linh hoạt; các khóa phải published và học phần cuối phải có quiz published.
3. HR/ADMIN giao lộ trình theo nhân viên/nhóm và deadline. LMS lưu `PathEnrollment`, người giao, nguồn giao và tạo thông báo.
4. Nhân viên mở lộ trình từ portal. Backend kiểm tra enrollment và điều kiện mở khóa trước khi trả bài học/quiz.
5. Khi hoàn thành bài, LMS ghi `UserProgress` và xác định nội dung tiếp theo.
6. Quiz chỉ được nộp khi còn lượt; hệ thống chấm và ghi `QuizAttempt`.
7. Nếu chưa đạt, LMS trả gợi ý bài học liên quan để nhân viên ôn tập. Nếu đạt, kết quả được dùng cập nhật năng lực và dữ liệu báo cáo.
8. HR xem báo cáo; HR/ADMIN có thể yêu cầu tính lại ma trận năng lực.

> Sơ đồ không khẳng định chính sách lộ trình luôn là 4 MODULE + 1 FINAL. Số lượng bước hiện linh hoạt theo validator. Quy tắc thứ tự học còn phụ thuộc cấu hình `STRICT_LESSON_ORDER`; mặc định cấu hình hiện tại là `false`.

## 4. BPMN — Biên soạn nội dung và chuẩn bị lộ trình

```mermaid
flowchart LR
    Start((Bắt đầu chuẩn bị nội dung))

    subgraph Trainer["TRAINER"]
        CreateCourse["Tạo Course"]
        AddModules["Thêm/sắp xếp Module"]
        AddLessons["Thêm Lesson<br/>VIDEO / PDF / MARKDOWN"]
        AddQuiz["Tạo Quiz và Question"]
        TrainerPublish["Publish Course/Quiz"]
    end

    subgraph System["LMS"]
        ValidateCourse{"Course đủ điều kiện<br/>publish?"}
        ValidateQuiz{"Quiz có ít nhất<br/>một câu active?"}
        Reject["Trả lỗi validation"]
        Published[["Nội dung published"]]
        Upload["Files API kiểm tra PDF<br/>và giới hạn kích thước"]
    end

    subgraph HR["HR / ADMIN"]
        CreatePath["Tạo LearningPath"]
        AddCourse["Thêm Course và<br/>sắp thứ tự stepOrder"]
        ValidatePath["Chạy PathStructureValidator"]
        PathValid{"Path hợp lệ?"}
        Revise["Chỉnh nội dung/path<br/>theo issues"]
        Ready[["Lộ trình sẵn sàng giao"]]
    end

    End((Kết thúc))

    Start --> CreateCourse --> AddModules --> AddLessons
    AddLessons -. "Nếu Lesson PDF" .-> Upload
    Upload --> AddLessons
    AddLessons --> AddQuiz --> ValidateQuiz
    ValidateQuiz -- "Không" --> Reject --> AddQuiz
    ValidateQuiz -- "Có" --> TrainerPublish --> ValidateCourse
    ValidateCourse -- "Không" --> Reject
    ValidateCourse -- "Có" --> Published --> CreatePath
    CreatePath --> AddCourse --> ValidatePath --> PathValid
    PathValid -- "Không" --> Revise --> AddCourse
    PathValid -- "Có" --> Ready --> End
```

### Đầu vào, đầu ra và kiểm soát

| Giai đoạn             | Đầu vào                                     | Đầu ra                                   | Kiểm soát chính                                                         |
| ----------------------- | ---------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------- |
| Biên soạn Course      | Mã/tên/mô tả, module, bài học, quiz      | Course và nội dung draft/published       | TRAINER sở hữu khóa hoặc ADMIN; Course cần module/lesson để publish |
| Tải học liệu PDF     | File PDF                                       | `File` metadata và endpoint stream      | PDF hợp lệ, dung lượng tối đa 20 MB                                  |
| Biên soạn Quiz        | Điểm đạt, lượt, câu hỏi và lựa chọn | Quiz/Question đã cấu hình              | Mỗi Module tối đa một Quiz; cần câu active để publish              |
| Kiểm định lộ trình | Danh sách khóa đã sắp thứ tự            | `valid`, issues, trạng thái quiz cuối | Course phải published; học phần cuối có quiz published                |

## 5. BPMN — Nhắc hạn và xử lý quá hạn

```mermaid
flowchart LR
    Start((Đến lịch quét hoặc HR/ADMIN chạy thủ công))

    subgraph Scheduler["Scheduler / HR / ADMIN"]
        Trigger["Kích hoạt reminder scan"]
    end

    subgraph LMS["LMS"]
        Scan["Quét CourseEnrollment<br/>và PathEnrollment"]
        ReminderGateway{"Đến mốc<br/>D-3 / D-1 / D-0?"}
        Reminder["Tạo DEADLINE_REMINDER"]
        OverdueGateway{"Đã quá hạn<br/>và chưa hoàn thành?"}
        MarkOverdue["Đánh dấu OVERDUE;<br/>tạo thông báo"]
        Dedupe["Kiểm tra dedupeKey;<br/>lưu Notification"]
        NoAction["Không cần cập nhật"]
    end

    subgraph User["Người nhận"]
        Inbox["Xem thông báo;<br/>đánh dấu đã đọc"]
    end

    End((Kết thúc lượt quét))

    Start --> Trigger --> Scan --> ReminderGateway
    ReminderGateway -- "Có" --> Reminder --> Dedupe --> Inbox --> End
    ReminderGateway -- "Không" --> OverdueGateway
    OverdueGateway -- "Có" --> MarkOverdue --> Dedupe
    OverdueGateway -- "Không" --> NoAction --> End
```

**Quy tắc hiện có:** cron mặc định `08:00` theo `Asia/Ho_Chi_Minh`; API guide mô tả nhắc D-3/D-1/D-0 và đánh dấu OVERDUE. Kênh gửi email, lịch ngày nghỉ và SLA xử lý chưa được chốt trong tài liệu nghiệp vụ.

## 6. Vai trò, hệ thống và dữ liệu tham gia

| Thành phần       | Vai trò trong quy trình                                                                                                         |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| TRAINER            | Tạo/duy trì nội dung và quiz trong phạm vi khóa sở hữu; có thể giao khóa học đơn.                                   |
| HR                 | Quản lý lộ trình, giao khóa/lộ trình, theo dõi tiến độ và báo cáo.                                                  |
| ADMIN              | Quản trị người dùng/nội dung/lộ trình/giao bài theo quyền backend.                                                      |
| EMPLOYEE           | Học nội dung được giao, cập nhật tiến độ và làm quiz.                                                                 |
| LMS                | Thực thi xác thực/RBAC, validator, kiểm tra enrollment, ghi tiến độ/lượt thi, gửi thông báo và tổng hợp báo cáo. |
| Mock HRM           | Nguồn dữ liệu nhân viên mô phỏng; không phải hệ thống HRM production.                                                  |
| PostgreSQL         | Lưu User, Course, Path, Enrollment, Progress, QuizAttempt, CompetencyMatrix và Notification.                                    |
| Redis/File storage | Redis phục vụ cache; file PDF lưu trong vùng lưu trữ file của ứng dụng.                                                  |

Các đối tượng chính: `User`, `Course`, `Module`, `Lesson`, `Quiz`, `Question`, `QuizAttempt`, `LearningPath`, `PathCourse`, `CourseEnrollment`, `PathEnrollment`, `UserProgress`, `CompetencyMatrix`, `Notification` và `HrmSyncLog`.

## 7. Chỉ số quy trình đề xuất

Các chỉ số sau cần có baseline trước khi đặt target:

| KPI                                       | Công thức gợi ý                                                       | Nguồn dữ liệu                 |
| ----------------------------------------- | ------------------------------------------------------------------------- | -------------------------------- |
| Tỷ lệ hoàn thành đúng hạn          | Enrollment hoàn thành trước deadline / enrollment đến hạn          | CourseEnrollment, PathEnrollment |
| Thời gian từ giao đến bắt đầu học | Thời điểm bắt đầu/tiến độ đầu tiên trừ thời điểm giao     | Enrollment, UserProgress         |
| Tỷ lệ đạt quiz lần đầu             | Người đạt ở attempt đầu / người có attempt đầu                | QuizAttempt                      |
| Tỷ lệ hoàn thành lộ trình           | PathEnrollment COMPLETED / PathEnrollment đến hạn                      | PathEnrollment                   |
| Mức bao phủ năng lực                  | Nhân viên đã được đánh giá / nhân viên thuộc phạm vi        | CompetencyMatrix, User           |
| Tỷ lệ nhắc hạn không trùng          | Notification nhắc hạn hợp lệ / số enrollment đủ điều kiện nhắc | Notification, Enrollment         |

Không suy ra các target số từ dữ liệu seed/demo; HR và Sponsor cần thống nhất đối tượng, kỳ đo và baseline thực tế.

## 8. Giả định và câu hỏi cần xác nhận

1. Xác nhận từng bước AS-IS với HR: bảng tính nào, người chịu trách nhiệm, cách phê duyệt và kênh trao đổi hiện dùng.
2. Chốt điều kiện hoàn thành enrollment/path (bài học bắt buộc, quiz cuối, đạt điểm, xử lý hết lượt).
3. Chốt cấu trúc lộ trình linh hoạt hay số bước cố định.
4. Chốt phạm vi và mặc định của `STRICT_LESSON_ORDER`.
5. Chốt cách xử lý học viên không đạt hoặc hết lượt quiz: cho phép giao lại, cần HR can thiệp hay ngoại lệ khác.
6. Chốt công thức điểm năng lực, cách tổng hợp theo kỹ năng và thời điểm tính lại.
7. Chốt kênh nhắc hạn (trong ứng dụng/email), lịch ngày nghỉ và quy tắc chống gửi lặp.
8. Xác định quy trình HRM production riêng; luồng mock hiện chỉ mô phỏng nạp/sync nhân viên.

## 9. Tài liệu tham chiếu

- [Glossary](./GLOSSARY.md)
- [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md)
- [Project Vision / Scope](./PROJECT-VISION-SCOPE.md)
- [Stakeholder &amp; Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md)
- [SRS](./SRS.md)
- [Business Process / BPMN](./BUSINESS-PROCESS.md)
- [Use Cases](./USE-CASES.md)
- [Sơ đồ luồng hệ thống](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/SYSTEM-FLOWS.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [Prisma schema](../../backend/prisma/schema.prisma)
- [README dự án](../../README.md)
