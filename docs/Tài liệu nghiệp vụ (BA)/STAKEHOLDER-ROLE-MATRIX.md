# Stakeholder & Role Matrix — Corporate LMS

## 1. Mục đích và cơ sở

Tài liệu xác định các bên liên quan của dự án và ma trận trách nhiệm/quyền của bốn vai trò ứng dụng EMPLOYEE, TRAINER, HR và ADMIN.

Ma trận quyền được tổng hợp từ controller/guard backend, API Reference và frontend RBAC. Backend là nguồn thực thi quyền cuối cùng; việc ẩn/hiện menu trên frontend không tự cấp quyền cho API.

| Thuộc tính | Giá trị |
|---|---|
| Dự án | Corporate LMS — NovaTech Solutions |
| Phiên bản | 1.0 — đề xuất theo hiện trạng repository |
| Trạng thái | Bản nháp cần Product Owner/nghiệp vụ xác nhận |
| Cơ sở kỹ thuật | API dưới `/api/v1`, JWT/RBAC, PostgreSQL và các module LMS hiện có |

## 2. Stakeholder register

**Power/Interest:** Cao = có quyền quyết định hoặc chịu ảnh hưởng lớn; Trung bình = tham gia theo phạm vi chuyên môn/vận hành.

| Stakeholder | Vai trò trong dự án | Nhu cầu / mối quan tâm | Trách nhiệm đề xuất | Power | Interest | Cách phối hợp |
|---|---|---|---|---|---|---|
| Ban quản lý / Sponsor | Chủ sở hữu mục tiêu nghiệp vụ | Hiệu quả đào tạo, năng lực nhân sự, chi phí và lợi ích đầu tư | Phê duyệt mục tiêu, phạm vi, KPI và các thay đổi quan trọng | Cao | Cao | Duyệt Vision/Scope, xem báo cáo theo kỳ, quyết định các điểm mở |
| Product Owner / BA | Đại diện nghiệp vụ | Yêu cầu rõ ràng, ưu tiên và nhất quán giữa nghiệp vụ/API/UI | Thu thập yêu cầu, duy trì SRS/Use Case/Business Rules, xác nhận acceptance criteria và điều phối quyết định | Cao | Cao | Workshop, review tài liệu, quản lý issue/decision log |
| Nhân viên — EMPLOYEE | Người học cuối | Nội dung được giao, tiến độ, deadline, kết quả và năng lực cá nhân | Tham gia học, hoàn thành bài, làm quiz và phản hồi trải nghiệm | Trung bình | Cao | Phỏng vấn người dùng, usability review, UAT |
| Giảng viên nội bộ — TRAINER | Người tạo nội dung/đánh giá | Công cụ soạn khóa học, học liệu, quiz và báo cáo lớp | Tạo/quản lý nội dung trong phạm vi sở hữu, giao khóa học và theo dõi kết quả theo scope | Cao trong phạm vi nội dung | Cao | Review luồng biên soạn, kiểm thử quyền sở hữu và UAT |
| HR / Đào tạo — HR | Chủ vận hành đào tạo và dữ liệu nhân sự | Lộ trình theo vị trí, giao đào tạo, báo cáo, competency và HRM | Quản lý lộ trình, giao khóa/lộ trình, theo dõi enrollment, báo cáo và vận hành đồng bộ HRM theo quyền | Cao trong nghiệp vụ đào tạo | Cao | Chốt business rules, kiểm thử báo cáo và quy trình HRM |
| Quản trị hệ thống — ADMIN | Chủ quản trị hệ thống | Tài khoản, vai trò, tính ổn định và quyền quản trị tổng thể | Quản lý người dùng/vai trò và quản trị nội dung, lộ trình, giao bài theo quyền backend | Cao | Cao | Phê duyệt quản trị truy cập, hỗ trợ vận hành và nghiệm thu |
| Nhóm phát triển | BA, Backend, Frontend, Assessment, QA/DevOps | Phạm vi rõ, API/schema ổn định, môi trường kiểm thử | Phân tích, xây dựng, tích hợp, kiểm thử và triển khai | Trung bình | Cao | Backlog, pull request, CI, review và demo |
| Mock HRM / hệ thống nhân sự tương lai | Tác nhân tích hợp | Trao đổi dữ liệu nhân viên và trạng thái đào tạo | Mock HRM hiện cấp dữ liệu mẫu; HRM thật cần hợp đồng tích hợp riêng | Thấp trong bản mock | Trung bình | API key/JWT ở hiện trạng; thống nhất giao thức trước tích hợp thật |
| QA / Đại diện nghiệm thu | Đảm bảo chất lượng | Tiêu chí có thể kiểm chứng và dữ liệu test đại diện | Xây dựng test case, kiểm thử quyền và luồng end-to-end, ghi nhận lỗi | Trung bình | Cao | Test plan, regression, UAT sign-off theo phân công đã duyệt |

