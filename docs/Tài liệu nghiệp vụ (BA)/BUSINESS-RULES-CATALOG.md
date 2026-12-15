# Business Rules Catalog — Corporate LMS

## 1. Mục đích và cách đọc

Catalog ghi lại quy tắc nghiệp vụ đang được thực thi trong repository, tách biệt với cấu hình mặc định và các chính sách còn cần Product Owner/HR xác nhận. Đây là mô tả hiện trạng để làm baseline SRS/UAT, không phải quyết định thay cho chủ sở hữu nghiệp vụ. ID `BRC-*` được dùng riêng cho catalog để không trùng các mã `BR-*` đã có trong SRS.

| Trạng thái | Ý nghĩa |
|---|---|
| **Đã triển khai** | Có logic/ràng buộc backend hoặc schema thực thi. |
| **Có cấu hình** | Hành vi có thể thay đổi theo dữ liệu/cấu hình môi trường. |
| **Cần xác nhận** | Repository chưa đủ căn cứ để kết luận chính sách mong muốn; hoặc mô tả sản phẩm và code chưa khớp. |

## 2. Quiz và lượt thi

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-01 | Quiz đạt khi điểm phần trăm lớn hơn hoặc bằng `passingScore` của quiz. | Mặc định **70%**; backend chấp nhận cấu hình **70–100%**. Điểm = số câu trả lời đúng / số câu active × 100. | **Đã triển khai.** Cấu hình `QUIZ_PASS_MIN` có trong schema biến môi trường nhưng chưa được logic chấm điểm dùng; không nên hiểu là đổi được ngưỡng dưới 70%. |
| BRC-02 | Số lượt nộp quiz bị giới hạn theo `maxAttempts`. | Mặc định **3 lượt**; DTO cho phép **1–20**. Hết lượt thì backend từ chối submit với `QUIZ_MAX_ATTEMPTS_REACHED` (HTTP 422). | **Đã triển khai.** Submit hiện kiểm tra số lượt đã ghi nhận; không thấy quy tắc chặn thi lại sau khi đã đạt nếu vẫn còn lượt. Cần xác nhận đây có phải chính sách mong muốn. |
| BRC-03 | Mỗi quiz thuộc tối đa một module; quiz có thể thuộc loại `MODULE` hoặc `FINAL`. | `moduleId` là duy nhất; loại mặc định `MODULE`. | **Đã triển khai.** |
| BRC-04 | Khi không đạt, hệ thống trả gợi ý học liệu để ôn tập. | Ưu tiên bài học liên kết với câu hỏi sai; nếu không có liên kết phù hợp, dùng bài học đầu tiên của module làm fallback. | **Đã triển khai.** Không đạt không tự làm tăng điểm hoặc tự đánh dấu đạt. |
| BRC-05 | Quiz chỉ được nộp chính thức bởi học viên EMPLOYEE. | Các vai trò khác bị từ chối; học viên còn phải được giao và quiz phải mở khóa. | **Đã triển khai.** Phân quyền phía backend là nguồn quyết định. |
| BRC-06 | Giới hạn thời gian làm quiz (`timeLimitMin`) và khôi phục phiên thi. | `timeLimitMin` tùy chọn (**1–240 phút**). Đã triển khai `POST /api/v1/quizzes/:id/start` lưu mốc thời gian bắt đầu phía server, giữ đáp án/timer khi F5 và tự nộp khi hết giờ (commit `f9eb786`). | **Đã triển khai** (đã xác minh PASS ở `MT-031` trên Staging @ `de37957`). |

