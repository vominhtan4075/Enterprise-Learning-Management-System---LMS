# **BÁO CÁO TIẾN ĐỘ TUẦN 2**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 2 (02/11/2026 \- 08/11/2026) \- Chốt API Contract, Migration, Core API và nối FE-BE |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 2, nhóm đã hoàn thiện tài liệu đặc tả nền tảng (SRS v1.0, ERD, Swagger API Contract), khởi tạo lược đồ CSDL trên PostgreSQL, triển khai các API chính ở Backend và bắt đầu ghép nối API thật sang Frontend.

* Ban hành Swagger API Contract v1.0.0 (OpenAPI 3.0.3) cho 7 phân hệ, chốt ERD chính thức và hoàn thiện SRS v1.0.  
* Chạy Prisma Migration tạo 17 bảng trên PostgreSQL (14 bảng ERD ban đầu và 3 bảng mở rộng) kèm script Seed Data (100 tài khoản, 20 khóa học, 200 câu hỏi, 5 lộ trình).  
* Triển khai bộ RESTful API cốt lõi trên NestJS (Auth, Courses, Enrollments, Progress, Reports, Quizzes) dưới tiền tố /api/v1 và bật Swagger UI tại /api/docs.  
* Nối API thật giữa Next.js và NestJS thay dần mockData.ts, cấu hình lưu JWT Bearer Token và ẩn/hiện giao diện theo vai trò (RBAC).  
* Cài đặt logic chấm điểm bài kiểm tra tự động (BR-01 \>= 70%) và gợi ý bài ôn tập khi chưa đạt (BR-03), viết Mock HRM Sync API (POST /api/v1/hrm/sync-users), 6 kịch bản Playwright E2E và nâng cấp CI chạy PostgreSQL thật (PR \#12).

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead | Chủ trì soạn Swagger API Contract v1.0.0 (OpenAPI 3.0.3); duyệt ERD chính thức trên PostgreSQL; hoàn thiện bản chính thức SRS v1.0; hướng dẫn ghép nối FE-BE và review PR vào develop. | Tài liệu Swagger API Contract v1.0.0, ERD chính thức, SRS v1.0. |
| Quang Hưng (SV02) | Backend Developer | Cấu hình Swagger UI (/api/docs) và tiền tố /api/v1; chạy Prisma Migration khởi tạo 17 bảng PostgreSQL; viết script Seed Data mẫu; lập trình các API Auth, Courses, Enrollments, Progress. | Prisma Migration 17 bảng, script Seed Data chuẩn MVP, bộ Core RESTful API và Swagger UI. |
| Thanh Trọng (SV03) | Frontend Developer | Dựng giao diện Chi tiết khóa học, Lộ trình đào tạo, Form Quiz và Profile; tạo API client tập trung (/lib/api-client.ts) nối API thật từ NestJS; xử lý lưu JWT Token và phân quyền UI. | Giao diện Khóa học, Lộ trình, Quiz, Profile kết nối API thật; cơ chế lưu JWT và RBAC UI. |
| Ngọc Trâm (SV04) | Assessment Developer | Tích hợp schema Quiz, Question (JSONB) và QuizAttempt vào Prisma; cài đặt SubmitQuizDto, chấm điểm tự động \>= 70% (BR-01), lưu lượt thi và gợi ý bài ôn tập (BR-03); viết Jest Unit Test (PR \#15). | API phân hệ Quiz, logic BR-01 và BR-03, bộ Unit Test Jest pass 100%. |
| Minh Tân (SV05) | QA / DevOps / Integration | Viết Mock HRM Service (POST /api/v1/hrm/sync-users, GET /api/v1/hrm/employees); soạn 6 kịch bản Playwright E2E (4 ca chạy thật pass); sửa lỗi Jest ESM với NestJS 12 và nâng cấp GitHub Actions CI chạy PostgreSQL thật (PR \#12). | Mock HRM API, 6 kịch bản Playwright E2E, pipeline CI xanh trên PR \#12. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| Ngày 1 \- Ngày 2 (02/11 \- 03/11) | Hoàn thiện Swagger API Contract v1.0.0 và chốt ERD; chạy Prisma Migration 17 bảng; tích hợp schema Quiz; dựng khung UI Khóa học/Lộ trình/Profile; viết Mock HRM API. | Cả 5 thành viên |
| Ngày 2 \- Ngày 4 (04/11 \- 06/11) | Viết Seed Data và Core API Modules; nối API thật từ Next.js và xử lý JWT/RBAC; cài đặt chấm điểm (BR-01) và gợi ý ôn tập (BR-03); hoàn thiện SRS v1.0. | Quang Hưng, Thanh Trọng, Ngọc Trâm, Đức Huy |
| Ngày 4 \- Ngày 5 (07/11 \- 08/11) | Nối thông luồng Đăng nhập, Danh sách khóa học, Tiến độ cá nhân giữa FE và BE; viết 6 ca Playwright E2E và nâng cấp CI (PR \#12); chạy thử local, review PR và tổng kết tuần. | Cả 5 thành viên |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Khi nâng cấp CI chạy Unit Test với NestJS 12 gặp lỗi cấu hình Jest ESM. Nhóm đã điều chỉnh cấu hình module và runner trong PR \#12 để Jest chạy ổn định trên cả máy local và GitHub Actions.  
* Một số trường JSON giữa FE và BE ban đầu đặt tên khác nhau; nhóm thống nhất lấy Swagger API Contract v1.0.0 làm chuẩn chung và mọi thay đổi DTO đều phải cập nhật lại hợp đồng API.

## **5\. Kế hoạch công việc Tuần 3**

Trong Tuần 3 (09/11 \- 15/11/2026), nhóm tập trung vào các đầu việc:

* Hoàn tất nối 100% API thật giữa Next.js và NestJS, gỡ bỏ hoàn toàn file dữ liệu giả mockData.ts.  
* Nối thông luồng Onboarding 30 ngày cho Fresher Backend Java qua 4 học phần và bài thi tổng hợp.  
* Triển khai đầy đủ 3 quy tắc nghiệp vụ: BR-01 (đạt \>= 70%), BR-02 (mở khóa tuần tự trả HTTP 422 BR02\_LOCK\_CONSTRAINT), BR-03 (thi lại và gợi ý bài ôn tập có fallback).  
* Chạy thật đủ 6/6 kịch bản Playwright E2E trên PostgreSQL/Backend và đóng gói Docker Compose 4 container.

## **6\. Tổng hợp tiến độ 2 tuần đã thực hiện**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |
| Tuần 2 | 02/11 \- 08/11 | Swagger API Contract, Prisma Migration (17 bảng), Seed Data, Core API, Mock HRM, E2E ban đầu | Swagger /api/docs, 17 bảng DB, API cốt lõi, Mock HRM, 6 E2E (Hoàn thành) |

