# Cấu Hình Autoscaling (HPA), Resource Limits và Liveness/Readiness Probes Trong Kubernetes

> **Mục tiêu bài học:** Thiết lập chính xác bộ ba bảo vệ độ ổn định Production trong Kubernetes gồm **Resource Requests & Limits**, **3 loại Health Probes (Startup, Readiness, Liveness)** và **Horizontal Pod Autoscaler (HPA)** để hệ thống tự phục hồi và co giãn mượt mà khi tải tăng đột biến.
> **Thời lượng ước tính:** 20 phút đọc & phân tích manifest YAML chuẩn.

---

## 1. Resource Requests và Limits — Ngăn chặn "Noisy Neighbor" và OOMKilled

Trong một cụm Kubernetes dùng chung nhiều dịch vụ, nếu một Pod không khai báo giới hạn tài nguyên, chỉ một lỗi rò rỉ bộ nhớ (Memory Leak) có thể làm sập toàn bộ Worker Node. Kubernetes kiểm soát tài nguyên bằng hai thông số riêng biệt:

| Thông số | Vai trò đối với Scheduler & Kubelet | Điều gì xảy ra khi Container vượt ngưỡng? |
|---|---|---|
| **`requests`** | Mức tài nguyên **tối thiểu được đảm bảo** để `kube-scheduler` chọn Worker Node đủ chỗ xếp lịch Pod | Pod chỉ được xếp vào Node còn đủ tổng `requests` khả dụng (nếu thiếu sẽ kẹt ở trạng thái `Pending`) |
| **`limits`** | Mức tài nguyên **trần tối đa** mà Container không được phép vượt quá | **Vượt CPU limit:** Container bị làm chậm (**CPU Throttling**), không bị giết. **Vượt Memory limit:** Nhân Linux lập tức chấm dứt tiến trình (**`OOMKilled` — Exit Code `137`**). |

### Ba lớp chất lượng dịch vụ (QoS Class) quan trọng
1. **`Guaranteed`:** Mọi container trong Pod đều đặt `requests == limits` cho cả CPU và Memory — được ưu tiên giữ lại cao nhất khi Node thiếu bộ nhớ.
2. **`Burstable`:** Đặt `requests < limits` (phổ biến cho ứng dụng Web/API cho phép tăng tốc ngắn hạn khi nhận tải đột biến).
3. **`BestEffort`:** Không đặt `requests` lẫn `limits` — **bị cấm hoàn toàn trên môi trường Staging/Production tại NovaTech** vì dễ bị trục xuất (Evicted) đầu tiên.

---

## 2. Phân biệt 3 loại Health Probes: Startup, Readiness và Liveness

Kubernetes không thể biết một tiến trình đang chạy trong container có thực sự xử lý được yêu cầu hay đang bị treo (**Deadlock**). Vì vậy ta khai báo 3 loại đầu dò kiểm tra sức khỏe (**Probes**):

| Loại Probe | Mục đích chính | Hành động của Kubernetes khi Probe thất bại |
|---|---|---|
| **`startupProbe`** | Cho ứng dụng khởi động chậm (như Spring Boot/NestJS kết nối DB) thêm thời gian nóng máy trước khi kích hoạt Liveness/Readiness | Khởi động lại container nếu vượt quá `failureThreshold * periodSeconds` |
| **`readinessProbe`** | Kiểm tra Pod đã **sẵn sàng nhận lưu lượng người dùng** chưa (ví dụ đã nạp xong cache/DB pool) | **Gỡ IP của Pod khỏi Service Endpoints** (ngừng chuyển traffic tới Pod), **KHÔNG khởi động lại Pod** |
| **`livenessProbe`** | Kiểm tra ứng dụng còn sống hay đã bị treo chết (Deadlock/Infinite Loop) | **Khởi động lại (Restart) container** để tự phục hồi trạng thái sạch |

> **Quy tắc kiến trúc bắt buộc:** Tuyệt đối **không kiểm tra phụ thuộc bên ngoài (như Database hoặc API bên thứ ba) trong `livenessProbe`**. Nếu PostgreSQL mất kết nối trong 10 giây mà `livenessProbe` báo lỗi, Kubernetes sẽ khởi động lại hàng loạt toàn bộ Pod Backend gây hiệu ứng sập dây chuyền (**Cascading Failure**). Thay vào đó, chỉ kiểm tra tình trạng tiến trình sống tại `/health/live`, còn kiểm tra khả năng sẵn sàng phục vụ đặt ở `readinessProbe` (`/health/ready`).

---

## 3. Manifest Deployment chuẩn Production tại NovaTech Solutions

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: lms-backend
  namespace: production
spec:
  replicas: 2
  selector:
    matchLabels:
      app: lms-backend
  template:
    metadata:
      labels:
        app: lms-backend
    spec:
      containers:
        - name: api
          image: registry.novatech.io/lms-backend:1.4.2
          ports:
            - containerPort: 3000
          resources:
            requests:
              cpu: "250m"
              memory: "256Mi"
            limits:
              cpu: "1000m"
              memory: "512Mi"
          startupProbe:
            httpGet:
              path: /api/v1/health/live
              port: 3000
            periodSeconds: 5
            failureThreshold: 12   # Tối đa 60 giây cho ứng dụng khởi động
          readinessProbe:
            httpGet:
              path: /api/v1/health/ready
              port: 3000
            periodSeconds: 10
            timeoutSeconds: 3
            failureThreshold: 3
          livenessProbe:
            httpGet:
              path: /api/v1/health/live
              port: 3000
            periodSeconds: 15
            timeoutSeconds: 3
            failureThreshold: 3
```

---

## 4. Tự động co giãn theo tải với Horizontal Pod Autoscaler (HPA)

**HPA** tự động tăng hoặc giảm số lượng bản sao (`replicas`) của Deployment dựa trên mức sử dụng CPU/RAM thực tế thu thập từ **Metrics Server** (hoặc custom metrics như độ dài hàng đợi).

### Điều kiện tiên quyết để HPA hoạt động
1. Cụm Kubernetes đã cài đặt **`metrics-server`**.
2. Deployment mục tiêu **bắt buộc phải khai báo `resources.requests`** (HPA tính phần trăm sử dụng dựa trên `requests`, **không phải** trên `limits`). Nếu thiếu `requests.cpu`, HPA sẽ báo trạng thái `<unknown>/70%` và không thể mở rộng.

### Công thức tính số lượng Pod mong muốn của HPA
`desiredReplicas = ceil( currentReplicas * ( currentMetricValue / desiredMetricValue ) )`

Ví dụ: Đang chạy `2` Pod, ngưỡng mục tiêu CPU là `70%`, tải thực tế đạt `140%` → `ceil(2 * (140 / 70)) = 4` Pod.

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: lms-backend-hpa
  namespace: production
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: lms-backend
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 70
  behavior:
    scaleUp:
      stabilizationWindowSeconds: 30
    scaleDown:
      stabilizationWindowSeconds: 300  # Chờ 5 phút ổn định mới giảm Pod (chống Flapping)
```

---

## 5. Những lỗi thường gặp & Cách xử lý chuẩn

| Tình huống thường gặp | Hành động sai (Cần tránh) | Hành động chuẩn tại NovaTech |
|---|---|---|
| HPA hiển thị `TARGETS: <unknown>/70%` | Tăng `maxReplicas` hoặc khởi động lại Pod liên tục | Kiểm tra `metrics-server` đang chạy và bổ sung `resources.requests.cpu` trong Deployment |
| Ứng dụng Java khởi động mất 45s liên tục bị `CrashLoopBackOff` | Tắt hẳn `livenessProbe` cho đỡ bị khởi động lại | Giữ nguyên `livenessProbe` và bổ sung **`startupProbe`** với đủ thời gian khởi động |
| Đặt `readinessProbe` và `livenessProbe` trỏ chung vào endpoint có query DB | Khi DB chậm 15 giây, toàn bộ Pod Backend bị K8s restart đồng loạt | Tách `/health/live` (chỉ kiểm tra tiến trình) và `/health/ready` (kiểm tra sẵn sàng nhận traffic) |
| Giảm tải quá nhanh khiến số Pod bật/tắt liên tục (**Flapping**) | Đặt `scaleDown.stabilizationWindowSeconds: 0` | Giữ cửa sổ ổn định giảm tải mặc định **`300 giây` (5 phút)** trong `behavior.scaleDown` |

---

## 6. Checklist tự kiểm tra trước khi triển khai lên K8s
- [ ] Mọi container trong Deployment đều đã khai báo đầy đủ cả `resources.requests` và `resources.limits`.
- [ ] Đã phân biệt rõ tác động của **CPU Throttling** (vượt CPU limit) và **`OOMKilled` Exit Code 137** (vượt Memory limit).
- [ ] Đã tách riêng **`startupProbe`**, **`readinessProbe`** và **`livenessProbe`**; `livenessProbe` không phụ thuộc Database bên ngoài.
- [ ] Đã cấu hình **HPA (`autoscaling/v2`)** với `minReplicas >= 2` và `scaleDown.stabilizationWindowSeconds: 300`.

---

## 7. Tóm tắt nhanh (Key Takeaways)
- **`requests`** phục vụ xếp lịch (`kube-scheduler`) và là mẫu số tính phần trăm cho **HPA**; **`limits`** là trần bảo vệ (vượt CPU bị throttle, vượt RAM bị **`OOMKilled`**).
- **`readinessProbe`** quyết định Pod có được nhận traffic từ Service hay không; **`livenessProbe`** quyết định Pod có cần bị restart hay không; **`startupProbe`** bảo vệ các ứng dụng khởi động chậm.
- Cấu hình **`behavior.scaleDown.stabilizationWindowSeconds: 300`** trên HPA giúp hệ thống mở rộng nhanh khi tăng tải nhưng thu gọn an toàn, tránh hiện tượng dao động (Flapping).
