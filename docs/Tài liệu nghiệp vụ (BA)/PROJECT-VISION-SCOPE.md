# Project Vision & Scope

## 1. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| Dự án | Corporate LMS — NovaTech Solutions |
| Mã đề tài | DT02 |
| Phiên bản | 1.2 — đồng bộ hiện trạng repository |
| Ngày | 10/12/2026 (Cập nhật đồng bộ mã nguồn: 01/01/2027 — `develop` sau PR #101–#124 & deploy Azure Staging run `52883308646`) |
| Trạng thái | Bản nháp; cần Product Owner/nghiệp vụ xác nhận |
| Quy mô mục tiêu | Khoảng 150 nhân viên theo README dự án |

> Quy mô 150 nhân viên là quy mô mục tiêu được nêu trong README, không phải số lượng tài khoản hiện có trong dữ liệu seed hoặc bằng chứng về khả năng tải production.

## 2. Bối cảnh và vấn đề

NovaTech Solutions cần quản lý đào tạo nội bộ và đánh giá năng lực nhân viên. Theo mô tả dự án, quy trình hiện tại dựa nhiều vào bảng tính và thao tác thủ công, dẫn đến nhu cầu tập trung hóa:

- Danh mục khóa học, học liệu, câu hỏi và lộ trình học.
- Việc giao khóa học/lộ trình, hạn hoàn thành và trạng thái học tập.
- Kết quả kiểm tra và thông tin năng lực nhân viên.
- Báo cáo cho học viên, giảng viên, HR và quản trị viên.

Tài liệu hiện có không cung cấp số đo định lượng về thời gian xử lý, tỷ lệ hoàn thành hoặc sai lệch dữ liệu của quy trình cũ. Các lợi ích định lượng cần được đo baseline trước khi cam kết mục tiêu.

## 3. Tầm nhìn sản phẩm

> Xây dựng một cổng đào tạo nội bộ tập trung, nơi nhân viên được giao và theo dõi lộ trình học phù hợp, giảng viên quản lý học liệu và đánh giá, còn HR/quản trị viên có dữ liệu tập trung để theo dõi tiến độ đào tạo và năng lực nhân sự.

Hệ thống hướng tới một chu trình liên tục:

**Xác định nhu cầu đào tạo → biên soạn nội dung → giao khóa/lộ trình → học và đánh giá → theo dõi tiến độ/năng lực → cải thiện chương trình đào tạo.**

## 4. Mục tiêu

### 4.1 Mục tiêu nghiệp vụ

1. Tập trung quản lý đào tạo nội bộ thay cho quy trình phân tán qua bảng tính.
2. Chuẩn hóa cách giao khóa học/lộ trình theo nhân viên, phòng ban hoặc cấp bậc.
3. Theo dõi tiến độ, deadline, kết quả quiz và các nội dung cần ôn tập.
4. Cung cấp báo cáo đào tạo và ma trận năng lực phục vụ HR, giảng viên và quản trị.
5. Tạo nền tảng để kết nối dữ liệu nhân sự; hiện tại luồng HRM mới ở dạng mô phỏng.

### 4.2 Mục tiêu sản phẩm/kỹ thuật

- Cung cấp giao diện web cho bốn vai trò: EMPLOYEE, TRAINER, HR và ADMIN.
- Cung cấp REST API có xác thực, phân quyền và tài liệu Swagger.
- Lưu dữ liệu nghiệp vụ trong PostgreSQL; hỗ trợ Redis cache và lưu trữ file PDF.
- Có thể chạy qua Docker Compose và kiểm thử bằng CI/E2E.

## 5. Đối tượng và giá trị

| Đối tượng | Nhu cầu | Giá trị mong đợi |
|---|---|---|
| EMPLOYEE | Biết cần học gì, hạn nào, tiến độ và điểm năng lực của bản thân. | Lộ trình học rõ ràng, nội dung mở theo quy tắc, có phản hồi sau kiểm tra. |
| TRAINER | Tạo học liệu/quiz, giao khóa học và xem kết quả trong phạm vi phụ trách. | Quản lý nội dung và hoạt động đào tạo tập trung hơn. |
| HR | Quản lý lộ trình, giao đào tạo, theo dõi nhân viên và báo cáo. | Có góc nhìn tổng hợp hơn về tình trạng đào tạo và năng lực. |
| ADMIN | Quản trị người dùng, vai trò và vận hành hệ thống. | Quản lý tập trung quyền truy cập và cấu hình nội dung. |
| Ban quản lý | Theo dõi mức độ hoàn thành đào tạo và khoảng thiếu hụt kỹ năng. | Có dữ liệu hỗ trợ quyết định đào tạo; chất lượng quyết định phụ thuộc dữ liệu và công thức nghiệp vụ được chốt. |

## 6. Phạm vi trong dự án

### 6.1 Chức năng trong phạm vi

- **Tài khoản, phòng ban và phân quyền:** đăng nhập JWT kèm phiên làm việc 8 giờ & refresh token xoay vòng (`auth_sessions`), đổi mật khẩu bắt buộc, hồ sơ cá nhân, vai trò, quản trị người dùng, quản trị danh mục phòng ban (`departments`) kèm điều chuyển nhân sự an toàn (giao dịch `Serializable` có `expectedCount`, `ON UPDATE CASCADE`/`ON DELETE RESTRICT`) và Nhật ký quản trị hệ thống bất biến mở rộng **35 loại thao tác thuộc 6 nhóm** (`/audit-logs`, `user_audit_logs`).
- **Quản lý nội dung:** khóa học gắn chuẩn **4 nhóm kỹ năng cố định (`COURSE_SKILLS`: `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`)**, học phần, bài học VIDEO/PDF/MARKDOWN (hỗ trợ tải lên tệp PDF `<= 20 MB` và tệp `.md` UTF-8 `<= 1 MB` — PR #93).
- **Quiz:** cấu hình quiz (gồm tùy chọn trộn thứ tự câu hỏi `shuffleQuestions` mặc định bật không tạo `versionId` mới và khóa lạc quan `expected` trả `409` khi chỉnh sửa đồng thời — PR #124), câu hỏi trắc nghiệm MCQ 1 đáp án đúng (`DEC-QUIZ-01`), xóa mềm câu hỏi bảo toàn lịch sử, nhập câu hỏi Excel, ẩn danh sách câu hỏi trước khi bắt đầu phiên cho `EMPLOYEE` (`questionCount`, `questions: []`), phiên thi bền vững trên PostgreSQL (`quiz_sessions` thay thế Redis) kèm chụp snapshot đề (`quizSnapshot`) và quản lý lịch sử phiên bản đề (`versionId` SHA-256 theo thứ tự biên soạn UUID v7, `/quizzes/:id/versions*`), chặn xóa quiz (`422`) cho cả `ADMIN` và `TRAINER` khi đã có lượt thi/phiên thi, chấm điểm, giới hạn lượt thi và gợi ý ôn tập.
- **Trợ lý AI Tutor (RAG):** hỏi đáp kiến thức dựa trên học liệu đã mở khóa dùng PostgreSQL `pgvector` + Google Gemini cho `EMPLOYEE` (đã triển khai Backend, UI, Playwright UI E2E và verify PASS trên Azure Staging; chốt giữ ngoài phạm vi 44 ca UAT chức năng MVP đợt này).
- **Lộ trình:** quản lý lộ trình theo vị trí, sắp thứ tự khóa học và kiểm định cấu trúc.
- **Giao đào tạo:** giao khóa học hoặc lộ trình cho cá nhân/nhóm, đặt deadline, theo dõi/hủy ghi danh và **gia hạn hàng loạt đa khóa/lộ trình** (`POST /enrollments/extend` hỗ trợ `COURSE`, `PATH`, `MIXED` với khóa lạc quan `previousDeadline`, hoàn tác nguyên tử, thông báo gia hạn và nhật ký `DEADLINE_CHANGE`; `TRAINER` không gia hạn `PATH`); bảo toàn lịch sử hoàn thành trong báo cáo khi khóa học bị xóa mềm (PR #97).
- **Học tập:** xem nội dung đã giao, đánh dấu hoàn thành, tính tiến độ và mở khóa theo công thức thống nhất (`requiredLessons`).
- **Thông báo:** danh sách thông báo có phân trang, đánh dấu đã đọc, nhắc deadline, thông báo gia hạn (`DEADLINE_REMINDER`) và đánh dấu quá hạn.
- **Báo cáo/năng lực:** dashboard vận hành nâng cấp (`/dashboard` — `Tổng quan đào tạo`) có bộ lọc Năm/Quý, biểu ngữ quá hạn drill-down và 5 biểu đồ tương tác (`roster`, `monthlyAttempts`); báo cáo hoàn thành/quiz hỗ trợ lọc năm/quý & khóa đã xóa còn lịch sử; ma trận năng lực cố định theo 4 nhóm kỹ năng `COURSE_SKILLS` (chỉ tính `EMPLOYEE` đang hoạt động, bỏ qua lượt `EXPIRED`) và xuất Excel khớp đủ 5 bộ lọc (PR #91, #97).
- **HRM mô phỏng:** lấy dữ liệu nhân viên mock, đồng bộ vào LMS (`POST /hrm/sync-users` bảo toàn tài khoản đang khóa `isActive: false`, không tự gán lộ trình cho tài khoản bị khóa, đối chiếu danh mục `departments` và từ chối tài khoản xóa mềm `FAILED`), lưu log và xem trạng thái đào tạo.
- **Vận hành, giao diện & kiểm thử:** 20 trang App Router (Staff Sidebar tổ chức theo 3 nhóm `Đào tạo`, `Theo dõi và báo cáo`, `Quản trị hệ thống` — PR #106), 16 controllers / 91 REST endpoints, 24 bảng PostgreSQL (11 migrations), dữ liệu Content Bank 20 khóa thật / 380 câu hỏi + AI Tutor RAG 43/43 bài (`674` đoạn) đã nạp trên Azure Staging, healthcheck, Swagger, Docker Compose local/staging, Nginx reverse proxy, CD tự động kèm tùy chọn nạp Content Bank/AI RAG (`.github/workflows/cd.yml` — PR #121) và CI Gate chạy bắt buộc (Frontend ESLint nghiêm ngặt, 269/269 Jest unit tests, 27 API E2E và 26 Playwright UI Smoke E2E).

### 6.2 Vai trò trong phạm vi

- **EMPLOYEE:** học tập, làm quiz, xem tiến độ/năng lực cá nhân, thông báo và hồ sơ.
- **TRAINER:** biên soạn khóa mình sở hữu, giao khóa học, xem báo cáo theo scope.
- **HR:** quản lý lộ trình, giao khóa/lộ trình, xem báo cáo, vận hành HRM.
- **ADMIN:** quản trị người dùng và quyền; quản lý nội dung, lộ trình, giao bài và báo cáo toàn hệ thống.

Quyền cụ thể của API được mô tả trong [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md); các quyền frontend không thay thế kiểm tra quyền phía backend.

## 7. Ngoài phạm vi của baseline hiện tại

Các nội dung dưới đây không được repository hiện tại chứng minh là đã triển khai hoàn chỉnh. Nếu cần, cần đưa vào phạm vi và lập yêu cầu riêng:

- Tích hợp production hai chiều với HRM thật; endpoint HRM hiện sử dụng dữ liệu mock.
- Ứng dụng native iOS/Android.
- SSO/Identity Provider, SCIM provisioning hoặc đồng bộ đa hệ thống danh tính.
- Lớp học trực tuyến đồng bộ, hội nghị video, chat hoặc giám sát thi từ xa.
- Hỗ trợ SCORM/xAPI hoặc nhập khóa học từ các nền tảng chuẩn e-learning khác.
- Cấp chứng chỉ điện tử, thanh toán, tuyển dụng, chấm công hoặc tính lương.
- Định nghĩa KPI/OKR nhân viên ngoài các chỉ số học tập và năng lực đang có.
- Cam kết production về tải đồng thời, uptime, SLA, backup, RPO/RTO, đa vùng hoặc disaster recovery.

## 8. Tiêu chí thành công và nghiệm thu đề xuất

### 8.1 Tiêu chí chức năng có thể kiểm chứng

1. Bốn vai trò đăng nhập được; thao tác ngoài quyền bị backend từ chối.
2. TRAINER/ADMIN tạo và xuất bản được nội dung hợp lệ; các điều kiện publish được kiểm tra.
3. HR/ADMIN giao được khóa học/lộ trình với deadline; người học nhìn thấy enrollment của mình.
4. EMPLOYEE truy cập đúng nội dung được giao; nội dung bị khóa hoặc không được giao bị từ chối.
5. Hoàn thành bài học và nộp quiz cập nhật tiến độ/lượt thi; đáp án không bị lộ trước khi nộp.
6. Báo cáo, ma trận năng lực và trạng thái ghi danh phản ánh dữ liệu đã tạo trong các kịch bản nghiệm thu.
7. HRM mock tạo/cập nhật user và ghi log; endpoint được bảo vệ bằng API key hoặc JWT HR/ADMIN.
8. Các kịch bản P0 đã thống nhất có test pass trên môi trường nghiệm thu; CI build/test hiện hành phải xanh.

### 8.2 Chỉ số lợi ích nghiệp vụ cần baseline

Các chỉ số sau là **đề xuất đo lường**, chưa phải target đã được phê duyệt:

| Chỉ số | Cách đo đề xuất | Baseline/target |
|---|---|---|
| Tỷ lệ hoàn thành đúng hạn | Số enrollment hoàn thành trước deadline / tổng enrollment đến hạn. | Cần đo baseline và thống nhất mục tiêu. |
| Thời gian giao khóa/lộ trình | Thời gian từ lúc chọn nội dung đến khi nhân viên nhận được assignment. | Cần đo quy trình hiện tại và quy trình LMS. |
| Tỷ lệ bao phủ đào tạo | Nhân viên có enrollment phù hợp / tổng nhân viên thuộc đối tượng cần đào tạo. | Cần thống nhất đối tượng và kỳ đo. |
| Mức đầy đủ hồ sơ năng lực | Nhân viên có dữ liệu đánh giá / tổng nhân viên thuộc phạm vi báo cáo. | Cần xác định định nghĩa “đã đánh giá”. |
| Khối lượng thao tác thủ công | Số bước/bảng tính cần xử lý cho mỗi đợt đào tạo. | Cần khảo sát quy trình hiện tại. |

Không nên đặt một con số mục tiêu cho các chỉ số này trước khi có baseline và chủ sở hữu nghiệp vụ phê duyệt.

## 9. Giả định, phụ thuộc và ràng buộc

- Quy mô mục tiêu là khoảng 150 nhân viên; repository có dữ liệu seed phục vụ demo/kiểm thử, không phải danh sách production.
- Nhân viên có một vai trò chính và một cấp bậc trong mô hình hiện tại.
- Cấp bậc hiện có: INTERN, FRESHER, JUNIOR, SENIOR, LEAD.
- Điểm đạt quiz mặc định được tài liệu hóa là 70%; ngưỡng có thể cấu hình trong giới hạn hiện tại.
- Chuẩn năng lực theo cấp bậc hiện có trong hệ thống: 60/70/75/85/90; công thức đã triển khai cố định trên 4 nhóm kỹ năng chuẩn (`COURSE_SKILLS`), chỉ tính `EMPLOYEE` đang hoạt động, bỏ qua lượt `EXPIRED`, lấy điểm cao nhất từng quiz rồi trung bình theo nhóm kỹ năng (cần PO xác nhận nếu thay đổi).
- Cấu trúc lộ trình và quy tắc mở khóa có khác biệt giữa mô tả giao diện và hành vi validator/cấu hình; cần chốt trước nghiệm thu nghiệp vụ.
- HRM mock dùng API key hoặc JWT HR/ADMIN theo controller hiện tại; giao thức tích hợp HRM thật chưa nằm trong baseline.
- Hệ thống phụ thuộc PostgreSQL; một số chức năng phụ thuộc Redis và storage file.

## 10. Rủi ro và vấn đề cần quyết định

| ID | Vấn đề/rủi ro | Tác động | Quyết định cần có |
|---|---|---|---|
| R-01 | Chưa có baseline/KPI quy trình đào tạo thủ công. | Không định lượng được lợi ích sau triển khai. | Khảo sát quy trình hiện tại và phê duyệt chỉ số/target. |
| R-02 | Quy tắc số lượng bước của lộ trình chưa thống nhất. | Có thể khác kỳ vọng khi giao hoặc nghiệm thu lộ trình. | Chọn lộ trình linh hoạt hay cấu trúc cố định. |
| R-03 | Mặc định khóa tuần tự có cấu hình và E2E mô tả khác nhau theo dữ liệu. | Luồng học có thể không đồng nhất giữa môi trường. | Chốt giá trị mặc định và cấp độ áp dụng. |
| R-04 | HRM mới là mock. | Không chứng minh được đồng bộ production, retry hoặc tính nhất quán dữ liệu. | Đặc tả API, xác thực, đồng bộ, xử lý nghỉ việc và retry cho HRM thật. |
| R-05 | Công thức competency mới chốt ở mức triển khai kỹ thuật (4 nhóm kỹ năng `COURSE_SKILLS`, trung bình max score theo kỹ năng, bỏ `EXPIRED`). | Báo cáo năng lực có thể bị hiểu khác nếu chính sách nghiệp vụ mở rộng thêm kỹ năng hoặc đổi công thức. | Xác nhận chính thức công thức điểm, danh mục 4 kỹ năng, trạng thái chưa đánh giá và tần suất tính. |
| R-06 | Chưa có yêu cầu production về hiệu năng/khả dụng/backup. | Chưa đủ cơ sở nghiệm thu vận hành production. | Xác định SLA, tải, backup, RPO/RTO và quy trình vận hành. |

## 11. Định nghĩa thành công của tài liệu/phạm vi

Tài liệu Vision/Scope có thể được coi là baseline khi:

- Product Owner/nghiệp vụ phê duyệt vấn đề, mục tiêu và ranh giới trong/ngoài phạm vi.
- Từng vai trò người dùng và trách nhiệm của họ được thống nhất.
- Các điểm mở ở mục 10 được quyết định hoặc ghi rõ là chưa nằm trong đợt nghiệm thu.
- Mỗi yêu cầu ưu tiên cao được truy vết đến SRS/Use Case và test/UAT tương ứng.

## 12. Tài liệu liên quan

- [Stakeholder & Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md)
- [Business Process / BPMN](./BUSINESS-PROCESS.md)
- [SRS](./SRS.md)
- [Use Cases](./USE-CASES.md)
- [Sơ đồ luồng hệ thống](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/SYSTEM-FLOWS.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [README dự án](../../README.md)
