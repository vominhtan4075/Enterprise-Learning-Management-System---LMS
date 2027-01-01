# Runbook Vận Hành Staging v1.0 & Kịch Bản Demo Nghiệm Thu (Đề Tài DT02)

Tài liệu hướng dẫn khởi chạy, nạp dữ liệu chuẩn và thực hiện kịch bản Demo 4 vai trò cho hệ thống **Corporate LMS – NovaTech Solutions** trên môi trường **Staging v1.0** (Docker Compose 5 container + Nginx Reverse Proxy).

---

## 1. Khởi Chạy & Kiểm Chứng Môi Trường Staging v1.0

### Bước 1: Dựng 5 container qua Docker Compose Staging
```bash
docker compose -f docker-compose.staging.yml up -d --build
docker compose -f docker-compose.staging.yml ps
```
Xác nhận đủ 5 container ở trạng thái `Up (healthy)`:
- `lms_staging_postgres` (PostgreSQL 16 tích hợp `pgvector` – nội bộ)
- `lms_staging_redis` (Redis 7 – nội bộ)
- `lms_staging_backend` (NestJS API – nội bộ; hỗ trợ thêm `GEMINI_API_KEY` nếu demo AI Tutor RAG)
- `lms_staging_frontend` (Next.js WebApp – nội bộ)
- `lms_staging_nginx` (Nginx Reverse Proxy – mở cổng `8080:80`)

### Bước 2: Nạp / Reset dữ liệu trước buổi Demo

#### Lựa chọn A (Khuyến nghị trên Azure Staging / Demo nghiệm thu): Bộ Content Bank thật + AI Tutor RAG
```bash
# Nạp toàn bộ bộ Content Bank thật và đánh chỉ mục AI Tutor RAG (yêu cầu GEMINI_API_KEY, tự xóa cache Redis)
docker compose -f docker-compose.staging.yml exec backend npx tsx prisma/import-training-data.ts --confirm-reset=postgres:5432/corporate_lms

# Trường hợp Gemini API gặp giới hạn quota (429), chạy tiếp phần AI RAG mà không xóa lại DB:
docker compose -f docker-compose.staging.yml exec backend npx tsx prisma/import-training-data.ts --ai-only
```
Chỉ tiêu nghiệm thu sau khi nạp Content Bank:
- **20 khóa học thật** (40 học phần, 64 bài học gồm PDF, Markdown, Video; 28 bài Quiz; 380 câu hỏi trắc nghiệm)
- **13 lộ trình đào tạo** phủ đủ 5 cấp bậc (`INTERN`, `FRESHER`, `JUNIOR`, `SENIOR`, `LEAD` — mã `lp-int-01` đến `lp-led-02`)
- **4 nhóm kỹ năng chuẩn hóa:** `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`
- **AI Tutor RAG (`pgvector`):** toàn bộ học liệu PDF/Markdown được đánh chỉ mục embedding tự động

Có thể kích hoạt trực tiếp trên GitHub Actions qua workflow [`.github/workflows/cd.yml`](../../.github/workflows/cd.yml) (`workflow_dispatch`) bằng tùy chọn `import_content_bank=true` (hoặc `sync_ai_rag_only=true`).

#### Lựa chọn B (Legacy mock seed cho CI / bộ test cũ — không chạy đè khi đã nạp Content Bank)
```bash
docker compose -f docker-compose.staging.yml exec backend npx tsx prisma/seed.ts
```
Chỉ tiêu nghiệm thu sau khi chạy legacy seed:
- **4 vai trò:** `ADMIN`, `HR`, `TRAINER`, `EMPLOYEE`
- **Danh mục phòng ban (`departments`):** toàn bộ phòng ban duy nhất của 100 tài khoản mẫu kèm `Software Engineering` và `Quality Assurance` để tương thích đồng bộ Mock HRM
- **100 tài khoản người dùng**
- **5 lộ trình đào tạo** theo 5 cấp bậc (`INTERN`, `FRESHER`, `JUNIOR`, `SENIOR`, `LEAD`)
- **20 khóa học mẫu** (25 học phần, 75 bài học, 25 bài Quiz)
- **230 câu hỏi trắc nghiệm** (200 câu gốc + 30 câu nâng cao React, Cloud, Security)
- **200 bản ghi Ma trận năng lực**

