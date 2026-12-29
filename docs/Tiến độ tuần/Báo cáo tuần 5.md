# **BÁO CÁO TIẾN ĐỘ TUẦN 5**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 5 (23/11/2026 \- 29/11/2026) \- Kiểm thử UAT lần 1, hoàn thiện UI/UX, đóng gói Staging v1.0 và User Guide |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 5, nhóm tổ chức kiểm thử UAT với Mentor theo 9 kịch bản UAT Candidate, xử lý các lỗi phát sinh, hoàn thiện giao diện responsive, đóng gói bản Staging v1.0 kèm Nginx Reverse Proxy và ban hành Cẩm nang Hướng dẫn Sử dụng cho 4 vai trò.

* Thực hiện 9 kịch bản UAT Candidate cùng Thầy Lê Quốc Tuấn và GĐ. Trịnh Văn Chung, ghi nhận UAT Defect Log (phân 4 mức Blocker, Critical, Major, Minor) và xử lý xong toàn bộ lỗi Blocker/Critical.  
* Hoàn thiện Responsive trên 4 kích thước màn hình (Desktop 1920x1080, Laptop 1366x768, Tablet, Mobile), bổ sung Skeleton Loading, Toast Notifications, Empty States và Error Boundaries.  
* Tối ưu truy vấn PostgreSQL kết hợp cơ chế xóa cache Redis tự động (Cache Eviction, phản hồi \< 150ms), thêm Rate Limiting (10 lần/phút cho /api/v1/auth/login) và nâng ngân hàng câu hỏi lên 230 câu (bổ sung 30 câu React, Cloud, Security).  
* Đóng gói docker-compose.staging.yml gồm 5 container (PostgreSQL, Redis, NestJS, Next.js, Nginx Reverse Proxy cổng 8080), nâng kiểm thử tự động lên 164/164 Jest Unit Tests (coverage \>= 95%) và 18/18 Playwright E2E.  
* Hoàn thiện Cẩm nang Hướng dẫn Sử dụng (User Guide) cho 4 vai trò, tài liệu SRS v1.3.0 và runbook vận hành Staging v1.0.

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead | Chủ trì buổi chạy UAT 9 kịch bản với Mentor, lập UAT Defect Log và phân công sửa lỗi; soạn User Guide cho 4 vai trò (Employee, Trainer, HR, Admin); cập nhật SRS v1.3.0, kịch bản demo và review PR. | Biên bản UAT, User Guide 4 vai trò, tài liệu SRS v1.3.0 và chốt mốc Staging v1.0 trên develop. |
| Quang Hưng (SV02) | Backend Developer | Sửa lỗi Backend từ UAT (ép kiểu Decimal BR-01, làm tròn sát ngưỡng 69.99%, HTTP 422 BR02\_LOCK\_CONSTRAINT); cài Redis Cache Eviction (\< 150ms) và Throttling Guard chống brute-force; chuẩn hóa Swagger v1.3. | Backend ổn định v1.0, Rate Limiting và Cache Eviction hoạt động đúng, độ trễ API \< 150ms. |
| Thanh Trọng (SV03) | Frontend Developer | Hoàn thiện Responsive trên 4 màn hình, thêm Skeleton Loading, Toast Notifications và Error Boundaries; sửa giao diện theo góp ý UAT (Modal Quiz, Retake, Ma trận Năng lực); tối ưu React Context/ApiClient. | Frontend ổn định v1.0, các component Skeleton/Toast hoàn chỉnh, npm run build 0 lỗi. |
| Ngọc Trâm (SV04) | Assessment Developer | Bổ sung roundScore() làm tròn 2 chữ số thập phân, tách rõ trạng thái NOT\_ASSESSED trong Ma trận Năng lực; soạn thêm 30 câu hỏi (React/Next.js, Cloud/K8s, Security/OWASP) lên 230 câu; viết thêm Jest Unit Tests. | Ma trận Năng lực đồng bộ, 230 câu hỏi trắc nghiệm, 164/164 Jest Unit Tests pass (coverage \>= 95%). |
| Minh Tân (SV05) | QA / DevOps / Integration | Hoàn thiện docker-compose.staging.yml (5 container \+ Nginx Proxy cổng 8080); mở rộng lên 18 kịch bản Playwright E2E (TC01-TC18); kiểm tra Master Seed Data (100 users, 20 courses, 230 câu hỏi, 5 lộ trình, 200 bản ghi năng lực) và viết runbook Staging. | Môi trường Staging v1.0 chạy ổn định, 18/18 E2E pass, CI xanh, runbook vận hành Staging. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| Ngày 1 \- Ngày 2 (23/11 \- 24/11) | Chạy UAT 9 kịch bản với Mentor, ghi Defect Log; tiếp nhận phản hồi sửa lỗi BE/FE; rà soát thuật toán Ma trận Năng lực; vận hành Staging phục vụ UAT. | Cả 5 thành viên (Đức Huy chủ trì) |
| Ngày 2 \- Ngày 4 (25/11 \- 27/11) | Hoàn thiện Skeleton UI, Toast, Responsive; tối ưu SQL, Cache Eviction và Rate Limiting; soạn User Guide 4 vai trò và SRS v1.3; nạp 30 câu hỏi mới và viết thêm Unit Tests. | Thanh Trọng, Quang Hưng, Đức Huy, Ngọc Trâm |
| Ngày 4 \- Ngày 5 (28/11 \- 29/11) | Đóng gói docker-compose.staging.yml v1.0, chạy hồi quy 18 Playwright E2E và 164 Unit Tests pass 100%; review PR cuối tuần và lập kế hoạch Tuần 6\. | Cả 5 thành viên (Minh Tân, Đức Huy) |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Trong đợt UAT phát hiện lỗi ép kiểu Decimal và làm tròn điểm sát ngưỡng 69.99% ở CompetencyService, cùng tình trạng cache Redis chưa xóa ngay sau khi nộp bài. Nhóm đã thêm roundScore() và cơ chế Cache Eviction tự động khi cập nhật điểm.  
* Môi trường chạy nhiều container cần cổng truy cập tập trung để chuẩn bị triển khai thử nghiệm; nhóm đã cấu hình Nginx Reverse Proxy trong docker-compose.staging.yml.

