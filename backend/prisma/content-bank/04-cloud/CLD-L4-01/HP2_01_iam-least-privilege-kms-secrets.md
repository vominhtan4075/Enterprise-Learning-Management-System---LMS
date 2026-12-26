# Áp Dụng Nguyên Tắc Least Privilege Trong IAM, KMS và Secret Management

> **Mục tiêu bài học:** Thiết kế kiến trúc bảo mật Cloud theo tư duy **Zero Trust** và **Nguyên tắc Đặc quyền Tối thiểu (Least Privilege)** thông qua **IAM Roles/Policies**, mã hóa bằng **KMS Envelope Encryption** và quản trị bí mật tập trung (**Secrets Manager + Rotation**) tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 20 phút đọc & phân tích chính sách bảo mật chuẩn.

---

## 1. Zero Trust và Nguyên tắc Đặc quyền Tối thiểu (Principle of Least Privilege)

Trong kiến trúc bảo mật hiện đại trên Cloud, mô hình "tin tưởng mọi thứ bên trong mạng nội bộ" đã lỗi thời. **Zero Trust** áp dụng nguyên tắc *"Không bao giờ tin mặc định, luôn xác minh tường minh"* (**Never Trust, Always Verify**) ở mọi yêu cầu. Trọng tâm của Zero Trust là **Least Privilege**: mỗi người dùng, máy chủ hoặc dịch vụ chỉ được cấp **đúng quyền hạn tối thiểu cần thiết** để hoàn thành nhiệm vụ trên **đúng tài nguyên cụ thể** và trong **khoảng thời gian ngắn nhất có thể**.

### Bốn quy tắc vàng về IAM tại NovaTech Solutions
1. **Khóa chặt tài khoản Root:** Tuyệt đối không dùng Root Account cho công việc hằng ngày; bật phần cứng/ứng dụng **MFA** và xóa bỏ mọi Root Access Key.
2. **Ưu tiên Temporary Credentials (IAM Role / Workload Identity) thay vì Static Access Key:** Ứng dụng chạy trên EC2, EKS hoặc GitHub Actions bắt buộc giả định **IAM Role** (qua **STS / OIDC**) nhận phiên làm việc tạm thời tự hết hạn sau 15–60 phút, **tuyệt đối không tạo IAM User kèm Access Key dài hạn** nhúng vào biến môi trường.
3. **Cấm sử dụng ký tự đại diện rộng (`"Action": "*"` hoặc `"Resource": "*"`)** trong chính sách của ứng dụng.
4. **Dùng Explicit Deny & Service Control Policies (SCP):** Luật `Deny` tường minh luôn thắng mọi luật `Allow`, giúp thiết lập rào chắn bảo vệ toàn tổ chức (Guardrails — ví dụ cấm tắt CloudTrail hoặc cấm mở Public S3 Bucket).

---

## 2. So sánh IAM Policy sai chuẩn và chuẩn Least Privilege

### Chính sách SAI chuẩn (Rủi ro nghiêm trọng — Cần loại bỏ)
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "s3:*",
      "Resource": "*"
    }
  ]
}
```
Nếu máy chủ Backend bị khai thác lỗ hổng, kẻ tấn công có thể xóa toàn bộ mọi S3 Bucket của công ty (kể cả bản sao lưu CSDL và log kiểm toán).

### Chính sách CHUẨN Least Privilege (Giới hạn hành động, đường dẫn & điều kiện TLS)
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowLessonMaterialsReadWrite",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject"
      ],
      "Resource": "arn:aws:s3:::novatech-lms-materials-prod/courses/*",
      "Condition": {
        "Bool": {
          "aws:SecureTransport": "true"
        }
      }
    },
    {
      "Sid": "AllowKmsDecryptForBucketOnly",
      "Effect": "Allow",
      "Action": [
        "kms:Decrypt",
        "kms:GenerateDataKey"
      ],
      "Resource": "arn:aws:kms:ap-northeast-1:123456789012:key/mrk-lms-prod",
      "Condition": {
        "StringEquals": {
          "kms:ViaService": "s3.ap-northeast-1.amazonaws.com"
        }
      }
    }
  ]
}
```

Đoạn chính sách trên kết hợp đồng thời 3 lớp phòng thủ: chỉ cho phép 2 hành động `GetObject`/`PutObject`, giới hạn đúng tiền tố `courses/*` trong 1 bucket duy nhất, và bắt buộc kết nối mã hóa HTTPS (`aws:SecureTransport: true`).

---

## 3. Mã hóa dữ liệu với KMS và cơ chế Envelope Encryption

Dữ liệu doanh nghiệp bắt buộc được mã hóa ở cả hai trạng thái:
- **Encryption in Transit:** Bắt buộc **TLS 1.2 / TLS 1.3** cho mọi kết nối giữa trình duyệt, Nginx, Backend API và PostgreSQL.
- **Encryption at Rest:** Mã hóa toàn bộ ổ đĩa EBS, CSDL RDS/PostgreSQL, S3 Bucket và bản sao lưu bằng **KMS (Key Management Service)** với khóa **Customer Managed Key (CMK)** có bật **Automatic Key Rotation** (xoay vòng tự động hằng năm).

