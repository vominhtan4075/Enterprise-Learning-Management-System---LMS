# Bảng Tổng Hợp Kết Quả Quét Full 44/44 Test Case Thủ Công (`MT-001`–`MT-044`)

- **Dự án:** Corporate LMS — NovaTech Solutions (DT02)
- **Người thực hiện rà soát:** Minh Tân (`SV05` — QA / DevOps / Integration)
- **Mục đích tài liệu:** Bảng kết quả chạy quét sơ bộ toàn bộ **44/44 kịch bản** để Test Lead (**Đức Huy**) đối chiếu, điều phối fix bug và chuẩn hóa Mục 11 *(trên Google Docs, Tân mới chỉ điền 8 dòng chính thức thuộc phần của Tân để giữ đúng phân công cho Huy, Trọng và Trâm tự nghiệm thu độc lập)*.
- **Nhánh & Commit SHA:** `develop` @ `de37957`
- **Môi trường kiểm thử:** Staging v1.0 (`docker-compose.staging.yml`, 5/5 container `healthy`, cổng Nginx `http://localhost:8080`, Master Seed Data `15` bảng có seed / `20` bảng CSDL)
- **Cập nhật UAT chéo Tuần 9:** 22/12/2026 (Azure Staging — Đức Huy kiểm chéo `MT-033`, `MT-038`–`MT-042` PASS; Ngọc Trâm xác nhận bước chờ hết giờ `00:00` tự nộp của `MT-031` PASS trong `UI-R08-05`)

---

## 1. Tóm Tắt Kết Quả Toàn Bộ 44 Kịch Bản

| Trạng thái | Số lượng | Danh sách mã TC |
| :--- | :---: | :--- |
| **PASS hoàn toàn** | **32** | `MT-002`, `MT-003`, `MT-005`, `MT-007`, `MT-008`, `MT-009`, `MT-011`–`MT-018`, `MT-020`–`MT-023`, `MT-025`–`MT-030`, `MT-032`, `MT-034`–`MT-036`, `MT-038`, `MT-039`, `MT-041`, `MT-043` |
| **PASS (có lỗi phụ / lệch spec / cần chạy thêm 1 bước)** | **10** | `MT-001` (`BUG-OPS-02`), `MT-006` (`BUG-FE-02`), `MT-010` (`BUG-FE-04`, `BUG-DOC-02`), `MT-019` (`BUG-BE-01`, `BUG-DOC-02`), `MT-024` (`BUG-BE-03`, `BUG-DOC-02`), `MT-031` *(còn bước chờ hết giờ 1p)*, `MT-033` (`BUG-BE-02`), `MT-037` (`BUG-DOC-02`), `MT-040` (`BUG-DOC-02`), `MT-042` (`BUG-OPS-01`) |
| **FAIL** | **2** | `MT-004` (`BUG-FE-03` — Low), `MT-044` (`BUG-FE-01` — Medium) |
| **Tổng cộng** | **44** | **100% đã được quét thực tế (API + DB + UI Staging)** |

> **Lưu ý cập nhật Tuần 9 (`MT-026`–`MT-031`):**
> Cả **6/6 ca Quiz** (`MT-026`–`MT-031`) và **2/2 ca Competency** (`MT-036`–`MT-037`) đã được Tân UAT chéo **PASS** (gồm F5 reload giữ nguyên đáp án & đồng hồ). Ngày 22/12/2026, **Ngọc Trâm** đã xác nhận thêm bước chờ đồng hồ chạy về `00:00` tự nộp bài (`auto-submit`) **PASS** trong `UI-R08-05` (`UI-UX-TEST-PLAN.md`).

---

## 2. Bảng Chi Tiết Kết Quả Full 44/44 Kịch Bản (`MT-001`–`MT-044`)

*(Cột **Phụ trách** đã đồng bộ thống nhất giữa Mục 5 `TestCase_plan.md` và Mục 10 `MANUAL-TEST-CASE-SUITE.md`.)*

