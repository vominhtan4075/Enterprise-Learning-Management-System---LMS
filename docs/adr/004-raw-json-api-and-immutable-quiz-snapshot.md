# ADR-004: Giữ raw JSON cho API thành công (`RESPONSE_ENVELOPE=false`) và tách `QuizSnapshot` bất biến

- **Trạng thái:** Đã áp dụng (MVP v1.0)
- **Ngày ghi nhận:** 31/12/2026
- **Người tổng hợp:** Đức Huy (SV01) · **Phối hợp kỹ thuật:** Quang Hưng (SV02), Thanh Trọng (SV03), Ngọc Trâm (SV04)

## 1. Bối cảnh
Dự án có hai quyết định hợp đồng dữ liệu ảnh hưởng trực tiếp tới sự ổn định giữa Frontend, Backend và tính toàn vẹn lịch sử đánh giá:
1. **Định dạng phản hồi REST API:** Backend có sẵn [ResponseInterceptor](../../backend/src/common/interceptors/response.interceptor.ts) hỗ trợ tùy chọn bọc response thành `{ statusCode, data, timestamp }` qua biến `RESPONSE_ENVELOPE`, trong khi toàn bộ 12 service phía Frontend và 27 kịch bản Playwright API E2E được viết theo phản hồi JSON trực tiếp từ controller.
2. **Toàn vẹn bài kiểm tra khi giảng viên sửa đề:** Nếu giảng viên sửa nội dung câu hỏi, đáp án đúng hoặc ngưỡng đạt trong khi học viên đang thi hoặc đã nộp bài trước đó, việc chấm lại theo bảng `questions` hiện hành sẽ làm sai lệch điểm lịch sử và gây tranh cãi khi đối soát.

## 2. Quyết định
1. **Thống nhất giữ raw JSON cho phản hồi thành công (`RESPONSE_ENVELOPE=false`) và chuẩn hóa tập trung phản hồi lỗi:**
   - Cố định `RESPONSE_ENVELOPE=false` trên toàn bộ môi trường (Dev, CI, Staging) để khớp hoàn toàn với [api-client.ts](../../frontend/src/lib/api-client.ts) và Swagger.
   - Mọi lỗi HTTP, lỗi nghiệp vụ (`BusinessException`) và lỗi Prisma (`P2002`, `P2025`, `P2003`) đi qua một bộ lọc tập trung [AllExceptionsFilter](../../backend/src/common/filters/all-exceptions.filter.ts), luôn trả định dạng thống nhất `{ statusCode, message, errorCode, timestamp, path, method, requestId, details? }`.
   - Ghi nhận vào backlog Phase 2 (`P2-01`, `P2-02`): gỡ bỏ nhánh cờ `RESPONSE_ENVELOPE=true` không dùng để tránh bật nhầm gây vỡ Frontend, đồng thời tự động sinh type Frontend từ OpenAPI JSON.
2. **Chụp ảnh đề thi bất biến (`QuizSnapshot`) theo từng phiên thi và lượt nộp bài:**
   - Khi học viên bắt đầu thi (`POST /api/v1/quizzes/:id/start`), backend tạo hoặc khôi phục bản ghi `quiz_sessions` kèm cột `snapshot` chứa đầy đủ cấu hình đề, danh sách câu hỏi, lựa chọn và đáp án đúng tại thời điểm mở đề, cùng mốc `expiresAt` cố định phía server (có cộng 15 giây độ trễ mạng `QUIZ_SUBMIT_GRACE_MS`). Từ PR #124, nếu đề bật `shuffleQuestions` (mặc định `true`), hệ thống trộn thứ tự câu hỏi một lần bằng Fisher–Yates (`crypto.randomInt`) khi khởi tạo phiên mới (giữ nguyên thứ tự khi F5/tiếp tục phiên, giữ nguyên thứ tự các phương án `options`, thay đổi cài đặt chỉ áp dụng cho lượt mới); đồng thời `GET /api/v1/quizzes/:id` với `EMPLOYEE` chưa mở phiên chỉ trả `questionCount` và `questions: []` để không lộ nội dung/thứ tự câu hỏi trước khi bắt đầu.
   - Khi nộp bài (`POST /api/v1/quizzes/:id/submit`), backend chấm điểm theo đúng `snapshot` của phiên thi, lưu `quizSnapshot` (giữ đúng thứ tự câu của lượt thi đó), tính `versionId` (SHA-256 trên `versionSnapshot` đã sắp lại theo `question.id` UUID v7 nên việc trộn câu không tạo phiên bản đề mới) và `idempotencyKey` vào `quiz_attempts`, đồng thời chặn xóa đề (`422`) nếu đề đã có lượt thi hoặc phiên thi đang mở. Thứ tự biên soạn gốc và màn hình xem phiên bản (`GET /quizzes/:id/versions/:versionId`) giữ thứ tự câu hỏi theo UUID v7 (`generateOrderedQuestionId`).

## 3. Phương án đã cân nhắc và loại bỏ
- **Bật `RESPONSE_ENVELOPE=true` ngay trước Code Freeze:** Loại bỏ vì phải sửa toàn bộ lớp gọi API ở Frontend và 27 kịch bản API E2E mà không mang lại giá trị nghiệp vụ mới cho đợt nghiệm thu MVP v1.0, đồng thời tăng rủi ro hồi quy.
- **Khóa cứng không cho giảng viên sửa đề khi đã có người thi, hoặc chấm trực tiếp từ bảng `questions`:** Khóa cứng hoàn toàn gây bất tiện khi cần cập nhật nội dung học liệu cho khóa sau; còn chấm từ bảng sống làm sai lệch điểm lịch sử và hỏng khôi phục phiên thi khi F5.

## 4. Hệ quả và đánh đổi
- **Lợi ích đạt được:** Không phát sinh lệch định dạng giữa 91 endpoint Backend và Frontend; học viên F5 hoặc mất mạng ngắn vẫn khôi phục đúng phiên thi và bộ câu hỏi ban đầu; giảng viên cập nhật đề cho lượt sau mà vẫn tra cứu được chính xác phiên bản đề (`GET /quizzes/:id/versions`) của các lượt thi cũ.
- **Đánh đổi chấp nhận:** Dung lượng JSONB trên `quiz_attempts.quiz_snapshot` tăng theo số lượt thi (ở quy mô 150 nhân sự, kích thước này rất nhỏ so với lợi ích kiểm toán); việc đồng bộ type giữa DTO và `api.types.ts` hiện vẫn làm thủ công cho đến khi áp dụng OpenAPI codegen ở Phase 2.

## 5. Bằng chứng triển khai trong mã nguồn
- Xử lý response & exception toàn cục: [backend/src/common/interceptors/response.interceptor.ts](../../backend/src/common/interceptors/response.interceptor.ts), [backend/src/common/filters/all-exceptions.filter.ts](../../backend/src/common/filters/all-exceptions.filter.ts), [frontend/src/lib/api-client.ts](../../frontend/src/lib/api-client.ts)
- Phiên thi & snapshot bất biến: [backend/prisma/schema.prisma](../../backend/prisma/schema.prisma) (`QuizSession`, `QuizAttempt`), [backend/src/quiz/quiz.service.ts](../../backend/src/quiz/quiz.service.ts)
- Kiểm thử: [backend/src/quiz/quiz.service.spec.ts](../../backend/src/quiz/quiz.service.spec.ts), [e2e/ui-tests/session.spec.ts](../../e2e/ui-tests/session.spec.ts)
