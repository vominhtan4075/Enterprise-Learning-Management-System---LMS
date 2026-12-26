# Checklist Kiểm tra Môi trường Trước khi Nhận Task Đầu tiên

> **Mục tiêu bài học:** Rà soát toàn diện môi trường lập trình cục bộ (runtime, Git/SSH, biến môi trường `.env`, cơ sở dữ liệu Docker và kiểm thử smoke) để đảm bảo dự án chạy ổn định trước khi bắt đầu nhận ticket đầu tiên trong Sprint.
> **Thời lượng ước tính:** 10 phút đọc & chạy lệnh kiểm chứng thực tế.

---

## 1. Tại sao cần kiểm tra môi trường trước khi nhận Task?

Một lỗi phổ biến của nhân sự mới là kéo mã nguồn về rồi lập tức viết code khi chưa xác minh dự án có biên dịch và chạy test xanh trên máy hay không. Khi lỗi xuất hiện, rất khó phân biệt lỗi đó do code mới sửa hay do sai phiên bản runtime, thiếu biến môi trường hoặc lỗi cấu hình Docker.

Quy trình **Pre-Task Environment Verification** tại **NovaTech Solutions** yêu cầu mỗi kỹ sư chạy trọn bộ kiểm tra 5 tầng dưới đây (mất khoảng 15–20 phút) và báo cáo trạng thái `Ready` với Onboarding Buddy trước khi chuyển ticket đầu tiên sang `In Progress`.

---

## 2. Năm tầng kiểm tra môi trường chuẩn NovaTech

### 2.1 Tầng 1 — Xác minh Runtime & Công cụ dòng lệnh

Chạy khối lệnh sau để kiểm tra phiên bản thực tế khớp với tệp `README.md` hoặc `.nvmrc` / `.tool-versions` của dự án:

```bash
# Kiểm tra Git, SSH và Docker
git --version
ssh -V
docker --version && docker compose version

# Kiểm tra Runtime theo stack dự án (Java / Node.js)
java -version
mvn -version || ./gradlew --version
node -v && npm -v
```

| Công cụ | Phiên bản chuẩn khuyến nghị tại NovaTech | Lưu ý kiểm tra |
|---|---|---|
| **Git** | `>= 2.40` | Đã cấu hình `user.name` và `user.email` bằng email `@novatech.com` |
| **Node.js** | **LTS (`20.x` hoặc `22.x`)** qua `nvm`/`fnm` | Tránh cài bản Current lẻ hoặc sai lệch so với `package.json` `engines` |
| **JDK** | **Java 17 LTS** hoặc **Java 21 LTS** | Kiểm tra biến `JAVA_HOME` trỏ đúng bản dự án yêu cầu |
| **Docker** | Docker Desktop / OrbStack chạy ổn định | Cấp tối thiểu `4 GB RAM` cho container PostgreSQL + Redis |

### 2.2 Tầng 2 — Xác minh Danh tính Git & Kết nối SSH

```bash
# 1. Kiểm tra danh tính commit cục bộ/toàn cục
git config --list --show-origin | grep -E "user\.name|user\.email|core\.autocrlf"

# 2. Kiểm tra kết nối SSH tới GitHub/GitLab tổ chức
ssh -T git@github.com
```

- **Kết quả đạt:** Terminal hiển thị lời chào xác thực đúng tài khoản công ty (ví dụ: `Hi <username>! You've successfully authenticated`) và không yêu cầu nhập mật khẩu HTTPS.
- **Lưu ý xuống dòng (Line Ending):** Đảm bảo dự án dùng chuẩn **LF (`\n`)** theo `.editorconfig`, tránh lỗi diff trắng hàng trăm dòng trên Windows/macOS.

### 2.3 Tầng 3 — Cài đặt Dependencies & Khởi tạo Biến Môi trường (`.env`)

1. Clone kho mã nguồn bằng đường dẫn **SSH** (`git@github.com:novatech/<repo>.git`) thay vì HTTPS.
2. Sao chép tệp mẫu môi trường — **tuyệt đối không tự gõ tay thiếu khóa**:

```bash
cp .env.example .env
```

3. Kiểm tra lại trạng thái Git bằng `git status` để chắc chắn tệp `.env` **đã nằm trong `.gitignore`** và không bao giờ xuất hiện ở mục `Untracked files`.
4. Cài đặt gói phụ thuộc theo đúng lockfile (`npm ci` thay vì `npm install` để tránh làm lệch `package-lock.json` ngay từ lần đầu).