## 3. Mở khóa nội dung và hoàn thành

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-07 | Chỉ truy cập được bài học/quiz nằm trong ít nhất một enrollment hợp lệ của người học. | Không có enrollment phù hợp: `NOT_ENROLLED` (HTTP 403). Nội dung bị khóa: `BR02_LOCK_CONSTRAINT` (HTTP 422). | **Đã triển khai.** Nếu người học có nhiều enrollment bao phủ cùng nội dung, hệ thống gộp kết quả; nội dung mở ở một ngữ cảnh được xem là mở. |
| BRC-08 | Course trong LearningPath được mở theo `stepOrder`; module trong course được mở theo `moduleOrder`. | Module/course kế tiếp chỉ mở khi module/course trước hoàn thành. Module hoàn thành khi các bài học bắt buộc hoàn tất và quiz published của module (nếu có) đã đạt. | **Đã triển khai.** |
| BRC-09 | Quiz trong module cần module được mở và các bài học bắt buộc hiệu lực trong module hoàn thành. | Nếu module có bài `isRequired=true`, các bài đó là điều kiện. Nếu không có bài bắt buộc và module không có quiz active, mọi lesson trong module trở thành điều kiện. Nếu có quiz active nhưng không có lesson bắt buộc, không yêu cầu lesson nào trước quiz. | **Đã triển khai.** Quy tắc này phụ thuộc metadata `isRequired` và trạng thái publish của quiz. |
| BRC-10 | `STRICT_LESSON_ORDER` điều khiển thứ tự bài học trong một module. | Mặc định **false**: các bài đủ điều kiện trong module không bị khóa theo thứ tự từng bài. Khi `true`, điều kiện thứ tự được xét theo các bài bắt buộc; bài tùy chọn cũng có thể bị khóa nếu đứng sau một bài bắt buộc chưa hoàn thành. | **Có cấu hình.** Thứ tự module/course trong lộ trình vẫn tuần tự, không phụ thuộc cờ này. |
| BRC-11 | Chỉ ghi nhận hoàn thành bài học, không hỗ trợ bỏ đánh dấu hoàn thành trong MVP. | Request `isCompleted=false` bị từ chối. | **Đã triển khai.** |
| BRC-12 | Tiến độ enrollment dựa trên bài bắt buộc và quiz published. | Tổng mục = số lesson bắt buộc + số quiz published; hoàn thành mục = lesson đã hoàn thành + quiz đã đạt. Phần trăm làm tròn 1 chữ số; enrollment hoàn thành khi tổng mục > 0 và mọi mục đã hoàn thành. | **Đã triển khai.** Bài tự chọn không làm tăng mẫu số tiến độ. |
| BRC-13 | Loại quiz `FINAL` không có điều kiện mở khóa riêng trong unlock engine. | Logic mở khóa đang xét enrollment, thứ tự course/module, bài bắt buộc và quiz của module; không dùng `quizType` để áp quy tắc khác. | **Cần xác nhận.** Nếu `FINAL` phải chờ mọi quiz MODULE trong toàn lộ trình, cần thống nhất và bổ sung quy tắc rõ ràng. |

## 4. Deadline, trạng thái và nhắc hạn

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-14 | Enrollment phải có deadline trong tương lai khi giao hoặc cập nhật hạn. | `YYYY-MM-DD` được hiểu là cuối ngày **23:59:59.999 Asia/Ho_Chi_Minh**. Timestamp khác được phân tích như thời điểm cụ thể. Deadline không hợp lệ hoặc `<= now` bị từ chối (`BAD_REQUEST`). | **Đã triển khai.** |
| BRC-15 | Enrollment chưa hoàn thành chuyển thành quá hạn khi deadline đã qua; hoàn thành giữ trạng thái COMPLETED. | Quá hạn khi `deadline < now`; trạng thái hiệu lực của enrollment đã hoàn thành không bị đổi thành OVERDUE chỉ vì deadline qua. | **Đã triển khai.** Trạng thái lưu trong DB và trạng thái hiệu lực khi đọc/cron cần được hiểu theo ngữ cảnh endpoint. |
| BRC-16 | Quét nhắc hạn chạy hàng ngày và xử lý các mốc lịch D-3, D-1, D-0. | Mặc định **08:00**, múi giờ `Asia/Ho_Chi_Minh`. Không nhắc ở D-2 theo helper hiện tại. Enrollment quá hạn được đánh dấu OVERDUE. | **Đã triển khai.** |
| BRC-17 | Chống tạo lặp thông báo cùng loại cho cùng enrollment/ngày deadline/người nhận. | `dedupeKey` gắn enrollment, loại nhắc, ngày deadline và người nhận. Khi deadline được gia hạn sang ngày khác, key mới tạo chu kỳ nhắc mới. | **Đã triển khai.** |
| BRC-18 | Nhắc hạn gửi Notification trong ứng dụng và email cho học viên; khi quá hạn, thông báo cũng gửi cho người giao nếu khác học viên. | Email được thử gửi khi tạo thông báo mới thành công; quá hạn dùng loại `ENROLLMENT_OVERDUE`. | **Đã triển khai.** Email phụ thuộc cấu hình dịch vụ mail. |
| BRC-19 | Quyền cập nhật deadline phụ thuộc vai trò và quyền sở hữu assignment. | HR/ADMIN được cập nhật; TRAINER chỉ trong phạm vi assignment/khóa học mình phụ trách theo guard/service. | **Đã triển khai.** Xác nhận thêm ma trận quyền nếu nghiệp vụ cần HR/Trainer khác. |

