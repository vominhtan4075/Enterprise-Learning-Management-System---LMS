# Quy định Chấm công, Nghỉ phép, Bảo mật Mã nguồn và Thiết bị Công ty (ISMS)

> **Mục tiêu bài học:** Nắm vững quy định thời gian làm việc, thủ tục chấm công/nghỉ phép trên NovaHRM và tuân thủ tuyệt đối các nguyên tắc An toàn Thông tin (**ISMS** theo định hướng ISO/IEC 27001) trong quá trình làm việc tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 15 phút đọc & đối chiếu checklist.

---

## 1. Quy định Thời gian làm việc & Chấm công

### 1.1 Khung giờ làm việc tiêu chuẩn và Flex-time
- **Ngày làm việc:** Từ **Thứ 2 đến Thứ 6** hằng tuần (nghỉ Thứ 7, Chủ nhật và các ngày lễ theo quy định Nhà nước).
- **Khung giờ tiêu chuẩn:** Sáng `08:30 – 12:00`, chiều `13:30 – 18:00` (tổng **`8 giờ/ngày`**, **`40 giờ/tuần`**).
- **Chính sách giờ làm việc linh hoạt (Flex-time):** Nhân sự được phép check-in linh hoạt trong khoảng **`08:00 – 09:00`** sáng và check-out tương ứng từ **`17:30 – 18:30`** chiều, miễn đảm bảo đủ **`8 giờ`** làm việc thực tế trong ngày (không tính 1,5 giờ nghỉ trưa) và tham gia đúng giờ buổi họp **Daily Stand-up** của nhóm.

### 1.2 Quy định chấm công và giải trình
- Nhân sự thực hiện chấm công vào/ra bằng nhận diện khuôn mặt hoặc ứng dụng **NovaHRM** tại văn phòng (hoặc check-in online vào ngày làm việc từ xa đã được phê duyệt).
- Trường hợp quên chấm công hoặc đi công tác ngoài văn phòng, nhân sự phải tạo đơn giải trình trên NovaHRM **chậm nhất trong vòng 3 ngày làm việc** để Quản lý trực tiếp phê duyệt trước kỳ chốt công cuối tháng.

---

## 2. Quy định Nghỉ phép, Nghỉ ốm & Làm việc từ xa (WFH)

| Loại yêu cầu | Thời hạn đăng ký tối thiểu | Quy trình thực hiện |
|---|---|---|
| **Nghỉ phép năm (`1 ngày`)** | Trước tối thiểu **1 ngày làm việc** | Tạo đơn trên NovaHRM, bàn giao công việc đang xử lý cho thành viên dự phòng |
| **Nghỉ phép năm (`>= 2 ngày liên tiếp`)** | Trước tối thiểu **3 ngày làm việc** | Tạo đơn trên NovaHRM, thống nhất lịch bàn giao với Tech Lead / Quản lý trực tiếp |
| **Nghỉ đột xuất / Nghỉ ốm** | Thông báo trước **09:00 sáng** cùng ngày | Nhắn trực tiếp cho Quản lý và kênh team trên Slack/Teams; bổ sung đơn trên NovaHRM chậm nhất vào ngày đi làm kế tiếp |
| **Làm việc từ xa (WFH / Hybrid)** | Trước **17:00 ngày làm việc liền trước** | Áp dụng cho nhân sự đã qua thử việc (`1–2 ngày/tuần` tùy dự án), giữ trạng thái online trong giờ làm việc |

---

## 3. Chính sách An toàn Thông tin (ISMS) tại NovaTech Solutions

Là doanh nghiệp phát triển phần mềm cho nhiều khách hàng tổ chức, **bảo mật thông tin** là trách nhiệm bắt buộc của mọi nhân sự từ ngày đầu tiên.

### 3.1 Phân loại thông tin thành 4 cấp độ bảo mật

