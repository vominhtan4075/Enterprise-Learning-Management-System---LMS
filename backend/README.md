# Hướng Dẫn Chạy Backend Corporate LMS

Tài liệu hướng dẫn nhanh để cài đặt, khởi tạo cơ sở dữ liệu và chạy Backend NestJS cục bộ (đồng bộ với `backend/.env.example` và commit `9489640`).

---

## Yêu cầu chuẩn bị
- Máy đã cài **Node.js 22+** (hoặc 20+ tương thích)
- Đã bật sẵn **Docker Desktop**

---

## Các bước thực hiện

### Bước 1: Bật PostgreSQL (`pgvector`) và Redis bằng Docker
Mở Terminal tại **thư mục gốc của dự án** (`Enterprise-Learning-Management-System---LMS`) và chỉ chạy 2 container hạ tầng để tránh chiếm cổng `3000` của Backend:

```bash
docker compose up -d postgres redis
```

### Bước 2: Vào thư mục `backend` và cài đặt thư viện

```bash
cd backend
npm install
```

### Bước 3: Tạo tệp `.env`
Sao chép từ mẫu `.env.example` (`cp .env.example .env`) hoặc tạo `backend/.env` với cấu hình đồng bộ sau:

```env
DATABASE_URL="postgresql://lms_user:lms_password@localhost:5432/corporate_lms?schema=public"
REDIS_URL="redis://localhost:6379"
PORT=3000
TRUST_PROXY_HOPS=0
THROTTLE_GLOBAL_LIMIT=200
ENABLE_SWAGGER=true
JWT_SECRET="novatech_lms_super_secret_jwt_key_2026_min_32_chars"
JWT_EXPIRES_IN="45m"
HRM_API_KEY="hrm-secret-api-key-2026"
SEED_DEMO_PASSWORD="Password123!"
```

### Bước 4: Chạy Migration và nạp dữ liệu
Chạy trong thư mục `backend/`:

```bash
npx prisma migrate deploy
npx prisma generate
npm run db:seed
```

- Lệnh `npm run db:seed` nạp bộ dữ liệu mẫu dùng cho CI/dev (`100` tài khoản, `20` khóa học, `230` câu hỏi, `5` lộ trình).
- Nếu muốn nạp bộ **Content Bank 20 khóa thật (`380` câu hỏi, `13` lộ trình, `150` học viên, AI RAG)**, chạy:
  `npx tsx prisma/import-training-data.ts --confirm-reset=localhost:5432/corporate_lms`
- Nếu DB cũ bị xung đột bảng, chạy `npx prisma migrate reset --force` rồi chạy lại bước nạp dữ liệu.

### Bước 5: Chạy Server Backend

```bash
npm run start:dev
```

Sau khi khởi chạy thành công:
- **Swagger UI:** `http://localhost:3000/api/docs` (bật/tắt qua `ENABLE_SWAGGER`)
- **Healthcheck:** `http://localhost:3000/api/v1/health`
- **Tài liệu API đầy đủ:** [API-REFERENCE.md](../docs/K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md) · [API-CONTRACT-EXAMPLES.md](../docs/K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-CONTRACT-EXAMPLES.md) · [guideAPI.md](./guideAPI.md)

---

## Tài khoản mẫu để đăng nhập và kiểm thử (Mật khẩu chung: `Password123!`)

| Vai trò | Email | Cấp bậc |
| :--- | :--- | :--- |
| **Admin** | `admin@novatech.com` | `LEAD` |
| **HR** | `hr@novatech.com` | `SENIOR` |
| **Trainer** | `trainer@novatech.com` | `SENIOR` |
| **Employee (Fresher)** | `fresher.java@novatech.com` | `FRESHER` |
| **Employee (Junior)** | `huan.nguyen@novatech.com` | `JUNIOR` |
| **Employee (Intern)** | `khanh.nguyen3@novatech.com` | `INTERN` |

---

## Kiểm tra trước khi Push code / Tạo Pull Request
Chạy 3 lệnh sau trong `backend/` để đảm bảo xanh CI (`oxlint` 0 lỗi, `279/279` Jest unit tests trên 17 suites và `nest build`):

```bash
npm run lint
npm test
npm run build
```