> Danh sách trên phân biệt stakeholder nghiệp vụ/vận hành với các account role có trong ứng dụng. Ban quản lý, Sponsor, BA, Developer và QA không phải `RoleCode` trong LMS hiện tại.

## 3. Mô tả quyền theo vai trò ứng dụng

### 3.1 EMPLOYEE — Học viên

- Xem khóa học/lộ trình được giao và phạm vi nội dung của bản thân.
- Đọc nội dung đã được mở; bị chặn nếu chưa ghi danh hoặc chưa mở khóa.
- Đánh dấu bài học hoàn thành và xem tiến độ cá nhân.
- Làm quiz chính thức, xem điểm/lượt thi còn lại và gợi ý ôn tập.
- Xem dashboard/hồ sơ năng lực cá nhân, hồ sơ và thông báo.
- Không được biên soạn khóa học/quiz, giao bài hoặc quản trị người dùng.

### 3.2 TRAINER — Giảng viên

- Tạo và quản lý khóa học do mình sở hữu; biên soạn module, lesson, file PDF, quiz và câu hỏi.
- Giao khóa học đơn; xem/cập nhật deadline trong phạm vi enrollment do mình giao.
- Xem các báo cáo lớp/ma trận năng lực theo scope được service áp dụng.
- Xem danh sách EMPLOYEE rút gọn để phục vụ giao bài.
- Có thể xem/kiểm định cấu trúc lộ trình nhưng không có quyền tạo/sửa/xóa lộ trình.
- Có thể xem trước quiz; không được nộp quiz tính điểm chính thức theo controller hiện tại.
- Không quản trị user/role hoặc đồng bộ HRM.

### 3.3 HR — Nhân sự / Đào tạo

- Xem người dùng trong phạm vi API; không có quyền CRUD/phân vai như ADMIN.
- Tạo, sửa, archive lộ trình; thêm/gỡ/sắp thứ tự khóa học trong lộ trình theo ràng buộc nghiệp vụ.
- Giao khóa học đơn và giao lộ trình; xem enrollment theo phạm vi HR; gia hạn deadline và hủy enrollment theo quyền.
- Xem dashboard, báo cáo hoàn thành/quiz, ma trận năng lực và trạng thái đào tạo.
- Yêu cầu tính lại competency matrix.
- Xem quiz theo chế độ xem trước/biên soạn được API hiện tại cho phép; không được nộp quiz chính thức như EMPLOYEE.
- Vận hành HRM: đọc dữ liệu mock/đồng bộ bằng API key hoặc JWT HR; tra cứu log và training status.
- Không có quyền biên soạn khóa học như TRAINER hoặc quyền quản trị user/role như ADMIN.

### 3.4 ADMIN — Quản trị viên

