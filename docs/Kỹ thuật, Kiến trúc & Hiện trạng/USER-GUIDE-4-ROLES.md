# Hướng Dẫn Sử Dụng Hệ Thống Theo 4 Vai Trò — Corporate LMS

- **Hệ thống:** Corporate LMS — NovaTech Solutions (`DT02`)
- **Phiên bản đồng bộ:** `v1.0` (`02/01/2027`, nhánh `develop` @ `9489640`, 20 trang giao diện App Router)
- **Địa chỉ Staging:** `https://novatech-lms.duckdns.org` (hoặc `http://localhost:8080` khi chạy Docker Staging cục bộ)

---

## 1. Đăng nhập, đổi mật khẩu và quản lý tài khoản chung

Áp dụng cho cả 4 vai trò (`EMPLOYEE`, `TRAINER`, `HR`, `ADMIN`).

### 1.1 Đăng nhập hệ thống (`/login`)
1. Mở trang `/login`, nhập Email công ty và Mật khẩu, rồi bấm **Đăng nhập** (có thể bấm biểu tượng con mắt để hiện/ẩn mật khẩu).
2. Trên môi trường kiểm thử/demo, có thể mở khối **Tài khoản dùng thử (Demo)** để chọn nhanh một trong 6 tài khoản mẫu (mật khẩu chung `Password123!`):
   - `admin@novatech.com` (`ADMIN`, cấp `LEAD`)
   - `hr@novatech.com` (`HR`, cấp `SENIOR`)
   - `trainer@novatech.com` (`TRAINER`, cấp `SENIOR`)
   - `fresher.java@novatech.com` (`EMPLOYEE`, cấp `FRESHER`)
   - `huan.nguyen@novatech.com` (`EMPLOYEE`, cấp `JUNIOR`)
   - `khanh.nguyen3@novatech.com` (`EMPLOYEE`, cấp `INTERN`)
3. Sau khi đăng nhập, phiên làm việc được duy trì cố định **8 giờ** (tự làm mới JWT sau mỗi 45 phút mà không làm gián đoạn thao tác, kể cả khi đang làm bài kiểm tra). Nếu nhập sai mật khẩu quá **5 lần liên tiếp**, hệ thống tạm khóa đăng nhập trong **15 phút** theo địa chỉ IP và email.

### 1.2 Đổi mật khẩu lần đầu (`/change-password`)
- Với tài khoản mới được tạo kèm mật khẩu tạm hoặc đồng bộ từ HRM, hệ thống tự chuyển tới `/change-password` và tạm chặn các trang khác cho tới khi hoàn tất đổi mật khẩu.
- Mật khẩu mới phải đạt đủ 5 điều kiện hiển thị trực tiếp trên màn hình: tối thiểu 8 ký tự, có chữ hoa, chữ thường, chữ số, ký tự đặc biệt và khác mật khẩu cũ. Đổi xong sẽ thu hồi mọi phiên cũ trên các thiết bị khác.

### 1.3 Hồ sơ cá nhân, Thông báo và Đăng xuất (`/profile`, `/notifications`)
- Bấm vào tên tài khoản ở góc trên phải để mở **Thông báo**, **Hồ sơ cá nhân** hoặc **Đăng xuất**.
- Tại `/profile`, người dùng có thể sửa **Họ và tên hiển thị** và đổi mật khẩu chủ động; các trường Email, Vai trò, Cấp bậc, Phòng ban và Mã nhân viên ở chế độ chỉ đọc.
- Tại chuông thông báo trên thanh đầu trang (hoặc trang `/notifications`), bấm từng dòng để đánh dấu đã đọc và đi thẳng tới khóa học/lộ trình/bài kiểm tra liên quan, hoặc bấm **Đọc tất cả**.
- Bấm **Đăng xuất** chỉ đóng phiên ở trình duyệt hiện tại. Khi mất kết nối máy chủ tạm thời, giao diện giữ nguyên phiên và hiện thanh cảnh báo vàng kèm nút **Thử lại**.

---

## 2. Hướng dẫn cho Học viên (`EMPLOYEE`)

Giao diện Học viên dùng tông màu xanh lục (`#176552`), gồm 3 mục điều hướng trên thanh đầu trang (desktop) hoặc thanh điều hướng đáy (mobile): **Trang chủ** (`/dashboard`), **Khóa học của tôi** (`/my-learning`) và **Tiến độ học tập** (`/progress`).

