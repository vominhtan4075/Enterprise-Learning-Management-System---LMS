# Hướng dẫn Cấu hình Email, Slack/Teams và VPN Nội bộ

> **Mục tiêu bài học:** Thiết lập hoàn chỉnh tài khoản Email doanh nghiệp, cấu hình đúng chuẩn giao tiếp trên Slack/Teams và cài đặt kết nối VPN nội bộ an toàn ngay trong ngày làm việc đầu tiên tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 15 phút đọc & thực hành cấu hình.

---

## 1. Cấu hình Tài khoản Email Doanh nghiệp (`@novatech.com`)

Trong ngày đầu tiên nhận việc, bộ phận **IT Helpdesk** (`it-support@novatech.com`) sẽ cấp tài khoản Google Workspace định dạng `ten.ho@novatech.com` kèm mật khẩu tạm thời. Tài khoản này là định danh SSO dùng chung cho **NovaHRM**, **NovaLMS**, **Jira**, **Confluence** và **Slack**.

### 1.1 Các bước kích hoạt bắt buộc trong 2 giờ đầu
1. **Đổi mật khẩu lần đầu:** Đặt mật khẩu tối thiểu **12 ký tự**, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt; tuyệt đối không tái sử dụng mật khẩu cá nhân.
2. **Bật xác thực 2 yếu tố (2FA / MFA):** Cài đặt ứng dụng **Google Authenticator** hoặc **Authy** trên điện thoại, quét mã QR tại trang quản lý bảo mật tài khoản và lưu bộ **Backup Codes** vào trình quản lý mật khẩu công ty (**1Password** / **Bitwarden**).
3. **Thiết lập chữ ký Email chuẩn NovaTech:**

```text
Nguyễn Văn A
Backend Engineer | Backend Development Department
NovaTech Solutions
Email: a.nguyen@novatech.com | Slack: @a.nguyen
Website: https://novatech.com
```

### 1.2 Quy chuẩn sử dụng Email & Lịch họp (Google Calendar)
- **Bộ lọc (Filters & Labels):** Tạo nhãn tự động theo nguồn (`[Jira]`, `[GitHub]`, `[HR]`, `[Production-Alert]`) để tránh bỏ sót thông báo quan trọng.
- **Google Calendar:** Bật khung giờ làm việc (`Working Hours: 08:30 – 18:00`, Thứ 2 – Thứ 6) để đồng nghiệp biết thời điểm rảnh khi đặt lịch họp. Luôn phản hồi lời mời họp (**Accept / Decline / Tentative**) trước giờ họp tối thiểu **2 giờ**.
- **An toàn email:** Không gửi thông tin cấp độ `Restricted` (mật khẩu, API Key, file `.env`) qua email văn bản thuần; chuyển tiếp email nghi ngờ giả mạo (Phishing) tới `security@novatech.com`.

---

## 2. Cấu hình & Quy chuẩn Giao tiếp trên Slack / Microsoft Teams

NovaTech sử dụng **Slack** làm kênh trao đổi công việc chính thức theo thời gian thực (một số dự án làm việc trực tiếp với khách hàng Enterprise sử dụng **Microsoft Teams** theo cùng nguyên tắc).

### 2.1 Bản đồ các kênh Slack bắt buộc tham gia

| Kênh Slack | Đối tượng | Mục đích sử dụng chính |
|---|---|---|
| `#general` | Toàn công ty | Thông báo chính thức từ Ban Giám đốc và HR |
| `#it-helpdesk` | Toàn công ty | Yêu cầu cấp quyền phần mềm, hỗ trợ VPN, sự cố laptop (SLA 4 giờ) |
| `#security-incident` | Toàn công ty | Báo cáo khẩn cấp sự cố bảo mật / Phishing / rò rỉ secret (SLA < 30 phút) |
| `#engineering-all` | Khối Kỹ thuật | Chia sẻ thông báo kiến trúc, lịch Tech Talk, nâng cấp hạ tầng chung |
| `#proj-<ten-du-an>` | Thành viên dự án | Trao đổi hằng ngày, cập nhật tiến độ Sprint, thông báo triển khai Staging |
| `#proj-<ten-du-an>-alerts` | Dev & DevOps | Nhận cảnh báo tự động từ CI/CD, GitHub PR và hệ thống giám sát |

### 2.2 Quy tắc ứng xử & giao tiếp bất đồng bộ (Async-first)
- **Cập nhật hồ sơ đầy đủ:** Ảnh đại diện rõ mặt, họ tên đầy đủ, chức danh (`Role`), mã nhóm và múi giờ làm việc (`UTC+7`).
- **Không gửi tin nhắn kiểu "No Hello":** Tránh chỉ nhắn `"Anh ơi"`, `"Em hỏi chút"` rồi chờ người kia trả lời. Hãy gộp đầy đủ bối cảnh và câu hỏi ngay trong một tin nhắn gọn gàng.
- **Luôn trả lời trong Thread:** Mọi phản hồi cho một chủ đề trong kênh chung phải dùng **Reply in Thread** để tránh làm trôi các thông báo khác.
- **Sử dụng `@here` và `@channel` có kỷ luật:** Chỉ dùng `@channel` cho sự cố khẩn cấp ảnh hưởng toàn dự án; các thảo luận thông thường chỉ tag đúng cá nhân liên quan (`@ten`).
- **Trạng thái (Status):** Chủ động đặt trạng thái khi họp (`In a meeting`), tập trung code (`Deep work`), nghỉ phép (`OOO`) hoặc làm việc từ xa (`WFH`) và cấu hình **Notification Schedule** ngoài giờ làm việc.