| Mã TC | Tên kịch bản | Ưu tiên | Phụ trách | Kết quả | Severity | Bug ID | Ghi chú bằng chứng (Commit `de37957` — Staging `http://localhost:8080`) |
| :--- | :--- | :---: | :--- | :---: | :---: | :---: | :--- |
| **MT-001** | Đăng nhập thành công theo từng vai trò | P0 | Huy | **PASS\*** | Medium | `BUG-OPS-02` | API login cả 4 role trả `200` (`ADMIN`, `HR`, `TRAINER`, `EMPLOYEE`); UI Dashboard Admin/HR/Employee hiển thị chuẩn. *(Lệch config `BUG-OPS-02`: Staging trả `expiresIn=86400` 24h, lệch với `45m` ở code Local/FE — đã chốt `45m`, Tân sẽ đổi Staging/CI).* |
| **MT-002** | Đăng nhập sai email/mật khẩu | P0 | Huy | **PASS** | — | — | API sai email/mật khẩu trả `401 AUTH_UNAUTHORIZED`, message chung `"Email hoặc mật khẩu không chính xác."` không lộ tài khoản. *(Lưu ý: `auth.service.ts` khóa `(IP, email)` 15 phút sau 5 lần sai — khi test tay tránh thử quá 4 lần trên cùng tài khoản).* |
| **MT-003** | Trường bắt buộc khi đăng nhập | P1 | Huy | **PASS** | — | — | Trình duyệt `/login`: để trống email hoặc mật khẩu rồi bấm Đăng nhập → giữ nguyên `/login`, không gửi API, hiện lỗi `"Vui lòng nhập đầy đủ Email công ty và Mật khẩu."`. |
| **MT-004** | Hiển thị/ẩn mật khẩu | P2 | Huy | **FAIL** | Low | `BUG-FE-03` | Nút mắt đổi `type="password"` ↔ `"text"` hoạt động đúng, **nhưng** `frontend/src/app/(auth)/login/page.tsx` (dòng 27–28) tự điền sẵn email & `"Password123!"` → bấm `"Hiện mật khẩu"` lộ ngay mật khẩu ngoài thao tác người dùng. |
| **MT-005** | Cập nhật hồ sơ cá nhân | P1 | Huy | **PASS** | — | — | API cập nhật `fullName` trả `200` và reload giữ nguyên `"Lê Minh Khoa QA"`; thử chèn thêm `role` hoặc `email` bị `ValidationPipe` chặn `400`. |
| **MT-006** | Đổi mật khẩu bắt buộc | P0 | Huy | **PASS\*** | Medium | `BUG-FE-02` | Toàn bộ luồng API PASS (`mustChangePassword=true` bị chặn `/courses` `403 AUTH_MUST_CHANGE_PASSWORD`, `/auth/me` `200`, sai mật khẩu cũ `400`, mật khẩu yếu `400`, đổi OK `200`, token cũ thu hồi `401`, login lại `mcp=false` vào `/courses` `200`). **Lỗi phụ FE (`BUG-FE-02`):** Khách chưa đăng nhập vào thẳng `/change-password` không bị redirect về `/login`. |
| **MT-007** | Đăng xuất và thu hồi phiên | P0 | Huy | **PASS** | — | — | API `POST /auth/logout` trả `200`; token cũ gọi `/auth/me` và `/courses` bị chặn `401`. Trình duyệt sau đăng xuất bấm Back tại `/login` và mở trực tiếp `/users` đều giữ/redirect về `/login`. |
| **MT-008** | Quản trị người dùng theo Admin | P0 | Huy | **PASS** | — | — | Admin tạo user `201`, tạo trùng email `409 CONFLICT`, đổi role `200`, đổi position `200`, khóa `200`, mở khóa `200`, xóa mềm `200` (DB xác nhận `deleted_at` có giá trị). |
| **MT-009** | Bảo vệ Admin cuối cùng | P0 | Huy | **PASS** | — | — | Khi còn đúng `1` Admin đang hoạt động: tự khóa (`422`), tự hạ quyền (`422`), tự xóa mềm (`422`) đều bị chặn `UNPROCESSABLE_ENTITY`. |
| **MT-010** | Tìm kiếm, lọc và phân trang người dùng | P1 | Huy | **PASS\*** | Low | `BUG-FE-04`, `BUG-DOC-02` | API PASS đầy đủ (`ADMIN` tổng 100, `HR` 90 Employee, `TRAINER` 50 theo scope không lộ non-Employee/password, `EMPLOYEE` bị `403`). UI `/users` (ADMIN) đủ tìm kiếm + 3 bộ lọc + `Trước/Sau`, **nhưng thiếu chọn số dòng/trang** (cố định `15`) và `rbac.ts` chặn `HR`/`TRAINER` vào `/users`. |
| **MT-011** | Tạo khóa học và lưu bản nháp | P0 | Trọng | **PASS** | — | — | Thiếu trường bắt buộc trả `400`; tạo hợp lệ trả `201` (`isPublished=false`); tạo trùng mã trả `409 CONFLICT`. |
| **MT-012** | Quyền sở hữu khóa học | P0 | Trọng | **PASS** | — | — | Trainer B (không sở hữu khóa học của Trainer A) bị chặn: `GET=404`, `PUT=403`, `PUBLISH=403`, `DELETE=403`; `ADMIN` cập nhật thành công `200`. |
| **MT-013** | Thêm module và lesson | P1 | Trọng | **PASS** | — | — | Tạo module & đủ 3 loại bài học (`VIDEO`, `MARKDOWN`, `PDF`) trả `201`; sửa `200`; sắp xếp lại `orderedIds` trả `200`; xóa bài `200`; publish khóa học `200`. |
| **MT-014** | Upload PDF hợp lệ và PDF sai | P1 | Trọng | **PASS** | — | — | Upload PDF chuẩn `%PDF-` trả `201` và stream tải về `200`; file giả PDF sai magic bytes bị chặn `400 BAD_REQUEST`; file 21MB vượt 20MB bị chặn `400 BAD_REQUEST`. |
| **MT-015** | Publish khóa học chưa đủ điều kiện | P0 | Trọng | **PASS** | — | — | Publish khóa học chưa có module trả `422 UNPROCESSABLE_ENTITY`; publish khóa có module rỗng (0 lesson) trả `422`; khóa học giữ nguyên trạng thái `draft`. |
| **MT-016** | Tạo và kiểm định Learning Path | P0 | Trọng | **PASS** | — | — | Tạo path `201`, thêm khóa học `201`, thêm khóa chưa publish bị `422`; validate thiếu Final Quiz trả `valid=false` (`FINAL_MISSING`), giao path lỗi bị `422 PATH_STRUCTURE_INVALID`; bổ sung đủ Final Quiz trả `valid=true`. |
| **MT-017** | Phân quyền Learning Path | P0 | Trọng | **PASS** | — | — | `TRAINER` gọi validate được `200`, nhưng tạo/sửa/xóa đều bị chặn `403`; `EMPLOYEE` bị chặn cả tạo và validate `403`; `HR`/`ADMIN` toàn quyền. |
| **MT-018** | Giao khóa học cho một nhân viên | P0 | Trọng | **PASS** | — | — | Giao khóa học đơn cho nhân viên trả `201`; nhân viên đăng nhập gọi danh sách khóa học thấy đúng khóa học vừa được giao. |
| **MT-019** | Validation deadline và enrollment trùng | P0 | Trọng | **PASS** | — | — | Deadline quá khứ (`2026-12-12`) bị chặn `400`; giao trùng đơn lẻ trả `409 CONFLICT`, giao hàng loạt `created=0, skipped=1` (`201`). **Đã chốt policy:** `deadline = hôm nay` (`2026-12-14`) trả `201` (chuẩn hóa `23:59:59+07:00`) khớp mốc `D-0` của `MT-033`; `MANUAL-TEST-CASE-SUITE.md` đã đồng bộ. |
| **MT-020** | Giao Learning Path | P0 | Trọng | **PASS** | — | — | `TRAINER` gọi giao Learning Path bị chặn `403 AUTH_FORBIDDEN`; `HR` giao Learning Path thành công `201`. |
| **MT-021** | Onboarding Fresher 30 ngày | P0 | Trọng | **PASS** | — | — | Sync nhân sự Fresher Java tự động gán `path-onboarding-java-30days` hạn `30` ngày; chạy sync lần 2 trả `UPDATED`, kiểm tra DB chỉ có đúng `1` bản ghi `path-fresher-java` (không gán trùng). |
| **MT-022** | Xem và hoàn thành lesson | P0 | Trọng | **PASS** | — | — | Employee mở chi tiết khóa học `200`, đánh dấu hoàn thành bài đầu trả `200` (`completed=true`, tiến độ cập nhật, `quizUnlocked=false` khi chưa hoàn tất các bài còn lại). |
| **MT-023** | Chặn lesson/quiz chưa mở khóa | P0 | Trọng | **PASS** | — | — | Gọi trực tiếp lesson hoặc quiz chưa mở khóa đều bị chặn `422 BR02_LOCK_CONSTRAINT`. |
| **MT-024** | Chặn truy cập nội dung chưa được giao | P0 | Trọng | **PASS\*** | Low | `BUG-BE-03` | Truy cập `lessons/:id`, `quizzes/:id`, `files/:id` chưa ghi danh bị chặn `403 NOT_ENROLLED`. **Đã chốt:** Tân sửa BE để `GET /courses/:id` chưa ghi danh trả đồng nhất `403 NOT_ENROLLED` (thay vì `404 NOT_FOUND`); `MANUAL-TEST-CASE-SUITE.md` đã đồng bộ. |
| **MT-025** | Gia hạn và hủy enrollment | P1 | Trọng | **PASS** | — | — | `TRAINER` owner gia hạn `200`, `TRAINER` hủy bị chặn `403`, `HR` hủy thành công `200`; đối chiếu DB bảng `user_progresses` vẫn bảo toàn lịch sử học tập (`1` bản ghi). |
| **MT-026** | Tạo quiz và câu hỏi hợp lệ | P0 | Trâm | **PASS** | — | — | UAT chéo: Trainer tạo quiz draft `201`, chặn publish 0 câu hỏi `422`, thêm câu hỏi hợp lệ `201`, publish thành công `200` (`isPublished=true`). |
| **MT-027** | Không tạo quiz trùng trong cùng module | P1 | Trâm | **PASS** | — | — | UAT chéo: Tạo quiz thứ 2 trong cùng một module bị chặn `409 CONFLICT` (quan hệ 1-1). |
| **MT-028** | Không lộ đáp án trước khi nộp | P0 | Trâm | **PASS** | — | — | UAT chéo: `EMPLOYEE` gọi `GET /quizzes/:id` (`200`) không lộ `correctAnswer` hay `explanation`; `TRAINER` gọi submit bị chặn `403`. |
| **MT-029** | Nộp quiz trượt và thi lại | P0 | Trâm | **PASS** | — | — | UAT chéo: Nộp sai hết trả `score=0%`, `isPassed=false` và gợi ý `3` `suggestedLessons` (đúng `BR-03`); thi lại đạt `100%`, `isPassed=true` (đúng `BR-01`). |
| **MT-030** | Giới hạn lượt thi | P0 | Trâm | **PASS** | — | — | UAT chéo: Quiz `quiz-module-JAVA_CORE_01-1` (`maxAttempts=3`), nộp lượt thứ 4 bị chặn `422 QUIZ_MAX_ATTEMPTS_REACHED`. |
| **MT-031** | Hết giờ và F5 khi làm quiz | P1 | Trâm | **PASS** | — | — | UAT chéo Tân: API `/start` gọi 2 lần giữ nguyên `startedAt` (`1800s → 1797s`); trình duyệt F5 giữ nguyên đáp án Câu 1 A & Câu 2 D, đồng hồ không reset (`29:37 → 29:30`). **Cập nhật Trâm (22/12, `UI-R08-05`):** Đồng hồ chạy về `00:00` tự động nộp bài và hiện trang lịch sử làm bài kèm toast Đạt/Chưa đạt (**PASS**). |
| **MT-032** | Danh sách và trạng thái thông báo | P1 | Huy | **PASS** | — | — | API: `initUnread=3`, đánh dấu đọc 1 tin `200`, đánh dấu tin người khác bị `404`, đánh dấu đọc tất cả `200` → `afterUnread=0`. |
| **MT-033** | Nhắc hạn và quá hạn | P1 | Tân | **PASS\*** | Low | `BUG-BE-02` | `POST /notifications/reminders/run` tạo đủ 4 mốc `D-3`, `D-1`, `D-0`, `OVERDUE` (UTC+7), chuyển DB `OVERDUE`; chạy lần 2–3 `sent=0` (chống trùng); gia hạn `PUT /enrollments/:id` reset `IN_PROGRESS` + tạo nhắc mới; `EMPLOYEE` bị `403`; UI `/notifications` nút quét OK. *(Lỗi phụ `BUG-BE-02`: text ngày hiển thị cắt UTC thay vì UTC+7).* · **UAT chéo Huy (22/12, Azure Staging): PASS** (`D-0` gửi `1`, chạy lại `0`, `EMPLOYEE` `403`; xem [WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)). |
| **MT-034** | Dashboard theo từng vai trò | P0 | Huy | **PASS** | — | — | API Dashboard trả `200` đúng vai trò cho cả 4 role (`ADMIN`, `HR`, `TRAINER`, `EMPLOYEE`); trình duyệt `/dashboard` Admin & Employee hiển thị chuẩn, `0` lỗi mạng/console. |
| **MT-035** | Báo cáo và bộ lọc | P1 | Huy | **PASS** | — | — | API `HR`/`TRAINER` xem completion & quiz report `200`, bộ lọc không lẫn dữ liệu ngoài điều kiện; `EMPLOYEE` bị chặn `403` cả 2 endpoint; UI `/reports` Admin đủ 2 tab báo cáo, `0` lỗi. |
| **MT-036** | Competency Matrix | P0 | Trâm | **PASS** | — | — | UAT chéo: Đủ 5 ngưỡng `INTERN=60`, `FRESHER=70`, `JUNIOR=75`, `SENIOR=85`, `LEAD=90`; `0` bản ghi lỗi `NOT_ASSESSED -> UNRATED`; `EMPLOYEE` xem `/me` `200` và bị chặn matrix chung `403`. |
| **MT-037** | Tính lại và export Competency Matrix | P1 | Trâm | **PASS\*** | Low | `BUG-DOC-02` | UAT chéo: `recalculate` (HR `200`, TRAINER/EMP `403`); `export` (HR `200` file `.xlsx` `15,789 bytes` header `PK`, TRAINER `200` theo scope lớp, EMP `403`). *(Spec note: tài liệu ghi thiếu quyền export của TRAINER).* |
| **MT-038** | Tìm kiếm nhân sự Mock HRM | P1 | Tân | **PASS** | — | — | `GET /hrm/employees`: lọc `Software Engineering` (`3` NV, `200`), `ACTIVE` (`4`), `RESIGNED` (`1`), status sai `400`, thiếu/sai `x-api-key` `401`, HR JWT `200`, Employee JWT `403`; UI `/hrm` đủ 3 tab, lọc `RESIGNED` ra đúng `NV-2026-093`. · **UAT chéo Huy (22/12, Azure Staging): PASS** ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)). |
| **MT-039** | Đồng bộ HRM tạo/cập nhật/đổi cấp bậc | P1 | Tân | **PASS** | — | — | `POST /hrm/sync-users` trả đúng chuỗi `CREATED` (`path-onboarding-java-30days`) → `UPDATED` → `POSITION_CHANGED` (`FRESHER -> JUNIOR`); DB `users` & `hrm_sync_logs` khớp đủ `3` dòng; `GET /hrm/sync-logs` `200`. · **UAT chéo Huy (22/12, Azure Staging): PASS** ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)). |
| **MT-040** | Đồng bộ nhân sự nghỉ việc | P0 | Tân | **PASS\*** | Low | `BUG-DOC-02` | Sync `RESIGNED` trả `201`, `action=DEACTIVATED`, `isActive=false`; token cũ `/auth/me` `401`, login lại `401`; DB `is_active=false, token_version=1`. *(Spec note: `hrm_sync_logs.status` lưu enum `INITIATED`, chi tiết vô hiệu hóa nằm ở cột `message`).* · **UAT chéo Huy (22/12, Azure Staging): PASS** ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)). |
| **MT-041** | HRM bỏ qua bản ghi không tồn tại | P1 | Tân | **PASS** | — | — | Sync `RESIGNED` email chưa tồn tại trả `201`, `action=SKIPPED`, `status=SKIPPED`, `userId=null`; DB `users=0`, `hrm_sync_logs` ghi `SKIPPED`. · **UAT chéo Huy (22/12, Azure Staging): PASS** ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)). |
| **MT-042** | Healthcheck | P1 | Tân | **PASS\*** | Low | `BUG-OPS-01` | 5/5 container `healthy`; `GET /api/v1/health` `200` (`database=connected`, `redis=connected`); `GET /nginx-health` `200 ok`; `/api/docs` `200` (`62` paths). *(Lỗi phụ `BUG-OPS-01`: `/nginx-health` trùng `Content-Type` và rơi 3 security header).* · **UAT chéo Huy (22/12, Azure Staging): PASS** *(xác nhận `BUG-OPS-01` đã hết trên Staging — [WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)).* |
| **MT-043** | Kiểm tra responsive cơ bản | P1 | Trọng | **PASS** | — | — | Kiểm tra trình duyệt Desktop `1280x800` & Mobile `390x844` trên `/login`, `/dashboard`, `/courses`, `/my-learning`: `scrollOverflowPx=0`, drawer mobile mở tốt, bảng có scroll ngang nội bộ không vỡ layout. |
| **MT-044** | Loading, empty state và lỗi mạng | P1 | Trọng | **FAIL** | Medium | `BUG-FE-01` | Empty State `/courses` PASS (`"Chưa có khóa học nào phù hợp"`). **FAIL bước ngắt Backend thật (`docker compose stop backend`, Nginx `502`):** `auth-context.tsx` xóa sạch token và redirect âm thầm về `/login`, không hiện thông báo lỗi kết nối. |