## **5\. Kế hoạch công việc Tuần 6**

Trong Tuần 6 (30/11 \- 08/12/2026), nhóm tập trung vào các đầu việc:

* Hoàn thiện màn hình quản trị đào tạo: Course Builder, Learning Path Builder/Editor, Giao bài và Bảng theo dõi ghi danh.  
* Siết phân quyền Trainer theo khóa học tự tạo (createdById), chặn truy cập URL trái phép ở Frontend và bảo vệ luồng tải tệp PDF.  
* Chuẩn hóa cấu hình CORS/API Base URL và sắp xếp lại toàn bộ sơ đồ Kiến trúc, ERD, Use Case vào thư mục doc/.

## **6\. Tổng hợp tiến độ 5 tuần đã thực hiện**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |
| Tuần 2 | 02/11 \- 08/11 | Swagger API Contract, Prisma Migration (17 bảng), Seed Data, Core API, Mock HRM, E2E ban đầu | Swagger /api/docs, 17 bảng DB, API cốt lõi, Mock HRM, 6 E2E (Hoàn thành) |
| Tuần 3 | 09/11 \- 15/11 | Nối API thật FE-BE (bỏ mockData), luồng Onboarding 30 ngày và BR-01, BR-02, BR-03 | Onboarding Java 30 ngày, BR-01/02/03, 52 Unit Tests, Docker 4 container (Hoàn thành) |
| Tuần 4 | 16/11 \- 22/11 | Dashboard Admin/Trainer, Báo cáo và Ma trận Năng lực (Export CSV/Excel), nâng cấp Mock HRM Logs | API Reports/Competency, Export UTF-8 BOM, 14 E2E, UAT Candidate Plan (Hoàn thành) |
| Tuần 5 | 23/11 \- 29/11 | Chạy UAT lần 1, hoàn thiện Responsive/Skeleton/Toast, đóng gói Staging v1.0 (5 container \+ Nginx) | Staging v1.0 Nginx, 164 Unit Tests, 18 E2E, User Guide 4 vai trò (Hoàn thành) |

