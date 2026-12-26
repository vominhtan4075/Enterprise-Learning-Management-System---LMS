# Glossary — Corporate LMS

## 1. Mục đích và quy ước dùng từ

Glossary thống nhất thuật ngữ tiếng Việt dùng trong SRS, Use Case, API, luồng nghiệp vụ và kiểm thử. Tên model, enum, field và mã trạng thái trong code/API giữ nguyên tiếng Anh để dễ truy vết.

**Nguyên tắc quan trọng:** dùng “giao đào tạo” cho hành động phân công; dùng “ghi danh” cho bản ghi enrollment do hệ thống tạo. Tránh dịch Enrollment thành “đăng ký tự học”, vì nhân viên không tự tạo enrollment trong các luồng giao bài đang mô tả.

## 2. Thuật ngữ nội dung và học tập

| Thuật ngữ chuẩn | Tên code/API | Định nghĩa và cách dùng |
|---|---|---|
| Khóa học | `Course` | Đơn vị nội dung đào tạo, gồm một hoặc nhiều học phần (`Module`). Có thể được giao riêng hoặc nằm trong lộ trình học. |
| Học phần | `Module` | Phần cấu thành của một khóa học; gồm các bài học (`Lesson`) và tối đa một quiz. Dùng “học phần”, không gọi là “lộ trình”. |
| Bài học | `Lesson` | Nội dung học thuộc một học phần; loại hiện có `VIDEO`, `PDF`, `MARKDOWN`. Có thể bắt buộc (`isRequired`) hoặc tùy chọn. |
| Lộ trình học | `LearningPath` | Tập hợp các khóa học được sắp thứ tự bằng `PathCourse.stepOrder`, thường gắn với một cấp bậc mục tiêu. |
| Khóa học trong lộ trình | `PathCourse` | Bản ghi liên kết `LearningPath` với `Course`, bao gồm thứ tự học; không phải một khóa học mới. |
| Quiz / bài kiểm tra | `Quiz` | Bài đánh giá gắn với một học phần; dùng thuật ngữ “quiz” khi nói về API/code, “bài kiểm tra” trong nội dung hướng người dùng. |
| Câu hỏi | `Question` | Một câu hỏi thuộc quiz, có lựa chọn và đáp án đúng; thông tin đáp án/lời giải không được trả cho học viên trước khi nộp. |
| Lượt làm bài | `QuizAttempt` | Một lần học viên nộp bài quiz; mỗi lượt có điểm, số thứ tự và trạng thái đạt/không đạt. Không đồng nghĩa với chính quiz. |
| Tiến độ bài học | `UserProgress` | Trạng thái hoàn thành của một bài học đối với một người dùng. |
| Học liệu | Lesson content / `File` | Nội dung đính kèm hoặc văn bản của bài học. Metadata file được lưu trong DB; file nhị phân nằm trong vùng lưu trữ file. |

## 3. Giao đào tạo và trạng thái

| Thuật ngữ chuẩn | Tên code/API | Định nghĩa và cách dùng |
|---|---|---|
| Giao đào tạo | Assignment / assign | Hành động của HR, TRAINER hoặc ADMIN có quyền để phân công khóa học/lộ trình cho một hay nhiều nhân viên. |
| Ghi danh khóa học | `CourseEnrollment` | Bản ghi quan hệ giữa một nhân viên và một khóa học được giao; lưu deadline, tiến độ, trạng thái, người giao và nguồn giao. |
| Ghi danh lộ trình | `PathEnrollment` | Bản ghi quan hệ giữa một nhân viên và một lộ trình được giao; lưu các thông tin tương tự `CourseEnrollment`. |
| Enrollment / ghi danh | `CourseEnrollment` hoặc `PathEnrollment` | Thuật ngữ chung cho bản ghi giao/ghi danh. Khi cần chính xác, nêu rõ ghi danh khóa học hay ghi danh lộ trình. |
| Người giao | `assignedBy` / `assignedById` | Tài khoản thực hiện giao đào tạo; không nhất thiết là người tạo khóa học. |
| Nguồn giao | `EnrollmentSource` | Nguồn tạo enrollment: `MANUAL`, `HRM` hoặc `AUTO_ONBOARDING`. |
| Deadline / hạn hoàn thành | `deadline` | Thời điểm cuối cùng nhân viên cần hoàn thành enrollment. Không nhầm với thời lượng làm quiz (`timeLimitMin`). |
| Đang thực hiện | `IN_PROGRESS` | Enrollment chưa hoàn tất và chưa quá hạn. Trong UI có thể hiển thị “Đang học” hoặc “Đang thực hiện” tùy ngữ cảnh. |
| Hoàn thành | `COMPLETED` | Enrollment hoặc mục học tập đã đáp ứng điều kiện hoàn thành. |
| Quá hạn | `OVERDUE` | Enrollment chưa hoàn tất khi deadline đã qua. |
| Bị khóa / đã mở | `LOCKED` / `UNLOCKED` | Trạng thái truy cập bài học/quiz theo enrollment và điều kiện tuần tự. Đây không phải trạng thái vai trò hoặc trạng thái publish. |
| Đã đạt | `PASSED` / `isPassed=true` | Kết quả quiz hoặc đánh giá năng lực đạt ngưỡng tương ứng; cần nêu rõ đang nói về quiz hay năng lực. |
| Chưa đạt / thiếu chuẩn | `GAP` | Trạng thái năng lực có điểm nhưng thấp hơn ngưỡng yêu cầu; không dùng để mô tả quiz chưa nộp. |
| Chưa đánh giá | `NOT_ASSESSED` | Chưa có điểm năng lực để so sánh với chuẩn. |

