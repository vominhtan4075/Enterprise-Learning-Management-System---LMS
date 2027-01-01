# Bảng Tổng Hợp Kết Quả Quét Full 44/44 Test Case Thủ Công (`MT-001`–`MT-044`)

- **Dự án:** Corporate LMS — NovaTech Solutions (DT02)
- **Người thực hiện rà soát:** Minh Tân (`SV05` — QA / DevOps / Integration)
- **Mục đích tài liệu:** Bảng tổng hợp kết quả kiểm thử toàn bộ **44/44 kịch bản chức năng** cùng trạng thái khắc phục lỗi và UAT chéo Tuần 9 để Test Lead (**Đức Huy**) đối chiếu chốt tuần.
- **Nhánh & Commit SHA:** `develop` @ `eeff5bd` *(tổng hợp cập nhật từ đợt quét ban đầu `de37957` qua các đợt fix PR #68, PR #71, PR #82, PR #87–#99)*
- **Môi trường kiểm thử:** Azure Staging Japan East (`https://novatech-lms.duckdns.org`, `docker-compose.staging.yml`, `5/5` container `healthy`, `GET /api/v1/health` `200` `database=connected, redis=connected`)
- **Ngày cập nhật chốt Tuần 9:** 26/12/2026 *(UAT chéo Tuần 9: Đức Huy kiểm chéo `MT-033`, `MT-038`–`MT-042` **6/6 PASS** ngày 22/12; Ngọc Trâm hoàn tất bước chờ hết giờ `00:00` tự nộp ở `MT-031` ngày 22/12; Minh Tân xác minh độc lập đóng **8/8** lỗi cũ PR #68 & PR #71 và chạy chốt kiểm thử tự động ngày 26/12)*

> **Lưu ý lịch sử (`01/01/2027`):** Tài liệu này lưu giữ biên bản chốt 44/44 kịch bản chức năng Tuần 9 (`26–28/12/2026`). Số liệu kiểm thử tự động hiện hành trên nhánh `develop` sau PR #124 (`269/269` Jest unit tests, `27` API E2E, `26` UI Smoke E2E) được duy trì tại [TEST-CASE-CATALOG.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TEST-CASE-CATALOG.md) và [TRACEABILITY-MATRIX.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md).

---

## 1. Tóm Tắt Kết Quả Toàn Bộ 44 Kịch Bản (`develop` @ `eeff5bd`)

| Trạng thái | Số lượng | Danh sách mã TC |
| :--- | :---: | :--- |
| **PASS hoàn toàn** | **44** | `MT-001`–`MT-044` *(toàn bộ 8/8 lỗi cũ từ PR #68 & PR #71 cùng `BUG-DOC-01..03` và bước chờ hết giờ `MT-031` đều đã đóng và xác minh độc lập PASS trên Azure Staging)* |
| **PASS (có lỗi phụ / lệch spec / cần chạy thêm 1 bước)** | **0** | *(Đã xử lý và đóng toàn bộ 10 mục từng ghi nhận ở mốc 14/12)* |
| **FAIL** | **0** | *(Đã đóng `BUG-FE-03` ở `MT-004` và `BUG-FE-01` ở `MT-044` sau PR #71 & verify `UI-SMOKE-04`)* |
| **Tổng cộng** | **44** | **100% PASS chức năng (0 lỗi chức năng còn mở)** |

> **Trạng thái đối soát Mục 11 & UAT chéo Tuần 9 (`26/12/2026`):**
> - **Đức Huy (`13/13` ca `MT-001`–`MT-010`, `MT-032`, `MT-034`, `MT-035`):** **13/13 PASS** — đã điền đầy đủ Mục 11 Google Docs (đóng `BUG-OPS-02`, `BUG-FE-02..04`).
> - **Ngọc Trâm (`8/8` ca `MT-026`–`MT-031`, `MT-036`–`MT-037`):** **8/8 PASS** — đã điền đầy đủ Mục 11 + Minh Tân UAT chéo PASS 8/8 + Trâm xác nhận bước chờ hết giờ `00:00` (`auto-submit`) ở `MT-031` ngày 22/12.
> - **Minh Tân (`6/6` ca `MT-033`, `MT-038`–`MT-042`):** **6/6 PASS** — đã điền đủ Mục 11 + Đức Huy UAT chéo **6/6 PASS** trên Azure Staging ngày 22/12 ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)).
> - **Thanh Trọng (`17/17` ca `MT-011`–`MT-025`, `MT-043`–`MT-044`):** **17/17 PASS** trên Staging (`MT-043`–`MT-044` đã điền Mục 11 & đóng `BUG-FE-01`; `15` ca `MT-011`–`MT-025` đã PASS trong đợt quét & kiểm chứng PR #68 của Tân, đang chờ Trọng điền xác nhận Mục 11 Google Docs & Trâm ký UAT chéo).

---

## 2. Bảng Chi Tiết Kết Quả Full 44/44 Kịch Bản (`MT-001`–`MT-044`)

*(Cột **Phụ trách** đã đồng bộ thống nhất giữa Mục 5 `TestCase_plan.md` và Mục 10 `MANUAL-TEST-CASE-SUITE.md`.)*

| Mã TC | Tên kịch bản | Ưu tiên | Phụ trách | Kết quả | Severity | Bug ID | Ghi chú bằng chứng (Cập nhật `develop` @ `eeff5bd` — Azure Staging) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **MT-001** | Đăng nhập thành công theo từng vai trò | P0 | Huy | **PASS** | — | `BUG-OPS-02 (Closed)` | API login cả 4 role trả `200` (`ADMIN`, `HR`, `TRAINER`, `EMPLOYEE`); UI Dashboard đúng vai trò. **Đã đóng `BUG-OPS-02` (PR #68):** Staging & CI đồng bộ `expiresIn=45m`, đã xác minh lại trên Azure Staging (`17/12` Huy & `24/12` Tân). |
| **MT-002** | Đăng nhập sai email/mật khẩu | P0 | Huy | **PASS** | — | — | API sai email/mật khẩu trả `401 AUTH_UNAUTHORIZED`, message chung `"Email hoặc mật khẩu không chính xác."` không lộ tài khoản. *(Lưu ý: `auth.service.ts` khóa `(IP, email)` 15 phút sau 5 lần sai).* |
| **MT-003** | Trường bắt buộc khi đăng nhập | P1 | Huy | **PASS** | — | — | Trình duyệt `/login`: để trống email hoặc mật khẩu rồi bấm Đăng nhập → giữ nguyên `/login`, không gửi API, hiện lỗi `"Vui lòng nhập đầy đủ Email công ty và Mật khẩu."`. |
| **MT-004** | Hiển thị/ẩn mật khẩu | P2 | Huy | **PASS** | — | `BUG-FE-03 (Closed)` | **Đã đóng `BUG-FE-03` (PR #71):** Mở `/login` hai ô email & mật khẩu mặc định rỗng (`""`), không lộ mật khẩu sẵn; nhập mật khẩu và bấm nút mắt chuyển đúng `type="password" ↔ "text"` (đã xác minh bởi Huy & Tân). |
| **MT-005** | Cập nhật hồ sơ cá nhân | P1 | Huy | **PASS** | — | — | API `PUT /api/v1/auth/me` cập nhật `fullName` trả `200` và reload giữ nguyên tên mới; thử chèn thêm `role` hoặc `email` bị `ValidationPipe` chặn `400`. |
| **MT-006** | Đổi mật khẩu bắt buộc | P0 | Huy | **PASS** | — | `BUG-FE-02 (Closed)` | Luồng API PASS (`mustChangePassword=true` bị chặn `/courses` `403 AUTH_MUST_CHANGE_PASSWORD`, `/auth/me` `200`, đổi MK hợp lệ `200`, thu hồi token cũ `401`). **Đã đóng `BUG-FE-02` (PR #71):** Khách chưa đăng nhập vào `/change-password` tự redirect về `/login`. |
| **MT-007** | Đăng xuất và thu hồi phiên | P0 | Huy | **PASS** | — | — | API `POST /auth/logout` trả `200`; token cũ gọi `/auth/me` và `/courses` bị chặn `401`. Trình duyệt sau đăng xuất bấm Back tại `/login` và mở trực tiếp `/users` đều giữ/redirect về `/login`. |
| **MT-008** | Quản trị người dùng theo Admin | P0 | Huy | **PASS** | — | — | Admin tạo user `201`, tạo trùng email `409 CONFLICT`, đổi role `200`, đổi position `200`, khóa `200`, mở khóa `200`, xóa mềm `200` (DB xác nhận `deleted_at` có giá trị; Azure Staging đã có thêm ConfirmDialog ở PR #88). |
| **MT-009** | Bảo vệ Admin cuối cùng | P0 | Huy | **PASS** | — | — | Khi còn đúng `1` Admin đang hoạt động: tự khóa (`422`), tự hạ quyền (`422`), tự xóa mềm (`422`) đều bị chặn `UNPROCESSABLE_ENTITY`; UI bảo vệ dòng Admin hiện tại (`UI-SMOKE-03` PASS). |
| **MT-010** | Tìm kiếm, lọc và phân trang người dùng | P1 | Huy | **PASS** | — | `BUG-FE-04 (Closed)` | API PASS đầy đủ (`ADMIN`/`HR` `200`, `TRAINER` chỉ thấy `EMPLOYEE`, `EMPLOYEE` bị `403`). **Đã đóng `BUG-FE-04` (PR #71) & `BUG-DOC-02`:** UI `/users` (chỉ `ADMIN` theo spec đã chốt) bổ sung đủ chọn số dòng/trang `10/15/25/50` và xác minh PASS (`admin-users.spec.ts`). |
| **MT-011** | Tạo khóa học và lưu bản nháp | P0 | Trọng | **PASS** | — | — | Thiếu trường bắt buộc trả `400`; tạo hợp lệ trả `201` (`isPublished=false`); tạo trùng mã trả `409 CONFLICT`. *(Chờ Trọng điền xác nhận Mục 11).* |
| **MT-012** | Quyền sở hữu khóa học | P0 | Trọng | **PASS** | — | — | Trainer B (không sở hữu khóa học của Trainer A) bị chặn: `GET=404`, `PUT=403`, `PUBLISH=403`, `DELETE=403`; `ADMIN` cập nhật thành công `200`. *(Chờ Trọng điền Mục 11).* |
| **MT-013** | Thêm module và lesson | P1 | Trọng | **PASS** | — | — | Tạo module & đủ 3 loại bài học (`VIDEO`, `MARKDOWN`, `PDF`) trả `201`; sửa `200`; sắp xếp lại `orderedIds` trả `200`; xóa bài `200`; publish `200`. *(PR #93 bổ sung upload `.md` trực tiếp & chặn link YouTube vào PDF trả `400`, đã verify PASS 25/12).* |
| **MT-014** | Upload PDF hợp lệ và PDF sai | P1 | Trọng | **PASS** | — | — | Upload PDF chuẩn `%PDF-` trả `201` và stream tải về `200`; file giả PDF sai magic bytes bị chặn `400 BAD_REQUEST`; file 21MB vượt 20MB bị chặn `400 BAD_REQUEST`. *(Chờ Trọng điền Mục 11).* |
| **MT-015** | Publish khóa học chưa đủ điều kiện | P0 | Trọng | **PASS** | — | — | Publish khóa học chưa có module trả `422 UNPROCESSABLE_ENTITY`; publish khóa có module rỗng (0 lesson) trả `422`; khóa học giữ nguyên trạng thái `draft`. *(Chờ Trọng điền Mục 11).* |
| **MT-016** | Tạo và kiểm định Learning Path | P0 | Trọng | **PASS** | — | — | Tạo path `201`, thêm khóa học `201`, thêm khóa chưa publish bị `422`; validate thiếu Final Quiz trả `valid=false` (`FINAL_MISSING`), giao path lỗi bị `422 PATH_STRUCTURE_INVALID`; bổ sung đủ Final Quiz trả `valid=true`. *(Chờ Trọng điền Mục 11).* |
| **MT-017** | Phân quyền Learning Path | P0 | Trọng | **PASS** | — | — | `TRAINER` gọi validate được `200`, nhưng tạo/sửa/xóa đều bị chặn `403`; `EMPLOYEE` bị chặn cả tạo và validate `403`; `HR`/`ADMIN` toàn quyền. *(Chờ Trọng điền Mục 11).* |
| **MT-018** | Giao khóa học cho một nhân viên | P0 | Trọng | **PASS** | — | — | Giao khóa học đơn cho nhân viên trả `201`; nhân viên đăng nhập gọi danh sách khóa học thấy đúng khóa học vừa được giao. *(Chờ Trọng điền Mục 11).* |
| **MT-019** | Validation deadline và enrollment trùng | P0 | Trọng | **PASS** | — | `BUG-BE-01 (Closed)` | Deadline quá khứ bị chặn `400`; giao trùng đơn lẻ trả `409 CONFLICT`, giao hàng loạt `created=0, skipped=1` (`201`). **Đã chốt policy:** `deadline = hôm nay` trả `201` (`23:59:59+07:00`) khớp mốc `D-0` của `MT-033`; `MANUAL-TEST-CASE-SUITE.md` đã đồng bộ. |
| **MT-020** | Giao Learning Path | P0 | Trọng | **PASS** | — | — | `TRAINER` gọi giao Learning Path bị chặn `403 AUTH_FORBIDDEN`; `HR` giao Learning Path thành công `201`. *(Chờ Trọng điền Mục 11).* |
| **MT-021** | Onboarding Fresher 30 ngày | P0 | Trọng | **PASS** | — | — | Sync nhân sự Fresher Java tự động gán `path-onboarding-java-30days` hạn `30` ngày; chạy sync lần 2 trả `UPDATED`, kiểm tra DB chỉ có đúng `1` bản ghi (không gán trùng). *(Chờ Trọng điền Mục 11).* |
| **MT-022** | Xem và hoàn thành lesson | P0 | Trọng | **PASS** | — | — | Employee mở chi tiết khóa học `200`, đánh dấu hoàn thành bài đầu trả `200` (`completed=true`, tiến độ cập nhật, `quizUnlocked=false` khi chưa hoàn tất các bài còn lại). *(Chờ Trọng điền Mục 11).* |
| **MT-023** | Chặn lesson/quiz chưa mở khóa | P0 | Trọng | **PASS** | — | — | Gọi trực tiếp lesson hoặc quiz chưa mở khóa đều bị chặn `422 BR02_LOCK_CONSTRAINT`. *(Chờ Trọng điền Mục 11).* |
| **MT-024** | Chặn truy cập nội dung chưa được giao | P0 | Trọng | **PASS** | — | `BUG-BE-03 (Closed)` | Truy cập `lessons/:id`, `quizzes/:id`, `files/:id` chưa ghi danh bị chặn `403 NOT_ENROLLED`. **Đã đóng `BUG-BE-03` (PR #68):** `GET /courses/:id` chưa ghi danh đã trả đồng nhất `403 NOT_ENROLLED` và đồng bộ `MANUAL-TEST-CASE-SUITE.md`. |
| **MT-025** | Gia hạn và hủy enrollment | P1 | Trọng | **PASS** | — | — | `TRAINER` owner gia hạn `200`, `TRAINER` hủy bị chặn `403`, `HR` hủy thành công `200`; đối chiếu DB bảng `user_progresses` vẫn bảo toàn lịch sử học tập (`1` bản ghi). *(Chờ Trọng điền Mục 11).* |
| **MT-026** | Tạo quiz và câu hỏi hợp lệ | P0 | Trâm | **PASS** | — | — | Trâm chạy chính & Tân UAT chéo: Trainer tạo quiz draft `201`, chặn publish 0 câu hỏi `422`, thêm câu hỏi hợp lệ `201`, publish thành công `200` (`isPublished=true`). |
| **MT-027** | Không tạo quiz trùng trong cùng module | P1 | Trâm | **PASS** | — | — | Trâm chạy chính & Tân UAT chéo: Tạo quiz thứ 2 trong cùng một module bị chặn `409 CONFLICT` (quan hệ 1-1). |
| **MT-028** | Không lộ đáp án trước khi nộp | P0 | Trâm | **PASS** | — | — | Trâm chạy chính & Tân UAT chéo: `EMPLOYEE` gọi `GET /quizzes/:id` (`200`) không lộ `correctAnswer` hay `explanation`; `TRAINER` gọi submit bị chặn `403`. |
| **MT-029** | Nộp quiz trượt và thi lại | P0 | Trâm | **PASS** | — | — | Trâm chạy chính & Tân UAT chéo: Nộp sai hết trả `score=0%`, `isPassed=false` và gợi ý `3` `suggestedLessons` (đúng `BR-03`); thi lại đạt `100%`, `isPassed=true` (đúng `BR-01`). |
| **MT-030** | Giới hạn lượt thi | P0 | Trâm | **PASS** | — | — | Trâm chạy chính & Tân UAT chéo: Quiz `maxAttempts=3`, nộp lượt thứ 4 bị chặn `422 QUIZ_MAX_ATTEMPTS_REACHED`, không tạo thêm `quiz_attempts`. |
| **MT-031** | Hết giờ và F5 khi làm quiz | P1 | Trâm | **PASS** | — | — | Tân UAT chéo (Azure Staging `24/12`): API `/start` giữ nguyên `startedAt`, F5 giữ nguyên đáp án, cờ đánh dấu & đồng hồ không reset (`29:59 → 29:57`). **Trâm xác nhận (`22/12`, `UI-R08-05`):** Đồng hồ chạy về `00:00` tự động nộp bài và hiện lịch sử làm bài kèm toast Đạt/Chưa đạt (**PASS**). |
| **MT-032** | Danh sách và trạng thái thông báo | P1 | Huy | **PASS** | — | — | API: `GET /notifications` `200` kèm `unreadCount`, đánh dấu đọc 1 tin `200`, đánh dấu tin người khác bị `404`, đánh dấu đọc tất cả `200` → `unreadCount=0`. |
| **MT-033** | Nhắc hạn và quá hạn | P1 | Tân | **PASS** | — | `BUG-BE-02 (Closed)` | `POST /notifications/reminders/run` tạo đủ 4 mốc `D-3`, `D-1`, `D-0`, `OVERDUE` (UTC+7), chống gửi trùng (`sent=0`), gia hạn reset `IN_PROGRESS`, `EMPLOYEE` `403`. **Đã đóng `BUG-BE-02` (PR #68):** ngày trong `notifications.body` hiển thị đúng UTC+7. **UAT chéo Huy (`22/12`, Azure Staging): PASS** ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)). |
| **MT-034** | Dashboard theo từng vai trò | P0 | Huy | **PASS** | — | — | API `GET /reports/dashboard` trả `200` đúng phạm vi cho cả 4 role (`ADMIN`, `HR`, `TRAINER`, `EMPLOYEE`); UI `/dashboard` hiển thị chuẩn, `0` lỗi mạng/console. |
| **MT-035** | Báo cáo và bộ lọc | P1 | Huy | **PASS** | — | — | API `HR`/`TRAINER` xem completion & quiz report `200`, bộ lọc đúng phạm vi; `EMPLOYEE` bị chặn `403` cả 2 endpoint; UI `/reports` (kể cả cập nhật PR #97) đạt **PASS** trên Azure Staging (`UI-SMOKE-02` & `ui-ux-smoke.spec.ts`). |
| **MT-036** | Competency Matrix | P0 | Trâm | **PASS** | — | — | Trâm chạy chính & Tân UAT chéo (`24/12` Azure Staging): Đủ 5 ngưỡng `INTERN=60`, `FRESHER=70`, `JUNIOR=75`, `SENIOR=85`, `LEAD=90`; `0` lỗi `NOT_ASSESSED -> UNRATED`; `EMPLOYEE` xem `/me` `200` và bị chặn matrix chung `403`. |
| **MT-037** | Tính lại và export Competency Matrix | P1 | Trâm | **PASS** | — | `BUG-DOC-02 (Closed)` | Trâm chạy chính & Tân UAT chéo (`24/12` Azure Staging, sau PR #91): `recalculate` (HR `200`, TRAINER/EMP `403`); `export` `.xlsx` khớp đủ **5 bộ lọc** (`36/36` NV Thiếu hụt, `1/1` lọc gộp tên + sheet `Position Summary` khớp), `EMPLOYEE` `403`. Spec quyền export `TRAINER` đã đồng bộ. |
| **MT-038** | Tìm kiếm nhân sự Mock HRM | P1 | Tân | **PASS** | — | — | `GET /hrm/employees`: lọc `Software Engineering` (`3` NV, `200`), `ACTIVE` (`4`), `RESIGNED` (`1`), status sai `400`, thiếu/sai `x-api-key` `401`, HR JWT `200`, Employee JWT `403`. **UAT chéo Huy (`22/12`, Azure Staging): PASS** ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)). |
| **MT-039** | Đồng bộ HRM tạo/cập nhật/đổi cấp bậc | P1 | Tân | **PASS** | — | — | `POST /hrm/sync-users` trả đúng chuỗi `CREATED` (`path-onboarding-java-30days`) → `UPDATED` → `POSITION_CHANGED` (`FRESHER -> JUNIOR`); DB `users` & `hrm_sync_logs` khớp đủ `3` dòng. **UAT chéo Huy (`22/12`, Azure Staging): PASS**. |
| **MT-040** | Đồng bộ nhân sự nghỉ việc | P0 | Tân | **PASS** | — | `BUG-DOC-02 (Closed)` | Sync `RESIGNED` trả `201`, `action=DEACTIVATED`, `isActive=false`; token cũ `/auth/me` `401`, login lại `401`; DB `is_active=false, token_version=1`. Spec cột `hrm_sync_logs.status/message` đã đồng bộ. **UAT chéo Huy (`22/12`, Azure Staging): PASS**. |
| **MT-041** | HRM bỏ qua bản ghi không tồn tại | P1 | Tân | **PASS** | — | — | Sync `RESIGNED` email chưa tồn tại trả `201`, `action=SKIPPED`, `status=SKIPPED`, `userId=null`; DB `users=0`, `hrm_sync_logs` ghi `SKIPPED`. **UAT chéo Huy (`22/12`, Azure Staging): PASS**. |
| **MT-042** | Healthcheck | P1 | Tân | **PASS** | — | `BUG-OPS-01 (Closed)` | 5/5 container `healthy`; `GET /api/v1/health` `200` (`database=connected`, `redis=connected`); `GET /nginx-health` `200 ok`. **Đã đóng `BUG-OPS-01` (PR #68) & UAT chéo Huy (`22/12`, Azure Staging): PASS** (`Content-Type: text/plain` không trùng, đủ 3 security header). |
| **MT-043** | Kiểm tra responsive cơ bản | P1 | Trọng | **PASS** | — | — | Desktop `1440×900` / `1280×800` & Mobile `375×812` trên tất cả các tuyến chính đạt `0px` tràn ngang (`UI-SMOKE-01`, `UI-SMOKE-02`, `UI-SMOKE-05` PASS trên Azure Staging `26/12`). |
| **MT-044** | Loading, empty state và lỗi mạng | P1 | Trọng | **PASS** | — | `BUG-FE-01 (Closed)` | **Đã đóng `BUG-FE-01` (PR #71):** Khi Backend trả `502` / mất kết nối, ứng dụng giữ nguyên phiên đăng nhập (không xóa token, không đá về `/login`), hiện banner lỗi kết nối kèm nút `"Thử lại"` hồi phục `200 OK`. Đã xác minh tự động PASS tại `UI-SMOKE-04` trên Azure Staging (`26/12`). |

---

## 3. Tổng Hợp Đóng Bug Đợt 44 Test Case Chức Năng

| Nhóm Bug | Người phụ trách xử lý | Còn mở | Tình trạng xử lý & Xác minh độc lập (tính tới 26/12/2026) |
| :--- | :--- | :---: | :--- |
| **Frontend (UI / Auth Guard / Error Handling)** | **Thanh Trọng** | **0** *(4/4 đã đóng)* | `BUG-FE-01` (`MT-044`), `BUG-FE-02` (`MT-006`), `BUG-FE-03` (`MT-004`), `BUG-FE-04` (`MT-010`) — đã fix ở **PR #71** và xác minh độc lập PASS trên Staging. |
| **DevOps / Infra / Backend Fix** | **Minh Tân** | **0** *(4/4 đã đóng)* | `BUG-OPS-01` (`MT-042`), `BUG-OPS-02` (`MT-001` — JWT `45m`), `BUG-BE-02` (`MT-033` — UTC+7), `BUG-BE-03` (`MT-024` — `403 NOT_ENROLLED`) — đã fix ở **PR #68** và xác minh độc lập PASS (`BUG-BE-01` đóng theo chốt policy `MT-019`). |
| **Tài liệu `test-case-plan` & Chốt Spec** | **Đức Huy** | **0** *(Đã xong)* | `BUG-DOC-01`, `BUG-DOC-02` & `BUG-DOC-03` đã cập nhật đồng bộ toàn bộ spec. |
| **Quiz & Competency** | **Ngọc Trâm** | **0** | Không phát sinh bug chức năng (`8/8` ca UAT chéo PASS; hoàn tất bước hết giờ `00:00` ở `MT-031` ngày 22/12). |

---

## 4. Kết Quả Kiểm Thử Tự Động & Mở Rộng Chốt Tuần 9 (`develop` @ `eeff5bd`, 26/12/2026)

| Hạng mục kiểm chứng | Công cụ / Môi trường | Kết quả |
| :--- | :--- | :--- |
| **Backend Lint (`oxlint`) & Typecheck (`tsc --noEmit`)** | Docker builder (`develop` @ `eeff5bd`) | **PASS** — `0 warnings, 0 errors` (`119` files), `nest build` & `prisma generate` PASS |
| **Backend Unit Tests (Jest ESM)** | Docker builder (`develop` @ `eeff5bd`) | **229/229 PASS** (`17/17` suites, `8.33s`) |
| **Playwright UI Smoke (`npm --prefix e2e run test:ui-smoke`)** | Azure Staging (`https://novatech-lms.duckdns.org` @ `eeff5bd`) | **19/19 PASS** (`1.6m`, `0` lỗi Console/Hydration, `0px` tràn ngang `1440×900` & `375×812`, đã đồng bộ mock `/reports/course-options` cho PR #97) |
| **Route 20 `/audit-logs` (`UI-R20-01..03`, PR #87)** | Azure Staging (`24/12`) | **3/3 PASS** (đủ 6 badge hành động, bộ lọc, phân trang, retry lỗi 500, RBAC `403` cho HR/Trainer/Employee — chờ Huy UAT chéo) |
| **AI Tutor RAG (PR #82)** | Azure Staging (`GEMINI_API_KEY` thật) | **PASS** (`gemini-embedding-001` + `gemini-3.5-flash-lite` + trích dẫn nguồn bài học & phạm vi khóa học) |
| **Content Bank (`backend/prisma/content-bank/`, PR #96, #98, #99)** | Backend `exceljs@4` + `unpdf@3` (`develop` @ `eeff5bd`) | **PASS (`0` lỗi)** — `12/20` khóa `READY_TEST` (`5/5` Onboarding + `5/5` Cloud + `JAV-L1-01` + `REA-L1-01`), `13/13` Video khớp URL Master, `14/14` MD sạch, `12/12` PDF không lỗi font `< 2 MB`, `17/17` file Quiz đủ `230/230` câu |

> **Lưu ý tách bạch phạm vi:** Các lỗi giao diện UI/UX phát sinh trong đợt rà soát 113 mục Tuần 9 (`BUG-UI-02/03/04/06/07/08/09/10`; đã đóng `BUG-UI-01`, `BUG-UI-05`, `UI-RISK-03`, `UI-RISK-06`) được theo dõi và nghiệm thu độc lập trong [UI-UX-TEST-PLAN.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/UI-UX-TEST-PLAN.md) để giữ bảng 44 kịch bản chức năng này minh bạch theo đúng chuẩn UAT.

### 4.1 Cập nhật tự động hóa sau PR #101–#106 (28/12/2026 @ `0fade77`)

*(Ghi chú bổ sung: Bảng kết quả thực thi thủ công 44/44 ở Mục 1–3 giữ nguyên nguyên trạng snapshot chốt Tuần 9 ngày 26/12/2026 @ `eeff5bd`; phần dưới đây ghi nhận số liệu kiểm thử tự động và cổng CI mới nhất sau PR #101–#106.)*

| Hạng mục kiểm chứng | Phạm vi & Chi tiết cập nhật (`develop` @ `0fade77`) | Kết quả |
| :--- | :--- | :--- |
| **Backend Unit Tests (Jest)** | **17 suites / 258/258 runtime tests** (246 khai báo tĩnh) — mở rộng độ phủ cho quản lý phòng ban, gia hạn hàng loạt, phiên bản đề thi, nhật ký quản trị 35 hành động và bảo vệ khóa tài khoản HRM | **258/258 PASS** |
| **Playwright API E2E (`e2e/tests/`)** | **5 files / 19 tests** — xác minh hợp đồng API xuyên suốt các luồng xác thực, khóa học, ghi danh, quiz và HRM | **19/19 PASS** |
| **Playwright UI Smoke E2E (`e2e/ui-tests/`)** | **5 files / 26 runtime tests** (23 khai báo tĩnh; **+7 kịch bản mới** sau PR #100): `admin-users.spec.ts` (4), `ai-tutor.spec.ts` (2), `audit-logs.spec.ts` (5), `session.spec.ts` (2), `ui-ux-smoke.spec.ts` (13) — phủ CRUD/chuyển nhân sự phòng ban, gia hạn hàng loạt đa trang, drill-down quá hạn Dashboard, phiên bản đề & `attemptId`, nhật ký hủy ghi danh & before/after sửa đề, bản vá hover sidebar Linux CI (`4de609a`) | **26/26 PASS** |
| **Cổng CI (`.github/workflows/ci.yml`, PR #105 `8faf93a`)** | Siết chặt Frontend ESLint (`npm run lint`, bỏ `|| true`) và tự động chạy `npm run test:ui-smoke` (tự khởi chạy BE + FE qua `playwright.ui.config.ts`) trên mọi push/PR vào `main`/`develop`, xuất artifact `playwright-ui-smoke-report` | **Đã tích hợp & bật chặn lỗi** |
| **UAT chéo Route 20 `/audit-logs` (`UI-R20-01..04`)** | Đức Huy kiểm thử chéo trực tiếp trên Azure Staging (`29/12/2026`, desktop `1440×900` & mobile `375×812`, 6 `<optgroup>` / 35 hành động, RBAC `403` cho HR/Trainer/Employee) + `audit-logs.spec.ts` 5/5 PASS ([WEEK9-CROSS-UAT-DUC-HUY.md](./WEEK9-CROSS-UAT-DUC-HUY.md)) | **4/4 PASS** |
