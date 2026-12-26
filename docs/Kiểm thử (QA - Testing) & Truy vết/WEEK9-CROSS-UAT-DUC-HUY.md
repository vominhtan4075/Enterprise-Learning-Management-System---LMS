# Báo cáo Kiểm thử chéo (Cross-UAT) — Tuần 9 (Đức Huy kiểm tra phần Minh Tân)

> **Người thực hiện:** Đức Huy (SV01 — BA Lead) · **Phạm vi:** Kiểm thử chéo phần của Minh Tân (SV05)  
> **Môi trường:** Azure Staging (`https://novatech-lms.duckdns.org`) · **Thời gian:** 22/12/2026  
> **Quy ước dữ liệu test:** Mọi dữ liệu tạo thử đều gắn tiền tố `[W9]` và đã dọn sạch (xóa mềm) sau khi hoàn tất.

---

## 1. Kết quả kiểm thử chéo 6 kịch bản chức năng (`MT-033`, `MT-038`–`MT-042`)

| Mã kịch bản | Tên kịch bản | Kết quả | Bằng chứng kiểm thử thực tế trên Azure Staging (22/12/2026) |
| :--- | :--- | :---: | :--- |
| **`MT-033`** | Nhắc hạn và quá hạn | **PASS** | `POST /api/v1/notifications/reminders/run`: Employee bị chặn `403`; tạo enrollment hạn hôm nay (`2026-12-22`, mốc `D-0`) → chạy lần 1 trả `200` (`scannedCount: 51, remindersSent: 1`), tạo đúng thông báo `DEADLINE_REMINDER` (*"Nhắc hạn đào tạo (hết hạn trong hôm nay)"*); chạy lần 2 trả `remindersSent: 0` (chống gửi trùng hoạt động đúng). |
| **`MT-038`** | Tìm kiếm nhân sự Mock HRM | **PASS** | `GET /api/v1/hrm/employees`: thiếu xác thực `401`, sai `x-api-key` `401`, Employee JWT `403`, HR JWT `200` (`5` nhân sự), lọc `Software Engineering` `200` (`3` NV), lọc `ACTIVE` `200` (`4` NV), lọc `RESIGNED` `200` (`1` NV — `NV-2026-093`), `status=INVALID_XYZ` trả `400`. |
| **`MT-039`** | Đồng bộ HRM tạo / cập nhật / đổi cấp bậc | **PASS** | `POST /api/v1/hrm/sync-users` với nhân sự `[W9]`: lần 1 trả `201` (`CREATED`, gán Onboarding 30 ngày), lần 2 đổi tên trả `201` (`UPDATED`), lần 3 đổi cấp bậc `Fresher -> Junior` trả `201` (`POSITION_CHANGED`); `GET /api/v1/hrm/sync-logs` ghi đủ `3` dòng nhật ký khớp dữ liệu. |
| **`MT-040`** | Đồng bộ nhân sự nghỉ việc | **PASS** | Tạo user `[W9]` đang hoạt động → đăng nhập `200`, `/auth/me` `200` → đồng bộ `employmentStatus=RESIGNED` trả `201` (`action: DEACTIVATED`, `isActive: false`) → gọi lại `/auth/me` bằng token cũ bị `401`, đăng nhập lại bị `401`; `hrm_sync_logs` ghi rõ thông điệp vô hiệu hóa và thu hồi phiên. |
| **`MT-041`** | HRM bỏ qua bản ghi không tồn tại | **PASS** | Đồng bộ `employmentStatus=RESIGNED` cho email `[W9]` chưa có trong LMS trả `201` (`action: SKIPPED`, `status: SKIPPED`, `userId: null`); `hrm_sync_logs` lưu `status: SKIPPED` kèm lý do rõ ràng, không tạo tài khoản giả. |
| **`MT-042`** | Healthcheck | **PASS** | `GET /api/v1/health` trả `200` (`status: ok`, `database: connected`, `redis: connected`); `GET /nginx-health` trả `200 ok`, `Content-Type: text/plain` không bị trùng và có đủ `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff` *(xác nhận lỗi cũ `BUG-OPS-01` đã được khắc phục trên Staging)*. |

**Tổng kết phần chức năng:** **6/6 PASS** (100%).

---

## 2. Kết quả rà soát giao diện chéo 3 trang (`/profile`, `/users`, `/hrm`)