## 4. Quiz và năng lực

| Thuật ngữ chuẩn | Tên code/API | Định nghĩa và cách dùng |
|---|---|---|
| Điểm đạt quiz | `passingScore` | Ngưỡng phần trăm được cấu hình trên một quiz; mặc định hiện tại là 70%, giá trị backend chấp nhận từ 70 đến 100. |
| Điểm quiz | `score` | Điểm phần trăm của một lượt thi. Không đồng nhất với điểm năng lực đã tổng hợp theo kỹ năng. |
| Số lượt tối đa | `maxAttempts` | Số lần nộp quiz tối đa cho một người dùng; mặc định 3, DTO hiện cho phép 1–20. |
| Thời lượng quiz | `timeLimitMin` | Thời lượng làm quiz tính bằng phút (`1–240`) nếu được cấu hình. Khác với deadline enrollment; phiên thi khởi tạo và kiểm soát hết giờ phía server qua `POST /quizzes/:id/start` (`GAP-01` đã đóng, `MT-031` PASS). |
| Quiz học phần | `MODULE` | Loại quiz gắn với học phần. |
| Quiz cuối | `FINAL` | Giá trị `QuizType` dành cho quiz cuối. Không tự suy ra điều kiện mở khóa đặc biệt chỉ từ nhãn này; xem [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md). |
| Năng lực | Competency | Mức độ thể hiện kỹ năng của nhân viên, được đánh giá từ kết quả quiz theo logic hiện tại. |
| Ma trận năng lực | `CompetencyMatrix` | Dữ liệu tổng hợp theo cặp người dùng–kỹ năng, gồm điểm năng lực; Prisma hiện không có entity `Skill` riêng. |
| Điểm năng lực | `proficiencyScore` | Điểm tổng hợp theo kỹ năng. Hiện dùng best score từng quiz rồi lấy trung bình theo kỹ năng; không nhất thiết bằng điểm lượt thi mới nhất. |
| Chuẩn năng lực | `POSITION_REQUIRED_SCORES` | Điểm tối thiểu cần đạt theo cấp bậc: INTERN 60, FRESHER 70, JUNIOR 75, SENIOR 85, LEAD 90. |
| Thành thạo | `PROFICIENT` | Mức năng lực đã đạt chuẩn cấp bậc nhưng chưa chạm ngưỡng `ADVANCED`. |
| Nâng cao | `ADVANCED` | Mức năng lực cao; ngưỡng hiện tính `min(requiredScore + 15, 97)`. |
| Cần cải thiện | `NEEDS_IMPROVEMENT` | Mức năng lực có điểm nhưng dưới chuẩn yêu cầu của cấp bậc. |
| Chưa xếp loại | `UNRATED` | Mức hiển thị khi chưa có điểm năng lực. |

## 5. Vai trò và cấp bậc nhân sự

