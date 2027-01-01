# Bộ Kịch Bản Test Thủ Công — Corporate LMS

## 1. Mục đích

Bộ test này gồm **44 kịch bản chức năng MVP v1.0** (`MT-001`–`MT-044`) dùng để test thủ công giao diện và API của Corporate LMS theo 4 vai trò:
EMPLOYEE, TRAINER, HR và ADMIN.

> **Trạng thái cập nhật (`01/01/2027` @ `5ac7018`, sau PR #101–#124):** Toàn bộ 44/44 kịch bản trong bộ này đã được thực thi và chốt **44/44 PASS** tại [full-44-manual-test-results.md](./full-44-manual-test-results.md) (giữ cố định mã `MT-001`–`MT-044` để khớp biểu mẫu Mục 11 Google Docs). Các nhãn menu/nút trong bước kiểm thử dưới đây đã được đồng bộ theo bản chuẩn hóa giao diện PR #106. Bộ kiểm thử tự động hiện đạt **269/269 Jest unit tests** (17 suites), **27 API E2E** (gồm `GAP-07`/`GAP-08` tại PR #116) và **26 Playwright UI Smoke E2E** (tích hợp chạy tự động trên CI cùng Frontend ESLint nghiêm ngặt từ PR #105), bao phủ thêm các tính năng mới ở PR #101–#124 (quản lý & chuyển nhân sự phòng ban trên `/users`, gia hạn hàng loạt đa khóa trên `/enrollments`, phiên bản đề thi, trộn câu hỏi `shuffleQuestions` + khóa lạc quan `expected` + ẩn câu hỏi trước `/start`, chặn xóa đề đã có lượt thi, 35 hành động nhật ký quản trị trên `/audit-logs`, bảo vệ tài khoản đã khóa khi đồng bộ HRM và 5 biểu đồ điều hành trên `/dashboard`) cùng checklist mở rộng tại [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md).

Tài liệu bám theo:

- [SRS](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md)
- [Use Cases](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md)
- [Acceptance Criteria](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md)
- [Test Case Catalog](./TEST-CASE-CATALOG.md)

## 2. Chuẩn bị

### 2.1 Môi trường

| Thành phần | Giá trị mặc định |
|---|---|
| Frontend | `http://localhost:3001` |
| Backend | `http://localhost:3000` |
| API prefix | `/api/v1` |
| Swagger | `http://localhost:3000/api/docs` |
| Trình duyệt | Chrome hoặc Edge phiên bản mới |

### 2.2 Tài khoản demo

| Vai trò | Email |
|---|---|
| EMPLOYEE | `fresher.java@novatech.com` hoặc `huan.nguyen@novatech.com` |
| TRAINER | `trainer@novatech.com` |
| HR | `hr@novatech.com` |
| ADMIN | `admin@novatech.com` |

Mật khẩu demo lấy từ cấu hình seed và chưa được ghi công khai. Không test mật khẩu
sai liên tục quá giới hạn đăng nhập của hệ thống.

### 2.3 Dữ liệu test cần chuẩn bị

- Một nhân viên mới có email duy nhất.
- Một khóa học nháp do Trainer A tạo.
- Một khóa học do Trainer B tạo để kiểm tra quyền sở hữu.
- Một course được giao cho Employee và một course chưa được giao.
- Một Learning Path hợp lệ và một Learning Path cấu trúc sai.
- Một quiz có câu trả lời đúng/sai và một quiz có nhiều attempts.
- Một file PDF hợp lệ nhỏ hơn 20 MB.
- Một file có đuôi `.pdf` nhưng không phải PDF.
- Hai tài khoản Employee có enrollment khác nhau.
- Deadline hôm nay, ngày mai, D-3, D-1, D-0 và một ngày trong quá khứ.

### 2.4 Quy tắc ghi kết quả

| Trạng thái | Ý nghĩa |
|---|---|
| PASS | Hoạt động đúng expected result và có bằng chứng |
| FAIL | Sai expected result hoặc phát sinh lỗi |
| BLOCKED | Chưa thể chạy do thiếu dữ liệu, cấu hình hoặc chức năng |
| N/A | Không thuộc scope/environment hiện tại |

Với mỗi FAIL, ghi: mã TC, bước gây lỗi, URL/API, request/response, ảnh màn hình,
browser log hoặc console và dữ liệu test.

## 3. Tài khoản và phân quyền

### MT-001 — Đăng nhập thành công theo từng vai trò

- **Ưu tiên:** P0
- **Vai trò:** Guest
- **Tiền điều kiện:** Tài khoản demo đang hoạt động.
- **Các bước:**
  1. Mở `/login`.
  2. Nhập đúng email và mật khẩu của một tài khoản.
  3. Chọn **Đăng nhập**.
  4. Lặp lại với Employee, Trainer, HR và Admin.
- **Kết quả mong đợi:** Đăng nhập thành công, chuyển sang `/dashboard`, tên vai trò
  hiển thị đúng và menu/navigation phù hợp vai trò.
- **Bằng chứng:** ảnh dashboard từng vai trò.

### MT-002 — Đăng nhập sai email/mật khẩu

- **Ưu tiên:** P0
- **Vai trò:** Guest
- **Các bước:**
  1. Mở `/login`.
  2. Nhập email không tồn tại hoặc mật khẩu sai.
  3. Chọn **Đăng nhập**.
- **Kết quả mong đợi:** Hiển thị thông báo lỗi, không chuyển trang, không tạo phiên
  đăng nhập; không lộ thông tin tài khoản.

### MT-003 — Trường bắt buộc khi đăng nhập

- **Ưu tiên:** P1
- **Vai trò:** Guest
- **Các bước:**
  1. Mở `/login`.
  2. Để trống email.
  3. Để trống mật khẩu.
  4. Nhấn **Đăng nhập** sau từng trường hợp.
- **Kết quả mong đợi:** Hệ thống cảnh báo phải nhập đủ email và mật khẩu; không gọi
  luồng đăng nhập thành công.

### MT-004 — Hiển thị/ẩn mật khẩu

- **Ưu tiên:** P2
- **Vai trò:** Guest
- **Các bước:**
  1. Nhập mật khẩu.
  2. Chọn biểu tượng **Hiện mật khẩu**.
  3. Chọn lại biểu tượng **Ẩn mật khẩu**.
- **Kết quả mong đợi:** Mật khẩu chuyển đúng giữa dạng che và dạng văn bản; không
  tự lưu/tiết lộ mật khẩu ngoài thao tác người dùng.

### MT-005 — Cập nhật hồ sơ cá nhân

- **Ưu tiên:** P1
- **Vai trò:** Tất cả vai trò
- **Các bước:**
  1. Đăng nhập.
  2. Mở **Hồ sơ cá nhân** (`/profile`).
  3. Cập nhật tên hiển thị hợp lệ.
  4. Lưu.
  5. Reload trang.
- **Kết quả mong đợi:** Tên mới được lưu và hiển thị sau reload; không thể tự đổi
  vai trò hoặc email quản trị.

### MT-006 — Đổi mật khẩu bắt buộc

- **Ưu tiên:** P0
- **Vai trò:** Tài khoản `mustChangePassword=true`
- **Các bước:**
  1. Đăng nhập bằng tài khoản bắt buộc đổi mật khẩu.
  2. Xác nhận hệ thống chuyển tới `/change-password`.
  3. Nhập mật khẩu hiện tại sai.
  4. Nhập mật khẩu mới không đủ chính sách.
  5. Nhập mật khẩu mới hợp lệ.
- **Kết quả mong đợi:** Không thể truy cập trang nghiệp vụ trước khi đổi mật khẩu;
  dữ liệu sai bị từ chối; mật khẩu hợp lệ được lưu và yêu cầu đổi lần đầu biến mất.

### MT-007 — Đăng xuất và thu hồi phiên

- **Ưu tiên:** P0
- **Vai trò:** Tất cả vai trò
- **Các bước:**
  1. Đăng nhập thành công.
  2. Chọn đăng xuất.
  3. Dùng nút Back trình duyệt.
  4. Thử mở lại URL trang bảo vệ.
- **Kết quả mong đợi:** Phiên kết thúc; trang bảo vệ chuyển về `/login`; thao tác
  bằng tab cũ không truy cập tiếp dữ liệu sau đăng xuất.

### MT-008 — Quản trị người dùng theo Admin

- **Ưu tiên:** P0
- **Vai trò:** ADMIN
- **Tiền điều kiện:** Mở mục **Quản lý người dùng** (`/users`).
- **Các bước:**
  1. Tạo user mới với email và mã nhân viên duy nhất.
  2. Tạo lại với email trùng.
  3. Cập nhật vai trò/cấp bậc.
  4. Khóa và mở khóa user.
  5. Xóa mềm user.
- **Kết quả mong đợi:** Bản ghi hợp lệ được lưu; bản ghi trùng bị từ chối; khóa/mở
  khóa/xóa mềm phản ánh đúng trạng thái và không thể truy cập trái quy định.

### MT-009 — Bảo vệ Admin cuối cùng

- **Ưu tiên:** P0
- **Vai trò:** ADMIN
- **Các bước:**
  1. Thực hiện thao tác tự khóa tài khoản.
  2. Thực hiện thao tác tự hạ quyền.
  3. Thử hạ quyền Admin cuối cùng còn hoạt động.
  4. Thử xóa mềm Admin cuối cùng.
- **Kết quả mong đợi:** Tất cả thao tác làm mất Admin hợp lệ đều bị từ chối với
  thông báo rõ ràng.

### MT-010 — Tìm kiếm, lọc và phân trang người dùng

- **Ưu tiên:** P1
- **Vai trò:** ADMIN (UI `/users` & API); HR, TRAINER (API `GET /api/v1/users` & modal giao bài trong **Quản lý ghi danh**)
- **Các bước:**
  1. ADMIN mở **Quản lý người dùng** (`/users`); HR và TRAINER mở modal giao bài trong **Quản lý ghi danh** (`/enrollments`) hoặc gọi API `GET /api/v1/users` (xác nhận HR/TRAINER bị chặn khi truy cập trực tiếp `/users`).
  2. Tìm theo email/tên.
  3. Lọc vai trò/cấp bậc/trạng thái nếu giao diện/API có hỗ trợ.
  4. Chuyển trang và kiểm tra phân trang `page`/`limit` (trên UI `/users` và qua API).
- **Kết quả mong đợi:** Kết quả khớp bộ lọc, phân trang đúng; ADMIN quản trị đầy đủ trên `/users`; HR/TRAINER không vào được trang quản trị `/users` nhưng tra cứu được nhân viên đúng phạm vi qua modal Giao bài/API; Trainer không xem được dữ liệu nhạy cảm của role ngoài Employee; thao tác không trả bản ghi sai scope.

## 4. Khóa học, học liệu và Learning Path

### MT-011 — Tạo khóa học và lưu bản nháp

- **Ưu tiên:** P0
- **Vai trò:** TRAINER
- **Các bước:**
  1. Mở **Quản lý khóa học** (`/courses`).
  2. Chọn **Tạo khóa học**.
  3. Nhập mã trùng/mã rỗng rồi kiểm tra validation.
  4. Nhập mã, tiêu đề, nhóm kỹ năng, mô tả, thời lượng.
  5. Lưu khóa học.
- **Kết quả mong đợi:** Dữ liệu bắt buộc được kiểm tra; khóa hợp lệ tạo thành bản
  nháp, hiển thị trong danh sách và chuyển sang builder.

### MT-012 — Quyền sở hữu khóa học

- **Ưu tiên:** P0
- **Vai trò:** TRAINER A, TRAINER B
- **Các bước:**
  1. Trainer A tạo khóa học.
  2. Trainer B tìm và mở khóa học đó.
  3. Thử sửa/xóa/publish từ URL hoặc giao diện.
  4. Lặp lại thao tác bằng tài khoản Admin.
- **Kết quả mong đợi:** Trainer B không thể sửa/xóa khóa của Trainer A; Admin có
  toàn quyền quản trị; không lộ thao tác trái quyền.

### MT-013 — Thêm module và lesson

- **Ưu tiên:** P1
- **Vai trò:** TRAINER/ADMIN
- **Các bước:**
  1. Mở **Biên soạn khóa học** (`/courses/[id]/builder`).
  2. Thêm module.
  3. Thêm lesson VIDEO, MARKDOWN và PDF.
  4. Sửa tên/thứ tự lesson.
  5. Xóa một lesson không còn tham chiếu.
- **Kết quả mong đợi:** Module/lesson lưu đúng thứ tự và loại; thay đổi hiển thị
  ngay sau reload; dữ liệu sai hoặc thiếu bị cảnh báo.

### MT-014 — Upload PDF hợp lệ và PDF sai

- **Ưu tiên:** P1
- **Vai trò:** TRAINER/ADMIN
- **Các bước:**
  1. Tải lên PDF hợp lệ dưới 20 MB.
  2. Tải lên file `.pdf` giả bằng định dạng ảnh/text.
  3. Tải lên file PDF vượt 20 MB.
  4. Reload trang và mở file hợp lệ.
- **Kết quả mong đợi:** PDF hợp lệ lưu và mở được; file sai magic bytes hoặc quá cỡ
  bị từ chối; không lưu dữ liệu file bị từ chối.

### MT-015 — Publish khóa học chưa đủ điều kiện

- **Ưu tiên:** P0
- **Vai trò:** TRAINER/ADMIN
- **Các bước:**
  1. Tạo khóa không có module.
  2. Chọn Publish.
  3. Thêm module nhưng không thêm lesson.
  4. Chọn Publish.
- **Kết quả mong đợi:** Publish bị từ chối kèm lý do rõ ràng; trạng thái khóa vẫn
  không được Published cho tới khi đủ module/lesson.

### MT-016 — Tạo và kiểm định Learning Path

- **Ưu tiên:** P0
- **Vai trò:** HR/ADMIN
- **Các bước:**
  1. Mở **Quản lý lộ trình** (`/learning-paths`).
  2. Chọn **Tạo lộ trình** và nhập tên/vị trí cấp bậc.
  3. Thêm ít nhất hai course theo thứ tự.
  4. Chọn Validate.
  5. Thêm course chưa Published hoặc thiếu quiz cuối để test lỗi.
- **Kết quả mong đợi:** Lộ trình hợp lệ lưu được thứ tự course; cấu trúc sai báo
  `PATH_STRUCTURE_INVALID` và không giao được.

### MT-017 — Phân quyền Learning Path

- **Ưu tiên:** P0
- **Vai trò:** TRAINER, HR, ADMIN
- **Các bước:**
  1. TRAINER mở **Quản lý lộ trình** (`/learning-paths`).
  2. TRAINER thử tạo/sửa/xóa lộ trình.
  3. HR và Admin thử tạo/sửa lộ trình.
- **Kết quả mong đợi:** TRAINER chỉ kiểm định được; HR/Admin quản lý được; role
  Employee không truy cập thao tác vận hành.

## 5. Giao bài, học tập và tiến độ

### MT-018 — Giao khóa học cho một nhân viên

- **Ưu tiên:** P0
- **Vai trò:** HR/ADMIN/TRAINER có quyền
- **Các bước:**
  1. Mở **Quản lý ghi danh** (`/enrollments`) và chọn giao khóa học.
  2. Chọn khóa học và một Employee.
  3. Nhập deadline trong tương lai.
  4. Xác nhận giao bài.
  5. Đăng nhập bằng Employee và mở **Khóa học của tôi**.
- **Kết quả mong đợi:** Enrollment được tạo, lưu người giao/deadline/status; Employee
  nhìn thấy khóa học được giao.

### MT-019 — Validation deadline và enrollment trùng

- **Ưu tiên:** P0
- **Vai trò:** HR/ADMIN/TRAINER
- **Các bước:**
  1. Giao khóa học với deadline là ngày quá khứ (kiểm thử âm) và deadline là ngày hôm nay (kiểm thử biên).
  2. Giao lại đúng khóa và Employee một lần nữa.
  3. Giao hàng loạt Employee đã tồn tại enrollment.
- **Kết quả mong đợi:** Deadline ngày quá khứ bị từ chối (`400`/lỗi validation); deadline
  ngày hôm nay được chấp nhận (`201`) và chuẩn hóa về `23:59:59+07:00` theo policy hiện hành;
  enrollment trùng bị xung đột (`409`) hoặc đưa vào danh sách `skipped` khi giao hàng loạt.

### MT-020 — Giao Learning Path

- **Ưu tiên:** P0
- **Vai trò:** HR/ADMIN
- **Các bước:**
  1. Chọn một Learning Path hợp lệ.
  2. Chọn một Employee hoặc nhóm.
  3. Nhập deadline.
  4. Xác nhận giao.
  5. Đăng nhập bằng Employee.
- **Kết quả mong đợi:** Tạo `PathEnrollment`, ghi nguồn giao và deadline; Employee
  thấy lộ trình trong **Khóa học của tôi**. Trainer bị chặn khi gọi thao tác giao.

### MT-021 — Onboarding Fresher 30 ngày

- **Ưu tiên:** P0
- **Vai trò:** HR/ADMIN/MOCK HRM
- **Các bước:**
  1. Tạo hoặc đồng bộ một nhân viên FRESHER mới.
  2. Kiểm tra Learning Path được gán.
  3. Kiểm tra deadline 30 ngày.
  4. Đồng bộ lại cùng nhân viên.
- **Kết quả mong đợi:** Fresher đủ điều kiện nhận onboarding path; không gán trùng;
  thông tin cấp bậc và deadline đúng cấu hình.

### MT-022 — Xem và hoàn thành lesson

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE
- **Các bước:**
  1. Mở course/lộ trình đã được giao.
  2. Mở lesson đang `UNLOCKED`.
  3. Xem nội dung.
  4. Chọn hoàn thành lesson.
  5. Reload trang.
- **Kết quả mong đợi:** Hoàn thành được lưu, phần trăm tiến độ cập nhật, trạng thái
  lesson chuyển `COMPLETED` và lesson/quiz tiếp theo có thể mở nếu đủ điều kiện.

### MT-023 — Chặn lesson/quiz chưa mở khóa

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE
- **Các bước:**
  1. Chọn lesson thuộc module/học phần chưa được mở.
  2. Mở URL trực tiếp hoặc chọn link quiz.
  3. Gọi lại sau khi hoàn thành prerequisite.
- **Kết quả mong đợi:** Khi chưa mở khóa, hệ thống từ chối bằng
  `BR02_LOCK_CONSTRAINT`; sau khi điều kiện hoàn thành, nội dung mở theo đúng quy tắc.

### MT-024 — Chặn truy cập nội dung chưa được giao

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE
- **Các bước:**
  1. Lấy URL một course/lesson/quiz/file không nằm trong enrollment.
  2. Mở trực tiếp URL hoặc gọi API tương ứng bằng Employee.
- **Kết quả mong đợi:** Backend/UI chặn truy cập, không hiển thị nội dung bảo vệ:
  API `courses`/`lessons`/`quizzes`/`files` chưa ghi danh đồng nhất trả `403 NOT_ENROLLED`
  *(đã chốt và sửa BE đồng nhất `403 NOT_ENROLLED` tại PR #68 @ `924c455`, đóng `BUG-BE-03`)*.

### MT-025 — Gia hạn và hủy enrollment

- **Ưu tiên:** P1
- **Vai trò:** HR/ADMIN/TRAINER theo scope
- **Các bước:**
  1. Mở **Quản lý ghi danh** (`/enrollments`) và chọn enrollment đang IN_PROGRESS.
  2. Chọn **Gia hạn** để cập nhật deadline sang ngày hợp lệ.
  3. Hủy enrollment bằng HR/Admin.
  4. Kiểm tra lịch sử progress và quiz attempts.
- **Kết quả mong đợi:** Deadline mới được lưu và nhắc hạn cũ reset; Trainer chỉ sửa
  enrollment thuộc phạm vi của mình; hủy enrollment không xóa lịch sử học/thi.

## 6. Quiz và ngân hàng câu hỏi

### MT-026 — Tạo quiz và câu hỏi hợp lệ

- **Ưu tiên:** P0
- **Vai trò:** TRAINER/ADMIN
- **Các bước:**
  1. Mở **Biên soạn khóa học** (`/courses/[id]/builder`).
  2. Tạo quiz gắn với module.
  3. Nhập passing score, time limit và số lượt.
  4. Thêm câu hỏi MCQ (2–6 phương án `A–F`), đáp án đúng và giải thích *(nhãn kỹ năng đánh giá kế thừa tự động từ `Course.skillName`)*.
  5. Lưu/publish quiz.
- **Kết quả mong đợi:** Quiz/câu hỏi hợp lệ được lưu (từ PR #124 có thêm tùy chọn `shuffleQuestions` mặc định bật và lưu từng trường kèm khóa lạc quan `expected` trả `409` khi chỉnh sửa đồng thời); giá trị ngoài phạm vi (`passingScore` ngoài `70–100%`, `maxAttempts` ngoài `1–20`) bị từ
  chối; cả `TRAINER` và `ADMIN` đều bị chặn `422` khi publish quiz chưa có câu active (`DEC-QUIZ-05`).

### MT-027 — Không tạo quiz trùng trong cùng module

- **Ưu tiên:** P1
- **Vai trò:** TRAINER/ADMIN
- **Các bước:**
  1. Mở module đã có quiz.
  2. Thử tạo quiz thứ hai cho module đó.
- **Kết quả mong đợi:** Hệ thống từ chối tạo quiz trùng; một module chỉ có tối đa
  một quiz theo quy tắc hiện hành.

### MT-028 — Không lộ đáp án trước khi nộp

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE
- **Các bước:**
  1. Mở quiz đang làm.
  2. Xem danh sách câu hỏi và phương án.
  3. Mở Developer Tools/Network để kiểm tra response nếu cần.
- **Kết quả mong đợi:** Từ PR #124, trước khi bấm Bắt đầu phiên, `GET /quizzes/:id` chỉ trả `questionCount`, lịch sử lượt thi và `questions: []`; sau khi bấm Bắt đầu (`POST /start`), danh sách câu hỏi không chứa `correctAnswer` hoặc `explanation` trước khi nộp bài; quiz của role không được phép làm không tạo attempt.

### MT-029 — Nộp quiz trượt và thi lại

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE
- **Các bước:**
  1. Làm quiz với toàn bộ hoặc phần lớn đáp án sai.
  2. Nộp bài.
  3. Kiểm tra điểm, trạng thái và bài ôn tập gợi ý.
  4. Thi lại với đáp án đạt.
  5. Kiểm tra trạng thái progress.
- **Kết quả mong đợi:** Điểm thấp hơn passing score trả `isPassed=false`, API trả `suggestedLessons` (`relatedLessonId` / fallback bài đầu module) và UI lớp học hiển thị danh sách bài giảng học phần để ôn tập (`DEC-QUIZ-04`); điểm đạt trả `isPassed=true`, cập nhật tiến độ/năng lực (`bestScore`) và danh sách gợi ý rỗng. Nếu còn lượt sau khi đạt, học viên vẫn được phép làm lại cải thiện điểm (`DEC-QUIZ-02`).

### MT-030 — Giới hạn lượt thi

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE
- **Các bước:**
  1. Nộp đủ số lần theo `maxAttempts`.
  2. Thử nộp lần tiếp theo.
- **Kết quả mong đợi:** Hệ thống trả lỗi `QUIZ_MAX_ATTEMPTS_REACHED`; không tạo
  attempt vượt giới hạn.

### MT-031 — Hết giờ và F5 khi làm quiz

- **Ưu tiên:** P1
- **Vai trò:** EMPLOYEE
- **Các bước:**
  1. Mở quiz có `timeLimitMin`.
  2. Chọn đáp án.
  3. Chờ hết giờ.
  4. Làm quiz khác, chọn đáp án rồi bấm F5.
- **Kết quả mong đợi:** Khi mở đề có `timeLimitMin`, gọi `POST /quizzes/:id/start` cố định mốc giờ phía server; nhấn F5 khôi phục nguyên vẹn đáp án đã chọn, cờ đánh dấu và đồng hồ tiếp tục đếm lùi (không reset); khi đồng hồ chạm `00:00`, trình duyệt tự động nộp bài (`auto-submit`), và nếu nộp quá hạn server (+ `15s` ân hạn) hệ thống ghi `1` lượt `EXPIRED` (`0%`) và trả `422`.

## 7. Thông báo, báo cáo và năng lực

### MT-032 — Danh sách và trạng thái thông báo

- **Ưu tiên:** P1
- **Vai trò:** Tất cả vai trò
- **Các bước:**
  1. Mở **Thông báo** (`/notifications`).
  2. Kiểm tra unread count.
  3. Đánh dấu một thông báo đã đọc.
  4. Chọn **Đánh dấu tất cả đã đọc**.
  5. Reload.
- **Kết quả mong đợi:** Chỉ thông báo của tài khoản được xem/sửa; unread count và
  trạng thái đã đọc cập nhật sau reload.

### MT-033 — Nhắc hạn và quá hạn

- **Ưu tiên:** P1
- **Vai trò:** Scheduler/HR/ADMIN
- **Các bước:**
  1. Chuẩn bị enrollment tại D-3, D-1, D-0 và quá hạn.
  2. Chạy nhắc hạn thủ công (nút **Gửi nhắc hạn** trên **Thông báo** hoặc API `POST /api/v1/notifications/reminders/run`).
  3. Chạy lại hai lần.
  4. Gia hạn deadline và chạy lại.
- **Kết quả mong đợi:** Tạo đúng loại nhắc theo timezone cấu hình; enrollment quá
  hạn chuyển OVERDUE; không tạo notification trùng; gia hạn reset dedupe phù hợp.

### MT-034 — Dashboard theo từng vai trò

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE, TRAINER, HR, ADMIN
- **Các bước:**
  1. Đăng nhập từng vai trò.
  2. Mở Dashboard (**Trang chủ** đối với Employee; **Tổng quan đào tạo** đối với Staff).
  3. Đối chiếu số liệu với dữ liệu progress/report.
- **Kết quả mong đợi:** Employee xem dữ liệu cá nhân; Trainer xem đúng phạm vi;
  HR/Admin xem số liệu toàn hệ thống; không hiển thị dữ liệu vai trò trái scope.

### MT-035 — Báo cáo và bộ lọc

- **Ưu tiên:** P1
- **Vai trò:** TRAINER/HR/ADMIN
- **Các bước:**
  1. Mở **Báo cáo đào tạo** (`/reports`, gồm báo cáo tiến độ hoàn thành và tab **Kết quả kiểm tra**).
  2. Lọc theo phòng ban/cấp bậc/course/path nếu có.
  3. Mở Employee account và thử truy cập API/report quản trị.
- **Kết quả mong đợi:** Báo cáo và bộ lọc trả dữ liệu đúng; Employee bị 403 khi truy
  cập report chỉ dành role vận hành.

### MT-036 — Competency Matrix

- **Ưu tiên:** P0
- **Vai trò:** EMPLOYEE/TRAINER/HR/ADMIN
- **Các bước:**
  1. Mở **Ma trận năng lực** (`/competency`).
  2. Lọc từng cấp bậc Intern, Fresher, Junior, Senior, Lead.
  3. Kiểm tra ngưỡng 60/70/75/85/90.
  4. Kiểm tra PASSED/GAP/NOT_ASSESSED và NOT_ASSESSED thành UNRATED.
- **Kết quả mong đợi:** Matrix hiển thị đúng cấu trúc, ngưỡng và trạng thái theo dữ
  liệu quiz hiện có; Employee chỉ xem hồ sơ cá nhân.

### MT-037 — Tính lại và export Competency Matrix

- **Ưu tiên:** P1
- **Vai trò:** HR/ADMIN (tính lại & export toàn hệ thống); TRAINER (export theo scope lớp); EMPLOYEE (kiểm thử âm)
- **Các bước:**
  1. Dùng HR/Admin chọn **Tính lại điểm** trên **Ma trận năng lực** (hoặc gọi `POST /api/v1/competency/recalculate`).
  2. Kiểm tra thống kê xử lý và dữ liệu matrix sau tính lại.
  3. Dùng HR/Admin chọn **Xuất Excel** (hoặc gọi `GET /api/v1/reports/competency-matrix/export`).
  4. Mở file và kiểm tra header/binary `.xlsx`.
  5. Dùng TRAINER gọi `GET /api/v1/reports/competency-matrix/export` và gọi `POST /api/v1/competency/recalculate`.
  6. Dùng EMPLOYEE gọi cả hai API tính lại và export.
- **Kết quả mong đợi:** HR/Admin tính lại và export toàn hệ thống thành công, file `.xlsx`
  hợp lệ; TRAINER export thành công (`200`) theo phạm vi lớp phụ trách nhưng bị từ chối
  (`403`) khi gọi `POST /competency/recalculate`; EMPLOYEE bị từ chối (`403`) ở cả hai API.

## 8. Mock HRM

### MT-038 — Tìm kiếm nhân sự Mock HRM

- **Ưu tiên:** P1
- **Vai trò:** HR/ADMIN hoặc API key hợp lệ
- **Các bước:**
  1. Mở **Đồng bộ nhân sự** (`/hrm`, tab **Nhân sự từ HRM**) hoặc gọi danh sách HRM theo department.
  2. Lọc status ACTIVE và RESIGNED.
  3. Gửi status không hợp lệ.
  4. Gọi thiếu API key.
- **Kết quả mong đợi:** Danh sách đúng filter; status sai và thiếu credential được
  từ chối; không có dữ liệu HRM nhạy cảm không qua xác thực.

### MT-039 — Đồng bộ HRM tạo/cập nhật/đổi cấp bậc

- **Ưu tiên:** P1
- **Vai trò:** HR/ADMIN/MOCK HRM
- **Các bước:**
  1. Sync nhân viên mới.
  2. Sync lại cùng email có dữ liệu cập nhật.
  3. Đổi position từ Fresher sang Junior.
  4. Kiểm tra user và sync log trong hệ thống.
- **Kết quả mong đợi:** Kết quả phân loại đúng `CREATED`, `UPDATED` hoặc
  `POSITION_CHANGED`; DB, job_title, position và sync log khớp request.

### MT-040 — Đồng bộ nhân sự nghỉ việc

- **Ưu tiên:** P0
- **Vai trò:** HR/ADMIN/MOCK HRM
- **Các bước:**
  1. Tạo user đang ACTIVE.
  2. Đăng nhập lấy token.
  3. Sync nhân viên với `employmentStatus=RESIGNED`.
  4. Dùng token cũ và thử đăng nhập lại.
  5. Kiểm tra sync log.
- **Kết quả mong đợi:** User bị vô hiệu hóa (`isActive=false`), token cũ không còn truy
  cập (`401`), đăng nhập lại bị từ chối; API trả `data.action = "DEACTIVATED"`, còn bản ghi
  trong `hrm_sync_logs` lưu `status = INITIATED` kèm mô tả vô hiệu hóa trong cột `message`.

### MT-041 — HRM bỏ qua bản ghi không tồn tại

- **Ưu tiên:** P1
- **Vai trò:** HR/ADMIN/MOCK HRM
- **Các bước:**
  1. Gửi status RESIGNED cho email chưa tồn tại trong LMS.
  2. Kiểm tra response.
  3. Kiểm tra sync log.
- **Kết quả mong đợi:** Hệ thống phân loại `SKIPPED`, không tạo user giả, log có
  trạng thái và lý do rõ ràng.

## 9. Health và phi chức năng cơ bản

### MT-042 — Healthcheck

- **Ưu tiên:** P1
- **Vai trò:** Không cần đăng nhập
- **Các bước:**
  1. Mở `GET /api/v1/health`.
  2. Kiểm tra trạng thái backend/PostgreSQL/Redis.
- **Kết quả mong đợi:** Trả status HTTP 200 trong môi trường khỏe và response mô tả
  đúng trạng thái phụ thuộc.

### MT-043 — Kiểm tra responsive cơ bản

- **Ưu tiên:** P1
- **Vai trò:** Tất cả vai trò
- **Các bước:**
  1. Mở login/dashboard/courses/my-learning trên desktop.
  2. Thu nhỏ cửa sổ/browser responsive.
  3. Thử nút, menu, form và bảng.
- **Kết quả mong đợi:** Không che hoặc đẩy nội dung sai, không mất nút quan trọng,
  menu và form vẫn có thể sử dụng.

### MT-044 — Loading, empty state và lỗi mạng

- **Ưu tiên:** P1
- **Vai trò:** Tất cả vai trò
- **Các bước:**
  1. Mở danh sách không có dữ liệu.
  2. Mở trang khi backend đang chậm.
  3. Ngắt backend hoặc API trong thời gian thao tác.
- **Kết quả mong đợi:** Hiển thị loading/empty/error đúng ngữ cảnh; không trắng
  trang; không tạo dữ liệu hoặc success giả khi thao tác thất bại.

## 10. Tổng hợp execution sheet

| Nhóm | Mã TC | Số lượng | Phụ trách |
|---|---|---|---|
| Tài khoản và phân quyền | MT-001–MT-010 | 10 | Huy |
| Khóa học và Learning Path | MT-011–MT-017 | 7 | Trọng |
| Giao bài, học tập và tiến độ | MT-018–MT-025 | 8 | Trọng |
| Quiz | MT-026–MT-031 | 6 | Trâm |
| Thông báo, báo cáo, năng lực | MT-032–MT-037 | 6 | MT-032, MT-034–MT-035: Huy; MT-033: Tân; MT-036–MT-037: Trâm |
| Mock HRM | MT-038–MT-041 | 4 | Tân |
| Health và phi chức năng | MT-042–MT-044 | 3 | MT-042: Tân; MT-043–MT-044: Trọng |

**Tổng cộng: 44 kịch bản test thủ công.**

## 11. Biểu mẫu ghi kết quả

| Mã TC | Tester | Ngày | Kết quả | Severity | Bug ID | Ghi chú bằng chứng |
|---|---|---|---|---|---|---|
| MT-001 |  |  | PASS/FAIL/BLOCKED/N/A |  |  |  |
| MT-002 |  |  | PASS/FAIL/BLOCKED/N/A |  |  |  |
| ... |  |  |  |  |  |  |

## 12. Thứ tự chạy khuyến nghị

1. Chạy P0 nhóm đăng nhập, RBAC, khóa học, giao bài, progress và quiz.
2. Chạy P0 report/competency/HRM deactivation.
3. Chạy P1 về hồ sơ, PDF, learning path, reminder, export và responsive/loading/empty/error (`MT-043`, `MT-044`).
4. Chạy P2 (`MT-004`) và các quyết định nghiệp vụ/NFR đang mở theo phạm vi được duyệt.
5. Chạy lại P0 sau khi fix lỗi, rồi chạy smoke test toàn bộ luồng chính.