Kiểm tra trực tiếp trên trình duyệt tại `https://novatech-lms.duckdns.org` (tài khoản `admin@novatech.com`, 0 lỗi Console, 0 tràn ngang trên `1440×900` và `375×812`):

| Trang | Hạng mục checklist | Kết quả | Ghi nhận thực tế & Các lỗi đang mở cần Dev xử lý |
| :--- | :--- | :---: | :--- |
| **`/profile`** | `UI-R11-01` – `UI-R11-04` | **4/4 PASS** | Bố cục 2 cột (desktop) xếp dọc 1 cột gọn (mobile `375px`), 5 trường định danh chỉ đọc khóa rõ ràng, hiển thị `"Đăng nhập gần nhất"`, cảnh báo lỗi khi để trống họ tên, hiển thị live 5 quy tắc mật khẩu. |
| **`/users`** | `UI-R18-01` – `UI-R18-05` | **4 PASS · 1 FAIL** | Thanh lọc, phân trang `10/15/25/50` và giao diện mobile gọn gàng; bảo vệ dòng tài khoản chính mình hoạt động đúng (chỉ hiện `"Sửa hồ sơ"`, ẩn Đổi vai trò / Khóa / Xóa). **Còn mở `BUG-UI-01`:** trên Modal mật khẩu tạm thời, nút đã gắn sẵn nhãn `"Đã sao chép"` trước khi bấm và bấm vào là đóng modal ngay không có phản hồi xác nhận sao chép. |
| **`/hrm`** | `UI-R19-01` – `UI-R19-04` | **2 PASS · 2 FAIL** | Tab 1 đổi nhãn nút CTA linh hoạt; Tab 2 lọc trạng thái (dropdown), tìm kiếm, phân trang và mở Drawer JSON Payload mượt; Tab 3 hiển thị ProgressBar, điểm năng lực, badge và card mobile đẹp. **Còn mở 2 lỗi đã ghi nhận:** (1) **`BUG-UI-02`** — bấm đồng bộ chạy ngay chưa có hộp thoại xác nhận (Quang Hưng đã xác nhận sẽ bổ sung); (2) **`BUG-UI-03`** — ô tìm kiếm Tab 3 chỉ lọc trong trang hiện tại (`NV016` ở trang 2 không tìm thấy khi đứng ở trang 1). *Ghi chú nhỏ:* ô lọc `Phòng ban` ở Tab 1 yêu cầu gõ khớp chính xác tên phòng ban (`Quality Assurance` ra 2 dòng, gõ `Quality` ra rỗng). |

---

## 3. Cập nhật tiến độ sau đợt UAT ngày 22/12 (tính tới 26/12/2026 @ `e6a5897`)

- **Đã xử lý xong (PR #90–#100):**
  - Toàn bộ **44/44 kịch bản chức năng** đã chốt PASS và đóng 8/8 lỗi cũ PR #68/#71 tại [full-44-manual-test-results.md](./full-44-manual-test-results.md) (PR #100); tự động hóa tăng lên **`229/229` unit tests**, **`19/19` API E2E** và **`19/19` Playwright UI Smoke PASS** trên Azure Staging.
  - Đã sửa code `BUG-UI-01` (copy mật khẩu tạm `/users`, PR #94), `BUG-UI-02` & `UI-RISK-06` (`ConfirmDialog` `/hrm` & `/learning-paths/[id]`, PR #90 & #94), `BUG-UI-04` (phân trang `/notifications`, PR #88 & #94), `BUG-UI-05` (Skeleton KPI `/reports`, PR #94), `BUG-UI-09` (xuất Excel 5 bộ lọc, PR #91) và `UI-RISK-03` (PR #94).
  - Minh Tân đã verify `UI-R20-01..03` (`/audit-logs`) đạt 3/3 PASS trên Azure Staging (24/12).
- **Việc còn lại cần Đức Huy kiểm chéo & chốt Tuần 9:**
  - UAT chéo `/audit-logs` (`UI-R20-01..03`) và verify lại trên Staging cho `BUG-UI-02`, `BUG-UI-04`.
  - Theo dõi đóng nốt **5 lỗi UI còn mở trong code** (`BUG-UI-03`, `06`, `07`, `08`, `10`) tại [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md).
