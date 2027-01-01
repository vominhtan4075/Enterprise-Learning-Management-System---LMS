# Danh Sách Bug Cần Sửa — Các Thành Viên Còn Lại (Thanh Trọng & Đức Huy)

- **Cơ sở kiểm thử:** Quét toàn bộ **44/44 kịch bản** (`MT-001`–`MT-044`) trên nhánh `develop` @ commit `de37957` — Môi trường Staging v1.0 (`http://localhost:8080`) — Ngày `14/12/2026`
- **Cập nhật trạng thái khắc phục:** `26/12/2026` (nhánh `develop` @ `e6a5897`, PR #100) — **ĐÃ ĐÓNG TOÀN BỘ 7/7 BUGS**: 4/4 bug Frontend (`BUG-FE-01..04`, sửa tại PR #71) đã được xác minh độc lập PASS trên Azure Staging (`UI-SMOKE-04`, `admin-users.spec.ts` và UAT thủ công chốt tại [full-44-manual-test-results.md](./full-44-manual-test-results.md)) và 3/3 bug tài liệu (`BUG-DOC-01..03`) đã đóng tại PR #69.
- **Phạm vi:** Hồ sơ lưu vết đợt 44 test case chức năng của **Thanh Trọng (Frontend)** và **Đức Huy (BA / Test Plan)** *(các lỗi UI phát sinh riêng ở đợt rà soát 113 mục Tuần 9 được theo dõi tại [UI-UX-TEST-PLAN.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/UI-UX-TEST-PLAN.md))*.

---

## Tổng Quan Nhanh (7 Bugs — Đã Đóng 7/7)

| Mã Bug | Người phụ trách | Mức độ | Trạng thái | Liên quan | Tóm tắt lỗi |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **BUG-FE-01** | **Thanh Trọng** (Frontend) | **Medium** | **ĐÃ ĐÓNG (PR #71 · Verify Staging PR #100)** | `MT-044` | Khi Backend gián đoạn (`502` / mất mạng), Frontend xóa luôn session và redirect âm thầm về `/login`, không hiển thị thông báo lỗi kết nối. |
| **BUG-FE-02** | **Thanh Trọng** (Frontend) | **Medium** | **ĐÃ ĐÓNG (PR #71 · Verify Staging PR #100)** | `MT-006` | Trang `/change-password` thiếu auth guard: khách chưa đăng nhập truy cập trực tiếp vẫn thấy đầy đủ form đổi mật khẩu thay vì redirect về `/login`. |
| **BUG-FE-03** | **Thanh Trọng** (Frontend) | **Low** | **ĐÃ ĐÓNG (PR #71 · Verify Staging PR #100)** | `MT-004` | Form `/login` tự điền sẵn email & mật khẩu demo (`Password123!`), bấm `"Hiện mật khẩu"` lộ ngay mật khẩu dạng plaintext ngoài thao tác người dùng. |
| **BUG-FE-04** | **Thanh Trọng** (Frontend) | **Low** | **ĐÃ ĐÓNG (PR #71 · Verify Staging PR #100)** | `MT-010` | Trang `/users` thiếu bộ chọn thay đổi số dòng/trang (hardcode `limit: 15`) và `rbac.ts` chặn `HR`/`TRAINER` mở `/users` (đã bổ sung chọn số dòng/trang `10/15/25/50` và chốt giữ `/users` chỉ `ADMIN` theo `MT-010`). |
| **BUG-DOC-01** | **Đức Huy** (BA / Test Lead) | **High** | **ĐÃ ĐÓNG (PR #69)** | `test-case-plan` Mục 5 & 10 | Trùng `MT-025` cho cả Trâm & Trọng ở Mục 5; mâu thuẫn phân công 6 ca (`MT-022–MT-025`, `MT-043–MT-044`) giữa Mục 5 & Mục 10; sai cột UAT chéo (gán Tân tự UAT HRM, thiếu người UAT chéo phần của Tân). |
| **BUG-DOC-02** | **Đức Huy** (BA / Test Lead) | **Medium** | **ĐÃ ĐÓNG (PR #69)** | `test-case-plan` Mục 3, 6.1, `MT-010/019/024/037/040` | Lệch đặc tả so với code `de37957` (JWT `24h` vs `45m`, `MT-019` deadline hôm nay, `MT-024` `404` vs `403 NOT_ENROLLED`, `MT-040` `hrm_sync_logs.status`, `MT-037` quyền export của TRAINER, Mục `6.1` F5 quiz đã PASS & scope AI Tutor PR #66). |
| **BUG-DOC-03** | **Đức Huy** (BA / Test Lead) | **Low** | **ĐÃ ĐÓNG (PR #69)** | `MANUAL-TEST-CASE-SUITE` | Mục `12` đứng trước Mục `11`; typo Mục `2.3` (*"Hai file Employee"*); thiếu email `hr@novatech.com` (Mục `2.2`); lệch mức ưu tiên `MT-043/MT-044` (`P1` vs `P2`). |

*(Phần Quiz & Competency của **Ngọc Trâm** đã UAT chéo `8/8 PASS` (`MT-026–MT-031`, `MT-036–MT-037`), không phát sinh bug code.)*

---

## Chi Tiết Từng Bug Theo Thành Viên

### 1. Thanh Trọng (Frontend)

#### `BUG-FE-01` — Ngắt kết nối Backend bị xóa phiên & redirect âm thầm về `/login`, không báo lỗi (`MT-044` — Medium)
- **Vị trí code:**
  - `frontend/src/context/auth-context.tsx` (dòng 47–62 — `refreshProfile`)
  - `frontend/src/context/auth-context.tsx` (dòng 81–92 — `useEffect` gọi `authService.me()` khi tải trang)
  - `frontend/src/app/(portal)/layout.tsx` (dòng 20–29 — redirect về `/login` khi `!user`)
- **Bước tái hiện:**
  1. Đăng nhập tài khoản bất kỳ (VD: `fresher.java@novatech.com`) thành công.
  2. Tạm dừng Backend (`docker compose -f docker-compose.staging.yml stop backend`).
  3. Mở hoặc reload `/my-learning` hoặc `/notifications`.
- **Kết quả thực tế:**
  - Nginx trả `HTTP 502 Bad Gateway` cho `GET /api/v1/auth/me`.
  - Khối `.catch()` trong `AuthProvider` bắt **mọi lỗi** (không phân biệt `401` với `502`/`503`/`NETWORK_ERROR`), gọi `clearAccessToken(); setUser(null);` rồi `PortalProtectedLayout` redirect âm thầm về `/login` mà **không hiển thị bất kỳ toast hay thông báo lỗi mất kết nối nào**.
- **Kết quả mong đợi (`MT-044`):**
  - Hiển thị thông báo lỗi kết nối/máy chủ gián đoạn rõ ràng đúng ngữ cảnh; không xóa oan phiên đăng nhập hợp lệ chỉ vì lỗi tạm thời `5xx` hoặc mất mạng.
- **Hướng sửa đề xuất:**
  - Trong `auth-context.tsx`, chỉ gọi `clearAccessToken()` và `setUser(null)` khi `err instanceof ApiError && err.status === 401`.
  - Với lỗi mạng (`status === 0` / `NETWORK_ERROR`) hoặc lỗi server (`status >= 500`), giữ lại `cached user` (hoặc bật trạng thái lỗi kết nối) và hiển thị toast/banner báo mất kết nối kèm nút **Thử lại**.

#### `BUG-FE-02` — Trang `/change-password` không chặn khách chưa đăng nhập (`MT-006` — Medium)
- **Vị trí code:**
  - `frontend/src/app/(auth)/change-password/page.tsx` (dòng 12–73)
- **Bước tái hiện:**
  1. Mở trình duyệt ở trạng thái chưa đăng nhập (Guest).
  2. Truy cập trực tiếp URL `http://localhost:8080/change-password`.
- **Kết quả thực tế:**
  - Không chuyển hướng về `/login`; trang vẫn giữ nguyên tại `/change-password` và hiển thị đầy đủ form *"Thiết lập mật khẩu mới"* cùng nút *"Đăng xuất"* cho khách chưa xác thực.
- **Kết quả mong đợi (`MT-006` / bảo vệ route):**
  - Khi chưa đăng nhập (`!user`), phải tự động redirect về `/login`.
- **Hướng sửa đề xuất:**
  - Lấy thêm `isLoading` từ `useAuth()`, bổ sung `useEffect(() => { if (!isLoading && !user) router.replace('/login'); }, [user, isLoading, router]);` và không render form khi `isLoading || !user`.

#### `BUG-FE-03` — Form `/login` tự điền sẵn mật khẩu demo `Password123!` (`MT-004` — Low)
- **Vị trí code:**
  - `frontend/src/app/(auth)/login/page.tsx` (dòng 27–28)
- **Bước tái hiện:**
  1. Mở mới `http://localhost:8080/login` (chưa nhập gì).
  2. Bấm biểu tượng con mắt `"Hiện mật khẩu"`.
- **Kết quả thực tế:**
  - Ô email tự điền `"fresher.java@novatech.com"` và ô mật khẩu tự điền sẵn `"Password123!"`; bấm `"Hiện mật khẩu"` lập tức lộ plaintext `"Password123!"` dù người dùng chưa thao tác nhập hay chọn tài khoản demo.
- **Kết quả mong đợi (`MT-004`):**
  - *"Không tự lưu/tiết lộ mật khẩu ngoài thao tác người dùng."*
- **Hướng sửa đề xuất:**
  - Đổi giá trị khởi tạo ở dòng 27–28 thành `useState('')` cho cả `email` và `password` (vì trang đã có mục thu gọn *"Tài khoản dùng thử (Demo)"* bên dưới để chọn nhanh khi demo).

#### `BUG-FE-04` — Trang `/users` thiếu đổi số dòng/trang & lệch quyền hiển thị với `MT-010` (Low)
- **Vị trí code:**
  - `frontend/src/app/(portal)/users/page.tsx` (dòng 71 & dòng 407–417)
  - `frontend/src/lib/rbac.ts` (dòng 82–87 & dòng 113–115)
- **Kết quả thực tế (đã xác minh trên Staging):**
  1. Trên `/users` (vai trò `ADMIN`), có đủ ô tìm kiếm, bộ lọc role/cấp bậc/trạng thái và nút `Trước/Sau`, nhưng **không có dropdown thay đổi số dòng/trang** (đang cố định `limit: 15`) — thiếu bước 4 của `MT-010`.
  2. Với vai trò `HR` (`hr@novatech.com`) và `TRAINER`, menu không có `/users` và mở trực tiếp `/users` bị chặn *"Bạn không có quyền truy cập khu vực này"*, trong khi `MT-010` ghi vai trò `ADMIN, HR, TRAINER` mở danh sách người dùng.
- **Hướng sửa đề xuất:**
  - Thêm dropdown chọn số dòng/trang (`10 / 15 / 25 / 50`) cho `UsersAdminPage`.
  - Phối hợp Đức Huy chốt: mở quyền xem (read-only) trang `/users` cho `HR` / `TRAINER` (ẩn nút Tạo/Sửa/Xóa/Đổi role), hoặc giữ `/users` chỉ cho `ADMIN` và Huy chỉnh lại `MT-010` ghi rõ `HR`/`TRAINER` xem danh sách qua API & modal Giao bài.

---

### 2. Đức Huy (BA / Test Lead — Tài liệu `test-case-plan` & `MANUAL-TEST-CASE-SUITE`)

#### `BUG-DOC-01` — Sai sót bảng phân công & UAT chéo (High)
- **Chi tiết lỗi:**
  1. **Trùng ca ở Mục 5:** `MT-025` đang gán cho cả **Trâm** và **Trọng** (tổng 45 lượt cho 44 ca).
  2. **Mâu thuẫn Mục 5 vs Mục 10 ở 6 ca:**
     - `MT-022`, `MT-023`, `MT-024`, `MT-025`: Mục 5 gán Trâm (và trùng Trọng ở `MT-025`), Mục 10 gán toàn bộ cho Trọng.
     - `MT-043`, `MT-044`: Mục 5 gán Trọng, Mục 10 gán Tân.
  3. **Sai cột UAT chéo (Mục 5):** Ghi Tân UAT chéo *"Quiz / competency **và HRM** của Trâm"* → sai vì HRM do Tân làm (vi phạm quy tắc 5.2 tự nghiệm thu), đồng thời chưa phân ai UAT chéo phần HRM / Notification / Health của Tân.
- **Hướng sửa:** Đồng bộ 1 bảng phân công duy nhất giữa Mục 5 & Mục 10; bỏ *"và HRM"* khỏi dòng UAT chéo của Tân và chỉ định người UAT chéo phần của Tân.

#### `BUG-DOC-02` — Sai lệch Expected Result & phạm vi so với code `de37957` (Medium)
- **Chi tiết lỗi:**
  1. **Thời hạn JWT:** Tài liệu (Mục 3 & 6.1) ghi **`24 giờ`**, trong khi code Local/Frontend (commit `14a0364`) đã đổi sang **`45 phút`** → cần chốt 1 mốc (`45m` hay `24h`).
  2. **`MT-019` (`deadline = hôm nay`):** Tài liệu ghi từ chối hôm nay, còn code hiện chấp nhận (`201`, chuẩn hóa về `23:59:59+07:00`) → cần chốt policy.
  3. **`MT-024` (khóa học chưa ghi danh):** `GET /courses/:id` đang trả `404 NOT_FOUND` (khác `lessons/quizzes/files` trả `403 NOT_ENROLLED`) → cần chốt thống nhất `403 NOT_ENROLLED` hay giữ `404`.
  4. **`MT-010` (`/users` cho HR/TRAINER):** Chốt có mở trang `/users` read-only cho HR/Trainer hay chỉ test qua API/modal Giao bài.
  5. **`MT-040`:** Kỳ vọng ghi *"log ghi `DEACTIVATED`"*, thực tế API trả `data.action = "DEACTIVATED"` còn cột `hrm_sync_logs.status` lưu enum `INITIATED` (mô tả vô hiệu hóa nằm ở `message`).
  6. **`MT-037`:** Vai trò chỉ ghi `HR/ADMIN`, thực tế `TRAINER` được `GET /reports/competency-matrix/export` (`200` theo scope lớp), chỉ bị chặn `POST /competency/recalculate` (`403`).
  7. **Mục `6.1`:** Vẫn ghi `quiz timeout/F5 recovery` là GAP dù đã implement và test PASS ở `MT-031`; chưa xác nhận phạm vi test hay `N/A` cho **AI Tutor (RAG)** (PR #66).
- **Hướng sửa:** Chốt các quyết định mở ở trên và cập nhật lại wording `MT-010`, `MT-019`, `MT-024`, `MT-037`, `MT-040`, Mục `6.1`.

#### `BUG-DOC-03` — Lỗi định dạng và gõ chữ trong `MANUAL-TEST-CASE-SUITE` (Low)
- Mục **`12. Thứ tự chạy khuyến nghị`** đang đặt **trước** Mục **`11. Biểu mẫu ghi kết quả`**.
- Mục **`2.3`**: gõ nhầm *"Hai **file** Employee có enrollment khác nhau"* → sửa thành *"Hai **tài khoản** Employee..."*.
- Mục **`2.2`**: bổ sung rõ email HR là `hr@novatech.com`.
- Mục **`12` bước 4**: ghi `MT-043/MT-044` là `P2` trong khi phần chi tiết gắn `P1`.

---


