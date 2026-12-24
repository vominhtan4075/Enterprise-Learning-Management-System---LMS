---
contentType: VIDEO
youtubeUrl: https://www.youtube.com/watch?v=d4UesedL4w0
durationMinutes: 12
channel: DevOps Simplified
originalTitle: "On-Demand vs Savings Plans vs Reserved Instances vs Spot: Buy EC2 Right | AWS SAA-C03 Lesson 62"
---

# Tóm tắt bài giảng: FinOps — Kiểm soát hóa đơn Cloud, Reserved/Spot Instances và Cảnh báo Ngân sách

> **Mục tiêu bài học:** Trang bị tư duy **FinOps (Cloud Financial Operations)** giúp Tech Lead và kỹ sư Cloud tại **NovaTech Solutions** lựa chọn đúng mô hình định giá máy chủ (**On-Demand, Savings Plans, Reserved Instances, Spot**), gán nhãn phân bổ chi phí (**Cost Allocation Tags**) và thiết lập cơ chế cảnh báo ngân sách tự động.

## 1. FinOps là gì và chu trình 3 pha cốt lõi
**FinOps** không đơn thuần là cắt giảm chi phí bằng mọi giá, mà là văn hóa phối hợp giữa **Kỹ thuật (Engineering), Tài chính (Finance) và Sản phẩm (Product)** nhằm tối đa hóa giá trị kinh doanh trên từng đồng chi tiêu Cloud. Chu trình FinOps lặp lại liên tục qua 3 pha:
1. **Inform (Minh bạch hóa):** Chuẩn hóa bộ nhãn (**Tagging Policy**) bắt buộc cho mọi tài nguyên (`env`, `project`, `owner`, `cost-center`) để phân bổ chi phí chính xác theo từng dự án (**Showback / Chargeback**).
2. **Optimize (Tối ưu hóa):** Cân chỉnh kích thước tài nguyên đúng nhu cầu (**Right-sizing**), tắt tự động môi trường Dev/Staging ngoài giờ làm việc và kết hợp linh hoạt các gói cam kết giá.
3. **Operate (Vận hành liên tục):** Tự động hóa cảnh báo bất thường (**Cost Anomaly Detection**) và đưa chỉ số chi phí Cloud vào buổi rà soát kỹ thuật hằng tháng.

## 2. Lựa chọn đúng mô hình định giá Compute (AWS EC2 / Azure VM / GCP)
| Mô hình giá | Mức tiết kiệm | Đặc điểm & Trường hợp sử dụng phù hợp tại NovaTech |
|---|---|---|
| **On-Demand** | 0% (Giá gốc) | Trả theo giây/giờ, không cam kết. Phù hợp workload mới, thử nghiệm ngắn hạn hoặc tải đột biến khó dự đoán. |
| **Reserved Instances (RI)** | Tới **72%** | Cam kết 1 hoặc 3 năm cho dòng máy chủ cụ thể tại Region xác định. Phù hợp CSDL (**RDS**) hoặc dịch vụ lõi chạy 24/7 ổn định. |
| **Compute Savings Plans** | Tới **66%** | Cam kết mức chi tiêu theo giờ (`$/hour`) trong 1–3 năm, **linh hoạt thay đổi dòng máy, Region và cả dịch vụ (EC2, Fargate, Lambda)**. |
| **Spot Instances** | Tới **90%** | Tận dụng năng lực dư thừa của nhà cung cấp nhưng **có thể bị thu hồi với thông báo trước 2 phút**. Tuyệt đối chỉ dùng cho tác vụ chịu gián đoạn (**Stateless CI/CD Runner, Batch Processing, AI Embedding Queue**), **không dùng cho Database hay ứng dụng Stateful**. |

## 3. Kiểm soát hóa đơn và Cảnh báo Ngân sách (Budgets & Anomaly Detection)
Mọi tài khoản Cloud tại NovaTech bắt buộc cấu hình **Cloud Budgets** ở ba ngưỡng cảnh báo tự động qua email/Slack `#cloud-finops`: **50% (Thông tin)**, **80% (Cảnh báo rà soát)** và **100% dự báo (Forecasted — Khẩn cấp)**. Song song đó, bật **Cost Anomaly Detection** để phát hiện kịp thời sự cố lặp vô hạn (ví dụ lỗi vòng lặp gọi LLM API, NAT Gateway tăng đột biến do tải Docker Image qua Internet thay vì VPC Endpoint, hoặc quên xóa ổ đĩa EBS/Snapshot mồ côi).