### 2.1 Theo dõi công việc học tại Trang chủ (`/dashboard`) và Khóa học của tôi (`/my-learning`)
1. Trên **Trang chủ**, khối ưu tiên hiển thị tác vụ tiếp theo cần học (`nextUp`) kèm nút đi thẳng vào phòng học, danh sách chương trình đang theo học (xếp ưu tiên Quá hạn trước Đang học và Hoàn thành) cùng lịch tháng đánh dấu các ngày đến hạn.
2. Tại **Khóa học của tôi**, học viên xem toàn bộ lộ trình và khóa học lẻ được giao kèm phần trăm tiến độ và hạn hoàn thành. Bấm vào lộ trình để mở `/learning-paths/[id]` xem thứ tự các chặng, hoặc bấm vào khóa học để vào phòng học `/courses/[id]`.

### 2.2 Học bài và tuân thủ mở khóa tuần tự (`/courses/[id]`)
1. Cột trái phòng học hiển thị cây Học phần, Bài giảng và Đề kiểm tra kèm trạng thái `Đang mở`, `Đã hoàn thành` hoặc biểu tượng khóa (`BR-02`). Học viên phải hoàn thành học phần trước mới mở được học phần tiếp theo; trong cùng một học phần, phải hoàn thành đủ bài học bắt buộc (`isRequired`) mới mở được đề kiểm tra của học phần đó.
2. Hệ thống hỗ trợ 3 định dạng học liệu: video nhúng (YouTube/MP4), tài liệu PDF xem trực tiếp và bài đọc Markdown. Sau khi xem xong bài, bấm **Đánh dấu hoàn thành** ở thanh hành động dưới cùng để hệ thống cộng tiến độ và mở bước tiếp theo.

### 2.3 Làm bài kiểm tra trắc nghiệm (`/quizzes/[id]`)
1. Chọn đề kiểm tra trong phòng học để xem điểm chuẩn cần đạt (`70–100%`), thời gian làm bài, số câu hỏi, số lượt còn lại và lịch sử các lượt đã thi. Trước khi bấm **Bắt đầu làm bài**, nội dung câu hỏi chưa hiển thị.
2. Khi vào phòng thi, mỗi lượt làm bài gắn với một phiên trên máy chủ (câu hỏi tự trộn thứ tự nếu giảng viên bật `shuffleQuestions`). Học viên có thể bấm **Đánh dấu** cho các câu cần rà lại và nhảy nhanh qua bảng số câu hỏi (trên điện thoại dùng thanh ghim ở đầu trang để xem đồng hồ, số câu đã làm, lưới câu hỏi và nút **Nộp bài**).
3. Nếu lỡ tải lại trang (F5), đáp án đã chọn, cờ đánh dấu và đồng hồ đếm ngược được khôi phục nguyên vẹn từ máy chủ. Khi hết giờ (`00:00`), hệ thống tự nộp bài; nộp quá hạn cộng 15 giây ân hạn mạng sẽ bị ghi nhận trạng thái **Hết giờ** (`0%`).
4. Nếu chưa đạt điểm chuẩn, màn hình thông tin đề hiển thị danh sách bài giảng trong học phần để ôn lại trước khi làm lượt tiếp theo. Nếu đã đạt nhưng vẫn còn lượt thi, học viên vẫn có thể thi lại để nâng điểm cao nhất cho hồ sơ năng lực.