- Tạo/sửa/xóa mềm user; thay đổi role; khóa/mở khóa tài khoản theo các ràng buộc bảo vệ ADMIN cuối cùng; tra cứu Nhật ký quản trị tài khoản (`/audit-logs`, `GET /api/v1/users/audit-logs`).
- Quản trị mọi khóa học, học phần, bài học, file và quiz.
- Quản trị mọi lộ trình và giao đào tạo; có quyền vượt qua một số giới hạn khóa nghiệp vụ được ghi trong service/API.
- Xem báo cáo toàn hệ thống, ma trận năng lực và yêu cầu tính lại.
- Vận hành HRM, xem sync logs/training status; endpoint mock hỗ trợ API key hoặc JWT ADMIN.
- Không nộp quiz tính điểm chính thức với vai trò ADMIN; chức năng này chỉ dành cho EMPLOYEE.

## 4. Ma trận quyền theo chức năng

Ký hiệu:

- **Có**: chức năng được cho phép trong phạm vi của role.
- **Scope**: chỉ dữ liệu cá nhân, khóa sở hữu, bài đã giao hoặc scope do backend xác định.
- **Xem/validate**: chỉ đọc hoặc kiểm định, không đồng nghĩa quyền chỉnh sửa.
- **Không**: không có quyền theo controller/API hiện hành.
- **Toàn quyền**: quyền quản trị hệ thống, vẫn chịu validation và ràng buộc dữ liệu nền tảng.

| Chức năng | EMPLOYEE | TRAINER | HR | ADMIN |
|---|---|---|---|---|
| Đăng nhập, hồ sơ, đổi mật khẩu | Có — cá nhân | Có — cá nhân | Có — cá nhân | Có — cá nhân |
| Thông báo | Scope — của mình | Scope — của mình | Scope — của mình | Scope — của mình |
| Xem danh sách người dùng | Không | Scope — EMPLOYEE rút gọn | Đọc theo API | Toàn quyền |
| Tạo/sửa/xóa user, gán role, khóa tài khoản | Không | Không | Không | Toàn quyền |
| Tra cứu Nhật ký quản trị tài khoản (`/audit-logs`) | Không | Không | Không | Toàn quyền |
| Xem danh mục/chi tiết khóa học | Scope — khóa được giao | Scope — chỉ khóa mình tạo | Scope — chỉ khóa đã publish | Toàn quyền |
| Tạo/sửa/xóa/publish khóa học | Không | Scope — khóa mình sở hữu | Không | Toàn quyền |
| Soạn module, lesson, upload file | Không | Scope — khóa mình sở hữu | Không | Toàn quyền |
| Xem bài học/PDF | Scope — cần enrollment và mở khóa | Theo quyền xem trước/scope | Theo quyền xem | Theo quyền quản trị |
| Tạo/sửa/xóa quiz và câu hỏi | Không | Scope — khóa mình sở hữu | Không | Toàn quyền |
| Xem quiz/đáp án cho mục đích quản trị | Không — đáp án bị ẩn | Xem đầy đủ đáp án (chỉ khóa mình tạo) | Xem đề ẩn đáp án (khóa đã publish) | Quản trị (đầy đủ đáp án) |
| Nộp quiz chính thức | Có — nếu đã mở khóa/còn lượt | Không | Không | Không |
| Xem lộ trình | Scope — lộ trình được giao | Có | Có | Có |
| Kiểm định lộ trình | Không | Xem/validate | Có | Có |
| Tạo/sửa/archive lộ trình | Không | Không | Có | Toàn quyền |
| Giao khóa học đơn | Không | Có | Có | Có |
| Giao lộ trình | Không | Không | Có | Có |
| Xem enrollment | Scope — của mình | Scope — bài mình giao hoặc thuộc khóa mình tạo | Theo scope HR | Toàn hệ thống |
| Gia hạn deadline | Không | Scope — bài mình giao hoặc thuộc khóa mình tạo | Có | Có |
| Hủy enrollment | Không | Không | Có | Có |
| Cập nhật tiến độ bài học | Có — của mình | Không | Không | Không |
| Dashboard | Cá nhân | Theo phạm vi lớp/khóa | Tổ chức | Tổ chức |
| Báo cáo hoàn thành/quiz | Không | Theo scope | Có | Có |
| Ma trận năng lực | Cá nhân | Theo scope | Có | Có |
| Tính lại ma trận năng lực | Không | Không | Có | Có |
| Đồng bộ dữ liệu HRM | Không | Không | Có — API key hoặc JWT HR | Có — API key hoặc JWT ADMIN |
| Xem HRM sync log/training status | Không | Không | Có | Có |
| Healthcheck | Public endpoint | Public endpoint | Public endpoint | Public endpoint |
| Hỏi đáp AI Tutor & quản lý phiên chat (`/ai/chat`, `/ai/sessions`) | Có — chỉ trong học liệu đã mở khóa (15 câu/60s) | Không | Không | Không |
| Lập chỉ mục vector AI (`/ai/index/*`) | Không | Có — tái lập chỉ mục theo bài học | Không | Toàn quyền (theo bài học & toàn hệ thống) |

