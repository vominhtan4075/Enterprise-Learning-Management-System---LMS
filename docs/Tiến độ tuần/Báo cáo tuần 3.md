# **BÁO CÁO TIẾN ĐỘ TUẦN 3**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 3 (09/11/2026 \- 15/11/2026) \- Các phân hệ MVP cốt lõi và luồng Onboarding 30 ngày |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 3, nhóm hoàn thành ghép nối toàn bộ các API cốt lõi giữa Frontend và Backend, bỏ hẳn dữ liệu giả lập mockData.ts, chạy thông luồng Onboarding 30 ngày cho Fresher Backend Java và áp dụng đủ 3 quy tắc nghiệp vụ BR-01, BR-02, BR-03.

* Nối đủ RESTful API cốt lõi giữa Next.js và NestJS trên các trang Khóa học, Lộ trình, Form Quiz, Profile và Dashboard.  
* Chạy thử thông suốt luồng Onboarding 30 ngày cho Fresher Backend Java gồm 4 học phần (Java Core/Spring Boot, PostgreSQL/REST API, Microservices/Redis/Docker, Security/CI-CD/Playwright) và bài thi tổng hợp.  
* Áp dụng đúng BR-01 (đạt \>= 70%), BR-02 (khóa học phần tuần tự, BE trả HTTP 422 BR02\_LOCK\_CONSTRAINT, FE hiện icon khóa và vô hiệu hóa nút bấm) và BR-03 (thi lại Retake Quiz, gợi ý suggestedLessons có fallback về bài 1 của module nếu câu hỏi không gắn relatedLessonId).  
* Kích hoạt chạy thật 6/6 kịch bản Playwright E2E với PostgreSQL/Backend thật, đóng gói Docker Compose 4 container (PR \#24) và đạt 52/52 Jest Unit Tests.

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead | Duyệt thiết kế chi tiết BR-01, BR-02, BR-03 trên cả FE và BE; cập nhật đặc tả SRS v1.1 khi chỉnh sửa DTO; review PR vào develop và kiểm tra thông luồng Onboarding 30 ngày. | Biên bản rà soát BR-01/02/03, SRS v1.1, luồng Onboarding 30 ngày chạy thông và các PR được merge. |
| Quang Hưng (SV02) | Backend Developer | Hoàn thiện bộ API Course, Module, Lesson, Learning Path, Progress; viết GlobalExceptionFilter trả HTTP 422 BR02\_LOCK\_CONSTRAINT; viết POST /api/v1/progress/update lưu USER\_PROGRESS và cập nhật Swagger. | Bộ API cốt lõi ổn định, xử lý HTTP 422 cho BR-02 đúng chuẩn, Swagger cập nhật mã lỗi. |
| Thanh Trọng (SV03) | Frontend Developer | Cấu hình /lib/api-client.ts chèn JWT và xử lý 401/422; nối API thật cho các trang chính (bỏ mockData.ts); hiển thị trạng thái Lock/Unlock (BR-02); dựng Modal kết quả Quiz, gợi ý ôn tập và nút Thi lại (BR-03). | Ứng dụng Next.js chạy 100% API thật, giao diện Lock/Unlock và Modal Retake Quiz hoạt động đúng. |
| Ngọc Trâm (SV04) | Assessment Developer | Hoàn thiện POST /api/v1/quizzes/{id}/submit nối với Frontend; cài đặt lưu QuizAttempt (attemptNumber, scorePercentage, isPassed) và cơ chế fallback suggestedLessons khi relatedLessonId bằng null (PR \#27); bổ sung Jest Unit Tests. | API nộp bài và gợi ý ôn tập chạy khớp FE, cơ chế fallback đúng, 52/52 Jest Unit Tests pass. |
| Minh Tân (SV05) | QA / DevOps / Integration | Chạy thật 6/6 kịch bản Playwright E2E (TC01-TC06) trên PostgreSQL/Backend thật; đóng gói Docker Compose 4 container (lms\_postgres, lms\_redis, lms\_backend, lms\_frontend, PR \#24); nâng cấp CI tự nạp seed và chạy đủ Lint/Build/Jest/E2E. | 6/6 Playwright E2E pass 100%, Docker Compose 4 container ổn định, GitHub Actions CI xanh. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| Ngày 1 \- Ngày 2 (09/11 \- 10/11) | Chốt thiết kế BR-02/BR-03 và cập nhật SRS v1.1; viết GlobalExceptionFilter trả HTTP 422; cấu hình /lib/api-client.ts; hoàn thiện API nộp bài Quiz; chuẩn bị 6 ca E2E và Docker Compose 4 container. | Cả 5 thành viên |
| Ngày 2 \- Ngày 4 (11/11 \- 13/11) | Nối API thật gỡ mockData.ts và dựng Modal Kết quả Quiz/Retake; viết API cập nhật tiến độ; lưu chi tiết QuizAttempt và bổ sung 52 Jest Unit Tests; review PR và kiểm tra sơ bộ BR-02/03. | Thanh Trọng, Quang Hưng, Ngọc Trâm, Đức Huy |
| Ngày 4 \- Ngày 5 (14/11 \- 15/11) | Nối thông luồng Onboarding 30 ngày qua 4 học phần; chạy thật 6/6 Playwright E2E trên DB thật và hoàn thiện CI; kiểm thử tích hợp, merge PR và tổng kết Tuần 3\. | Cả 5 thành viên |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Một số câu hỏi trắc nghiệm không gắn sẵn relatedLessonId nên khi học viên làm sai không trả ra được danh sách bài ôn tập. Nhóm đã bổ sung cơ chế fallback tự động gợi ý bài học đầu tiên của học phần đó (PR \#27).  
* Kiểu dữ liệu Decimal từ Prisma khi so sánh với ngưỡng điểm đạt 70% cần ép kiểu rõ sang number ở Backend để tránh sai lệch khi chấm đạt/không đạt.

## **5\. Kế hoạch công việc Tuần 4**

Trong Tuần 4 (16/11 \- 22/11/2026), nhóm tập trung vào các đầu việc:

* Xây dựng Dashboard Quản trị cho Admin và Trainer kèm biểu đồ tiến độ và phân bổ điểm số.  
* Phát triển phân hệ Báo cáo thống kê, Ma trận Năng lực theo 5 cấp bậc và xuất file Excel/CSV (UTF-8 BOM).  
* Nâng cấp Mock HRM API hỗ trợ đổi chức danh, nghỉ việc và ghi lịch sử đồng bộ HrmSyncLog.  
* Soạn Kế hoạch kiểm thử chấp nhận người dùng (UAT Candidate Plan gồm 9 kịch bản) và mở rộng Playwright E2E.

## **6\. Tổng hợp tiến độ 3 tuần đã thực hiện**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |
| Tuần 2 | 02/11 \- 08/11 | Swagger API Contract, Prisma Migration (17 bảng), Seed Data, Core API, Mock HRM, E2E ban đầu | Swagger /api/docs, 17 bảng DB, API cốt lõi, Mock HRM, 6 E2E (Hoàn thành) |
| Tuần 3 | 09/11 \- 15/11 | Nối API thật FE-BE (bỏ mockData), luồng Onboarding 30 ngày và BR-01, BR-02, BR-03 | Onboarding Java 30 ngày, BR-01/02/03, 52 Unit Tests, Docker 4 container (Hoàn thành) |

