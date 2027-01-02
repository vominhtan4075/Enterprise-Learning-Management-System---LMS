# Kiến Trúc Hệ Thống, Bảo Mật và Cấu Hình Vận Hành — Corporate LMS

Tài liệu tổng hợp kiến trúc kỹ thuật, topo mạng triển khai, các lớp phòng vệ bảo mật và bảng biến môi trường thực tế của hệ thống **Corporate LMS — NovaTech Solutions (`DT02`)**, đối chiếu trực tiếp từ mã nguồn nhánh `develop` tại commit `9489640` (`02/01/2027`, sau PR #101–#131).

---

## 1. Kiến trúc phần mềm tổng thể

Hệ thống tổ chức theo mô hình **Modular Monolith** trên NestJS kết hợp Web Portal Next.js App Router (xem lý do chọn tại [ADR-001](../adr/001-modular-monolith-architecture.md)):

| Tầng | Công nghệ thực tế | Quy mô & trách nhiệm chính |
| :--- | :--- | :--- |
| **Frontend WebApp** | Next.js (App Router), React, TypeScript, Tailwind CSS | **20 trang `page.tsx`**, **12 service files** tiêu thụ 87/91 endpoints; tách hai không gian `Employee` (Top Tabs / Mobile Bottom Nav, màu `#176552`) và `Staff` (Sidebar 3 nhóm, màu `#1b6ca8`). |
| **Backend REST API** | NestJS, TypeScript, Prisma ORM, `class-validator`, Pino | **16 module / 16 controllers / 91 REST endpoints** dưới tiền tố `/api/v1`; giao tiếp liên module qua Service công khai và `@nestjs/event-emitter` (`QuizAttemptCompletedEvent`, `CourseStructureChangedEvent`, `LessonContentChangedEvent`). |
| **Cơ sở dữ liệu chính** | PostgreSQL 16 + extension `pgvector` (`vector(768)`) | **24 bảng**, **10 enum**, **11 migrations**; lưu trọn vẹn dữ liệu nghiệp vụ, phiên đăng nhập `auth_sessions`, phiên thi `quiz_sessions`, nhật ký quản trị 35 hành động `user_audit_logs` và vector học liệu `document_chunks`. |
| **Bộ nhớ đệm & Kiểm soát tải** | Redis 7 (`redis:7-alpine`) | Cache báo cáo/dashboard `v6`, khóa đăng nhập sai `lms:login-fail:*`, cache vector câu hỏi AI (`3600s`) và sliding-window Lua script giới hạn AI Tutor (`15 câu/60s/userId`). |
| **Tệp học liệu & Tích hợp** | Volume `staging_uploads` + Google Gemini API + SMTP | Lưu tệp PDF gốc kèm SHA-256 checksum; tích hợp Gemini (`gemini-3.5-flash-lite` và `gemini-embedding-001`) cho AI Tutor RAG; HRM chạy dạng mô phỏng nội bộ (`HrmModule`). |

### Cấu trúc phân tầng trong Backend và Frontend
- **Backend:** `Request → 4 Global Guards → ValidationPipe → Controller (mỏng) → Service (nghiệp vụ + giao dịch ACID) → Prisma/Redis → ResponseInterceptor / AllExceptionsFilter`.
- **Frontend:** `AppShell / PortalLayout (RBAC route guard) → Page Components → Services (12 file) → api-client.ts` (tự làm mới token trước 60 giây hoặc khi gặp `401`, khóa đa tab bằng `navigator.locks`, bật `credentials: 'include'` riêng cho tuyến `/auth/*` và giữ phiên kèm banner mất kết nối khi Backend trả `502`).

---

## 2. Topo triển khai Azure Staging và quy trình CI/CD

### 2.1 Sơ đồ topo mạng trên Azure VM (`Standard_B2ls_v2` — 2 vCPU / 4 GiB RAM)

```mermaid
flowchart LR
    Client["Trình duyệt / k6 Client"] -->|"HTTPS :443"| Caddy["Caddy v2 (Host VM)<br/>TLS Termination"]
    Caddy -->|"HTTP 127.0.0.1:8080<br/>X-Forwarded-For, X-Forwarded-Proto"| Nginx["lms_staging_nginx<br/>nginx:1.27-alpine"]

    subgraph DockerNet["Docker Bridge Network: lms_staging_net"]
        Nginx -->|"/api/* -> :3000"| BE["lms_staging_backend<br/>NestJS (TRUST_PROXY_HOPS=2)"]
        Nginx -->|"/* -> :3001"| FE["lms_staging_frontend<br/>Next.js Standalone"]
        BE --> PG[("lms_staging_postgres<br/>pgvector:pg16")]
        BE --> RD[("lms_staging_redis<br/>redis:7-alpine")]
        BE --> VOL[("Volume:<br/>staging_uploads")]
    end

    BE -. "HTTPS (khi có key)" .-> Gemini["Google Gemini API"]
```

- Nginx chỉ mở cổng vòng lặp `127.0.0.1:8080` trên Azure VM (`.env.staging.example`) để mọi lưu lượng ngoài đều bắt buộc đi qua lớp HTTPS của Caddy v2.
- `nginx/nginx.conf` ánh xạ `$http_x_forwarded_proto` sang `$forwarded_proto` và bật `client_max_body_size 25M` để hỗ trợ tải tệp PDF tối đa `20 MB`.

### 2.2 Quy trình CI/CD tự động (`.github/workflows/ci.yml` và `cd.yml`)
- **CI Gate (`ci.yml` — chạy trên mọi push/PR vào `main` và `develop`):**
  1. Dựng service container PostgreSQL (`pgvector:pg16`) và Redis 7.
  2. Cài đặt, chạy Frontend ESLint nghiêm ngặt (lỗi làm fail CI) và `next build` với `NODE_ENV=production`.
  3. Cài đặt Backend và chạy `oxlint`.
  4. Chạy `prisma generate`, `prisma migrate deploy` (11 migrations) và `prisma/seed.ts`.
  5. Build Backend (`nest build`) và chạy **279/279 Jest unit tests** (17 suites).
  6. Kiểm tra cú pháp `docker-compose.staging.yml`.
  7. Chạy **27/27 Playwright API E2E** (`e2e/tests/`) và **26/26 Playwright UI Smoke E2E** (`e2e/ui-tests/`), lưu artifact báo cáo 7 ngày.
- **CD tự động (`cd.yml` — kích hoạt sau khi CI xanh trên nhánh `develop` hoặc chạy tay qua `workflow_dispatch`):**
  - SSH lên Azure VM, kéo nhánh `develop`, dựng lại 5 container qua `docker compose -f docker-compose.staging.yml up -d --build --remove-orphans`.
  - Đợi healthcheck `lms_staging_backend` và `lms_staging_frontend` chuyển `healthy`, khởi động lại Nginx để làm mới IP upstream.
  - Hỗ trợ 3 tùy chọn nạp dữ liệu tách biệt khi chạy thủ công: `import_content_bank` (nạp 20 khóa thật + AI RAG), `sync_ai_rag_only` (chạy tiếp `--ai-only` không xóa DB) và `reset_seed_data` (legacy mock seed).
  - Kiểm tra tự động cả nội bộ lẫn công khai: `/nginx-health`, `/api/v1/health` (`"status":"ok"`), `/login` (`HTTP 200`) và `/api/docs` (`HTTP 200`).

---

## 3. Kiến trúc bảo mật theo lớp (OWASP & Defense-in-Depth)

| Lớp bảo vệ | Cơ chế đã triển khai trong mã nguồn | Tệp kiểm chứng |
| :--- | :--- | :--- |
| **Xác thực & Quản lý phiên** | Băm mật khẩu bằng `bcrypt` (10 vòng), ép mật khẩu mạnh 5 tiêu chí; JWT Access Token `45m` (`HS256`) kết hợp phiên `auth_sessions` 8 giờ trên PostgreSQL và cookie `lms_refresh` (`HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/v1/auth`); xoay vòng token nguyên tử; cô lập đăng xuất theo từng trình duyệt; tăng `tokenVersion` khi đổi mật khẩu, đổi quyền hoặc khóa tài khoản. | `auth.service.ts`, `auth.controller.ts`, `session.ts`, [ADR-002](../adr/002-postgres-auth-sessions-refresh-rotation.md) |
| **Chống CSRF & Giả mạo IP** | Kiểm tra `Origin` đối chiếu `CORS_ORIGINS` trên `/auth/login` và `/auth/refresh`; yêu cầu header `X-LMS-Session` khi refresh; cấu hình `TRUST_PROXY_HOPS` chính xác theo số lớp proxy thay vì `trust proxy = true`. | `auth.controller.ts`, `main.ts`, `nginx.conf`, [ADR-005](../adr/005-staging-proxy-throttling-and-swagger-toggle.md) |
| **Chống Brute-force & DoS** | `ThrottlerGuard` toàn cục (`THROTTLE_GLOBAL_LIMIT=200/60s/IP`), `/auth/login` `10/phút`, `/auth/refresh` `30/phút`, khóa 15 phút sau 5 lần đăng nhập sai theo cặp `IP + Email`, AI Tutor `15 câu/60s/userId` (Lua script Redis); giới hạn body JSON `1 MB`. | `app.module.ts`, `auth.controller.ts`, `auth.service.ts`, `ai.service.ts` |
| **Phân quyền RBAC & Chống IDOR** | 4 Global Guards (`Throttler` → `JwtAuth` → `MustChangePassword` → `Roles`) cùng `ApiKeyGuard` (`timingSafeEqual`). Mọi service kiểm tra quyền sở hữu ở cấp bản ghi: `TRAINER` chỉ thao tác khóa mình tạo (`404` với khóa khác); `EMPLOYEE` bị chặn `403 NOT_ENROLLED` hoặc `422 BR02_LOCK_CONSTRAINT`; AI RAG lọc cứng `INNER JOIN` SQL trước khi tìm vector và kiểm tra lại quyền toàn bộ `citations` lịch sử. | `courses.service.ts`, `access.service.ts`, `files.service.ts`, `rag-retrieval.service.ts`, [ADR-003](../adr/003-pgvector-rag-in-primary-postgres.md) |
| **Kiểm soát đầu vào & Tệp tải lên** | `ValidationPipe` bật `whitelist` và `forbidNonWhitelisted` chống mass assignment; Prisma tham số hóa truy vấn chống SQL Injection; escape wildcard `%`/`_`/`\` khi tìm kiếm; kiểm tra magic bytes `%PDF-` (`<= 20 MB`), chữ ký ZIP `PK\x03\x04` cho `.xlsx` (`<= 5 MB`, `<= 500` dòng), kiểm tra UTF-8 không chứa byte null cho `.md` (`<= 1 MB`) và chặn link video/XSS `javascript:`. | `main.ts`, `files.service.ts`, `lessons.service.ts`, `quiz.service.ts` |
| **HTTP Security Headers & Nhật ký** | `helmet()`, `compression()`, Nginx headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`); tắt Swagger mặc định khi `NODE_ENV=production` (`ENABLE_SWAGGER`); Pino redact toàn bộ header xác thực và trường mật khẩu; `user_audit_logs` ghi bất biến 35 hành động quản trị trong cùng transaction. | `main.ts`, `nginx.conf`, `app.module.ts`, `users.service.ts` |

