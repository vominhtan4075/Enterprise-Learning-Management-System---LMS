# Use Case — Corporate LMS

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.5 — đồng bộ hiện trạng repository (15 Use Cases, 24 bảng, 91 REST endpoints) |
| Ngày cập nhật | 02/01/2027 (nhánh `develop` sau PR #101–#131, commit `9489640`) |
| Mã dự án | DT02 — Corporate LMS (NovaTech Solutions) |

## 1. Mục đích và phạm vi

Tài liệu liệt kê các Use Case chính của Corporate LMS theo chức năng và vai trò đang triển khai trong repository (16 controllers, 91 REST endpoints, 24 bảng dữ liệu và 20 trang App Router). Các Use Case mô tả tương tác giữa tác nhân với hệ thống; mô hình đối tượng ở cuối tài liệu mô tả dữ liệu nghiệp vụ được tạo, đọc hoặc cập nhật trong các luồng đó.

Đây là đặc tả hiện trạng để phân tích và kiểm thử, không khẳng định mọi hành vi đã được nghiệm thu production. Các điểm còn cần chủ sở hữu nghiệp vụ xác nhận được đánh dấu rõ ở mục 8.

## 2. Tác nhân

| Tác nhân | Loại | Mô tả |
|---|---|---|
| Khách chưa đăng nhập | Người dùng | Có thể đăng nhập; truy cập healthcheck public. |
| EMPLOYEE | Người dùng chính | Học nội dung được giao, cập nhật tiến độ, làm quiz và xem dữ liệu cá nhân. |
| TRAINER | Người dùng chính | Biên soạn khóa học do mình sở hữu, quản lý quiz/phiên bản đề, giao và gia hạn khóa học đơn, xem báo cáo theo phạm vi. |
| HR | Người dùng chính | Quản lý lộ trình, giao và gia hạn khóa/lộ trình, hủy ghi danh, theo dõi báo cáo và vận hành đồng bộ nhân sự. |
| ADMIN | Người dùng chính | Quản trị người dùng, phòng ban, vai trò, nhật ký quản trị 35 hành động và quản trị toàn hệ thống. |
| Scheduler | Tác nhân thời gian | Kích hoạt quét nhắc hạn và dọn phiên đăng nhập hết hạn theo lịch cấu hình. |
| Mock HRM | Hệ thống ngoài mô phỏng | Cung cấp dữ liệu nhân viên mẫu cho luồng đồng bộ; chưa phải kết nối HRM sản xuất. |
| SMTP / Mail service | Hệ thống hỗ trợ tùy chọn | Gửi email nếu môi trường được cấu hình; thông báo trong ứng dụng là luồng chính. |
| Gemini AI API | Hệ thống ngoài tùy chọn | Cung cấp embedding `vector(768)` và sinh câu trả lời RAG cho `UC-15` khi cấu hình `GEMINI_API_KEY`. |

## 3. Sơ đồ Use Case theo tác nhân

### 3.0 Sơ đồ Use Case tổng thể (4 vai trò chính và 15 Use Cases)

```mermaid
flowchart LR
    Guest["Khách"]
    Emp["EMPLOYEE"]
    Tr["TRAINER"]
    HR["HR"]
    Admin["ADMIN"]
    Hrm["Mock HRM"]

    subgraph LMS["Corporate LMS — Tổng quan 15 Use Cases"]
        UC01(["UC-01: Đăng nhập & Đổi mật khẩu"])
        UC02(["UC-02: Hồ sơ cá nhân"])
        UC03(["UC-03: Quản trị User, Phòng ban & Nhật ký"])
        UC04(["UC-04: Biên soạn Khóa học & Học liệu"])
        UC05(["UC-05: Quản trị Quiz & Câu hỏi"])
        UC06(["UC-06: Quản trị Lộ trình"])
        UC07(["UC-07: Giao khóa & Gia hạn ghi danh"])
        UC08(["UC-08: Giao lộ trình"])
        UC09(["UC-09: Học tập & Tiến độ BR-02"])
        UC10(["UC-10: Làm Quiz & Gợi ý ôn tập"])
        UC11(["UC-11: Thông báo & Nhắc hạn"])
        UC12(["UC-12: Báo cáo & Ma trận năng lực"])
        UC13(["UC-13: Đồng bộ HRM"])
        UC14(["UC-14: Kiểm tra sức khỏe hệ thống"])
        UC15(["UC-15: Hỏi đáp AI Tutor RAG"])
    end

    Guest --> UC01
    Guest --> UC14
    Emp --> UC01 & UC02 & UC09 & UC10 & UC11 & UC12 & UC15
    Tr --> UC01 & UC02 & UC04 & UC05 & UC07 & UC11 & UC12
    HR --> UC01 & UC02 & UC06 & UC07 & UC08 & UC11 & UC12 & UC13
    Admin --> UC01 & UC02 & UC03 & UC04 & UC05 & UC06 & UC07 & UC08 & UC11 & UC12 & UC13 & UC15
    Hrm --> UC13
```

### 3.1 Tài khoản và quản trị

```mermaid
flowchart LR
    Guest["Khách chưa đăng nhập"]
    Employee["EMPLOYEE"]
    Trainer["TRAINER"]
    HR["HR"]
    Admin["ADMIN"]

    subgraph Account["Corporate LMS — Tài khoản và quản trị"]
        UC01(["UC-01: Đăng nhập và đổi mật khẩu"])
        UC02(["UC-02: Quản lý hồ sơ cá nhân"])
        UC03(["UC-03: Quản trị người dùng, phòng ban và nhật ký"])
        UC14(["UC-14: Kiểm tra tình trạng hệ thống"])
    end

    Guest --> UC01
    Guest --> UC14
    Employee --> UC01
    Trainer --> UC01
    HR --> UC01
    Admin --> UC01
    Employee --> UC02
    Trainer --> UC02
    HR --> UC02
    Admin --> UC02
    Admin --> UC03
    HR -.->|"Đọc danh mục phòng ban"| UC03
    Trainer -.->|"Đọc danh mục phòng ban"| UC03
```

### 3.2 Nội dung, giao bài và học tập

```mermaid
flowchart LR
    Employee["EMPLOYEE"]
    Trainer["TRAINER"]
    HR["HR"]
    Admin["ADMIN"]

    subgraph Learning["Corporate LMS — Đào tạo"]
        UC04(["UC-04: Biên soạn khóa học"])
        UC05(["UC-05: Quản lý quiz, câu hỏi và phiên bản đề"])
        UC06(["UC-06: Quản lý lộ trình"])
        UC07(["UC-07: Giao khóa học và gia hạn ghi danh"])
        UC08(["UC-08: Giao lộ trình"])
        UC09(["UC-09: Học và cập nhật tiến độ"])
        UC10(["UC-10: Làm bài quiz"])
        UC15(["UC-15: Hỏi đáp AI Tutor"])
    end

    Trainer --> UC04
    Admin --> UC04
    Trainer --> UC05
    Admin --> UC05
    HR --> UC06
    Admin --> UC06
    Trainer --> UC06
    Trainer --> UC07
    HR --> UC07
    Admin --> UC07
    HR --> UC08
    Admin --> UC08
    Employee --> UC09
    Employee --> UC10
    Employee --> UC15
    Trainer -.->|"Lập chỉ mục bài học"| UC15
    Admin -.->|"Tái lập chỉ mục"| UC15
```

TRAINER có thể kiểm định cấu trúc lộ trình nhưng không có quyền tạo/sửa lộ trình. EMPLOYEE chỉ học, làm quiz và hỏi AI Tutor trong phạm vi nội dung đã được giao và mở khóa; TRAINER (chủ khóa) và ADMIN chỉ có quyền lập chỉ mục vector cho AI Tutor (không có quyền chat `/ai/chat`).

### 3.3 Vận hành, thông báo và báo cáo

```mermaid
flowchart LR
    Employee["EMPLOYEE"]
    Trainer["TRAINER"]
    HR["HR"]
    Admin["ADMIN"]
    Scheduler["Scheduler"]
    MockHRM["Mock HRM"]

    subgraph Operations["Corporate LMS — Vận hành"]
        UC11(["UC-11: Thông báo và nhắc hạn"])
        UC12(["UC-12: Dashboard, báo cáo và năng lực"])
        UC13(["UC-13: Đồng bộ nhân sự HRM"])
    end

    Employee --> UC11
    Trainer --> UC11
    HR --> UC11
    Admin --> UC11
    Scheduler --> UC11
    Employee --> UC12
    Trainer --> UC12
    HR --> UC12
    Admin --> UC12
    HR --> UC13
    Admin --> UC13
    MockHRM --> UC13
```

## 4. Danh mục Use Case

| ID | Use Case | Tác nhân chính | Tiền điều kiện chính |
|---|---|---|---|
| UC-01 | Đăng nhập, đổi mật khẩu bắt buộc và đăng xuất | Khách / mọi vai trò | Tài khoản tồn tại và đang hoạt động |
| UC-02 | Xem và cập nhật hồ sơ cá nhân | Mọi vai trò | Đã đăng nhập |
| UC-03 | Quản trị người dùng, phòng ban, vai trò và nhật ký quản trị | ADMIN (HR/TRAINER chỉ đọc danh mục phòng ban) | Đã đăng nhập theo đúng quyền |
| UC-04 | Biên soạn và xuất bản khóa học | TRAINER, ADMIN | Có quyền trên khóa học; chọn nhóm kỹ năng chuẩn |
| UC-05 | Quản lý quiz, ngân hàng câu hỏi và phiên bản đề thi | TRAINER, ADMIN | Có quyền trên khóa học/học phần |
| UC-06 | Quản lý và kiểm định lộ trình | HR, ADMIN; TRAINER chỉ kiểm định | Đã đăng nhập |
| UC-07 | Giao khóa học đơn, gia hạn hàng loạt và hủy ghi danh | HR, TRAINER, ADMIN | Khóa học/ghi danh hợp lệ theo phạm vi quyền |
| UC-08 | Giao lộ trình | HR, ADMIN | Lộ trình đạt điều kiện validator |
| UC-09 | Học nội dung và cập nhật tiến độ | EMPLOYEE | Đã được giao nội dung |
| UC-10 | Làm quiz (QuizSession) và xem kết quả | EMPLOYEE | Quiz đã xuất bản, mở khóa và còn lượt |
| UC-11 | Xem thông báo và chạy nhắc hạn | Mọi vai trò; Scheduler; HR/ADMIN chạy thủ công | Có thông báo/enrollment cần quét |
| UC-12 | Xem dashboard, báo cáo và ma trận năng lực | Mọi vai trò theo phạm vi | Đã đăng nhập |
| UC-13 | Đồng bộ nhân sự từ Mock HRM | HR, ADMIN / Mock HRM | Endpoint mock sẵn sàng; dữ liệu và phòng ban hợp lệ |
| UC-14 | Kiểm tra tình trạng hệ thống | Khách chưa đăng nhập / vận hành | Backend có thể nhận request healthcheck |
| UC-15 | Hỏi đáp trợ lý AI Tutor (RAG) | EMPLOYEE (chat); TRAINER/ADMIN (index) | Học viên có bài học đã mở khóa; cấu hình Gemini/pgvector |

## 5. Đặc tả Use Case chi tiết

### UC-01 — Đăng nhập, đổi mật khẩu bắt buộc và đăng xuất

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Khách chưa đăng nhập; sau khi đăng nhập là người dùng ở một trong bốn vai trò |
| Mục tiêu | Tạo phiên truy cập hợp lệ, hoàn thành đổi mật khẩu bắt buộc và kết thúc phiên khi cần |
| Điểm bắt đầu | Người dùng gửi email và mật khẩu đến chức năng đăng nhập |
| Hậu điều kiện thành công | Người dùng nhận JWT và hồ sơ; nếu buộc đổi mật khẩu, phải đổi trước khi truy cập các chức năng được bảo vệ |
| API liên quan | `POST /auth/login`, `POST /auth/refresh`, `GET /auth/me`, `POST /auth/change-password`, `POST /auth/logout` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Người dùng nhập email và mật khẩu tại `/login` (không tự điền sẵn mật khẩu demo).
2. Hệ thống xác minh tài khoản, mật khẩu và trạng thái hoạt động.
3. Hệ thống tạo bản ghi `auth_sessions` hạn cố định **8 giờ**, đặt cookie `lms_refresh` (`HttpOnly`, `Secure`, `SameSite=Strict`), và trả JWT Access Token (`JWT_EXPIRES_IN=45m`, lưu `sessionStorage`) cùng `session`, vai trò và `mustChangePassword`.
4. Trong quá trình sử dụng (kể cả khi làm Quiz), khi Access Token gần hết hạn hoặc nhận `401`, hệ thống tự gọi `POST /auth/refresh` (xoay vòng refresh token nguyên tử) để giữ phiên liên tục tối đa 8 giờ từ lúc đăng nhập.
5. Nếu không cần đổi mật khẩu, người dùng được chuyển vào `/dashboard`.
6. Khi đăng xuất, hệ thống xóa riêng phiên trình duyệt hiện tại (`sid`) khỏi `auth_sessions` và xóa cookie `lms_refresh` (không ảnh hưởng phiên trên trình duyệt khác).

**Luồng thay thế / lỗi**

- Thông tin không hợp lệ hoặc tài khoản không hoạt động: từ chối đăng nhập.
- `mustChangePassword = true`: chỉ cho phép luồng đổi mật khẩu tại `/change-password` đến khi hoàn tất.
- Mật khẩu mới không đạt chính sách (tối thiểu 8 ký tự, chữ hoa, chữ thường, số, ký tự đặc biệt) hoặc mật khẩu hiện tại sai: báo lỗi và cho phép nhập lại.
- Đổi mật khẩu làm toàn bộ token cũ hết hiệu lực (`tokenVersion` tăng, hủy tất cả `auth_sessions`).
- Backend mất kết nối / trả `502` khi đang đăng nhập: giữ nguyên phiên và hiển thị banner `"Không thể kết nối Backend"` kèm nút `"Thử lại"`.

### UC-02 — Xem và cập nhật hồ sơ cá nhân

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE, TRAINER, HR, ADMIN |
| Tiền điều kiện | Đã đăng nhập |
| Hậu điều kiện | Hồ sơ trả về là dữ liệu mới; không thay đổi vai trò qua chức năng hồ sơ cá nhân |
| API liên quan | `GET /auth/me`, `PUT /auth/me` |
| Trạng thái | Đã triển khai |

**Luồng chính:** Người dùng mở mục `Hồ sơ cá nhân` (`/profile`) từ menu tài khoản, hệ thống trả thông tin tài khoản; người dùng cập nhật tên hiển thị; backend lưu và trả hồ sơ cập nhật.

**Ngoại lệ:** Request không có JWT hợp lệ bị từ chối; các trường ngoài phạm vi cập nhật hồ sơ bị validation từ chối.

### UC-03 — Quản trị người dùng, phòng ban, vai trò và nhật ký quản trị

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | ADMIN |
| Tác nhân phụ | HR, TRAINER (chỉ đọc danh mục phòng ban qua `GET /users/departments`, không có `userCount`) |
| Tiền điều kiện | ADMIN đã đăng nhập; tài khoản hoặc phòng ban mục tiêu tồn tại khi sửa/xóa/chuyển |
| Hậu điều kiện | Tài khoản/phòng ban được tạo, cập nhật, chuyển đổi, khóa hoặc xóa theo thao tác; mọi thay đổi quản trị thành công được ghi nhận bất biến vào `user_audit_logs` |
| API liên quan | `/users`, `GET /users/departments`, `POST /users/departments`, `PATCH /users/departments/:id`, `POST /users/departments/:id/transfer`, `DELETE /users/departments/:id`, `GET /users/audit-logs` |
| Trạng thái | Đã triển khai |

**Luồng chính — Quản trị tài khoản**

1. ADMIN mở mục `Quản lý người dùng` (`/users`); có thể tìm kiếm, lọc theo vai trò, phòng ban, cấp bậc, trạng thái, phân trang và đổi số dòng/trang (`10/15/25/50`).
2. ADMIN tạo tài khoản hoặc chọn tài khoản để cập nhật hồ sơ.
3. ADMIN có thể đổi vai trò, khóa/mở khóa hoặc xóa mềm (mọi thao tác nhạy cảm đều qua hộp thoại xác nhận `ConfirmDialog`).
4. Backend kiểm tra dữ liệu hợp lệ, các ràng buộc bảo vệ tài khoản quản trị và ghi nhật ký `user_audit_logs` trong cùng transaction.

**Luồng chính — Quản trị danh mục phòng ban và chuyển nhân sự (PR #101–#106)**

1. ADMIN quản lý danh mục phòng ban chuẩn hóa (`departments`):
   - **Tạo phòng ban (`POST /users/departments`)**: kiểm tra tên không rỗng/trống, không trùng tên (không phân biệt chữ hoa/thường), cấm giá trị `"unassigned"`; ghi nhận `DEPARTMENT_CREATE`.
   - **Đổi tên phòng ban (`PATCH /users/departments/:id`)**: cập nhật tên mới và tự động đồng bộ `users.department` cho toàn bộ nhân sự liên quan thông qua khóa ngoại CSDL `ON UPDATE CASCADE`; ghi nhận `DEPARTMENT_RENAME`.
   - **Chuyển nhân sự giữa phòng ban (`POST /users/departments/:id/transfer`)**: thực thi trong transaction mức cô lập `Serializable`, hỗ trợ chuyển toàn bộ (`scope: 'ALL'`) hoặc theo danh sách chọn (`scope: 'SELECTED'`), đối chiếu `expectedCount` chống ghi đè đồng thời; bao gồm cả tài khoản đang bị khóa (`isActive: false`), bảo toàn toàn bộ lịch sử học tập và điểm thi; ghi nhận `PROFILE_UPDATE` cho từng nhân sự được chuyển.
   - **Xóa phòng ban (`DELETE /users/departments/:id`)**: nếu không còn nhân sự chưa xóa mềm thuộc phòng ban, hệ thống đặt `department = null` trên các tài khoản đã xóa mềm liên quan, xóa phòng ban và ghi nhận `DEPARTMENT_DELETE`.
2. HR và TRAINER gọi `GET /users/departments` để lấy danh mục phòng ban phục vụ bộ lọc/giao bài (hệ thống ẩn trường `userCount`; chỉ ADMIN thấy `userCount`).

**Luồng chính — Tra cứu Nhật ký quản trị (`/audit-logs`)**

1. ADMIN mở mục `Nhật ký quản trị` (`/audit-logs`, `GET /users/audit-logs`).
2. Hệ thống hiển thị nhật ký bất biến bao phủ **35 hành động quản trị (`UserAuditAction`)** chia thành 6 nhóm:
   - **Tài khoản (6):** `CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE`.
   - **Ghi danh (3):** `ENROLL`, `DEADLINE_CHANGE`, `UNENROLL` (kèm snapshot JSONB `enrollment`).
   - **Phòng ban (3):** `DEPARTMENT_CREATE`, `DEPARTMENT_RENAME`, `DEPARTMENT_DELETE`.
   - **Khóa học & học liệu (8):** `COURSE_CREATE`, `COURSE_SKILL_CHANGE`, `COURSE_PUBLISH`, `COURSE_UNPUBLISH`, `COURSE_DELETE`, `MODULE_DELETE`, `LESSON_DELETE`, `LESSON_CONTENT_CHANGE`.
   - **Đề kiểm tra (9):** `QUIZ_CREATE`, `QUIZ_DELETE`, `QUIZ_PUBLISH`, `QUIZ_UNPUBLISH`, `QUIZ_SETTINGS_CHANGE`, `QUESTION_CREATE`, `QUESTION_UPDATE`, `QUESTION_DELETE`, `QUESTIONS_IMPORT`.
   - **Lộ trình (6):** `PATH_CREATE`, `PATH_UPDATE`, `PATH_ARCHIVE`, `PATH_COURSE_ADD`, `PATH_COURSE_REMOVE`, `PATH_REORDER`.
3. ADMIN lọc nhật ký theo loại hành động, từ khóa và khoảng ngày theo giờ Việt Nam (`Asia/Ho_Chi_Minh`).

**Luồng thay thế / lỗi**

- Vai trò không có quyền: trả lỗi `403`.
- Trùng email/mã nhân viên hoặc trùng tên phòng ban (case-insensitive): trả `409 Conflict`.
- Tự khóa, tự hạ quyền hoặc làm mất ADMIN cuối cùng: từ chối theo ràng buộc bảo vệ.
- Chuyển phòng ban có `expectedCount` không khớp số lượng nhân sự thực tế tại thời điểm chạy transaction: trả `409 Conflict` để ADMIN tải lại danh sách.
- Xóa phòng ban khi vẫn còn ít nhất 1 tài khoản chưa xóa mềm: bị chặn `409 Conflict` (phải chuyển nhân sự sang phòng ban khác trước).
- Mật khẩu tạo mới bị bỏ trống: hệ thống tạo mật khẩu tạm và buộc đổi ở lần đăng nhập đầu.

### UC-04 — Biên soạn và xuất bản khóa học

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | TRAINER (khóa do mình sở hữu), ADMIN |
| Tác nhân phụ | Files API |
| Tiền điều kiện | Người biên soạn đã đăng nhập và có quyền trên khóa |
| Hậu điều kiện | Nội dung khóa học được lưu kèm nhóm kỹ năng chuẩn; khóa có thể chuyển sang published nếu đạt điều kiện; thay đổi được ghi vào `user_audit_logs` |
| Đối tượng chính | `Course`, `Module`, `Lesson`, `File`, `UserAuditLog` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Người biên soạn mở mục `Quản lý khóa học` (`/courses`), tạo khóa học mới (`POST /courses`) hoặc mở trình biên soạn `/courses/[id]/builder`.
2. Khi tạo khóa học mới, bắt buộc chọn `skillName` thuộc **4 nhóm kỹ năng chuẩn hóa (`COURSE_SKILLS`)**: `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`.
3. Thêm/sửa/xóa học phần và sắp thứ tự.
4. Thêm/sửa/xóa bài học với loại VIDEO, PDF hoặc MARKDOWN (loại MARKDOWN hỗ trợ soạn trực tiếp hoặc tải lên tệp `.md` UTF-8 tối đa 1 MB).
5. Với PDF, tải file lên hoặc nhập đường dẫn hợp lệ; hệ thống xác minh định dạng PDF, giới hạn 20 MB và chặn đường dẫn video.
6. Người biên soạn xuất bản hoặc hủy xuất bản khóa học.
7. Backend kiểm tra điều kiện publish, lưu trạng thái và ghi nhật ký quản trị (`COURSE_CREATE`, `COURSE_SKILL_CHANGE`, `COURSE_PUBLISH`, `COURSE_UNPUBLISH`, `COURSE_DELETE`, `MODULE_DELETE`, `LESSON_DELETE`, `LESSON_CONTENT_CHANGE`).

**Luồng thay thế / lỗi**

- TRAINER không sở hữu khóa: trả `403`.
- Thiếu hoặc nhập `skillName` ngoài 4 giá trị `COURSE_SKILLS`: trả `400 Bad Request`.
- Khóa thiếu học phần/bài học bắt buộc: không cho publish.
- Có học viên đang học hoặc có lịch sử thi: một số thao tác cấu trúc bị giới hạn với TRAINER.
- Xóa file còn được bài học tham chiếu: từ chối hoặc yêu cầu xử lý liên kết theo quyền.

### UC-05 — Quản lý quiz, ngân hàng câu hỏi và phiên bản đề thi

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | TRAINER sở hữu khóa, ADMIN |
| Tiền điều kiện | Học phần tồn tại; tác nhân có quyền biên soạn |
| Hậu điều kiện | Quiz/câu hỏi được lưu; lịch sử phiên bản đề và lượt thi cũ được bảo toàn; thao tác được ghi vào `user_audit_logs` |
| Đối tượng chính | `Quiz`, `Question`, `QuizSession`, `QuizAttempt`, `Lesson`, `UserAuditLog` |
| API liên quan | `/modules/:moduleId/quiz`, `/quizzes/:id`, `GET /quizzes/:id/versions`, `GET /quizzes/:id/versions/:versionId`, `/quizzes/:id/questions`, `/questions`, import Excel |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Người biên soạn tạo quiz cho học phần (tối đa một quiz cho mỗi học phần).
2. Cấu hình điểm đạt (`70–100%`), thời gian (`1–240` phút hoặc `null` để bỏ giới hạn), số lượt tối đa (`1–20`), tùy chọn trộn thứ tự câu hỏi (`shuffleQuestions`, mặc định bật, chỉ áp dụng cho lượt làm bài mới) và trạng thái xuất bản. Khi cập nhật (`PUT /quizzes/:id`), hệ thống chỉ gửi trường đã thay đổi kèm khóa lạc quan `expected` (trả `409 Conflict` và không ghi audit nếu giá trị gốc đã thay đổi đồng thời) và bảo toàn cấu hình chưa lưu khi thao tác câu hỏi.
3. Tạo/sửa câu hỏi trắc nghiệm 1 đáp án đúng (MCQ, `DEC-QUIZ-01`) với 2–6 lựa chọn (`A–F`), đáp án đúng, giải thích và bài học liên quan (nhãn kỹ năng kế thừa từ `Course.skillName`; thứ tự biên soạn cố định theo UUID v7).
4. Có thể nhập câu hỏi từ file Excel theo mẫu (`QUESTIONS_IMPORT`).
5. Xuất bản quiz khi có ít nhất một câu hỏi active.
6. Khi cần đối chiếu lịch sử đề thi sau các lần chỉnh sửa câu hỏi, `ADMIN` hoặc `TRAINER` chủ khóa gọi `GET /quizzes/:id/versions` để liệt kê các phiên bản đề (`versionId`) đã có lượt thi, và `GET /quizzes/:id/versions/:versionId` để xem snapshot câu hỏi/đáp án bất biến của phiên bản đó (hiển thị theo thứ tự biên soạn UUID v7).
7. Mọi thao tác quản trị đề và câu hỏi được ghi vào `user_audit_logs` (9 hành động nhóm Đề kiểm tra; `QUIZ_SETTINGS_CHANGE` ghi nhận thêm `shuffleQuestions` `Bật`/`Tắt`).

**Luồng thay thế / lỗi**

- Quiz đã tồn tại trong học phần: không tạo quiz thứ hai.
- Thiếu câu hỏi active hoặc dữ liệu câu hỏi không hợp lệ: không publish.
- **Bảo vệ lịch sử thi khi xóa đề (`DELETE /quizzes/:id`)**: nếu quiz đã có ít nhất một `QuizAttempt` hoặc đang có `QuizSession` hoạt động, hệ thống chặn xóa với mã `422` cho **cả `ADMIN` và `TRAINER`**, hướng dẫn sử dụng thao tác hủy xuất bản (`unpublish`) để ngừng phát hành mà vẫn bảo toàn lịch sử thi.
- **Xóa mềm câu hỏi (`DELETE /questions/:id`)**: hệ thống đánh dấu `deletedAt` và `isActive = false` thay vì xóa cứng, đảm bảo các snapshot lượt thi lịch sử không bị mất ngữ cảnh.
- Câu hỏi cuối cùng đang active không thể bị vô hiệu hóa/xóa nếu khiến quiz đã publish không còn câu hỏi khả dụng.
- Học viên không được trả nội dung câu hỏi trước khi bắt đầu phiên (`GET /quizzes/:id` chỉ trả `questionCount` và `questions: []`), và không được trả `correctAnswer` hoặc `explanation` trong phiên đang làm.

### UC-06 — Quản lý và kiểm định lộ trình

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | HR, ADMIN |
| Tác nhân phụ | TRAINER chỉ xem và kiểm định cấu trúc |
| Tiền điều kiện | Đã đăng nhập; quyền quản trị lộ trình nếu tạo/sửa |
| Hậu điều kiện | Lộ trình và thứ tự khóa học được lưu hoặc trả kết quả kiểm định; thao tác quản trị được ghi vào `user_audit_logs` |
| Đối tượng chính | `LearningPath`, `PathCourse`, `Course`, `Quiz`, `UserAuditLog` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. HR/ADMIN mở mục `Quản lý lộ trình` (`/learning-paths`), tạo mới hoặc mở lộ trình hiện có.
2. Thêm/gỡ khóa học và sắp thứ tự `stepOrder`.
3. Yêu cầu kiểm định cấu trúc (`/learning-paths/:id/validation`).
4. Hệ thống trả `valid`, lỗi/khuyến nghị và thông tin về quiz cuối.
5. HR/ADMIN lưu hoặc lưu trữ (`archive`) lộ trình hợp lệ; backend ghi 6 loại audit log lộ trình (`PATH_CREATE`, `PATH_UPDATE`, `PATH_ARCHIVE`, `PATH_COURSE_ADD`, `PATH_COURSE_REMOVE`, `PATH_REORDER`).

**Luồng thay thế / lỗi**

- Lộ trình chưa hợp lệ: trả danh sách vấn đề để sửa.
- HR cố sửa cấu trúc đang được học viên sử dụng: nhận lỗi `PATH_IN_USE`.
- ADMIN có quyền quản trị vượt qua chặn `PATH_IN_USE` theo đặc tả dịch vụ.
- TRAINER chỉ kiểm định, không được tạo/sửa/xóa lộ trình.
- Số lượng khóa học/lộ trình linh hoạt theo validator hiện tại; quy tắc cứng 4 module + 1 final chưa được áp dụng.

### UC-07 — Giao khóa học đơn, gia hạn hàng loạt và hủy ghi danh

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | HR, TRAINER, ADMIN |
| Tiền điều kiện | Khóa học/bản ghi ghi danh hợp lệ theo phạm vi quyền; có đối tượng và deadline hợp lệ |
| Hậu điều kiện | Enrollment được tạo, gia hạn đồng loạt hoặc hủy bỏ mà vẫn bảo toàn lịch sử học/thi; audit log và thông báo được tạo tương ứng |
| Đối tượng chính | `CourseEnrollment`, `PathEnrollment`, `User`, `Course`, `Notification`, `UserAuditLog` |
| API liên quan | `POST /enrollments`, `POST /enrollments/extend`, `GET/PUT/DELETE /enrollments` |
| Trạng thái | Đã triển khai |

**Luồng chính — Giao khóa học đơn**

1. Tác nhân mở mục `Quản lý ghi danh` (`/enrollments`), chọn khóa học, deadline và đối tượng theo user, danh sách user, phòng ban hoặc cấp bậc.
2. Backend tìm nhân viên phù hợp, kiểm tra quyền và hạn hoàn thành.
3. Backend tạo `CourseEnrollment`, lưu người giao, nguồn giao và ghi audit log `ENROLL`.
4. Hệ thống trả số lượng tạo thành công, bỏ qua và các lý do; nhân viên nhìn thấy khóa học được giao.

**Luồng chính — Gia hạn ghi danh hàng loạt (`POST /enrollments/extend`)**

1. Tác nhân chọn một hoặc nhiều ghi danh cần gia hạn theo chế độ `COURSE`, `PATH` hoặc `MIXED`, nhập hạn mới và gửi kèm `previousDeadline` của từng mục.
2. Backend kiểm tra phân quyền, phạm vi sở hữu và tính hợp lệ của toàn bộ danh sách trong một transaction nguyên tử (atomic).
3. Với mỗi bản ghi hợp lệ: cập nhật `deadline` mới, chuyển trạng thái `OVERDUE -> IN_PROGRESS` nếu đang quá hạn, xóa các khóa nhắc hạn cũ `reminder:<id>:*`, tạo thông báo gia hạn loại `DEADLINE_REMINDER` với `dedupeKey` dạng `extension:<type>:<id>:<iso>`, và ghi audit log `DEADLINE_CHANGE`.

**Luồng chính — Hủy ghi danh (`DELETE /enrollments/:id`)**

1. HR hoặc ADMIN chọn hủy ghi danh tại `/enrollments`.
2. Backend xóa bản ghi ghi danh nhưng **bảo toàn toàn bộ `UserProgress` và `QuizAttempt`** đã phát sinh của học viên.
3. Backend ghi audit log `UNENROLL` kèm snapshot JSONB `enrollment` để phục vụ đối soát.

**Luồng thay thế / lỗi**

- Giao trùng cho cùng người và khóa: bỏ qua hoặc trả xung đột theo API.
- Gia hạn có `previousDeadline` không khớp hạn hiện tại trong DB (bị người khác chỉnh sửa đồng thời): trả `409 Conflict` và rollback toàn bộ batch.
- Gia hạn cho bản ghi đã `COMPLETED` hoặc `deadline <= currentDeadline`: trả `400 Bad Request` và rollback toàn bộ batch.
- `TRAINER` yêu cầu gia hạn lộ trình (`PATH` hoặc mục lộ trình trong `MIXED`) hoặc khóa ngoài phạm vi sở hữu/phụ trách: trả `403 Forbidden`.
- `TRAINER` không có quyền hủy ghi danh (`DELETE /enrollments/:id`, chỉ `HR` và `ADMIN`).
- `EMPLOYEE` không thể tự giao hoặc gia hạn khóa cho mình qua endpoint quản trị.

### UC-08 — Giao lộ trình

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | HR, ADMIN |
| Tiền điều kiện | Lộ trình đạt validator; có đối tượng và deadline hợp lệ |
| Hậu điều kiện | `PathEnrollment` được tạo cho đối tượng phù hợp; ghi audit log `ENROLL` |
| Đối tượng chính | `PathEnrollment`, `LearningPath`, `User`, `UserAuditLog` |
| API liên quan | `POST /assignments/path`, `/enrollments` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. HR/ADMIN chọn lộ trình, deadline và đối tượng theo user, danh sách user, phòng ban hoặc cấp bậc.
2. Backend kiểm định cấu trúc lộ trình.
3. Backend tạo `PathEnrollment` cho đối tượng hợp lệ, lưu nguồn, người giao và ghi audit log `ENROLL`.
4. Hệ thống trả số lượng tạo/bỏ qua và lý do tương ứng.
5. Người học xem lộ trình được giao trên cổng học tập.

**Luồng thay thế / lỗi**

- Lộ trình không đạt điều kiện: trả `PATH_STRUCTURE_INVALID`, không giao nội dung sai cấu trúc.
- Bản ghi trùng hoặc deadline sai: từ chối/bỏ qua theo kết quả API.
- TRAINER không được giao lộ trình qua endpoint này.

### UC-09 — Học nội dung và cập nhật tiến độ

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE |
| Tiền điều kiện | Đã đăng nhập; được ghi danh vào khóa/lộ trình |
| Hậu điều kiện | Tiến độ bài học được lưu theo công thức thống nhất `requiredLessons`; dashboard và nội dung tiếp theo được cập nhật |
| Đối tượng chính | `CourseEnrollment`, `PathEnrollment`, `Lesson`, `UserProgress` |
| API liên quan | `GET /progress/my-progress`, `GET /lessons/:id`, `POST /progress/update` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Học viên điều hướng qua 3 tab chính trên không gian học viên: `Trang chủ` (`/dashboard`), `Khóa học của tôi` (`/my-learning`), và `Tiến độ học tập` (`/progress`) để chọn khóa/lộ trình được giao.
2. Hệ thống trả tiến độ, nội dung tiếp theo (`nextUp`), deadline và trạng thái mở khóa.
3. Học viên mở phòng học `/courses/[id]` để học bài VIDEO, PDF hoặc MARKDOWN.
4. Học viên đánh dấu bài hoàn thành trên thanh hành động đáy.
5. Backend lưu `UserProgress`, tính lại tiến độ theo quy tắc thống nhất `requiredLessons` (áp dụng đồng nhất trên `unlock-engine`, `courses`, `enrollments`, `learning-paths`):
   - Nếu học phần không có quiz đã xuất bản và toàn bộ bài học đều có `isRequired = false`, tất cả bài học trong học phần được tính vào tiến độ và điều kiện mở khóa.
   - Nếu học phần có quiz đã xuất bản, chỉ các bài học có `isRequired = true` và quiz đó được tính vào tiến độ và điều kiện mở khóa.

**Luồng thay thế / lỗi**

- Chưa được ghi danh: trả `NOT_ENROLLED`.
- Nội dung bị khóa: trả `BR02_LOCK_CONSTRAINT` và lý do khóa.
- Người FRESHER chưa có onboarding path có thể được gán lộ trình mặc định theo cấu hình.
- Mức độ khóa tuần tự từng bài trong cùng học phần phụ thuộc cấu hình `STRICT_LESSON_ORDER`.

### UC-10 — Làm quiz (`QuizSession`) và xem kết quả

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE |
| Tác nhân phụ | TRAINER/HR/ADMIN ở chế độ xem trước trên giao diện |
| Tiền điều kiện | Quiz đã publish, học viên được phép truy cập và còn lượt thi |
| Hậu điều kiện | Phiên thi bền vững `QuizSession` được xử lý; một `QuizAttempt` kèm snapshot bất biến và `versionId` được lưu; kết quả cập nhật tiến độ và năng lực |
| Đối tượng chính | `Quiz`, `Question`, `QuizSession`, `QuizAttempt`, `CompetencyMatrix` |
| API liên quan | `GET /quizzes/:id`, `POST /quizzes/:id/start`, `POST /quizzes/:id/submit`, `GET /quizzes/:id/retake-suggestions` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Học viên xem khung tổng quan bài kiểm tra trong phòng học hoặc tại `/quizzes/[id]` (`GET /quizzes/:id` khi chưa có phiên đang mở chỉ trả thông tin đề, `questionCount`, điểm chuẩn đạt, số lượt làm, lịch sử thi và `questions: []`) rồi bấm bắt đầu hoặc tiếp tục làm bài.
2. Backend gọi `POST /quizzes/:id/start` để khởi tạo hoặc khôi phục phiên làm bài bền vững **`QuizSession`** lưu trên PostgreSQL (ân hạn 15 giây so với `timeLimitMin`), chụp bản sao bất biến **`QuizSnapshot`** và trả `attemptId` cùng danh sách câu hỏi ẩn đáp án. Nếu đề bật `shuffleQuestions` (mặc định `true`), câu hỏi được trộn 1 lần bằng Fisher–Yates khi tạo phiên mới (giữ nguyên thứ tự các phương án `options`, giữ nguyên thứ tự câu khi F5/tiếp tục phiên, thay đổi cài đặt chỉ áp dụng cho lượt mới); nếu tắt, câu hỏi giữ thứ tự biên soạn UUID v7.
3. Học viên chọn đáp án, có thể đánh dấu cờ câu hỏi; nếu có giới hạn thời gian, đồng hồ đếm ngược đồng bộ từ server và khôi phục nguyên vẹn khi tải lại trang (F5).
4. Học viên nộp bài (`POST /quizzes/:id/submit`) kèm bắt buộc `attemptId`. Backend dùng `idempotencyKey = attemptId` để chống gửi trùng, chấm điểm theo `questionId` hoàn toàn dựa trên **`QuizSession.snapshot`** đã đóng băng (không bị ảnh hưởng nếu giảng viên sửa câu hỏi trong lúc học viên đang thi), tính `versionId = sha256(versionSnapshot)` trên thứ tự biên soạn gốc UUID v7 (do đó trộn câu không tạo phiên bản mới), xác định đạt/không đạt theo `quiz.passingScore` và lưu `QuizAttempt` kèm `quizSnapshot`, `totalQuestions`, `correctCount`.
5. Giao diện hiển thị kết quả và lượt còn lại.
6. Nếu đạt, hệ thống cập nhật tiến độ và năng lực; nếu chưa đạt, hệ thống trả bài học gợi ý (`retake-suggestions`) để ôn tập.

**Luồng thay thế / lỗi**

- Quiz chưa mở khóa: trả `BR02_LOCK_CONSTRAINT`.
- Hết lượt: trả `QUIZ_MAX_ATTEMPTS_REACHED`.
- Nộp trùng cùng `attemptId`: trả lại kết quả lượt thi đã chấm trước đó nhờ `idempotencyKey`, không trừ thêm lượt.
- Nộp quá thời hạn (vượt `expiresAt` + 15 giây ân hạn): hệ thống ghi nhận 1 lượt thi trạng thái `EXPIRED` với điểm `0%` và trả `422` (lượt `EXPIRED` không được tính vào Ma trận năng lực).
- Khi đồng hồ hết giờ (`00:00`), giao diện tự nộp các câu trả lời đã chọn.
- TRAINER/HR/ADMIN mở chế độ xem trước trên giao diện nhưng bị chặn nộp bài tính điểm chính thức (`403`, chỉ `EMPLOYEE` được gọi `/start` và `/submit`).

### UC-11 — Xem thông báo và chạy nhắc hạn

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Mọi vai trò; Scheduler |
| Tác nhân phụ | HR/ADMIN chạy quét thủ công |
| Tiền điều kiện | Có thông báo hoặc enrollment cần quét |
| Hậu điều kiện | Thông báo được lưu; trạng thái đọc/quá hạn được cập nhật |
| Đối tượng chính | `Notification`, `CourseEnrollment`, `PathEnrollment` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Scheduler chạy theo cron (`08:00` hàng ngày) hoặc HR/ADMIN gọi tác vụ nhắc hạn thủ công.
2. Hệ thống quét deadline theo múi giờ `Asia/Ho_Chi_Minh` (UTC+7), tạo nhắc hạn D-3/D-1/D-0 (`DEADLINE_REMINDER`) và đánh dấu quá hạn (`OVERDUE`, `ENROLLMENT_OVERDUE`) nếu cần.
3. Khóa chống trùng (`dedupeKey`) ngăn tạo thông báo lặp. Khi ghi danh được gia hạn qua `POST /enrollments/extend`, các khóa `reminder:<id>:*` được xóa và tạo thông báo gia hạn với khóa `extension:<type>:<id>:<iso>`.
4. Người dùng mở mục `Thông báo` (`/notifications`) từ menu tài khoản để xem danh sách và số chưa đọc.
5. Người dùng đánh dấu một hoặc tất cả thông báo đã đọc.

**Luồng thay thế / lỗi**

- Không có deadline cần xử lý: kết thúc mà không tạo thông báo.
- Thông báo đã có cùng `dedupeKey`: không tạo bản ghi lặp.
- Việc gửi email phụ thuộc cấu hình mailer; thông báo trong ứng dụng được lưu trong hệ thống.

### UC-12 — Xem dashboard, báo cáo và ma trận năng lực

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Mọi vai trò theo phạm vi |
| Tiền điều kiện | Đã đăng nhập |
| Hậu điều kiện | Dashboard/báo cáo/ma trận năng lực được trả đúng phạm vi quyền; HR/ADMIN có thể yêu cầu tính lại |
| Đối tượng chính | `UserProgress`, `QuizAttempt`, `CompetencyMatrix`, `CourseEnrollment`, `PathEnrollment` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Người dùng mở trang phù hợp vai trò:
   - **EMPLOYEE**: `Trang chủ` (`/dashboard`), `Tiến độ học tập` (`/progress`).
   - **TRAINER / HR / ADMIN**: `Tổng quan đào tạo` (`/dashboard`) hiển thị tổng quan 5 biểu đồ kèm điều hướng chi tiết (drill-down) sang `Quản lý ghi danh` (`/enrollments`), `Ma trận năng lực` (`/competency`) và `Báo cáo đào tạo` (`/reports`).
2. Backend xác định phạm vi dữ liệu theo vai trò:
   - Cá nhân (`EMPLOYEE`).
   - Giảng viên (`TRAINER`): phạm vi khóa do mình phụ trách; riêng **Ma trận năng lực** lọc đồng thời cả học viên thuộc phạm vi và quiz thuộc khóa của chính giảng viên.
   - Tổ chức (`HR`, `ADMIN`): toàn hệ thống.
3. Hệ thống tổng hợp tiến độ, quá hạn, điểm quiz (`Attempt-based`, bảo toàn lịch sử `COMPLETED` của khóa đã xóa mềm) và **Ma trận năng lực** cố định theo **4 nhóm kỹ năng chuẩn** (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`), chỉ tính `EMPLOYEE` đang hoạt động, bỏ qua các lượt thi `EXPIRED`, lấy điểm cao nhất mỗi quiz rồi tính trung bình theo nhóm kỹ năng.
4. Kỹ năng chưa đánh giá hiển thị `"—"` trên giao diện và `"Chưa đánh giá"` trong file Excel xuất ra.
5. Người dùng lọc dữ liệu theo phòng ban, cấp bậc, lộ trình, khóa học (gồm khóa đã xóa còn lịch sử qua `GET /reports/course-options`), năm/quý theo giờ Việt Nam (`year`, `quarter`) và trạng thái năng lực (`PASSED`/`GAP`/`NOT_ASSESSED`); người có quyền có thể xuất Excel khớp đủ bộ lọc đang bật.
6. HR/ADMIN có thể yêu cầu tính lại ma trận từ kết quả đánh giá (`/competency/recalculate`).

**Luồng thay thế / lỗi**

- Không đủ quyền xem báo cáo tổ chức: trả `403`.
- Chưa có kết quả đánh giá: hiển thị `"—"` trên UI và `"Chưa đánh giá"` khi xuất Excel.
- Công thức tổng hợp năng lực chi tiết cần chủ sở hữu nghiệp vụ phê duyệt chính thức cho giai đoạn vận hành production.

### UC-13 — Đồng bộ nhân sự từ Mock HRM

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Mock HRM; HR/ADMIN vận hành tại mục `Đồng bộ nhân sự` (`/hrm`) |
| Tiền điều kiện | Dữ liệu mock hợp lệ; API đồng bộ hoạt động; phòng ban của nhân sự đang làm việc tồn tại trong bảng `departments` |
| Hậu điều kiện | Hồ sơ LMS được tạo/cập nhật hoặc log lỗi/bỏ qua được lưu trong `HrmSyncLog` |
| Đối tượng chính | `User`, `Department`, `HrmSyncLog`, `PathEnrollment` |
| API liên quan | `GET /hrm/employees`, `POST /hrm/sync-users`, `GET /hrm/sync-logs`, `GET /hrm/training-status` |
| Trạng thái | Đã triển khai |

**Luồng chính**

1. Lấy danh sách nhân viên mock hoặc gửi payload nhân viên đến `POST /hrm/sync-users`.
2. Backend đối chiếu theo `employeeCode`/email và kiểm tra hợp lệ:
   - Với nhân sự đang làm việc: bắt buộc `department` tồn tại trong danh mục `departments`.
   - Với tài khoản đã xóa mềm (`deletedAt != null`): từ chối xử lý và ghi `HrmSyncLog` trạng thái `FAILED`.
3. Xử lý đồng bộ theo trạng thái tài khoản:
   - **Tài khoản mới / đang hoạt động**: tạo mới hoặc cập nhật hồ sơ, cấp bậc, phòng ban; nhân sự `FRESHER` đủ điều kiện được tự động gán lộ trình onboarding theo cấu hình.
   - **Tài khoản đang bị khóa thủ công (`isActive: false`)**: hệ thống **không mở khóa** tài khoản; chỉ cập nhật các trường hồ sơ, giữ nguyên `isActive: false`, bỏ qua tự động gán lộ trình (`assignedPathId: null`) và ghi `HrmSyncLog` trạng thái `INITIATED` với thông điệp `'Đã cập nhật hồ sơ, giữ nguyên trạng thái khóa và không giao lộ trình.'`.
   - **Nhân sự nghỉ việc (offboarding)**: đặt `isActive: false`, tăng `tokenVersion` để vô hiệu hóa toàn bộ phiên đăng nhập hiện có và không ghi đè `department`.
4. Ghi `HrmSyncLog` cho kết quả từng nhân viên.
5. HR/ADMIN tra cứu Sync Logs và Training Status tại `/hrm`.

**Luồng thay thế / lỗi**

- Nhân sự đang làm việc có `department` không nằm trong bảng `departments` hoặc tài khoản đã xóa mềm: ghi trạng thái `FAILED` kèm lý do cụ thể.
- Nhân viên không có thay đổi hoặc không đủ dữ liệu: ghi trạng thái `SKIPPED`.
- Controller dùng `ApiKeyGuard`: endpoint mock HRM chấp nhận `x-api-key` hoặc JWT HR/ADMIN; cần xác nhận chính sách xác thực trước khi tích hợp HRM sản xuất.

### UC-14 — Kiểm tra tình trạng hệ thống

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Khách chưa đăng nhập / hệ thống giám sát |
| Tiền điều kiện | Backend đang chạy |
| Hậu điều kiện | Trả trạng thái dịch vụ cùng kết nối phụ thuộc |
| API liên quan | `GET /api/v1/health`, `GET /nginx-health` (Staging) |
| Trạng thái | Đã triển khai |

**Luồng chính:** Tác nhân gửi request healthcheck; backend kiểm tra PostgreSQL và Redis, sau đó trả trạng thái, uptime và thời điểm kiểm tra. Trên Staging, Nginx cung cấp `/nginx-health` và luồng CD tự động kiểm tra HTTPS redirect cùng `/api/docs`.

**Luồng thay thế:** Nếu một phụ thuộc không sẵn sàng, kết quả healthcheck phản ánh trạng thái lỗi để Docker/giám sát phát hiện.

### UC-15 — Hỏi đáp trợ lý AI Tutor (RAG)

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE |
| Tác nhân phụ | TRAINER / ADMIN (chỉ cho thao tác tái lập chỉ mục vector) |
| Tiền điều kiện | EMPLOYEE đã đăng nhập, có khóa học/bài học đã được giao và mở khóa; hệ thống có cấu hình `GEMINI_API_KEY` và Redis sẵn sàng |
| Hậu điều kiện | Phiên hội thoại (`AiChatSession`) và tin nhắn (`AiChatMessage`) kèm nguồn trích dẫn đã xác minh được lưu |
| API liên quan | `GET /api/v1/ai/status` (nhận `?courseId=&lessonId=`), `POST /api/v1/ai/chat`, `GET /api/v1/ai/sessions`, `GET /api/v1/ai/sessions/:id`, `DELETE /api/v1/ai/sessions/:id`, `POST /api/v1/ai/index/lesson/:lessonId`, `POST /api/v1/ai/index/rebuild` |
| Trạng thái | Đã triển khai (tính năng bổ sung ngoài 44 ca UAT MVP đợt 1) |

**Luồng chính:** Học viên mở ngăn kéo AI Tutor thông qua nút tròn nổi kéo-thả đổi góc trái/phải hoặc các nút trong phòng học, chọn phạm vi `"Bài đang mở"` hoặc `"Toàn khóa học"` và đặt câu hỏi. Hệ thống kiểm tra trạng thái sẵn sàng theo phạm vi qua `GET /ai/status`, kiểm tra quyền ghi danh (`NOT_ENROLLED`) và mở khóa (`BR02_LOCK_CONSTRAINT`), xác minh quyền truy cập lịch sử `citations` (đổi phạm vi tự tách phiên mới), truy vấn `DocumentChunk` (`pgvector(768)`), gọi Gemini sinh câu trả lời, xác minh trích dẫn `[Nguồn X]` và lưu vào `AiChatSession` / `AiChatMessage`.

**Luồng thay thế / ngoại lệ:**

- Chưa ghi danh khóa học: trả `403 NOT_ENROLLED`; bài học đang bị khóa theo `BR-02`: trả `422 BR02_LOCK_CONSTRAINT`; mất quyền xem học liệu đã trích dẫn trong lịch sử phiên cũ: trả `403 AUTH_FORBIDDEN`.
- Vượt quá 15 câu hỏi / 60 giây / `userId` (sliding-window Lua script trên Redis): trả `429 AI_RATE_LIMIT_EXCEEDED`.
- Vai trò `TRAINER`, `HR`, `ADMIN` gọi `/ai/chat`, `/ai/status` hoặc `/ai/sessions`: bị chặn (`403`) và không hiển thị giao diện chat trên không gian quản lý.
- Dịch vụ AI chưa cấu hình `GEMINI_API_KEY`, lỗi provider hoặc Redis rate-limit gián đoạn: trả `503 AI_SERVICE_UNAVAILABLE`, không làm gián đoạn luồng học chính; nếu câu trả lời không xác minh được `[Nguồn X]` hợp lệ, hệ thống trả thông điệp fallback an toàn.

## 6. Mô hình đối tượng nghiệp vụ

| Đối tượng | Loại | Mô tả và liên hệ Use Case |
|---|---|---|
| `Role` | Danh mục | Vai trò EMPLOYEE, TRAINER, HR, ADMIN; quyết định quyền cho UC-01 đến UC-15. |
| `Department` | Danh mục | Danh mục phòng ban chuẩn hóa (`departments`), liên kết FK `ON UPDATE CASCADE` tới `User.department`; phục vụ UC-03, UC-12, UC-13. |
| `User` | Thực thể | Tài khoản, hồ sơ nhân viên, vị trí, phòng ban và trạng thái; tham gia hầu hết Use Case. |
| `AuthSession` | Thực thể xác thực | Phiên đăng nhập trình duyệt (hạn cố định 8 giờ), lưu hash refresh token và `tokenVersion` phục vụ UC-01. |
| `UserAuditLog` | Thực thể kiểm toán | Nhật ký bất biến ghi nhận **35 hành động quản trị** thuộc 6 nhóm (Tài khoản, Ghi danh kèm JSONB `enrollment`, Phòng ban, Khóa học & học liệu, Đề kiểm tra, Lộ trình) phục vụ UC-03 đến UC-08. |
| `Course` | Thực thể nội dung | Khóa học do user tạo, gắn 1 trong 4 `COURSE_SKILLS`; chứa nhiều Module; có thể giao độc lập hoặc thuộc LearningPath. |
| `Module` | Thực thể nội dung | Học phần trong Course; chứa Lesson và có tối đa một Quiz. |
| `Lesson` | Thực thể nội dung | Bài học VIDEO/PDF/MARKDOWN; có cờ `isRequired` dùng cho quy tắc tiến độ thống nhất và liên kết từ câu hỏi. |
| `File` | Thực thể tài nguyên | Metadata file tải lên; file PDF có thể được Lesson tham chiếu. |
| `LearningPath` | Thực thể đào tạo | Lộ trình nhắm đến cấp bậc; liên kết khóa học qua PathCourse. |
| `PathCourse` | Thực thể liên kết | Quan hệ lộ trình-khóa học, lưu `stepOrder`. |
| `CourseEnrollment` | Thực thể giao bài | Giao Course cho User, lưu deadline, trạng thái, nguồn và người giao. |
| `PathEnrollment` | Thực thể giao bài | Giao LearningPath cho User với các thông tin tương tự. |
| `UserProgress` | Thực thể tiến độ | Lưu trạng thái hoàn thành theo cặp User-Lesson; được bảo toàn khi hủy ghi danh. |
| `Quiz` | Thực thể đánh giá | Quiz gắn một Module; lưu điểm đạt, thời gian, số lượt, tùy chọn trộn câu hỏi (`shuffleQuestions`) và trạng thái publish; chặn xóa khi có lịch sử thi. |
| `Question` | Thực thể đánh giá | Câu hỏi, lựa chọn, đáp án, giải thích, kỹ năng và bài học ôn tập liên quan; xóa mềm (`deletedAt`, `isActive`). |
| `QuizSession` | Thực thể phiên thi | Phiên làm bài thi bền vững lưu trên PostgreSQL (duy nhất theo cặp `quizId`, `userId`), lưu `startedAt`, `expiresAt` và `snapshot` bất biến phục vụ UC-10. |
| `QuizAttempt` | Thực thể kết quả | Lượt làm bài, điểm, đạt/không đạt, số thứ tự, `status`, `answers`, `quizSnapshot`, `versionId`, `totalQuestions`, `correctCount` và `idempotencyKey`. |
| `CompetencyMatrix` | Thực thể tổng hợp | Điểm năng lực theo User và 4 nhóm kỹ năng chuẩn (`COURSE_SKILLS`). |
| `Notification` | Thực thể giao tiếp | Thông báo gắn với User, có trạng thái đọc và khóa chống trùng `dedupeKey`. |
| `HrmSyncLog` | Thực thể tích hợp | Payload và kết quả đồng bộ từng nhân viên từ Mock HRM. |
| `DocumentChunk` | Thực thể AI / RAG | Đoạn văn bản tách từ bài học/PDF kèm vector embedding (`pgvector`) phục vụ UC-15. |
| `AiChatSession` | Thực thể AI / RAG | Phiên hội thoại trợ lý AI Tutor thuộc từng học viên. |
| `AiChatMessage` | Thực thể AI / RAG | Tin nhắn người dùng/trợ lý AI và danh sách nguồn trích dẫn trong phiên chat. |

### Quan hệ đối tượng quan trọng

- `Role 1—N User`; `Department 1—N User` (`ON UPDATE CASCADE`, `ON DELETE RESTRICT`).
- `User 1—N Course` với vai trò người tạo.
- `Course 1—N Module 1—N Lesson`.
- `Module 1—0..1 Quiz 1—N Question`.
- `Quiz 1—N QuizSession`, `User 1—N QuizSession` (unique theo `quizId`, `userId`).
- `Quiz 1—N QuizAttempt`.
- `LearningPath N—N Course` qua `PathCourse`, có thứ tự.
- `User N—N Course` qua `CourseEnrollment`; `User N—N LearningPath` qua `PathEnrollment`.
- `User N—N Lesson` qua `UserProgress`.
- `User 1—N Notification`, `User 1—N CompetencyMatrix`.
- `Lesson 1—N DocumentChunk`; `User 1—N AiChatSession 1—N AiChatMessage`.
- Một `Question` có thể liên kết đến một `Lesson` để hỗ trợ gợi ý ôn tập.

> Xem sơ đồ ERD trực quan đầy đủ (**24 bảng, 10 Enum**, khóa ngoại và liên kết logic) tại [ERD.md](./ERD.md). Trong Prisma schema, một số ID như `QuizAttempt.userId`, các trường tham chiếu trên `HrmSyncLog`, `UserAuditLog`, `DocumentChunk.courseId`/`moduleId` và `AiChatSession.courseId`/`lessonId` không khai báo quan hệ Prisma/FK cứng; quan hệ tương ứng ở đây được mô tả ở mức nghiệp vụ.

## 7. Ma trận truy vết Use Case – API / chức năng (16 controllers, 91 REST endpoints)

| Use Case | API / phân hệ chính | Vai trò chính |
|---|---|---|
| UC-01 | `/auth/login`, `/auth/refresh`, `/auth/me`, `/auth/change-password`, `/auth/logout` | Tất cả |
| UC-02 | `/auth/me` | Tất cả |
| UC-03 | `/users`, `/users/departments`, `/users/departments/:id`, `/users/departments/:id/transfer`, `/users/audit-logs` | ADMIN; HR/TRAINER đọc danh sách có scope và đọc danh mục phòng ban (không có `userCount`) |
| UC-04 | `/courses`, `/courses/:id/modules`, `/modules/:id`, `/modules/:id/lessons`, `/files` | TRAINER chủ khóa, ADMIN |
| UC-05 | `/modules/:moduleId/quiz`, `/quizzes/:id`, `/quizzes/:id/versions`, `/quizzes/:id/versions/:versionId`, `/quizzes/:id/questions`, `/questions`, import Excel | TRAINER chủ khóa, ADMIN |
| UC-06 | `/learning-paths`, `/learning-paths/:id/courses`, `/learning-paths/:id/validation` | HR/ADMIN; TRAINER kiểm định |
| UC-07 | `POST /enrollments`, `POST /enrollments/extend`, `GET/PUT/DELETE /enrollments` | HR/ADMIN toàn phạm vi; TRAINER chỉ khóa học đơn do mình tạo/giao (không xóa, không gia hạn lộ trình) |
| UC-08 | `POST /assignments/path`, `/enrollments` | HR/ADMIN |
| UC-09 | `/progress/my-progress`, `/progress/update`, `/lessons/:id` | EMPLOYEE |
| UC-10 | `/quizzes/:id`, `/quizzes/:id/start`, `/quizzes/:id/submit`, `/quizzes/:id/retake-suggestions` | EMPLOYEE; staff xem trước |
| UC-11 | `/notifications`, `/notifications/read-all`, `/notifications/reminders/run` | Tất cả; quét thủ công HR/ADMIN |
| UC-12 | `/reports/*`, `/competency/recalculate` | Tất cả theo scope; tính lại HR/ADMIN |
| UC-13 | `/hrm/*` | Mock API; màn hình vận hành HR/ADMIN |
| UC-14 | `/health`, `/nginx-health` | Public |
| UC-15 | `/ai/status`, `/ai/chat`, `/ai/sessions`, `/ai/sessions/:id`, `/ai/index/lesson/:lessonId`, `/ai/index/rebuild` | EMPLOYEE (chat/sessions); TRAINER/ADMIN (index) |

## 8. Các điểm cần xác nhận

1. Endpoint mock HRM hiện dùng `ApiKeyGuard` (chấp nhận `x-api-key` hoặc JWT HR/ADMIN); cần xác nhận chính sách xác thực khi tích hợp HRM thật.
2. Quy tắc số lượng bước trong `LearningPath` và phạm vi mở khóa tuần tự (`STRICT_LESSON_ORDER=false`) đã chốt cho baseline MVP v1.0 (`TBC-03`: 13 lộ trình theo 5 cấp bậc kết hợp chuyên môn, số chặng linh hoạt có Quiz cuối); chỉ cần rà soát lại nếu vận hành Production yêu cầu cấu trúc cố định hoặc bật tuần tự cấp bài học.
3. Chính sách tổng hợp điểm năng lực cuối cùng (`bestScore` theo 4 nhóm kỹ năng chuẩn trên Ma trận năng lực vs `Attempt-based` trên Báo cáo Quiz) cần chủ sở hữu nghiệp vụ phê duyệt chính thức cho production.
4. Chính sách lưu trữ dài hạn (retention) và xuất dữ liệu cho bảng `user_audit_logs` (35 hành động) cần xác nhận trước khi vận hành chính thức.

## 9. Tài liệu liên quan

- [Sơ đồ Thực thể – Liên kết (`ERD.md`)](./ERD.md)
- [Trạng thái & Quyết định phân hệ Quiz (`QUIZ-STATUS-AND-DECISIONS.md`)](../archive/QUIZ-STATUS-AND-DECISIONS.md)
- [Traceability Matrix](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md)
- [Glossary](./GLOSSARY.md)
- [User Stories & Acceptance Criteria](./ACCEPTANCE-CRITERIA.md)
- [Business Process / BPMN](./BUSINESS-PROCESS.md)
- [Stakeholder & Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [SRS dự án](./SRS.md)
- [Sơ đồ luồng hệ thống](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/SYSTEM-FLOWS.md)
- [API guide](../../backend/guideAPI.md)
- [Prisma schema](../../backend/prisma/schema.prisma)
- [Frontend RBAC](../../frontend/src/lib/rbac.ts)
- [E2E regression tests](../../e2e/tests/week5-regression.spec.ts)