### 2.4 Hỏi đáp Trợ lý AI Tutor và xem Tiến độ (`/progress`)
- Trong phòng học `/courses/[id]`, mở **Trợ lý học tập AI Tutor** từ cột trái, nút **Hỏi AI bài này** ở đầu bài hoặc nút tròn nổi (có thể kéo sang góc trái/phải). Chọn phạm vi **Bài đang mở** hoặc **Toàn khóa học** để hỏi; AI chỉ trả lời dựa trên bài học đã mở khóa kèm thẻ trích dẫn nguồn bấm nhảy thẳng tới bài học (giới hạn 15 câu hỏi mỗi phút). Tab **Lịch sử** cho phép xem lại hoặc xóa phiên trò chuyện cũ.
- Trang **Tiến độ học tập** (`/progress`) tổng hợp tỷ lệ hoàn thành chung, số bài đã xong, số bài thi đạt, điểm trung bình và mức đạt chuẩn năng lực cá nhân trên 4 nhóm kỹ năng (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`).

---

## 3. Hướng dẫn cho Giảng viên (`TRAINER`)

Giao diện Quản trị dùng tông màu xanh dương (`#1b6ca8`) với thanh điều hướng bên trái (có thể thu gọn) chia thành 2 nhóm cho Giảng viên: **Đào tạo** (`Tổng quan đào tạo`, `Quản lý khóa học`, `Quản lý lộ trình`, `Quản lý ghi danh`) và **Theo dõi và báo cáo** (`Ma trận năng lực`, `Báo cáo đào tạo`). Giảng viên chỉ xem và biên tập các khóa học do chính mình tạo ra.

### 3.1 Tạo và biên soạn khóa học (`/courses`, `/courses/[id]/builder`)
1. Vào **Quản lý khóa học**, bấm tạo khóa học mới: nhập mã khóa học (`3–40` ký tự chữ hoa/số/`_`/`-`), tên khóa, thời lượng dự kiến và chọn bắt buộc 1 trong 4 nhóm kỹ năng chuẩn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`). Khóa học mới luôn ở trạng thái **Bản nháp**.
2. Mở **Biên soạn khóa học** (`/courses/[id]/builder`):
   - Cột trái dùng để tạo học phần (`Module`), thu/mở cây đề cương và đổi thứ tự học phần bằng mũi tên lên/xuống (khi đang có học viên học, chỉ được thêm học phần vào cuối khóa).
   - Tab **Bài giảng** cho phép tạo, sửa, sắp thứ tự và xóa mềm bài học theo 3 loại: **Video (URL)** (chỉ nhận `http://` hoặc `https://`), **Tài liệu PDF** (tải tệp PDF thật tối đa `20 MB`, không nhận đường dẫn video) và **Bài đọc Markdown** (soạn trực tiếp có xem trước hoặc tải tệp `.md` UTF-8 tối đa `1 MB`).
   - Tab **Thiết lập học phần** cập nhật mô tả và mốc ngày gợi ý (`dayStart`–`dayEnd`).
3. Để xuất bản khóa học, khóa phải có tối thiểu 1 học phần và 1 bài giảng. Bấm **Xuất bản khóa học**; khóa đang có học viên theo học hoặc nằm trong lộ trình hoạt động sẽ bị chặn ẩn nháp/xóa để bảo vệ tiến độ.

### 3.2 Biên soạn đề kiểm tra và nhập câu hỏi Excel (`QuizManagerPanel`)
1. Trong mỗi học phần, chọn tab **Đề kiểm tra** để tạo tối đa 1 đề thi: đặt tên đề, điểm chuẩn đạt (`70–100%`), thời gian làm bài (`1–240` phút hoặc để trống nếu không giới hạn), số lượt tối đa (`1–20`) và bật/tắt công tắc **Trộn thứ tự câu hỏi** (mặc định bật, chỉ áp dụng cho lượt thi mới).
2. Khi chỉnh sửa cấu hình, hệ thống kiểm tra xung đột đồng thời; nếu có người khác vừa sửa cùng trường đó, hệ thống báo lỗi `409` để tránh ghi đè nhầm.
3. Thêm câu hỏi trắc nghiệm 1 đáp án đúng (`2–6` phương án `A–F`) kèm giải thích, hoặc bấm **Tải file mẫu (.xlsx)** và **Nhập bộ câu hỏi** (tối đa `5 MB` / `500` câu, hỗ trợ chế độ **Cộng thêm** hoặc **Thay thế toàn bộ**). Nếu file Excel có dòng lỗi, toàn bộ lượt nhập được hủy và liệt kê chi tiết từng dòng sai.
4. Để xuất bản đề, cần có ít nhất 1 câu hỏi đang bật hiển thị. Khi đề đã có học viên thi hoặc đang có phiên mở, nút **Xóa đề** bị khóa (kể cả với `ADMIN`); hãy dùng **Hủy xuất bản** để giữ nguyên lịch sử. Bấm **Phiên bản** để mở modal xem lại bộ câu hỏi và đáp án gốc đã dùng để chấm điểm ở từng phiên bản cũ.

### 3.3 Giao khóa học lẻ, gia hạn và theo dõi lớp (`/enrollments`, `/reports`, `/competency`, `/learning-paths`)
- Tại **Quản lý ghi danh**, Giảng viên giao các khóa học đã xuất bản của mình cho cá nhân, phòng ban hoặc cấp bậc, và gia hạn đơn lẻ hoặc **Gia hạn hàng loạt** cho các khóa mình phụ trách (không giao/gia hạn lộ trình và không hủy ghi danh).
- Tại **Tổng quan đào tạo**, **Báo cáo đào tạo** và **Ma trận năng lực**, toàn bộ biểu đồ, tỷ lệ hoàn thành và tệp Excel xuất ra tự động giới hạn đúng phạm vi học viên và bài kiểm tra thuộc khóa do Giảng viên phụ trách.
- Tại **Quản lý lộ trình**, Giảng viên xem ở chế độ chỉ đọc các lộ trình có chứa khóa học của mình và kiểm tra điều kiện hợp lệ của lộ trình.

---

## 4. Hướng dẫn cho Nhân sự / Quản trị Đào tạo (`HR`)

Nhân sự dùng giao diện quản trị với đầy đủ 2 nhóm **Đào tạo**, **Theo dõi và báo cáo** cùng mục **Đồng bộ nhân sự** (`/hrm`) trong nhóm **Quản trị hệ thống** (không thấy `Quản lý người dùng` và `Nhật ký quản trị`).

### 4.1 Thiết kế và kiểm định lộ trình theo 5 cấp bậc (`/learning-paths`, `/learning-paths/[id]`)
1. Vào **Quản lý lộ trình**, lọc theo 5 cấp bậc (`Intern`, `Fresher`, `Junior`, `Senior`, `Tech Lead / Quản lý`) hoặc bấm **Tạo lộ trình** để khai báo tên, cấp bậc mục tiêu, cờ bắt buộc và số ngày dự kiến.
2. Vào **Cấu hình lộ trình** để thêm các khóa học đã xuất bản, sắp xếp thứ tự các chặng và theo dõi bảng kiểm tra cấu trúc: lộ trình đạt điều kiện giao khi mọi khóa học đều đã xuất bản, không có học phần rỗng và học phần cuối của khóa cuối cùng có đề kiểm tra đã xuất bản.
3. Lộ trình đang có học viên theo học sẽ bị chặn sửa cấu trúc hoặc lưu trữ (`PATH_IN_USE`) đối với vai trò `HR`.

### 4.2 Giao đào tạo, gia hạn hàng loạt và hủy ghi danh (`/enrollments`)
1. Bấm **Phân công chương trình đào tạo**, chọn giao **Khóa học lẻ** hoặc **Lộ trình**, đặt hạn hoàn thành (ngày trong tương lai hoặc hôm nay tính đến `23:59:59` giờ Việt Nam) và chọn người nhận theo 3 cách: chọn từng nhân viên (hỗ trợ dán danh sách nhiều email/mã NV cùng lúc), chọn cả phòng ban hoặc chọn theo cấp bậc (tối đa 500 học viên mỗi lần).
2. Dùng thanh tìm kiếm xuyên trang, lọc theo trạng thái (`Đang theo học`, `Quá hạn`, `Đã hoàn thành`), phòng ban và khoảng ngày giao.
3. Bấm **Gia hạn** hoặc **Gia hạn hàng loạt** để đổi hạn cho một chương trình hoặc chọn nhiều học viên qua nhiều trang cùng lúc (hỗ trợ trộn cả khóa học lẫn lộ trình trong cùng một giao dịch); bản ghi quá hạn tự quay lại trạng thái đang học và hệ thống gửi thông báo hạn mới cho học viên.
4. Bấm biểu tượng xóa ở từng dòng để **Hủy ghi danh** (có hộp thoại xác nhận); tiến độ từng bài và lịch sử điểm thi của học viên vẫn được giữ lại.

### 4.3 Báo cáo đào tạo, Ma trận năng lực và Xuất Excel (`/dashboard`, `/reports`, `/competency`)
- Trên **Tổng quan đào tạo** (`/dashboard`), lọc theo Năm/Quý để xem 5 biểu đồ vận hành; nếu có cảnh báo lượt quá hạn, bấm thẳng vào dải cảnh báo để chuyển sang danh sách ghi danh quá hạn đã lọc sẵn.
- Trên **Ma trận năng lực** (`/competency`), theo dõi dải 5 thẻ chuẩn cấp bậc (`Intern >= 60%`, `Fresher >= 70%`, `Junior >= 75%`, `Senior >= 85%`, `Lead >= 90%`) và bảng nhiệt 4 nhóm kỹ năng chuẩn. Có thể bấm **Tính lại điểm** để đồng bộ lại toàn bộ điểm năng lực từ kết quả thi, hoặc kết hợp 5 bộ lọc (`Phòng ban`, `Cấp bậc`, `Lộ trình`, `Trạng thái`, `Tìm tên`) rồi bấm **Xuất Excel** tải tệp `.xlsx` khớp đúng danh sách đang lọc kèm sheet tổng hợp theo cấp bậc.
- Trên **Báo cáo đào tạo** (`/reports`), chuyển giữa tab **Tiến độ hoàn thành** và **Kết quả kiểm tra**, lọc theo phòng ban, khóa học (kể cả khóa đã xóa nhưng còn lịch sử), năm và quý.

### 4.4 Đồng bộ nhân sự HRM (`/hrm`)
1. Tab danh sách nhân sự HRM hiển thị nguồn dữ liệu mô phỏng (lọc theo phòng ban và trạng thái `Đang làm việc` / `Đã nghỉ việc`); chọn từng nhân sự hoặc cả danh sách rồi bấm **Đồng bộ** (có hộp thoại xác nhận).
2. Quy tắc an toàn khi đồng bộ: phòng ban của nhân sự đang làm việc phải thuộc danh mục phòng ban đã khai báo; tài khoản đã bị Quản trị viên khóa thủ công sẽ được giữ nguyên trạng thái khóa và không bị tự động giao thêm lộ trình; nhân sự nghỉ việc sẽ bị vô hiệu hóa tài khoản và thu hồi phiên đăng nhập ngay.
3. Hai tab còn lại dùng để tra cứu **Lịch sử đồng bộ** (kèm payload chi tiết từng bản ghi) và **Trạng thái đào tạo** tổng hợp theo nhân viên (tìm kiếm xuyên trang theo tên, mã NV, email).

---

## 5. Hướng dẫn cho Quản trị viên hệ thống (`ADMIN`)

Quản trị viên thấy đủ cả 9 mục trên thanh điều hướng 3 nhóm (**Đào tạo**, **Theo dõi và báo cáo**, **Quản trị hệ thống**), có toàn quyền quản trị dữ liệu của `TRAINER` và `HR`, cùng 3 chức năng độc quyền dưới đây.

### 5.1 Quản lý người dùng và phân quyền (`/users`)
1. Tìm kiếm theo tên, email, mã nhân viên; lọc theo vai trò, cấp bậc, phòng ban, trạng thái hoạt động và tùy chỉnh số dòng hiển thị trên mỗi trang (`10/15/25/50`).
2. Bấm tạo người dùng mới: nếu bỏ trống ô mật khẩu, hệ thống tự sinh mật khẩu tạm mạnh, bật bắt buộc đổi mật khẩu lần đầu và mở hộp thoại có nút **Sao chép** gửi cho nhân viên.
3. Thao tác đổi vai trò, khóa/mở khóa và xóa mềm tài khoản đều yêu cầu xác nhận qua hộp thoại, tự thu hồi ngay phiên đăng nhập đang mở và chặn các thao tác tự khóa, tự hạ quyền hoặc làm mất tài khoản `ADMIN` hoạt động cuối cùng.

### 5.2 Quản trị danh mục phòng ban và điều chuyển nhân sự (`/users`)
- Mở khu vực quản lý phòng ban để xem số lượng nhân sự từng phòng (`userCount`), thêm phòng ban mới (tên duy nhất không phân biệt hoa thường), đổi tên phòng ban (tự động cập nhật tên mới cho toàn bộ tài khoản trực thuộc) và xóa phòng ban đã trống.
- Khi cần xóa phòng ban còn người hoặc sắp xếp lại tổ chức, dùng chức năng **Chuyển nhân sự** theo chế độ toàn bộ phòng ban hoặc chọn lọc từng người. Hệ thống đối chiếu số lượng nhân sự trước khi chuyển để tránh sai sót khi nhiều người cùng thao tác, chuyển cả tài khoản đang bị khóa và giữ nguyên toàn bộ tiến độ học cùng điểm thi.

### 5.3 Tra cứu Nhật ký quản trị (`/audit-logs`)
- Màn hình `/audit-logs` ghi vết bất biến **35 loại thao tác quản trị thuộc 6 nhóm**: Tài khoản, Ghi danh, Phòng ban, Khóa học và học liệu, Đề kiểm tra và Lộ trình (tuyệt đối không lưu mật khẩu hay mã băm).
- Hỗ trợ tìm kiếm theo người thực hiện, đối tượng liên quan, mã nhân viên hoặc mã/tên khóa học và lộ trình trong lượt ghi danh; lọc theo 6 nhóm hành động và khoảng ngày theo giờ Việt Nam; bấm xem chi tiết giá trị trước và sau thay đổi của từng sự kiện.

### 5.4 Lưu ý về đặc quyền khẩn cấp và giới hạn bảo toàn dữ liệu
- `ADMIN` có thể biên tập mọi khóa học/lộ trình, giao khóa học nháp hoặc xử lý khẩn cấp khóa học/lộ trình đang có người học.
- Tuy nhiên, hệ thống vẫn áp dụng đồng nhất cho cả `ADMIN` các ràng buộc toàn vẹn cốt lõi: không xuất bản khóa học rỗng, không xuất bản đề kiểm tra chưa có câu hỏi đang bật, không xóa đề kiểm tra đã có lượt thi hoặc phiên thi đang mở, và không làm bài kiểm tra tính điểm hay chat AI Tutor thay học viên.