### 2.4 Tầng 4 — Khởi chạy Hạ tầng Cục bộ & Database Migration

```bash
# Khởi chạy container hạ tầng (PostgreSQL, Redis...)
docker compose up -d

# Kiểm tra container ở trạng thái healthy/running
docker compose ps

# Chạy migration và seed dữ liệu mẫu cục bộ
npm run prisma:migrate && npm run prisma:seed
```

- Xác minh không có xung đột cổng (ví dụ cổng `5432` PostgreSQL, `6379` Redis, `3000`/`4000` Web/API). Nếu máy đã cài dịch vụ cục bộ chiếm cổng, dừng dịch vụ đó hoặc điều chỉnh cổng ánh xạ trong `.env` (không sửa cứng vào `docker-compose.yml` của nhóm).

### 2.5 Tầng 5 — Build & Smoke Test đầu-cuối (Baseline Green)

Trước khi tách nhánh làm task đầu tiên, chạy đầy đủ 3 lệnh kiểm chứng:

```bash
# 1. Kiểm tra lint & kiểu dữ liệu
npm run lint && npm run typecheck

# 2. Chạy bộ Unit Test hiện hành
npm test

# 3. Khởi động ứng dụng và kiểm tra endpoint health
curl -s http://localhost:4000/api/v1/health
```

- Chỉ khi **build thành công**, **unit test hiện hành xanh 100%** và đăng nhập được vào giao diện web cục bộ bằng tài khoản seed mẫu, môi trường mới được coi là đạt chuẩn.

---

## 3. Bảng xử lý nhanh các lỗi phổ biến khi thiết lập môi trường

| Triệu chứng lỗi | Nguyên nhân gốc | Cách khắc phục chuẩn |
|---|---|---|
| `Permission denied (publickey)` khi `git clone` | Chưa nạp khóa SSH vào `ssh-agent` hoặc chưa gắn Public Key trên GitHub/GitLab | Chạy `eval "$(ssh-agent -s)" && ssh-add ~/.ssh/id_ed25519` và kiểm tra lại mục SSH Keys trên tài khoản |
| `EADDRINUSE: address already in use :::5432` | Dịch vụ PostgreSQL cục bộ đang chạy trùng cổng với container Docker | Kiểm tra bằng `lsof -i :5432`, tắt dịch vụ cục bộ thừa hoặc cấu hình cổng riêng qua `.env` |
| `npm run build` báo lỗi cú pháp hoặc thiếu module | Phiên bản Node.js lệch so với lockfile hoặc chạy `npm install` làm sai cây phụ thuộc | Chuyển đúng bản Node (`nvm use`), xóa `node_modules` và chạy lại `npm ci` |
| Lỗi `CORS` hoặc `401` khi gọi API từ Frontend local | Sai biến `NEXT_PUBLIC_API_URL` hoặc thiếu biến `JWT_SECRET` trong `.env` | Đối chiếu từng dòng giữa `.env` và `.env.example`, khởi động lại server sau khi sửa `.env` |

---

## 4. Checklist xác nhận hoàn tất trước khi nhận Task đầu tiên

- [ ] Đã xác minh đúng phiên bản **Git, Node.js/JDK, Docker** theo tài liệu `README.md` của dự án.
- [ ] `git config` dùng đúng email `@novatech.com` và lệnh `ssh -T` xác thực thành công.
- [ ] Đã sao chép `.env` từ `.env.example`, xác nhận `.env` không bị Git theo dõi (`git status` sạch).
- [ ] Đã cài đặt phụ thuộc bằng lockfile (`npm ci` / Maven / Gradle) không làm thay đổi file lock.
- [ ] Đã chạy `docker compose up -d`, hoàn tất migration + seed dữ liệu mẫu và kiểm tra `health` endpoint trả `200 OK`.
- [ ] Toàn bộ **Lint + Build + Unit Test** chạy xanh 100% ở nhánh gốc trước khi tạo nhánh `feature/*`.

---

## 5. Tóm tắt nhanh (Key Takeaways)
- Luôn kiểm chứng môi trường đạt trạng thái **Baseline Green** (build xanh, test xanh, DB chạy ổn) trước khi viết dòng code đầu tiên cho task.
- Cài phụ thuộc bằng `npm ci`, khởi tạo `.env` từ `.env.example` và xác nhận `.env` nằm trong `.gitignore`.
- Khi gặp lỗi thiết lập kéo dài quá **30 phút**, tổng hợp log lỗi + phiên bản runtime và liên hệ ngay Onboarding Buddy hoặc `#it-helpdesk` để tránh lãng phí thời gian.