| Cấp độ | Tên gọi | Ví dụ điển hình tại NovaTech | Quy tắc bảo vệ bắt buộc |
|---|---|---|---|
| **Cấp 1** | **Public (Công khai)** | Tin tuyển dụng, bài viết blog, tài liệu giới thiệu sản phẩm đã được duyệt | Được phép chia sẻ rộng rãi bên ngoài |
| **Cấp 2** | **Internal (Nội bộ)** | Sổ tay nhân viên, tài liệu đào tạo trên NovaLMS, quy trình nội bộ | Chỉ dùng trong nội bộ NovaTech; **không đăng tải công khai** lên mạng xã hội/blog cá nhân |
| **Cấp 3** | **Confidential (Mật)** | Mã nguồn dự án, tài liệu thiết kế kiến trúc, báo giá/hợp đồng, dữ liệu nhân sự | Chỉ cấp quyền theo nguyên tắc **Need-to-Know**; nghiêm cấm sao chép ra ngoài |
| **Cấp 4** | **Restricted (Tối mật)** | Mật khẩu Production, API Key, JWT Secret, khóa SSH/TLS, dữ liệu cá nhân nhạy cảm (PII) của khách hàng | Mã hóa bắt buộc khi lưu trữ & truyền tải; lưu trong Secret Manager; **cấm tuyệt đối** gửi qua chat/email dạng văn bản thuần |

### 3.2 Quy định Bảo mật Mã nguồn (Source Code & Secrets Security)
1. **Không bao giờ đưa bí mật (Secrets) vào Git:** Cấm tuyệt đối commit tệp `.env`, mật khẩu cơ sở dữ liệu, `API_KEY`, `JWT_SECRET`, `AWS_SECRET_ACCESS_KEY` hoặc chứng chỉ riêng tư lên bất kỳ nhánh Git nào (kể cả repository private của công ty). Luôn kiểm tra tệp `.gitignore` và chạy `git diff --staged` trước khi commit.
2. **Bảo vệ quyền sở hữu trí tuệ:** Cấm sao chép, tải mã nguồn hoặc cơ sở dữ liệu dự án công ty lên thiết bị cá nhân, USB ngoài, Google Drive cá nhân hoặc repository GitHub/GitLab cá nhân.
3. **Sử dụng công cụ AI có kiểm soát:** Cấm tuyệt đối dán mã nguồn độc quyền (`Confidential`), thông tin khách hàng, khóa bí mật (`Restricted`) hoặc dữ liệu định danh người dùng (PII) vào các công cụ AI công cộng chưa được NovaTech phê duyệt chính sách không huấn luyện trên dữ liệu đầu vào.
4. **Xác thực đa yếu tố (MFA / 2FA):** Bắt buộc kích hoạt **2FA** cho 100% tài khoản công việc gồm Email công ty, GitHub/GitLab, Jira/Confluence, VPN và các bảng điều khiển Cloud (AWS/Azure/GCP).

### 3.3 Quy định Bảo mật Thiết bị & Nguyên tắc Clean Desk / Clear Screen
- **Khóa màn hình tức thì (Clear Screen):** Bắt buộc khóa màn hình (`Ctrl + Cmd + Q` trên macOS hoặc `Win + L` trên Windows) mỗi khi rời khỏi bàn làm việc dù chỉ 1 phút; thiết lập chế độ tự động khóa màn hình sau tối đa **5 phút** không thao tác.
- **Bàn làm việc sạch (Clean Desk):** Không để giấy ghi chú chứa mật khẩu, tài liệu in mật hoặc thẻ ra vào trên bàn khi tan làm.
- **An toàn thiết bị công ty:** Bật mã hóa toàn bộ ổ đĩa (**FileVault** trên macOS / **BitLocker** trên Windows); không tự ý cài đặt phần mềm bẻ khóa (crack) hoặc tiện ích mở rộng không rõ nguồn gốc; bắt buộc kết nối **VPN nội bộ** khi cần truy cập hệ thống công ty từ mạng Wi-Fi công cộng.

