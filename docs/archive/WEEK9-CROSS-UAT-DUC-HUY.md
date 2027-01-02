# Báo cáo Kiểm thử chéo (Cross-UAT) — Tuần 9 (Đức Huy kiểm tra phần Minh Tân)

> **Người thực hiện:** Đức Huy (SV01 — BA Lead) · **Phạm vi:** Kiểm thử chéo phần của Minh Tân (SV05)  
> **Môi trường:** Azure Staging (`https://novatech-lms.duckdns.org`) · **Thời gian:** 22/12/2026  
> **Quy ước dữ liệu test:** Mọi dữ liệu tạo thử đều gắn tiền tố `[W9]` và đã dọn sạch (xóa mềm) sau khi hoàn tất.  
> **Lưu ý lịch sử (`01/01/2027`):** Đây là biên bản Cross-UAT lịch sử Tuần 9 (`22–29/12/2026`). Trạng thái đóng lỗi hiện hành sau PR #117–#124 (gồm việc đã đóng `BUG-UI-02` & `BUG-UI-03` ngày `31/12/2026`) xem tại [UI-UX-TEST-PLAN.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/UI-UX-TEST-PLAN.md) và [QA-SUMMARY-REPORT.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/QA-SUMMARY-REPORT.md).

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

## 3. Kết quả UAT chéo bổ sung Route 20 `/audit-logs` (29/12/2026)

Kiểm thử chéo trực tiếp phần triển khai của Minh Tân (PR #87 và mở rộng 6 nhóm / 35 hành động sau PR #101–#106) trên Azure Staging (`https://novatech-lms.duckdns.org`, chỉ đọc, không tạo/xóa dữ liệu phát sinh), kết hợp chạy xác minh bộ Playwright `e2e/ui-tests/audit-logs.spec.ts` (**5/5 PASS**, 8.8s):

| Mã checklist | Hạng mục kiểm tra | Viewport / Role | Kết quả | Bằng chứng kiểm thử thực tế (29/12/2026) |
| :--- | :--- | :--- | :---: | :--- |
| **`UI-R20-01`** | Danh sách, bộ lọc, phân trang & responsive | `1440×900`, `375×812` · Admin | **PASS** | Mở từ Sidebar nhóm `Quản trị hệ thống` → `Nhật ký quản trị` (`/audit-logs`). Hiển thị `45 bản ghi` (`Mới nhất trước · Giờ Việt Nam (UTC+7)`), bảng 5 cột (`STT`, `Thời gian`, `Người thực hiện`, `Đối tượng liên quan`, `Thao tác và thay đổi`). Đổi cỡ trang `10 dòng` (`1–10 / 45`, `1 / 5`) sang trang 2 (`11–20 / 45`) chuẩn. Tìm `"kế toán"` ra `2 bản ghi`; tìm `"zzzz_no_match_w9"` ra `0 bản ghi` + `"Không có bản ghi phù hợp"` + `"Xóa bộ lọc"` khôi phục `45 bản ghi`. Lọc ngày `2026-12-27`..`2026-12-28` ra `22 bản ghi`; nhập ngày ngược `2026-12-29`..`2026-12-01` báo lỗi `"Ngày kết thúc phải bằng hoặc sau ngày bắt đầu."`. `0` lỗi Console, `0px` tràn ngang ở cả `1440×900` và `375×812`. |
| **`UI-R20-02`** | Xử lý lỗi tải (`500`) & nút `"Thử lại"` | `1440×900` · Admin | **PASS** | Xác minh trực tiếp giao diện Azure Staging qua `e2e/ui-tests/audit-logs.spec.ts` (case `"ADMIN có thể thử lại khi tải nhật ký thất bại"` — **PASS**): khi `GET /api/v1/users/audit-logs` trả `500`, hiển thị `"Không tải được nhật ký quản trị."` và nút `"Thử lại"`; bấm `"Thử lại"` gọi lại API và tải dữ liệu thành công. |
| **`UI-R20-03`** | Bảo vệ RBAC (`403` UI) cho vai trò ngoài Admin | `1440×900` · HR, Trainer, Employee | **PASS** | Đăng nhập lần lượt `hr@novatech.com`, `trainer@novatech.com`, `fresher.java@novatech.com`: mục `Nhật ký quản trị` không hiện trên sidebar; vào thẳng `/audit-logs` đều bị chặn bằng màn hình `"Bạn không có quyền truy cập khu vực này"`, `0` bảng dữ liệu, `0` request gửi tới `/api/v1/users/audit-logs`. |
| **`UI-R20-04`** | Bộ lọc 6 nhóm (`<optgroup>`) / 35 hành động & đối tượng phi người dùng | `1440×900`, `375×812` · Admin | **PASS** | `<select id="audit-action">` đủ **6 `<optgroup>`** (`Ghi danh` 3, `Tài khoản` 6, `Phòng ban` 3, `Khóa học và học liệu` 8, `Đề kiểm tra` 9, `Lộ trình` 6) = **35 hành động**. Cột `"Đối tượng liên quan"` hiển thị đúng cả nhân sự lẫn tài nguyên quản trị (`kế toán` — `Xóa phòng ban`/`Tạo phòng ban`, `Lộ trình path-junior`, `Khóa JUNIOR_CLEAN_02`) cùng chi tiết trước → sau (`Hoạt động → Đã khóa`, `Học viên → Giảng viên`, `Hạn 12/12/2026 → 31/12/2026`, snapshot hủy ghi danh & sửa cấu hình đề thi xác nhận thêm qua `audit-logs.spec.ts` 5/5 PASS). |

**Tổng kết UAT chéo `/audit-logs`:** **4/4 PASS** (100%).

---

## 4. Cập nhật tiến độ tổng hợp sau PR #101–#106 (tính tới 29/12/2026)

- **Đã xử lý xong:**
  - Toàn bộ **44/44 kịch bản chức năng** đã chốt PASS và đóng 8/8 lỗi cũ PR #68/#71 tại [full-44-manual-test-results.md](./full-44-manual-test-results.md) (PR #100); tự động hóa nâng lên **`258/258` Jest unit tests** (17 suites), **`19/19` API E2E** và **`26/26` Playwright UI Smoke PASS** chạy trực tiếp trong CI (PR #105).
  - Đã sửa code `BUG-UI-01` (copy mật khẩu tạm `/users`, PR #94), `BUG-UI-02` & `UI-RISK-06` (`ConfirmDialog` `/hrm` & `/learning-paths/[id]`, PR #90 & #94), `BUG-UI-04` (phân trang `/notifications`, PR #88 & #94), `BUG-UI-05` (Skeleton KPI `/reports`, PR #94), `BUG-UI-09` (xuất Excel 5 bộ lọc, PR #91) và `UI-RISK-03` (PR #94).
  - Đức Huy đã hoàn tất UAT chéo Route 20 `/audit-logs` (`UI-R20-01..04`: **4/4 PASS**, 29/12/2026).
- **Việc còn lại cần theo dõi & chốt:**
  - Verify lại trên Staging cho `BUG-UI-02`, `BUG-UI-04`.
  - Theo dõi đóng nốt **5 lỗi UI còn mở trong code** (`BUG-UI-03`, `06`, `07`, `08`, `10`) tại [UI-UX-TEST-PLAN.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/UI-UX-TEST-PLAN.md).
