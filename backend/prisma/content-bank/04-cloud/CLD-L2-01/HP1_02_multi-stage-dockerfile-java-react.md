# Viết Multi-stage Dockerfile Chuẩn Cho Ứng Dụng Java và React

> **Mục tiêu bài học:** Thiết kế thành thạo **Multi-stage Dockerfile** chuẩn Production cho cả ứng dụng **Java (Spring Boot)** và **React (Vite + Nginx)**, tối ưu dung lượng Image dưới `200 MB`, tận dụng **Layer Caching** và tuân thủ nguyên tắc bảo mật **Non-root User** tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 20 phút đọc & đối chiếu mã nguồn mẫu.

---

## 1. Vì sao Single-stage Dockerfile không đạt chuẩn Production?

Nếu đóng gói ứng dụng theo kiểu một tầng duy nhất (Single-stage), Image cuối cùng chạy trên Production sẽ mang theo toàn bộ công cụ biên dịch không cần thiết: **Maven/Gradle, JDK đầy đủ, Node.js, `node_modules` devDependencies và mã nguồn thô**. Hậu quả trực tiếp bao gồm:
- **Dung lượng phình to (`1.2 GB – 1.8 GB`):** Làm chậm tốc độ `docker push/pull` trên CI/CD và kéo dài thời gian khởi tạo Pod khi Kubernetes Autoscaling.
- **Tăng bề mặt tấn công (Attack Surface):** Kẻ tấn công chiếm được container sẽ có sẵn `curl`, `gcc`, `npm`, `mvn` và mã nguồn để leo thang đặc quyền.
- **Rò rỉ bí mật cấu hình:** Nếu quên lọc file, tệp `.env` hoặc lịch sử `.git` có thể lọt thẳng vào lớp Image cuối cùng.

**Multi-stage Build** giải quyết triệt để vấn đề bằng cách tách rõ **Giai đoạn Build (`AS builder`)** — nơi chứa đầy đủ SDK để biên dịch — và **Giai đoạn Runtime** — nơi dùng Base Image tối giản và chỉ sao chép duy nhất sản phẩm đầu ra (`.jar` hoặc thư mục `dist/`).

---

## 2. Chuẩn tệp `.dockerignore` bắt buộc cho mọi dự án

Trước khi viết `Dockerfile`, mọi repository tại NovaTech phải có tệp `.dockerignore` đặt cùng cấp để ngăn Docker gửi hàng trăm MB tệp rác vào **Build Context** và bảo vệ bí mật:

```text
.git
.gitignore
.env
.env.*
node_modules
dist
build
target
*.log
README.md
```

---

## 3. Mẫu Multi-stage Dockerfile chuẩn cho Java (Spring Boot + Maven)

```dockerfile
# ===== STAGE 1: BUILDER =====
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app

# 1. Tách riêng pom.xml để tận dụng tối đa Layer Caching cho thư viện Maven
COPY pom.xml .
RUN mvn dependency:go-offline -B

# 2. Chỉ copy mã nguồn sau khi đã cache xong dependencies
COPY src ./src
RUN mvn clean package -DskipTests -B

# ===== STAGE 2: PRODUCTION RUNTIME =====
FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

# Tạo người dùng phi đặc quyền (Non-root) để tuân thủ bảo mật Container
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Chỉ sao chép tệp .jar đã đóng gói từ stage builder
COPY --from=builder /app/target/*.jar app.jar
RUN chown appuser:appgroup app.jar

USER appuser
EXPOSE 8080

# Healthcheck tích hợp giúp Docker/Orchestrator phát hiện ứng dụng sẵn sàng
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
```

### Các điểm kỹ thuật quan trọng cần ghi nhớ:
1. **Chuyển từ JDK sang JRE ở stage cuối:** `eclipse-temurin:21-jre-alpine` chỉ nặng khoảng `~170 MB` (giảm hơn 60% so với bản JDK + Maven ~550 MB) và loại bỏ trình biên dịch `javac`.
2. **Tham số `-XX:MaxRAMPercentage=75.0`:** Giúp JVM tự nhận biết giới hạn RAM của Container (`cgroups`) thay vì cấp phát theo RAM máy chủ vật lý, ngăn lỗi **OOMKilled (Exit Code 137)**.
3. **Chạy với `USER appuser`:** Tuyệt đối không để tiến trình Java chạy dưới quyền `root` mặc định.

---

## 4. Mẫu Multi-stage Dockerfile chuẩn cho React (Vite + Nginx)

Ứng dụng React sau khi chạy `npm run build` chỉ là tập hợp tệp tĩnh (`HTML, JS, CSS`). Ở giai đoạn Runtime, ta không cần Node.js mà phục vụ trực tiếp qua **Nginx Unprivileged** siêu nhẹ (`~45 MB`):

