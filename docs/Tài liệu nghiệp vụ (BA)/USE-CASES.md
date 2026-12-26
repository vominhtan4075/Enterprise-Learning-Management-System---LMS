# Use Case — Corporate LMS

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.3 — đồng bộ hiện trạng repository (15 Use Cases) |
| Ngày cập nhật | 26/12/2026 (`develop` @ `e6a5897`, sau PR #90–#100) |
| Mã dự án | DT02 — Corporate LMS (NovaTech Solutions) |

## 1. Mục đích và phạm vi

Tài liệu liệt kê các Use Case chính của Corporate LMS theo chức năng và vai trò đang có trong repository. Các Use Case mô tả tương tác giữa tác nhân với hệ thống; mô hình đối tượng ở cuối tài liệu mô tả dữ liệu nghiệp vụ được tạo, đọc hoặc cập nhật trong các luồng đó.

Đây là đặc tả hiện trạng để phân tích và kiểm thử, không phải khẳng định mọi hành vi đã được nghiệm thu production. Khi API guide, frontend và backend có dấu hiệu khác nhau, tài liệu ghi rõ điểm cần xác nhận thay vì tự chọn một hành vi.

## 2. Tác nhân

| Tác nhân | Loại | Mô tả |
|---|---|---|
| Khách chưa đăng nhập | Người dùng | Có thể đăng nhập; truy cập healthcheck public. |
| EMPLOYEE | Người dùng chính | Học nội dung được giao, cập nhật tiến độ, làm quiz và xem dữ liệu cá nhân. |
| TRAINER | Người dùng chính | Biên soạn khóa học do mình sở hữu, giao khóa học và xem báo cáo theo phạm vi. |
| HR | Người dùng chính | Quản lý lộ trình, giao khóa/lộ trình, theo dõi báo cáo và vận hành đồng bộ nhân sự. |
| ADMIN | Người dùng chính | Quản trị người dùng và quyền; có quyền quản trị toàn hệ thống. |
| Scheduler | Tác nhân thời gian | Kích hoạt quét nhắc hạn theo lịch cấu hình. |
| Mock HRM | Hệ thống ngoài mô phỏng | Cung cấp dữ liệu nhân viên mẫu cho luồng đồng bộ; chưa phải kết nối HRM sản xuất. |
| SMTP / Mail service | Hệ thống hỗ trợ tùy chọn | Gửi email nếu môi trường được cấu hình; thông báo trong ứng dụng là luồng chính được mô tả. |
| Gemini AI API | Hệ thống ngoài tùy chọn | Cung cấp embedding `vector(768)` và sinh câu trả lời RAG cho `UC-15` khi cấu hình `GEMINI_API_KEY`. |

## 3. Sơ đồ Use Case theo tác nhân

### 3.1 Tài khoản và quản trị

```mermaid
flowchart LR
    Guest["Khách chưa đăng nhập"]
    Employee["EMPLOYEE"]
    Trainer["TRAINER"]
    HR["HR"]
    Admin["ADMIN"]

    subgraph Account["Corporate LMS — tài khoản"]
        UC01(["UC-01<br/>Đăng nhập / đổi mật khẩu"])
        UC02(["UC-02<br/>Quản lý hồ sơ cá nhân"])
        UC03(["UC-03<br/>Quản trị người dùng và vai trò"])
        UC14(["UC-14<br/>Kiểm tra tình trạng hệ thống"])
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
```

### 3.2 Nội dung, giao bài và học tập

```mermaid
flowchart LR
    Employee["EMPLOYEE"]
    Trainer["TRAINER"]
    HR["HR"]
    Admin["ADMIN"]

    subgraph Learning["Corporate LMS — đào tạo"]
        UC04(["UC-04<br/>Biên soạn khóa học"])
        UC05(["UC-05<br/>Quản lý quiz / câu hỏi"])
        UC06(["UC-06<br/>Quản lý lộ trình"])
        UC07(["UC-07<br/>Giao khóa học"])
        UC08(["UC-08<br/>Giao lộ trình"])
        UC09(["UC-09<br/>Học và cập nhật tiến độ"])
        UC10(["UC-10<br/>Làm bài quiz"])
        UC15(["UC-15<br/>Hỏi đáp AI Tutor (RAG)"])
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

TRAINER có thể kiểm định cấu trúc lộ trình nhưng không có quyền tạo/sửa lộ trình theo API guide. EMPLOYEE chỉ học, làm quiz và hỏi AI Tutor trong phạm vi nội dung đã được giao và mở khóa; TRAINER (chủ khóa) và ADMIN chỉ có quyền lập chỉ mục vector cho AI Tutor (không có quyền chat `/ai/chat`).

### 3.3 Vận hành, thông báo và báo cáo

```mermaid
flowchart LR
    Employee["EMPLOYEE"]
    Trainer["TRAINER"]
    HR["HR"]
    Admin["ADMIN"]
    Scheduler["Scheduler"]
    MockHRM["Mock HRM"]

    subgraph Operations["Corporate LMS — vận hành"]
        UC11(["UC-11<br/>Thông báo / nhắc hạn"])
        UC12(["UC-12<br/>Dashboard / báo cáo / năng lực"])
        UC13(["UC-13<br/>Đồng bộ nhân sự HRM"])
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
| UC-03 | Quản trị người dùng và vai trò | ADMIN | ADMIN đã đăng nhập |
| UC-04 | Biên soạn và xuất bản khóa học | TRAINER, ADMIN | Có quyền trên khóa học |
| UC-05 | Quản lý quiz và ngân hàng câu hỏi | TRAINER, ADMIN | Có quyền trên khóa học/học phần |
| UC-06 | Quản lý và kiểm định lộ trình | HR, ADMIN; TRAINER chỉ kiểm định | Đã đăng nhập |
| UC-07 | Giao khóa học đơn | HR, TRAINER, ADMIN | Khóa học có thể giao; có đối tượng và deadline |
| UC-08 | Giao lộ trình | HR, ADMIN | Lộ trình đạt điều kiện validator |
| UC-09 | Học nội dung và cập nhật tiến độ | EMPLOYEE | Đã được giao nội dung |
| UC-10 | Làm quiz và xem kết quả | EMPLOYEE | Quiz đã xuất bản, mở khóa và còn lượt |
| UC-11 | Xem thông báo và chạy nhắc hạn | Mọi vai trò; Scheduler; HR/ADMIN chạy thủ công | Có thông báo/enrollment cần quét |
| UC-12 | Xem dashboard, báo cáo và ma trận năng lực | Mọi vai trò theo phạm vi | Đã đăng nhập |
| UC-13 | Đồng bộ nhân sự từ Mock HRM | HR, ADMIN / Mock HRM | Endpoint mock sẵn sàng; dữ liệu nhân viên hợp lệ |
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

**Luồng chính**

1. Người dùng nhập email và mật khẩu (trang `/login` không tự điền sẵn mật khẩu demo — PR #71).
2. Hệ thống xác minh tài khoản, mật khẩu và trạng thái hoạt động.
3. Hệ thống tạo bản ghi `auth_sessions` hạn cố định **8 giờ**, đặt cookie `lms_refresh` (`HttpOnly`, `Secure`, `SameSite=Strict`), và trả JWT Access Token (`JWT_EXPIRES_IN=45m`, lưu `sessionStorage`) cùng `session`, vai trò và `mustChangePassword`.
4. Trong quá trình sử dụng (kể cả khi làm Quiz), khi Access Token gần hết hạn hoặc nhận `401`, hệ thống tự gọi `POST /auth/refresh` (xoay vòng refresh token) để giữ phiên liên tục tối đa 8 giờ từ lúc đăng nhập.
5. Nếu không cần đổi mật khẩu, người dùng được chuyển vào `/dashboard`.
6. Khi đăng xuất, hệ thống xóa riêng phiên trình duyệt hiện tại (`sid`) khỏi `auth_sessions` và xóa cookie `lms_refresh` (không ảnh hưởng phiên trên trình duyệt khác).

**Luồng thay thế / lỗi**

- Thông tin không hợp lệ hoặc tài khoản không hoạt động: từ chối đăng nhập.
- `mustChangePassword = true`: chỉ cho phép luồng đổi mật khẩu tại `/change-password` (có auth guard chặn người chưa đăng nhập — PR #71) đến khi hoàn tất.
- Mật khẩu mới không đạt chính sách (tối thiểu 8 ký tự, chữ hoa, chữ thường, số, ký tự đặc biệt) hoặc mật khẩu hiện tại sai: báo lỗi và cho phép nhập lại.
- Đổi mật khẩu làm token cũ hết hiệu lực; frontend tự re-login hoặc yêu cầu đăng nhập lại bằng thông tin mới.
- Backend mất kết nối / trả `502` khi đang đăng nhập: giữ nguyên phiên và hiển thị banner `"Không thể kết nối Backend"` kèm nút `"Thử lại"` (PR #71).

### UC-02 — Xem và cập nhật hồ sơ cá nhân

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE, TRAINER, HR, ADMIN |
| Tiền điều kiện | Đã đăng nhập |
| Hậu điều kiện | Hồ sơ trả về là dữ liệu mới; không thay đổi vai trò qua chức năng hồ sơ cá nhân |
| API liên quan | `GET /auth/me`, `PUT /auth/me` |

**Luồng chính:** Người dùng mở hồ sơ, hệ thống trả thông tin tài khoản; người dùng cập nhật tên hiển thị; backend lưu và trả hồ sơ cập nhật.

**Ngoại lệ:** Request không có JWT hợp lệ bị từ chối; các trường ngoài phạm vi cập nhật hồ sơ bị validation từ chối.

### UC-03 — Quản trị người dùng và vai trò

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | ADMIN |
| Tiền điều kiện | ADMIN đã đăng nhập; tài khoản mục tiêu tồn tại khi sửa |
| Hậu điều kiện | Tài khoản được tạo/cập nhật/khóa hoặc xóa mềm theo thao tác; mọi thay đổi thành công được ghi nhận bất biến vào `user_audit_logs` |
| API liên quan | `/users`, `GET /users/audit-logs` |

**Luồng chính**

1. ADMIN mở danh sách `/users`; có thể tìm kiếm, lọc theo vai trò/cấp bậc/trạng thái, phân trang và đổi số dòng/trang (`10/15/25/50`).
2. ADMIN tạo tài khoản hoặc chọn tài khoản để cập nhật.
3. ADMIN có thể đổi vai trò, khóa/mở khóa hoặc xóa mềm (mọi thao tác nhạy cảm đều qua `ConfirmDialog` xác nhận — PR #88).
4. Backend kiểm tra dữ liệu hợp lệ, các ràng buộc bảo vệ tài khoản quản trị và ghi nhật ký `user_audit_logs` trong cùng transaction (PR #87).
5. ADMIN có thể mở `/audit-logs` để tra cứu, lọc theo loại hành động (`CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE`), từ khóa và khoảng ngày theo giờ Việt Nam.

**Luồng thay thế / lỗi**

- Vai trò không có quyền: trả lỗi 403.
- Trùng email/mã nhân viên: từ chối do xung đột dữ liệu.
- Tự khóa, tự hạ quyền hoặc làm mất ADMIN cuối cùng: từ chối theo ràng buộc hiện hành.
- Mật khẩu tạo mới bị bỏ trống: hệ thống có thể tạo mật khẩu tạm và buộc đổi ở lần đăng nhập đầu.

### UC-04 — Biên soạn và xuất bản khóa học

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | TRAINER (khóa do mình sở hữu), ADMIN |
| Tác nhân phụ | Files API |
| Tiền điều kiện | Người biên soạn đã đăng nhập và có quyền trên khóa |
| Hậu điều kiện | Nội dung khóa học được lưu; khóa có thể chuyển sang published nếu đạt điều kiện |
| Đối tượng chính | `Course`, `Module`, `Lesson`, `File` |

**Luồng chính**

1. Người biên soạn tạo khóa học mới hoặc mở một khóa hiện có.
2. Thêm/sửa/xóa học phần và sắp thứ tự.
3. Thêm/sửa/xóa bài học với loại VIDEO, PDF hoặc MARKDOWN (loại MARKDOWN cho phép soạn trực tiếp hoặc tải lên tệp `.md` UTF-8 tối đa 1 MB — PR #93).
4. Với PDF, tải file lên hoặc nhập đường dẫn hợp lệ; hệ thống xác minh định dạng PDF, giới hạn 20 MB và chặn nhập nhầm đường dẫn video (PR #93).
5. Người biên soạn xuất bản khóa học.
6. Backend kiểm tra điều kiện publish và lưu trạng thái.

**Luồng thay thế / lỗi**

- TRAINER không sở hữu khóa: từ chối thao tác.
- Khóa thiếu học phần/bài học bắt buộc: không cho publish.
- Có học viên đang học hoặc có lịch sử thi: một số thao tác cấu trúc bị giới hạn với TRAINER.
- Xóa file còn được bài học tham chiếu: từ chối hoặc yêu cầu xử lý liên kết theo quyền.
- ADMIN có quyền quản trị vượt qua các giới hạn nghiệp vụ được API guide ghi nhận.

### UC-05 — Quản lý quiz và ngân hàng câu hỏi

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | TRAINER sở hữu khóa, ADMIN |
| Tiền điều kiện | Học phần tồn tại; tác nhân có quyền biên soạn |
| Hậu điều kiện | Quiz/câu hỏi được lưu; quiz chỉ publish khi đạt điều kiện |
| Đối tượng chính | `Quiz`, `Question`, `Lesson` |

**Luồng chính**

1. Người biên soạn tạo quiz cho học phần (tối đa một quiz cho mỗi học phần).
2. Cấu hình điểm đạt, thời gian (nếu có), số lượt tối đa và trạng thái.
3. Tạo/sửa câu hỏi trắc nghiệm 1 đáp án đúng (MCQ, `DEC-QUIZ-01`) với nội dung, 2–6 lựa chọn (`A–F`), đáp án đúng, giải thích và bài học liên quan (nhãn kỹ năng kế thừa từ `Course.skillName`; thứ tự câu hỏi cố định theo UUID v7 — PR #70).
4. Có thể nhập câu hỏi từ file Excel theo mẫu.
5. Xuất bản quiz khi có ít nhất một câu hỏi active.

**Luồng thay thế / lỗi**

- Quiz đã tồn tại trong học phần: không tạo quiz thứ hai.
- Thiếu câu hỏi active hoặc dữ liệu câu hỏi không hợp lệ: không publish.
- Quiz đã có lượt thi: việc xóa bị giới hạn.
- Câu hỏi cuối cùng đang active không thể bị vô hiệu hóa/xóa nếu khiến quiz đã publish không còn câu hỏi khả dụng.
- Học viên không được trả `correctAnswer` hoặc `explanation` trước khi nộp.

### UC-06 — Quản lý và kiểm định lộ trình

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | HR, ADMIN |
| Tác nhân phụ | TRAINER chỉ kiểm định cấu trúc |
| Tiền điều kiện | Đã đăng nhập; quyền quản trị lộ trình nếu tạo/sửa |
| Hậu điều kiện | Lộ trình và thứ tự khóa học được lưu hoặc trả kết quả kiểm định |
| Đối tượng chính | `LearningPath`, `PathCourse`, `Course`, `Quiz` |

**Luồng chính**

1. HR/ADMIN tạo hoặc mở lộ trình.
2. Thêm/gỡ khóa học và sắp thứ tự.
3. Yêu cầu kiểm định cấu trúc.
4. Hệ thống trả `valid`, lỗi/khuyến nghị và thông tin về quiz cuối.
5. HR/ADMIN lưu hoặc lưu trữ lộ trình hợp lệ.

**Luồng thay thế / lỗi**

- Lộ trình chưa hợp lệ: trả danh sách vấn đề để sửa.
- HR cố sửa cấu trúc đang được học viên sử dụng: có thể nhận lỗi `PATH_IN_USE`.
- ADMIN có quyền quản trị vượt qua chặn `PATH_IN_USE` theo API guide.
- TRAINER chỉ kiểm định, không được tạo/sửa/xóa lộ trình.
- Số lượng khóa học/lộ trình linh hoạt theo validator hiện tại; quy tắc cứng 4 module + 1 final chưa được xác nhận.

### UC-07 — Giao khóa học đơn

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | HR, TRAINER, ADMIN |
| Tiền điều kiện | Khóa học có thể giao; chọn được ít nhất một nhân viên/nhóm; deadline hợp lệ |
| Hậu điều kiện | Enrollment được tạo cho các đối tượng phù hợp; kết quả xử lý được trả về |
| Đối tượng chính | `CourseEnrollment`, `User`, `Course` |
| API liên quan | `POST /enrollments` |

**Luồng chính**

1. Tác nhân chọn khóa học, deadline và đối tượng theo user, danh sách user, phòng ban hoặc cấp bậc.
2. Backend tìm nhân viên phù hợp và kiểm tra quyền/ngày hạn.
3. Backend tạo enrollment, lưu người giao và nguồn giao.
4. Hệ thống trả số lượng tạo thành công, bỏ qua và các lý do.
5. Nhân viên nhìn thấy khóa học được giao.

**Luồng thay thế / lỗi**

- Giao trùng cho cùng người và khóa: bỏ qua hoặc trả xung đột theo API.
- Deadline không hợp lệ hoặc không có đối tượng phù hợp: request bị từ chối hoặc kết quả ghi rõ đối tượng bị bỏ qua.
- EMPLOYEE không thể tự giao khóa cho mình qua endpoint quản trị.

### UC-08 — Giao lộ trình

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | HR, ADMIN |
| Tiền điều kiện | Lộ trình đạt validator; có đối tượng và deadline hợp lệ |
| Hậu điều kiện | `PathEnrollment` được tạo cho đối tượng phù hợp |
| Đối tượng chính | `PathEnrollment`, `LearningPath`, `User` |
| API liên quan | `POST /assignments/path` |

**Luồng chính**

1. HR/ADMIN chọn lộ trình, deadline và đối tượng theo user, danh sách user, phòng ban hoặc cấp bậc.
2. Backend kiểm định cấu trúc lộ trình.
3. Backend tạo enrollment cho đối tượng hợp lệ, lưu nguồn và người giao.
4. Hệ thống trả số lượng tạo/bỏ qua và lý do tương ứng.
5. Người học xem lộ trình được giao.

**Luồng thay thế / lỗi**

- Lộ trình không đạt điều kiện: trả `PATH_STRUCTURE_INVALID`, không giao nội dung sai cấu trúc.
- Bản ghi trùng hoặc deadline sai: từ chối/bỏ qua theo kết quả API.
- TRAINER không được giao lộ trình qua endpoint này.

### UC-09 — Học nội dung và cập nhật tiến độ

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE |
| Tiền điều kiện | Đã đăng nhập; được ghi danh vào khóa/lộ trình |
| Hậu điều kiện | Tiến độ bài học được lưu; dashboard và nội dung tiếp theo được cập nhật |
| Đối tượng chính | `CourseEnrollment`, `PathEnrollment`, `Lesson`, `UserProgress` |
| API liên quan | `GET /progress/my-progress`, `GET /lessons/:id`, `POST /progress/update` |

**Luồng chính**

1. Học viên mở `/dashboard` (Hero Card có vòng tiến độ SVG, thẻ Hạn sắp tới / Hạn cần xử lý, danh sách Khóa học của tôi — PR #74) hoặc `/my-learning` (qua Top Header trên desktop / Bottom Navigation Bar trên mobile) để chọn khóa/lộ trình được giao.
2. Hệ thống trả tiến độ, nội dung tiếp theo (`nextUp`), deadline và trạng thái mở khóa.
3. Học viên mở phòng học `/courses/[id]` (có breadcrumbs và tối ưu thao tác mobile — PR #77) để đọc/xem bài học (VIDEO, PDF hoặc MARKDOWN).
4. Học viên đánh dấu bài hoàn thành trên thanh hành động đáy (tự đẩy theo `--learner-nav` trên mobile).
5. Backend lưu `UserProgress`, tính cập nhật tiến độ và trả nội dung tiếp theo có thể học (hoặc mở khóa bài kiểm tra học phần).

**Luồng thay thế / lỗi**

- Chưa được ghi danh: trả `NOT_ENROLLED`.
- Nội dung bị khóa: trả `BR02_LOCK_CONSTRAINT` và lý do khóa.
- Người FRESHER chưa có onboarding path có thể được gán lộ trình mặc định theo cấu hình.
- Mức độ khóa tuần tự phụ thuộc cấu hình `STRICT_LESSON_ORDER`.

### UC-10 — Làm quiz và xem kết quả

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE |
| Tác nhân phụ | TRAINER/HR/ADMIN ở chế độ xem trước trên giao diện |
| Tiền điều kiện | Quiz đã publish, học viên được phép truy cập và còn lượt thi |
| Hậu điều kiện | Một `QuizAttempt` được lưu; kết quả được dùng cho tiến độ/năng lực |
| Đối tượng chính | `Quiz`, `Question`, `QuizAttempt`, `CompetencyMatrix` |
| API liên quan | `GET /quizzes/:id`, `POST /quizzes/:id/start`, `POST /quizzes/:id/submit`, `GET /quizzes/:id/retake-suggestions` |

**Luồng chính**

1. Học viên xem khung tổng quan bài kiểm tra trong phòng học (số câu, thời gian, điểm chuẩn đạt, số lượt làm, lịch sử thi — giao diện cập nhật tại PR #77) và bấm bắt đầu/tiếp tục làm bài.
2. Backend gọi `POST /quizzes/:id/start` để khởi tạo hoặc khôi phục phiên làm bài (`status = ACTIVE`, `startedAt`, `expiresAt`) và trả danh sách câu hỏi theo thứ tự cố định UUID v7 (PR #70 `ST-01`), không trả đáp án đúng/lời giải.
3. Học viên chọn đáp án, có thể đánh dấu cờ câu hỏi; nếu có giới hạn thời gian (`timeLimitMin`), đồng hồ đếm ngược đồng bộ từ server và khôi phục nguyên vẹn khi tải lại trang (F5 — `MT-031`).
4. Học viên nộp bài (`POST /quizzes/:id/submit`); backend chấm điểm theo ngưỡng đạt động của từng đề (`quiz.passingScore`, PR #70 `CF-03`), xác định đạt/không đạt và lưu lượt thi.
5. Giao diện hiển thị kết quả và lượt còn lại.
6. Nếu đạt, hệ thống cập nhật tiến độ (`unlock-engine` dùng điểm chuẩn động) và năng lực (`bestScore`); nếu chưa đạt, hệ thống trả bài học gợi ý (`retake-suggestions`) và hiển thị khung gợi ý ôn tập trong phòng học (PR #77).

**Luồng thay thế / lỗi**

- Quiz chưa mở khóa: trả `BR02_LOCK_CONSTRAINT`.
- Hết lượt: trả `QUIZ_MAX_ATTEMPTS_REACHED`.
- Khi hết giờ (`00:00`), giao diện tự nộp các câu trả lời đã chọn.
- TRAINER/HR/ADMIN mở chế độ xem trước trên giao diện nhưng bị chặn nộp bài tính điểm chính thức (`403`, chỉ `EMPLOYEE` được gọi `/submit`; `backend/guideAPI.md` đã đồng bộ tại PR #70 `CF-05`).

### UC-11 — Xem thông báo và chạy nhắc hạn

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Mọi vai trò; Scheduler |
| Tác nhân phụ | HR/ADMIN chạy quét thủ công |
| Tiền điều kiện | Có thông báo hoặc enrollment cần quét |
| Hậu điều kiện | Thông báo được lưu; trạng thái đọc/quá hạn được cập nhật |
| Đối tượng chính | `Notification`, `CourseEnrollment`, `PathEnrollment` |

**Luồng chính**

1. Scheduler chạy theo cron hoặc HR/ADMIN gọi tác vụ nhắc hạn thủ công.
2. Hệ thống quét deadline theo múi giờ `Asia/Ho_Chi_Minh` (UTC+7 — đã đồng bộ hiển thị ngày trong `notifications.body` tại PR #68 `BUG-BE-02`), tạo nhắc hạn D-3/D-1/D-0 và đánh dấu quá hạn nếu cần.
3. Khóa chống trùng ngăn tạo thông báo lặp.
4. Người dùng xem danh sách và unread count.
5. Người dùng đánh dấu một hoặc tất cả thông báo đã đọc.

**Luồng thay thế / lỗi**

- Không có deadline cần xử lý: kết thúc mà không tạo thông báo.
- Thông báo đã có cùng khóa chống trùng: không tạo bản ghi lặp.
- Việc gửi email phụ thuộc cấu hình mailer; thông báo trong ứng dụng được lưu trong hệ thống.

### UC-12 — Xem dashboard, báo cáo và ma trận năng lực

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Mọi vai trò theo phạm vi |
| Tiền điều kiện | Đã đăng nhập |
| Hậu điều kiện | Dashboard/báo cáo được trả theo quyền; HR/ADMIN có thể yêu cầu tính lại |
| Đối tượng chính | `UserProgress`, `QuizAttempt`, `CompetencyMatrix`, `CourseEnrollment`, `PathEnrollment` |

**Luồng chính**

1. Người dùng mở dashboard hoặc báo cáo phù hợp vai trò.
2. Backend xác định phạm vi dữ liệu: cá nhân, khóa được giao hoặc toàn tổ chức.
3. Hệ thống tổng hợp tiến độ, quá hạn, điểm quiz (`Attempt-based`) và năng lực (`bestScore` + `overallAvgScore` đã chuẩn hóa tại PR #70 `CF-02`), bảo toàn lịch sử `COMPLETED` của các khóa học đã xóa mềm (PR #97).
4. Người dùng lọc dữ liệu theo phòng ban, cấp bậc, lộ trình, khóa học (gồm khóa đã xóa còn lịch sử qua `GET /reports/course-options`), năm/quý theo giờ Việt Nam (`year`, `quarter` — PR #97) và trạng thái năng lực (`PASSED`/`GAP`/`NOT_ASSESSED`); người có quyền có thể xuất ma trận Excel khớp đủ 5 bộ lọc đang bật (PR #91).
5. HR/ADMIN có thể yêu cầu tính lại ma trận từ kết quả đánh giá.

**Luồng thay thế / lỗi**

- Không đủ quyền xem báo cáo tổ chức: trả 403.
- Chưa có kết quả đánh giá: hiển thị trạng thái chưa đánh giá theo hợp đồng báo cáo.
- Công thức tổng hợp năng lực chi tiết là điểm cần chủ sở hữu nghiệp vụ xác nhận.

### UC-13 — Đồng bộ nhân sự từ Mock HRM

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Mock HRM; HR/ADMIN xem lịch sử và trạng thái |
| Tiền điều kiện | Dữ liệu mock hợp lệ; API đồng bộ hoạt động |
| Hậu điều kiện | Hồ sơ LMS được tạo/cập nhật hoặc log lỗi/bỏ qua được lưu |
| Đối tượng chính | `User`, `HrmSyncLog`, `PathEnrollment` |

**Luồng chính**

1. Lấy danh sách nhân viên mock hoặc gửi payload nhân viên đến endpoint sync.
2. Backend đối chiếu `employeeCode`/email.
3. Tạo mới, cập nhật, thay đổi cấp bậc/phòng ban hoặc vô hiệu hóa tài khoản tùy dữ liệu.
4. Ghi log cho kết quả từng nhân viên.
5. Người FRESHER đủ điều kiện có thể được gán onboarding path theo cấu hình.
6. HR/ADMIN tra cứu Sync Logs và Training Status.

**Luồng thay thế / lỗi**

- Nhân viên không đủ dữ liệu hoặc đã được xử lý: ghi trạng thái skipped.
- Dữ liệu lỗi: ghi trạng thái failed cùng thông tin lý do.
- Controller dùng `ApiKeyGuard`: endpoint mock HRM chấp nhận `x-api-key` hoặc JWT HR/ADMIN; cần xác nhận chính sách này trước khi tích hợp HRM thật.

### UC-14 — Kiểm tra tình trạng hệ thống

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | Khách chưa đăng nhập / hệ thống giám sát |
| Tiền điều kiện | Backend đang chạy |
| Hậu điều kiện | Trả trạng thái dịch vụ cùng kết nối phụ thuộc |
| API liên quan | `GET /api/v1/health`, `GET /nginx-health` (Staging) |

**Luồng chính:** Tác nhân gửi request healthcheck; backend kiểm tra PostgreSQL và Redis, sau đó trả trạng thái, uptime và thời điểm kiểm tra. Trên Staging, Nginx cung cấp `/nginx-health` (đã chuẩn hóa header tại PR #68 `BUG-OPS-01`) và luồng CD Azure VM tự động kiểm tra HTTPS redirect cùng `/api/docs` (PR #75, #76).

**Luồng thay thế:** Nếu một phụ thuộc không sẵn sàng, kết quả healthcheck phản ánh trạng thái lỗi để Docker/giám sát phát hiện.

### UC-15 — Hỏi đáp trợ lý AI Tutor (RAG) *(Bổ sung PR #64–#66, nâng cấp PR #82)*

| Thuộc tính | Mô tả |
|---|---|
| Tác nhân chính | EMPLOYEE |
| Tác nhân phụ | TRAINER / ADMIN (chỉ cho thao tác tái lập chỉ mục vector) |
| Tiền điều kiện | EMPLOYEE đã đăng nhập, có khóa học/bài học đã được giao và mở khóa; hệ thống có cấu hình `GEMINI_API_KEY` và Redis sẵn sàng |
| Hậu điều kiện | Phiên hội thoại (`AiChatSession`) và tin nhắn (`AiChatMessage`) kèm nguồn trích dẫn đã xác minh được lưu |
| API liên quan | `GET /api/v1/ai/status` (nhận `?courseId=&lessonId=`), `POST /api/v1/ai/chat`, `GET /api/v1/ai/sessions`, `GET /api/v1/ai/sessions/:id`, `DELETE /api/v1/ai/sessions/:id`, `POST /api/v1/ai/index/lesson/:lessonId`, `POST /api/v1/ai/index/rebuild` |

**Luồng chính:** Học viên mở ngăn kéo AI Tutor (`ai-tutor-drawer.tsx`) thông qua nút tròn nổi kéo-thả đổi góc trái/phải (`ai-tutor-button.tsx`, hỗ trợ phím `ArrowLeft`/`ArrowRight` và tự đẩy theo `--learner-nav`/`data-controls` trên mobile từ PR #82) hoặc các nút trong phòng học, chọn phạm vi `"Bài đang mở"` hoặc `"Toàn khóa học"` và đặt câu hỏi. Hệ thống kiểm tra trạng thái sẵn sàng theo phạm vi qua `GET /ai/status` (`state`, `ready`), kiểm tra quyền ghi danh (`NOT_ENROLLED`) và mở khóa (`BR02_LOCK_CONSTRAINT`), xác minh quyền truy cập lịch sử `citations` (nếu tiếp tục phiên cũ cùng phạm vi; đổi phạm vi sẽ tự tách phiên mới), truy vấn `DocumentChunk` (`pgvector(768)`), gọi Gemini (`gemini-3.5-flash-lite`) sinh câu trả lời, xác minh trích dẫn `[Nguồn X]` và lưu vào `AiChatSession` / `AiChatMessage`.

**Luồng thay thế / ngoại lệ:**
- Chưa ghi danh khóa học: trả `403 NOT_ENROLLED`; bài học đang bị khóa theo `BR-02`: trả `422 BR02_LOCK_CONSTRAINT`; mất quyền xem học liệu đã trích dẫn trong lịch sử phiên cũ: trả `403 AUTH_FORBIDDEN`.
- Vượt quá 15 câu hỏi / 60 giây / `userId` (sliding-window Lua script trên Redis): trả `429 AI_RATE_LIMIT_EXCEEDED`.
- Vai trò `TRAINER`, `HR`, `ADMIN` gọi `/ai/chat`, `/ai/status` hoặc `/ai/sessions`: bị chặn (`403`) và không hiển thị giao diện chat trên không gian quản lý.
- Dịch vụ AI chưa cấu hình `GEMINI_API_KEY`, lỗi provider hoặc Redis rate-limit gián đoạn: trả `503 AI_SERVICE_UNAVAILABLE`, không làm gián đoạn luồng học chính; nếu câu trả lời không xác minh được `[Nguồn X]` hợp lệ, hệ thống trả thông điệp fallback an toàn thay vì bịa nguồn.

## 6. Mô hình đối tượng nghiệp vụ

| Đối tượng | Loại | Mô tả và liên hệ Use Case |
|---|---|---|
| `Role` | Danh mục | Vai trò EMPLOYEE, TRAINER, HR, ADMIN; quyết định quyền cho UC-01 đến UC-15. |
| `User` | Thực thể | Tài khoản, hồ sơ nhân viên, vị trí, phòng ban và trạng thái; tham gia hầu hết Use Case. |
| `AuthSession` | Thực thể xác thực | Phiên đăng nhập trình duyệt (hạn cố định 8 giờ), lưu hash refresh token và `tokenVersion` phục vụ UC-01. |
| `UserAuditLog` | Thực thể kiểm toán | Nhật ký bất biến ghi nhận các thao tác quản trị tài khoản (`CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE`) phục vụ UC-03. |
| `Course` | Thực thể nội dung | Khóa học do user tạo; chứa nhiều Module; có thể được giao độc lập hoặc thuộc LearningPath. |
| `Module` | Thực thể nội dung | Học phần trong Course; chứa Lesson và có tối đa một Quiz. |
| `Lesson` | Thực thể nội dung | Bài học VIDEO/PDF/MARKDOWN; có thể được theo dõi tiến độ và liên kết từ câu hỏi. |
| `File` | Thực thể tài nguyên | Metadata file tải lên; file PDF có thể được Lesson tham chiếu. |
| `LearningPath` | Thực thể đào tạo | Lộ trình nhắm đến cấp bậc; liên kết khóa học qua PathCourse. |
| `PathCourse` | Thực thể liên kết | Quan hệ lộ trình-khóa học, lưu `stepOrder`. |
| `CourseEnrollment` | Thực thể giao bài | Giao Course cho User, lưu deadline, trạng thái, nguồn và người giao. |
| `PathEnrollment` | Thực thể giao bài | Giao LearningPath cho User với các thông tin tương tự. |
| `UserProgress` | Thực thể tiến độ | Lưu trạng thái hoàn thành theo cặp User-Lesson. |
| `Quiz` | Thực thể đánh giá | Quiz gắn một Module; lưu điểm đạt, thời gian, số lượt và trạng thái publish. |
| `Question` | Thực thể đánh giá | Câu hỏi, lựa chọn, đáp án, giải thích, kỹ năng và bài học ôn tập liên quan. |
| `QuizAttempt` | Thực thể kết quả | Lượt làm bài, điểm, đạt/không đạt, số thứ tự và snapshot câu trả lời. |
| `CompetencyMatrix` | Thực thể tổng hợp | Điểm năng lực theo User và tên kỹ năng. |
| `Notification` | Thực thể giao tiếp | Thông báo gắn với User, có trạng thái đọc và khóa chống trùng. |
| `HrmSyncLog` | Thực thể tích hợp | Payload và kết quả đồng bộ từng nhân viên từ Mock HRM. |
| `DocumentChunk` | Thực thể AI / RAG | Đoạn văn bản tách từ bài học/PDF kèm vector embedding (`pgvector`) phục vụ UC-15. |
| `AiChatSession` | Thực thể AI / RAG | Phiên hội thoại trợ lý AI Tutor thuộc từng học viên. |
| `AiChatMessage` | Thực thể AI / RAG | Tin nhắn người dùng/trợ lý AI và danh sách nguồn trích dẫn trong phiên chat. |

### Quan hệ đối tượng quan trọng

- `Role 1—N User`.
- `User 1—N Course` với vai trò người tạo.
- `Course 1—N Module 1—N Lesson`.
- `Module 1—0..1 Quiz 1—N Question`.
- `LearningPath N—N Course` qua `PathCourse`, có thứ tự.
- `User N—N Course` qua `CourseEnrollment`; `User N—N LearningPath` qua `PathEnrollment`.
- `User N—N Lesson` qua `UserProgress`.
- `User 1—N Notification`, `User 1—N CompetencyMatrix`.
- `Lesson 1—N DocumentChunk`; `User 1—N AiChatSession 1—N AiChatMessage`.
- Một Question có thể liên kết đến một Lesson để hỗ trợ gợi ý ôn tập.

> Xem sơ đồ ERD trực quan đầy đủ (22 bảng, 10 Enum, khóa ngoại và liên kết logic) tại [ERD.md](./ERD.md). Trong Prisma schema, một số ID như `QuizAttempt.userId`, các trường tham chiếu trên `HrmSyncLog`, `UserAuditLog`, `DocumentChunk.courseId`/`moduleId` và `AiChatSession.courseId`/`lessonId` không khai báo quan hệ Prisma/FK cứng. Quan hệ tương ứng ở đây được mô tả ở mức nghiệp vụ, không khẳng định có foreign key trong database.

## 7. Ma trận truy vết Use Case – API / chức năng

| Use Case | API / phân hệ chính | Vai trò chính |
|---|---|---|
| UC-01 | `/auth/login`, `/auth/refresh`, `/auth/me`, `/auth/change-password`, `/auth/logout` | Tất cả |
| UC-02 | `/auth/me` | Tất cả |
| UC-03 | `/users`, `/users/audit-logs` | ADMIN; đọc danh sách có scope cho HR/TRAINER |
| UC-04 | `/courses`, `/courses/:id/modules`, `/modules/:id`, `/modules/:id/lessons`, `/files` | TRAINER chủ khóa, ADMIN |
| UC-05 | `/modules/:moduleId/quiz`, `/quizzes/:id`, `/quizzes/:id/questions`, `/questions`, import Excel | TRAINER chủ khóa, ADMIN |
| UC-06 | `/learning-paths`, `/learning-paths/:id/courses`, `/learning-paths/:id/validation` | HR/ADMIN; TRAINER kiểm định |
| UC-07 | `POST /enrollments`, `GET/PUT/DELETE /enrollments` | HR/TRAINER/ADMIN theo scope |
| UC-08 | `POST /assignments/path`, `/enrollments` | HR/ADMIN |
| UC-09 | `/progress/my-progress`, `/progress/update`, `/lessons/:id` | EMPLOYEE |
| UC-10 | `/quizzes/:id`, `/quizzes/:id/start`, `/quizzes/:id/submit`, `/quizzes/:id/retake-suggestions` | EMPLOYEE; staff xem trước |
| UC-11 | `/notifications`, `/notifications/read-all`, `/notifications/reminders/run` | Tất cả; quét thủ công HR/ADMIN |
| UC-12 | `/reports/*`, `/competency/recalculate` | Tất cả theo scope; tính lại HR/ADMIN |
| UC-13 | `/hrm/*` | Mock API; màn hình vận hành HR/ADMIN |
| UC-14 | `/health`, `/nginx-health` | Public |
| UC-15 | `/ai/status`, `/ai/chat`, `/ai/sessions`, `/ai/sessions/:id`, `/ai/index/lesson/:lessonId`, `/ai/index/rebuild` | EMPLOYEE (chat/sessions); TRAINER/ADMIN (index) |

## 8. Các điểm cần xác nhận

1. *(Đã đồng bộ — PR #70 `CF-05`)* Quyền nộp quiz (`POST /quizzes/:id/submit`) đã thống nhất chỉ dành cho `EMPLOYEE` trên cả controller và `backend/guideAPI.md`.
2. Endpoint mock HRM hiện dùng `ApiKeyGuard` (chấp nhận `x-api-key` hoặc JWT HR/ADMIN); cần xác nhận chính sách xác thực khi tích hợp HRM thật.
3. Quy tắc số lượng bước trong `LearningPath` và phạm vi mở khóa tuần tự (`STRICT_LESSON_ORDER`) còn phụ thuộc cấu hình/nghiệp vụ.
4. Chính sách tổng hợp điểm năng lực cuối cùng (`bestScore` trên Ma trận năng lực vs `Attempt-based` trên Báo cáo Quiz) cần chủ sở hữu nghiệp vụ phê duyệt chính thức.

## 9. Tài liệu liên quan

- [Sơ đồ Thực thể – Liên kết (`ERD.md`)](./ERD.md)
- [Trạng thái & Quyết định phân hệ Quiz (`QUIZ-STATUS-AND-DECISIONS.md`)](./QUIZ-STATUS-AND-DECISIONS.md)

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
