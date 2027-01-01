# Danh mục Test Case — Corporate LMS

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.5 — đồng bộ hiện trạng repository (38 nhóm kịch bản `LMS-TC-01`–`LMS-TC-38`) |
| Ngày cập nhật | 02/01/2027 (nhánh `develop` sau PR #101–#131, commit `9489640`) |
| Mã dự án | DT02 — Corporate LMS (NovaTech Solutions) |
| Phạm vi tự động hóa | 17 suites / 279/279 Jest unit tests (+ 4 NestJS Supertest E2E), 7 files / 27 API E2E (`e2e/tests/`), 5 files / 26 UI Smoke E2E (`e2e/ui-tests/`), 1 kịch bản tải `k6` 150 VU (`e2e/load-test/lms-150vu.js`) |

## 1. Mục đích và quy ước

Danh mục này chuyển các yêu cầu chức năng trong [SRS](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md) (`FR-001`–`FR-082`, gồm `FR-008`), 15 Use Case
trong [USE-CASES](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md), tiêu chí trong
[ACCEPTANCE-CRITERIA](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md) và 33 quy tắc trong
[BUSINESS-RULES-CATALOG](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-RULES-CATALOG.md) thành các kịch bản có thể chạy
tự động hoặc kiểm thử UAT. Mã `LMS-TC-xx` trong tài liệu này độc lập với mã `TC01–TC26`
đang dùng trong Playwright API E2E và mã `MT-001–MT-044` trong bộ test thủ công.

| Thuộc tính | Quy ước |
|---|---|
| P0 | Luồng cốt lõi hoặc rủi ro bảo mật/toàn vẹn; cần chạy trước demo/release. |
| P1 | Chức năng vận hành quan trọng; chạy sau P0. |
| P2 | UAT nhẹ, cấu hình/vận hành hoặc phụ thuộc quyết định phạm vi. |
| Unit / API / E2E / UAT | Mức kiểm thử phù hợp; có thể phối hợp nhiều mức. |
| Có automation | Có test liên quan trong repository; chỉ ghi Pass khi có kết quả chạy cụ thể. |
| Gap | Chưa có test trực tiếp hoặc cần phát triển/cấu hình trước khi nghiệm thu. |

### Dữ liệu và điều kiện chung

- Môi trường kiểm thử dùng PostgreSQL (24 bảng, 10 enum, 11 migrations), Redis, backend (16 controllers / 91 REST endpoints), frontend (20 routes) và seed data riêng; không chạy các kịch bản thay đổi dữ liệu trên production.
- Tài khoản demo mặc định: `admin@novatech.com`, `trainer@novatech.com`, `huan.nguyen@novatech.com` và `fresher.java@novatech.com`. Mật khẩu lấy từ `SEED_DEMO_PASSWORD`; không ghi mật khẩu thật vào báo cáo.
- Dữ liệu tạo mới phải dùng email/mã nhân viên duy nhất và được dọn sau test nếu không cần giữ làm bằng chứng.
- Với test phụ thuộc deadline, timezone, `STRICT_LESSON_ORDER`, email hoặc AI provider, phải ghi cấu hình thực tế cùng kết quả; không mặc định hóa điểm đang chờ Product Owner xác nhận.

## 2. Test case chức năng

### 2.1 Tài khoản, xác thực, phòng ban và quyền

#### LMS-TC-01 — Đăng nhập và phiên JWT (P0)

- **Truy vết:** FR-001, FR-006; UC-01; AC-UC01-01, AC-UC01-02, AC-UC01-05; BRC-24.
- **Vai trò/dữ liệu:** lần lượt Employee, Trainer, HR, Admin; tài khoản sai mật khẩu và tài khoản bị vô hiệu hóa.
- **Thực hiện:** đăng nhập với thông tin hợp lệ; gọi `/auth/me` bằng bearer token; thử token không hợp lệ/hết hạn; đăng nhập sai thông tin.
- **Mong đợi:** token và hồ sơ/role đúng; request không xác thực bị từ chối; đăng nhập sai không cấp token. Claim `exp - iat` khớp biến `JWT_EXPIRES_IN=45m` (= 2.700 giây + `sessionStorage`) và phiên `auth_sessions` cố định 8 giờ kèm xoay vòng HttpOnly cookie `lms_refresh` qua `POST /api/v1/auth/refresh` (PR #68 & PR #84).
- **Mức/bằng chứng:** Unit và E2E (CI); `auth.service.spec.ts` (9 tests), Playwright `lms-e2e.spec.ts` (TC05), `auth-session.spec.ts` (1 test) và `session.spec.ts` (2 tests).

#### LMS-TC-02 — Đổi mật khẩu bắt buộc, đăng xuất và thu hồi token (P0)

- **Truy vết:** FR-002–003; UC-01, UC-02; AC-UC01-03–04, AC-UC02-01–03.
- **Vai trò/dữ liệu:** tài khoản `mustChangePassword=true`; mật khẩu mới hợp lệ, không hợp lệ và mật khẩu hiện tại sai.
- **Thực hiện:** gọi API nghiệp vụ trước khi đổi mật khẩu; đổi bằng dữ liệu hợp lệ; dùng token cũ sau đổi mật khẩu/đăng xuất; xem và cập nhật hồ sơ.
- **Mong đợi:** tài khoản bị giới hạn cho tới khi đổi mật khẩu; token cũ bị từ chối; chỉ cập nhật trường hồ sơ được phép và không thể đổi role/tài khoản khác.
- **Mức/bằng chứng:** Unit có sẵn trong `auth.service.spec.ts` (9 tests); xác minh luồng UI đổi mật khẩu/đăng xuất vẫn cần E2E hoặc UAT.

#### LMS-TC-03 — Quản trị người dùng, Nhật ký quản trị và bảo vệ Admin cuối (P0)

- **Truy vết:** FR-004, FR-006, FR-007; UC-03; AC-UC03-01–05; BRC-26.
- **Vai trò/dữ liệu:** Admin; user hợp lệ, email/mã nhân viên trùng; Trainer và Employee không có quyền quản trị.
- **Thực hiện:** tạo/cập nhật user, đổi role, khóa/mở khóa, xóa mềm; thử tự khóa, tự hạ quyền, xóa/hạ quyền Admin hoạt động cuối cùng; tra cứu `/audit-logs` (`GET /users/audit-logs`); lặp thao tác bằng role không được phép.
- **Mong đợi:** CRUD hợp lệ thành công và ghi vết bất biến vào `user_audit_logs` trong cùng transaction (mở rộng 35 hành động thuộc 6 nhóm, không lưu mật khẩu/mã băm); dữ liệu trùng bị từ chối; backend chặn thao tác nguy hiểm và mọi thao tác trái quyền.
- **Mức/bằng chứng:** Unit `users.service.spec.ts` (26 tests), `auth.service.spec.ts` (9 tests); UI E2E (CI) `admin-users.spec.ts` (4 tests), `audit-logs.spec.ts` (5 tests).

#### LMS-TC-04 — Tìm kiếm, lọc, phân trang và phạm vi danh sách user (P1)

- **Truy vết:** FR-005–006; UC-03.
- **Vai trò/dữ liệu:** Admin/HR/Trainer; ít nhất 30–150 user gồm nhiều role, phòng ban và trạng thái.
- **Thực hiện:** truy vấn theo từ khóa, bộ lọc, page/limit (`10/15/25/50`); Trainer truy vấn danh sách và thử tìm HR/Admin.
- **Mong đợi:** tổng số, trang và bản ghi đúng; bảng Admin cố định cột khi cuộn và thu gọn bộ lọc trên mobile; Trainer chỉ thấy Employee active cùng trường dữ liệu rút gọn theo quyền.
- **Mức/bằng chứng:** Unit `users.service.spec.ts` (26 tests), UI E2E (CI) `admin-users.spec.ts`; chưa có API E2E phạm vi đầy đủ.

### 2.2 Khóa học, học liệu và lộ trình

#### LMS-TC-05 — CRUD khóa học, chuẩn 4 nhóm kỹ năng, sở hữu và xuất bản (P0)

- **Truy vết:** FR-010–011, FR-016; UC-04; AC-UC04-01–02, AC-UC04-05–06; BRC-21.
- **Vai trò/dữ liệu:** Trainer A, Trainer B, Admin; khóa học nháp/đã giao/đang có lịch sử; `skillName` hợp lệ thuộc 4 nhóm `COURSE_SKILLS` (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`) và giá trị ngoài danh mục.
- **Thực hiện:** tạo và cập nhật khóa; gửi `skillName` thiếu hoặc ngoài 4 nhóm chuẩn; Trainer B thử sửa khóa của A; publish khóa thiếu module/lesson; đổi code, unpublish hoặc xóa khóa đang được giao; lặp thao tác với Admin.
- **Mong đợi:** chỉ chấp nhận 4 nhóm kỹ năng chuẩn (`400 BAD_REQUEST` nếu sai); quyền sở hữu áp dụng phía backend; publish chỉ thành công khi đủ điều kiện; thay đổi ảnh hưởng enrollment/lịch sử bị chặn theo quyền; ghi nhật ký `COURSE_*`.
- **Mức/bằng chứng:** Unit `courses.service.spec.ts` (17 tests); thiếu E2E toàn luồng Course Builder.

#### LMS-TC-06 — Quản lý module, lesson, upload `.md` và thứ tự nội dung (P1)

- **Truy vết:** FR-012–013, FR-016; UC-04; AC-UC04-04; BRC-27.
- **Vai trò/dữ liệu:** Trainer sở hữu khóa, Trainer khác và Admin; lesson VIDEO, PDF, MARKDOWN (tệp `.md` UTF-8 `<= 1 MB` và tệp lỗi) cùng loại không hợp lệ.
- **Thực hiện:** thêm/sửa/xóa/sắp xếp module và lesson; upload `.md` hợp lệ/sai định dạng/quá 1 MB; nhập URL video vào bài PDF; thay đổi cấu trúc đã có enrollment/quiz attempt.
- **Mong đợi:** cấu trúc và thứ tự được lưu chính xác; dữ liệu sai bị validation `400` từ chối; xóa module/lesson ghi `MODULE_DELETE`/`LESSON_DELETE` và sửa nội dung ghi `LESSON_CONTENT_CHANGE`; lịch sử học/thi được bảo vệ.
- **Mức/bằng chứng:** Unit `modules.service.spec.ts` (9 tests), `lessons.service.spec.ts` (21 tests); thiếu E2E builder.

#### LMS-TC-07 — Upload, đọc và xóa PDF có kiểm soát quyền (P1)

- **Truy vết:** FR-014–015; UC-04, UC-09; AC-UC04-03; BRC-27.
- **Vai trò/dữ liệu:** PDF hợp lệ ≤20 MB; file sai magic bytes/đuôi giả; file quá 20 MB; Employee chưa ghi danh hoặc lesson bị khóa.
- **Thực hiện:** upload và tải PDF; thử upload file sai/quá cỡ; đọc file khi chưa ghi danh/chưa mở khóa; Trainer khác thử xóa file.
- **Mong đợi:** chỉ PDF hợp lệ trong giới hạn được lưu; truy cập và xóa tuân quyền, enrollment và trạng thái mở khóa; không lộ file được bảo vệ.
- **Mức/bằng chứng:** Unit `files.service.spec.ts` (7 tests); cần E2E kiểm tra luồng upload qua giao diện nếu UI upload thuộc phạm vi tự động hóa.

#### LMS-TC-08 — Quản lý, kiểm định và phân quyền Learning Path (P1)

- **Truy vết:** FR-020–021; UC-06; AC-UC06-01–04.
- **Vai trò/dữ liệu:** HR/Admin, Trainer; path có course chưa publish, thiếu quiz cuối, đang có enrollment và path hợp lệ.
- **Thực hiện:** tạo/sửa path, thêm/xóa/sắp thứ tự course; gọi validator; Trainer kiểm định nhưng thử sửa; HR sửa path đang dùng.
- **Mong đợi:** cấu trúc hợp lệ được lưu và ghi `PATH_*`; path sai trả `PATH_STRUCTURE_INVALID`; Trainer chỉ kiểm định; cấu trúc đang sử dụng bị chặn `PATH_IN_USE` theo policy.
- **Mức/bằng chứng:** Unit `learning-paths.service.spec.ts` (12 tests); UI E2E (CI) `ui-ux-smoke.spec.ts` (gỡ khóa khỏi lộ trình có xác nhận); chưa có API E2E CRUD/validator đầy đủ.

### 2.3 Giao khóa học, onboarding và tiến độ

#### LMS-TC-09 — Giao khóa học đơn/lô và deadline (P0)

- **Truy vết:** FR-022, FR-024–025; UC-07; AC-UC07-01–08; BRC-14, BRC-28.
- **Vai trò/dữ liệu:** HR, Trainer sở hữu khóa, Admin; Employee đơn lẻ/nhóm; hạn tương lai (gồm ngày hiện tại hiểu tới `23:59:59.999 Asia/Ho_Chi_Minh`), hạn quá khứ và enrollment trùng.
- **Thực hiện:** giao course cho một user/nhóm theo phòng ban hoặc cấp bậc; thử enrollment trùng, hạn sai; xem danh sách; gia hạn; hủy enrollment.
- **Mong đợi:** lưu người giao, nguồn, status và deadline; nhóm trùng được báo skipped theo API; ghi nhật ký `ENROLL`; hủy giữ lại `UserProgress` và `QuizAttempt` đồng thời ghi `UNENROLL` kèm snapshot JSONB `enrollment`.
- **Mức/bằng chứng:** Unit `enrollments.service.spec.ts` (24 tests); API E2E (CI) `week10-assignment-e2e.spec.ts` (TC19–TC21 đóng `GAP-07`); UI E2E (CI) `ui-ux-smoke.spec.ts` (ghi danh theo khóa/lộ trình và gia hạn).

#### LMS-TC-10 — Giao Learning Path (P0)

- **Truy vết:** FR-023–025; UC-08; AC-UC08-01–03.
- **Vai trò/dữ liệu:** HR/Admin; path hợp lệ/không hợp lệ; Trainer.
- **Thực hiện:** giao path hợp lệ cho user/nhóm với deadline; thử path invalid và thử gọi bằng Trainer.
- **Mong đợi:** chỉ path hợp lệ và role được phép tạo `PathEnrollment`; response thể hiện số tạo mới/bỏ qua và nguồn giao; lỗi không tạo enrollment một phần ngoài hợp đồng.
- **Mức/bằng chứng:** Unit `enrollments.service.spec.ts` (24 tests); API E2E (CI) `week10-assignment-e2e.spec.ts` (TC20–TC21 đóng `GAP-07`); UI E2E (CI) `ui-ux-smoke.spec.ts` (ghi danh lộ trình).

#### LMS-TC-11 — Onboarding Fresher 30 ngày (P0)

- **Truy vết:** FR-024, FR-026; UC-13; AC-UC13-06.
- **Vai trò/dữ liệu:** nhân sự FRESHER chưa có onboarding path; FRESHER đã có path; nhân sự cấp bậc khác.
- **Thực hiện:** tạo/đồng bộ nhân viên; kiểm tra path, nguồn enrollment và deadline; lặp đồng bộ để kiểm tra không tạo gán trùng.
- **Mong đợi:** Fresher đủ điều kiện được gán onboarding path mặc định một lần; deadline bằng thời lượng cấu hình (30 ngày trong demo); role khác, Fresher đã có path và tài khoản đang khóa (`isActive=false`) không bị gán sai/trùng.
- **Mức/bằng chứng:** Playwright `lms-e2e.spec.ts` (TC03), unit `auth.service.spec.ts` (9) và `hrm.service.spec.ts` (12); cần đối chiếu rõ deadline 30 ngày trong E2E.

#### LMS-TC-12 — Enrollment, trạng thái, gia hạn và lưu lịch sử (P1)

- **Truy vết:** FR-024–025; UC-07, UC-08, UC-12; AC-UC07-05–09; BRC-15, BRC-28, BRC-30.
- **Vai trò/dữ liệu:** Employee, người giao, HR/Admin; `IN_PROGRESS`, `COMPLETED` và enrollment quá hạn; khóa học đã xóa mềm.
- **Thực hiện:** xem enrollment theo từng role; cập nhật/gia hạn deadline (đơn lẻ và hàng loạt); hủy enrollment; kiểm tra progress/quiz attempt và báo cáo sau hủy hoặc sau xóa mềm khóa học.
- **Mong đợi:** quyền xem/sửa đúng scope; gia hạn chuyển `OVERDUE -> IN_PROGRESS`, reset reminder cũ và gửi `DEADLINE_REMINDER`; hủy bảo toàn lịch sử học/thi kèm audit `UNENROLL`; khóa xóa mềm ẩn khỏi danh sách học/nhắc hạn nhưng giữ lượt `COMPLETED` trong báo cáo.
- **Mức/bằng chứng:** Unit `enrollments.service.spec.ts` (24 tests), `reports.service.spec.ts` (17 tests), `notifications.service.spec.ts` (6 tests); API E2E (CI) `week10-assignment-e2e.spec.ts` (TC19–TC21); UI E2E (CI) `ui-ux-smoke.spec.ts`, `audit-logs.spec.ts`.

#### LMS-TC-13 — Danh sách học tập, tiến độ và nội dung tiếp theo (P0)

- **Truy vết:** FR-030, FR-032; UC-09; AC-UC09-06–07; BRC-09, BRC-12.
- **Vai trò/dữ liệu:** Employee có course/path đang học, hoàn thành và quá hạn; học phần không có quiz xuất bản và toàn bộ bài học là tùy chọn.
- **Thực hiện:** mở trang học của tôi và `/progress/my-progress`; đối chiếu enrollment, phần trăm, deadline, trạng thái khóa và nội dung tiếp theo.
- **Mong đợi:** chỉ dữ liệu cá nhân được trả; tiến độ và next item tính thống nhất theo `requiredLessons(lessons, hasPublishedQuiz)` khớp trạng thái lưu.
- **Mức/bằng chứng:** Unit `progress.service.spec.ts` (13 tests), Playwright `week5-regression.spec.ts` (TC16); chưa có UI E2E toàn luồng học tập.

#### LMS-TC-14 — Hoàn thành lesson và quy tắc mở khóa (P0)

- **Truy vết:** FR-031–033; UC-09; AC-UC09-01–05, AC-UC09-07; BRC-07–12.
- **Vai trò/dữ liệu:** Employee có enrollment; lesson/module đầu và lesson/module đang khóa; chạy cả `STRICT_LESSON_ORDER` bật/tắt.
- **Thực hiện:** xem lesson mở; đánh dấu `isCompleted=true`; gửi `isCompleted=false`; truy cập nội dung chưa giao/chưa mở khóa.
- **Mong đợi:** tiến độ được lưu và cập nhật theo `requiredLessons`; thao tác `isCompleted=false` bị từ chối; nội dung ngoài enrollment trả `NOT_ENROLLED`; nội dung bị khóa trả `BR02_LOCK_CONSTRAINT`; cấu hình strict được phản ánh đúng.
- **Mức/bằng chứng:** Unit `progress.service.spec.ts` (13 tests), Playwright `week5-regression.spec.ts` (TC16); hành vi thứ tự lesson khi bật `STRICT_LESSON_ORDER=true` cần xác nhận policy.

### 2.4 Quiz và ngân hàng câu hỏi

#### LMS-TC-15 — Cấu hình quiz, trộn câu hỏi, khóa lạc quan, quản lý question bank và bảo vệ xóa quiz (P0)

- **Truy vết:** FR-016, FR-040–041; UC-05; AC-UC05-01–02, AC-UC05-04–06, AC-UC05-08; BRC-01–03, BRC-31, BRC-33.
- **Vai trò/dữ liệu:** Trainer sở hữu course/Admin; module đã có quiz; câu hỏi có 2–6 lựa chọn, đáp án, giải thích và lesson; file Excel đúng/sai mẫu; quiz đã có `QuizAttempt` hoặc `QuizSession`; cấu hình `shuffleQuestions` (`true`/`false`/invalid) và khóa lạc quan `expected`.
- **Thực hiện:** tạo/cập nhật/xóa quiz và câu hỏi; thử quiz thứ hai trong module, passing score/max attempts ngoài giới hạn, `shuffleQuestions` không phải boolean, publish quiz rỗng; thử 2 biên soạn viên cập nhật song song với `expected` (trường độc lập vs giá trị cũ đã đổi); import Excel; cả Trainer và Admin thử `DELETE /quizzes/:id` khi quiz đã có lượt/phiên thi; xóa câu hỏi bằng `DELETE /questions/:id`.
- **Mong đợi:** ràng buộc cấu hình/unique/ownership và publish quiz rỗng (`422`) áp dụng đồng nhất; `shuffleQuestions` mặc định `true` và validate boolean chặt; cập nhật trường độc lập qua `expected` trả `200`, ghi đè giá trị cũ trả `409` và không ghi audit; `QUIZ_SETTINGS_CHANGE` ghi thêm `shuffleQuestions` (`Bật`/`Tắt`); import báo lỗi dòng không hợp lệ rõ ràng; `DELETE /quizzes/:id` bị chặn `422` cho **cả ADMIN và TRAINER** khi có attempt/session; xóa câu hỏi dùng xóa mềm để bảo toàn snapshot; ghi audit `QUIZ_*`/`QUESTION_*`.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts` (26 tests); API E2E (CI) `week10-rbac-matrix.spec.ts` (TC24 — `shuffleQuestions`, khóa lạc quan `expected` `409`, `/versions*`).

#### LMS-TC-16 — Ẩn câu hỏi trước khi bắt đầu phiên và không lộ đáp án trước khi nộp (P0)

- **Truy vết:** FR-042; UC-05, UC-10; AC-UC05-03, NFR-003; BRC-33.
- **Vai trò/dữ liệu:** Employee ghi danh và quiz published (chưa mở phiên và đang trong phiên); Trainer/HR/Admin để so sánh quyền xem trước.
- **Thực hiện:** gọi `GET /quizzes/:id` trước khi `/start` và sau khi `/start`; thử đọc đáp án qua response và API học liệu; đối chiếu quyền xem trước theo role.
- **Mong đợi:** Trước khi `/start`, Employee chỉ nhận `questionCount`, lịch sử lượt thi và `questions: []`; trong phiên đang làm (`POST /start` hoặc `GET` có `activeSession`), Employee nhận câu hỏi nhưng không có `correctAnswer`/`explanation`; HR xem đề khóa published ẩn đáp án; Trainer chủ khóa/Admin xem đầy đủ đáp án.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts` (26 tests); API E2E (CI) `week10-rbac-matrix.spec.ts` (TC24); UI E2E (CI) `session.spec.ts`.

#### LMS-TC-17 — Chấm điểm, trộn thứ tự câu hỏi theo lượt và ôn tập/thi lại (P0)

- **Truy vết:** FR-043, FR-045; UC-10; AC-UC10-01–05, AC-UC10-08; BRC-01–05, BRC-33.
- **Vai trò/dữ liệu:** Employee còn lượt; đề bật và tắt `shuffleQuestions`; bộ câu trả lời dưới ngưỡng, đúng bằng ngưỡng và trên ngưỡng; đã hết lượt.
- **Thực hiện:** gọi `/start` lấy `attemptId` (kiểm tra trộn thứ tự câu khi bật `shuffleQuestions`, giữ nguyên thứ tự phương án và giữ nguyên thứ tự câu khi resume), nộp bài sai; kiểm tra điểm, trạng thái, attempt và gợi ý; thi lại đúng; thử vượt `maxAttempts`; thử submit bằng Trainer/HR/Admin.
- **Mong đợi:** chấm theo `questionId` dựa trên snapshot phiên và `passingScore`; mỗi lượt lưu kèm `versionId` (SHA-256 trên thứ tự biên soạn UUID v7 nên trộn câu không tạo phiên bản mới), `totalQuestions`, `correctCount`; trượt trả bài ôn tập, đạt cập nhật tiến độ/năng lực; hết lượt/trái role bị từ chối.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts` (26 tests), Playwright `lms-e2e.spec.ts` (TC06 fail/gợi ý/retake/pass).

#### LMS-TC-18 — Hết giờ, phiên thi bền vững PostgreSQL và khôi phục sau F5 (P1 — Đã triển khai)

- **Truy vết:** FR-044, UC-10; AC-UC10-06–07; BRC-06.
- **Vai trò/dữ liệu:** Employee làm quiz có `timeLimitMin`, đã chọn đáp án và còn timer.
- **Thực hiện:** gọi `POST /quizzes/:id/start` khởi tạo `QuizSession` trên PostgreSQL, chờ hết giờ (+ 15 giây ân hạn mạng) kiểm tra xử lý `EXPIRED`; đang làm bài thì refresh trang (F5), tiếp tục làm và nộp kèm `attemptId`.
- **Mong đợi:** hết giờ + 15 giây ghi 1 lượt `EXPIRED` (`0%`) và trả `422`; F5 khôi phục nguyên vẹn `QuizSnapshot` (kể cả thứ tự câu hỏi của phiên), đáp án đã chọn và mốc thời gian gốc từ PostgreSQL `QuizSession`; `POST /submit` bắt buộc truyền `attemptId`.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts` (26 tests), UI E2E (CI) `session.spec.ts` (2 tests) và Manual UAT `MT-031` PASS.

### 2.5 Thông báo, báo cáo, năng lực và HRM

#### LMS-TC-19 — Thông báo cá nhân và trạng thái đã đọc (P1)

- **Truy vết:** FR-050–051; UC-11; AC-UC11-01.
- **Vai trò/dữ liệu:** hai user có notification riêng; thông báo chưa đọc/đã đọc.
- **Thực hiện:** xem danh sách/unread count; đánh dấu từng thông báo và tất cả; thử đọc/sửa thông báo của user khác.
- **Mong đợi:** số lượng và trạng thái đọc được cập nhật; không thể xem hoặc thay đổi thông báo người khác.
- **Mức/bằng chứng:** Unit `notifications.service.spec.ts` (6 tests); API E2E còn thiếu.

#### LMS-TC-20 — Nhắc deadline, quá hạn và chống gửi trùng (P1)

- **Truy vết:** FR-050, FR-052; UC-11; AC-UC11-02–05; BRC-16–18.
- **Vai trò/dữ liệu:** enrollment `IN_PROGRESS` tại D-3, D-1, D-0, quá hạn; gia hạn qua `POST /enrollments/extend`; nhiều lần chạy cùng ngày.
- **Thực hiện:** chạy reminder job; lặp job; gia hạn deadline và chạy lại; kiểm tra notification cho học viên/người giao và scheduler timezone.
- **Mong đợi:** đúng loại nhắc theo `Asia/Ho_Chi_Minh`; trạng thái quá hạn chuyển `OVERDUE`; không tạo trùng; sau gia hạn các khóa `reminder:<id>:*` cũ được xóa và thông báo `DEADLINE_REMINDER` mới được tạo đúng `dedupeKey`; email chỉ nghiệm thu khi mailer được cấu hình.
- **Mức/bằng chứng:** Unit `notifications.service.spec.ts` (6 tests), `enrollments.service.spec.ts` (24 tests); cron/email integration chưa có test môi trường.

#### LMS-TC-21 — Dashboard, báo cáo, bộ lọc và phạm vi dữ liệu (P0)

- **Truy vết:** FR-060–061; UC-12; AC-UC12-01–03, AC-UC12-07; BRC-28.
- **Vai trò/dữ liệu:** Employee, Trainer, HR, Admin; nhiều phòng ban, course (gồm khóa đã xóa còn lịch sử), position, enrollment và bộ lọc Năm/Quý.
- **Thực hiện:** lấy dashboard (`roster`, `monthlyAttempts`), completion report, quiz score report, `course-options`; thử filter ngày/phòng ban/cấp bậc/năm/quý (gồm trường hợp truyền `quarter` thiếu `year`); gọi endpoint bằng role khác nhau và không có token.
- **Mong đợi:** dữ liệu cá nhân/Trainer scope/toàn tổ chức đúng role; lọc Năm/Quý chuẩn giờ Việt Nam (`400` nếu thiếu `year`); mỗi nhân viên chỉ xếp vào một trạng thái học tập; `401`/`403` cho caller không đủ quyền.
- **Mức/bằng chứng:** Unit `reports.service.spec.ts` (17 tests); Playwright `week4-reports.spec.ts` (TC07–TC09), `week5-regression.spec.ts` (TC18), `week10-rbac-matrix.spec.ts` (TC25), UI E2E (CI) `ui-ux-smoke.spec.ts`.

#### LMS-TC-22 — Competency Matrix 4 nhóm kỹ năng chuẩn và tính lại năng lực (P0)

- **Truy vết:** FR-062–063; UC-12; AC-UC12-05–06; BRC-20–23.
- **Vai trò/dữ liệu:** năm cấp bậc; user active có kết quả/không có kết quả/có lượt `EXPIRED`; HR/Admin; Trainer trong phạm vi.
- **Thực hiện:** truy vấn ma trận theo cấp bậc; đối chiếu 4 cột kỹ năng cố định (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`) và ngưỡng 60/70/75/85/90%; xác minh lượt `EXPIRED` bị bỏ qua; so sánh `PASSED`, `GAP`, `NOT_ASSESSED` (`"—"` trên UI) và `UNRATED`; tính lại bằng HR/Admin rồi thử bằng Employee/Trainer.
- **Mong đợi:** chỉ tính `EMPLOYEE` active, bỏ lượt `EXPIRED`, lấy best score theo quiz và trung bình theo 4 nhóm kỹ năng; trạng thái/ngưỡng đúng; recalculate chỉ cho HR/ADMIN.
- **Mức/bằng chứng:** Unit `competency.service.spec.ts` (18 tests), `reports.service.spec.ts` (17 tests); Playwright `week5-regression.spec.ts` (TC17–TC18), `week10-rbac-matrix.spec.ts` (TC25), UI E2E (CI) `ui-ux-smoke.spec.ts`.

#### LMS-TC-23 — Export ma trận năng lực Excel 5 bộ lọc (P1)

- **Truy vết:** FR-064; UC-12; AC-UC12-04; BRC-21–22.
- **Vai trò/dữ liệu:** HR/Admin/Trainer được phép và Employee không được phép.
- **Thực hiện:** áp dụng 5 bộ lọc (`department`, `position`, `learningPathId`, `status`, `search`) và export file; kiểm tra status, MIME type, tên file, chữ ký XLSX, 4 cột kỹ năng cố định, nhãn `"Chưa đánh giá"` và sheet `Position Summary`; gọi bằng Employee.
- **Mong đợi:** tệp `.xlsx` khớp danh sách đang lọc được tải xuống; role không đủ quyền nhận `403`.
- **Mức/bằng chứng:** Unit `reports.service.spec.ts` (17 tests); Playwright `week4-reports.spec.ts` (TC07–TC08), UI E2E (CI) `ui-ux-smoke.spec.ts`.

#### LMS-TC-24 — Mock HRM: xác thực, lọc danh sách và validation (P1)

- **Truy vết:** FR-070; UC-13; AC-UC13-01.
- **Vai trò/dữ liệu:** API key hợp lệ/không hợp lệ; JWT HR/Admin; status và filter hợp lệ/sai.
- **Thực hiện:** đọc danh sách nhân sự theo phòng ban/trạng thái; gọi thiếu credential, API key sai và filter sai.
- **Mong đợi:** chỉ credential/role hợp lệ được chấp nhận; danh sách lọc đúng; input sai trả lỗi validation.
- **Mức/bằng chứng:** Playwright `lms-e2e.spec.ts` (TC02), `week4-hrm.spec.ts` (TC-HRM-01); unit `auth.service.spec.ts` (9 tests).

#### LMS-TC-25 — HRM sync: tạo, cập nhật, đổi cấp bậc, nghỉ việc, bảo vệ tài khoản khóa và bỏ qua/lỗi (P1)

- **Truy vết:** FR-070; UC-13; AC-UC13-02–04, AC-UC13-07; BRC-32.
- **Vai trò/dữ liệu:** nhân viên mới/trùng; promotion Fresher→Junior; `RESIGNED`; tài khoản đang bị khóa thủ công (`isActive=false`); nhân sự có phòng ban không thuộc `departments`; tài khoản đã xóa mềm; payload sai.
- **Thực hiện:** sync từng trường hợp; đối chiếu user, `isActive`, `tokenVersion`, action/status và sync log trong DB; thử batch có bản ghi lỗi.
- **Mong đợi:** phân loại `CREATED`/`UPDATED`/`POSITION_CHANGED`/`DEACTIVATED`/`SKIPPED`/`FAILED` đúng; tài khoản bị khóa giữ nguyên `isActive=false` và không tự gán lộ trình; phòng ban không hợp lệ hoặc tài khoản xóa mềm trả `FAILED`; nhân viên nghỉ việc bị vô hiệu hóa và thu hồi token; lỗi từng bản ghi không làm hỏng các bản ghi hợp lệ khác.
- **Mức/bằng chứng:** Unit `hrm.service.spec.ts` (12 tests), `position-mapper.util.spec.ts` (13 tests); Playwright `lms-e2e.spec.ts` (TC03–TC04), `week4-hrm.spec.ts` (TC-HRM-02–04).

#### LMS-TC-26 — HRM Sync Logs và Training Status (P1)

- **Truy vết:** FR-071; UC-13; AC-UC13-05.
- **Vai trò/dữ liệu:** HR/Admin được phép; Employee/Trainer không được phép; log nhiều trang.
- **Thực hiện:** truy vấn danh sách/chi tiết log và training status với phân trang/lọc phòng ban; thử role không được phép.
- **Mong đợi:** dữ liệu và trang đúng; chỉ HR/Admin xem được theo policy.
- **Mức/bằng chứng:** Playwright `week4-reports.spec.ts` (TC07, TC10), `week5-regression.spec.ts` (TC18), UI E2E (CI) `ui-ux-smoke.spec.ts`; cần assertion đầy đủ về schema và scope trong API test.

### 2.6 Kịch bản mở rộng sau PR #101–#106 (Cập nhật 28/12/2026)

#### LMS-TC-33 — Quản trị danh mục phòng ban và điều chuyển nhân sự nguyên tử (P1)

- **Truy vết:** FR-008; UC-03; AC-UC03-06–07; BRC-29.
- **Vai trò/dữ liệu:** Admin (toàn quyền), HR/Trainer (chỉ `GET /users/departments`, không nhận `userCount`); phòng ban còn nhân sự, phòng ban rỗng, tên trùng không phân biệt hoa/thường và chuỗi `"unassigned"`.
- **Thực hiện:** tạo, đổi tên, xóa phòng ban; thử xóa phòng ban còn nhân sự hoạt động; điều chuyển nhân sự theo chế độ `SELECTED` (qua nhiều trang) và `ALL` kèm `expectedCount` đúng/lệch; kiểm tra tài khoản bị khóa và lịch sử học/thi sau khi chuyển.
- **Mong đợi:** đổi tên đồng bộ `users.department` qua FK `ON UPDATE CASCADE`; xóa phòng ban còn nhân sự bị chặn `409`; điều chuyển chạy trong transaction `Serializable`, trả `409` nếu lệch `expectedCount`, chuyển cả tài khoản bị khóa, bảo toàn `UserProgress`/`QuizAttempt` và ghi `DEPARTMENT_*`/`PROFILE_UPDATE`.
- **Mức/bằng chứng:** Unit `users.service.spec.ts` (26 tests); UI E2E (CI) `admin-users.spec.ts` (2 ca mới: quản lý phòng ban + chọn lọc/chuyển toàn phòng trước khi xóa).

#### LMS-TC-34 — Gia hạn ghi danh hàng loạt đa khóa/lộ trình và thông báo gia hạn (P0)

- **Truy vết:** FR-025, FR-050; UC-07, UC-08, UC-11; AC-UC07-09; BRC-17, BRC-19, BRC-30.
- **Vai trò/dữ liệu:** HR/Admin (`COURSE`, `PATH`, `MIXED`) và Trainer (`COURSE` thuộc phạm vi); danh sách ghi danh nhiều trang gồm `OVERDUE`, `IN_PROGRESS` và `COMPLETED`; `previousDeadline` khớp và xung đột.
- **Thực hiện:** gọi `POST /api/v1/enrollments/extend` với lô đa khóa/lộ trình và chọn từng lượt trên nhiều trang; thử gửi `previousDeadline` cũ, mục `COMPLETED`, hạn mới `<=` hạn cũ hoặc Trainer gia hạn `PATH`.
- **Mong đợi:** xung đột `previousDeadline` trả `409`, mục không hợp lệ trả `400`, Trainer gia hạn `PATH`/ngoài phạm vi trả `403` và rollback toàn bộ lô; khi hợp lệ chuyển `OVERDUE -> IN_PROGRESS`, xóa `reminder:<id>:*`, tạo `DEADLINE_REMINDER` (`extension:<type>:<id>:<iso>`) và ghi `DEADLINE_CHANGE`.
- **Mức/bằng chứng:** Unit `enrollments.service.spec.ts` (24 tests); API E2E (CI) `week10-assignment-e2e.spec.ts` (TC19–TC21); UI E2E (CI) `ui-ux-smoke.spec.ts` (gia hạn theo chương trình & theo học viên qua nhiều trang `MIXED`).

#### LMS-TC-35 — Phiên thi bền vững `QuizSession`, tra cứu lịch sử phiên bản đề và chặn xóa quiz (P0)

- **Truy vết:** FR-016, FR-041, FR-044; UC-05, UC-10; AC-UC05-06–07, AC-UC10-01, AC-UC10-06–07; BRC-06, BRC-31.
- **Vai trò/dữ liệu:** Employee đang làm bài trong khi Trainer/Admin sửa hoặc xóa mềm câu hỏi; Admin và Trainer chủ khóa tra cứu phiên bản đề; Admin và Trainer thử xóa quiz đã có `QuizAttempt`/`QuizSession`.
- **Thực hiện:** Employee gọi `POST /quizzes/:id/start` mở `QuizSession`, sửa câu hỏi trên DB, sau đó nộp bằng `attemptId` của phiên đã mở; gọi `GET /quizzes/:id/versions` và `GET /quizzes/:id/versions/:versionId`; gọi `DELETE /quizzes/:id` bằng cả Admin và Trainer.
- **Mong đợi:** bài thi vẫn chấm theo `QuizSnapshot` đóng băng lúc mở đề, chống nộp đúp bằng `idempotencyKey = attemptId`, lưu `versionId` (SHA-256); Admin và Trainer chủ khóa xem được danh sách và chi tiết từng phiên bản đề; `DELETE /quizzes/:id` bị chặn `422` cho cả Admin và Trainer.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts` (26 tests); API E2E (CI) `week10-rbac-matrix.spec.ts` (TC24); UI E2E (CI) `session.spec.ts` (ca `"Làm bài theo phiên bản đã mở và nộp đúng mã phiên"`).

#### LMS-TC-36 — Nhật ký quản trị 35 hành động (6 nhóm), lọc thay đổi đề và snapshot hủy ghi danh (P1)

- **Truy vết:** FR-007, FR-025; UC-03, UC-07; AC-UC03-05, AC-UC07-07; BRC-26, BRC-30.
- **Vai trò/dữ liệu:** Admin xem `/audit-logs` (`GET /users/audit-logs`); HR bị chặn truy cập; bản ghi `UNENROLL` (có `enrollment` JSONB) và `QUIZ_SETTINGS_CHANGE` (đối tượng phi tài khoản `targetEmail = null`, có `changedFields`, `previousValue`, `newValue`).
- **Thực hiện:** lọc theo các nhóm thao tác mở rộng (`COURSE_DELETE`, `PATH_REORDER`, `DEPARTMENT_RENAME`, `LESSON_DELETE`, `MODULE_DELETE`, `QUIZ_SETTINGS_CHANGE`, `UNENROLL`), kiểm tra hiển thị chi tiết trước/sau trên cả Desktop và Mobile 375px.
- **Mong đợi:** bộ lọc đủ 35 hành động; dòng `UNENROLL` hiển thị ngày giao, hạn và tiến độ cũ; dòng `QUIZ_SETTINGS_CHANGE` hiển thị từng giá trị trước → sau mà không hiển thị email rỗng/giả; `0px` tràn ngang ở 375px; HR bị chặn `403`.
- **Mức/bằng chứng:** Unit `users.service.spec.ts` (26), `enrollments.service.spec.ts` (24), `quiz.service.spec.ts` (26 — gồm `QUIZ_SETTINGS_CHANGE` trường `shuffleQuestions` PR #124); UI E2E (CI) `audit-logs.spec.ts` (5 tests, gồm 2 ca mới cho `UNENROLL` và `QUIZ_SETTINGS_CHANGE`).

#### LMS-TC-37 — Dashboard vận hành 5 biểu đồ, drill-down quá hạn và điều hướng 3 nhóm PR #106 (P1)

- **Truy vết:** FR-060, FR-062, NFR-012; UC-12; AC-UC12-07; BRC-20–22.
- **Vai trò/dữ liệu:** ADMIN, HR, TRAINER truy cập `/dashboard` (`Tổng quan đào tạo`) với dữ liệu quá hạn theo phòng ban và chương trình.
- **Thực hiện:** chọn bộ lọc Năm/Quý; kiểm tra thanh điều hướng sidebar thu gọn/ghim và 3 nhóm menu PR #106 (`Đào tạo`, `Theo dõi và báo cáo`, `Quản trị hệ thống`); bấm liên kết chương trình quá hạn trên Dashboard để chuyển sang `/enrollments` và mở hộp thoại gia hạn.
- **Mong đợi:** `/enrollments` giữ nguyên tham số kỳ giao (`from`/`to`), phạm vi (`pathId`/`department`) và trạng thái `OVERDUE` xuyên suốt tới modal gia hạn; quyền ẩn/hiện `/users`, `/audit-logs`, `/hrm`, nút tạo khóa/lộ trình/tính lại điểm khớp vai trò.
- **Mức/bằng chứng:** Unit `reports.service.spec.ts` (17 tests); UI E2E (CI) `ui-ux-smoke.spec.ts` (ca Dashboard drill-down & bộ 3 ca khung quản trị ADMIN/HR/TRAINER).

#### LMS-TC-38 — Bảo vệ tài khoản khóa khi đồng bộ HRM, chuẩn 4 kỹ năng khóa học và tiến độ `requiredLessons` (P1)

- **Truy vết:** FR-011, FR-031, FR-070; UC-04, UC-09, UC-13; AC-UC04-06, AC-UC09-07, AC-UC13-07; BRC-09, BRC-12, BRC-21, BRC-32.
- **Vai trò/dữ liệu:** dữ liệu HRM chứa nhân sự đang bị khóa thủ công (`isActive=false`), phòng ban không hợp lệ và tài khoản xóa mềm; khóa học tạo mới ngoài 4 kỹ năng chuẩn; học phần không có quiz xuất bản và mọi bài học có `isRequired=false`.
- **Thực hiện:** chạy đồng bộ HRM cho 3 nhóm tài khoản; gọi `POST /courses` với kỹ năng ngoài `COURSE_SKILLS`; tính tiến độ và mở khóa cho học phần toàn bài tùy chọn trên `unlock-engine`, `courses`, `enrollments`, `learning-paths`.
- **Mong đợi:** HRM giữ `isActive=false`, không tự gán lộ trình và ghi log `INITIATED` rõ ràng; từ chối phòng ban không tồn tại và tài khoản xóa mềm (`FAILED`); `POST /courses` chỉ chấp nhận 4 kỹ năng chuẩn; 4 phân hệ tính thống nhất `requiredLessons`.
- **Mức/bằng chứng:** Unit `hrm.service.spec.ts` (12), `courses.service.spec.ts` (17), `progress.service.spec.ts` (13), `enrollments.service.spec.ts` (24), `learning-paths.service.spec.ts` (12).

## 3. Test nền tảng và phi chức năng

#### LMS-TC-27 — RBAC xuyên suốt bốn vai trò (P0)

- **Truy vết:** FR-006, NFR-001–003; mọi UC có endpoint được bảo vệ.
- **Thực hiện:** với từng Employee/Trainer/HR/Admin, gọi endpoint được phép và endpoint cấm; thử không token, token hết hạn và token bị thu hồi.
- **Mong đợi:** backend trả `401`/`403` nhất quán; không truy cập chéo dữ liệu, không lộ đáp án/file/nội dung; ẩn menu ở frontend không được xem là bằng chứng thay cho kiểm tra API.
- **Mức/bằng chứng:** Unit `auth.service.spec.ts` (9), `users.service.spec.ts` (26), Playwright `week4-reports.spec.ts` (TC07), `week5-regression.spec.ts` (TC18), `week10-rbac-matrix.spec.ts` (5 tests: TC22–TC26 đóng `GAP-08`), `ui-ux-smoke.spec.ts`.

#### LMS-TC-28 — Healthcheck và trạng thái dependency (P1)

- **Truy vết:** UC-14; NFR-006; AC-UC14-01–02.
- **Thực hiện:** gọi health endpoint khi backend, PostgreSQL, Redis sẵn sàng; lần lượt làm từng dependency unavailable trên môi trường kiểm thử cô lập.
- **Mong đợi:** endpoint public phản ánh trạng thái healthy/degraded và dependency lỗi cụ thể; phục hồi dependency thì trạng thái trở lại đúng.
- **Mức/bằng chứng:** Playwright `lms-e2e.spec.ts` (TC01) chỉ xác minh health cơ bản; kịch bản dependency failure còn thiếu.

#### LMS-TC-29 — Hợp đồng lỗi, phân trang và validation API (P1)

- **Truy vết:** NFR-007; FR-005, FR-022–025.
- **Thực hiện:** gửi payload sai, ID không tồn tại, trùng dữ liệu, query page/limit biên và lỗi nghiệp vụ; kiểm tra envelope khi bật/tắt cấu hình.
- **Mong đợi:** status/errorCode/field lỗi ổn định theo hợp đồng; phân trang đúng, giới hạn query hợp lệ; không trả lỗi success-shaped hoặc stack trace nhạy cảm.
- **Mức/bằng chứng:** Unit `common.spec.ts` (17 tests — gồm 10 test cấu hình HTTP ở PR #129) và các service spec; API contract test tổng thể cho 91 endpoints còn thiếu.

#### LMS-TC-30 — Cấu hình, bảo mật dữ liệu, triển khai và tải (P2)

- **Truy vết:** NFR-004–006, NFR-008–012; BRC-34.
- **Thực hiện:** xác minh production không dùng secret mặc định và mặc định tắt Swagger (`ENABLE_SWAGGER=false`); rà log không có credential; xác minh giới hạn/định dạng PDF và `.md`; chạy smoke test Docker Compose/Nginx sau Caddy (`TRUST_PROXY_HOPS=2`); chạy kịch bản tải `k6` 150 VU và diễn tập backup/restore.
- **Mong đợi:** cấu hình an toàn; log không lộ bí mật; upload bị giới hạn; tải 150 VU đạt lỗi `< 1%`, `p95 < 1,500 ms`; khôi phục dữ liệu toàn vẹn.
- **Mức/bằng chứng:** CI (`ci.yml`), CD (`cd.yml`), `common.spec.ts` (17 tests), báo cáo tải `k6` 150 VU PASS (`LOAD-TEST-150VU-REPORT.md`: `16,113` req, `0.00%` lỗi, `p95 = 809.76 ms`) và diễn tập Backup/Restore RTO `2.00s` (`staging-demo-runbook.md` Mục 5.4). Phần Production security review (mã hóa tệp PDF at-rest `GAP-17`, backup off-site) vẫn mở cho Phase 2.

#### LMS-TC-31 — AI Tutor RAG (P2 — Đã triển khai & verify Staging; ngoài 44 ca MVP)

- **Truy vết:** FR-080–082, UC-15 (PR #64–#66, #82, #84); AC-UC15-01; BRC-25; liên quan D-11.
- **Vai trò/dữ liệu:** Employee có/không có enrollment; bài học mở/khóa; provider AI có/không cấu hình; nguồn RAG liên quan/không liên quan.
- **Thực hiện:** kiểm tra `GET /ai/status`, quyền nội dung `NOT_ENROLLED`/`BR02_LOCK_CONSTRAINT`, trích dẫn nguồn `[Nguồn X]`, xác minh lịch sử `citations`, giới hạn lượt hỏi (15 câu/60s) và lỗi provider.
- **Mong đợi:** nội dung chỉ lấy từ học liệu được phép; bài khóa/không ghi danh bị chặn; câu trả lời dẫn nguồn phù hợp; lỗi provider trả `503` rõ ràng.
- **Mức/bằng chứng:** Unit `ai.service.spec.ts` (32 tests), Playwright UI E2E (CI) `ai-tutor.spec.ts` (2 runtime tests: 1440px & 375px) và xác minh PASS trên Staging với `GEMINI_API_KEY` thật (PR #100); giữ ngoài 44 ca UAT chức năng MVP đợt này (`N/A`).

#### LMS-TC-32 — UAT giao diện theo vai trò (P2)

- **Truy vết:** NFR-012; UC-01–13; AC-UC12-07.
- **Thực hiện:** chạy các luồng đăng nhập, học, biên soạn, giao bài, báo cáo và quản trị trên UI bằng đúng role ở cả `1440×900` và `375×812`; kiểm tra trạng thái tải/rỗng/lỗi (`502` offline banner), điều hướng 3 nhóm PR #106 và màn hình 403.
- **Mong đợi:** menu/trang phù hợp role; `0` lỗi console/hydration, `0px` tràn ngang; lỗi và kết quả thao tác rõ ràng; giao diện không thay thế các kiểm tra backend.
- **Mức/bằng chứng:** Playwright UI E2E (CI) gồm 5 file / **26 runtime tests** (`ui-ux-smoke.spec.ts` 13, `audit-logs.spec.ts` 5, `admin-users.spec.ts` 4, `session.spec.ts` 2, `ai-tutor.spec.ts` 2); Cross-UAT đạt **`121/122` PASS** sau PR #125, #126, #130 (chỉ còn 1 mục chờ dữ liệu >15 thông báo cho `BUG-UI-04`) tại [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md).

## 4. Ma trận truy vết đầy đủ Functional Requirements

| Yêu cầu SRS | Test case |
|---|---|
| FR-001 | LMS-TC-01 |
| FR-002–003 | LMS-TC-02 |
| FR-004 | LMS-TC-03 |
| FR-005 | LMS-TC-04 |
| FR-006 | LMS-TC-01–05, LMS-TC-27 |
| FR-007 | LMS-TC-03, LMS-TC-36 |
| FR-008 | LMS-TC-33 |
| FR-010 | LMS-TC-05 |
| FR-011 | LMS-TC-05, LMS-TC-38 |
| FR-012–013 | LMS-TC-06 |
| FR-014–015 | LMS-TC-07 |
| FR-016 | LMS-TC-05–06, LMS-TC-15, LMS-TC-35 |
| FR-020–021 | LMS-TC-08 |
| FR-022, FR-024 | LMS-TC-09 |
| FR-023 | LMS-TC-10 |
| FR-025 | LMS-TC-09–10, LMS-TC-12, LMS-TC-34, LMS-TC-36 |
| FR-026 | LMS-TC-11 |
| FR-030, FR-032 | LMS-TC-13 |
| FR-031 | LMS-TC-14, LMS-TC-38 |
| FR-033 | LMS-TC-14 |
| FR-040 | LMS-TC-15 |
| FR-041 | LMS-TC-15, LMS-TC-35 |
| FR-042 | LMS-TC-16 |
| FR-043, FR-045 | LMS-TC-17 |
| FR-044 | LMS-TC-18, LMS-TC-35 |
| FR-050 | LMS-TC-19–20, LMS-TC-34 |
| FR-051 | LMS-TC-19 |
| FR-052 | LMS-TC-20 |
| FR-060 | LMS-TC-21, LMS-TC-37 |
| FR-061 | LMS-TC-21 |
| FR-062 | LMS-TC-22, LMS-TC-37 |
| FR-063 | LMS-TC-22 |
| FR-064 | LMS-TC-23 |
| FR-070 | LMS-TC-24–25, LMS-TC-38 |
| FR-071 | LMS-TC-26 |
| FR-080–082 | LMS-TC-31 |

## 5. Kết quả chạy và số liệu kiểm chứng (`02/01/2027`, `develop` sau PR #101–#131, commit `9489640`)

### 5.1 Tổng hợp theo tầng kiểm thử và CI Gate (`.github/workflows/ci.yml`)

| Nhóm | Lệnh / phạm vi | Kết quả / trạng thái xác minh |
|---|---|---|
| Frontend ESLint & Build | `cd frontend && npm run lint && npm run build` | **Pass trên CI:** ESLint chạy nghiêm ngặt (bỏ `|| true`), production build Next.js đủ 20 routes. |
| Backend Lint & Build | `cd backend && npm run lint && npx nest build` | **Pass** trên CI; Prisma generate + migrate (11 migrations / 24 bảng / 10 enum) + seed chạy trước khi test. |
| Backend Unit Tests (Jest ESM) | `cd backend && npm test` | **Pass (02/01/2027):** **17 suites / 279/279 runtime tests** *(tăng +10 ca ở PR #129 trong `common.spec.ts`)*. |
| NestJS Supertest E2E (cục bộ) | `cd backend && npm run test:e2e` | **1 suite / 4 tests** (`backend/test/app.e2e-spec.ts`, cập nhật ở PR #129; tách ngoài CI). |
| Playwright API E2E (`e2e/tests/`) | `cd e2e && npm run test:e2e` | **7 files / 27 runtime tests** (gồm `TC19–TC26` đóng `GAP-07`/`GAP-08`) chạy bắt buộc trong CI, upload `playwright-e2e-report`. |
| Playwright UI Smoke E2E (`e2e/ui-tests/`) | `cd e2e && npm run test:ui-smoke` | **5 files / 26 runtime tests** (23 khai báo `test(` tĩnh) chạy trực tiếp trong CI, upload `playwright-ui-smoke-report`. |
| Load Test `k6` & Backup/Restore (PR #131) | `e2e/load-test/lms-150vu.js` & `pg_dump`/`pg_restore` | **PASS trên Azure Staging (`01/01/2027`):** `150 VU`, `16,113` req (`97.36 req/s`), `0.00%` lỗi, `p95 = 809.76 ms`; Data Restore RTO **`2.00s`**, khớp `11/11` bảng và `20/20` PDF. |
| Manual Functional & UI/UX UAT | 44 kịch bản chức năng (`MT-001`–`MT-044`) + 122 mục UI/UX | **44/44 MT PASS** ([full-44-manual-test-results.md](../archive/full-44-manual-test-results.md)); **`121/122` UI/UX PASS** sau PR #125, #126, #130 (chỉ còn 1 mục `BUG-UI-04` chờ dữ liệu >15 thông báo) tại [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md). |
| Content Bank & AI RAG Staging | `backend/prisma/content-bank/` & `import-training-data.ts` | **20/20 khóa (380 câu hỏi, 13 lộ trình, 20 PDF `6.4 MB`) + AI Tutor RAG `43/43` bài (`674` đoạn)** đã nạp và xác minh trên Azure Staging (`31/12/2026`). |

### 5.2 Phân bổ chi tiết 17 Backend Unit Test Suites (279/279 runtime tests)

| File spec (`backend/src/`) | Số runtime test | Phạm vi chính |
|---|---:|---|
| `ai/ai.service.spec.ts` | 32 | RAG `pgvector`, quyền bài mở khóa, trích dẫn `[Nguồn X]`, lịch sử `citations`, Redis rate limit 15/60s |
| `users/users.service.spec.ts` | 26 | CRUD user, bảo vệ Admin cuối, audit logs 35 hành động, CRUD phòng ban & chuyển nhân sự `Serializable` |
| `quiz/quiz.service.spec.ts` | 26 | Cấu hình quiz, trộn câu hỏi `shuffleQuestions` (+4 ca PR #124), khóa lạc quan `expected` (`409`), ẩn câu hỏi trước phiên & ẩn đáp án, `QuizSession` PostgreSQL, snapshot/versionId SHA-256 theo UUID v7, timeout `+15s`, `/versions*`, chặn xóa quiz cả ADMIN/TRAINER |
| `enrollments/enrollments.service.spec.ts` | 24 | Giao khóa/lộ trình, tìm kiếm `search` + escape wildcard, `POST /enrollments/extend` đa khóa/lộ trình nguyên tử + `previousDeadline`, hủy ghi danh snapshot `UNENROLL`, fallback lộ trình Content Bank `lp-frs-01` |
| `lessons/lessons.service.spec.ts` | 21 | CRUD lesson, upload `.md` UTF-8 `<= 1 MB`, chặn URL video trên bài PDF, audit nội dung |
| `competency/competency.service.spec.ts` | 18 | 4 nhóm kỹ năng cố định `COURSE_SKILLS`, tổng hợp `positionSummary` 5 cấp bậc trước lọc `position` (`BUG-UI-08`), bỏ `EXPIRED`, ngưỡng 5 cấp bậc, phạm vi TRAINER, recalculate |
| `courses/courses.service.spec.ts` | 17 | CRUD khóa học, validate 4 `COURSE_SKILLS`, publish, quyền sở hữu, `requiredLessons`, audit khóa học |
| `reports/reports.service.spec.ts` | 17 | Dashboard (`roster`, `monthlyAttempts`), lọc `year`/`quarter`, `course-options`, khóa đã xóa, export Excel 5 bộ lọc + giữ `Position Summary` theo danh sách sau lọc (`MT-037`) |
| `common/utils/position-mapper.util.spec.ts` | 13 | Ánh xạ cấp bậc nhân sự HRM (`INTERN`..`LEAD`) |
| `progress/progress.service.spec.ts` | 13 | Unlock engine, `requiredLessons`, thứ tự course/module, merge enrollment, cấm `isCompleted=false` |
| `hrm/hrm.service.spec.ts` | 12 | Đồng bộ HRM, bảo vệ tài khoản khóa (`isActive=false`), kiểm tra `departments`, từ chối tài khoản xóa mềm, training status & `search` |
| `learning-paths/learning-paths.service.spec.ts` | 12 | CRUD lộ trình, validator, `PATH_IN_USE`, `requiredLessons`, audit `PATH_*` |
| `auth/auth.service.spec.ts` | 9 | Login, phiên 8h `auth_sessions`, xoay vòng refresh token, logout theo phiên, `MustChangePasswordGuard` |
| `modules/modules.service.spec.ts` | 9 | CRUD học phần, thứ tự, bảo vệ cấu trúc và audit `MODULE_DELETE` |
| `common/common.spec.ts` | 17 | Error filter, request ID, cấu trúc phản hồi lỗi, phân trang và +10 ca cấu hình HTTP (`TRUST_PROXY_HOPS`, `THROTTLE_GLOBAL_LIMIT`, `ENABLE_SWAGGER` — PR #129) |
| `files/files.service.spec.ts` | 7 | Magic bytes `%PDF-`, giới hạn 20 MB, phân quyền tải/xóa file |
| `notifications/notifications.service.spec.ts` | 6 | Nhắc hạn D-3/D-1/D-0, quá hạn `OVERDUE`, dedupe, bỏ qua khóa đã xóa mềm |
| **Tổng cộng (17 suites)** | **279** | **279/279 PASS** (đối chiếu trực tiếp ngày `02/01/2027` tại `9489640`) |

### 5.3 Phân bổ chi tiết Playwright E2E Suites (27 API E2E + 26 UI Smoke E2E)

| Nhóm | File spec | Số runtime test | Phạm vi chính |
|---|---|---:|---|
| API E2E (`e2e/tests/`) | `auth-session.spec.ts` | 1 | Xoay vòng refresh token `lms_refresh` và cô lập phiên 8h |
| API E2E (`e2e/tests/`) | `lms-e2e.spec.ts` | 6 | TC01–TC06: Health, HRM, Onboarding Fresher, Login UI, Quiz fail/retake/pass |
| API E2E (`e2e/tests/`) | `week4-hrm.spec.ts` | 4 | TC-HRM-01–04: Mock HRM auth, tạo/cập nhật, đổi cấp bậc, nghỉ việc |
| API E2E (`e2e/tests/`) | `week4-reports.spec.ts` | 4 | TC07–TC10: Completion/Quiz/Competency reports, Export Excel, HRM training status |
| API E2E (`e2e/tests/`) | `week5-regression.spec.ts` | 4 | TC15–TC18: Seed data, `BR02_LOCK_CONSTRAINT`, Competency Matrix, RBAC |
| API E2E (`e2e/tests/`) | `week10-assignment-e2e.spec.ts` | 3 | TC19–TC21 (`GAP-07`): Giao khóa lẻ & lộ trình thủ công, chặn nháp/hạn quá khứ/trùng, gia hạn, hủy ghi danh, hoàn thành & đối chiếu báo cáo/năng lực |
| API E2E (`e2e/tests/`) | `week10-rbac-matrix.spec.ts` | 5 | TC22–TC26 (`GAP-08`): Ma trận phân quyền 4 vai trò trên `/users/*`, `/enrollments*`, `/learning-paths`, `/quizzes/*` (gồm `shuffleQuestions`, ẩn câu hỏi trước `/start`, khóa lạc quan `expected` `409` ở PR #124), `/reports/*`, `/hrm/*` & khóa nháp |
| UI Smoke (`e2e/ui-tests/`) | `admin-users.spec.ts` | 4 | CRUD phòng ban, chuyển nhân sự đa trang & trước khi xóa, phân trang/cố định cột, xác nhận đổi quyền/khóa |
| UI Smoke (`e2e/ui-tests/`) | `ai-tutor.spec.ts` | 2 | AI Tutor phạm vi, lịch sử, nguồn trích dẫn, rate limit và offline retry (1440px & 375px) |
| UI Smoke (`e2e/ui-tests/`) | `audit-logs.spec.ts` | 5 | Mở từ sidebar/lọc mobile, retry lỗi, chặn HR, snapshot `UNENROLL`, lọc `QUIZ_SETTINGS_CHANGE` trước/sau |
| UI Smoke (`e2e/ui-tests/`) | `session.spec.ts` | 2 | Giữ đáp án và đăng xuất đúng 8h; làm bài theo phiên bản mở và nộp kèm `attemptId` (đồng bộ mock `questionCount`/`questions: []` trước `/start` ở PR #124) |
| UI Smoke (`e2e/ui-tests/`) | `ui-ux-smoke.spec.ts` | 13 | HRM/Path confirm, ghi danh & gia hạn theo chương trình, gia hạn đa trang theo học viên (`MIXED`), Dashboard drill-down quá hạn & gia hạn, báo cáo trạng thái duy nhất, khung quản trị 3 vai trò (PR #106) + Ma trận/Export, và `UI-SMOKE-01..05` |

Không đánh dấu yêu cầu đạt chỉ vì test đã tồn tại; chỉ ghi **Pass** khi test chạy thành công trên môi trường và dữ liệu được xác định.

## 6. Tài liệu test thủ công

- [Bộ Kịch Bản Test Thủ Công](./MANUAL-TEST-CASE-SUITE.md): 44 kịch bản thực hiện qua UI/API, có tiền điều kiện, bước thực hiện, kết quả mong đợi và execution sheet.