```dockerfile
# ===== STAGE 1: BUILDER =====
FROM node:22-alpine AS builder
WORKDIR /app

# Copy lockfile trước để khóa phiên bản chính xác và tối ưu Layer Cache
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# ===== STAGE 2: PRODUCTION RUNTIME (NGINX NON-ROOT) =====
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

# Cấu hình fallback SPA (try_files $uri /index.html)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Chỉ sao chép thư mục dist/ tĩnh đã biên dịch
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
```

Cấu hình `nginx.conf` đi kèm cho React Router (Single Page Application):

```nginx
server {
    listen 8080;
    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

> **Lưu ý về `nginx-unprivileged`:** Vì không chạy bằng quyền `root`, Nginx lắng nghe ở cổng `8080` (cổng `> 1024`) thay vì cổng đặc quyền `80`. Khi triển khai sau Reverse Proxy hoặc Ingress, chỉ cần định tuyến tới cổng `8080` của container.

---

## 5. So sánh hiệu quả trước và sau khi áp dụng Multi-stage Build

| Tiêu chí đo lường | Single-stage truyền thống | Multi-stage chuẩn NovaTech |
|---|---|---|
| **Image Java Spring Boot** | `~620 MB` (Maven + JDK + src) | **`~210 MB`** (JRE Alpine + `.jar`) |
| **Image React SPA** | `~580 MB` (Node + `node_modules`) | **`~45 MB`** (Nginx Alpine + `dist/`) |
| **Thời gian build khi chỉ sửa 1 dòng code** | `90 – 150 giây` | **`10 – 25 giây`** (nhờ tách bước cache dependency) |
| **Người dùng chạy tiến trình** | `root` (rủi ro leo thang đặc quyền) | **`appuser` / `nginx` (Non-root)** |

---

## 6. Những lỗi thường gặp & Cách xử lý chuẩn

| Tình huống thường gặp | Hành động sai (Cần tránh) | Hành động chuẩn tại NovaTech |
|---|---|---|
| Dùng tag `:latest` cho Base Image (`FROM node:latest`) | Để `:latest` khiến bản build hôm nay chạy khác bản build tuần sau | Luôn ghim phiên bản tường minh như `node:22-alpine`, `eclipse-temurin:21-jre-alpine` |
| Gõ `COPY . .` trước `RUN npm ci` | Mỗi lần sửa 1 dòng UI lại phải tải lại toàn bộ `node_modules` | Copy `package.json` + `package-lock.json` trước, chạy `npm ci`, sau đó mới `COPY . .` |
| Truyền mật khẩu bí mật (`JWT_SECRET`) qua `ARG` trong Dockerfile | Biến `ARG` bị lưu vĩnh viễn trong `docker history` | Chỉ dùng `ARG` cho cấu hình công khai lúc build (như `VITE_API_BASE_URL`); bí mật luôn nạp lúc Runtime qua biến môi trường hoặc Secret Manager |
| Dùng `npm install` thay vì `npm ci` trong Docker | Có thể tự nâng bản minor package làm sai lệch lockfile | Bắt buộc dùng **`npm ci`** trong Dockerfile và CI để build tái lập 100% theo `package-lock.json` |

---

## 7. Checklist tự kiểm tra trước khi tạo Pull Request
- [ ] Đã tạo tệp `.dockerignore` loại trừ `.git`, `.env*`, `node_modules`, `target`/`dist`.
- [ ] Đã ghim phiên bản Base Image cụ thể (không dùng `:latest`) và tách ít nhất 2 stage `builder` + `runtime`.
- [ ] Bước cài đặt dependency (`mvn dependency:go-offline` / `npm ci`) nằm **trước** lệnh `COPY` mã nguồn.
- [ ] Stage cuối cùng chạy dưới tài khoản **Non-root** (`USER`) và không chứa khóa bí mật trong `docker history`.

---

## 8. Tóm tắt nhanh (Key Takeaways)
- **Multi-stage Build** cắt giảm `65% – 90%` dung lượng Docker Image và loại bỏ hoàn toàn công cụ build khỏi môi trường Production.
- Với **Java**, build bằng Maven/JDK ở stage 1, chạy bằng **JRE Alpine + `-XX:MaxRAMPercentage=75.0` + Non-root user** ở stage 2.
- Với **React**, build tĩnh bằng `npm ci && npm run build` ở stage 1, phục vụ thư mục `dist/` bằng **`nginx-unprivileged`** cấu hình `try_files $uri $uri/ /index.html` ở stage 2.
