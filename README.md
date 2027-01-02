# Corporate LMS — Nền Tảng Quản Lý Đào Tạo Nội Bộ & Đánh Giá Năng Lực (NovaTech Solutions)

> **Mã đề tài:** DT02 | **Quy mô mục tiêu:** 150 nhân viên | **Staging:** `https://novatech-lms.duckdns.org`
> **Stack chính:** TypeScript, Next.js, NestJS, PostgreSQL 16 + `pgvector`, Prisma ORM, Redis 7, Docker, Nginx, Caddy v2, GitHub Actions

---

## 1. Tổng Quan Dự Án & Bộ Công Nghệ

Dự án **Corporate LMS** số hóa quy trình đào tạo nội bộ và đánh giá năng lực nhân sự cho NovaTech Solutions, thay thế quản lý thủ công bằng bảng tính. Toàn bộ chỉ mục tài liệu BA, kiến trúc, hợp đồng API, kiểm thử và đối chiếu chương báo cáo nằm tại [docs/README.md](./docs/README.md).

- **Frontend:** Next.js (App Router, TypeScript, Tailwind CSS — 20 trang, 12 service files)
- **Backend:** NestJS (Modular Monolith — 16 controllers / 91 REST endpoints dưới `/api/v1`)
- **Database & AI Vector:** PostgreSQL 16 + extension `pgvector` + Prisma ORM (24 bảng, 10 enum, 11 migrations)
- **Cache & Rate Limit:** Redis 7
- **Containerization & Proxy:** Docker, Docker Compose, Nginx Reverse Proxy (và Caddy v2 HTTPS trên Azure VM)
- **CI/CD:** GitHub Actions ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml) và [`.github/workflows/cd.yml`](./.github/workflows/cd.yml))
- **Testing & Load Test:** Jest (`279` unit tests + `4` Supertest E2E), Playwright (`27` API E2E + `26` UI Smoke) và Grafana `k6` (`e2e/load-test/lms-150vu.js`)

---

## 2. Phân Công Vai Trò Dự Án

| Vai trò | Thành viên phụ trách | Nhiệm vụ chính trong tuần 1 và dự án |
| --- | --- | --- |
| **BA / Full-stack Lead** | **Đức Huy** | Quản lý dự án, viết SRS, thiết kế và phê duyệt CSDL (ERD), kiến trúc hệ thống. |
| **Backend Developer** | **Quang Hưng** | Khởi tạo NestJS, thiết lập Prisma ORM với PostgreSQL, phát triển RESTful API. |
| **Frontend Developer** | **Thanh Trọng** | Khởi tạo Next.js, dựng UI/UX (Figma/mockup), phát triển giao diện với mock data. |
| **Assessment Developer** | **Ngọc Trâm** | Thiết kế module quiz, ngân hàng câu hỏi, logic chấm điểm và ma trận năng lực. |
| **QA / DevOps / Integration** | **Minh Tân** | Cấu hình Docker Compose, thiết lập GitHub repository, branch protection và CI/CD pipeline. |

---

## 3. Cấu Trúc Phân Nhánh (Git Flow)

Hệ thống áp dụng Git Flow tinh gọn. Trên GitHub, **`main` là default branch** và giữ phiên bản production/demo; **`develop`** là nhánh tích hợp của nhóm. Không push trực tiếp vào hai nhánh này.

| Loại nhánh | Tạo từ | Mục đích | Nhánh đích của PR |
| --- | --- | --- | --- |
| **`feature/<ten-tinh-nang>`** | `develop` | Phát triển tính năng, ví dụ `feature/login-ui`. | `develop` |
| **`bugfix/<ten-loi>`** | `develop` | Sửa lỗi phát hiện trong quá trình phát triển/tích hợp. | `develop` |
| **`docs/<pham-vi>`** | `develop` | Cập nhật README hoặc tài liệu, ví dụ `docs/update-readme`. | `develop` |
| **`release/<version>`** | `develop` | Ổn định và kiểm thử phiên bản trước demo/phát hành; chỉ tạo khi cần. | `main` |
| **`hotfix/<ten-loi>`** | `main` | Sửa lỗi khẩn cấp ảnh hưởng production/demo. | `main`, sau đó đồng bộ bản sửa về `develop` |