### Giới hạn bảo mật cần hoàn thiện trước Production
1. **Mã hóa tệp PDF at-rest (`GAP-17`):** Hiện PDF lưu trực tiếp trên Docker volume `staging_uploads`; khi lên Production cần chuyển sang Object Storage (Azure Blob Storage / S3) có mã hóa phía máy chủ (SSE) và signed URL.
2. **Tắt Swagger & quản lý bí mật (`GAP-04`):** Đặt `ENABLE_SWAGGER=false`, lưu `JWT_SECRET`, `HRM_API_KEY`, `GEMINI_API_KEY` trên Key Vault / Secret Manager và quay vòng định kỳ.
3. **Chính sách vòng đời dữ liệu (`GAP-12`):** Chốt thời hạn lưu trữ, quy trình ẩn danh hoặc xóa dữ liệu nhân sự nghỉ việc và nhật ký `user_audit_logs`.

---

## 4. Bảng tham chiếu biến môi trường (25 biến Backend + Hạ tầng)

### 4.1 25 biến môi trường Backend (`backend/src/config/env.validation.ts`)

| Biến môi trường | Kiểu & mặc định | Local Dev | CI (`ci.yml`) | Azure Staging | Production khuyến nghị |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `NODE_ENV` | `development \| production \| test` (`development`) | `development` | `development` / `test` | `production` | `production` |
| `PORT` | Port (`3000`) | `3000` | `3000` | `3000` | `3000` |
| `TRUST_PROXY_HOPS` | Int >= 0 (`1`) | `0` | `1` (mặc định) | `2` (Caddy + Nginx) | Đúng số lớp proxy |
| `THROTTLE_GLOBAL_LIMIT` | Int > 0 (`200`) | `200` | `200` | `200` | `200` (hoặc điều chỉnh theo tải) |
| `ENABLE_SWAGGER` | Boolean (`NODE_ENV !== 'production'`) | `true` | `true` | `true` (CD smoke check) | **`false`** |
| `DATABASE_URL` | String (**bắt buộc**) | PostgreSQL local | Service container | `postgres:5432/corporate_lms` | Managed PostgreSQL + SSL |
| `REDIS_URL` | String (`redis://localhost:6379`) | `redis://localhost:6379` | `redis://localhost:6379` | `redis://redis:6379` | Managed Redis + auth/TLS |
| `JWT_SECRET` | String (`>= 32` ký tự ở prod; **bắt buộc ở prod**) | Secret dev | Secret CI | Secret `.env` VM | Secret ngẫu nhiên >= 64 ký tự |
| `JWT_EXPIRES_IN` | String (`45m`) | `45m` | `45m` | `45m` | `45m` (hoặc `15m–30m`) |
| `BCRYPT_ROUNDS` | Int 4..15 (`10`) | `10` | `10` | `10` | `10–12` |
| `CORS_ORIGINS` | CSV URLs (`localhost:3000..3002`) | `localhost` | `localhost:3000,3001` | `https://novatech-lms.duckdns.org` | Đúng domain chính thức |
| `RESPONSE_ENVELOPE` | Boolean (`false`) | `false` | `false` | `false` | `false` ([ADR-004](../adr/004-raw-json-api-and-immutable-quiz-snapshot.md)) |
| `HRM_API_KEY` | String `>= 16` ký tự | Key mặc định | `hrm-secret-...` | Secret `.env` VM | Secret riêng từ Vault |
| `ONBOARDING_PATH_CODE` | String (`path-fresher-java`) | `path-fresher-java` | `path-fresher-java` | Fallback `lp-frs-01` | Theo mã lộ trình chuẩn |
| `ONBOARDING_DEADLINE_DAYS` | Int >= 1 (`30`) | `30` | `30` | `30` | Theo chính sách HR |
| `STRICT_LESSON_ORDER` | Boolean (`false`) | `false` | `false` | `false` | Theo phê duyệt HR/PO |
| `UPLOAD_DIR` | String (`./uploads`) | `./uploads` | `./uploads` | `/app/uploads` (volume) | Object Storage (Phase 2) |
| `MAX_UPLOAD_MB` | Int >= 1 (`20`) | `20` | `20` | `20` | `20` |
| `TZ` | String (`Asia/Ho_Chi_Minh`) | `Asia/Ho_Chi_Minh` | `Asia/Ho_Chi_Minh` | `Asia/Ho_Chi_Minh` | `Asia/Ho_Chi_Minh` |
| `SEED_DEMO_PASSWORD` | String (`Password123!`) | `Password123!` | `Password123!` | Không dùng cho prod | Không chạy seed demo |
| `GEMINI_API_KEY` | String (`""`, tùy chọn) | Tùy chọn | Rỗng | Key Gemini trên VM | Secret riêng gói trả phí |
| `GEMINI_CHAT_MODEL` | String (`gemini-3.5-flash-lite`) | `gemini-3.5-flash-lite` | Mặc định | Mặc định | Theo model được duyệt |
| `GEMINI_EMBEDDING_MODEL` | String (`gemini-embedding-001`) | `gemini-embedding-001` | Mặc định | Mặc định | Khớp chiều `vector(768)` |
| `RAG_TOP_K` | Int 1..15 (`5`) | `5` | `5` | `5` | `5` |
| `RAG_MIN_SIMILARITY` | Float 0..1 (`0.45`) | `0.45` | `0.45` | `0.45` | `0.45` |
| `AI_RATE_LIMIT_PER_MINUTE` | Int >= 1 (`15`) | `15` | `15` | `15` | `15` |