## 5. Chuẩn và cách tính năng lực

### 5.1 Ngưỡng đạt theo cấp bậc

| Cấp bậc | Điểm yêu cầu tối thiểu | Điều kiện PASSED |
|---|---:|---|
| INTERN | 60% | Điểm năng lực sau làm tròn 2 chữ số ≥ 60 |
| FRESHER | 70% | Điểm năng lực sau làm tròn 2 chữ số ≥ 70 |
| JUNIOR | 75% | Điểm năng lực sau làm tròn 2 chữ số ≥ 75 |
| SENIOR | 85% | Điểm năng lực sau làm tròn 2 chữ số ≥ 85 |
| LEAD | 90% | Điểm năng lực sau làm tròn 2 chữ số ≥ 90 |

### 5.2 Quy tắc tính và phân loại

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-20 | Điểm năng lực được tổng hợp riêng theo người dùng và kỹ năng. | Với mỗi quiz trong một kỹ năng, lấy điểm cao nhất của các lượt; sau đó lấy trung bình điểm cao nhất của các quiz thuộc kỹ năng đó; làm tròn 2 chữ số. | **Đã triển khai.** Không dùng lần thi gần nhất để tính. |
| BRC-21 | Kỹ năng lấy từ `Course.skillName` nếu có; nếu không thì chuẩn hóa từ tên module/khóa theo taxonomy. | Tên trống/không chuẩn hóa được dùng theo tên module hoặc fallback `General Engineering`. | **Đã triển khai.** Chủ sở hữu nghiệp vụ cần quản trị taxonomy nếu muốn các kỹ năng nhất quán. |
| BRC-22 | Năng lực được phân loại theo ngưỡng vị trí. | Không có điểm: `NOT_ASSESSED` / `UNRATED`. Dưới chuẩn: `GAP` / `NEEDS_IMPROVEMENT`. Đạt chuẩn: `PASSED` / `PROFICIENT`. Mức `ADVANCED` bắt đầu tại `min(điểm yêu cầu + 15, 97)`. | **Đã triển khai.** Ngưỡng ADVANCED tương ứng hiện là INTERN 75, FRESHER 85, JUNIOR 90, SENIOR 97, LEAD 97. |
| BRC-23 | Nộp quiz có thể kích hoạt đồng bộ điểm năng lực; HR/ADMIN có thể yêu cầu tính lại. | Tính lại vẫn dùng điểm cao nhất từng quiz rồi lấy trung bình theo kỹ năng. | **Đã triển khai.** Nên đối soát khi thay đổi taxonomy hoặc chính sách tính điểm. |