### Vì sao KMS sử dụng Envelope Encryption (Mã hóa phong bì)?
Khóa chính trên KMS (CMK) bị giới hạn kích thước đầu vào trực tiếp (`4 KB`) và không bao giờ rời khỏi thiết bị bảo mật phần cứng (**HSM**). Để mã hóa tệp lớn (như PDF tài liệu hoặc bản backup DB nhiều GB), KMS áp dụng **Envelope Encryption**:
1. Ứng dụng gọi `kms:GenerateDataKey` nhận về hai phiên bản của **Data Key**: bản rõ (**Plaintext Data Key**) và bản đã mã hóa bởi CMK (**Encrypted Data Key**).
2. Ứng dụng dùng Plaintext Data Key mã hóa dữ liệu lớn cục bộ bằng thuật toán đối xứng **AES-256-GCM** siêu nhanh, sau đó **xóa ngay Plaintext Data Key khỏi bộ nhớ RAM**.
3. Lưu tệp dữ liệu đã mã hóa đi kèm **Encrypted Data Key** lên S3/DB. Khi cần giải mã, ứng dụng gửi Encrypted Data Key lên KMS (`kms:Decrypt`) để nhận lại khóa mở tệp — mọi thao tác đều được ghi vết đầy đủ trong **CloudTrail Audit Log**.

---

## 4. Quản trị bí mật (Secret Management) & Tự động xoay vòng khóa

| Tiêu chí | Biến môi trường `.env` thủ công | Secret Manager tập trung (AWS Secrets Manager / Azure Key Vault) |
|---|---|---|
| **Mã hóa & Phân quyền** | Văn bản thuần trên máy chủ, ai có SSH đều đọc được | Mã hóa bằng KMS CMK, phân quyền chi tiết theo từng Secret & IAM Role |
| **Ghi vết kiểm toán** | Không biết ai vừa đọc hoặc sao chép bí mật | Ghi nhận đầy đủ danh tính, IP và thời gian đọc vào **CloudTrail / Audit Log** |
| **Xoay vòng khóa (Rotation)** | Đổi thủ công dễ gây downtime do lệch cấu hình | Hỗ trợ **Automatic Secret Rotation** (30–90 ngày/lần) không gián đoạn |
| **Phù hợp với** | Chỉ dùng cho máy cá nhân Local Dev (không commit Git) | **Bắt buộc cho Staging & Production** (`DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`) |

> **Phân biệt nhanh:** Dùng **Parameter Store (Standard) / ConfigMap** cho cấu hình không nhạy cảm (`APP_PORT`, `LOG_LEVEL`, `CORS_ORIGIN`), và dùng **Secrets Manager / Key Vault** cho mật khẩu, khóa ký JWT và API Key cần xoay vòng định kỳ.

---

## 5. Những lỗi thường gặp & Cách xử lý chuẩn

| Tình huống thường gặp | Hành động sai (Cần tránh) | Hành động chuẩn tại NovaTech |
|---|---|---|
| CI/CD GitHub Actions cần quyền đẩy Image lên AWS ECR | Tạo IAM User dài hạn rồi dán `AWS_ACCESS_KEY_ID` & `SECRET` vào repo | Dùng **GitHub OIDC Federation** giả định **IAM Role** cấp phiên tạm thời cho đúng nhánh `main`/`develop` |
| Cấp quyền nhanh để sửa lỗi `AccessDenied` trên S3/KMS | Gắn thẳng chính sách `AdministratorAccess` hoặc `s3:*` vào Role ứng dụng | Dùng **IAM Access Analyzer** / CloudTrail xác định đúng hành động thiếu và cấp giới hạn trên đúng ARN |
| Nạp Secret từ Secrets Manager mỗi lần có HTTP Request tới API | Gây chậm ứng dụng và tăng vọt chi phí gọi API Secrets Manager | Cache Secret an toàn trong bộ nhớ ứng dụng (TTL hợp lý) hoặc đồng bộ qua **External Secrets Operator** |
| Khóa API bị nghi ngờ rò rỉ trong log hoặc commit cũ | Chỉ xóa dòng log rồi giữ nguyên khóa cũ vì ngại đổi | Thực hiện **Revoke & Rotate ngay lập tức** trong vòng 30 phút theo quy trình ISMS và kiểm tra CloudTrail tìm truy cập trái phép |

---

## 6. Checklist tự kiểm tra trước khi nghiệm thu bảo mật Cloud
- [ ] Tài khoản Root đã bật **MFA** và không tồn tại Root Access Key; không dùng IAM User tĩnh cho ứng dụng/CI.
- [ ] Mọi IAM Policy đều giới hạn rõ `Action`, `Resource` (ARN cụ thể) và điều kiện `aws:SecureTransport: true`.
- [ ] Hiểu rõ cơ chế **KMS Envelope Encryption** (CMK mã hóa Data Key, Data Key mã hóa dữ liệu và tự xóa khỏi RAM).
- [ ] Toàn bộ bí mật Production được lưu trên **Secrets Manager / Key Vault**, có bật ghi vết Audit và lịch **Rotation**.

---

## 7. Tóm tắt nhanh (Key Takeaways)
- **Zero Trust & Least Privilege:** Luôn ưu tiên **IAM Role / OIDC tạm thời**, cấm cấp quyền wildcard (`*`) và sử dụng **Explicit Deny / SCP** làm rào chắn tổ chức.
- **KMS Envelope Encryption:** Giữ khóa chính CMK an toàn tuyệt đối trong HSM, dùng Data Key mã hóa dữ liệu lớn và ghi vết 100% thao tác giải mã.
- **Secret Management:** Tách biệt hoàn toàn bí mật khỏi mã nguồn và tệp `.env` tĩnh; lưu tập trung trên **Secrets Manager / Key Vault** kèm cơ chế xoay vòng định kỳ.