*(Ghi chú: bảng gồm 26 khóa khai báo trong `envValidationSchema` tính cả `NODE_ENV`.)*

### 4.2 Biến hạ tầng Docker Staging và Frontend
- `STAGING_HTTP_PORT`: cổng Nginx host (`8080` ở local Staging; `127.0.0.1:8080` trên Azure VM sau Caddy).
- `NEXT_PUBLIC_API_URL`: URL API build vào Frontend (`http://localhost:3000/api/v1` ở local/CI; `https://novatech-lms.duckdns.org/api/v1` trên Azure Staging).
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`: thông số khởi tạo container PostgreSQL.

---

## 5. Khả năng quan sát, sức chịu tải và hướng mở rộng

- **Giám sát hiện có:** Structured JSON logs bằng `nestjs-pino` gắn `x-request-id`; healthcheck tích hợp ở Docker Compose cho cả 5 container (`/nginx-health`, `/api/v1/health`, `pg_isready`, `redis-cli ping`, `GET /`).
- **Ngưỡng vận hành đã đo trên Azure Staging (`01/01/2027`, PR #131):**
  - Đỉnh `150 VU` trong `2m30s`: `16,113` yêu cầu (`97.36 req/s`), `0.00%` lỗi, `p95 = 809.76 ms`, `p99 = 1.32s`; `lms_staging_backend` chạm đỉnh `103.26% CPU / 349.5 MiB RAM`, toàn VM còn dư `1,832 MiB` RAM (chi tiết tại [LOAD-TEST-150VU-REPORT.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/LOAD-TEST-150VU-REPORT.md)).
  - Diễn tập sao lưu/khôi phục: tổng sao lưu `1.28s` (`9.7 MB`), Data Restore RTO **`2.00s`**, toàn vẹn `11/11` bảng và `20/20` tệp PDF (chi tiết tại [staging-demo-runbook.md](./staging-demo-runbook.md)).
- **Lộ trình mở rộng trên 200+ VU (Phase 2):**
  1. Chạy từ 2 instance `backend` phía sau Nginx `upstream` (phiên đăng nhập lưu tập trung trên PostgreSQL `auth_sessions`, cache và rate-limit nằm trên Redis nên scale ngang không trạng thái).
  2. Tách tác vụ gửi email nhắc hạn, đồng bộ HRM thật và tái lập chỉ mục AI RAG sang hàng đợi nền BullMQ trên Redis.
  3. Thiết lập cron sao lưu tự động hằng ngày đẩy sang lưu trữ ngoài VM (Azure Blob / S3), kèm cảnh báo uptime và thu thập metrics tập trung.