| Thuật ngữ chuẩn | Tên code/API | Định nghĩa và cách dùng |
|---|---|---|
| Vai trò hệ thống | `RoleCode` / `role` | Xác định quyền thao tác trong LMS. Các giá trị: `EMPLOYEE`, `TRAINER`, `HR`, `ADMIN`. |
| Học viên / nhân viên | `EMPLOYEE` | Người nhận khóa học/lộ trình, học nội dung, cập nhật tiến độ và nộp quiz. |
| Giảng viên | `TRAINER` | Người biên soạn khóa học thuộc phạm vi sở hữu, có thể giao khóa học và xem báo cáo theo quyền. |
| Nhân sự | `HR` | Vai trò quản lý lộ trình, giao đào tạo, theo dõi báo cáo và vận hành luồng HRM theo quyền backend. |
| Quản trị viên | `ADMIN` | Vai trò có quyền quản trị hệ thống theo các guard/service hiện hành. |
| Cấp bậc / vị trí nhân sự | `PositionLevel` / `position` | Cấp bậc nghề nghiệp dùng để nhắm đối tượng LearningPath và xác định chuẩn năng lực: `INTERN`, `FRESHER`, `JUNIOR`, `SENIOR`, `LEAD`. |

> **Phân biệt:** `role` trả lời “người dùng được phép làm gì”; `position` trả lời “nhân viên đang ở cấp bậc nào”. TRAINER/HR/ADMIN là vai trò, còn SENIOR/LEAD là cấp bậc.

## 6. Hệ thống và dữ liệu liên quan

| Thuật ngữ chuẩn | Tên code/API | Định nghĩa và cách dùng |
|---|---|---|
| HRM mô phỏng | Mock HRM | Nguồn dữ liệu nhân sự giả lập trong project; không gọi là tích hợp HRM production. |
| Đồng bộ nhân sự | HRM sync | Đưa dữ liệu nhân viên từ Mock HRM vào LMS và ghi log xử lý; không hàm ý đồng bộ hai chiều. |
| Scheduler / tác vụ định kỳ | Cron job | Tác vụ chạy theo lịch, ví dụ quét nhắc hạn; không phải người dùng nghiệp vụ. |
| Thông báo | `Notification` | Bản ghi thông báo trong ứng dụng cho người nhận; một số luồng còn thử gửi email nếu mailer được cấu hình. |
| Chống trùng | `dedupeKey` | Khóa định danh giúp ngăn tạo thông báo lặp cùng đối tượng, loại, ngày hạn và người nhận. |
| Phiên đăng nhập | `AuthSession` | Phiên đăng nhập gắn theo từng trình duyệt có hạn cố định 8 giờ, lưu hash refresh token (`lms_refresh`) và `tokenVersion` trong PostgreSQL. |
| Nhật ký quản trị tài khoản | `UserAuditLog` | Bản ghi kiểm toán bất biến ghi nhận các thao tác quản trị người dùng của `ADMIN` (`CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE`) trong cùng giao dịch. |
| Trợ lý AI học tập | AI Tutor (RAG) | Tính năng hỏi đáp học liệu dựa trên Retrieval-Augmented Generation (`pgvector` + Gemini) chỉ dành cho `EMPLOYEE` trong phạm vi bài học đã mở khóa. |
| Đoạn học liệu nhúng vector | `DocumentChunk` | Đoạn văn bản bóc tách từ bài học/PDF kèm vector embedding lưu trong PostgreSQL `pgvector`. |
| Phiên hội thoại AI | `AiChatSession` / `AiChatMessage` | Lịch sử các cuộc trò chuyện giữa học viên và AI Tutor kèm nguồn trích dẫn. |

## 7. Quy tắc biên tập và dịch thuật

1. Giữ nguyên tên kỹ thuật như `CourseEnrollment`, `PathEnrollment`, `passingScore`, `maxAttempts`, enum và error code trong bảng API, log và tiêu chí kiểm thử.
2. Trong tiếng Việt hướng người dùng, dùng “giao khóa học/lộ trình”, “ghi danh”, “hạn hoàn thành”, “học phần”, “bài học”, “lượt làm bài” và “ma trận năng lực”.
3. Luôn phân biệt `deadline` (hạn hoàn thành enrollment) với `timeLimitMin` (thời lượng quiz).
4. Luôn phân biệt `passingScore` (ngưỡng đạt của quiz) với `POSITION_REQUIRED_SCORES` (chuẩn năng lực theo cấp bậc).
5. Dùng nguyên dạng enum/status khi ghi acceptance criteria; lần đầu có thể ghi kèm nghĩa tiếng Việt trong ngoặc.

## 8. Tài liệu liên quan

- [SRS](./SRS.md)
- [Business Rules Catalog](./BUSINESS-RULES-CATALOG.md)
- [Use Cases](./USE-CASES.md)
- [User Stories & Acceptance Criteria](./ACCEPTANCE-CRITERIA.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [Business Process / BPMN](./BUSINESS-PROCESS.md)
- [Prisma schema](../../backend/prisma/schema.prisma)
