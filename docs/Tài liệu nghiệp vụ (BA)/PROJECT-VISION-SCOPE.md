# Project Vision & Scope

## 1. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| Dự án | Corporate LMS — NovaTech Solutions |
| Mã đề tài | DT02 |
| Phiên bản | 1.3 — đồng bộ hiện trạng repository |
| Ngày | 10/12/2026 (Đồng bộ mã nguồn ngày 02/01/2027, nhánh `develop` sau PR #101–#131, commit `9489640`) |
| Trạng thái | Bản đồng bộ theo mã nguồn hiện hành; các điểm mở cho Production tại Mục 10 cần Product Owner xác nhận trước khi vận hành chính thức |
| Quy mô mục tiêu | 150 nhân viên theo bài toán NovaTech Solutions (đã dựng đủ 150 học viên trên Azure Staging và kiểm chứng chịu tải `k6` 150 VU đồng thời) |

> Cần phân biệt rõ giữa bộ dữ liệu seed mẫu cho CI (`prisma/seed.ts`: 100 tài khoản, 230 câu hỏi), bộ Content Bank đang chạy trên Azure Staging (`prisma/import-training-data.ts`: 150 học viên, 20 khóa thật, 380 câu hỏi) và quy mô vận hành Production chính thức (cần duyệt thêm SLA uptime, RPO và backup tự động off-site).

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

Hệ thống triển khai đầy đủ 10 nhóm chức năng cốt lõi trên 20 trang App Router, 16 controllers / 91 REST endpoints và 24 bảng PostgreSQL (11 migrations):

- Tài khoản, phòng ban và phân quyền: đăng nhập JWT kèm phiên làm việc cố định 8 giờ và refresh token xoay vòng (`auth_sessions`), buộc đổi mật khẩu lần đầu, hồ sơ cá nhân, phân quyền 4 vai trò. Quản trị viên quản lý danh mục phòng ban (`departments`), chuyển nhân sự an toàn trong giao dịch `Serializable` (có kiểm tra `expectedCount`, `ON UPDATE CASCADE`/`ON DELETE RESTRICT`) và tra cứu Nhật ký quản trị bất biến gồm 35 loại thao tác thuộc 6 nhóm (`/audit-logs`).
- Quản lý nội dung đào tạo: biên soạn khóa học gắn chuẩn 4 nhóm kỹ năng cố định (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), quản lý học phần và bài học dạng VIDEO, PDF (tải lên tối đa 20 MB, kiểm tra `%PDF-`) hoặc MARKDOWN (soạn trực tiếp hoặc tải tệp `.md` UTF-8 tối đa 1 MB).
- Kiểm tra và đánh giá (Quiz): tạo đề trắc nghiệm 1 đáp án đúng (`2–6` phương án `A–F`), bật hoặc tắt trộn thứ tự câu hỏi (`shuffleQuestions`, mặc định bật, không tạo phiên bản đề mới), sửa cấu hình an toàn nhờ khóa lạc quan (`expected`, trả `409` khi xung đột). Trước khi bắt đầu làm bài, học viên chỉ thấy số câu và lịch sử thi; khi vào thi, hệ thống mở phiên `quiz_sessions` bền vững trên PostgreSQL, đóng băng snapshot đề (`quizSnapshot`), lưu mã phiên bản (`versionId` SHA-256 theo thứ tự biên soạn UUID v7), chặn xóa đề đã có lượt thi kể cả với `ADMIN`, giới hạn số lượt và gợi ý bài ôn tập khi chưa đạt.
- Trợ lý AI Tutor (RAG): hỗ trợ học viên hỏi đáp trên học liệu đã mở khóa bằng `pgvector` và Google Gemini kèm trích dẫn nguồn. Phân hệ đã triển khai hoàn chỉnh ở backend, frontend, có Playwright UI E2E và kiểm chứng trên Azure Staging, được giữ tách riêng ngoài bộ 44 ca UAT chức năng MVP đợt đầu.
- Lộ trình học tập: tạo và sắp xếp khóa học theo 5 cấp bậc (`INTERN` đến `LEAD`), kiểm định điều kiện cấu trúc trước khi giao.
- Giao đào tạo và gia hạn: giao khóa học hoặc lộ trình cho cá nhân hoặc nhóm theo phòng ban, cấp bậc; gia hạn đơn lẻ hoặc gia hạn hàng loạt theo 3 chế độ `COURSE`, `PATH`, `MIXED` (`POST /enrollments/extend`) với khóa lạc quan `previousDeadline`, hoàn tác nguyên tử, gửi thông báo gia hạn và ghi `DEADLINE_CHANGE`; hủy ghi danh nhưng vẫn giữ lịch sử học và kết quả thi trong báo cáo.
- Học tập và tiến độ: theo dõi nội dung được giao, đánh dấu hoàn thành bài học, tính phần trăm tiến độ và mở khóa tuần tự theo quy tắc thống nhất `requiredLessons`.
- Thông báo: danh sách thông báo phân trang, đánh dấu đã đọc, nhắc hạn theo mốc D-3/D-1/D-0, thông báo gia hạn và tự động đánh dấu quá hạn.
- Báo cáo và ma trận năng lực: trang tổng quan vận hành theo vai trò hỗ trợ lọc Năm/Quý, cảnh báo quá hạn có drill-down và 5 biểu đồ tương tác; báo cáo hoàn thành và điểm quiz lọc theo kỳ; ma trận năng lực cố định theo 4 nhóm kỹ năng chuẩn (chỉ tính `EMPLOYEE` đang hoạt động, bỏ qua lượt `EXPIRED`) và xuất Excel khớp đủ 5 bộ lọc.
- Đồng bộ HRM mô phỏng: đọc danh sách nhân sự mẫu, đồng bộ vào LMS (`POST /hrm/sync-users`) có đối chiếu danh mục phòng ban, giữ nguyên trạng thái khóa của tài khoản bị khóa thủ công, từ chối tài khoản đã xóa mềm, lưu nhật ký đồng bộ và hiển thị trạng thái đào tạo tổng hợp.
- Đóng gói, bảo mật vận hành và kiểm thử: Docker Compose 4 container local và 5 container Staging qua Nginx đứng sau Caddy v2 (HTTPS) với `TRUST_PROXY_HOPS=2`, `THROTTLE_GLOBAL_LIMIT=200`, `ENABLE_SWAGGER`; dữ liệu Content Bank 20 khóa thật / 380 câu hỏi + AI RAG 43/43 bài đã nạp trên Azure Staging; kiểm chứng chịu tải `k6` 150 VU đạt 0% lỗi (`p95 = 809.76 ms`) và diễn tập Backup/Restore RTO `2.00s`; CI Gate chạy bắt buộc ESLint, 279/279 Jest unit tests, 27 API E2E và 26 UI Smoke E2E.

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
- Cam kết vận hành Production về SLA uptime, chính sách RPO/failover đa vùng, sao lưu tự động off-site và kế hoạch khôi phục thảm họa dài hạn *(môi trường Azure Staging đã kiểm chứng chịu tải 150 VU và diễn tập khôi phục dữ liệu RTO `2.00s`)*.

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

- Quy mô mục tiêu là 150 nhân viên; trên Azure Staging đã nạp đủ 150 học viên mẫu thuộc 4 phòng ban qua `import-training-data.ts`, còn bộ `seed.ts` (100 tài khoản) dùng riêng cho kiểm thử tự động CI. Cả hai đều là dữ liệu kiểm thử/demo, không phải danh sách nhân sự thật.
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
| R-02 | Quy tắc số lượng bước của lộ trình (đã chốt cho MVP tại `TBC-03`). | Baseline MVP áp dụng 13 lộ trình theo 5 cấp bậc kết hợp chuyên môn, số chặng linh hoạt có Quiz ở học phần cuối. | Xác nhận lại nếu vận hành Production cần áp khung số chặng cố định. |
| R-03 | Mặc định khóa tuần tự (`STRICT_LESSON_ORDER=false`) và yêu cầu tuần tự cấp bài học. | Luồng học giữa các môi trường có thể khác kỳ vọng nếu thay đổi cấu hình. | Chốt phạm vi áp dụng ở Production (theo khóa/học phần như MVP hay siết tới từng bài học). |
| R-04 | HRM mới là mock. | Chưa chứng minh được đồng bộ Production, cơ chế retry hay fallback khi hệ thống HRM thật gián đoạn. | Đặc tả API, xác thực, lịch đồng bộ, xử lý nghỉ việc và retry cho HRM thật ở Phase 2. |
| R-05 | Công thức năng lực đã chốt cho MVP (4 nhóm kỹ năng `COURSE_SKILLS`, trung bình `bestScore` theo kỹ năng, bỏ lượt `EXPIRED`). | Báo cáo năng lực sẽ thay đổi nếu doanh nghiệp mở rộng thêm kỹ năng hoặc đổi cách tính. | HR/PO phê duyệt chính thức danh mục kỹ năng và công thức khi áp dụng đánh giá nhân sự thật. |
| R-06 | Đã có bằng chứng tải 150 VU (`p95 = 809.76 ms`, `0%` lỗi) và diễn tập khôi phục dữ liệu RTO `2.00s` trên Azure Staging; chưa chốt cam kết vận hành Production. | Đủ cơ sở nghiệm thu Demo/Staging nhưng chưa đủ cho vận hành Production dài hạn. | Phê duyệt SLA uptime, RPO, lịch backup tự động off-site, cảnh báo và cơ chế failover. |

## 11. Điều kiện chốt tài liệu phạm vi

Tài liệu Vision & Scope được coi là bản chốt nghiệm thu khi:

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
