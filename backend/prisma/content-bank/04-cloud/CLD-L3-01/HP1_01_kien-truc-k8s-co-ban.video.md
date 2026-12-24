---
contentType: VIDEO
youtubeUrl: https://www.youtube.com/watch?v=Krpb44XR0bk
durationMinutes: 18
channel: TechWorld with Nana
originalTitle: "Kubernetes Components explained! Pods, Services, Secrets, ConfigMap | Kubernetes Tutorial 14"
---

# Tóm tắt bài giảng: Kiến trúc Kubernetes (K8s) — Pod, Deployment, Service, Ingress, ConfigMap & Secret

> **Mục tiêu bài học:** Nắm vững mô hình kiến trúc điều phối container **Kubernetes (Control Plane & Worker Nodes)** cùng 6 đối tượng lõi mà kỹ sư Cloud/Backend tại **NovaTech Solutions** sử dụng hằng ngày khi triển khai ứng dụng trên EKS/GKE/AKS.

## 1. Tổng quan kiến trúc cụm Kubernetes (Cluster Architecture)
Một cụm Kubernetes gồm hai tầng tách biệt:
- **Control Plane (Tầng điều khiển):** Gồm `kube-apiserver` (cổng giao tiếp trung tâm tiếp nhận lệnh `kubectl`), `etcd` (CSDL key-value lưu toàn bộ trạng thái cụm), `kube-scheduler` (chọn Worker Node phù hợp để xếp lịch Pod) và `kube-controller-manager` (liên tục đối chiếu trạng thái thực tế với trạng thái mong muốn — *Desired State*).
- **Worker Nodes (Tầng thực thi):** Chạy ứng dụng thực tế với 3 thành phần: `kubelet` (tác tử quản lý vòng đời Pod trên node), `kube-proxy` (duy trì luật định tuyến mạng cho Service) và **Container Runtime** (`containerd`).

## 2. Pod và Deployment — Đơn vị chạy và cơ chế tự phục hồi
- **Pod:** Là đơn vị triển khai nhỏ nhất trong K8s, bao bọc một (hoặc một vài) container dùng chung IP nội bộ và volume lưu trữ. Pod mang tính **tạm thời (Ephemeral)**: khi Pod gặp lỗi hoặc bị khởi động lại, K8s tạo Pod mới với **địa chỉ IP mới hoàn toàn**.
- **Deployment:** Lớp quản lý khai báo (**Declarative**) bọc bên ngoài ReplicaSet và Pod. Deployment bảo đảm luôn duy trì đúng số lượng bản sao (`replicas: 3`), hỗ trợ cập nhật không gián đoạn (**Rolling Update**) và quay lui tức thì (`kubectl rollout undo`) khi bản phát hành mới gặp sự cố.

## 3. Service và Ingress — Kết nối nội bộ và định tuyến bên ngoài
Vì IP của Pod luôn thay đổi, ứng dụng không bao giờ gọi trực tiếp IP Pod mà đi qua **Service**:
- **ClusterIP (Mặc định):** Cấp một địa chỉ IP ảo và tên miền DNS nội bộ ổn định (ví dụ `lms-backend.prod.svc.cluster.local`), chỉ cho phép các Pod trong cùng cụm gọi lẫn nhau.
- **NodePort / LoadBalancer:** Mở cổng truy cập từ bên ngoài cụm (thường kết hợp với Cloud Load Balancer).
- **Ingress:** Đối tượng định tuyến HTTP/HTTPS tầng 7 (như NGINX Ingress Controller / AWS ALB Ingress) gom nhiều Service phía sau một điểm truy cập duy nhất theo tên miền (`novatech-lms.duckdns.org`) và đường dẫn (`/api`, `/`), đồng thời quản lý chứng chỉ TLS tập trung.

## 4. Tách biệt cấu hình bằng ConfigMap và Secret
Để giữ nguyên **một Docker Image duy nhất** chạy xuyên suốt Dev, Staging và Production (nguyên tắc *12-Factor App*), Kubernetes tách cấu hình ra khỏi mã nguồn:
- **ConfigMap:** Lưu các cấu hình không nhạy cảm dạng key-value (như `APP_ENV=staging`, `LOG_LEVEL=info`, `CORS_ORIGIN`).
- **Secret:** Lưu thông tin nhạy cảm (`DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`). **Lưu ý bảo mật quan trọng:** Kubernetes mặc định chỉ mã hóa Secret bằng **Base64** (có thể giải mã ngược dễ dàng), nên trên Production bắt buộc bật **Encryption at Rest trong etcd** kết hợp **External Secrets Operator** đồng bộ từ AWS Secrets Manager / Azure Key Vault và không bao giờ commit file Secret YAML thô lên Git.
