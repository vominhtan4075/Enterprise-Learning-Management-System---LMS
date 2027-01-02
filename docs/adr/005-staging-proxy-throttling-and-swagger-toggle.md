# ADR-005: Cấu hình biên mạng Reverse Proxy (`TRUST_PROXY_HOPS`), Rate Limit động và kiểm soát Swagger (`ENABLE_SWAGGER`)

- **Trạng thái:** Đã áp dụng (PR #129, kiểm chứng đo tải tại PR #131)
- **Ngày ghi nhận:** 02/01/2027
- **Người tổng hợp:** Đức Huy (SV01) · **Phối hợp kỹ thuật:** Quang Hưng (SV02), Minh Tân (SV05)

## 1. Bối cảnh
Trên máy chủ Azure Staging, lưu lượng đi qua hai lớp reverse proxy (`Caddy v2` kết thúc TLS ở mức host rồi chuyển tiếp vào `Nginx` container tại `127.0.0.1:8080`, sau đó mới vào `Backend NestJS`). Trước PR #129, NestJS chưa bật `trust proxy`, `ThrottlerModule` gắn cứng ngưỡng `200 req/phút` trong mã nguồn và Swagger `/api/docs` luôn mở bất kể môi trường. Cách cấu hình cũ tạo ra 3 rủi ro thực tế:
1. `req.ip` và `req.protocol` nhìn thấy IP cầu nối Docker thay vì IP thật của người dùng, làm lệch cơ chế giới hạn tốc độ (`ThrottlerGuard`), khóa đăng nhập sai theo `IP + Email` và kiểm tra `Origin` trên `POST /auth/login`, `POST /auth/refresh`.
2. Khi chạy kiểm thử chịu tải `k6` 150 VU từ một máy khách duy nhất, không thể điều chỉnh ngưỡng rate limit tạm thời qua biến môi trường mà không sửa mã nguồn.
3. Trên môi trường Production, việc mở công khai `/api/docs` làm lộ bề mặt API không cần thiết.

## 2. Quyết định
Chuẩn hóa 3 biến cấu hình HTTP tại `backend/src/config/env.validation.ts`, `backend/src/main.ts`, `backend/src/app.module.ts` và tầng Nginx (`nginx/nginx.conf`):
1. **`TRUST_PROXY_HOPS`** (số nguyên `>= 0`, mặc định `1`): gọi `app.set('trust proxy', hops)` ngay khi khởi tạo NestJS. Đặt `0` khi chạy backend trực tiếp ở local, `1` khi chạy sau riêng Nginx, và `2` trên Azure VM sau Caddy + Nginx. Đồng thời `nginx/nginx.conf` thêm khối `map $http_x_forwarded_proto $forwarded_proto` để giữ nguyên giao thức `https` từ Caddy, và `.env.staging.example` khuyến nghị gắn `STAGING_HTTP_PORT=127.0.0.1:8080` để chặn truy cập vòng qua Caddy.
2. **`THROTTLE_GLOBAL_LIMIT`** (số nguyên dương, mặc định `200`): nạp qua `ThrottlerModule.forRootAsync` với `ttl = 60_000 ms`, cho phép điều chỉnh an toàn theo từng môi trường hoặc cửa sổ đo tải rồi trả ngay về `200`.
3. **`ENABLE_SWAGGER`** (boolean, mặc định `NODE_ENV !== 'production'`): chỉ gọi `setupSwagger(app)` khi `ENABLE_SWAGGER=true`. Nhờ đó Production mặc định tắt `/api/docs`, còn Staging đặt tường minh `ENABLE_SWAGGER=true` trong `docker-compose.staging.yml` để giữ smoke test của workflow CD.

## 3. Phương án đã cân nhắc và loại bỏ
- **Đặt `app.set('trust proxy', true)` không giới hạn số hop:** Loại bỏ vì cho phép máy khách tự giả mạo header `X-Forwarded-For` để vượt qua rate limit và khóa đăng nhập sai.
- **Tắt hẳn Swagger ở mọi môi trường production build (kể cả Staging):** Loại bỏ vì workflow CD (`.github/workflows/cd.yml`) và nhóm kiểm thử vẫn cần `/api/docs` trên Azure Staging để nghiệm thu và demo.

## 4. Hệ quả và đánh đổi
- **Lợi ích đạt được:** Xác định chính xác IP và giao thức `https` sau 2 lớp proxy trên Azure Staging; bổ sung 10 unit test xác thực biến môi trường trong `common.spec.ts` (nâng tổng lên 279/279 Jest tests); hỗ trợ hoàn tất đợt đo tải `k6` 150 VU đạt `0.00%` lỗi (`p95 = 809.76 ms`) mà không cần sửa code.
- **Đánh đổi chấp nhận:** Đội vận hành phải cấu hình đúng `TRUST_PROXY_HOPS` tương ứng số lớp proxy của từng hạ tầng; đặt sai số hop sẽ khiến IP nhận diện bị lệch.

## 5. Bằng chứng triển khai trong mã nguồn
- Khai báo và kiểm tra biến môi trường: [backend/src/config/env.validation.ts](../../backend/src/config/env.validation.ts), [backend/src/common/common.spec.ts](../../backend/src/common/common.spec.ts)
- Áp dụng trong ứng dụng: [backend/src/main.ts](../../backend/src/main.ts), [backend/src/app.module.ts](../../backend/src/app.module.ts)
- Cấu hình hạ tầng Staging: [nginx/nginx.conf](../../nginx/nginx.conf), [docker-compose.staging.yml](../../docker-compose.staging.yml), [.env.staging.example](../../.env.staging.example)
