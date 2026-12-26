# Danh mục Test Case — Corporate LMS

## 1. Mục đích và quy ước

Danh mục này chuyển các yêu cầu chức năng trong [SRS](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md), 15 Use Case
trong [USE-CASES](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md) và tiêu chí trong
[ACCEPTANCE-CRITERIA](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md) thành các kịch bản có thể chạy
hoặc kiểm thử UAT. Mã `LMS-TC-xx` trong tài liệu này độc lập với mã `TC01–TC18`
đang dùng trong Playwright.

| Thuộc tính | Quy ước |
|---|---|
| P0 | Luồng cốt lõi hoặc rủi ro bảo mật/toàn vẹn; cần chạy trước demo/release. |
| P1 | Chức năng vận hành quan trọng; chạy sau P0. |
| P2 | UAT nhẹ, cấu hình/vận hành hoặc phụ thuộc quyết định phạm vi. |
| Unit / API / E2E / UAT | Mức kiểm thử phù hợp; có thể phối hợp nhiều mức. |
| Có automation | Có test liên quan trong repository; không đồng nghĩa đã pass lần chạy này. |
| Gap | Chưa có test trực tiếp hoặc cần phát triển/cấu hình trước khi nghiệm thu. |

### Dữ liệu và điều kiện chung

- Môi trường kiểm thử dùng PostgreSQL, Redis, backend, frontend và seed data riêng;
  không chạy các kịch bản thay đổi dữ liệu trên production.
- Tài khoản demo mặc định: `admin@novatech.com`, `trainer@novatech.com`,
  `huan.nguyen@novatech.com` và `fresher.java@novatech.com`. Mật khẩu lấy từ
  `SEED_DEMO_PASSWORD`; không ghi mật khẩu thật vào báo cáo.
- Dữ liệu tạo mới phải dùng email/mã nhân viên duy nhất và được dọn sau test nếu
  không cần giữ làm bằng chứng.
- Với test phụ thuộc deadline, timezone, `STRICT_LESSON_ORDER`, email hoặc AI
  provider, phải ghi cấu hình thực tế cùng kết quả; không mặc định hóa điểm đang
  chờ Product Owner xác nhận.

## 2. Test case chức năng

### 2.1 Tài khoản, xác thực và quyền

#### LMS-TC-01 — Đăng nhập và phiên JWT (P0)

- **Truy vết:** FR-001, FR-006; UC-01; AC-UC01-01, AC-UC01-02, AC-UC01-05.
- **Vai trò/dữ liệu:** lần lượt Employee, Trainer, HR, Admin; tài khoản sai mật
  khẩu và tài khoản bị vô hiệu hóa.
- **Thực hiện:** đăng nhập với thông tin hợp lệ; gọi `/auth/me` bằng bearer token;
  thử token không hợp lệ/hết hạn; đăng nhập sai thông tin.