---

## 3. Cài đặt & Vận hành VPN Nội bộ (WireGuard / OpenVPN)

Mạng **VPN nội bộ NovaTech** mã hóa toàn bộ lưu lượng truy cập vào các tài nguyên không mở công khai ra Internet.

### 3.1 Danh sách hệ thống bắt buộc kết nối VPN
- Máy chủ **Staging / UAT** (`*.staging.novatech.internal`), cơ sở dữ liệu phát triển và bảng điều khiển giám sát (**Grafana**, **Kibana**, **SonarQube** nội bộ).
- Mọi thao tác truy cập kho mã nguồn, Jira hoặc hệ thống công ty khi làm việc tại **quán cà phê, sân bay hoặc mạng Wi-Fi công cộng**.

### 3.2 Quy trình cài đặt chuẩn (4 bước)
1. Gửi yêu cầu cấp hồ sơ VPN (`.conf` cho **WireGuard** hoặc `.ovpn` cho **OpenVPN**) qua kênh `#it-helpdesk` hoặc cổng IT Portal kèm mã nhân viên.
2. Cài đặt phần mềm khách chính thức từ kho phần mềm đã duyệt (**WireGuard Client** hoặc **Tunnelblick / OpenVPN Connect**).
3. Nhập tệp cấu hình, xác thực bằng tài khoản SSO + mã **2FA** và bật kết nối **Split-tunneling** (chỉ định tuyến dải IP nội bộ qua VPN để không làm chậm băng thông truy cập Internet thông thường).
4. Xác minh kết nối thành công bằng lệnh kiểm tra phân giải DNS nội bộ:

```bash
# Kiểm tra kết nối tới cổng dịch vụ nội bộ sau khi bật VPN
curl -I https://sonarqube.novatech.internal/api/system/status
```

### 3.3 Lỗi thường gặp khi dùng VPN & Cách xử lý

| Sự cố | Nguyên nhân phổ biến | Cách khắc phục chuẩn |
|---|---|---|
| Kết nối VPN báo lỗi xác thực `Authentication Failed` | Sai mã OTP 2FA hoặc lệch đồng hồ thiết bị | Đồng bộ lại giờ tự động trên máy/điện thoại và nhập mã 2FA mới nhất |
| Đã kết nối VPN nhưng không vào được `*.internal` | Cache DNS cũ hoặc chưa bật Split-DNS trong cấu hình | Ngắt kết nối và bật lại VPN; chạy `sudo dscacheutil -flushcache` (macOS) hoặc `ipconfig /flushdns` (Windows) |
| Gửi file `.ovpn` / `.conf` qua chat để nhờ đồng nghiệp cài hộ | Vi phạm nghiêm trọng chính sách ISMS (`Restricted`) | Tuyệt đối không chia sẻ hồ sơ VPN cá nhân; liên hệ `#it-helpdesk` cấp lại khóa mới nếu nghi lộ |

---

## 4. Phối hợp công cụ Jira & Confluence trong quy trình hằng ngày

Bên cạnh Email và Slack, mọi đầu việc kỹ thuật tại NovaTech đều được theo dõi trên **Jira** và lưu trữ tri thức trên **Confluence**:
- **Jira:** Mọi task phải có ticket hợp lệ (`Story`, `Task`, `Bug`), cập nhật đúng trạng thái (`To Do → In Progress → In Review → Done`) và **log work** phản ánh thời gian thực tế trước cuối mỗi ngày làm việc.
- **Confluence:** Nơi lưu tài liệu SRS, hướng dẫn onboarding nhóm, biên bản họp và quyết định kiến trúc (ADR). Không lưu tài liệu kỹ thuật dài trong tin nhắn Slack vì khó tìm kiếm lại.

---

## 5. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Đã đổi mật khẩu Email công ty, bật **2FA/MFA** và thiết lập chữ ký chuẩn NovaTech.
- [ ] Đã tham gia đủ các kênh Slack cốt lõi (`#general`, `#it-helpdesk`, `#security-incident`, `#engineering-all` và kênh dự án).
- [ ] Đã cài đặt thành công ứng dụng VPN nội bộ và kiểm tra truy cập hệ thống nội bộ ổn định.
- [ ] Nắm rõ quy tắc **Reply in Thread**, không gửi tin "No Hello" và quy định không chia sẻ tệp cấu hình VPN cá nhân.

---

## 6. Tóm tắt nhanh (Key Takeaways)
- Tài khoản Google Workspace `@novatech.com` là định danh SSO trung tâm — bắt buộc đổi mật khẩu mạnh (`>= 12 ký tự`) và bật **2FA** trong 2 giờ đầu.
- Giao tiếp Slack theo nguyên tắc **Async-first**: gói gọn bối cảnh trong 1 tin nhắn, trao đổi trong **Thread** và hạn chế `@channel` ngoài sự cố khẩn.
- Bắt buộc bật **VPN nội bộ** khi truy cập tài nguyên `*.internal` hoặc khi làm việc qua mạng Wi-Fi công cộng; tuyệt đối không chia sẻ tệp cấu hình VPN cá nhân.