### 3.4 Quy trình Báo cáo Sự cố Bảo mật (Incident Response)
Khi phát hiện hoặc nghi ngờ xảy ra sự cố (ví dụ: mất laptop, lỡ push `.env`/API Key lên Git, bấm nhầm liên kết email giả mạo **Phishing**, hoặc thấy dấu hiệu truy cập trái phép):

1. **Giữ bình tĩnh và KHÔNG che giấu / tự ý xóa dấu vết** (việc che giấu làm mất thời gian vàng để ngăn chặn rò rỉ và tăng nặng mức độ vi phạm).
2. **Báo cáo ngay trong vòng 30 phút** kể từ khi phát hiện tới đội An toàn thông tin qua email `security@novatech.com` (hoặc kênh Slack `#security-incident`) đồng thời thông báo cho Quản lý trực tiếp.
3. Phối hợp với IT/Security thực hiện thu hồi phiên đăng nhập, đổi mật khẩu và xoay vòng khóa (**Key Rotation**) ngay lập tức.

---

## 4. Những lỗi thường gặp của nhân sự mới & Cách xử lý chuẩn

| Tình huống thường gặp | Hành động sai (Cần tránh) | Hành động chuẩn theo ISMS NovaTech |
|---|---|---|
| Lỡ commit file `.env` có chứa API Key lên nhánh feature | Chỉ xóa file ở commit sau rồi bỏ qua vì nghĩ không ai thấy | Báo ngay `#security-incident` trong **30 phút**, thu hồi/tạo mới toàn bộ Key ngay lập tức và dọn lịch sử Git theo hướng dẫn Tech Lead |
| Nhận email giả danh Ban Giám đốc yêu cầu nhập mật khẩu gấp | Bấm link đăng nhập thử xem có đúng không | Kiểm tra kỹ tên miền người gửi, **không bấm link / không tải tệp đính kèm**, chuyển tiếp báo cáo về `security@novatech.com` |
| Cần làm gấp task ngoài giờ trên máy tính cá nhân ở nhà | Tự gửi file mã nguồn qua email cá nhân / Zalo để code tiếp | Chỉ làm việc trên laptop do công ty cấp kết nối VPN hợp lệ; không đưa mã nguồn sang thiết bị cá nhân |
| Quên chấm công buổi sáng do họp khách hàng sớm | Để tới cuối tháng HR hỏi mới nhắn tin báo | Tạo đơn giải trình chấm công trên NovaHRM trong vòng **3 ngày làm việc** |

---

## 5. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Đã nắm rõ khung giờ làm việc tiêu chuẩn (`08:30 – 18:00`), chính sách Flex-time (`08:00 – 09:00`) và hạn giải trình chấm công (`3 ngày làm việc`).
- [ ] Đã phân biệt chính xác **4 cấp độ bảo mật thông tin** (`Public`, `Internal`, `Confidential`, `Restricted`).
- [ ] Đã kích hoạt **2FA/MFA**, bật **mã hóa ổ đĩa** và cài đặt tự động khóa màn hình sau **5 phút** trên laptop công ty.
- [ ] Ghi nhớ kênh báo cáo sự cố bảo mật (`security@novatech.com` / `#security-incident`) và thời hạn báo cáo tối đa **30 phút**.

---

## 6. Tóm tắt nhanh (Key Takeaways)
- Làm việc đủ **`8 giờ/ngày`**, linh hoạt đầu giờ `08:00 – 09:00`, nghỉ phép `>= 2 ngày` đăng ký trước tối thiểu **3 ngày làm việc**, nghỉ đột xuất báo trước **09:00 sáng**.
- Mọi thông tin công ty thuộc 1 trong 4 cấp **Public / Internal / Confidential / Restricted**; tuyệt đối không commit secrets vào Git và không đưa mã nguồn/dữ liệu mật lên thiết bị cá nhân hay AI công cộng chưa được duyệt.
- Luôn khóa màn hình khi rời bàn (**Clear Screen**), bật **2FA** và báo cáo sự cố bảo mật trong vòng **30 phút** — **tuyệt đối không che giấu**.
