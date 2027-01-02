# ADR-002: Lưu phiên đăng nhập 8 giờ và xoay vòng Refresh Token trên PostgreSQL (`auth_sessions`)

- **Trạng thái:** Đã áp dụng (PR #68, PR #84)
- **Ngày ghi nhận:** 31/12/2026
- **Người tổng hợp:** Đức Huy (SV01) · **Phối hợp kỹ thuật:** Quang Hưng (SV02), Thanh Trọng (SV03)

## 1. Bối cảnh
Ở giai đoạn đầu, hệ thống chỉ dùng JWT Access Token lưu trên trình duyệt. Cách này bộc lộ 3 vấn đề thực tế: thời hạn token ngắn khiến học viên đang làm bài kiểm tra bị đăng xuất giữa chừng; nếu kéo dài hạn JWT lại tăng rủi ro khi cần thu hồi quyền ngay lúc Admin khóa tài khoản hoặc người dùng đổi mật khẩu; đồng thời đăng xuất trên trình duyệt này không nên phụ thuộc vào trạng thái bộ nhớ tạm của Redis.

## 2. Quyết định
Áp dụng mô hình **JWT Access Token ngắn hạn (`45m`) kết hợp Refresh Token xoay vòng và phiên đăng nhập cố định 8 giờ lưu trên PostgreSQL** (`model AuthSession`, bảng `auth_sessions`):
- **Phía Backend:**
  - Khi đăng nhập (`POST /api/v1/auth/login`), hệ thống tạo 1 bản ghi `auth_sessions` với `id` (UUID), `userId`, `tokenVersion`, `refreshHash` (SHA-256 của chuỗi ngẫu nhiên 32 byte) và `expiresAt = now + 8 giờ` (`SESSION_MS`).
  - Refresh token trả về qua cookie `lms_refresh` với cờ `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/v1/auth`, kèm header `Cache-Control: no-store`.
  - Khi cấp lại token (`POST /api/v1/auth/refresh`), backend kiểm tra `origin`, header `x-lms-session`, đối chiếu `refreshHash` trong `auth_sessions`, xoay vòng sang `refreshHash` mới nhưng giữ nguyên hạn phiên 8 giờ ban đầu. Từ PR #129, backend cấu hình thêm `TRUST_PROXY_HOPS` (đặt `2` trên Azure VM sau Caddy và Nginx) để `request.protocol` (phục vụ `checkOrigin`) và `clientIp` (phục vụ khóa đăng nhập sai `lms:login-fail:<ip>:<email>`) phản ánh đúng kết nối gốc của người dùng.
  - Khi đăng xuất (`POST /api/v1/auth/logout`), chỉ xóa bản ghi `auth_sessions` của trình duyệt hiện tại (`sid`); khi đổi mật khẩu, đổi vai trò hoặc khóa tài khoản, tăng `user.tokenVersion` và xóa toàn bộ phiên của tài khoản đó. Cron `@Cron('17 * * * *')` tự dọn các phiên đã hết hạn mỗi giờ.
- **Phía Frontend:**
  - Lưu Access Token trong `sessionStorage`, chỉ chia sẻ `session.id` và `expiresAt` không nhạy cảm qua `localStorage`.
  - [api-client.ts](../../frontend/src/lib/api-client.ts) tự động làm mới token trước khi hết hạn 60 giây hoặc khi gặp `401`, sử dụng `navigator.locks` theo `lms-refresh-{session.id}` để tránh nhiều tab cùng xoay vòng refresh token gây lỗi tranh chấp.

## 3. Phương án đã cân nhắc và loại bỏ
- **JWT stateless thời hạn dài (8 giờ - 24 giờ) không lưu phiên:** Loại bỏ vì không thể thu hồi ngay lập tức phiên của riêng một trình duyệt khi đăng xuất mà không phải tăng `tokenVersion` làm văng toàn bộ thiết bị khác.
- **Lưu danh sách thu hồi phiên (blacklist/session) chỉ trong Redis:** Loại bỏ vì nếu Redis khởi động lại hoặc mất dữ liệu đệm sẽ làm mất kiểm soát thu hồi phiên hoặc đẩy toàn bộ 150 nhân sự phải đăng nhập lại giữa giờ làm việc. Redis vẫn được giữ cho dữ liệu tạm như đếm số lần đăng nhập sai (`lms:login-fail:*`) và cache báo cáo.

## 4. Hệ quả và đánh đổi
- **Lợi ích đạt được:** Học viên làm bài kiểm tra hay học liên tục trong ca 8 giờ không bị ngắt phiên; đăng xuất cô lập theo từng trình duyệt; thu hồi phiên ngay khi khóa tài khoản hoặc đổi mật khẩu; kiểm chứng tự động qua `auth-session.spec.ts` và `session.spec.ts`.
- **Đánh đổi chấp nhận:** `JwtAuthGuard` phát sinh 1 truy vấn nhẹ theo khóa chính `auth_sessions(id)` để xác nhận phiên còn hiệu lực. Ở quy mô 150 nhân sự, độ trễ truy vấn theo khóa chính trên PostgreSQL rất nhỏ và đổi lại được tính nhất quán tuyệt đối về bảo mật.

## 5. Bằng chứng triển khai trong mã nguồn
- Bảng dữ liệu phiên: [backend/prisma/schema.prisma](../../backend/prisma/schema.prisma) (`model AuthSession`)
- Xử lý cookie và endpoint auth: [backend/src/auth/auth.controller.ts](../../backend/src/auth/auth.controller.ts), [backend/src/auth/session.ts](../../backend/src/auth/session.ts), [backend/src/auth/auth.service.ts](../../backend/src/auth/auth.service.ts)
- Xoay vòng token và khóa đa tab ở Frontend: [frontend/src/lib/api-client.ts](../../frontend/src/lib/api-client.ts)
- Kiểm thử E2E: [e2e/tests/auth-session.spec.ts](../../e2e/tests/auth-session.spec.ts), [e2e/ui-tests/session.spec.ts](../../e2e/ui-tests/session.spec.ts)
