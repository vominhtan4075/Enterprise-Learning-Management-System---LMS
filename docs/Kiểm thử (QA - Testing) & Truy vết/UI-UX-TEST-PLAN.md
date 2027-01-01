# KẾ HOẠCH KIỂM TRA UI/UX & CHECKLIST THEO ROUTE — CORPORATE LMS

> **Dự án:** Corporate LMS — NovaTech Solutions  
> **Ngày lập:** 17/12/2026 · **Cập nhật:** 01/01/2027 (Đã sửa code & deploy Azure Staging run `52883308646` & `5ac7018` toàn bộ `BUG-UI-02, 03, 04, 06, 07, 08, 10` + nhóm tối ưu P1 qua PR #117, #118, #121; merge PR #124 bổ sung `shuffleQuestions` + khóa lạc quan `expected` + ẩn câu hỏi trước `/start`; nạp xong 20 khóa thật / 380 câu + AI RAG 43/43 bài trên Staging; Đức Huy đã đóng `BUG-UI-02`, `BUG-UI-03` đạt `5/5 PASS` cho `/hrm` và đồng bộ `UI-R13-08` `PASS` ở PR #126; Minh Tân đã đóng `5/5` mục tối ưu P1 ở PR #125 gồm `UI-RISK-05`, `UI-RISK-07`, `UI-R09-04`, `UI-R12-04`, `UI-R13-04`; tự động hóa đạt `269/269` Jest Unit Tests, `27` API E2E, `26` UI Smoke; còn Ngọc Trâm verify `BUG-UI-06, 07, 08, 09, 10` + 2 mục thủ công cuối `UI-R07-11`, `UI-R13-09` và verify >15 thông báo `BUG-UI-04`)
> **Baseline đối chiếu:** nhánh `develop` sau PR #101–#126 (`88f06f3`, deploy Azure Staging thành công ngày `31/12/2026`; đối chiếu tự động hóa: `269/269` Jest unit tests, `27` API E2E, `26` UI Smoke E2E)
> **Phạm vi:** **20 routes** Next.js App Router (`frontend/src/app`, gồm Route 20 `/audit-logs`) + Layout dùng chung (`AppShell`, `PortalLayout`, `Overlays`, `DataTable`, `ActionMenu`, `Toast`, `AiTutorButton`, `AiTutorDrawer`)

**Tài liệu liên quan:**
- [TestCase_plan.md](./TestCase_plan.md) — Kế hoạch xây dựng test case tổng thể, phân công 4 thành viên và quy tắc UAT chéo.
- [MANUAL-TEST-CASE-SUITE.md](./MANUAL-TEST-CASE-SUITE.md) — 44 kịch bản kiểm thử thủ công (tài liệu này mở rộng chi tiết cho `MT-004`, `MT-043`, `MT-044`).
- [TEST-CASE-CATALOG.md](./TEST-CASE-CATALOG.md) — 38 nhóm scenario (`LMS-TC-01`–`LMS-TC-38`) truy vết FR/UC/NFR/BRC.
- [TRACEABILITY-MATRIX.md](./TRACEABILITY-MATRIX.md) — Ma trận truy vết yêu cầu.

---

## 1. Mục tiêu, Phạm vi & Quy ước thực thi

### 1.1 Mục tiêu
Chuẩn hóa bộ kiểm tra **UI (Giao diện)** và **UX (Trải nghiệm người dùng)** theo từng route thực tế của hệ thống để cả nhóm có thể **tick trực tiếp tiến độ, đối chiếu theo vai trò/viewport và ghi nhận defect nhất quán**, bổ sung chiều sâu cho các ca kiểm thử giao diện hiện có (`MT-004`, `MT-043`, `MT-044`).

### 1.2 Quy ước mã kiểm tra (Không trùng mã QA hiện có)
- **`UI-SYS-##`**: Kiểm tra nền tảng dùng chung (Theme, AppShell, Sidebar/Header, Notification Popover, Modal/Drawer/ConfirmDialog, DataTable, Toast, Offline Banner, Forbidden Screen, a11y, Console).
- **`UI-R01-##` → `UI-R20-##`**: Checklist chi tiết cho từng route trong 20 routes hiện có của hệ thống (Route 20 `/audit-logs` bổ sung từ PR #87).
- **`BUG-UI-##`**: Mã lỗi UI/UX ghi nhận trong quá trình kiểm tra (tách biệt với `BUG-FE-##` / `BUG-BE-##` / `BUG-OPS-##` của đợt chức năng trước).
- **Trạng thái tick:** `[ ]` Chưa chạy · `[x]` Đã kiểm tra (ghi rõ `PASS` / `FAIL` / `BLOCKED` / `N/A` tại cột **Kết quả**).

### 1.3 Ma trận Viewport & Trình duyệt
| Mức độ | Thiết bị / Viewport | Trình duyệt | Mục tiêu kiểm tra |
| :--- | :--- | :--- | :--- |
| **Chính (Bắt buộc)** | Desktop `1440×900` và Laptop `1280×720` | Chrome (bản mới nhất) | Toàn bộ 20 routes, 100% checklist P0/P1/P2. |
| **Chính (Bắt buộc)** | Mobile `375×812` (DevTools Responsive / thiết bị thật) | Chrome | Toàn bộ luồng Học viên + smoke các màn Staff (`MT-043`), kiểm tra tràn ngang `overflow-x`. |
| **Bổ sung (P1)** | Tablet `768×1024` | Chrome | Chuyển đổi breakpoint `md` / `lg` (Sidebar drawer, 2-cột Classroom, Grid cards). |
| **Smoke (P2)** | Desktop `1440×900` | Safari (macOS) / Edge | Hiển thị PDF viewer, `sticky` bar, font chữ tiếng Việt, input date. |

### 1.4 Tài khoản mẫu phục vụ kiểm tra theo vai trò
Đối chiếu từ `DEMO_ACCOUNTS` trong `frontend/src/lib/rbac.ts` (mật khẩu mặc định trên môi trường test/demo: `Password123!`):

| Vai trò | Theme giao diện | Email mẫu | Mục đích test UI/UX chính |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `staff` (`#1b6ca8` xanh dương) | `admin@novatech.com` | Toàn quyền + `/users`, `/audit-logs`, `/hrm`, `/courses/[id]/builder`, `/enrollments` (kể cả bản nháp). |
| **HR** | `staff` (`#1b6ca8` xanh dương) | `hr@novatech.com` | `/learning-paths`, `/enrollments`, `/competency`, `/reports`, `/hrm`; kiểm tra ẩn nút tạo/sửa khóa học. |
| **TRAINER** | `staff` (`#1b6ca8` xanh dương) | `trainer@novatech.com` | `/courses`, `/courses/[id]/builder`, `QuizManagerPanel`; kiểm tra ẩn nút xóa ghi danh, ẩn nút `"Tính lại điểm"`. |
| **EMPLOYEE (Fresher)** | `employee` (`#176552` xanh lục) | `fresher.java@novatech.com` | Top header / Mobile Bottom Nav, Dashboard Hero Card & Hạn sắp tới, Lộ trình tuần tự khóa/mở (BR-02), Classroom + AI Tutor. |
| **EMPLOYEE (Junior)** | `employee` (`#176552` xanh lục) | `huan.nguyen@novatech.com` | Đã có lịch sử làm Quiz → kiểm tra bảng lịch sử thi, biểu đồ `/progress`, gợi ý ôn tập. |
| **EMPLOYEE (Intern)** | `employee` (`#176552` xanh lục) | `khanh.nguyen3@novatech.com` | Trạng thái khởi đầu lộ trình, empty/chưa thi ở một số kỹ năng. |

---

## 2. 6 Trụ cột kiểm tra UI/UX

1. **Trụ cột 1 — Design System & Theme (`globals.css`, `primitives.tsx`):** Phân tách rõ 2 theme (`employee` xanh lục vs `staff` xanh dương), đồng bộ `Button`, `Badge`, `Card`, `StatCard`, `ProgressBar`, `Tabs`, và `.tabular-nums` cho điểm số/thời gian/tiến độ.
2. **Trụ cột 2 — Layout, Navigation & Responsive (`app-shell.tsx`, `data-table.tsx`, mở rộng `MT-043`):** Chuyển đổi Header Tabs / Mobile Bottom Navigation Bar (Employee) và Sidebar Thu gọn / Mobile Drawer (Staff); không tràn ngang toàn trang; `DataTable` scroll ngang gọn gàng.
3. **Trụ cột 3 — Trải nghiệm luồng nghiệp vụ & Vi tương tác:** Độ mượt khi mở khóa học liệu, xem Video/PDF/Markdown, làm Quiz có đếm ngược + đánh dấu câu hỏi + khôi phục F5, hỏi AI Tutor, soạn đề cương và giao bài hàng loạt.
4. **Trụ cột 4 — Trạng thái phản hồi hệ thống (mở rộng `MT-044`):** `Skeleton`, `EmptyState`, `Toast` (`bottom-[calc(1.25rem+var(--learner-nav,0px))] right-5`, tự đóng sau 4.5s, tối đa 5 toast), banner mất kết nối Backend (`hasConnectionError`), màn hình `403` thân thiện, không trắng trang và không báo thành công giả.
5. **Trụ cột 5 — Accessibility (a11y) & Bàn phím:** Thứ tự `Tab`, hiển thị focus rõ ràng, đóng `Modal`/`Drawer`/`ConfirmDialog` bằng `Esc`, `aria-label`/`title` cho nút icon, độ tương phản chữ dễ đọc.
6. **Trụ cột 6 — Hiệu năng cảm nhận & Chống thao tác nhầm:** Khóa nút (`loading`/`disabled`) chống double-submit, xác nhận trước thao tác phá hủy (`ConfirmDialog`), không sót dữ liệu cũ sau khi đổi tài khoản/vai trò, sạch lỗi trên Browser Console.

---

## 3. Checklist Nền tảng Dùng chung (Global Shell, Theme & Components)

> **Phụ trách chính:** Trọng · **UAT chéo:** Huy & Tân

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-SYS-01` | **P0** | **Phân tách Theme đúng vai trò:** `EMPLOYEE` hiển thị nền `#f7f8f5` + accent `#176552`; `ADMIN`/`HR`/`TRAINER` hiển thị nền `#f4f8fb` + accent `#1b6ca8`. Đăng xuất đổi role không bị dính màu/sidebar cũ. | `1440px` · 4 roles | `PASS` | Đợt 1 (P0) — Đạt |
| [x] | `UI-SYS-02` | **P0** | **Employee Top Header (`AppShell`):** Trên `>= 768px` hiển thị 3 tab `Trang chủ`, `Khóa học của tôi`, `Tiến độ học tập`. Vào trang con (`/courses/[id]`, `/learning-paths/[id]`, `/quizzes/[id]`) tab `Khóa học của tôi` vẫn highlight active. | `1440px`, `768px` · Employee | `PASS` | Đợt 1 (P0) — Đạt |
| [x] | `UI-SYS-03` | **P0** | **Employee Mobile Bottom Navigation Bar & User Dropdown:** Trên `375px`, thanh điều hướng cố định dưới đáy màn hình (**Bottom Navigation Bar**) hiển thị đủ 3 mục kèm icon (`Trang chủ`, `Khóa học`, `Tiến độ`) với vạch active trên cùng và không che nội dung cuối trang; menu người dùng trên header (avatar chữ cái + `Thông báo` kèm badge chưa đọc, `Hồ sơ cá nhân`, `Đăng xuất`) đóng khi click ra ngoài. | `375px` · Employee | `PASS` | Đợt 1 (P0) — Đạt (đồng bộ nhãn menu theo PR #106) |
| [x] | `UI-SYS-04` | **P1** | **Staff Sidebar Thu gọn / Mở rộng:** Bấm nút `Thu gọn thanh điều hướng` / `Mở rộng thanh điều hướng` chuyển mượt giữa `240px` và `68px`; trạng thái `lms_sidebar_collapsed` được nhớ sau khi F5; khi thu gọn hover hiện `title` và chấm vàng thông báo chưa đọc. | `1280px` · Staff | `PASS` | Đợt 1 (P0) — Đạt (+ bản vá hover sidebar Linux CI `4de609a`) |
| [x] | `UI-SYS-05` | **P1** | **Staff Mobile Drawer Menu:** Ở `375px` và `768px`, sidebar ẩn và thay bằng nút Hamburger (`aria-label="Mở menu"`); mở drawer, bấm 1 mục điều hướng hoặc click backdrop thì drawer tự đóng. | `375px`, `768px` · Staff | `PASS` | Đợt 1 (P0) — Đạt |
| [x] | `UI-SYS-06` | **P1** | **RBAC Navigation Menu (Sidebar 3 nhóm — PR #106):** Nhóm `Đào tạo` (`Tổng quan đào tạo`, `Quản lý khóa học`, `Quản lý lộ trình`, `Quản lý ghi danh`), nhóm `Theo dõi và báo cáo` (`Ma trận năng lực`, `Báo cáo đào tạo`), nhóm `Quản trị hệ thống` (`Đồng bộ nhân sự` — HR/ADMIN, `Quản lý người dùng` — ADMIN, `Nhật ký quản trị` — ADMIN); User menu gồm `Thông báo`, `Hồ sơ cá nhân`, `Đăng xuất`. `ADMIN` thấy đủ 9 mục trên sidebar; `HR` không thấy `Quản lý người dùng` & `Nhật ký quản trị`; `TRAINER` không thấy nhóm `Quản trị hệ thống`; `EMPLOYEE` không thấy sidebar quản trị. | `1440px` · 4 roles | `PASS` | Đợt 1 (P0) — Đạt (+ kiểm chứng tự động qua `ui-ux-smoke.spec.ts` & `audit-logs.spec.ts`, cập nhật cấu trúc 3 nhóm PR #106) |
| [x] | `UI-SYS-07` | **P0** | **Popover Chuông Thông báo:** Chấm vàng hiện khi `unreadCount > 0`; mở popover hiển thị tối đa 6 thông báo mới nhất + `"Đọc tất cả"`; bấm 1 thông báo tự trừ unread count và điều hướng đúng (`course`/`path`/`quiz`/`notifications`); click ra ngoài tự đóng. Trên `375px` popover `w-80` không bị tràn khỏi mép trái màn hình. | `1440px`, `375px` · All | `PASS` | Đợt 1 (P0) + typecheck/lint — Đạt; 375px neo cách mép phải 8px không tràn |
| [x] | `UI-SYS-08` | **P0** | **Màn hình Từ chối quyền truy cập (`403` UI):** Gõ trực tiếp URL ngoài quyền (VD: Employee vào `/users` hoặc `/hrm`, HR vào `/courses/[id]/builder` hoặc `/audit-logs`) → hiển thị `EmptyState` icon `ShieldAlert`, tiêu đề `"Bạn không có quyền truy cập khu vực này"`, nút `"Quay về trang Tổng quan"` hoạt động đúng. | `1440px` · 4 roles | `PASS` | Đợt 1 (P0) — Đạt |
| [x] | `UI-SYS-09` | **P0** | **Banner mất kết nối Backend (`MT-044`):** Tắt backend/mô phỏng Offline khi đang đăng nhập → hiển thị banner màu vàng (`role="alert"`) `"Không thể kết nối Backend"` + nút `"Thử lại"`; không văng trắng trang và không xóa mất phiên làm việc. | `1440px`, `375px` · All | `PASS` | Đợt 1 (P0) — Giả lập 502 + nút "Thử lại" hoạt động đúng |
| [x] | `UI-SYS-10` | **P1** | **Toast Notifications (`ToastProvider`):** Hiển thị góc dưới phải đúng 4 trạng thái (`success`, `error`, `warning`, `info`), tự biến mất sau ~4.5 giây, bấm nút `X` (`aria-label="Đóng thông báo"`) đóng ngay; bắn nhiều toast liên tiếp giữ tối đa 5 dòng; trên mobile học viên (`375px`) được đẩy lên theo biến `--learner-nav` (`bottom-[calc(1.25rem+var(--learner-nav,0px))]`) để không đè Bottom Navigation Bar hay che nút quan trọng. | `1440px`, `375px` · All | `PASS` | Đợt 1 (P0) + typecheck/lint/build — Đạt (`toast-context.tsx:80-145`) |
| [x] | `UI-SYS-11` | **P1** | **Modal, Drawer & ConfirmDialog (`overlays.tsx`):** Nội dung dài cuộn bên trong thân modal (`max-h-[90vh]`), header và footer giữ cố định; nhấn `Esc` hoặc nút `X` đóng được; `ConfirmDialog` có nút `"Hủy bỏ"` và nút xác nhận màu đỏ (`danger`) rõ ràng. *(Lưu ý: click vùng nền tối backdrop hiện không đóng Modal/Drawer — đánh giá xem có cần cải thiện không.)* | `1440px`, `375px` · Staff | `PASS` | Đợt 1 (P0) — Đạt |
| [x] | `UI-SYS-12` | **P1** | **DataTable dùng chung (`data-table.tsx`):** Khi đang tải hiện 5 dòng `Skeleton`; khi rỗng hiện `EmptyState`; khi > 1 trang hiện thanh phân trang `Trang X / Y · Tổng Z bản ghi` với nút `Trước`/`Sau` disable đúng biên; ở `375px` chỉ bảng cuộn ngang, không tạo thanh cuộn ngang cho toàn trang (`document.documentElement.scrollWidth <= innerWidth`). | `1440px`, `375px` · Staff | `PASS` | Đợt 1 (P0) · Kiểm thử 4 role: 4/4 |
| [x] | `UI-SYS-13` | **P2** | **Accessibility & Focus bàn phím:** Nhấn `Tab` duyệt form/menu có thể thấy rõ vị trí đang focus; kiểm tra các `Input`/`Select`/`Textarea`/`Button` dùng `focus:outline-none` xem viền đổi màu có đủ nổi bật không; các nút icon có `aria-label` hoặc `title`. | `1440px` · Chrome | `PASS` | Đợt 1 (P0) |
| [x] | `UI-SYS-14` | **P2** | **Độ tương phản & Typography tiếng Việt:** Font Inter hiển thị dấu tiếng Việt đầy đủ không lỗi glyph; số liệu/phần trăm/thời gian dùng `.tabular-nums` thẳng hàng; chữ trên nền `--accent-soft`, `--bg-subtle`, `amber-50`, `rose-50` dễ đọc. | `1440px` · Chrome/Safari | `PASS` | Đợt 1 (P0) |
| [x] | `UI-SYS-15` | **P0** | **Browser Console & Hydration Check:** Mở DevTools Console đi qua các route P0/P1 → không có lỗi `Uncaught Error`, `Hydration failed`, hoặc `404` tài nguyên tĩnh (ảnh/font/CSS). | `1440px` · Chrome | `PASS` | Đợt 1 (P0) + Automation CI `npm run test:ui-smoke` (26 runtime tests, 0 lỗi Console/Hydration & 0px tràn ngang ở `1440×900` & `375×812`) |

---

## 4. Checklist chi tiết theo từng Route (20/20 Routes)

### Nhóm A — Khởi tạo & Xác thực (3 Routes)

#### Route 01: `/` — Màn hình khởi tạo & Điều hướng gốc (`app/page.tsx`)
> **Role:** Public / Tất cả · **Ưu tiên:** P0 · **Phụ trách:** Huy · **UAT chéo:** Trọng

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R01-01` | **P0** | Khi tải trang hiển thị splash căn giữa logo `nova / learn` và dòng `"Đang khởi tạo không gian làm việc..."`, không nhấp nháy trắng trang. | `1440px`, `375px` | `PASS` | Đợt 1 (P0) — SSR splash đầy đủ, 0px tràn ngang ở `1440px` & `375px` |
| [x] | `UI-R01-02` | **P0** | Điều hướng đúng ngữ cảnh: chưa đăng nhập → `/login`; đã đăng nhập có `mustChangePassword = true` → `/change-password`; đã đăng nhập bình thường → `/dashboard`. | All | `PASS` | Đợt 1 (P0) — Đạt cả 3 ngữ cảnh (đã test bằng user tạo mới `mustChangePassword=true`) |
| [x] | `UI-R01-03` | **P1** | Kiểm tra trường hợp backend đang tắt khi vào thẳng `/` (kiểm tra xem chuyển hướng sang `/login` hay có thông báo lỗi thân thiện). | `1440px` · Offline | `PASS` | Đợt 1 — Chưa login → `/login`; có phiên cached → `/dashboard` + banner vàng `"Không thể kết nối Backend"` |

---

#### Route 02: `/login` — Đăng nhập hệ thống (`app/(auth)/login/page.tsx`)
> **Role:** Chưa đăng nhập (đã đăng nhập tự chuyển về `/dashboard` hoặc `/change-password`) · **Ưu tiên:** P0 · **Phụ trách:** Huy · **UAT chéo:** Trọng

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R02-01` | **P0** | Bố cục 2 cột trên desktop (`>= 1024px`: cột giới thiệu trái + thẻ đăng nhập phải) xếp dọc gọn gàng thành 1 cột trên `375px` và `768px`; header logo & footer `© NovaTech Solutions` không đè lên card. | `1440px`, `768px`, `375px` | `PASS` | Đợt 1 (P0) — Grid 12 cột (`1440px`) → 1 cột (`768px`, `375px`), 0px tràn ngang |
| [x] | `UI-R02-02` | **P0** | Bấm `Đăng nhập` khi bỏ trống Email hoặc Mật khẩu → hiển thị hộp cảnh báo màu đỏ (`bg-rose-50`) `"Vui lòng nhập đầy đủ Email công ty và Mật khẩu."`; đăng nhập sai hiển thị lỗi API và **giữ nguyên email** đã nhập. | `1440px`, `375px` | `PASS` | Đợt 1 (P0) — Validate rỗng & lỗi API giữ nguyên email |
| [x] | `UI-R02-03` | **P0** | Nút `Đăng nhập` hiện spinner `loading` và bị khóa (`disabled`) trong lúc gửi request (không gửi lặp khi bấm liên tục); đăng nhập thành công hiện Toast `"Xin chào {Họ tên}"` kèm vai trò. | `1440px` | `PASS` | Đợt 1 (P0) — Khóa nút khi submit, hiện Toast `"Xin chào ..."` & chuyển `/dashboard` |
| [x] | `UI-R02-04` | **P2** | **Ẩn/hiện mật khẩu (`MT-004`):** Bấm icon con mắt (`Eye`/`EyeOff`, `aria-label="Hiện mật khẩu"` / `"Ẩn mật khẩu"`) chuyển đổi mượt giữa `password` và `text`, không che mất ký tự cuối cùng ở ô nhập. | `1440px`, `375px` | `PASS` | Đợt 1 — Toggle `password ↔ text` mượt trên `375px` & `1440px` |
| [x] | `UI-R02-05` | **P1** | Khối `"Tài khoản dùng thử (Demo)"` mặc định thu gọn; bấm mở rộng hiện đủ 6 tài khoản mẫu + Badge role (`EMPLOYEE` xanh, Staff xanh dương); bấm vào dòng chỉ điền sẵn email/pass (highlight nền `#eef6f2`), bấm `"Vào ngay"` đăng nhập ngay và disable khi đang submit. | `1440px`, `375px` | `PASS` | Đợt 1 — Mặc định thu gọn, đủ 6 tài khoản, click highlight `#eef6f2`, `"Vào ngay"` hoạt động đúng |

---

#### Route 03: `/change-password` — Đổi mật khẩu lần đầu / Bắt buộc (`app/(auth)/change-password/page.tsx`)
> **Role:** Đã đăng nhập (bắt buộc nếu `mustChangePassword = true`) · **Ưu tiên:** P0 · **Phụ trách:** Huy · **UAT chéo:** Trọng

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R03-01` | **P0** | Card căn giữa màn hình, tiêu đề `"Thiết lập mật khẩu mới"`, phụ đề phân biệt rõ tài khoản mới bắt buộc đổi vs đổi chủ động; nút icon `Đăng xuất` góc trên phải hoạt động ngay. | `1440px`, `375px` | `PASS` | Đợt 1 (P0) — Đúng cả 2 phụ đề, nút Đăng xuất → `/login`, 0px tràn ngang |
| [x] | `UI-R03-02` | **P0** | **Checklist 5 quy tắc mật khẩu thời gian thực:** Nhập dần ký tự vào ô `"Mật khẩu mới"` → 5 tiêu chí (`>= 8 ký tự`, `A-Z`, `a-z`, `0-9`, ký tự đặc biệt) tự động chuyển từ `Circle` xám sang `CheckCircle2` xanh + chữ in đậm tương ứng. | `1440px`, `375px` | `PASS` | Đợt 1 (P0) — Cập nhật live chính xác (`abc` → 1/5, `Abc12345!` → 5/5) |
| [x] | `UI-R03-03` | **P0** | Submit khi chưa đạt đủ 5 quy tắc hoặc mật khẩu xác nhận không khớp → hiện Toast lỗi rõ ràng, không xóa trắng các ô đang nhập. | `1440px` | `PASS` | Đợt 1 (P0) — Toast lỗi đúng cả 2 case, giữ nguyên dữ liệu đã nhập |
| [x] | `UI-R03-04` | **P0** | Đổi mật khẩu thành công → nút `"Lưu mật khẩu & Tiếp tục"` hiển thị spinner, tự re-login nhận JWT mới, hiện Toast thành công và chuyển thẳng `/dashboard`. | `1440px` | `PASS` | Đợt 1 (P0) — Đổi thành công trên user mới, tự re-login & chuyển `/dashboard` |
| [x] | `UI-R03-05` | **P2** | **Kiểm chứng UX nhất quán (`MT-004`):** Kiểm tra trải nghiệm nhập 3 ô mật khẩu (hiện chưa có nút con mắt ẩn/hiện như ở `/login` — ghi nhận đánh giá UX nếu cần bổ sung). | `375px` | `PASS` | Đã kiểm chứng (`0px` tràn ngang) — xác nhận 3 ô chưa có nút con mắt ẩn/hiện (ghi nhận UX Polish `UI-RISK-10`) |

---

### Nhóm B — Không gian Học viên & Lớp học (5 Routes)

#### Route 04: `/dashboard` — Trang chủ Học viên & Tổng quan đào tạo Staff (`app/(portal)/dashboard/page.tsx`)
> **Role:** Tất cả (`EMPLOYEE` → `LearnerDashboardView`; `ADMIN`/`HR`/`TRAINER` → `StaffDashboardView`) · **Ưu tiên:** P0 · **Phụ trách:** Huy (Staff) & Trọng (Employee) · **UAT chéo:** Trọng / Huy

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R04-01` | **P0** | **Employee — Header lời chào & Hero Card (Cột trái 8/12):** Lời chào theo khung giờ (`Chào buổi sáng/chiều/tối, {Tên ngắn}!`) và ngày hiện tại; Hero Card nền xanh đậm (`#114F42`) hiển thị đúng ngữ cảnh (`HỌC PHẦN XX` / `ĐÃ HOÀN THÀNH`), tiêu đề khóa/bài tiếp theo, hạn hoàn thành, CTA chính (`Tiếp tục học` / `Bắt đầu học` / `Xem bài kiểm tra` / `Xem kết quả`) và **vòng tiến độ SVG** (`%` + `X / Y mục`) trên `>= 768px` (chuyển thành thanh tiến độ ngang trên `375px`). | `1440px`, `375px` · Employee | `PASS` | **Verify Staging PASS (29/12, chốt `TBC-01`):** Lời chào `"Chào buổi chiều, Minh Khoa!"`, ngày `"Thứ Ba, 29/12/2026"`, Hero `#114F42` (`HỌC PHẦN 01`, hạn `11/01/2027`, CTA `"Xem bài kiểm tra"`), vòng SVG `75%` (`3 / 4 mục`) ở `1440px` chuyển sang thanh ngang ở `375px`; `0` lỗi Console, `0px` tràn ngang. |
| [x] | `UI-R04-02` | **P0** | **Employee — Thẻ `"Hạn sắp tới"` / `"Hạn cần xử lý"` (Cột phải 4/12):** Hiển thị tối đa 3 mốc hạn ưu tiên quá hạn (nền cam nhạt/chữ đỏ) và sắp tới kèm ô lịch ngày/tháng (`DD / Th.M`), đếm ngược và click điều hướng đúng khóa/lộ trình; hiện link `"Xem tất cả chương trình"` khi có > 3 hạn và thông báo rỗng gọn khi không có hạn. | `1440px`, `375px` · Employee | `PASS` | **Verify Staging PASS (29/12, chốt `TBC-01`):** Thẻ `"Hạn sắp tới"` hiển thị ô lịch `"11 / Th.1"`, `"Còn 13 ngày"`, code đã hỗ trợ tối đa 3 mục ưu tiên quá hạn & link `"Xem tất cả chương trình"`. |
| [x] | `UI-R04-03` | **P1** | **Employee — Danh sách `"Khóa học của tôi"`:** Hiển thị tối đa 3 khóa học ưu tiên đang học/đã mở → chưa mở → hoàn thành kèm badge trạng thái (`Đang học` / `Chưa học` / `Chưa mở` / `Hoàn thành`), thanh tiến độ `%`, CTA tương ứng (`Học tiếp` / `Bắt đầu` / `Xem lại` / `Xem lộ trình`) và link `"Xem tất cả"` về `/my-learning`; hiển thị trạng thái rỗng gọn khi chưa được giao bài. | `1440px`, `375px` · Employee | `PASS` | **Verify Staging PASS (29/12, chốt `TBC-01`):** Hiển thị 3 khóa đúng thứ tự ưu tiên kèm badge `"Đang học"` / `"Chưa mở"`, thanh tiến độ `%`, CTA riêng (`"Học tiếp"` / `"Xem lộ trình"`) và link `"Xem tất cả"`. |
| [x] | `UI-R04-04` | **P1** | **Employee — Loading Skeleton:** Khi tải `/dashboard` (mô phỏng mạng chậm 3G) hiển thị các khối `Skeleton` khớp khung Hero Card + Hạn sắp tới + Khóa học của tôi, không nhảy bố cục đột ngột. | `1440px` · Employee | `PASS` | **Verify Staging PASS (29/12, chốt `TBC-01`):** `learner-dashboard-view.tsx` giữ sẵn 3 khu vực Skeleton (`h-9`, lưới 8/4 `h-[302px]`, khung khóa học `h-[294px]`) với `.loading-placeholder` trễ `250ms` chống nháy khi mạng nhanh, không nhảy layout, `0` lỗi Console. |
| [x] | `UI-R04-05` | **P0** | **Staff — Launchpad & Shortcut Grid theo vai trò:** Hiển thị đúng lời chào + Badge vai trò; thẻ `"Tác vụ trọng tâm"` đúng vai trò (`TRAINER` → `"Mở Kho khóa học"`, `HR`/`ADMIN` → `"Giao bài đào tạo"`); lưới 4 thẻ lối tắt khớp đúng quyền từng role (không có thẻ dẫn vào trang 403). | `1440px`, `375px` · Admin/HR/Trainer | `PASS` | Đợt 1 (P0) — Đạt cả 3 role `ADMIN`/`HR`/`TRAINER`, 0 link 403, 0px tràn ngang |
| [x] | `UI-R04-06` | **P1** | **Staff — Dải cảnh báo quá hạn:** Khi hệ thống có `overdueCount > 0`, dải cảnh báo `"Có {n} lượt ghi danh đang quá hạn..."` + link `"Xử lý ngay"` (`/enrollments`) hiển thị rõ ràng, không gây nhảy trang khó chịu khi dữ liệu trả về chậm. | `1440px`, `375px` · Staff | `PASS` | Đợt 1 — Banner quá hạn + link `/enrollments` hiển thị rõ, 0px tràn ngang ở `375px` |
| [x] | `UI-R04-07` | **P1** | **Staff — Bộ lọc Năm/Quý & 5 biểu đồ điều hành (`StaffDashboardView`, PR #101–#106):** Lọc theo Năm/Quý cập nhật đồng bộ 5 biểu đồ (`Tiến độ đào tạo` Donut, `Tiến độ theo phòng ban`, `Tiến độ theo chương trình`, `Phân bố điểm kiểm tra` 4 mốc, `Kết quả thi theo tháng` cột chồng); nhãn trục, chú giải và tooltip không chồng lấn ở `1440px`, `1280px` và `375px`. | `1440px`, `1280px`, `375px` · Staff | `PASS` | **Tân verify Staging (29/12):** Lọc `2026 · Quý IV` cập nhật đồng bộ 5/5 biểu đồ (`56,9%`, `153` ghi danh, `93` lượt thi, `93,5%` đạt), 0 chồng lấn nhãn/chú giải, 0px tràn ngang ở `1440px`, `1280px` & `375px`, 0 lỗi Console. |
| [x] | `UI-R04-08` | **P1** | **Staff — Drill-down quá hạn sang `/enrollments` (PR #101–#106):** Chọn bộ lọc kỳ/phạm vi và bấm điều hướng từ dải cảnh báo quá hạn trên `/dashboard` sang `/enrollments` → giữ đúng chip lọc ngày/phạm vi quá hạn và mở luồng gia hạn thuận tiện. | `1440px`, `375px` · Staff | `PASS` | **Tân verify Staging (29/12):** Bấm liên kết `Quá hạn` từ `/dashboard` (`2026 · Quý IV`) điều hướng sang `/enrollments` tab `Theo học viên`, giữ nguyên chip `Ghi danh từ 01/10/2026 đến 31/12/2026 ×` + bộ lọc `Quá hạn`, nút `Gia hạn` mở modal mượt ở `1440px` & `375px` (0px tràn ngang). |

---

#### Route 05: `/my-learning` — Khóa học & Lộ trình của tôi (`app/(portal)/my-learning/page.tsx`)
> **Role:** `EMPLOYEE` only · **Ưu tiên:** P0 · **Phụ trách:** Trọng · **UAT chéo:** Trâm

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R05-01` | **P0** | Thanh tab `Tất cả`, `Lộ trình`, `Khóa học lẻ` hiển thị đúng bộ đếm (`count`) và lọc thẻ chính xác; kết hợp dropdown `"Mọi trạng thái"` (`Đang học`, `Hoàn thành`, `Quá hạn`) không bị rớt dòng xấu trên `375px`. | `1440px`, `375px` · Employee | `PASS` | Đợt 1 — Đạt |
| [x] | `UI-R05-02` | **P0** | Lưới thẻ responsive đúng `1 cột` (`375px`) → `2 cột` (`640px+`) → `3 cột` (`1024px+`); mỗi thẻ đồng đều chiều cao, tiêu đề dài cắt gọn 2 dòng (`line-clamp-2`), hiển thị đúng nhãn CTA (`Bắt đầu` khi 0%, `Tiếp tục` khi > 0%, `Xem lại` khi hoàn thành). | `1440px`, `768px`, `375px` · Employee | `PASS` | Đạt (đúng breakpoint `sm`/`lg`, `line-clamp-2`, nhãn CTA đúng; lưu ý case biên làm tròn %) |
| [x] | `UI-R05-03` | **P1** | Badge hạn hoàn thành phân biệt rõ 4 trạng thái: `Hoàn thành` (xanh), Quá hạn (đỏ), Sắp hết hạn (vàng), Còn hạn (`Hạn DD/MM/YYYY` xám); thanh tiến độ khớp số `%`. | `1440px` · Employee | `PASS` | Đạt đủ 4 trạng thái hạn |
| [x] | `UI-R05-04` | **P1** | Khi đang tải hiển thị 3 thẻ `Skeleton`; khi lọc ra 0 kết quả hiển thị `EmptyState` `"Không có chương trình học nào"`. | `1440px` · Employee | `PASS` | Đạt đủ 3 thẻ Skeleton & EmptyState |

---

#### Route 06: `/learning-paths/[id]` — Chi tiết Lộ trình (Học viên & Cấu hình Staff) (`app/(portal)/learning-paths/[id]/page.tsx`)
> **Role:** Tất cả (`EMPLOYEE` xem đề cương & vào học; `HR`/`ADMIN` thêm/sắp xếp/gỡ khóa; `TRAINER` chỉ xem) · **Ưu tiên:** P0 (Employee) / P1 (Staff) · **Phụ trách:** Trọng · **UAT chéo:** Trâm

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R06-01` | **P0** | **Employee — Trạng thái tuần tự các chặng:** Phân biệt trực quan 3 trạng thái: `Đã hoàn thành` (icon xanh + nút `"Xem lại"`), `Đang mở` (thanh viền xanh bên trái + nút `"Vào học"`), `Chưa mở` (icon ổ khóa + làm mờ `opacity-65` + ẩn CTA). | `1440px`, `375px` · Employee | `PASS` | Đạt đủ 3 trạng thái |
| [x] | `UI-R06-02` | **P1** | **Employee — Accordion danh sách học phần:** Bấm vào chặng để mở/thu gọn danh sách học phần `{chặng}.{học phần}`; kiểm tra xem việc **không có nút Quay lại** ở header có gây khó điều hướng trên mobile hay không. | `1440px`, `375px` · Employee | `PASS` | Đạt (tab `"Khóa học của tôi"` trên mobile vẫn giữ active để quay lại) |
| [x] | `UI-R06-03` | **P1** | **Staff (`HR`/`ADMIN`) — Thêm & Sắp xếp chặng:** Chọn khóa học ở dropdown + bấm `"Thêm chặng"` cập nhật danh sách và hộp `"Trạng thái lộ trình"` bên phải ngay; bấm mũi tên lên/xuống (`ArrowUp`/`ArrowDown`) đổi thứ tự mượt (nút đầu/cuối tự disable). | `1440px`, `768px` · HR/Admin | `PASS` | Đạt (tải lại lộ trình & validation ngay; disable nút đầu/cuối) |
| [x] | `UI-R06-04` | **P1** | **Staff — Cảnh báo thao tác gỡ khóa (`Trash2`):** Kiểm tra nút `"Gỡ khỏi lộ trình"` có mở hộp thoại xác nhận `ConfirmDialog` trước khi gỡ khóa học khỏi lộ trình hay không. | `1440px` · HR/Admin | `PASS` | Đã đóng `UI-RISK-06` tại PR #90 & #94 (bổ sung `ConfirmDialog` và kiểm chứng tự động qua `ui-ux-smoke.spec.ts`) |
| [x] | `UI-R06-05` | **P1** | **Staff — Thẻ `"Trạng thái lộ trình"` & Quyền Trainer:** Hiển thị rõ `"Đủ điều kiện giao bài"` vs `"Chưa đủ điều kiện giao bài"` cùng danh sách lỗi màu đỏ; với `TRAINER`, khóa học thuộc giảng viên khác hiện `"Ngoài phạm vi phụ trách"`, kiểm tra xem có vô tình bấm mở rộng học phần được không. | `1440px` · HR/Trainer | `PASS` | Đạt (backend trả `modules: []` cho khóa ngoài phạm vi Trainer nên không mở rộng được) |
| [x] | `UI-R06-06` | **P1** | Truy cập ID lộ trình không tồn tại → hiển thị `EmptyState` `"Không tìm thấy lộ trình"` + nút `"Quay lại"` điều hướng đúng role. | `1440px` · All | `PASS` | Đạt (Employee → `/my-learning`, Staff → `/learning-paths`) |

---

#### Route 07: `/courses/[id]` — Phòng học Classroom, Quiz Overview & AI Tutor (`app/(portal)/courses/[id]/page.tsx` + `ai-tutor-button.tsx` + `ai-tutor-drawer.tsx`)
> **Role:** Tất cả (Employee học & hỏi AI; Staff xem trước / mở Studio nếu là chủ sở hữu hoặc Admin) · **Ưu tiên:** P0 · **Phụ trách:** Trọng · **UAT chéo:** Trâm

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R07-01` | **P0** | **Bố cục 2 cột Classroom:** Trên `>= 1024px`, cột đề cương trái `300–320px` sticky cuộn độc lập với nội dung bài học bên phải; trên `375px`/`768px` xếp dọc gọn, không bị mất thanh tiến độ khóa học và nút back (`Quay về lộ trình` / `Khóa học của tôi` / `Quản lý khóa học`). | `1440px`, `768px`, `375px` · Employee | `PASS` | Đạt (sticky 300–320px từ `lg`, xếp dọc dưới `lg`) |
| [x] | `UI-R07-02` | **P0** | **Cây học phần & Trạng thái khóa/mở:** Bấm tiêu đề học phần để mở/thu gọn; bài bị khóa hiển thị icon `Lock`, bị disable (`cursor-not-allowed`) và hiện lý do khóa (`lockedReason`) màu vàng; bài đang chọn highlight nền `--accent-soft`. *(Lưu ý: mặc định mới mở khóa học tất cả học phần đều đang thu gọn — kiểm tra xem học viên có dễ tìm bài đang học không.)* | `1440px`, `375px` · Employee | `PASS` | Đạt (accordion, disable bài khóa + lý do khóa, highlight bài chọn) |
| [x] | `UI-R07-03` | **P0** | **Hiển thị 3 định dạng học liệu:** (1) `VIDEO`: khung YouTube/MP4 giữ tỷ lệ `16:9` (`aspect-video`) không tràn viền; (2) `PDF`: tải blob PDF bảo mật hiển thị trong iframe `min-h-[520px]`, nút `"Tải PDF về máy"` và `"Mở rộng toàn màn hình"` hoạt động tốt; (3) `MARKDOWN`: heading, bảng GFM, code block, danh sách hiển thị rõ ràng, bảng Markdown rộng không phá vỡ layout. | `1440px`, `375px` · All | `PASS` | Đạt (lưu ý: nút mở rộng PDF mở tab mới; bảng Markdown cần theo dõi cuộn ngang ở màn hẹp) |
| [x] | `UI-R07-04` | **P0** | **Sticky Bottom Action Bar & Mở khóa Quiz:** Thanh nổi dưới cùng hiển thị cân đối `Bài trước` · `Đánh dấu hoàn thành` / `Đã hoàn thành` · `Bài tiếp theo` / `Bài kiểm tra học phần`. Bấm `"Đánh dấu hoàn thành"` hiện loading, cập nhật tiến độ `%`, tự chuyển bài tiếp theo hoặc hiện banner xanh `"Chúc mừng! ... mở khóa bài kiểm tra"` + nút `"Xem bài kiểm tra →"`. | `1440px`, `375px` · Employee | `PASS` | Đạt đầy đủ điều hướng, loading & banner mở khóa quiz |
| [x] | `UI-R07-05` | **P0** | **Khung Tổng quan Quiz trong Classroom:** Chọn mục Quiz bên trái → hiển thị 4 thẻ thông tin (`Số câu hỏi`, `Thời gian`, `Điểm chuẩn đạt`, `Số lượt làm`), nút CTA đúng trạng thái (`Bắt đầu làm bài` / `Tiếp tục làm bài` / `Làm lại bài` / `Xem đề kiểm tra` / badge đỏ `Đã hết lượt làm bài`). | `1440px`, `375px` · Employee/Staff | `PASS` | Đạt đủ 4 thẻ & các nhánh CTA |
| [x] | `UI-R07-06` | **P1** | **Gợi ý ôn tập & Bảng Lịch sử làm bài:** Khi thi chưa đạt, khung vàng `"Gợi ý bài giảng cần ôn tập trong học phần"` hiển thị đúng danh sách bài giảng và bấm `"Ôn lại →"` mở lại bài đó. Kiểm tra bảng `"Lịch sử làm bài"` trên `375px` xem 4 cột (`Lần làm`, `Thời gian nộp`, `Điểm số`, `Kết quả`) có bị ép chữ hoặc cắt mép do thiếu `overflow-x-auto` không. | `1440px`, `375px` · Employee | `PASS` | **Minh Tân verify Staging PASS (`31/12` — Đóng `UI-RISK-05`):** Trên `ONB-L1-01` (`huan.nguyen@novatech.com`), bảng `"Lịch sử làm bài"` đã bọc `<div class="overflow-x-auto">`, hiển thị dạng thẻ gọn ở `375px` và bảng 4 cột rõ nét ở `768px`/`1440px`, `0px` tràn ngang toàn trang; `AiTutorButton`, thanh hành động đáy và Bottom Nav không chồng lấn, `0` lỗi Console. |
| [x] | `UI-R07-07` | **P1** | **Khóa học bị khóa toàn phần (`LOCKED`):** Vào khóa học chưa mở khóa trong lộ trình → hiển thị `EmptyState` icon `Lock` cùng lý do khóa và ẩn thanh hành động đáy, ẩn nút AI Tutor. | `1440px` · Employee | `PASS` | Đạt (hiện EmptyState khóa, ẩn thanh thao tác & AI Tutor) |
| [x] | `UI-R07-08` | **P1** | **AI Tutor Button & Drawer — Mở/Đóng, Kéo-thả & Tránh chồng lấn (`ai-tutor-button.tsx`, `ai-tutor-drawer.tsx`):** Cả 3 điểm mở (`Trợ lý học tập AI Tutor` ở cột trái, `Hỏi AI bài này` ở tiêu đề bài, nút tròn nổi `AiTutorButton` biểu tượng chat AI) đều mở slide-over `480px`. Kiểm tra thao tác **kéo-thả** nút tròn nổi đổi góc trái/phải (và phím `ArrowLeft`/`ArrowRight` khi focus) hoạt động mượt mà không kích hoạt nhầm mở drawer. Kiểm tra trên `375px` nút nổi (đẩy vị trí theo `--learner-nav` và `data-controls` khi có thanh điều khiển bài học) và thanh hành động đáy (`bottom-[var(--learner-nav,0px)]`) không đè Bottom Navigation Bar, không che nút `"Bài tiếp theo"` và không chồng lên Toast. Đóng được bằng nút `X`, `Esc` và click backdrop. | `1440px`, `375px` · Employee | `PASS` | Đạt 3 điểm mở, đóng `X`/`Esc`/backdrop (+ cập nhật UI drawer ở PR #84 `a51025f` & Playwright `ai-tutor.spec.ts`) |
| [x] | `UI-R07-09` | **P1** | **AI Tutor Drawer — Tương tác Chat, Scope & Trích dẫn:** Chuyển phạm vi `"Bài đang mở"` ↔ `"Toàn khóa học"`; bấm 1 gợi ý nhanh (`Quick Prompt`) hoặc gõ câu hỏi gửi đi → tự cuộn xuống cuối, render câu trả lời Markdown gọn đẹp, bấm thẻ trích dẫn (Citation) nhảy đúng sang bài học trích dẫn (trên `< 768px` tự đóng drawer); tab `"Lịch sử"` xem lại và xóa phiên chat (`Trash2`) mượt. | `1440px`, `375px` · Employee | `PASS` | Đợt 1 — Đạt (+ kiểm chứng tự động qua `ai-tutor.spec.ts`) |
| [x] | `UI-R07-10` | **P1** | **Staff Preview:** `ADMIN` hoặc `TRAINER` chủ khóa thấy badge `Đã xuất bản`/`Bản nháp` và nút `"Biên soạn khóa học"`; `HR` hoặc `TRAINER` khác không thấy nút `"Biên soạn khóa học"` và không thấy nút `"Đánh dấu hoàn thành"`. | `1440px` · Staff | `PASS` | Đợt 1 — Đạt (đồng bộ nhãn nút theo PR #106) |
| [x] | `UI-R07-11` | **P1** | **Trạng thái `"Hết giờ"` (`EXPIRED`) & Badge phiên bản đề thi (PR #101–#106):** Bảng lịch sử làm bài hiển thị nhãn `"Hết giờ"` cho lượt quá hạn thời gian và badge `"Đề xxxxxxxx"` đúng phiên bản đề học viên đã thực hiện. | `1440px`, `375px` · Employee/Staff | **PASS** | *(Bổ sung sau PR #101–#106; đã có phủ tự động nộp theo phiên bản `attemptId` tại `session.spec.ts` — Trâm (SV04) xác minh UI thủ công **PASS** ngày 01/01/2027 trên Azure Staging (`88f06f3`), khóa `JAV-L2-01` ở `1440px` và `375px`: hiển thị đúng nhãn `"Hết giờ"` và badge `"Đề 48864916" |

---

#### Route 08: `/quizzes/[id]` — Phòng thi Trắc nghiệm (`app/(portal)/quizzes/[id]/page.tsx`)
> **Role:** Tất cả (chỉ `EMPLOYEE` nộp bài tính điểm; Staff ở chế độ xem thử) · **Ưu tiên:** P0 · **Phụ trách:** Trâm · **UAT chéo:** Tân

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R08-01` | **P0** | **Bảo vệ vào phòng thi:** Truy cập trực tiếp `/quizzes/[id]` không có `?start=1` (hoặc hết lượt làm, hoặc 0 câu hỏi) → hiển thị Skeleton rồi tự chuyển về `/courses/[courseId]?quizId=...` không báo lỗi trắng trang. | `1440px` · Employee | `PASS` | Trâm — Chuyển về trang khóa học của tôi đúng |
| [x] | `UI-R08-02` | **P0** | **Thẻ câu hỏi, Chọn đáp án & Đánh dấu (`Flag`):** Danh sách câu hỏi hiển thị rõ `Câu 1.`, `A. B. C. D.`; chọn đáp án highlight viền + nền `--accent-soft`; bấm `"Đánh dấu"` đổi viền thẻ sang vàng (`border-amber-300`), tô vàng cờ và hiện chấm tròn vàng trên ô số ở bảng điều hướng bên phải. | `1440px`, `375px` · Employee | `PASS` | Trâm — Đạt đầy đủ highlight & đánh dấu cờ |
| [x] | `UI-R08-03` | **P0** | **Bảng điều hướng câu hỏi & Đồng hồ đếm ngược:** Cột phải `sticky top-24` hiển thị lưới 5 cột phân biệt 4 trạng thái (chưa làm / đã làm / đã đánh dấu / đã làm + đánh dấu); click ô số cuộn tới đúng câu hỏi (`#q-{id}`). Đồng hồ dùng `.tabular-nums`, khi còn `<= 02:00` chuyển nền đỏ cảnh báo (`bg-rose-50 text-rose-800`). | `1440px`, `1280px` · Employee | `Fixed (Chờ Verify)` | `BUG-UI-06` (Major) — Đã thêm `scroll-mt-28 lg:scroll-mt-24` tại PR #117 & #121; chờ Ngọc Trâm verify Staging |
| [x] | `UI-R08-04` | **P0** | **Khôi phục bài làm sau F5 (`MT-031`):** Chọn vài đáp án + đánh dấu 1 câu rồi nhấn F5 → toàn bộ đáp án đã chọn, trạng thái cờ đánh dấu và thời gian đếm ngược còn lại từ máy chủ được khôi phục nguyên vẹn. | `1440px` · Employee | `PASS` | Trâm — F5 giữ nguyên bài làm & đồng hồ tiếp tục đếm ngược |
| [x] | `UI-R08-05` | **P0** | **Nộp bài, Kiểm tra câu bỏ trống & Hết giờ tự nộp:** Bấm `"Nộp bài"` khi còn câu chưa chọn → hiện Toast lỗi `"Còn {n} câu hỏi chưa chọn đáp án"`; khi đã đủ câu → nút chuyển `loading`, nộp xong hiện Toast Đạt (xanh) / Chưa đạt (vàng) và quay về Classroom; khi đồng hồ về `00:00` tự nộp bài không kẹt màn hình. | `1440px` · Employee | `PASS` | Trâm — Đạt đủ 3 case (gồm hết giờ `00:00` tự nộp bài & hiện toast Đạt/Chưa đạt — xác minh xong bước chờ 1p của `MT-031`) |
| [x] | `UI-R08-06` | **P1** | **Kiểm chứng UX Mobile & Thoát phòng thi:** (1) Trên `375px`, kiểm tra vị trí cột phải (Đồng hồ + Bảng số câu + nút Nộp bài) bị đẩy xuống cuối trang khiến học viên không nhìn thấy đồng hồ khi làm bài ở trên; (2) Bấm `"Thông tin bài kiểm tra"` để thoát khi đang thi kiểm tra hộp thoại xác nhận (`window.confirm`) có rõ ràng không. | `375px`, `1440px` · Employee | `Fixed (Chờ Verify)` | `BUG-UI-07` (Major) — Đã bổ sung thanh sticky mobile `< 1024px` (timer, số câu, lưới câu, nút Nộp bài) tại PR #117 & #121; chờ Ngọc Trâm verify Staging |
| [x] | `UI-R08-07` | **P1** | **Chế độ Xem thử của Staff:** Mở `/quizzes/[id]?start=1` bằng `TRAINER`/`ADMIN` → không chạy đồng hồ, nút ghi `"Xem thử (Chỉ Học viên nộp)"`, bấm vào hiện Toast cảnh báo màu vàng và không gọi API nộp bài. | `1440px` · Trainer/Admin | `PASS` | Trâm — Đạt |

---

### Nhóm C — Tiến độ cá nhân, Thông báo & Hồ sơ (3 Routes)

#### Route 09: `/progress` — Tiến độ học tập & Biểu đồ kỹ năng (`app/(portal)/progress/page.tsx`)
> **Role:** `EMPLOYEE` only · **Ưu tiên:** P1 · **Phụ trách:** Trọng · **UAT chéo:** Trâm

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R09-01` | **P1** | **Biểu đồ Donut `"Tổng quan tiến độ"` (Cột trái 5/12):** Vòng tròn SVG `164px` hiển thị đúng `% hoàn thành` ở tâm, chú giải phân biệt màu `Đã hoàn thành`, `Quá hạn chưa xong` (đỏ, chỉ hiện khi > 0), `Còn lại trong hạn`; 3 chỉ số chân thẻ (`Bài học xong`, `Bài thi đạt`, `Điểm TB` — hiện `—` khi chưa thi) thẳng hàng. | `1440px`, `375px` · Employee | `PASS` | Đạt (lưu ý khi không có mục quá hạn nhãn phần còn lại là `"Chưa hoàn thành"`) |
| [x] | `UI-R09-02` | **P1** | **Biểu đồ cột `"Điểm kỹ năng"` (Cột phải 7/12):** Vẽ đúng trục 0–100%, đường nét đứt chuẩn đạt (`Chuẩn 70%`...), màu cột phân biệt `Đạt chuẩn` / `Cần củng cố` / `Chưa thi`; kiểm tra khi có nhiều kỹ năng (`>= 7` và `>= 10` cột) nhãn trục X 2 dòng không bị dính đè vào nhau; hover hiện tooltip điểm. Khi chưa có kỹ năng hiện trạng thái rỗng `"Chưa có dữ liệu điểm kỹ năng"`. | `1440px`, `768px`, `375px` · Employee | `PASS` | Đợt 1 — Đạt |
| [x] | `UI-R09-03` | **P1** | **Khối `"Chi tiết chương trình"`:** Liệt kê lộ trình và khóa học kèm thanh tiến độ và hạn chót; bấm từng dòng đi đúng tới `/learning-paths/[id]` hoặc `/courses/[id]`; link `"Khóa học của tôi"` đi đúng `/my-learning`. | `1440px`, `375px` · Employee | `PASS` | Đợt 1 — Đạt |
| [x] | `UI-R09-04` | **P1** | **Kiểm chứng Skeleton, Tiêu đề & Lỗi mạng (`MT-044`):** Khi tải có thanh skeleton tiêu đề trên cùng nhưng khi tải xong **không có thẻ `<h1>`** (kiểm tra sự nhất quán với `/my-learning`); mô phỏng lỗi API `500` kiểm tra có bị kẹt hoặc unhandled rejection không. | `1440px` · Employee | `PASS` | **Minh Tân verify Staging PASS (`31/12` — Đóng `FIX-08`):** Đã render tiêu đề `<h1>Tiến độ học tập</h1>` rõ ràng ở `1440px` & `375px` (`0px` tràn ngang); mô phỏng HTTP `500` trên `/api/v1/progress/my-progress` hiển thị trạng thái lỗi tiếng Việt kèm nút `"Thử lại"`, `0` `unhandledrejection` và `0` lỗi Console. |

---

#### Route 10: `/notifications` — Thông báo (`app/(portal)/notifications/page.tsx`)
> **Role:** Tất cả (`ADMIN`/`HR` có thêm nút `"Gửi nhắc hạn"`) · **Ưu tiên:** P1 · **Phụ trách:** Huy · **UAT chéo:** Trọng

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R10-01` | **P1** | Tiêu đề `"Thông báo"` kèm badge `{n} chưa đọc`; nút `"Tất cả thông báo"` / `"Chưa đọc"` chuyển bộ lọc mượt; nút `"Đánh dấu tất cả đã đọc"` ẩn khi `unreadCount = 0`. | `1440px`, `375px` · All | `PASS` | Đợt 2 — Đạt, 0px tràn ngang ở `1440px` & `375px` (đồng bộ nhãn PR #106) |
| [x] | `UI-R10-02` | **P1** | Phân biệt trực quan thông báo chưa đọc (chấm tròn màu accent + nền tint) vs đã đọc; Badge loại thông báo (`Chào mừng`, `Giao khóa học / lộ trình`, `Nhắc hạn hoàn thành`, `Cảnh báo quá hạn`, ...) hiển thị rõ ràng, thời gian chuẩn định dạng. | `1440px`, `375px` · All | `PASS` | Đợt 2 — Đạt (chấm tròn accent 5/5 chưa đọc, nhãn `NOTIFICATION_TYPE_LABELS` & datetime chuẩn) |
| [x] | `UI-R10-03` | **P1** | Bấm vào thông báo đánh dấu đã đọc và mở đúng trang đích (lưu ý `TRAINER` bấm thông báo loại `path` không bị nhảy vào trang lỗi); nút `"Gửi nhắc hạn"` chỉ hiển thị cho `ADMIN`/`HR` và có trạng thái loading khi chạy. | `1440px` · 4 roles | `PASS` | Đợt 2 — `ADMIN`/`HR` thấy nút & chạy Toast thành công; `TRAINER`/`EMPLOYEE` ẩn nút; `TRAINER` click `path` không văng 403 |
| [x] | `UI-R10-04` | **P1** | **Kiểm chứng Phân trang khi có > 15 thông báo (Gap đã phát hiện từ code):** Tạo/seed > 15 thông báo rồi kiểm tra xem có xem được thông báo thứ 16 trở đi không. | `1440px` · All | `Fixed (Chờ dữ liệu >15 TB)` | `BUG-UI-04`: Nhánh Staff (`DataTable`) đã đạt; nhánh `EMPLOYEE` đã bổ sung thanh phân trang (`Trang X / Y · Tổng Z thông báo`, `Trang trước`/`Trang sau`) tại `notifications/page.tsx:318-341`. Verify Staging (`31/12`): 0 lỗi Console ở trạng thái rỗng, nhưng cả `fresher.java@novatech.com` và `huan.nguyen@novatech.com` đang có `0` thông báo sau đợt nạp lại Content Bank nên chờ tạo >15 thông báo để verify chuyển trang thực tế. |

---

#### Route 11: `/profile` — Hồ sơ cá nhân & Bảo mật (`app/(portal)/profile/page.tsx`)
> **Role:** Tất cả · **Ưu tiên:** P1 · **Phụ trách:** Tân · **UAT chéo:** Huy

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R11-01` | **P1** | Bố cục 2 card (`7/12` Thông tin định danh + `5/12` Bảo mật) xếp dọc gọn trên `375px`/`768px`; 5 trường chỉ đọc (`Email công ty`, `Vai trò hệ thống`, `Cấp bậc vị trí`, `Phòng ban`, `Mã nhân viên (HRM)`) thể hiện rõ trạng thái `disabled` (nền xám), hiển thị `"Đăng nhập gần nhất"`. | `1440px`, `768px`, `375px` · All | `PASS` | Đợt 2 — Đạt |
| [x] | `UI-R11-02` | **P1** | Cập nhật `"Họ và tên hiển thị"` rỗng → hiện Toast lỗi `"Họ và tên không được để trống."`; cập nhật tên hợp lệ → nút `"Lưu thay đổi hồ sơ"` hiện loading và tên trên Header cập nhật đồng bộ ngay. | `1440px` · All | `PASS` | Đợt 2 — Đạt |
| [x] | `UI-R11-03` | **P1** | Form `"Bảo mật & Đổi mật khẩu"` hiển thị live 5 quy tắc mật khẩu; nhập sai mật khẩu hiện tại / không khớp xác nhận hiện Toast lỗi rõ; đổi thành công tự xóa trắng 3 ô nhập và giữ nguyên phiên làm việc. | `1440px`, `375px` · All | `PASS` | Đợt 2 — Đạt |
| [x] | `UI-R11-04` | **P2** | Kiểm chứng trải nghiệm: (1) nút `"Lưu thay đổi hồ sơ"` chưa disable khi chưa sửa tên; (2) 3 ô mật khẩu chưa có icon ẩn/hiện mật khẩu (`MT-004`). | `1440px` · All | `PASS` | Đợt 2 — Đã kiểm chứng |

---

### Nhóm D — Quản lý Nội dung & Lộ trình (3 Routes)

#### Route 12: `/courses` — Quản lý khóa học (`app/(portal)/courses/page.tsx`)
> **Role:** `ADMIN`, `TRAINER`, `HR` · **Ưu tiên:** P1 · **Phụ trách:** Trọng · **UAT chéo:** Trâm

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R12-01` | **P1** | **Phân quyền giao diện theo role:** `TRAINER` thấy danh sách khóa do mình biên soạn + nút `"Tạo khóa học"`; `HR` chỉ thấy khóa đã xuất bản (`"Xem khóa học"`), ẩn nút tạo/biên soạn/xuất bản/xóa; `ADMIN` thấy đầy đủ tab (`Tất cả`, `Đã xuất bản`, `Bản nháp`) và toàn bộ thao tác dòng (`"Xem khóa học"`, `"Biên soạn khóa học"`). | `1440px` · Admin/Trainer/HR | `PASS` | Đạt (đồng bộ tiêu đề `"Quản lý khóa học"` & nhãn nút PR #106) |
| [x] | `UI-R12-02` | **P1** | **Tìm kiếm & Bảng phân trang (12 dòng/trang):** Gõ tìm theo mã/tên khóa học cập nhật danh sách (kiểm tra gõ nhanh có bị giật do chưa debounce không); cột `Khóa học` (`min-w-[280px]`), `Quy mô`, `Trạng thái`, `Thao tác` hiển thị thẳng hàng, cuộn ngang gọn trên `375px`. | `1440px`, `375px` · Staff | `PASS` | Đợt 1 — Đạt |
| [x] | `UI-R12-03` | **P1** | **Modal `"Tạo khóa học"`:** Mã khóa học tự viết hoa (`JAVA_CORE_01`); dropdown `"Nhóm kỹ năng"` cố định đúng 4 lựa chọn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`); bỏ trống Mã hoặc Tên rồi bấm tạo hiện Toast lỗi (không im lặng); tạo thành công chuyển thẳng vào `/courses/[id]/builder`. | `1440px`, `375px` · Admin/Trainer | `PASS` | Đợt 1 — Đạt (PR #101–#106 chuyển sang dropdown 4 nhóm kỹ năng chuẩn) |
| [x] | `UI-R12-04` | **P1** | **Xuất bản / Ẩn nháp & Xóa khóa học:** Bấm `"Xuất bản"` / `"Ẩn nháp"` đổi trạng thái badge ngay (kiểm tra double-click có gọi lặp API không); bấm icon `Trash2` mở `ConfirmDialog` `"Xóa khóa học {code}?"` rõ ràng. | `1440px` · Admin/Trainer | `PASS` | **Minh Tân verify Staging PASS (`31/12` — Đóng `FIX-09` `/courses`):** Tạo khóa nháp tạm `[W10]` trên Staging, làm chậm `PATCH /publish` `700ms` và bấm nhanh 2 lần liên tiếp vào `"Xuất bản"` → chỉ gửi đúng `1` request (chống bấm lặp bằng `togglingCourseId`), badge chuyển `Đã xuất bản` kèm Toast; nút xóa mở `ConfirmDialog` `"Xóa khóa học ...?"` và đã dọn sạch dữ liệu `[W10]`, `0px` tràn ngang. |

---

#### Route 13: `/courses/[id]/builder` — Studio biên soạn Khóa học & Quiz (`app/(portal)/courses/[id]/builder/page.tsx` + `quiz-manager-panel.tsx`)
> **Role:** `TRAINER` (chủ sở hữu), `ADMIN` · **Ưu tiên:** P1 · **Phụ trách:** Trọng (Builder) & Trâm (Quiz Manager) · **UAT chéo:** Trâm / Tân

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R13-01` | **P1** | **Bố cục 2 khung Biên soạn khóa học:** Thanh tiêu đề hiển thị số học phần/bài giảng/đề thi + nút `"Xem khóa học"` + `"Xuất bản khóa học"` / `"Chuyển về Bản nháp"`. Cột trái `sticky top-20` có nút `"Thu gọn tất cả"` / `"Mở rộng tất cả"`, form tạo nhanh học phần bằng phím `Enter`, mũi tên đổi thứ tự học phần mượt mà. | `1440px`, `1280px`, `768px` · Trainer/Admin | `PASS` | Đạt (sticky `top-20`, thu/mở cây, Enter tạo học phần, disable nút đầu/cuối; đồng bộ nhãn PR #106) |
| [x] | `UI-R13-02` | **P1** | **Tab `"Thông tin chung khóa học"`:** Với `TRAINER`, ô `"Mã khóa học"` tự `disabled` khi khóa học đã có học viên ghi danh (`courseEnrollments > 0`); dropdown `"Nhóm kỹ năng"` chọn đúng 4 nhóm cố định (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`); bấm `"Lưu thay đổi"` hiện Toast thành công. | `1440px` · Trainer/Admin | `PASS` | Đạt (`builder/page.tsx`; cập nhật dropdown 4 nhóm kỹ năng & nút `"Lưu thay đổi"` ở PR #101–#106) |
| [x] | `UI-R13-03` | **P1** | **Trình soạn Bài giảng (3 loại nội dung):** Chuyển đổi giữa `Video (URL)` / `Tài liệu PDF` / `Bài đọc Markdown` mượt; loại `PDF` chặn file > 20MB và hiện badge `"Đã gắn tệp: {name} ({size})"` (kiểm tra chọn lại cùng 1 file sau khi lỗi); loại `Markdown` hiển thị 2 cột soạn thảo & `"Xem trước trực tiếp"` chuẩn GFM. | `1440px`, `768px` · Trainer/Admin | `PASS` | Đạt 3 định dạng & chặn > 20MB (ghi chú: sau lỗi upload chọn lại đúng file đó chưa reset input) |
| [x] | `UI-R13-04` | **P1** | **Nút `"Lưu & Thêm bài tiếp"` & Xóa bài giảng:** Kiểm tra validate khi bấm `"Lưu & Thêm bài tiếp"` mà để trống URL Video hoặc nội dung Markdown (hiện nút gọi `onClick` ngoài `<form>`); xóa học phần / xóa bài giảng mở `ConfirmDialog` và khóa nút tránh bấm 2 lần. | `1440px` · Trainer/Admin | `PASS` | **Minh Tân verify Staging PASS (`31/12` — Đóng `FIX-09` Builder):** Bấm `"Lưu và thêm bài tiếp"` khi để trống tiêu đề/nội dung bị chặn validate ngay (`0` request `POST /lessons` không hợp lệ); làm chậm `DELETE /lessons/*` và `DELETE /modules/*` `700ms` rồi bấm nhanh liên tiếp trên nút xác nhận của `ConfirmDialog` → cả hai đều khóa nút (`disabled`/`loading`) và gửi đúng `1` request mỗi thao tác, `0px` tràn ngang. |
| [x] | `UI-R13-05` | **P0** | **`QuizManagerPanel` — Tạo & Cấu hình đề thi:** Tạo đề mới khi học phần chưa có quiz (kiểm tra thông số thời gian mặc định `20 phút` vì form khởi tạo đang ẩn ô thời gian); sửa inline tên đề, điểm chuẩn (`70–100%`), thời gian, số lượt thi (`1–20`), công tắc `"Trộn thứ tự câu hỏi"` (`shuffleQuestions`, PR #124) rồi bấm Lưu (kiểm tra lưu từng trường + khóa lạc quan `expected` trả `409` khi chỉnh sửa đồng thời); kiểm tra nhập giá trị ngoài ngưỡng (`50%`, `0 lượt`) xem UI báo lỗi thế nào. | `1440px` · Trainer/Admin | `PASS` | Trâm — Đạt nhóm cấu hình gốc (PR #124 bổ sung công tắc `"Trộn thứ tự câu hỏi"` & khóa lạc quan `expected`, smoke-test kèm trên Staging) |
| [x] | `UI-R13-06` | **P0** | **`QuizManagerPanel` — Drawer Thêm/Sửa câu hỏi:** Thêm/xóa lựa chọn linh hoạt từ 2 đến 6 đáp án (`A–F`), tự đánh lại chữ cái khi xóa đáp án giữa; chọn radio đáp án đúng + checkbox `"Hiển thị câu hỏi này..."`; trên thẻ danh sách kiểm tra đáp án dài bị `truncate` có gây khó đối chiếu không. | `1440px`, `375px` · Trainer/Admin | `Fixed (Chờ Verify)` | `BUG-UI-10` (Minor) — Đã đổi sang `break-words` & `<textarea rows={2}>` tại PR #117 & #121; chờ Ngọc Trâm verify Staging |
| [x] | `UI-R13-07` | **P1** | **`QuizManagerPanel` — Modal Nhập Excel (`.xlsx`):** Bấm `"Tải file mẫu (.xlsx)"` tải đúng file; chọn chế độ `Cộng thêm` / `Thay thế toàn bộ`; nút `"Nhập bộ câu hỏi"` bị khóa khi chưa chọn file; nhập file có dòng lỗi hiển thị hộp lỗi đỏ cuộn được (`max-h-44`) rõ ràng. Kiểm tra tải file > 5MB (chưa có check phía client). | `1440px` · Trainer/Admin | `PASS` | Trâm — Đạt (khóa nút khi chưa chọn file, báo lỗi dòng sai & báo lỗi file > 5MB) |
| [x] | `UI-R13-08` | **P1** | **Bảo vệ quyền sở hữu:** `TRAINER` mở URL `/courses/[id-của-người-khác]/builder` → chặn truy cập và không lộ nội dung khóa học của giảng viên khác. | `1440px` · Trainer | `PASS` | **Đồng bộ từ Google Docs & đối chiếu code (`31/12`):** `builder/page.tsx:161-168` có nhánh Toast `"Không có quyền biên soạn"`, nhưng thực tế Backend `GET /api/v1/courses/:id` chặn sớm hơn và trả `404 NOT_FOUND` (bảo vệ chặt hơn, không trả dữ liệu khóa học ra FE; FE hiện Toast `"Không thể tải nội dung khóa học"` — đã kiểm chứng qua Google Docs & Jest `courses.service.spec.ts`). |
| [x] | `UI-R13-09` | **P1** | **`QuizManagerPanel` — Modal `"Phiên bản"` (`QuizHistory`) & Chặn `"Xóa đề"` khi đã có lượt thi (PR #101–#106):** Nút `"Phiên bản"` mở modal `QuizHistory` xem các phiên bản đề đã đóng băng; với đề đã có kết quả nộp bài, nút `"Xóa đề"` ở trạng thái `disabled` kèm thông báo `"Đề đã có kết quả. Hãy hủy xuất bản để giữ lịch sử."`. | `1440px`, `375px` · Trainer/Admin | **PASS** | Bổ sung sau PR #101–#106 — Trâm (SV04) xác minh UI thủ công **PASS** ngày 01/01/2027 trên Azure Staging (`https://novatech-lms.duckdns.org`, commit `88f06f3`) ở `1440px` và `375px`: nút `"Phiên bản"` mở modal `QuizHistory` hiển thị các phiên bản đề đã đóng băng; với đề đã có kết quả nộp bài, nút `"Xóa đề"` ở trạng thái `disabled` kèm thông báo `"Đề đã có kết quả. Hãy hủy xuất bản để giữ lịch sử."`. |


---

#### Route 14: `/learning-paths` — Quản lý lộ trình (`app/(portal)/learning-paths/page.tsx`)
> **Role:** `HR`, `ADMIN` (quản lý); `TRAINER` (chỉ xem) · **Ưu tiên:** P1 · **Phụ trách:** Trọng · **UAT chéo:** Trâm

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R14-01` | **P1** | 6 tab lọc cấp bậc (`Tất cả`, `Intern`, `Fresher`, `Junior`, `Senior`, `Tech Lead / Quản lý`) + ô tìm kiếm lọc danh sách đúng; mỗi dòng hiển thị rõ chỉ số `01..`, quy mô khóa/học phần/ngày và trạng thái `"Đủ điều kiện ghi danh"` (xanh) vs `"Chưa đủ điều kiện ghi danh"` (vàng). | `1440px`, `375px` · HR/Admin/Trainer | `PASS` | Đạt (đủ 6 tab lọc cấp bậc; đồng bộ nhãn PR #106) |
| [x] | `UI-R14-02` | **P1** | Phân quyền nút hành động: `HR`/`ADMIN` thấy `"Tạo lộ trình"`, sửa (`Pencil`), lưu trữ (`Archive`) và nút `"Cấu hình lộ trình"`; `TRAINER` chỉ thấy nút `"Xem chi tiết"`. | `1440px` · HR vs Trainer | `PASS` | Đạt (`learning-paths/page.tsx`; đồng bộ nhãn PR #106) |
| [x] | `UI-R14-03` | **P1** | **Modal Tạo/Sửa Lộ trình & Validation (Điểm rủi ro đã phát hiện):** Bỏ trống `"Tên lộ trình *"` rồi bấm `"Tạo & Cấu hình"` hoặc `"Lưu cập nhật"` → kiểm tra xem UI có báo lỗi không. Tạo mới hợp lệ tự chuyển tới `/learning-paths/[id]`. | `1440px` · HR/Admin | `PASS` | Đã đóng `UI-RISK-03` tại PR #94 (`1261fe3`): hiển thị lỗi inline `titleError`, Toast lỗi và focus lại ô tên |
| [x] | `UI-R14-04` | **P1** | Bấm `Archive` mở `ConfirmDialog` `"Lưu trữ lộ trình này?"`; trạng thái rỗng hiện `EmptyState` `"Chưa có lộ trình nào phù hợp"`. | `1440px` · HR/Admin | `PASS` | Đạt |

---

### Nhóm E — Vận hành Đào tạo, Báo cáo & Quản trị (6 Routes)

#### Route 15: `/enrollments` — Quản lý ghi danh (`app/(portal)/enrollments/page.tsx`)
> **Role:** `HR`, `ADMIN`, `TRAINER` · **Ưu tiên:** P1 · **Phụ trách:** Trọng · **UAT chéo:** Trâm

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R15-01` | **P1** | 4 tab trạng thái (`Tất cả`, `Đang theo học`, `Quá hạn`, `Đã hoàn thành`) + dropdown Loại hình (ẩn với `TRAINER`) + Phòng ban hoạt động chính xác; bảng `DataTable` (`15 dòng/trang`, `md:table-fixed`) hiển thị đủ 6 cột không vỡ layout ở `1280px` và cuộn ngang gọn ở `375px`. | `1280px`, `375px` · HR/Admin/Trainer | `PASS` | Đạt (PR #88 nâng cấp thêm tab giao theo chương trình & `DataTable`) |
| [x] | `UI-R15-02` | **P1** | **Kiểm chứng ô Tìm kiếm cục bộ (Gap đã phát hiện):** Khi có > 15 bản ghi (nhiều hơn 1 trang), nhập từ khóa tìm tên/email ở trang 1 → kiểm tra người dùng có bị nhầm lẫn do chỉ lọc 15 dòng trang hiện tại trong khi phân trang vẫn báo tổng số của server không. | `1440px` · HR/Admin | `PASS` | **Minh Tân verify Staging PASS (`31/12` — Đóng `UI-RISK-07`):** Placeholder đổi sang `"Tìm tên, email, chương trình..."` (bỏ `"trong trang"`); đứng ở Trang 1 gõ email học viên ở Trang 2 (`demo.nv121@example.invalid`) kích hoạt tìm kiếm server-side có debounce `250ms` và trả đúng `1–3 / 3` (`1 / 1` trang) đồng bộ tổng phân trang server; escape ký tự đặc biệt `%_W10_NONEXISTENT` trả HTTP `200` (`0` bản ghi), `0px` tràn ngang. |
| [x] | `UI-R15-03` | **P0** | **Wizard `"Phân công chương trình đào tạo"` — 3 chế độ chọn người nhận:** (1) `Chọn nhân viên`: tìm kiếm có debounce 220ms, lọc phòng ban/cấp bậc, dán nhiều email/mã NV cách nhau bởi dấu phẩy/xuống dòng → hiện banner `"Phát hiện {n} mã/email vừa dán · Khớp {m} nhân viên."` + nút `"Chọn cả {m} người"`, khay chip đã chọn + `"Bỏ chọn tất cả"`; (2) `Cả Phòng ban`; (3) `Theo Cấp bậc`. Nút `"Xác nhận giao bài (N học viên)"` hiện đúng số lượng và loading khi gửi. | `1440px`, `768px` · HR/Admin | `PASS` | Đạt 3 chế độ, debounce 220ms, parse email/mã NV & loading (+ test tự động ghi danh theo chương trình ở `ui-ux-smoke.spec.ts`) |
| [x] | `UI-R15-04` | **P1** | **Phân quyền Wizard & Thao tác dòng của `TRAINER`:** `TRAINER` chỉ thấy chế độ giao Khóa học đơn lẻ (mọi khóa do mình biên soạn và đã xuất bản, kể cả khóa được tái sử dụng trong lộ trình), không thấy tab `"Giao Lộ trình"` và không thấy nút `Trash2` (`"Hủy ghi danh"`). | `1440px` · Trainer | `PASS` | **Chốt `TBC-02` (29/12):** Giữ đúng nghiệp vụ `UC-07` — khóa học được tái sử dụng giữa Lộ trình và Giao đơn lẻ (`enrollments.service.ts` chỉ ràng buộc `createdById === actor.id` & `isPublished === true`; FE đã ẩn tab giao lộ trình và nút hủy ghi danh). |
| [x] | `UI-R15-05` | **P1** | **Modal `"Gia hạn"` (`ExtensionDialog`) & Hủy ghi danh:** 4 nút preset `+7 ngày`, `+14 ngày`, `+30 ngày`, `+60 ngày` cập nhật ô ngày đúng; kiểm tra việc chọn ngày quá khứ, xóa trống ô ngày rồi bấm lưu hạn mới, và kiểm tra nút `"Gia hạn"` trên bản ghi `Đã hoàn thành`. Bấm `Trash2` mở `ConfirmDialog` `"Hủy ghi danh chương trình này?"`. | `1440px`, `375px` · HR/Admin | `PASS` | Đạt đủ 4 preset & `ConfirmDialog` |
| [x] | `UI-R15-06` | **P1** | **`ExtensionDialog` — `"Gia hạn hàng loạt"` theo chương trình & đa khóa học (PR #101–#106):** Nút `"Gia hạn"` / `"Gia hạn hàng loạt"` hỗ trợ gia hạn đơn lẻ, theo một chương trình, hoặc chọn đa trang nhiều học viên/nhiều khóa học; bộ lọc trạng thái/phòng ban, tóm tắt tác động trực tiếp (live impact summary), xác nhận 2 bước `ConfirmDialog` và hiển thị chip ngày deep-link từ `/dashboard`. | `1440px`, `768px`, `375px` · HR/Admin/Trainer | `PASS` | **Tân verify Staging (29/12):** Deep-link giữ chip ngày `01/01/2026–31/12/2026`; modal `Gia hạn hàng loạt` đủ lọc Trạng thái/Phòng ban, đếm trực tiếp (`Đang theo học 66 · Quá hạn 0 · Đã hoàn thành 87`), bật `Chọn từng lượt ghi danh (66)` cập nhật live impact summary & mở `ConfirmDialog` 2 bước (`Xác nhận gia hạn`), 0px tràn ngang ở `1440px`, `768px` & `375px`. |

---

#### Route 16: `/competency` — Ma trận Năng lực (`app/(portal)/competency/page.tsx`)
> **Role:** `HR`, `ADMIN`, `TRAINER` · **Ưu tiên:** P1 · **Phụ trách:** Trâm · **UAT chéo:** Tân

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R16-01` | **P1** | **Dải 5 thẻ Chuẩn cấp bậc (`lg:grid-cols-5`):** Hiển thị đúng điểm chuẩn (`Chuẩn >=...`), điểm TB, tỷ lệ đạt & số thiếu hụt; click 1 thẻ bật/tắt lọc theo cấp bậc đó (highlight viền active) đồng bộ với dropdown `"Tất cả cấp bậc"`. | `1440px`, `768px`, `375px` · Staff | `Fixed (Chờ Verify)` | `BUG-UI-08` (Major) — Đã sửa gốc `positionSummary` ở BE + gỡ workaround FE tại PR #121; chờ Ngọc Trâm verify Staging |
| [x] | `UI-R16-02` | **P1** | **Bảng Heatmap & Cột cố định (`sticky left-0`):** Hiển thị cố định 4 cột kỹ năng chuẩn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`); cuộn ngang giữ cột `"Nhân sự"` cố định không bị trong suốt/đè chữ; màu ô phân biệt rõ `—` (nhân sự chưa có điểm), xanh (Đạt chuẩn), đỏ `{điểm} ({chênh lệch})` (Thiếu hụt); hover hiện tooltip `"Chuẩn yêu cầu: ..."`. | `1440px`, `1280px`, `375px` · Staff | `PASS` | Trâm — Đạt đầy đủ sticky, màu ô & tooltip (cập nhật 4 cột kỹ năng cố định PR #101–#106) |
| [x] | `UI-R16-03` | **P1** | **Bộ lọc, `"Tính lại điểm"` & `"Xuất Excel"`:** Lọc trạng thái (`Đạt chuẩn / Thiếu hụt / Chưa đánh giá`, PR #91) và tìm tên hoạt động đúng kèm bộ đếm `"{n} nhân sự"`; nút `"Tính lại điểm"` chỉ hiện với `ADMIN`/`HR` (ẩn với `TRAINER`); nút `"Xuất Excel"` hiện loading và tải đúng file khớp đủ 5 bộ lọc đang bật. | `1440px` · HR/Admin/Trainer | `PASS` | Đã sửa `BUG-UI-09` theo Phương án A tại PR #91 (`b40870e`, `6835f87`); Tân xác minh PASS trên Azure Staging (`24/12`, `MT-037`, khớp 5 bộ lọc + sheet `Position Summary`) — đồng bộ nhãn nút PR #106, chờ Trâm UAT đóng |
| [x] | `UI-R16-04` | **P1** | Khi lọc ra 0 kết quả hiển thị `EmptyState` `"Không có nhân sự phù hợp bộ lọc"`; khi đang tải hiển thị 3 dòng Skeleton. | `1440px` · Staff | `PASS` | Trâm — Đạt |

---

#### Route 17: `/reports` — Báo cáo Đào tạo (`app/(portal)/reports/page.tsx`)
> **Role:** `HR`, `ADMIN`, `TRAINER` · **Ưu tiên:** P1 · **Phụ trách:** Huy · **UAT chéo:** Trọng

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R17-01` | **P1** | **Tab `"Tiến độ hoàn thành"`:** 4 thẻ KPI (chuẩn hóa thuật ngữ `"ghi danh / hoàn thành"`) thẳng hàng, dùng `.tabular-nums`; biểu đồ thanh `"Tỷ lệ hoàn thành theo Phòng ban"` bấm vào 1 phòng ban để lọc và hiện chip `"Đang lọc: {Phòng ban}"` kèm nút `X` bỏ lọc. | `1440px`, `768px`, `375px` · Staff | `PASS` | Đợt 2 — Đạt đủ 4 KPI, lọc phòng ban + chip `X` hoạt động đúng, 0px tràn ngang |
| [x] | `UI-R17-02` | **P1** | **Tab `"Kết quả kiểm tra"`:** Chuyển tab tự xóa từ khóa tìm kiếm cũ; hiển thị 3 thẻ KPI (`Số đề kiểm tra`, `Tổng lượt nộp bài`, `Điểm trung bình toàn hệ thống`) + bảng 5 cột có thanh mini tỷ lệ đạt (`>= 70%` xanh, `< 70%` vàng). | `1440px`, `375px` · Staff | `PASS` | Đợt 2 — Đạt (tự xóa keyword khi đổi tab, 3 KPI + 5 cột, 0px tràn ngang; đồng bộ nhãn tab PR #106) |
| [x] | `UI-R17-03` | **P1** | **Bộ lọc phạm vi theo role & Trạng thái tải:** Với `TRAINER`, dropdown khóa học chỉ liệt kê khóa thuộc phạm vi; khi thay đổi bộ lọc phòng ban/khóa học/năm/quý kiểm tra dải KPI hiển thị Skeleton đồng bộ với bảng. | `1440px` · Trainer/HR | `PASS` | Đã đóng `BUG-UI-05` tại PR #94 (`1261fe3`): bọc `Skeleton` cho 4 thẻ KPI khi đang tải |

---

#### Route 18: `/users` — Quản lý người dùng (`app/(portal)/users/page.tsx`)
> **Role:** `ADMIN` only · **Ưu tiên:** P1 · **Phụ trách:** Tân · **UAT chéo:** Huy

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R18-01` | **P1** | Thanh lọc (Tìm kiếm, Vai trò, Cấp bậc, Trạng thái, Số dòng/trang `10/15/25/50`) hiển thị gọn trên desktop và tự xuống dòng đẹp trên `768px`/`375px`; phân trang `DataTable` cập nhật đúng khi đổi kích thước trang. | `1440px`, `768px`, `375px` · Admin | `PASS` | Đợt 2 — Đạt |
| [x] | `UI-R18-02` | **P0** | **Bảo vệ dòng tài khoản chính mình:** Dòng của Admin đang đăng nhập có dropdown `"Phân quyền (Role)"` ở trạng thái `disabled` và ẩn hoàn toàn nút Khóa/Mở khóa + Xóa tài khoản. | `1440px` · Admin | `PASS` | Đợt 1 (P0) — Đạt |
| [x] | `UI-R18-03` | **P1** | **Modal Tạo / Sửa người dùng & Validation:** Bấm `"Tạo người dùng mới"` mở modal đủ trường (lưu ý validate khi bỏ trống tên hoặc nhập sai định dạng email vì nút submit đặt ngoài `<form>`); tạo xong mở Modal `"Mật khẩu tạm thời đã được khởi tạo"`. | `1440px`, `375px` · Admin | `PASS` | Đợt 2 — Đạt |
| [x] | `UI-R18-04` | **P1** | **Kiểm chứng nút sao chép trên Modal mật khẩu tạm:** Bấm nút sao chép rồi dán (Ctrl+V / Cmd+V) ra ngoài để kiểm tra ghi đúng mật khẩu tạm vào clipboard và có phản hồi xác nhận. | `1440px` · Admin | `PASS` | Đã đóng `BUG-UI-01` tại PR #94 (`1261fe3`): bổ sung `handleCopyTemporaryPassword` (`navigator.clipboard.writeText` + fallback) kèm Toast `"Đã sao chép"` |
| [x] | `UI-R18-05` | **P1** | **Đổi Role inline, Khóa/Mở khóa & Xóa mềm:** Đổi role ở dropdown trên bảng hoặc bấm icon `Lock`/`Unlock` phản hồi Toast ngay (đánh giá UX khi không có bước xác nhận tránh bấm nhầm); bấm `Trash2` mở `ConfirmDialog` `"Xóa mềm tài khoản {fullName}?"`. | `1440px` · Admin | `PASS` | Đợt 2 — Đạt |
| [x] | `UI-R18-06` | **P1** | **`DepartmentManager` modal (`"Quản lý phòng ban"`, PR #101–#106):** Nút phụ `"Quản lý phòng ban"` mở modal cho phép tạo mới, đổi tên và xóa phòng ban; nút xóa tự `disabled` khi `userCount > 0`; form tạo/sửa người dùng hiển thị `<Select>` danh mục phòng ban đồng bộ. | `1440px`, `375px` · Admin | `PASS` | **Tân verify Staging (29/12):** Tạo `[W10]` phòng ban tạm → đổi tên → xác minh hiển thị đồng bộ trong `<Select>` modal tạo tài khoản; nút xóa tự `disabled` với mọi phòng ban có `userCount > 0`, bật đỏ khi `0 người` và xóa sạch gọn; 0px tràn ngang ở `1440px` & `375px`. |
| [x] | `UI-R18-07` | **P1** | **`DepartmentTransfer` modal (`"Chuyển"`, PR #101–#106):** Mở từ nút `"Chuyển"` trên dòng phòng ban, hỗ trợ chế độ `"Tất cả"` hoặc `"Chọn nhân viên"` đa trang, xác nhận qua `ConfirmDialog`, kiểm soát `expectedCount` khi chuyển nhân sự trước khi xóa phòng ban. | `1440px`, `375px` · Admin | `PASS` | **Tân verify Staging (29/12):** Thử chuyển 1 nhân sự (`NV001`) bằng chế độ `Chọn nhân viên` qua `ConfirmDialog` (`Xác nhận chuyển phòng ban`), xác minh phòng đích tự khóa nút xóa khi có người (`1 người`), chuyển ngược lại bằng chế độ `Tất cả (1)` và xóa sạch phòng tạm `[W10]`; 0px tràn ngang ở `1440px` & `375px`. |

---

#### Route 19: `/hrm` — Đồng bộ nhân sự (`app/(portal)/hrm/page.tsx`)
> **Role:** `HR`, `ADMIN` · **Ưu tiên:** P1 · **Phụ trách:** Tân · **UAT chéo:** Huy

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R19-01` | **P1** | **Tab 1 — `"Nhân sự từ HRM"`:** Nút CTA trên header đổi nhãn linh hoạt (`"Đồng bộ {n} người đã chọn"` vs `"Đồng bộ danh sách ({m})"`), tự disable khi 0 dòng; click dòng bật/tắt checkbox mượt; nút chân bảng `"Chọn tất cả..."` / `"Bỏ chọn toàn bộ..."` hoạt động chính xác. | `1440px`, `375px` · HR/Admin | `PASS` | Đợt 2 — Đạt (đồng bộ nhãn tab PR #106) |
| [x] | `UI-R19-02` | **P1** | **Dải kết quả đồng bộ & Edge case chọn ẩn:** Sau khi đồng bộ, dải xanh `"Kết quả đồng bộ gần nhất"` hiện đủ 5 chỉ số và đóng được bằng `X`; bấm đồng bộ mở `ConfirmDialog` hiển thị đúng số lượng thực tế sẽ đồng bộ (lọc lại theo danh sách mới khi đổi bộ lọc Phòng ban/Trạng thái). | `1440px` · HR/Admin | `PASS` | **Đức Huy verify Staging PASS (`31/12` — Đóng `BUG-UI-02`):** Chọn `Lê Minh Trí` (`NV-2026-089`) → header `"Đồng bộ 1 người đã chọn"` & dòng phụ `"Đã chọn 1 nhân sự"`; đổi bộ lọc sang `"Đã nghỉ việc"` → header đổi `"Đồng bộ danh sách (1)"`, dòng phụ `"Đã chọn 1 nhân sự"` biến mất hoàn toàn, `0` lỗi Console. |
| [x] | `UI-R19-03` | **P1** | **Tab 2 — `"Nhật ký đồng bộ"` & Drawer JSON:** 4 pill trạng thái (`Tất cả`, `Đã đồng bộ`, `Bỏ qua`, `Lỗi`) + tìm mã NV/email + phân trang `15 dòng/trang`; click dòng hoặc `"Xem"` mở `Drawer` hiển thị metadata và khối `<pre>` JSON Payload gọn gàng (JSON dài có cuộn ngang, không vỡ Drawer trên `375px`). | `1440px`, `375px` · HR/Admin | `PASS` | Đợt 2 — Đạt |
| [x] | `UI-R19-04` | **P1** | **Tab 3 — `"Đối soát kết quả đào tạo"`:** Thanh tiến độ tổng hợp (`ProgressBar`), điểm năng lực TB và badge trạng thái đào tạo hiển thị rõ; kiểm tra ô tìm kiếm từ khóa cục bộ khi bảng có nhiều hơn 1 trang (`15 dòng/trang`). | `1440px`, `375px` · HR/Admin | `PASS` | **Đức Huy verify Staging PASS (`31/12` — Đóng `BUG-UI-03`):** Placeholder đổi sang `"Tìm tên, mã NV, email..."` (bỏ `"trong trang"`); đứng ở Trang 1 (`1–15 / 150`) tìm `NV016` (`Trần Thị Nhung`, nằm ở Trang 2) trả đúng `1–1 / 1`, `0` lỗi Console. |
| [x] | `UI-R19-05` | **P1** | **Cảnh báo lỗi đồng bộ & Bảo vệ tài khoản đã khóa (PR #101–#106):** Khi đợt đồng bộ có `failedCount > 0`, hiển thị badge/toast lỗi rõ ràng; quá trình đồng bộ HRM giữ nguyên trạng thái khóa đối với tài khoản đã bị Admin khóa trước đó. | `1440px` · HR/Admin | `PASS` | **Tân verify Staging (29/12):** (1) Khóa tạm `NV-2026-089` (`tri.le@novatech.com`) → đồng bộ từ `/hrm` → tài khoản giữ nguyên `isActive = false` & Tab 2 ghi log `"Đã cập nhật hồ sơ, giữ nguyên trạng thái khóa và không giao lộ trình."` (đã mở khóa hoàn nguyên ngay sau test); (2) Mô phỏng phản hồi `failedCount = 1` hiển thị Toast đỏ `"Không đồng bộ được 1/1 nhân sự"` và nhãn đỏ `"Lỗi 1"` trên dải kết quả (0px tràn ngang). |

---

#### Route 20: `/audit-logs` — Nhật ký quản trị (`app/(portal)/audit-logs/page.tsx`, mở rộng 35 hành động ở PR #101–#106)
> **Role:** `ADMIN` only · **Ưu tiên:** P1 · **Phụ trách:** Tân · **UAT chéo:** Huy

| Tick | Mã | Ưu tiên | Hạng mục kiểm tra UI/UX | Viewport / Role | Kết quả | Bug ID / Ghi chú |
| :---: | :--- | :---: | :--- | :--- | :---: | :--- |
| [x] | `UI-R20-01` | **P1** | **Danh sách, Bộ lọc & Phân trang (`25 dòng/trang`):** Mở từ Sidebar nhóm `Quản trị hệ thống` → `"Nhật ký quản trị"`; hiển thị thời gian giờ Việt Nam, người thực hiện, cột `"Đối tượng liên quan"` và badge hành động; lọc từ khóa, loại hành động và khoảng ngày `from`–`to` hoạt động chuẩn ở `1440px` & `375px`. | `1440px`, `375px` · Admin | `PASS` | Tân verify PASS (`24/12`); Huy UAT chéo PASS trên Azure Staging (`29/12`: `45 bản ghi`, đổi cỡ trang `10`, lọc từ khóa/ngày/ngày ngược, `0` lỗi Console, `0px` tràn ngang `1440px` & `375px`) |
| [x] | `UI-R20-02` | **P1** | **Xử lý lỗi tải & Nút Thử lại:** Khi API `/users/audit-logs` lỗi mạng/500 hiển thị trạng thái lỗi rõ ràng kèm nút `"Thử lại"` tải lại dữ liệu thành công. | `1440px` · Admin | `PASS` | Tân verify PASS (`24/12`); Huy UAT chéo PASS trên Staging qua Playwright `audit-logs.spec.ts` (`29/12`, 5/5 PASS) |
| [x] | `UI-R20-03` | **P0** | **Bảo vệ RBAC (`403` UI):** `HR`, `TRAINER`, `EMPLOYEE` truy cập trực tiếp `/audit-logs` bị chặn bằng màn hình từ chối quyền và không gọi lộ dữ liệu nhật ký. | `1440px` · Non-Admin | `PASS` | Tân verify PASS (`24/12`); Huy UAT chéo PASS trên Azure Staging (`29/12`: cả 3 role HR/Trainer/Employee ẩn link sidebar, hiện màn `403` UI, `0` request API) |
| [x] | `UI-R20-04` | **P1** | **Bộ lọc 6 nhóm (`<optgroup>`) / 35 hành động & Đối tượng phi người dùng (PR #101–#106, #124):** Dropdown hành động phân nhóm 6 `<optgroup>` (35 hành động); cột `"Đối tượng liên quan"` hiển thị đúng cả người dùng và đối tượng khóa học, đề thi, phòng ban, lộ trình, ghi danh; chi tiết hiển thị rõ giá trị trước/sau (`before/after`, bổ sung nhãn `"Trộn thứ tự câu hỏi"` cho `QUIZ_SETTINGS_CHANGE` ở PR #124). | `1440px`, `375px` · Admin | `PASS` | Huy UAT chéo PASS trên Azure Staging (`29/12`: đủ 6 `<optgroup>` / 35 hành động, hiển thị phòng ban/khóa/lộ trình/nhân sự & chi tiết trước→sau ở `1440px` & `375px`, khớp `audit-logs.spec.ts` 5/5 PASS) |

---

## 5. Danh sách Điểm rủi ro UI/UX cần đặc biệt kiểm chứng (Đối chiếu từ source code `3e91516`)

Bảng dưới đây tổng hợp các điểm nhạy cảm phát hiện trực tiếp khi rà soát mã nguồn frontend để nhóm test ưu tiên kiểm tra và phân loại (`Bug UI/UX` vs `Đề xuất cải tiến / Cần PO-BA chốt`):

| Mã rủi ro | Route / Component | Hiện trạng xác minh trong code | Tác động UX & Gợi ý xử lý | Phân loại đề xuất |
| :--- | :--- | :--- | :--- | :--- |
| `UI-RISK-01` | `/notifications` | **Đã hoàn thiện cả Staff lẫn nhánh Employee (PR #88, #94, #117):** bổ sung thanh phân trang `Trang X / Y`, `Trang trước` / `Trang sau` cho nhánh `EMPLOYEE` (`BUG-UI-04`). | Người dùng có > 15 thông báo có thể chuyển trang xem đủ lịch sử trên mọi vai trò. | **Fixed in Code & Deployed Staging (Chờ Verify)** |
| `UI-RISK-02` | `/users` | **Đã sửa tại PR #94 (`1261fe3`):** `handleCopyTemporaryPassword` sao chép mật khẩu tạm vào clipboard (`navigator.clipboard.writeText` + fallback) và hiện Toast `"Đã sao chép"`. | Đã khắc phục rủi ro Admin tưởng đã copy nhưng clipboard rỗng. | **Closed (PR #94)** |
| `UI-RISK-03` | `/learning-paths` | **Đã sửa tại PR #94 (`1261fe3`):** Modal tạo/sửa lộ trình hiển thị lỗi inline `titleError`, Toast lỗi và tự focus vào ô nhập khi để trống tên. | Đã khắc phục phản hồi im lặng khi thiếu tên lộ trình. | **Closed (PR #94)** |
| `UI-RISK-04` | `/quizzes/[id]` | **Đã sửa tại PR #117 & #121 (`BUG-UI-06`, `BUG-UI-07`):** bổ sung thanh sticky mobile `< 1024px` hiển thị đồng hồ, số câu đã làm, lưới câu hỏi thu gọn và nút `Nộp bài`; cập nhật `scroll-mt-28 lg:scroll-mt-24`. | Học viên làm bài trên mobile/tablet luôn thấy đồng hồ, tiến độ và nút nộp bài. | **Fixed in Code & Deployed Staging (Chờ Verify)** |
| `UI-RISK-05` | `/courses/[id]` | **Đã sửa tại PR #121:** bọc `<div className="overflow-x-auto">` quanh bảng `"Lịch sử làm bài"`; nút tròn kéo-thả `AiTutorButton` kết hợp `--learner-nav` và `data-controls` tránh đè thanh đáy. | Tránh ép/cắt cột bảng lịch sử thi trên màn hẹp `375px` & `768px`. | **Closed (31/12 — Tân verify PASS trên Azure Staging)** |
| `UI-RISK-06` | `/learning-paths/[id]`, `/hrm`, `/users` | **Đã bổ sung `ConfirmDialog` đầy đủ 3/3 màn hình:** `/users` (PR #88, `admin-users.spec.ts`), `/learning-paths/[id]` gỡ khóa & `/hrm` đồng bộ hàng loạt (PR #90 & #94, kiểm chứng trong `ui-ux-smoke.spec.ts`). | Đã xử lý triệt để nguy cơ thao tác nhầm ở cả 3 màn quản trị. | **Closed (3/3 màn hình — PR #88, #90, #94)** |
| `UI-RISK-07` | `/enrollments`, `/hrm` (Tab 3) | **Đã sửa cả BE + FE tại PR #117, #118, #121 (`BUG-UI-03` & `UI-RISK-07`):** bổ sung `search` server-side (escape wildcard `%`/`_`/`\`), debounce `250ms`, gỡ lọc client thừa và cập nhật placeholder. | Tìm kiếm xuyên suốt toàn bộ các trang, đồng bộ tổng số phân trang server. | **Closed (31/12 — Huy verify PASS `/hrm` & Tân verify PASS `/enrollments` trên Staging)** |
| `UI-RISK-08` | `/competency` | **Đã triển khai Phương án A tại PR #91 (`b40870e`, `6835f87`) & bảo toàn ở PR #121:** `ExportCompetencyMatrixDto` & `competency/page.tsx` truyền đủ 5 bộ lọc (`department`, `position`, `learningPathId`, `status`, `search`) và tính lại sheet `Position Summary` khớp danh sách sau lọc (`BUG-UI-09`). | Đã xác minh PASS trên Azure Staging (`24/12`, `MT-037`: `36/36` NV thiếu hụt, `1/1` lọc gộp tên). | **Fixed & Verified Staging (PR #91, #121)** |
| `UI-RISK-09` | `/courses/[id]/builder` & `QuizManagerPanel` | Form tạo Quiz ẩn ô `"Thời gian (phút)"` nhưng gửi ngầm `20`; import Excel chưa check > 5MB phía client (Backend đã chặn 5MB); nút xóa học phần/bài giảng đã khóa `loading` chống bấm lặp ở PR #121. | Giảng viên dễ nhận biết cấu hình mặc định (hạng mục P2 nếu dư thời gian). | **P2 Polish** |
| `UI-RISK-10` | `primitives.tsx`, `overlays.tsx`, `/change-password`, `/profile` | `Input`/`Select`/`Button` dùng `focus:outline-none`; click backdrop không đóng `Modal`/`Drawer`; `/change-password` và `/profile` thiếu nút ẩn/hiện mật khẩu như `/login`. | Cải thiện a11y bàn phím và tính nhất quán form mật khẩu (hạng mục P2 nếu dư thời gian). | **UX Polish (P2)** |

> **Ghi chú kỹ thuật:** Tệp dư `frontend/src/components/charts/simple-charts.tsx` **đã được xóa sạch** khỏi mã nguồn.

---

## 6. Lộ trình thực thi cuốn chiếu & Phân công 4 thành viên

Áp dụng nguyên tắc chạy cuốn chiếu **P0 → P1 → P2** và quy tắc **UAT chéo** từ [TestCase_plan.md](./TestCase_plan.md):

| Đợt | Trọng tâm kiểm tra | Huy (BA / Test Lead) | Trâm (Assessment) | Trọng (Frontend / UI-UX Lead) | Tân (QA / DevOps) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Đợt 1 — P0 (Trước demo)** | Các màn hình cốt lõi ở `1440px` & `375px`, kiểm tra console sạch và không chặn thao tác. | `/`, `/login`, `/change-password`, `/dashboard` (Staff); duyệt mức độ lỗi & tổng hợp bảng tiến độ. | `/quizzes/[id]` (timer, flag, F5, nộp bài, mobile timer). | `UI-SYS-01..03, 07..09, 15`, `/dashboard` (Employee), `/my-learning`, `/learning-paths/[id]` (Employee), `/courses/[id]` (học liệu + quiz overview). | Kiểm tra Offline/mạng chậm (`MT-044`), `/users` (self-protection), bổ sung smoke check console error & horizontal overflow vào `e2e/`. |
| **Đợt 2 — P1 (Mở rộng & Quản trị)** | Toàn bộ màn Staff/Admin, responsive `375px`/`768px` (`MT-043`), `Skeleton`/`EmptyState` (`MT-044`), AI Tutor & 10 rủi ro mục 5. | `/notifications`, `/reports`; UAT chéo `/profile`, `/users`, `/hrm` của Tân. | `/competency`, `QuizManagerPanel` trong Builder; UAT chéo `/courses`, `/learning-paths`, `/enrollments`, `/progress` của Trọng. | `UI-SYS-04..06, 10..12`, `/courses`, `/courses/[id]/builder`, `/learning-paths`, `/enrollments`, `/progress`, `AiTutorDrawer`; UAT chéo `/login`, `/notifications`, `/reports` của Huy. | `/profile`, `/users`, `/hrm`; UAT chéo `/quizzes/[id]` & `/competency` của Trâm. |
| **Đợt 3 — P2 (Hoàn thiện)** | Keyboard `Tab`/`Esc`, contrast, `MT-004` ẩn/hiện mật khẩu, Safari/Edge smoke, rà soát câu chữ tiếng Việt. | Rà soát micro-copy tiếng Việt & xác nhận các mục `TBC` với PO/Dev. | Smoke Safari/Edge cho `/quizzes/[id]` & `/competency`. | `UI-SYS-13..14`, a11y bàn phím toàn bộ Modal/Drawer/Form, Safari PDF viewer check. | Chạy lại regression Playwright sau khi fix các bug UI/UX P0/P1. |

---

## 7. Tiêu chí Nghiệm thu & Bảng Tổng hợp Tiến độ

### 7.1 Tiêu chí đạt (Exit Criteria)
- **100% hạng mục P0** đạt `PASS` trên Chrome Desktop (`1440×900`) và Mobile (`375×812`); **0 lỗi Critical/Blocker** (trắng trang, mất nút CTA, không nộp được bài, khóa/mở sai trạng thái, vỡ khung PDF/Video).
- **Không tràn cuộn ngang toàn trang** (`scrollWidth <= innerWidth`) trên tất cả 20 routes ở `1280px` và `375px` (chỉ cho phép cuộn ngang cục bộ bên trong `DataTable`, Heatmap `/competency`, bảng Markdown, JSON `<pre>`).
- **0 lỗi `Uncaught Error` / `Hydration mismatch`** trên DevTools Console xuyên suốt các luồng chính.
- Mọi hạng mục `FAIL` đều có `BUG-UI-##`, ảnh chụp/video minh chứng, bước tái hiện, viewport và người phụ trách sửa.

### 7.2 Bảng Tổng hợp Tiến độ thực thi (Execution Sheet)
| # | Nhóm / Route | Phụ trách | UAT chéo | Tổng mục | PASS | FAIL / Chờ Verify | N/A | Trạng thái |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :--- |
| 0 | Global Shell & Components (`UI-SYS`) | Trọng | Huy / Tân | 15 | 15 | 0 | 0 | `Done (15/15 PASS)` |
| 1 | `/` (`UI-R01`) | Huy | Trọng | 3 | 3 | 0 | 0 | `Done (3/3 PASS)` |
| 2 | `/login` (`UI-R02`) | Huy | Trọng | 5 | 5 | 0 | 0 | `Done (5/5 PASS)` |
| 3 | `/change-password` (`UI-R03`) | Huy | Trọng | 5 | 5 | 0 | 0 | `Done (5/5 PASS)` |
| 4 | `/dashboard` (`UI-R04`) | Huy / Trọng | Trọng / Huy / Tân | 8 | 8 | 0 | 0 | `Done (8/8 PASS — đã verify TBC-01 & UI-R04-07/08)` |
| 5 | `/my-learning` (`UI-R05`) | Trọng | Trâm | 4 | 4 | 0 | 0 | `Done (4/4 PASS)` |
| 6 | `/learning-paths/[id]` (`UI-R06`) | Trọng | Trâm | 6 | 6 | 0 | 0 | `Done (6/6 PASS — đã đóng UI-RISK-06 tại PR #90/#94)` |
| 7 | `/courses/[id]` + AI Tutor (`UI-R07`) | Trọng | Trâm / Tân | 11 | 10 | 0 | 0 | `In Progress (10/11 — 10 PASS · 0 FAIL · Tân đóng UI-RISK-05 31/12 · còn UI-R07-11)` |
| 8 | `/quizzes/[id]` (`UI-R08`) | Trâm | Tân | 7 | 5 | 2 | 0 | `In Progress (5 PASS · 2 Fixed chờ verify Staging)` |
| 9 | `/progress` (`UI-R09`) | Trọng | Trâm / Tân | 4 | 4 | 0 | 0 | `Done (4/4 PASS — Tân đóng UI-R09-04 ngày 31/12)` |
| 10 | `/notifications` (`UI-R10`) | Huy | Trọng | 4 | 3 | 1 | 0 | `In Progress (3 PASS · 1 Fixed chờ dữ liệu >15 TB)` |
| 11 | `/profile` (`UI-R11`) | Tân | Huy (22/12 — Xong) | 4 | 4 | 0 | 0 | `Done (4/4 PASS · UAT chéo xong)` |
| 12 | `/courses` (`UI-R12`) | Trọng | Trâm / Tân | 4 | 4 | 0 | 0 | `Done (4/4 PASS — Tân đóng UI-R12-04 ngày 31/12)` |
| 13 | `/courses/[id]/builder` + Quiz Panel (`UI-R13`) | Trọng / Trâm | Trâm / Tân | 9 | 7 | 1 | 0 | `In Progress (8/9 — 7 PASS · 1 Fixed chờ verify BUG-UI-10 · Tân đóng UI-R13-04 & đồng bộ UI-R13-08 PASS 31/12 · còn UI-R13-09)` |
| 14 | `/learning-paths` (`UI-R14`) | Trọng | Trâm | 4 | 4 | 0 | 0 | `Done (4/4 PASS — đóng UI-RISK-03 ở PR #94)` |
| 15 | `/enrollments` (`UI-R15`) | Trọng | Trâm / Tân | 6 | 6 | 0 | 0 | `Done (6/6 PASS — Tân đóng UI-RISK-07 ngày 31/12)` |
| 16 | `/competency` (`UI-R16`) | Trâm | Tân | 4 | 3 | 1 | 0 | `In Progress (3 PASS · 1 Fixed chờ verify BUG-UI-08 — đóng BUG-UI-09 ở PR #91)` |
| 17 | `/reports` (`UI-R17`) | Huy | Trọng | 3 | 3 | 0 | 0 | `Done (3/3 PASS — đóng BUG-UI-05 ở PR #94)` |
| 18 | `/users` (`UI-R18`) | Tân | Huy (22/12 — Xong) | 7 | 7 | 0 | 0 | `Done (7/7 PASS — đã verify UI-R18-06/07)` |
| 19 | `/hrm` (`UI-R19`) | Tân | Huy (31/12 — Xong) | 5 | 5 | 0 | 0 | `Done (5/5 PASS — Đã đóng BUG-UI-02 & BUG-UI-03 ngày 31/12)` |
| 20 | `/audit-logs` (`UI-R20`) | Tân | Huy (29/12 — Xong) | 4 | 4 | 0 | 0 | `Done (4/4 PASS · UAT chéo xong)` |
| — | **TỔNG CỘNG** | **4 thành viên** | **100% chéo** | **122** | **115** | **5** | **0** | **122/122 đã kiểm thủ công (115 PASS · 5 Fixed chờ verify Staging gồm `BUG-UI-04, 06, 07, 08, 10` · 2 chưa chạy thủ công gồm `UI-R07-11`, `UI-R13-09`)** |

> **Cập nhật Automation & CI (`develop` sau PR #124 — 01/01/2027):**
> - **Backend Unit Tests (Jest):** **17 suites / 269/269 runtime tests** *(PR #124 bổ sung +4 test cho `quiz.service.spec.ts`)*.
> - **Playwright API E2E (`e2e/tests/`):** **7 files / 27 tests** *(gồm `week10-assignment-e2e.spec.ts` `TC19–TC21` đóng `GAP-07` và `week10-rbac-matrix.spec.ts` `TC22–TC26` đóng `GAP-08`, đã cập nhật thêm kiểm tra `shuffleQuestions`, ẩn câu hỏi trước `/start` và khóa lạc quan `expected` `409` ở PR #124)*.
> - **Playwright UI Smoke E2E (`e2e/ui-tests/`):** **5 files / 26 runtime tests** (23 khai báo tĩnh):
>   - `admin-users.spec.ts` (4 tests): bổ sung CRUD phòng ban, chuyển nhân sự đa trang và chuyển trước khi xóa.
>   - `ai-tutor.spec.ts` (2 runtime tests: `1440px` & `375px`).
>   - `audit-logs.spec.ts` (5 tests): bổ sung snapshot hủy ghi danh và lọc thay đổi đề thi kèm giá trị trước/sau.
>   - `session.spec.ts` (2 tests): bổ sung luồng làm bài trên phiên bản đề đã mở và nộp bài bằng `attemptId` phiên.
>   - `ui-ux-smoke.spec.ts` (13 runtime tests): bổ sung gia hạn hàng loạt đa trang theo học viên, drill-down quá hạn từ Dashboard theo kỳ/phạm vi sang danh sách quá hạn & gia hạn, cùng bản vá hover sidebar trên Linux CI (`4de609a`).
> - **Cổng CI (`.github/workflows/ci.yml`, PR #105 `8faf93a`):** siết chặt Frontend ESLint (`npm run lint`, gỡ `|| true`) và tự động chạy `npm run test:ui-smoke` (tự khởi chạy BE + FE qua `playwright.ui.config.ts`) trên mọi push/PR vào `main`/`develop`, tải lên artifact `playwright-ui-smoke-report`.
>
> **Cập nhật UAT & Defect mở (tính tới 31/12/2026 — sau PR #121 & deploy Azure Staging):**
> - **Đã sửa xong 100% trong mã nguồn & deploy lên Azure Staging (`PR #117`, `#118`, `#121`):** Toàn bộ `BUG-UI-02`, `03`, `04`, `06`, `07`, `08`, `10` và nhóm tối ưu P1 (`UI-RISK-05`, `UI-RISK-07`, `UI-R09-04`, `UI-R12-04`, `UI-R13-04`); Content Bank `20/20` khóa (`380` câu) + AI Tutor RAG `43/43` bài (`674` đoạn) đã nạp hoàn chỉnh trên Staging.
> - **Tiến độ Cross-UAT trên Staging (`31/12 – 02/01`):** Đức Huy đã verify **PASS** đóng `BUG-UI-02` & `BUG-UI-03` ngày `31/12` (còn chờ >15 thông báo mẫu để verify chuyển trang `BUG-UI-04`) và đồng bộ `UI-R13-08` **PASS** từ Google Docs (Backend chặn sớm `404`); Minh Tân đã verify **PASS 5/5** và đóng sạch nhóm tối ưu P1 ngày `31/12` (`UI-RISK-05`, `UI-RISK-07`, `UI-R09-04`, `UI-R12-04`, `UI-R13-04`); Ngọc Trâm chạy đã chạy 2 mục thủ công cuối (`UI-R07-11`, `UI-R13-09` — đã bổ sung lên tab Google Docs) và verify `BUG-UI-06, 07, 08, 09, 10`.

### 7.3 Biểu mẫu ghi nhận Defect UI/UX (`BUG-UI-##`)

| Bug ID | Mã checklist | Route & Role | Viewport & Browser | Mô tả Thực tế vs Mong đợi | Severity | Bằng chứng (Ảnh/Video / Code) | Dev Owner | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- | :--- | :---: |
| `BUG-UI-01` | `UI-R18-04` | `/users` · Admin | `1440×900` · Chrome | **Thực tế trước fix:** Nút `"Đã sao chép"` trên Modal mật khẩu tạm chỉ đóng modal, không copy mật khẩu vào clipboard. **Đã sửa (PR #94 @ `1261fe3`):** Ghi mật khẩu tạm vào clipboard qua `navigator.clipboard.writeText` (có fallback) kèm Toast `"Đã sao chép"`. | `Major` | `frontend/src/app/(portal)/users/page.tsx:416-441` | Thanh Trọng | `Closed (PR #94)` |
| `BUG-UI-02` | `UI-R19-02` | `/hrm` (Tab 1) · HR/Admin | `1440×900` · Chrome | **Đã sửa (PR #117 & #121) & Verify Staging PASS (`31/12`):** Thay toàn bộ dòng đếm phụ dưới bảng, nút tiêu đề, `syncTargets` và `syncScope` sang `prunedSelectedCodes`. Khi chọn `NV-2026-089` rồi đổi bộ lọc sang `"Đã nghỉ việc"`, nút header chuyển sang `"Đồng bộ danh sách (1)"` và dòng đếm phụ `"Đã chọn 1 nhân sự"` tự xóa sạch, `0` lỗi Console. | `Minor` | `frontend/src/app/(portal)/hrm/page.tsx` (PR #121, Verify Staging `31/12` bởi Đức Huy) | Thanh Trọng | `Closed (31/12)` |
| `BUG-UI-03` | `UI-R19-04` | `/hrm` (Tab 3) · HR/Admin | `1440×900` · Chrome | **Đã sửa (PR #117, #118 & #121) & Verify Staging PASS (`31/12`):** Bổ sung `search` server-side (`QueryHrmTrainingStatusDto`, escape wildcard `%`/`_`/`\`), debounce `250ms`, bỏ lọc cục bộ và đổi placeholder `"Tìm tên, mã NV, email..."`. Tìm `NV016` (`Trần Thị Nhung`, Trang 2) từ Trang 1 (`1–15 / 150`) trả đúng `1–1 / 1`, `0` lỗi Console. | `Major` | `backend/src/hrm/hrm.service.ts` + `frontend/src/app/(portal)/hrm/page.tsx` (PR #117, #118, #121; Verify Staging `31/12` bởi Đức Huy) | Quang Hưng / Thanh Trọng | `Closed (31/12)` |
| `BUG-UI-04` | `UI-R10-04` | `/notifications` · Employee | `1440×900`, `375×812` · Chrome | **Đã sửa (PR #117):** Bổ sung thanh phân trang (`Trang X / Y · Tổng Z thông báo`, `Trang trước` / `Trang sau`) cho nhánh `EMPLOYEE` (`notifications/page.tsx:318-341`). Verify Staging (`31/12`) sạch lỗi ở trạng thái rỗng, chờ tạo >15 thông báo cho tài khoản Employee (hiện `0` thông báo sau reset Content Bank) để verify chuyển trang thực tế. | `Major` | `frontend/src/app/(portal)/notifications/page.tsx:318-341` (PR #117; Staging `31/12` bởi Đức Huy) | Thanh Trọng | `Fixed in Code (Chờ dữ liệu >15 TB)` |
| `BUG-UI-05` | `UI-R17-03` | `/reports` · HR/Admin/Trainer | `1440×900` · Chrome | **Thực tế trước fix:** Khi đổi bộ lọc, 4 thẻ KPI vẫn giữ số liệu cũ trong lúc bảng hiện `Skeleton`. **Đã sửa (PR #94 @ `1261fe3`):** Bọc `Skeleton` đồng bộ cho dải thẻ KPI khi `loading = true`. | `Minor` | `frontend/src/app/(portal)/reports/page.tsx` | Thanh Trọng | `Closed (PR #94)` |
| `BUG-UI-06` | `UI-R08-03` | `/quizzes/[id]` · Employee | `1440×900`, `1280×720`, `375×812` · Chrome | **Đã sửa (PR #117 & #121):** Bổ sung lớp bù cuộn `scroll-mt-28 lg:scroll-mt-24` cho từng thẻ câu hỏi `#q-{id}` để click ô số câu cuộn đúng đầu câu hỏi trên cả desktop lẫn mobile. | `Major` | `frontend/src/app/(portal)/quizzes/[id]/page.tsx` (PR #117, #121) | Thanh Trọng | `Closed` |
| `BUG-UI-07` | `UI-R08-06` | `/quizzes/[id]` · Employee | `375×812` · Chrome | **Đã sửa (PR #117 & #121):** Bổ sung thanh sticky gọn trên màn hình `< 1024px` (`lg:hidden`) hiển thị đồng hồ đếm ngược, số câu đã làm, nút mở lưới câu hỏi thu gọn và nút `Nộp bài`; giữ nguyên bố cục 2 cột desktop. | `Major` | `frontend/src/app/(portal)/quizzes/[id]/page.tsx` (PR #117, #121) | Thanh Trọng | `Closed` |
| `BUG-UI-08` | `UI-R16-01` | `/competency` · HR/Admin/Trainer | `1440×900` · Chrome | **Đã sửa gốc BE + FE (PR #121):** `competency.service.ts` tính `positionSummary` 5 cấp bậc theo bộ lọc phòng ban/lộ trình/phạm vi trước khi lọc bảng `employees` theo `position` (bổ sung unit test; giữ xuất Excel `MT-037` theo danh sách sau lọc); FE gỡ workaround và đồng bộ mock UI Smoke. | `Major` | `backend/src/competency/competency.service.ts` + `competency/page.tsx` (PR #121) | Quang Hưng / Thanh Trọng | `Closed` |
| `BUG-UI-09` | `UI-R16-03` | `/competency` · HR/Admin/Trainer | `1440×900` · Chrome | **Thực tế trước fix:** Nút `"Xuất Excel (.xlsx)"` bỏ qua bộ lọc thiếu hụt và tìm tên. **Đã sửa theo Phương án A (PR #91 @ `b40870e`, `6835f87` & bảo toàn ở PR #121):** Xuất Excel áp dụng đủ 5 bộ lọc (`department`, `position`, `learningPathId`, `status`, `search`) và đồng bộ sheet `Position Summary`. Minh Tân đã xác minh PASS trên Azure Staging (`24/12`, `MT-037`). | `Major` | `backend/src/reports/reports.service.ts` + `competency/page.tsx` | Quang Hưng | `Closed` |
| `BUG-UI-10` | `UI-R13-06` | `/courses/[id]/builder` · Trainer/Admin | `1440×900`, `375×812` · Chrome | **Đã sửa (PR #117 & #121):** Đổi thẻ danh sách đáp án từ `truncate` sang `break-words` và đổi ô nhập đáp án trong Drawer sang `<textarea rows={2}>` nhiều dòng (`items-start`). | `Minor` | `frontend/src/components/features/quiz-manager-panel.tsx` (PR #117, #121) | Thanh Trọng | `Closed` |
