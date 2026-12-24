---
contentType: VIDEO
youtubeUrl: https://www.youtube.com/watch?v=as7_vyJ3qvA
durationMinutes: 11
channel: Trophy Vietnam
originalTitle: "Mô hình cloud - On premises - Iaas - PaaS - SaaS"
---

# Tóm tắt bài giảng: Phân biệt IaaS, PaaS, SaaS và Mô hình Trách nhiệm chung (Shared Responsibility)

> **Mục tiêu bài học:** Giúp lập trình viên mới tại **NovaTech Solutions** phân biệt chính xác 4 mô hình triển khai hạ tầng (**On-Premises, IaaS, PaaS, SaaS**) và xác định đúng ranh giới bảo mật theo mô hình **Shared Responsibility** khi vận hành dịch vụ trên AWS, Azure và GCP.

## 1. Từ On-Premises đến Điện toán đám mây (Cloud Computing)
Trong mô hình truyền thống **On-Premises**, doanh nghiệp phải tự mua sắm máy chủ vật lý, thuê chỗ đặt trung tâm dữ liệu (Data Center), cấu hình mạng, cài đặt hệ điều hành và duy trì đội vận hành 24/7 (chi phí vốn cố định **CapEx** lớn, mở rộng chậm). Điện toán đám mây chuyển sang mô hình chi phí vận hành linh hoạt (**OpEx** — *Pay-as-you-go*), cho phép khởi tạo tài nguyên trong vài phút và co giãn tự động theo lưu lượng người dùng thực tế.

## 2. Phân biệt 3 mô hình dịch vụ Cloud cốt lõi (IaaS – PaaS – SaaS)
1. **IaaS (Infrastructure as a Service):** Nhà cung cấp quản lý phần cứng vật lý, mạng lõi và tầng ảo hóa (Hypervisor). Đội kỹ thuật NovaTech quản lý từ **hệ điều hành (OS), runtime, bản vá bảo mật (OS Patching) đến ứng dụng và dữ liệu**. Ví dụ: **AWS EC2**, **Azure Virtual Machines** (máy chủ Staging NovaLMS tại Japan East), **GCP Compute Engine**.
2. **PaaS (Platform as a Service):** Nhà cung cấp quản lý luôn hệ điều hành, runtime, tự động cập nhật bản vá và cơ chế mở rộng nền tảng. Lập trình viên chỉ tập trung viết mã nguồn và quản lý dữ liệu ứng dụng. Ví dụ: **AWS Elastic Beanstalk**, **AWS RDS**, **Azure App Service**, **GCP Cloud Run**.
3. **SaaS (Software as a Service):** Phần mềm hoàn chỉnh sử dụng trực tiếp qua trình duyệt mà không cần quản trị hạ tầng hay triển khai mã nguồn. Ví dụ: **Google Workspace**, **Microsoft 365**, **Jira Cloud**, **Slack** và sản phẩm **NovaLMS** cung cấp cho khách hàng doanh nghiệp.

## 3. Mô hình Trách nhiệm chung (Shared Responsibility Model)
Nguyên tắc cốt lõi cần ghi nhớ tại NovaTech là **"Security OF the Cloud" (trách nhiệm của nhà cung cấp Cloud)** và **"Security IN the Cloud" (trách nhiệm của khách hàng/NovaTech)**:
- **Nhà cung cấp Cloud (AWS/Azure/GCP):** Bảo vệ trung tâm dữ liệu vật lý, phần cứng máy chủ, thiết bị lưu trữ, mạng lõi và lớp ảo hóa.
- **Khách hàng (NovaTech Solutions):** Luôn chịu trách nhiệm về **dữ liệu khách hàng (Customer Data)**, quản lý danh tính và phân quyền (**IAM / RBAC**), mã hóa dữ liệu truyền tải và lưu trữ, cấu hình tường lửa mạng (**Security Group / NSG**) và vá lỗi lỗ hổng ở tầng ứng dụng.
- Mức độ trách nhiệm thay đổi theo mô hình dịch vụ: với **IaaS**, NovaTech phải tự vá lỗi hệ điều hành Linux (Ubuntu) và cấu hình SSH/Firewall; với **PaaS**, nhà cung cấp đảm nhận vá OS nhưng NovaTech vẫn phải bảo vệ mã nguồn, chuỗi kết nối CSDL và quyền truy cập người dùng.

## 4. Ứng dụng thực tế tại NovaTech Solutions
Trong hệ sinh thái NovaTech, chúng ta kết hợp linh hoạt cả ba mô hình: dùng **IaaS** (Azure VM / AWS EC2) khi cần toàn quyền kiểm soát Docker, Nginx và mạng nội bộ; ưu tiên **PaaS** (Managed PostgreSQL, Cloud Storage) để giảm gánh nặng vận hành Production; và dùng **SaaS** (GitHub, Jira, Slack) cho công cụ cộng tác hàng ngày.
