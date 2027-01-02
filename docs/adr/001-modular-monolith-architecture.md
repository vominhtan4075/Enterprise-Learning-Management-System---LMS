# ADR-001: Chọn kiến trúc Modular Monolith trên NestJS

- **Trạng thái:** Đã áp dụng (MVP v1.0)
- **Ngày ghi nhận:** 31/12/2026
- **Người tổng hợp:** Đức Huy (SV01) · **Phối hợp kỹ thuật:** Quang Hưng (SV02), Minh Tân (SV05)

## 1. Bối cảnh
Hệ thống Corporate LMS phục vụ bài toán đào tạo nội bộ và đánh giá năng lực cho quy mô 150 nhân viên tại NovaTech Solutions, được phát triển bởi nhóm 5 sinh viên trong khung thời gian 12 tuần. Các luồng nghiệp vụ liên kết chặt chẽ theo giao dịch (ví dụ: nộp bài Quiz cập nhật đồng thời `quiz_attempts`, mở khóa học phần theo luật `BR-02`, tính lại tiến độ khóa học/lộ trình, cập nhật ma trận năng lực và ghi thông báo; chuyển phòng ban và ghi nhật ký quản trị `user_audit_logs` phải nằm trong cùng transaction).

## 2. Quyết định
Tổ chức toàn bộ backend theo kiến trúc **Modular Monolith** trên NestJS (`backend/src/`), chia thành 16 module nghiệp vụ độc lập (`auth`, `users`, `courses`, `modules`, `lessons`, `files`, `learning-paths`, `enrollments`, `progress`, `quiz`, `competency`, `reports`, `notifications`, `hrm`, `ai`, `health`) dùng chung một cơ sở dữ liệu PostgreSQL 16 (Prisma ORM) và một cụm Redis 7.

Ranh giới giữa các module được giữ theo nguyên tắc:
- Controller chỉ xử lý định tuyến, phân quyền (`@Roles`), kiểm tra DTO và gọi Service.
- Các module trao đổi nghiệp vụ qua Service công khai hoặc sự kiện nội bộ (`@nestjs/event-emitter`, ví dụ `QuizAttemptCompletedEvent`, `CourseStructureChangedEvent`) thay vì truy vấn ngầm lẫn nhau.
- Triển khai trọn bộ ứng dụng gồm 5 container trong `docker-compose.staging.yml` (`postgres`, `redis`, `backend`, `frontend`, `nginx`), đứng sau lớp Caddy v2 (HTTPS) ở mức host trên Azure VM.

## 3. Phương án đã cân nhắc và loại bỏ
- **Tách Microservices ngay từ đầu (Auth, Learning, Quiz, AI, Reports thành các service riêng):** Loại bỏ vì tạo chi phí vận hành cao cho nhóm 5 người (nhiều pipeline CI/CD, khó kiểm thử E2E xuyên luồng, mất tính ACID giữa nộp bài Quiz, mở khóa `BR-02` và ghi audit log, đồng thời phải dựng thêm message broker và distributed tracing không cần thiết ở mức tải 150 nhân sự).
- **Monolith không phân tầng (truy vấn Prisma rải rác trong controller):** Loại bỏ vì khó kiểm soát phân quyền theo đối tượng (IDOR), khó viết unit test cô lập và dễ phát sinh phụ thuộc vòng.

## 4. Hệ quả và đánh đổi
- **Lợi ích đạt được:** Giao dịch ACID được bảo toàn tự nhiên (như giao dịch `Serializable` khi chuyển phòng ban và ghi audit log); chạy đủ 279 Jest unit tests (17 suites), 27 API E2E và 26 UI Smoke trên một pipeline CI đơn giản; thời gian deploy Staging trên 1 Azure VM chỉ mất vài phút và đáp ứng tải 150 VU đồng thời (`p95 = 809.76 ms`, `0%` lỗi).
- **Đánh đổi chấp nhận:** Toàn bộ backend scale cùng nhau theo một tiến trình Node.js; nếu sau này khối lượng tác vụ nặng (như đánh chỉ mục AI RAG diện rộng hoặc xuất báo cáo lớn) tăng đột biến, cần tách riêng worker queue hoặc tách module AI thành service độc lập dựa trên ranh giới module đã định sẵn.

## 5. Bằng chứng triển khai trong mã nguồn
- Khởi tạo ứng dụng và chuỗi 4 Guard toàn cục: [backend/src/app.module.ts](../../backend/src/app.module.ts)
- Sự kiện miền giữa các module: [backend/src/common/events/domain-events.ts](../../backend/src/common/events/domain-events.ts)
- Đóng gói Staging 5 container: [docker-compose.staging.yml](../../docker-compose.staging.yml)