- **Mong đợi:** token và hồ sơ/role đúng; request không xác thực bị từ chối; đăng
  nhập sai không cấp token. Claim `exp - iat` khớp biến `JWT_EXPIRES_IN=45m` (= 2.700 giây + `sessionStorage`) và phiên `auth_sessions` cố định 8 giờ kèm xoay vòng HttpOnly cookie `lms_refresh` qua `POST /api/v1/auth/refresh` (PR #68 & PR #84; đã đóng `BUG-OPS-02`).
- **Mức/bằng chứng:** Unit và E2E; `auth.service.spec.ts`, Playwright TC05,
  `auth-session.spec.ts` và `session.spec.ts` (đã xác minh PASS trên Staging).

#### LMS-TC-02 — Đổi mật khẩu bắt buộc, đăng xuất và thu hồi token (P0)

- **Truy vết:** FR-002–003; UC-01, UC-02; AC-UC01-03–04, AC-UC02-01–03.
- **Vai trò/dữ liệu:** tài khoản `mustChangePassword=true`; mật khẩu mới hợp lệ,
  không hợp lệ và mật khẩu hiện tại sai.
- **Thực hiện:** gọi API nghiệp vụ trước khi đổi mật khẩu; đổi bằng dữ liệu hợp lệ;
  dùng token cũ sau đổi mật khẩu/đăng xuất; xem và cập nhật hồ sơ.
- **Mong đợi:** tài khoản bị giới hạn cho tới khi đổi mật khẩu; token cũ bị từ
  chối; chỉ cập nhật trường hồ sơ được phép và không thể đổi role/tài khoản khác.
- **Mức/bằng chứng:** Unit có sẵn trong `auth.service.spec.ts`; xác minh luồng UI
  đổi mật khẩu/đăng xuất vẫn cần E2E hoặc UAT.

#### LMS-TC-03 — Quản trị người dùng, Nhật ký quản trị và bảo vệ Admin cuối (P0)

- **Truy vết:** FR-004, FR-006, FR-007; UC-03; AC-UC03-01–05.
- **Vai trò/dữ liệu:** Admin; user hợp lệ, email/mã nhân viên trùng; Trainer và
  Employee không có quyền quản trị.
- **Thực hiện:** tạo/cập nhật user, đổi role, khóa/mở khóa, xóa mềm; thử tự khóa,
  tự hạ quyền, xóa/hạ quyền Admin hoạt động cuối cùng; tra cứu `/audit-logs`
  (`GET /users/audit-logs`); lặp thao tác bằng role không được phép.
- **Mong đợi:** CRUD hợp lệ thành công và ghi vết bất biến vào `user_audit_logs`
  trong cùng transaction (không lưu mật khẩu/mã băm); dữ liệu trùng bị từ chối;
  backend chặn thao tác nguy hiểm và mọi thao tác trái quyền.
- **Mức/bằng chứng:** Unit `users.service.spec.ts`, `auth.service.spec.ts`;
  UI E2E `admin-users.spec.ts`, `audit-logs.spec.ts` (Staging `UI-R20-01..03` PASS 24/12).

#### LMS-TC-04 — Tìm kiếm, lọc, phân trang và phạm vi danh sách user (P1)

- **Truy vết:** FR-005–006; UC-03.
- **Vai trò/dữ liệu:** Admin/HR/Trainer; ít nhất 150 user gồm nhiều role và trạng
  thái.
- **Thực hiện:** truy vấn theo từ khóa, bộ lọc, page/limit; Trainer truy vấn danh
  sách và thử tìm HR/Admin.
- **Mong đợi:** tổng số, trang và bản ghi đúng; Trainer chỉ thấy Employee active
  cùng trường dữ liệu rút gọn theo quyền.
- **Mức/bằng chứng:** Unit `users.service.spec.ts`; chưa có E2E phạm vi đầy đủ.

### 2.2 Khóa học, học liệu và lộ trình

#### LMS-TC-05 — CRUD khóa học, sở hữu và xuất bản (P0)

- **Truy vết:** FR-010–011, FR-016; UC-04; AC-UC04-01–02, AC-UC04-05.
- **Vai trò/dữ liệu:** Trainer A, Trainer B, Admin; khóa học nháp/đã giao/đang
  có lịch sử.
- **Thực hiện:** tạo và cập nhật khóa; Trainer B thử sửa khóa của A; publish khóa
  thiếu module/lesson; đổi code, unpublish hoặc xóa khóa đang được giao; lặp thao
  tác với Admin.
- **Mong đợi:** quyền sở hữu được áp dụng phía backend; publish chỉ thành công
  khi đủ điều kiện; thay đổi ảnh hưởng enrollment/lịch sử bị chặn theo quyền.
- **Mức/bằng chứng:** Unit `courses.service.spec.ts`; thiếu E2E toàn luồng builder.

#### LMS-TC-06 — Quản lý module, lesson và thứ tự nội dung (P1)

- **Truy vết:** FR-012–013, FR-016; UC-04.
- **Vai trò/dữ liệu:** Trainer sở hữu khóa, Trainer khác và Admin; lesson VIDEO,
  PDF, MARKDOWN cùng loại không hợp lệ.
- **Thực hiện:** thêm/sửa/xóa/sắp xếp module và lesson; thử lưu loại lesson không
  hợp lệ; thay đổi cấu trúc đã có enrollment/quiz attempt.
- **Mong đợi:** cấu trúc và thứ tự được lưu chính xác; dữ liệu sai bị validation
  từ chối; lịch sử học/thi không bị mất hoặc bị sửa trái quyền.
- **Mức/bằng chứng:** Unit `modules.service.spec.ts`, `lessons.service.spec.ts`;
  thiếu E2E builder.

#### LMS-TC-07 — Upload, đọc và xóa PDF có kiểm soát quyền (P1)

- **Truy vết:** FR-014–015; UC-04, UC-09; AC-UC04-03.
- **Vai trò/dữ liệu:** PDF hợp lệ ≤20 MB; file sai magic bytes/đuôi giả; file quá
  20 MB; Employee chưa ghi danh hoặc lesson bị khóa.
- **Thực hiện:** upload và tải PDF; thử upload file sai/quá cỡ; đọc file khi chưa
  ghi danh/chưa mở khóa; Trainer khác thử xóa file.
- **Mong đợi:** chỉ PDF hợp lệ trong giới hạn được lưu; truy cập và xóa tuân quyền,
  enrollment và trạng thái mở khóa; không lộ file được bảo vệ.
- **Mức/bằng chứng:** Unit `files.service.spec.ts`; cần E2E kiểm tra luồng upload
  qua giao diện nếu UI upload thuộc MVP.

#### LMS-TC-08 — Quản lý, kiểm định và phân quyền Learning Path (P1)

- **Truy vết:** FR-020–021; UC-06; AC-UC06-01–04.
- **Vai trò/dữ liệu:** HR/Admin, Trainer; path có course chưa publish, thiếu quiz
  cuối, đang có enrollment và path hợp lệ.
- **Thực hiện:** tạo/sửa path, thêm/xóa/sắp thứ tự course; gọi validator; Trainer
  kiểm định nhưng thử sửa; HR sửa path đang dùng.
- **Mong đợi:** cấu trúc hợp lệ được lưu; path sai trả `PATH_STRUCTURE_INVALID`;
  Trainer chỉ kiểm định; cấu trúc đang sử dụng bị chặn theo policy.
- **Mức/bằng chứng:** Unit `learning-paths.service.spec.ts`; chưa có E2E CRUD/
  validator.

### 2.3 Giao khóa học, onboarding và tiến độ

#### LMS-TC-09 — Giao khóa học đơn/lô và deadline (P0)

- **Truy vết:** FR-022, FR-024–025; UC-07; AC-UC07-01–07.
- **Vai trò/dữ liệu:** HR, Trainer sở hữu khóa, Admin; Employee đơn lẻ/nhóm; hạn
  tương lai, hạn quá khứ và enrollment trùng.
- **Thực hiện:** giao course cho một user/nhóm theo phòng ban hoặc cấp bậc; thử
  enrollment trùng, hạn sai; xem danh sách; gia hạn; hủy enrollment.
- **Mong đợi:** lưu người giao, nguồn, status và deadline; nhóm trùng được báo
  skipped theo API; deadline theo timezone đã cấu hình; hủy giữ lại UserProgress
  và QuizAttempt.
- **Mức/bằng chứng:** Unit `enrollments.service.spec.ts`; E2E có các luồng liên
  quan nhưng chưa có assignment thủ công end-to-end.

#### LMS-TC-10 — Giao Learning Path (P0)

- **Truy vết:** FR-023–025; UC-08; AC-UC08-01–03.
- **Vai trò/dữ liệu:** HR/Admin; path hợp lệ/không hợp lệ; Trainer.
- **Thực hiện:** giao path hợp lệ cho user/nhóm với deadline; thử path invalid và
  thử gọi bằng Trainer.
- **Mong đợi:** chỉ path hợp lệ và role được phép tạo PathEnrollment; response
  thể hiện số tạo mới/bỏ qua và nguồn giao; lỗi không tạo enrollment một phần
  ngoài hợp đồng.
- **Mức/bằng chứng:** Unit `enrollments.service.spec.ts`; E2E path assignment còn
  thiếu.

#### LMS-TC-11 — Onboarding Fresher 30 ngày (P0)

- **Truy vết:** FR-024, FR-026; UC-13; AC-UC13-06.
- **Vai trò/dữ liệu:** nhân sự FRESHER chưa có onboarding path; FRESHER đã có path;
  nhân sự cấp bậc khác.
- **Thực hiện:** tạo/đồng bộ nhân viên; kiểm tra path, nguồn enrollment và
  deadline; lặp đồng bộ để kiểm tra không tạo gán trùng.
- **Mong đợi:** Fresher đủ điều kiện được gán onboarding path mặc định một lần;
  deadline bằng thời lượng cấu hình (30 ngày trong demo); role khác và Fresher
  đã có path không bị gán sai/trùng.
- **Mức/bằng chứng:** Playwright TC03 và unit auth/HRM; cần đối chiếu rõ deadline
  30 ngày, không chỉ sự tồn tại của path.

#### LMS-TC-12 — Enrollment, trạng thái, gia hạn và lưu lịch sử (P1)

- **Truy vết:** FR-024–025; UC-07, UC-08, UC-12.
- **Vai trò/dữ liệu:** Employee, người giao, HR/Admin; IN_PROGRESS, COMPLETED và
  enrollment quá hạn.
- **Thực hiện:** xem enrollment theo từng role; cập nhật deadline; chạy xử lý hủy;
  kiểm tra progress/quiz attempt sau hủy.
- **Mong đợi:** quyền xem/sửa đúng scope; trạng thái hiệu lực chính xác; lịch sử
  tiến độ và thi được bảo toàn.
- **Mức/bằng chứng:** Unit `enrollments.service.spec.ts`; coverage API tích hợp
  còn thiếu.

#### LMS-TC-13 — Danh sách học tập, tiến độ và nội dung tiếp theo (P0)

- **Truy vết:** FR-030, FR-032; UC-09; AC-UC09-06.
- **Vai trò/dữ liệu:** Employee có course/path đang học, hoàn thành và quá hạn.
- **Thực hiện:** mở trang học của tôi và `/progress/my-progress`; đối chiếu
  enrollment, phần trăm, deadline, trạng thái khóa và nội dung tiếp theo.
- **Mong đợi:** chỉ dữ liệu cá nhân được trả; tiến độ/tổng hợp và next item khớp
  trạng thái lưu.
- **Mức/bằng chứng:** Unit `progress.service.spec.ts`, Playwright TC16 kiểm tra
  progress endpoint; chưa có UI E2E toàn luồng.

#### LMS-TC-14 — Hoàn thành lesson và quy tắc mở khóa (P0)

- **Truy vết:** FR-031–033; UC-09; AC-UC09-01–05.
- **Vai trò/dữ liệu:** Employee có enrollment; lesson/module đầu và lesson/module
  đang khóa; chạy cả `STRICT_LESSON_ORDER` bật/tắt.
- **Thực hiện:** xem lesson mở; đánh dấu `isCompleted=true`; gửi
  `isCompleted=false`; truy cập nội dung chưa giao/chưa mở khóa.
- **Mong đợi:** tiến độ được lưu và cập nhật; thao tác chưa hoàn thành bị từ chối
  theo MVP; nội dung ngoài enrollment trả `NOT_ENROLLED`; nội dung bị khóa trả
  `BR02_LOCK_CONSTRAINT`; cấu hình strict được phản ánh đúng.
- **Mức/bằng chứng:** Unit `progress.service.spec.ts`, Playwright TC16; hành vi
  thứ tự lesson khi đổi cấu hình cần xác nhận policy.

### 2.4 Quiz và ngân hàng câu hỏi

#### LMS-TC-15 — Cấu hình quiz và quản lý question bank (P0)

- **Truy vết:** FR-040–041; UC-05; AC-UC05-01–02, AC-UC05-04–06.
- **Vai trò/dữ liệu:** Trainer sở hữu course/Admin; module đã có quiz; câu hỏi có
  2–6 lựa chọn, đáp án, giải thích, skill và lesson; file Excel đúng/sai mẫu.
- **Thực hiện:** tạo/cập nhật/xóa quiz và câu hỏi; thử quiz thứ hai trong module,
  passing score/max attempts ngoài giới hạn, câu hỏi sai cấu trúc; import Excel;
  xóa quiz đã có attempt.
- **Mong đợi:** dữ liệu hợp lệ được lưu; ràng buộc cấu hình/unique/ownership được
  áp dụng; import báo lỗi dòng không hợp lệ rõ ràng; lịch sử attempt được bảo vệ.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts`; chưa có E2E builder/import.

#### LMS-TC-16 — Không lộ đáp án trước khi nộp (P0)

- **Truy vết:** FR-042; UC-05, UC-10; AC-UC05-03, NFR-003.
- **Vai trò/dữ liệu:** Employee ghi danh và quiz published; Trainer/Admin để so
  sánh quyền xem trước.
- **Thực hiện:** lấy quiz/question detail trước khi nộp; thử đọc đáp án qua response
  và API học liệu; đối chiếu quyền xem trước theo role.
- **Mong đợi:** Employee không nhận `correctAnswer`/`explanation` trước khi nộp;
  quyền xem trước chỉ áp dụng đúng policy đã phê duyệt.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts`; cần rà quyền theo ma trận role
  trên API và UI.

#### LMS-TC-17 — Chấm điểm, lượt thi và ôn tập/thi lại (P0)

- **Truy vết:** FR-043, FR-045; UC-10; AC-UC10-01–05.
- **Vai trò/dữ liệu:** Employee còn lượt; bộ câu trả lời dưới ngưỡng, đúng bằng
  ngưỡng và trên ngưỡng; đã hết lượt.
- **Thực hiện:** nộp bài sai; kiểm tra điểm, trạng thái, attempt và gợi ý; thi lại
  đúng; thử vượt `maxAttempts`; thử submit bằng Trainer/HR/Admin.
- **Mong đợi:** chấm theo passing score; mỗi lượt được lưu; trượt trả bài ôn tập,
  đạt cập nhật tiến độ/năng lực; hết lượt/trái role bị từ chối.
- **Mức/bằng chứng:** Unit `quiz.service.spec.ts`, Playwright TC06 cho fail/gợi ý/
  retake/pass.

#### LMS-TC-18 — Hết giờ và khôi phục bài thi sau F5 (P1 — Đã triển khai)

- **Truy vết:** FR-044, UC-10; AC-UC10-06–07.
- **Vai trò/dữ liệu:** Employee làm quiz có `timeLimitMin`, đã chọn đáp án và còn
  timer.
- **Thực hiện:** gọi `POST /quizzes/:id/start`, chờ hết giờ kiểm tra tự nộp; đang làm bài thì refresh trang (F5),
  tiếp tục làm và so sánh lựa chọn/timer.
- **Mong đợi:** hết giờ xử lý theo `timeLimitMin` phía server; F5 không xóa
  đáp án hoặc đặt lại thời gian.
- **Mức/bằng chứng:** Unit (`quiz.service.spec.ts`) + Manual UAT **`MT-031` đã PASS** trên Staging (đối chiếu đồng bộ tới `924c455`).

### 2.5 Thông báo, báo cáo, năng lực và HRM

#### LMS-TC-19 — Thông báo cá nhân và trạng thái đã đọc (P1)

- **Truy vết:** FR-050–051; UC-11; AC-UC11-01.
- **Vai trò/dữ liệu:** hai user có notification riêng; thông báo chưa đọc/đã đọc.
- **Thực hiện:** xem danh sách/unread count; đánh dấu từng thông báo và tất cả;
  thử đọc/sửa thông báo của user khác.
- **Mong đợi:** số lượng và trạng thái đọc được cập nhật; không thể xem hoặc thay
  đổi thông báo người khác.
- **Mức/bằng chứng:** Unit `notifications.service.spec.ts`; API E2E còn thiếu.

#### LMS-TC-20 — Nhắc deadline, quá hạn và chống gửi trùng (P1)

- **Truy vết:** FR-050, FR-052; UC-11; AC-UC11-02–05.
- **Vai trò/dữ liệu:** enrollment IN_PROGRESS tại D-3, D-1, D-0, quá hạn; gia hạn;
  nhiều lần chạy cùng ngày.
- **Thực hiện:** chạy reminder job; lặp job; gia hạn deadline và chạy lại; kiểm tra
  notification cho học viên/người giao và scheduler timezone.
- **Mong đợi:** đúng loại nhắc theo `Asia/Ho_Chi_Minh`; trạng thái quá hạn chuyển
  đúng; không tạo trùng; hành vi sau gia hạn đúng dedupe key; email chỉ nghiệm
  thu khi mailer được cấu hình.
- **Mức/bằng chứng:** Unit `notifications.service.spec.ts`; cron/email integration
  chưa có test môi trường.

#### LMS-TC-21 — Dashboard, báo cáo, bộ lọc và phạm vi dữ liệu (P0)

- **Truy vết:** FR-060–061; UC-12; AC-UC12-01–03.
- **Vai trò/dữ liệu:** Employee, Trainer, HR, Admin; nhiều phòng ban, course,
  position và enrollment.
- **Thực hiện:** lấy dashboard, completion report, quiz score report; thử filter
  ngày/phòng ban/cấp bậc; gọi endpoint bằng role khác nhau và không có token.
- **Mong đợi:** dữ liệu cá nhân/Trainer scope/toàn tổ chức đúng role; filter và
  cấu trúc báo cáo hợp lệ; 401/403 cho caller không đủ quyền.
- **Mức/bằng chứng:** Unit `reports.service.spec.ts`; Playwright TC07–TC08,
  TC18.

#### LMS-TC-22 — Competency Matrix và tính lại năng lực (P0)

- **Truy vết:** FR-062–063; UC-12; AC-UC12-05–06.
- **Vai trò/dữ liệu:** năm cấp bậc; user có kết quả/không có kết quả; HR/Admin;
  Trainer trong phạm vi.
- **Thực hiện:** truy vấn ma trận theo cấp bậc; đối chiếu ngưỡng 60/70/75/85/90%;
  so sánh trạng thái `PASSED`, `GAP`, `NOT_ASSESSED` và `UNRATED`; tính lại bằng
  HR/Admin rồi thử bằng Employee/Trainer.
- **Mong đợi:** best score theo quiz và trung bình skill theo quy tắc hiện hành;
  trạng thái/ngưỡng đúng; recalculate chỉ role được phép.
- **Mức/bằng chứng:** Unit `competency.service.spec.ts`, `reports.service.spec.ts`;
  Playwright TC17–TC18.

#### LMS-TC-23 — Export ma trận năng lực Excel (P1)

- **Truy vết:** FR-064; UC-12; AC-UC12-04.
- **Vai trò/dữ liệu:** HR/Admin/Trainer được phép và Employee không được phép.
- **Thực hiện:** export file; kiểm tra status, MIME type, tên file, chữ ký XLSX;
  gọi bằng Employee.
- **Mong đợi:** tệp `.xlsx` có nội dung hợp lệ được tải xuống; role không đủ quyền
  nhận 403.
- **Mức/bằng chứng:** Unit `reports.service.spec.ts`; Playwright TC07–TC08.

#### LMS-TC-24 — Mock HRM: xác thực, lọc danh sách và validation (P1)

- **Truy vết:** FR-070; UC-13; AC-UC13-01.
- **Vai trò/dữ liệu:** API key hợp lệ/không hợp lệ; JWT HR/Admin; status và filter
  hợp lệ/sai.
- **Thực hiện:** đọc danh sách nhân sự theo phòng ban/trạng thái; gọi thiếu credential,
  API key sai và filter sai.
- **Mong đợi:** chỉ credential/role hợp lệ được chấp nhận; danh sách lọc đúng;
  input sai trả lỗi validation.
- **Mức/bằng chứng:** Playwright TC02, TC-HRM-01; unit `auth.service.spec.ts`.

#### LMS-TC-25 — HRM sync: tạo, cập nhật, đổi cấp bậc, nghỉ việc, bỏ qua/lỗi (P1)

- **Truy vết:** FR-070; UC-13; AC-UC13-02–04.
- **Vai trò/dữ liệu:** nhân viên mới/trùng; promotion Fresher→Junior; RESIGNED;
  nhân viên không tồn tại; payload sai.
- **Thực hiện:** sync từng trường hợp; đối chiếu user, token/version, action/status
  và sync log trong DB; thử batch có bản ghi lỗi.
- **Mong đợi:** phân loại CREATED/UPDATED/POSITION_CHANGED/DEACTIVATED/SKIPPED/
  FAILED đúng; nhân viên nghỉ việc bị vô hiệu hóa và token bị thu hồi; lỗi từng
  bản ghi có lý do và không làm sai các bản ghi hợp lệ.
- **Mức/bằng chứng:** Unit `hrm.service.spec.ts`; Playwright TC03–TC04,
  TC-HRM-02–04.

#### LMS-TC-26 — HRM Sync Logs và Training Status (P1)

- **Truy vết:** FR-071; UC-13; AC-UC13-05.
- **Vai trò/dữ liệu:** HR/Admin được phép; Employee/Trainer không được phép; log
  nhiều trang.
- **Thực hiện:** truy vấn danh sách/chi tiết log và training status với phân trang;
  thử role không được phép.
- **Mong đợi:** dữ liệu và trang đúng; chỉ HR/Admin xem được theo policy.
- **Mức/bằng chứng:** Playwright TC07, TC10, TC18; cần assertion đầy đủ về schema
  và scope trong API test.

## 3. Test nền tảng và phi chức năng

#### LMS-TC-27 — RBAC xuyên suốt bốn vai trò (P0)

- **Truy vết:** FR-006, NFR-001–003; mọi UC có endpoint được bảo vệ.
- **Thực hiện:** với từng Employee/Trainer/HR/Admin, gọi endpoint được phép và
  endpoint cấm; thử không token, token hết hạn và token bị thu hồi.
- **Mong đợi:** backend trả 401/403 nhất quán; không truy cập chéo dữ liệu, không
  lộ đáp án/file/nội dung; ẩn menu ở frontend không được xem là bằng chứng thay
  cho kiểm tra API.
- **Mức/bằng chứng:** Unit `auth.service.spec.ts`, một phần Playwright TC07,
  TC18; **gap**: chưa có ma trận E2E cho toàn bộ endpoint/role.

#### LMS-TC-28 — Healthcheck và trạng thái dependency (P1)

- **Truy vết:** UC-14; NFR-006; AC-UC14-01–02.
- **Thực hiện:** gọi health endpoint khi backend, PostgreSQL, Redis sẵn sàng; lần
  lượt làm từng dependency unavailable trên môi trường kiểm thử cô lập.
- **Mong đợi:** endpoint public phản ánh trạng thái healthy/degraded và dependency
  lỗi cụ thể; phục hồi dependency thì trạng thái trở lại đúng.
- **Mức/bằng chứng:** Playwright TC01 chỉ xác minh health cơ bản; kịch bản dependency
  failure còn thiếu.

#### LMS-TC-29 — Hợp đồng lỗi, phân trang và validation API (P1)

- **Truy vết:** NFR-007; FR-005, FR-022–025.
- **Thực hiện:** gửi payload sai, ID không tồn tại, trùng dữ liệu, query page/limit
  biên và lỗi nghiệp vụ; kiểm tra envelope khi bật/tắt cấu hình.
- **Mong đợi:** status/errorCode/field lỗi ổn định theo hợp đồng; phân trang đúng,
  giới hạn query hợp lệ; không trả lỗi success-shaped hoặc stack trace nhạy cảm.
- **Mức/bằng chứng:** Unit `common.spec.ts`, các service spec; API contract test
  tổng thể còn thiếu.

#### LMS-TC-30 — Cấu hình, bảo mật dữ liệu, triển khai và tải (P2)

- **Truy vết:** NFR-004–006, NFR-008–012.
- **Thực hiện:** xác minh production không dùng secret mặc định; rà log không có
  credential; xác minh giới hạn/định dạng PDF; chạy smoke test Docker Compose/
  Nginx; sau khi PO chốt workload, chạy tải 150 người dùng đồng thời và kiểm tra
  latency/error threshold, backup/restore.
- **Mong đợi:** cấu hình an toàn; log không lộ bí mật; upload bị giới hạn; deploy
  smoke test qua được. Hiệu năng/khả dụng chỉ được pass khi có ngưỡng được duyệt
  và kết quả đo.
- **Mức/bằng chứng:** file cấu hình/CI là evidence, không thay thế test triển khai;
  load, restore và production security review hiện là **gap**.

#### LMS-TC-31 — AI Tutor RAG (P2 — Đã triển khai & verify Staging; ngoài 44 ca MVP)

- **Truy vết:** FR-080–082, UC-15 (PR #64–#66, #82, #84); AC-UC15-01; liên quan D-11.
- **Vai trò/dữ liệu:** Employee có/không có enrollment; bài học mở/khóa; provider
  AI có/không cấu hình; nguồn RAG liên quan/không liên quan.
- **Thực hiện:** kiểm tra `GET /ai/status`, quyền nội dung `NOT_ENROLLED`/`BR02_LOCK_CONSTRAINT`,
  trích dẫn nguồn `[Nguồn X]`, xác minh lịch sử `citations`, giới hạn lượt hỏi
  (15 câu/60s) và lỗi provider.
- **Mong đợi:** nội dung chỉ lấy từ học liệu được phép; bài khóa/không ghi danh bị
  chặn; câu trả lời dẫn nguồn phù hợp; lỗi provider trả `503` rõ ràng.
- **Mức/bằng chứng:** Unit `ai.service.spec.ts`, Playwright UI E2E `ai-tutor.spec.ts`
  và xác minh thực tế **PASS** trên Azure Staging với `GEMINI_API_KEY` thật (PR #100);
  vẫn giữ ngoài 44 ca UAT chức năng MVP đợt này (`N/A`).

#### LMS-TC-32 — UAT giao diện theo vai trò (P2)

- **Truy vết:** NFR-012; UC-01–13.
- **Thực hiện:** chạy các luồng đăng nhập, học, biên soạn, giao bài, báo cáo và
  quản trị trên UI bằng đúng role; kiểm tra trạng thái tải/rỗng/lỗi và điều hướng.
- **Mong đợi:** menu/trang phù hợp role; lỗi và kết quả thao tác rõ ràng; giao diện
  không thay thế các kiểm tra backend.
- **Mức/bằng chứng:** Playwright TC05 kiểm tra login UI khi frontend sẵn sàng;
  chưa có component/frontend test bao phủ các luồng còn lại.

## 4. Ma trận truy vết đầy đủ Functional Requirements

| Yêu cầu SRS | Test case |
|---|---|
| FR-001 | LMS-TC-01 |
| FR-002–003 | LMS-TC-02 |
| FR-004, FR-007 | LMS-TC-03 |
| FR-005 | LMS-TC-04 |
| FR-006 | LMS-TC-01–05, LMS-TC-27 |
| FR-010–011 | LMS-TC-05 |
| FR-012–013 | LMS-TC-06 |
| FR-014–015 | LMS-TC-07 |
| FR-016 | LMS-TC-05–06 |
| FR-020–021 | LMS-TC-08 |
| FR-022, FR-024 | LMS-TC-09 |
| FR-023 | LMS-TC-10 |
| FR-025 | LMS-TC-09–10, LMS-TC-12 |
| FR-026 | LMS-TC-11 |
| FR-030, FR-032 | LMS-TC-13 |
| FR-031, FR-033 | LMS-TC-14 |
| FR-040–041 | LMS-TC-15 |
| FR-042 | LMS-TC-16 |
| FR-043, FR-045 | LMS-TC-17 |
| FR-044 | LMS-TC-18 |
| FR-050–051 | LMS-TC-19–20 |
| FR-052 | LMS-TC-20 |
| FR-060–061 | LMS-TC-21 |
| FR-062–063 | LMS-TC-22 |
| FR-064 | LMS-TC-23 |
| FR-070 | LMS-TC-24–25 |
| FR-071 | LMS-TC-26 |
| FR-080–082 | LMS-TC-31 |

## 5. Kết quả chạy của đợt rà soát (cập nhật `26/12/2026` @ `e6a5897`, PR #100)

| Nhóm | Lệnh/phạm vi | Kết quả |
|---|---|---|
| Backend unit | `cd backend && npm run test:unit -- --runInBand` | **Pass:** 17 suites, **229/229 tests** (`develop` @ `e6a5897`, sau PR #90–#97). |
| Backend typecheck/lint | `cd backend && npm run typecheck`; `npm run lint` | **Pass** (`0 warnings, 0 errors`, `119` files, `nest build` & `prisma generate` PASS). |
| Frontend build/typecheck | `cd frontend && npm run build`; `npm run typecheck` | **Pass** (đủ 20 routes gồm `/audit-logs`). |
| Playwright API E2E | `cd e2e && npm run test:e2e -- --workers=1` | **19/19 kịch bản API E2E** (`e2e/tests/`, gồm `auth-session.spec.ts`). |
| Playwright UI/UX Smoke | `cd e2e && npm run test:ui-smoke` | **Pass:** **19/19** trên Azure Staging (26/12, PR #100 — 5 file spec: `ui-ux-smoke`, `admin-users`, `audit-logs`, `ai-tutor`, `session`; `0` lỗi console/hydration, `0px` tràn ngang `1440×900` & `375×812`). |
| Manual Functional UAT | 44 kịch bản (`MT-001`–`MT-044`) | **44/44 PASS** (đóng 8/8 lỗi PR #68/#71 tại [full-44-manual-test-results.md](./full-44-manual-test-results.md)). |

Không đánh dấu yêu cầu đạt chỉ vì test đã tồn tại; chỉ ghi **Pass** khi test chạy
thành công trên môi trường và dữ liệu được xác định.

## 6. Tài liệu test thủ công

- [Bộ Kịch Bản Test Thủ Công](./MANUAL-TEST-CASE-SUITE.md): 44 kịch bản thực hiện
  qua UI/API, có tiền điều kiện, bước thực hiện, kết quả mong đợi và execution sheet.