Sau khi release được gộp vào `main`, mọi sửa đổi phát sinh trong quá trình ổn định release phải được đưa lại vào `develop` qua PR. Nhánh feature, bugfix, docs, release và hotfix nên được xóa sau khi PR liên quan đã hoàn tất.

---

## 4. Quy Định Bảo Vệ Nhánh

Cả hai nhánh **`main`** và **`develop`** được bảo vệ trên GitHub:

1. **Chặn push trực tiếp:** Mọi thay đổi phải đi qua Pull Request (PR); không push trực tiếp vào `main` hoặc `develop`.
2. **Yêu cầu review và approval:** Cần ít nhất một approval từ thành viên khác có quyền ghi trước khi merge.
3. **Hủy approval cũ:** Nếu có commit mới được push lên PR, approval cũ sẽ bị hủy để yêu cầu review lại (Dismiss stale approvals).
4. **CI phải thành công:** Các kiểm tra bắt buộc từ GitHub Actions phải pass trước khi merge.
5. **Cập nhật nhánh đích:** PR phải đồng bộ với phiên bản mới nhất của nhánh đích trước khi merge.

---

## 5. Quy Trình Làm Việc Hàng Ngày

### Bước 1: Cập nhật `develop` và tạo nhánh công việc

```bash
git switch develop
git pull origin develop
git switch -c feature/chuc-nang-cua-ban
```

Thay `feature/chuc-nang-cua-ban` bằng loại nhánh phù hợp, như `bugfix/loi-dang-nhap` hoặc `docs/update-readme`. Nhánh `release/<version>` cũng được tạo từ `develop`; riêng `hotfix/<ten-loi>` phải được tạo từ `main`.

### Bước 2: Lập trình và commit code

```bash
git status
git add .
git commit -m "feat: bổ sung giao diện đăng nhập dạng mock data"
```

Quy ước commit message:

- `feat:` thêm tính năng mới.
- `fix:` sửa lỗi.
- `docs:` cập nhật tài liệu.
- `style:` chỉnh định dạng, không đổi logic.
- `refactor:` cải thiện cấu trúc code.

### Bước 3: Đẩy nhánh cá nhân lên GitHub

```bash
git push -u origin feature/chuc-nang-cua-ban
```

### Bước 4: Tạo Pull Request

1. Truy cập repository trên GitHub và chọn **Compare & pull request**.
2. Chọn nhánh đích theo quy tắc ở mục 3: feature/bugfix/docs vào `develop`; release/hotfix vào `main`.
3. Mô tả ngắn gọn các thay đổi trong PR và chọn reviewer phù hợp.

### Bước 5: Kiểm tra và merge

- Đảm bảo GitHub Actions CI pass và PR có ít nhất một approval.
- Chọn **Squash and merge** vào đúng nhánh đích.
- Với hotfix, sau khi PR vào `main` được merge, tạo PR đưa cùng bản sửa về `develop`.
- Xóa nhánh công việc trên GitHub sau khi các PR liên quan đã merge.

---

## 6. Quy Trình Kiểm Thử Tự Động (CI)

GitHub Actions workflow tại `.github/workflows/ci.yml` tự động chạy trên `ubuntu-latest` (Node.js 22) kèm dịch vụ thật **PostgreSQL 16** và **Redis 7** mỗi khi có push hoặc Pull Request vào `main` / `develop`:

- **Frontend:** Cài thư viện, kiểm tra ESLint nghiêm ngặt (`npm run lint`, 0 lỗi) và biên dịch production (`npm run build`).
- **Backend:** Cài thư viện, chạy `oxlint` (0 lỗi), sinh Prisma Client, chạy `prisma migrate deploy`, nạp Master Seed Data (`prisma/seed.ts`), biên dịch NestJS (`npx nest build`) và chạy toàn bộ **279/279 Jest Unit Tests** (17 suites; ngoài ra có `4` ca NestJS Supertest chạy cục bộ tại `backend/test/app.e2e-spec.ts`).
- **Staging Config:** Kiểm tra cú pháp tệp đóng gói `docker-compose.staging.yml`.
- **Playwright E2E:** Chạy tự động **27/27 kịch bản API hồi quy** (`e2e/tests/`, gồm `auth-session.spec.ts`, `week10-assignment-e2e.spec.ts` và `week10-rbac-matrix.spec.ts`) trực tiếp trên Backend và PostgreSQL thật, cùng bộ **26/26 Playwright UI Smoke E2E** (`e2e/ui-tests/`: `ui-ux-smoke`, `admin-users`, `audit-logs`, `ai-tutor`, `session`), lưu báo cáo HTML lên GitHub Actions Artifacts.
- **CD & Kiểm chứng chịu tải Staging:** Workflow [`.github/workflows/cd.yml`](./.github/workflows/cd.yml) tự động triển khai nhánh `develop` lên Azure VM sau khi CI xanh. Kịch bản đo tải `k6` (`e2e/load-test/lms-150vu.js`) đạt **`16,113` yêu cầu (`0.00%` lỗi, `p95 = 809.76 ms`)** ở đỉnh 150 VU và diễn tập sao lưu/khôi phục đạt **Data Restore RTO `2.00s`** (chi tiết tại [QA-SUMMARY-REPORT.md](./docs/Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/QA-SUMMARY-REPORT.md)).

---

## 7. Hướng Dẫn Cài Đặt & Chạy Docker Local (4 Container)

Hệ thống sử dụng **Docker Compose** (`docker-compose.yml`) để chạy đồng bộ **4 container** trên máy cá nhân: **PostgreSQL 16** (`lms_postgres`), **Redis 7** (`lms_redis`), **Backend NestJS** (`lms_backend`) và **Frontend Next.js** (`lms_frontend`).

| Dịch vụ | Container | Image / Build | Cổng Local | Vai trò |
| --- | --- | --- | --- | --- |
| `postgres` | `lms_postgres` | `pgvector/pgvector:pg16` | `5432` | Cơ sở dữ liệu quan hệ chính (24 bảng Prisma: 21 bảng lõi gồm `departments`, `auth_sessions`, `user_audit_logs`, `quiz_sessions` + 3 bảng AI RAG; 10 enums, 11 migrations) |
| `redis` | `lms_redis` | `redis:7-alpine` | `6379` | Bộ nhớ đệm (Caching) cho báo cáo và Ma trận năng lực |
| `backend` | `lms_backend` | `./backend/Dockerfile` | `3000` | RESTful API NestJS (`/api/v1/*` — 16 controllers / 91 endpoints) & Swagger UI |
| `frontend` | `lms_frontend` | `./frontend/Dockerfile` | `3001` | Giao diện WebApp Next.js (App Router) |

### Bước 1: Bật Docker Desktop
Mở phần mềm **Docker Desktop** trên máy tính và đợi biểu tượng góc dưới màn hình báo đang chạy (*Engine running*).

### Bước 2: Khởi chạy toàn bộ 4 container (hoặc chỉ DB & Redis)
Mở Terminal tại thư mục gốc của dự án và chọn một trong hai cách:

- **Chạy trọn bộ 4 container:**
```bash
docker compose up -d --build
```

- **Chỉ chạy Database & Redis** (khi cần chạy code Backend/Frontend trực tiếp trên máy để debug):
```bash
docker compose up -d postgres redis
```

### Bước 3: Kiểm tra trạng thái
Chạy lệnh sau để kiểm tra:

```bash
docker compose ps
```
Nếu thấy các container `lms_postgres`, `lms_redis`, `lms_backend` hiện **`Up (healthy)`** và `lms_frontend` hiện **`Up`** là đã chạy thành công.

### Bước 4: Thông tin kết nối Database (Dành cho Backend Prisma ORM khi chạy local)
Copy dòng dưới đây vào file `backend/.env` khi chạy Backend trực tiếp trên máy:

```env
DATABASE_URL="postgresql://lms_user:lms_password@localhost:5432/corporate_lms?schema=public"
REDIS_URL="redis://localhost:6379"
```

