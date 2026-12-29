# **BÁO CÁO TIẾN ĐỘ TUẦN 1**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 1 (26/10/2026 \- 01/11/2026) \- Khởi động, cài đặt môi trường và thiết kế sơ bộ |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 1, nhóm thực hiện họp khởi động (Kick-off), thống nhất phạm vi MVP cho bài toán quản lý đào tạo nội bộ của NovaTech Solutions (150 nhân sự), cài đặt môi trường lập trình local và khởi tạo khung dự án.

* Chốt bộ công nghệ: Frontend dùng Next.js (TypeScript, App Router, Tailwind CSS), Backend dùng NestJS (TypeScript, Modular Monolith), CSDL PostgreSQL \+ Prisma ORM, Redis cache, Docker Compose và GitHub Actions CI.  
* Chốt phạm vi dữ liệu MVP tối thiểu: 20 khóa học, 100 tài khoản, 200 câu hỏi trắc nghiệm, 5 lộ trình đào tạo và luồng Onboarding 30 ngày cho Fresher Backend Java (4 học phần, điểm đạt \>= 70%, hỗ trợ thi lại khi chưa đạt).  
* Hoàn thiện bản thảo SRS v1.0 (Stakeholder Map, ma trận phân quyền RBAC 4 vai trò, quy tắc BR-01/02/03), sơ đồ Use Case, ERD sơ bộ, đề xuất schema Quiz và dữ liệu câu hỏi mẫu cho 4 học phần Java.  
* Khởi tạo khung mã nguồn Backend NestJS (kết nối PostgreSQL/Prisma, Swagger, API Healthcheck) và Frontend Next.js (giao diện Login và Dashboard dùng mockData.ts).  
* Thiết lập kho GitHub, phân quyền thành viên, bật quy tắc bảo vệ nhánh (main, develop), file docker-compose.yml chạy local và pipeline CI kiểm tra Lint/Build.

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead | Chủ trì họp Kick-off chốt phạm vi MVP và phân công 5 vai trò; soạn bản thảo SRS v1.0 (Stakeholder Map, RBAC 4 vai trò, BR-01/02/03); phác thảo sơ đồ Use Case, ERD sơ bộ; viết README và quy trình Git Flow (PR \#2, \#3, \#4). | Bản thảo SRS v1.0, sơ đồ Use Case, ERD sơ bộ, tài liệu README và Git Flow. |
| Quang Hưng (SV02) | Backend Developer | Khởi tạo dự án NestJS trong backend/; kết nối PostgreSQL local qua Prisma ORM và Redis container (PR \#7); viết API Healthcheck, CRUD mẫu kiểm tra DB/CORS và cài Swagger/OpenAPI (PR \#10). | Khung mã nguồn Backend NestJS, kết nối DB/Prisma ổn định, API mẫu và Swagger. |
| Thanh Trọng (SV03) | Frontend Developer | Khởi tạo dự án Next.js (App Router, Tailwind CSS) trong frontend/; tổ chức thư mục app/, components/, services/, types/; dựng giao diện Login và Dashboard dùng mockData.ts; kiểm tra lint và build. | Khung mã nguồn Frontend Next.js, giao diện Login và Dashboard bản mock, lint/build 0 lỗi. |
| Ngọc Trâm (SV04) | Assessment Developer | Nghiên cứu nghiệp vụ Quiz và ngân hàng câu hỏi; viết đề xuất Prisma Schema cho Quiz, Question (JSONB), QuizAttempt; soạn bộ câu hỏi mẫu quiz-seed.json cho 4 học phần Java; mở và merge PR \#8, \#9. | File docs/quiz-schema-proposal.md, backend/prisma/quiz-seed.json, PR \#8 và \#9 đã merge. |
| Minh Tân (SV05) | QA / DevOps / Integration | Tạo GitHub Repository, phân quyền và bật Branch Protection cho main/develop; viết docker-compose.yml (PostgreSQL cổng 5432, Redis cổng 6379), .env.example và hỗ trợ cả nhóm cài đặt (PR \#5, \#6); cấu hình GitHub Actions CI. | Repo GitHub có bảo vệ nhánh, docker-compose.yml chạy được trên 5/5 máy, pipeline CI Lint/Build xanh. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| Ngày 1 \- Ngày 2 (26/10 \- 27/10) | Họp Kick-off chốt công nghệ và phạm vi MVP; viết README và quy trình Git Flow (PR \#2-\#4); thiết lập GitHub Repo, Branch Protection và CI cơ bản. | Đức Huy, Minh Tân, Cả nhóm |
| Ngày 3 \- Ngày 4 (28/10 \- 29/10) | Cấu hình docker-compose.yml và hỗ trợ chạy local (PR \#5, \#6); khởi tạo NestJS \+ Prisma kết nối DB (PR \#7); đề xuất Quiz Schema và soạn quiz-seed.json (PR \#8, \#9). | Minh Tân, Quang Hưng, Ngọc Trâm |
| Ngày 5 (30/10 \- 01/11) | Hoàn thiện UI Login và Dashboard dùng mockData.ts; bổ sung API CRUD mẫu và Swagger (PR \#10); hoàn thiện bản thảo SRS v1.0, Use Case, ERD sơ bộ và tổng kết tuần. | Thanh Trọng, Quang Hưng, Đức Huy |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Một số thành viên mới tiếp cận Dependency Injection trong NestJS và gặp lỗi cài đặt Docker khác nhau giữa Windows/macOS. Nhóm đã hỗ trợ cấu hình trực tiếp theo file docker-compose.yml chuẩn để cả 5 máy đều chạy được.  
* Để tránh quá tải trong tuần đầu, nhóm chủ động dời phần đặc tả chi tiết Swagger API Contract và viết Playwright E2E sang Tuần 2 sau khi môi trường local đã ổn định.

## **5\. Kế hoạch công việc Tuần 2**

Trong Tuần 2 (02/11 \- 08/11/2026), nhóm tập trung vào các đầu việc:

* Hoàn thiện và chốt Swagger API Contract v1.0.0 (OpenAPI 3.0.3), ERD chính thức trên PostgreSQL và bản SRS v1.0.  
* Chạy Prisma Migration khởi tạo CSDL và viết script Seed Data mẫu (100 tài khoản, 20 khóa học, 200 câu hỏi, 5 lộ trình).  
* Triển khai các RESTful API cốt lõi (Auth, Courses, Enrollments, Progress, Quizzes) và nối API thật từ Next.js thay thế dần mockData.ts.  
* Cài đặt logic chấm điểm trắc nghiệm (BR-01 \>= 70%), lưu QuizAttempt, gợi ý ôn tập (BR-03), Mock HRM Sync API và các kịch bản Playwright E2E ban đầu.

## **6\. Tổng hợp tiến độ đến Tuần 1**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |

