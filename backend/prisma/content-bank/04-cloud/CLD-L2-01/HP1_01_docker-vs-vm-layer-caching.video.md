---
contentType: VIDEO
youtubeUrl: https://www.youtube.com/watch?v=BO8eFce28YM
durationMinutes: 24
channel: The Funzy Dev
originalTitle: "Docker là gì? Docker vs VM (Virtual machine)?"
---

# Tóm tắt bài giảng: Docker vs. Virtual Machine và Cơ chế tối ưu Layer Caching

> **Mục tiêu bài học:** Hiểu rõ kiến trúc đóng gói ứng dụng bằng **Container (Docker)**, phân biệt bản chất giữa **Docker Container** và **Virtual Machine (VM)**, đồng thời nắm vững cơ chế **Image Layer Caching** giúp rút ngắn thời gian build CI/CD từ vài phút xuống còn vài giây.

## 1. Bài toán "Works on My Machine" và giá trị của Docker
Trước khi áp dụng Container, cùng một mã nguồn có thể chạy ổn định trên máy lập trình viên (macOS / Windows) nhưng lại lỗi trên Staging/Production (Ubuntu Linux) do sai lệch phiên bản Node.js, JDK, biến môi trường hoặc thư viện hệ thống. **Docker** giải quyết triệt để vấn đề này bằng cách đóng gói ứng dụng cùng toàn bộ phụ thuộc (**Runtime, Libraries, Config**) vào một đơn vị bất biến là **Docker Image**, bảo đảm tính nhất quán giữa Dev, Staging và Production.

## 2. So sánh kiến trúc Docker Container và Virtual Machine (VM)
- **Virtual Machine (VM):** Chạy trên tầng **Hypervisor** (VMware, KVM, Hyper-V). Mỗi VM mang theo một **Guest OS hoàn chỉnh** (nhân Linux/Windows riêng), tiêu tốn hàng GB RAM/ổ đĩa và mất hàng chục giây đến vài phút để khởi động. Đổi lại, VM có mức cách ly ở tầng phần cứng rất cao.
- **Docker Container:** Chạy trực tiếp trên **Host OS Kernel** thông qua Docker Engine, sử dụng tính năng **Linux Namespaces** (cách ly tiến trình, mạng, hệ thống tệp) và **cgroups** (giới hạn CPU/RAM). Vì không cần khởi động Guest OS riêng, Container có dung lượng nhẹ (chục MB đến vài trăm MB), khởi động trong **vài trăm mili-giây** và đạt mật độ triển khai cao gấp nhiều lần VM trên cùng một máy chủ.

## 3. Ba khái niệm cốt lõi: Dockerfile, Image và Container
1. **Dockerfile:** Tập tin văn bản chứa tuần tự các chỉ thị (`FROM`, `WORKDIR`, `COPY`, `RUN`, `CMD`) để mô tả cách dựng Image.
2. **Docker Image:** Khuôn mẫu chỉ đọc (**Read-only template**) được tạo từ nhiều lớp (**Layers**) chồng lên nhau theo hệ thống tệp hợp nhất (**OverlayFS / UnionFS**).
3. **Docker Container:** Một thực thể đang chạy (**Running instance**) tạo từ Image, bổ sung thêm một lớp ghi tạm (**Writable Container Layer**) ở trên cùng. Mọi dữ liệu cần lưu lâu dài (như PostgreSQL) bắt buộc gắn qua **Docker Volume** thay vì lưu vào lớp ghi tạm này.

## 4. Cơ chế tối ưu Docker Layer Caching trong CI/CD
Mỗi câu lệnh `COPY`, `RUN`, `ADD` trong `Dockerfile` tạo ra một **layer** có mã băm (hash) riêng. Khi build lại, Docker kiểm tra tuần tự từ trên xuống: nếu nội dung chỉ thị và tệp đầu vào không đổi, Docker tái sử dụng **Cache** ngay lập tức; nhưng **ngay khi một layer thay đổi, toàn bộ các layer phía dưới đều bị hủy cache (cache invalidation)** và phải chạy lại.

**Quy tắc vàng tại NovaTech Solutions:** Luôn đặt các bước **ít thay đổi lên trước** (copy `package.json` / `package-lock.json` hoặc `pom.xml` → chạy `npm ci` / tải dependency) và đặt lệnh `COPY . .` (mã nguồn thay đổi liên tục sau mỗi commit) **xuống sau cùng**. Kết hợp thêm tệp `.dockerignore` (loại trừ `node_modules`, `.git`, `.env`) giúp tối ưu tốc độ build và bảo mật hình ảnh container.