Chạy migration và nạp dữ liệu mẫu (Master Seed Data):
```bash
cd backend
npx prisma migrate deploy
npx tsx prisma/seed.ts
```

### Đường dẫn truy cập Local Dev
- **Frontend WebApp:** `http://localhost:3001`
- **Backend Healthcheck:** `http://localhost:3000/api/v1/health`
- **Swagger API Docs:** `http://localhost:3000/api/docs`

### Lệnh tắt Docker khi nghỉ làm việc
```bash
docker compose stop
```

---

## 8. Triển Khai Môi Trường Staging v1.0 (Docker Compose + Nginx Reverse Proxy)

Môi trường **Staging v1.0** (`docker-compose.staging.yml`) đóng gói **5 container** độc lập trong mạng nội bộ `lms_staging_net` (`lms_staging_postgres`, `lms_staging_redis`, `lms_staging_backend`, `lms_staging_frontend`, `lms_staging_nginx`). Các cổng dịch vụ nội bộ được cô lập hoàn toàn và chỉ mở duy nhất cổng truy cập qua **Nginx Reverse Proxy** (local dùng `8080`, trên Azure VM gắn `STAGING_HTTP_PORT=127.0.0.1:8080` đứng sau Caddy v2 HTTPS với `TRUST_PROXY_HOPS=2`, `THROTTLE_GLOBAL_LIMIT=200`, `ENABLE_SWAGGER=true`).

### Bước 1: Tạo tệp biến môi trường (tùy chọn)
```bash
cp .env.staging.example .env
```
*(Nếu chạy cục bộ qua riêng Nginx, đặt `STAGING_HTTP_PORT=8080` và `TRUST_PROXY_HOPS=1`; nếu không tạo `.env`, Docker Compose tự dùng giá trị mặc định trong `docker-compose.staging.yml`.)*

### Bước 2: Build và khởi chạy 5 container Staging
```bash
docker compose -f docker-compose.staging.yml up -d --build
docker compose -f docker-compose.staging.yml ps
```
Đảm bảo toàn bộ 5 container (`lms_staging_postgres`, `lms_staging_redis`, `lms_staging_backend`, `lms_staging_frontend`, `lms_staging_nginx`) đều đạt trạng thái **`Up (healthy)`**.

### Bước 3: Nạp dữ liệu vào CSDL Staging
- **Khuyến nghị cho Demo / Azure Staging (Content Bank 20 khóa thật + AI Tutor RAG):**
```bash
docker compose -f docker-compose.staging.yml exec backend npx tsx prisma/import-training-data.ts --confirm-reset=postgres:5432/corporate_lms
```
  *(Kết quả: `20` khóa học thật, `40` học phần, `64` bài học gồm `20` PDF `6.4 MB`, `28` đề Quiz / `380` câu hỏi, `13` lộ trình, `150` học viên / `4` phòng ban và chỉ mục AI Tutor RAG `43/43` bài.)*

- **Hoặc nạp Legacy Master Seed Data (dùng riêng cho kiểm thử tự động CI):**
```bash
docker compose -f docker-compose.staging.yml exec backend npx tsx prisma/seed.ts
```
  *(Kết quả: `4 roles`, `100 users`, `5 learning_paths`, `20 courses`, `230 questions`, `200 competency_matrix`.)*

- **Mật khẩu tài khoản demo:** `Password123!` (ví dụ: `admin@novatech.com`, `hr@novatech.com`, `trainer@novatech.com`, `fresher.java@novatech.com`).

### Bước 4: Đường dẫn truy cập qua Nginx Reverse Proxy
- **Ứng dụng Web (Frontend):** `http://localhost:8080`
- **Healthcheck Nginx:** `http://localhost:8080/nginx-health`
- **Healthcheck Backend API:** `http://localhost:8080/api/v1/health`
- **Tài liệu Swagger UI:** `http://localhost:8080/api/docs` (bật/tắt qua `ENABLE_SWAGGER`)
- **Runbook vận hành, demo và Backup/Restore:** [staging-demo-runbook.md](./docs/K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/staging-demo-runbook.md)

### Dừng môi trường Staging
```bash
docker compose -f docker-compose.staging.yml down
```
