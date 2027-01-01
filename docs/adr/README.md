# Nhật ký Quyết định Kiến trúc (Architecture Decision Records - ADR)

Thư mục này lưu lại các quyết định kiến trúc cốt lõi của hệ thống **Corporate LMS - NovaTech Solutions (DT02)**. Mỗi tệp ghi nhận ngắn gọn bối cảnh bài toán, phương án được chọn, các phương án đã cân nhắc và đánh đổi kỹ thuật tương ứng, đối chiếu trực tiếp với mã nguồn thực tế trên nhánh `develop`.

| Mã | Tiêu đề | Trạng thái | Ngày ghi nhận | Thành phần liên quan |
| :--- | :--- | :---: | :---: | :--- |
| [ADR-001](./001-modular-monolith-architecture.md) | Chọn kiến trúc Modular Monolith trên NestJS thay vì tách Microservices | Đã áp dụng | 31/12/2026 | `backend/src/*`, `docker-compose.staging.yml` |
| [ADR-002](./002-postgres-auth-sessions-refresh-rotation.md) | Lưu phiên đăng nhập 8 giờ và xoay vòng Refresh Token trên PostgreSQL (`auth_sessions`) | Đã áp dụng | 31/12/2026 | `backend/src/auth/*`, `frontend/src/lib/api-client.ts` |
| [ADR-003](./003-pgvector-rag-in-primary-postgres.md) | Tích hợp AI Tutor RAG bằng `pgvector` ngay trong PostgreSQL chính | Đã áp dụng | 31/12/2026 | `backend/src/ai/*`, `backend/prisma/schema.prisma` |
| [ADR-004](./004-raw-json-api-and-immutable-quiz-snapshot.md) | Giữ raw JSON cho API thành công (`RESPONSE_ENVELOPE=false`) và tách `QuizSnapshot` bất biến | Đã áp dụng | 31/12/2026 | `backend/src/common/*`, `backend/src/quiz/*`, `frontend/src/lib/api-client.ts` |
| [ADR-005](./005-staging-proxy-throttling-and-swagger-toggle.md) | Cấu hình biên mạng reverse proxy (`TRUST_PROXY_HOPS`), rate limit động (`THROTTLE_GLOBAL_LIMIT`) và khóa Swagger mặc định (`ENABLE_SWAGGER`) | Đã áp dụng | 02/01/2027 | `backend/src/main.ts`, `env.validation.ts`, `app.module.ts`, `nginx/nginx.conf`, `docker-compose.staging.yml` |

## Quy ước cập nhật
- Không sửa ngầm lịch sử của một ADR đã được áp dụng; nếu đổi kiến trúc ở Phase 2, tạo ADR mới và cập nhật trạng thái ADR cũ sang `Đã thay thế bởi ADR-NNN`.
- Các quyết định mới liên quan đến phạm vi triển khai Production (như OpenAPI codegen, Object Storage hay tích hợp HRM thật) được ghi tiếp theo số thứ tự `006+`.