### Bước 3: Kiểm tra nhanh các tuyến qua cổng duy nhất Nginx (`http://localhost:8080`)
- Giao diện Web: `http://localhost:8080/login`
- Healthcheck Nginx: `http://localhost:8080/nginx-health` (kỳ vọng `200 ok`)
- Healthcheck Backend & DB: `http://localhost:8080/api/v1/health` (kỳ vọng `200`, `database.status = connected`)
- Tài liệu API Swagger UI: `http://localhost:8080/api/docs`

> **Triển khai tự động lên Azure VM Staging (CD — PR #75, #76):** Workflow [`.github/workflows/cd.yml`](../../.github/workflows/cd.yml) tự động deploy nhánh `develop` sau khi `Corporate LMS CI` pass, hỗ trợ chạy thủ công qua `workflow_dispatch` với 3 tùy chọn tách biệt (`import_content_bank` cho bộ Content Bank 20 khóa thật + AI RAG, `sync_ai_rag_only` chỉ chạy tiếp `--ai-only`, và `reset_seed_data` cho legacy mock seed), tự khởi động lại Nginx và kiểm tra HTTPS redirect (`curl -L`), `/nginx-health`, `/api/v1/health` và Swagger `/api/docs` (`HTTP 200`).

---

## 2. Danh Sách Tài Khoản Demo 4 Vai Trò

Mật khẩu chung cho toàn bộ tài khoản mẫu: **`Password123!`**

| Vai trò | Email đăng nhập | Phạm vi trình diễn chính |
| :--- | :--- | :--- |
| **Employee (Fresher Java)** | `fresher.java@novatech.com` | Lộ trình Onboarding 30 ngày, mở khóa tuần tự (BR-02), làm Quiz đạt/chưa đạt (BR-01, BR-03) |
| **Employee (Học viên mẫu)** | `huan.nguyen@novatech.com` | Dashboard học tập cá nhân, tiến độ & Ma trận năng lực cá nhân |
| **Trainer** | `trainer@novatech.com` | **Tổng quan đào tạo**, **Quản lý khóa học** (Course Builder, lịch sử phiên bản Quiz & chặn xóa đề đã có lượt thi), **Báo cáo đào tạo** lớp phụ trách |
| **HR Manager** | `hr@novatech.com` | **Tổng quan đào tạo**, **Quản lý lộ trình** (5 cấp bậc), **Quản lý ghi danh** (giao bài & gia hạn hàng loạt đa khóa học), **Ma trận năng lực** & Xuất Excel, **Báo cáo đào tạo** |
| **System Admin** | `admin@novatech.com` | **Quản lý người dùng** (`/users`: 150 học viên thuộc 4 phòng ban + tài khoản quản trị ở Lựa chọn A Content Bank, hoặc 100 tài khoản ở Lựa chọn B legacy seed; phân quyền RBAC, CRUD phòng ban & điều chuyển nhân sự), **Nhật ký quản trị** (`/audit-logs`: 35 loại hành động), **Đồng bộ nhân sự** (`/hrm`: Mock HRM, bảo vệ tài khoản khóa thủ công & lịch sử `hrm_sync_logs`) |

---

## 3. Trình Tự Demo Nghiệm Thu (Gợi Ý 8–10 Phút)

> Sidebar khu vực quản trị (Admin/HR/Trainer) được chuẩn hóa thành 3 nhóm từ PR #106: **Đào tạo** (`Tổng quan đào tạo`, `Quản lý khóa học`, `Quản lý lộ trình`, `Quản lý ghi danh`), **Theo dõi và báo cáo** (`Ma trận năng lực`, `Báo cáo đào tạo`) và **Quản trị hệ thống** (`Đồng bộ nhân sự`, `Quản lý người dùng`, `Nhật ký quản trị`).

1. **Hạ tầng & Đóng gói Staging v1.0 (1 phút):**
   - Chạy `docker compose -f docker-compose.staging.yml ps` chứng minh 5 container chạy `healthy` qua cổng duy nhất Nginx `http://localhost:8080`.
   - Mở `http://localhost:8080/api/docs` giới thiệu tài liệu Swagger API (16 controllers / 91 endpoints).
2. **Luồng Employee — Onboarding 30 ngày & BR-01/BR-02/BR-03 (3 phút):**
   - Đăng nhập `fresher.java@novatech.com`, mở **Lộ trình của tôi** thấy 4 học phần Onboarding 30 ngày.
   - Minh họa trạng thái khóa tuần tự **BR-02** ở học phần chưa mở khóa (hiển thị icon khóa, gọi trực tiếp trả HTTP `422 BR02_LOCK_CONSTRAINT`).
   - Nộp bài Quiz dưới 70% (**BR-03**) hiển thị gợi ý bài ôn tập (`suggestedLessons`) và nút thi lại; sau đó thi lại đạt $\ge 70\%$ (**BR-01**) để mở khóa bước tiếp theo và cập nhật Ma trận năng lực.
3. **Luồng Trainer — Quản lý khóa học, Phiên bản Quiz & Tổng quan đào tạo (2 phút):**
   - Đăng nhập `trainer@novatech.com`, mở **Quản lý khóa học** (Course Builder với 4 nhóm kỹ năng chuẩn hóa), mở đề Quiz có lịch sử làm bài để minh họa tùy chọn **Trộn thứ tự câu hỏi (`shuffleQuestions`)**, **lịch sử phiên bản đề thi** (`versionId`/`quizSnapshot`) và cơ chế **chặn xóa đề Quiz đã có lượt thi hoặc phiên thi**, sau đó xem biểu đồ tại **Tổng quan đào tạo** và **Báo cáo đào tạo**.
4. **Luồng HR — Lộ trình 5 cấp bậc, Gia hạn hàng loạt & Xuất Ma trận năng lực Excel (2 phút):**
   - Đăng nhập `hr@novatech.com`, mở **Quản lý lộ trình** (5 cấp bậc `INTERN` $\rightarrow$ `LEAD`), mở **Quản lý ghi danh** trình diễn giao khóa/lộ trình và **gia hạn hàng loạt nhiều khóa học cùng lúc** (`POST /enrollments/extend`, chế độ `MIXED`), tiếp theo mở **Ma trận năng lực**, lọc theo phòng ban/cấp bậc và bấm **Xuất file Excel (`.xlsx`)** kiểm chứng tiếng Việt không lỗi font.
5. **Luồng System Admin — Phòng ban, Nhật ký quản trị 35 hành động & Đồng bộ nhân sự (1–2 phút):**
   - Đăng nhập `admin@novatech.com`, mở **Quản lý người dùng** (`/users`: phân quyền RBAC có `ConfirmDialog`, bật/tắt tài khoản, CRUD danh mục phòng ban và điều chuyển nhân sự), mở **Nhật ký quản trị** (`/audit-logs`) kiểm chứng ghi vết bất biến **35 loại hành động quản trị thuộc 6 nhóm**, và vào **Đồng bộ nhân sự** (`/hrm`) để kích hoạt đồng bộ nhân sự mới/đổi chức danh/nghỉ việc (minh họa HRM không tự mở khóa tài khoản đã bị Admin khóa thủ công) và xem lịch sử đồng bộ `hrm_sync_logs`.

---

## 4. Lệnh Chạy Kiểm Chứng Tự Động Trước Khi Bàn Giao

```bash
# 1. Kiểm tra Lint & 269/269 Jest Unit Tests (17 suites, tại backend/)
cd backend && npm run lint && npm test

# 2. Chạy toàn bộ 27/27 kịch bản Playwright API E2E (tại e2e/)
cd ../e2e && BACKEND_URL=http://localhost:3000 npm run test:e2e

# 3. Chạy bộ 26 kịch bản Playwright UI Smoke E2E (ui-ux-smoke, admin-users, audit-logs, ai-tutor, session)
npm run test:ui-smoke

# 4. Dừng môi trường Staging sau khi Demo xong
cd .. && docker compose -f docker-compose.staging.yml down
```

> **Lưu ý CI (PR #105):** Từ PR #105 (`8faf93a`), pipeline [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) tự động chạy cổng Frontend ESLint nghiêm ngặt (`cd frontend && npm run lint`, lỗi lint làm fail CI) và chạy toàn bộ bộ Playwright UI Smoke (`npm run test:ui-smoke`, xuất artifact `playwright-ui-smoke-report`) trên mọi push/PR vào `develop`/`main`.