## 5. RACI đề xuất cho hoạt động nghiệp vụ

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
| Giao khóa/lộ trình | I | C | R (khóa đơn) | R | A* | I | C |
| Học và hoàn tất đánh giá | I | I | C | I | I | R | C |
| Quản trị người dùng/role | I | C | I | C | R/A* | I | C |
| Kiểm thử hệ thống/UAT | A* | C | C | C | C | C | R |
| Phê duyệt phát hành | A* | C | I | C | R | I | C |

`A*` cần được xác nhận bởi cơ cấu tổ chức dự án; backend chỉ enforce quyền thao tác, không định nghĩa người phê duyệt nghiệp vụ.

## 6. Nguyên tắc phân quyền và kiểm soát

1. **Least privilege:** chỉ cấp quyền đủ để hoàn thành nhiệm vụ của vai trò.
2. **Server is authoritative:** backend guard/service xác minh role, ownership, enrollment và data scope; frontend chỉ hỗ trợ trải nghiệm.
3. **Ownership:** TRAINER chỉ thay đổi nội dung khóa mình sở hữu; quyền đọc danh sách nhân viên của TRAINER ở dạng rút gọn.
4. **Personal data scope:** thông báo, tiến độ, hồ sơ và dữ liệu năng lực cá nhân phải được giới hạn theo người dùng đăng nhập.
5. **Admin separation:** chỉ ADMIN quản trị tài khoản/vai trò; hệ thống có chặn một số thao tác gây mất ADMIN cuối cùng hoặc tự khóa.
6. **HRM integration:** mock HRM hiện yêu cầu `x-api-key` hoặc JWT HR/ADMIN cho endpoint liệt kê/đồng bộ; hệ thống HRM thực tế cần threat model và phân quyền riêng.
7. **Privileged answer visibility:** đáp án/lời giải quiz chỉ dành cho luồng xem trước/quản trị; không trả cho học viên trước khi nộp.

## 7. Điểm cần xác nhận

1. Ai là Sponsor/Product Owner có quyền phê duyệt Vision, KPI và thay đổi phạm vi?
2. HR có được xem toàn bộ thông tin nhân viên hay chỉ dữ liệu cần cho hoạt động đào tạo?
3. Có chấp nhận TRAINER/HR xem đáp án và lời giải quiz trong chế độ xem trước không?
4. Ai là người chịu trách nhiệm cuối cùng phê duyệt nội dung học liệu, lộ trình và tiêu chí năng lực?
5. HRM thật sẽ dùng service account/API key, JWT hay cơ chế danh tính riêng? Có cần audit cho từng thao tác sync không?
6. Quy trình xử lý xung đột giữa quyền ADMIN “toàn quyền” và quy tắc bảo vệ lịch sử đào tạo sẽ được phê duyệt ra sao?

## 8. Tài liệu tham chiếu

- [Project Vision / Scope](./PROJECT-VISION-SCOPE.md)
- [SRS](./SRS.md)
- [Use Cases](./USE-CASES.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [Frontend RBAC](../../frontend/src/lib/rbac.ts)
- [Backend controllers](../../backend/src)
- [API guide](../../backend/guideAPI.md)
- [Phân công nhóm trong README](../../README.md)

