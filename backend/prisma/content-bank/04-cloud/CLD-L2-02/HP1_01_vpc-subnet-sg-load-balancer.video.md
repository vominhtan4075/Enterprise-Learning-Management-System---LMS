---
contentType: VIDEO
youtubeUrl: https://www.youtube.com/watch?v=0J2bwFpj3xw
durationMinutes: 17
channel: Thủ Thuật & Đời Sống
originalTitle: "Hướng Dẫn Thiết Kế Kiến Trúc AWS Từ A-Z (Tập 2: Mạng AWS VPC, Subnets, SG, NACL & NAT)"
---

# Tóm tắt bài giảng: Tổng quan VPC, Public/Private Subnet, Security Group và Load Balancer

> **Mục tiêu bài học:** Hiểu kiến trúc mạng riêng ảo **VPC (Virtual Private Cloud)** trên AWS/GCP, biết cách phân tầng **Public Subnet** và **Private Subnet**, cấu hình tường lửa **Security Group vs. NACL** và điều phối lưu lượng bằng **Load Balancer**.

## 1. VPC và phân hoạch địa chỉ IP bằng CIDR Block
**VPC (Virtual Private Cloud)** là không gian mạng logic cô lập hoàn toàn của doanh nghiệp trên đám mây công cộng. Khi khởi tạo VPC (ví dụ dải `10.0.0.0/16` cung cấp 65.536 địa chỉ IP riêng), kỹ sư Cloud chia nhỏ thành nhiều **Subnet** đặt rải đều tối thiểu ở **2 Availability Zones (AZ)** để đảm bảo khả năng chịu lỗi:
- **Public Subnet:** Có đường định tuyến (**Route Table**) trỏ lưu lượng `0.0.0.0/0` ra **Internet Gateway (IGW)** và cấp phát IP công cộng. Chỉ đặt các thành phần bắt buộc tiếp xúc Internet như **Application Load Balancer (ALB)**, **NAT Gateway** hoặc **Bastion Host**.
- **Private Subnet:** **Không có tuyến trực tiếp ra Internet Gateway**, không gán Public IP. Đặt toàn bộ máy chủ ứng dụng (**Backend API, Worker**) và cơ sở dữ liệu (**RDS PostgreSQL, Redis**). Khi máy chủ trong Private Subnet cần tải bản vá bảo mật hoặc gọi API bên ngoài (như Gemini API), lưu lượng đi ra ngoài một chiều thông qua **NAT Gateway** đặt ở Public Subnet.

## 2. So sánh tường lửa hai lớp: Security Group (SG) và Network ACL (NACL)
1. **Security Group (SG):** Hoạt động ở cấp độ **tài nguyên/card mạng (ENI)**, có trạng thái (**Stateful** — khi cho phép luồng *Inbound*, luồng *Outbound* phản hồi tự động được mở). Chỉ hỗ trợ luật **Allow** (mặc định chặn mọi lưu lượng đến không khớp luật). Tại NovaTech, chúng ta chuỗi hóa Security Group: `SG-DB` chỉ cho phép cổng `5432` từ nguồn là `SG-Backend`, không bao giờ mở `0.0.0.0/0`.
2. **Network ACL (NACL):** Hoạt động ở cấp độ **Subnet**, không lưu trạng thái (**Stateless** — phải khai báo tường minh cả Inbound lẫn Outbound, bao gồm dải cổng tạm *Ephemeral Ports*). Hỗ trợ cả luật **Allow** và **Deny** theo số thứ tự ưu tiên từ nhỏ đến lớn, thường dùng để chặn dải IP tấn công (DDoS/IP blocklist).

## 3. Vai trò của Load Balancer (ALB / NLB) trong kiến trúc Cloud
**Application Load Balancer (ALB — Layer 7 HTTP/HTTPS)** đóng vai trò cửa ngõ duy nhất tiếp nhận yêu cầu người dùng từ Internet:
- **SSL/TLS Termination:** Quản lý chứng chỉ HTTPS tập trung tại Load Balancer, giảm tải mã hóa cho máy chủ Backend phía sau.
- **Health Check tự động:** Định kỳ gọi endpoint `/api/v1/health` để loại bỏ các máy chủ bị lỗi ra khỏi nhóm phân tải (**Target Group**), ngăn gián đoạn dịch vụ.
- **Path-based / Host-based Routing:** Điều hướng `/api/*` tới cụm Backend NestJS/Spring và `/*` tới cụm Frontend Next.js/React mà không lộ địa chỉ IP riêng của máy chủ nội bộ.