> `COMPETENCY_PROFICIENT_MIN` và `COMPETENCY_ADVANCED_MIN` có khai báo trong kiểm tra biến môi trường, nhưng logic phân loại hiện dùng `POSITION_REQUIRED_SCORES` và công thức trong `competency.constants.ts`; không nên giả định hai biến môi trường đó đổi được kết quả hiện tại.

### 5.3 Phiên đăng nhập & Trợ lý AI Tutor (Cập nhật 14/12/2026)

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-24 | Thời hạn phiên JWT và cơ chế lưu trữ phía client. | **Đã chốt `JWT_EXPIRES_IN=45m`** và Frontend lưu token tại `sessionStorage` (commit `14a0364`); khi logout đưa `jti` vào Redis denylist theo đúng TTL. | **Đã chốt — Đang đồng bộ Staging/CI (`BUG-OPS-02`):** Tân cập nhật `docker-compose.staging.yml` & `.env.staging.example` từ `86400` sang `45m`. |
| BRC-25 | Phạm vi truy vấn và giới hạn tần suất Trợ lý AI Tutor (RAG). | Chỉ `EMPLOYEE` được gọi `/api/v1/ai/chat` (không bật trên dashboard quản lý); truy vấn `DocumentChunk` (`pgvector`) lọc theo bài học đã ghi danh và mở khóa; giới hạn **15 câu hỏi / 60 giây / userId** qua Redis (`429 AI_RATE_LIMIT_EXCEEDED`). | **Đã triển khai** (PR #64–#66); **đã chốt** là mục bổ sung ngoài 44 ca UAT MVP đợt này (`N/A`). |

## 6. Các quyết định cần chủ sở hữu nghiệp vụ chốt

1. Có cho phép thi lại sau khi đã đạt nếu vẫn còn lượt hay không?
2. Điểm đạt có luôn tối thiểu 70%, hay cần cho phép cấu hình thấp hơn theo quiz/đợt đào tạo?
3. Quiz `FINAL` có cần điều kiện riêng trên toàn LearningPath không?
4. Khi `STRICT_LESSON_ORDER=true`, thứ tự chỉ áp dụng cho bài bắt buộc hay mọi bài học?
5. Hết thời gian làm quiz xử lý ra sao, và bộ đếm lượt được tính tại lúc bắt đầu hay lúc nộp?
6. Chuẩn ADVANCED (`điểm yêu cầu + 15`, trần 97) có phù hợp cho mọi cấp bậc/kỹ năng không?
7. Taxonomy kỹ năng và cách xử lý đổi tên kỹ năng có cần được quản trị bởi HR/ADMIN không?
8. Chốt người chịu trách nhiệm cập nhật/gia hạn deadline và SLA xử lý enrollment quá hạn.

## 7. Nguồn đối chiếu

- [Glossary](./GLOSSARY.md) — thuật ngữ chuẩn và cách dùng tên kỹ thuật.
- [SRS](./SRS.md) — nhóm quy tắc nghiệp vụ BR-01 đến BR-10; catalog dùng mã BRC-* riêng và diễn giải chi tiết hơn.
- [Business Process / BPMN](./BUSINESS-PROCESS.md) — luồng quy trình và ngoại lệ.
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md) — endpoint và quyền API.
- [Quiz service](../../backend/src/quiz/quiz.service.ts), [Quiz DTO](../../backend/src/quiz/quiz.dto.ts), [Prisma schema](../../backend/prisma/schema.prisma).
- [Unlock engine](../../backend/src/progress/unlock-engine.ts), [Access service](../../backend/src/progress/access.service.ts), [Environment validation](../../backend/src/config/env.validation.ts).
- [Enrollment helpers](../../backend/src/enrollments/enrollment.helpers.ts), [Enrollment service](../../backend/src/enrollments/enrollments.service.ts).
- [Reminder helper](../../backend/src/notifications/reminder.helper.ts), [Notifications service](../../backend/src/notifications/notifications.service.ts).
- [Competency constants](../../backend/src/competency/competency.constants.ts), [Competency service](../../backend/src/competency/competency.service.ts).