---

## 3. Phân Bổ Sở Hữu Bug Tổng Hợp (Để Test Lead Theo Dõi)

| Nhóm Bug | Người phụ trách xử lý | Số lượng | Danh sách mã Bug |
| :--- | :--- | :---: | :--- |
| **Frontend (UI / Auth Guard / Error Handling)** | **Thanh Trọng** | **4** | `BUG-FE-01` (`MT-044`), `BUG-FE-02` (`MT-006`), `BUG-FE-03` (`MT-004`), `BUG-FE-04` (`MT-010`) |
| **DevOps / Infra / Backend Fix** | **Minh Tân** | **4** | `BUG-OPS-01` (`MT-042`), `BUG-OPS-02` (`MT-001`/đổi Staging & CI sang JWT `45m`), `BUG-BE-02` (`MT-033`), `BUG-BE-03` (`MT-024`/đổi `GET /courses/:id` trả `403 NOT_ENROLLED`) *(đã đóng `BUG-BE-01` do chốt giữ `MT-019` cho phép deadline hôm nay)* |
| **Tài liệu `test-case-plan` & Chốt Spec** | **Đức Huy** | **0 (Đã xong)** | `BUG-DOC-01`, `BUG-DOC-02` & `BUG-DOC-03` đã cập nhật đồng bộ (`MT-010` giữ `/users` chỉ `ADMIN`, `MT-019` giữ `201` hôm nay, `MT-024` thống nhất `403 NOT_ENROLLED`, `MT-037`/`MT-040` khớp BE, JWT chốt `45m`, AI Tutor chốt ngoài 44 ca MVP đợt này) |
| **Quiz & Competency** | **Ngọc Trâm** | **0** | Không phát sinh bug code (`8/8` ca UAT chéo PASS; đã xác nhận xong bước chờ hết giờ `00:00` tự nộp ở `MT-031` ngày 22/12) |
