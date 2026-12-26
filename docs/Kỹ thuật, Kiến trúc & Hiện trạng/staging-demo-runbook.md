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

### Bước 2: Nạp / Reset Master Seed Data trước buổi Demo
```bash
docker compose -f docker-compose.staging.yml exec backend npx tsx prisma/seed.ts
```
Chỉ tiêu nghiệm thu sau khi seed:
- **4 vai trò:** `ADMIN`, `HR`, `TRAINER`, `EMPLOYEE`
- **100 tài khoản người dùng**
- **5 lộ trình đào tạo** theo 5 cấp bậc (`INTERN`, `FRESHER`, `JUNIOR`, `SENIOR`, `LEAD`)
- **20 khóa học** (25 học phần, 75 bài học, 25 bài Quiz)
- **230 câu hỏi trắc nghiệm** (200 câu gốc + 30 câu nâng cao React, Cloud, Security)
- **200 bản ghi Ma trận năng lực**

### Bước 3: Kiểm tra nhanh các tuyến qua cổng duy nhất Nginx (`http://localhost:8080`)
- Giao diện Web: `http://localhost:8080/login`
- Healthcheck Nginx: `http://localhost:8080/nginx-health` (kỳ vọng `200 ok`)
- Healthcheck Backend & DB: `http://localhost:8080/api/v1/health` (kỳ vọng `200`, `database.status = connected`)
- Tài liệu API Swagger UI: `http://localhost:8080/api/docs`

> **Triển khai tự động lên Azure VM Staging (CD — PR #75, #76):** Workflow [`.github/workflows/cd.yml`](../../.github/workflows/cd.yml) tự động deploy nhánh `develop` sau khi `Corporate LMS CI` pass, hỗ trợ chạy thủ công qua `workflow_dispatch` (kèm tùy chọn reset Master Seed Data), tự khởi động lại Nginx và kiểm tra HTTPS redirect (`curl -L`), `/nginx-health`, `/api/v1/health` và Swagger `/api/docs` (`HTTP 200`).

---

## 2. Danh Sách Tài Khoản Demo 4 Vai Trò

Mật khẩu chung cho toàn bộ tài khoản mẫu: **`Password123!`**

| Vai trò | Email đăng nhập | Phạm vi trình diễn chính |
| :--- | :--- | :--- |
| **Employee (Fresher Java)** | `fresher.java@novatech.com` | Lộ trình Onboarding 30 ngày, mở khóa tuần tự (BR-02), làm Quiz đạt/chưa đạt (BR-01, BR-03) |
| **Employee (Học viên mẫu)** | `huan.nguyen@novatech.com` | Dashboard học tập cá nhân, tiến độ & Ma trận năng lực cá nhân |
| **Trainer** | `trainer@novatech.com` | Quản lý khóa học/học phần, ngân hàng câu hỏi & đề thi Quiz, báo cáo lớp phụ trách |
| **HR Manager** | `hr@novatech.com` | Quản lý 5 lộ trình theo cấp bậc, giao lộ trình, Ma trận năng lực 5 cấp bậc & Xuất Excel |
| **System Admin** | `admin@novatech.com` | Quản trị 100 tài khoản & phân quyền RBAC (`/users`), Nhật ký quản trị tài khoản (`/audit-logs`), đồng bộ Mock HRM & xem nhật ký `hrm_sync_logs` |

---

## 3. Trình Tự Demo Nghiệm Thu (Gợi Ý 8–10 Phút)

1. **Hạ tầng & Đóng gói Staging v1.0 (1 phút):**
   - Chạy `docker compose -f docker-compose.staging.yml ps` chứng minh 5 container chạy `healthy` qua cổng duy nhất Nginx `http://localhost:8080`.
   - Mở `http://localhost:8080/api/docs` giới thiệu tài liệu Swagger API.
2. **Luồng Employee — Onboarding 30 ngày & BR-01/BR-02/BR-03 (3 phút):**
   - Đăng nhập `fresher.java@novatech.com`, mở **Lộ trình của tôi** thấy 4 học phần Onboarding 30 ngày.
   - Minh họa trạng thái khóa tuần tự **BR-02** ở học phần chưa mở khóa (hiển thị icon khóa, gọi trực tiếp trả HTTP `422 BR02_LOCK_CONSTRAINT`).
   - Nộp bài Quiz dưới 70% (**BR-03**) hiển thị gợi ý bài ôn tập (`suggestedLessons`) và nút thi lại; sau đó thi lại đạt $\ge 70\%$ (**BR-01**) để mở khóa bước tiếp theo và cập nhật Ma trận năng lực.
3. **Luồng Trainer — Quản lý khóa học & Báo cáo lớp (2 phút):**
   - Đăng nhập `trainer@novatech.com`, mở trang **Khóa học** (Course Builder), **Ngân hàng câu hỏi / Quiz** và **Dashboard** theo dõi học viên.
4. **Luồng HR — Lộ trình 5 cấp bậc & Xuất Ma trận năng lực Excel (2 phút):**
   - Đăng nhập `hr@novatech.com`, mở **Lộ trình đào tạo** (5 cấp bậc `INTERN` $\rightarrow$ `LEAD`), mở **Ma trận năng lực**, lọc theo phòng ban/cấp bậc và bấm **Xuất file Excel (`.xlsx`)** mở kiểm chứng tiếng Việt không lỗi font.
5. **Luồng System Admin & Mock HRM Integration (1–2 phút):**
   - Đăng nhập `admin@novatech.com`, mở **Quản lý người dùng** (`/users`: phân quyền RBAC có `ConfirmDialog`, bật/tắt tài khoản), mở **Nhật ký quản trị** (`/audit-logs`) chứng minh mọi thao tác tạo/sửa/đổi quyền/khóa/xóa được ghi vết bất biến, và trang **Tích hợp HRM** (`/hrm`) để kích hoạt đồng bộ nhân sự mới/đổi chức danh/nghỉ việc, xem lịch sử đồng bộ ghi nhận ngay trên giao diện.

---

## 4. Lệnh Chạy Kiểm Chứng Tự Động Trước Khi Bàn Giao

```bash
# 1. Kiểm tra Lint & 229/229 Jest Unit Tests (17 suites, tại backend/)
cd backend && npm run lint && npm test

# 2. Chạy toàn bộ 19/19 kịch bản Playwright API E2E (tại e2e/)
cd ../e2e && BACKEND_URL=http://localhost:3000 npm run test:e2e

# 3. Chạy bộ 19/19 Playwright UI/UX E2E (ui-ux-smoke, admin-users, audit-logs, ai-tutor, session)
npm run test:ui-smoke

# 4. Dừng môi trường Staging sau khi Demo xong
cd .. && docker compose -f docker-compose.staging.yml down
```