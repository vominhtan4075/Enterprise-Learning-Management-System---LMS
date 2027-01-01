# Báo Cáo Kiểm Thử Chịu Tải 150 Người Dùng Đồng Thời (`k6` — `GAP-11` / `NFR-011`)

- **Dự án:** Corporate LMS — NovaTech Solutions (`DT02`)
- **Ngày thực hiện:** `01/01/2027` (`21:21 – 21:24 ICT`)
- **Phụ trách thực hiện:** Minh Tân (`SV05` — QA / DevOps), phối hợp Quang Hưng (`SV02` — Backend / AI)
- **Môi trường mục tiêu:** Azure Staging (`https://novatech-lms.duckdns.org`, nhánh `develop @ a424f7b` sau PR #129–#130)
- **Hạ tầng Azure VM:** `Standard_B2ls_v2` (**2 vCPU**, **4 GiB RAM** / `3,855 MiB` khả dụng, Ubuntu 24.04 LTS, Region `Japan East`), kiến trúc `Caddy v2 (HTTPS) → Nginx Reverse Proxy → 5 Docker Containers` (`backend`, `frontend`, `postgres pgvector:pg16`, `redis:7-alpine`, `nginx:1.27-alpine`)
- **Cấu hình bảo mật proxy:** `TRUST_PROXY_HOPS=2` (đã xác minh log Backend nhận đúng chuỗi `X-Forwarded-For: <IP thật>, 172.18.0.1` và `X-Forwarded-Proto: https`), `ENABLE_SWAGGER=true`
- **Công cụ & kịch bản:** Grafana `k6 v2.4.0` chạy kịch bản [`e2e/load-test/lms-150vu.js`](../../e2e/load-test/lms-150vu.js) từ máy khách bên ngoài qua mạng Internet công cộng (Việt Nam → Azure Japan East)

---

## 1. Thiết Kế Kịch Bản & Kiểm Soát Giới Hạn Truy Cập

### 1.1 Hồ sơ tải (2 phút 30 giây — Đỉnh 150 VU đồng thời)

| Giai đoạn | Thời lượng | Mục tiêu VU | Mục đích |
| :--- | :---: | :---: | :--- |
| **Warm-up** | `30s` | `0 → 50 VU` | Khởi động connection pool PostgreSQL/Redis & JIT V8 |
| **Ramp-up** | `30s` | `50 → 150 VU` | Tăng dần lên tải mục tiêu `NFR-011` (`150` người đồng thời) |
| **Sustained Peak** | `1m00s` | **`150 VU`** | Duy trì tải đỉnh 150 người dùng song song liên tục |
| **Ramp-down** | `30s` | `150 → 0 VU` | Hạ tải tuần tự, đo độ hồi phục CPU/RAM container |

### 1.2 Phân bổ nhóm người dùng & API kiểm thử (15 endpoints)

- **Tái sử dụng phiên an toàn trong `setup()`:** Đăng nhập đúng **9 tài khoản đại diện** (`< 10` lượt đăng nhập/phút/IP của `POST /api/v1/auth/login`), gồm **7 Học viên** phủ đủ 5 cấp bậc (`INTERN` → `LEAD`: `NV001`–`NV007`) + **1 HR** (`hr@novatech.com`) + **1 Trainer** (`trainer@novatech.com`). Toàn bộ `courseId`, `pathId`, `lessonId`, `quizId` được tự động dò theo quyền mở khóa thực tế của từng học viên trong `setup()` và đăng xuất sạch trong `teardown()` để **không tạo dữ liệu rác hay tiêu hao lượt thi trên Staging**.
- **Tỷ lệ phân bổ 150 VU:**
  - **80% Học viên (`120 VU`):** `GET /auth/me`, `GET /progress/my-progress`, `GET /reports/competency-matrix/me`, `GET /courses`, `GET /learning-paths/:id`, `GET /courses/:id`, `GET /lessons/:id`, `GET /quizzes/:id` (tổng quan & lịch sử đề thi), `GET /notifications?page=1&limit=15`.
  - **20% Nhân sự & Giảng viên (`30 VU`):** `GET /reports/dashboard`, `GET /reports/completion`, `GET /reports/quiz-scores`, `GET /reports/competency-matrix`, `GET /enrollments?page=1&limit=15`, `GET /hrm/training-status?page=1&limit=15` (HR).
  - **Think-time thực tế:** `1.5s – 3.5s` giữa các nhóm thao tác.
- **Kiểm soát `THROTTLE_GLOBAL_LIMIT` khi chạy 150 VU từ 1 IP duy nhất:**
  - Do cả 150 VU mô phỏng đều phát sinh từ 1 IP máy đo duy nhất (vượt ngưỡng `200 req/phút/endpoint/IP` của `ThrottlerGuard`), nhóm đã nâng tạm `THROTTLE_GLOBAL_LIMIT=10000` trong đúng cửa sổ 2 phút 30 giây đo tải theo kế hoạch Mục 2.2, và **đã khôi phục ngay về `THROTTLE_GLOBAL_LIMIT=200`** sau khi hoàn tất (xác minh trực tiếp `GET /api/v1/health` trả `x-ratelimit-limit: 200`).

---

## 2. Kết Quả Đo Thực Tế (100% Đạt Ngưỡng SLO)

### 2.1 Tổng hợp chỉ số hiệu năng HTTP

| Chỉ số | Ngưỡng SLO mục tiêu | Kết quả đo thực tế (`150 VU`) | Đánh giá |
| :--- | :---: | :---: | :---: |
| **Tổng số yêu cầu (`http_reqs`)** | — | **`16,113` requests** (`127 MB` dữ liệu trả về) | **PASS** |
| **Thông lượng trung bình (`req/s`)** | — | **`97.36 req/s`** (`1,989` vòng lặp trọn vẹn, `0` bị ngắt) | **PASS** |
| **Tỷ lệ lỗi HTTP (`http_req_failed`)** | `< 1.00%` | **`0.00%`** (`0 / 16,113` lỗi) | **PASS** |
| **Tỷ lệ kiểm tra nghiệp vụ (`checks`)** | `> 99.00%` | **`100.00%`** (`16,059 / 16,059` đạt HTTP 200) | **PASS** |
| **Độ trễ trung bình (`avg`)** | — | **`348.69 ms`** (`med = 275.10 ms`) | **PASS** |
| **Độ trễ phân vị 90 (`p90`)** | — | **`616.58 ms`** | **PASS** |
| **Độ trễ phân vị 95 (`p95`)** | `< 1,500 ms` | **`809.76 ms`** | **PASS** |
| **Độ trễ phân vị 99 (`p99`)** | `< 3,000 ms` | **`1,320 ms` (`1.32s`)** | **PASS** |
| **Độ trễ lớn nhất (`max`)** | — | `4.28s` (truy vấn báo cáo tổng hợp ở đỉnh 150 VU) | **Chấp nhận được** |

### 2.2 Phân tách độ trễ theo nhóm vai trò

| Nhóm workload | Tỷ lệ VU | `avg` | `med` | `p(90)` | `p(95)` | `p(99)` | `max` | Tỷ lệ lỗi |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Học viên (`lms_learner_req_duration`)** | 80% (`120 VU`) | `325.24 ms` | `268.05 ms` | `566.69 ms` | **`713.57 ms`** | `1.10s` | `1.81s` | **`0.00%`** |
| **HR / Giảng viên (`lms_staff_req_duration`)** | 20% (`30 VU`) | `504.84 ms` | `350.26 ms` | `1.03s` | **`1.36s`** | `2.19s` | `4.28s` | **`0.00%`** |

*(Ghi chú: Độ trễ đo bao gồm cả vòng truyền mạng quốc tế HTTPS từ Việt Nam sang Azure Japan East ~`90–110 ms` RTT, xác nhận thời gian xử lý thực bên trong server chỉ khoảng `180–650 ms` ngay tại đỉnh `150 VU`.)*

### 2.3 Kết quả kiểm tra từng Endpoint (`15/15` đạt `100%`)

- **Nhóm Học viên:** `GET /auth/me`, `GET /progress/my-progress`, `GET /reports/competency-matrix/me`, `GET /courses`, `GET /learning-paths/:id`, `GET /courses/:id`, `GET /lessons/:id`, `GET /quizzes/:id`, `GET /notifications` — **100% HTTP 200**.
- **Nhóm Staff (HR & Trainer):** `GET /reports/dashboard`, `GET /reports/completion`, `GET /reports/quiz-scores`, `GET /reports/competency-matrix`, `GET /enrollments`, `GET /hrm/training-status` — **100% HTTP 200**.

---

## 3. Tài Nguyên Hệ Thống Azure VM Trong Đợt Đo Tải (`10` Mẫu `docker stats`)

Lấy mẫu `docker stats --no-stream` và `free -m` mỗi `15s` xuyên suốt 2 phút 30 giây chạy `150 VU` trên máy chủ `Standard_B2ls_v2` (2 vCPU, `3,855 MiB` RAM):

| Container | CPU lúc khởi động (`0–50 VU`) | CPU đỉnh tại `150 VU` | RAM đỉnh tại `150 VU` | RAM sau hạ tải (`Sample 10`) | Đánh giá |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`lms_staging_backend`** (NestJS) | `22.18%` | **`103.26%`** *(~1/2 vCPU)* | **`349.5 MiB`** (`9.07%`) | `232.1 MiB` (`0.00%` CPU) | Ổn định, tự giải phóng bộ nhớ sau tải |
| **`lms_staging_postgres`** (`pgvector`) | `10.94%` | **`54.88%`** | **`77.4 MiB`** (`2.01%`) | `42.1 MiB` (`0.42%` CPU) | Rất nhẹ, không nghẽn truy vấn |
| **`lms_staging_redis`** | `0.63%` | **`5.91%`** | **`11.2 MiB`** (`0.29%`) | `10.8 MiB` | Rất nhẹ |
| **`lms_staging_nginx`** | `1.16%` | **`7.38%`** | **`6.4 MiB`** (`0.17%`) | `4.5 MiB` | Proxy xử lý nhẹ nhàng |
| **`lms_staging_frontend`** (Next.js) | `0.00%` | `4.94%` | **`55.3 MiB`** (`1.43%`) | `55.3 MiB` | Ổn định |
| **Toàn máy chủ Azure VM** | Used `1,939 MiB` · Load `1.17` | Used `2,022 MiB` · Load `3.56` | Còn trống **`1,832 MiB`** (`47.5%`) | Used `1,946 MiB` · Load `1.92` | Không OOM, không tràn Swap |

---

## 4. Kết Luận & Khuyến Nghị Mở Rộng (Phase 2)

1. **Đáp ứng đầy đủ mục tiêu `NFR-011` (`150` người dùng đồng thời) cho quy mô NovaTech Solutions:** Trên cấu hình VM nhỏ (`2 vCPU / 4 GiB RAM`), hệ thống xử lý trọn vẹn **`16,113` yêu cầu** trong `2m30s` ở đỉnh `150 VU` với **`0.00%` lỗi**, `p95 = 809.76 ms` (đạt chuẩn `< 1,500 ms`), `p99 = 1.32s` (đạt chuẩn `< 3,000 ms`) và vẫn dư gần `1.8 GiB` RAM khả dụng.
2. **Điểm cần chú ý khi tăng tải trên `200+ VU` ở giai đoạn Production:**
   - Do Node.js chạy đơn luồng (`backend` chạm `~103%` CPU trên 1 core tại đỉnh `150 VU`), nếu mở rộng quy mô lên `300–500` người dùng đồng thời nên chạy `2` instance `backend` phía sau Nginx `upstream` (vì phiên đăng nhập đã lưu tập trung trên PostgreSQL `auth_sessions` và cache trên Redis nên có thể scale ngang không trạng thái).
   - Các API báo cáo nặng (`/reports/completion`, `/reports/quiz-scores`, `/reports/competency-matrix`) có `p95 = 1.36s` ở đỉnh tải; duy trì cache Redis theo vai trò/phòng ban và nâng cấp lên PostgreSQL Managed ở Phase 2 sẽ hạ thêm độ trễ cho khối quản trị.
   - Luôn giữ `TRUST_PROXY_HOPS=2` trên Azure VM (Caddy → Nginx → Backend) và `THROTTLE_GLOBAL_LIMIT=200` trong vận hành bình thường để cách ly giới hạn truy cập chính xác theo từng IP người dùng.
