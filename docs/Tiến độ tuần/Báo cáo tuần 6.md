# **BÁO CÁO TIẾN ĐỘ TUẦN 6**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 6 (30/11/2026 \- 08/12/2026) \- Studio biên soạn, siết phân quyền RBAC và bảo mật tệp PDF (PR \#57-\#63) |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 6, nhóm tập trung hoàn thiện các màn hình quản trị đào tạo (biên soạn khóa học, lộ trình và giao bài), siết chặt phân quyền RBAC theo phạm vi dữ liệu ở cả Frontend và Backend, bảo vệ luồng tải tệp PDF và sắp xếp lại bộ sơ đồ tài liệu (PR \#57 \- PR \#63).

* Hoàn thiện giao diện Course Builder, Learning Path Builder/Editor, Giao bài và Bảng theo dõi ghi danh học viên (PR \#58-\#60).  
* Siết phân quyền Trainer chỉ xem/sửa/giao/xem báo cáo trên khóa học do chính mình tạo (createdById \=== user.id) kèm unit test; thêm Route Guard chặn vào URL trái phép trên giao diện (PR \#61, \#62).  
* Bảo vệ endpoint GET /api/v1/files/:id theo quyền ghi danh và trạng thái mở khóa bài học (BR-02), đồng thời mở API HRM qua JWT cho HR/Admin thao tác trực tiếp tại màn hình /hrm (PR \#62).  
* Sửa cấu hình CORS origins, chuẩn hóa API Base URL cho Local/Staging và nâng cấp lucide-react v1.84.0 (PR \#57).  
* Hoàn thiện báo cáo Tuần 4-5 và gom bộ sơ đồ Kiến trúc, ERD, Use Case, Luồng nghiệp vụ vào thư mục doc/ (PR \#63).

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead | Hoàn thiện báo cáo Tuần 4-5 (tuan4.docx, tuan5.docx) và sắp xếp sơ đồ Use Case, ERD, Kiến trúc, Luồng nghiệp vụ vào doc/ (PR \#63); review và duyệt 7 PR trong tuần (\#57-\#63), kiểm soát phạm vi RBAC. | PR \#63 merge develop, bộ sơ đồ doc/ gọn gàng, 7/7 PR tuần 6 được review và merge. |
| Quang Hưng (SV02) | Backend & Full-stack Dev | Phát triển Course Builder, Learning Path Builder/Editor, Giao bài và Bảng ghi danh (PR \#58-\#60); nâng cấp phân quyền Trainer kèm unit test và Route Guard UI; mở HRM API qua JWT và khóa tải PDF theo quyền (PR \#61, \#62). | PR \#58-\#62 merge develop, RBAC Trainer \+ Unit Tests pass, bảo mật tải file PDF và HRM JWT. |
| Thanh Trọng (SV03) | Frontend Developer | Sửa cấu hình CORS origins, đồng bộ API Base URL giữa Local và Staging, nâng cấp lucide-react v1.84.0 (PR \#57); kiểm tra tương thích build và rà soát hiển thị menu theo vai trò. | PR \#57 merge develop, CORS/API URL ổn định, Frontend lint và build 0 lỗi. |
| Ngọc Trâm (SV04) | Assessment Dev / Tester | Rà soát tính nhất quán của Quiz và Ma trận Năng lực sau khi gộp về 1 loại Quiz và gắn kỹ năng ở cấp khóa học; đối chiếu 230 câu hỏi và chuẩn bị tiêu chí kiểm thử chéo 8 ca Quiz/Competency. | Báo cáo rà soát Quiz/Skill, sẵn sàng tiêu chí kiểm thử 8 ca cho Tuần 7\. |
| Minh Tân (SV05) | QA / DevOps / Integration | Giữ ổn định Staging v1.0 (5 container \+ Nginx) và CI GitHub Actions (18/18 E2E xanh qua PR \#57-\#63); chuẩn hóa Master Seed Data và chuẩn bị kịch bản quét 44 ca kiểm thử thủ công (MT-001 đến MT-044). | CI xanh suốt tuần, Staging v1.0 sẵn sàng cho đợt quét 44 ca thủ công. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| 30/11 \- 02/12 (Ngày 1 \- 2\) | Sửa CORS origins, API Base URL và nâng cấp lucide-react (PR \#57); cập nhật màn hình Giao bài (PR \#58); kiểm tra độ ổn định Staging và CI. | Thanh Trọng, Quang Hưng, Minh Tân |
| 03/12 \- 05/12 (Ngày 3 \- 4\) | Hoàn thiện giao diện Học viên, Course Builder và Learning Path Builder/Editor (PR \#59, \#60); rà soát nhất quán Quiz và Competency Matrix; review PR. | Quang Hưng, Ngọc Trâm, Đức Huy |
| 06/12 \- 08/12 (Ngày 5\) | Hoàn thiện phân quyền Trainer \+ unit test, chặn URL trái phép, mở HRM JWT và bảo mật tải PDF (PR \#61, \#62); chốt báo cáo Tuần 4-5 và sơ đồ doc/ (PR \#63); chốt kế hoạch Tuần 7\. | Cả 5 thành viên |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Trước Tuần 6, tài khoản Trainer vẫn có thể truy cập trực tiếp bằng đường dẫn URL vào khóa học của Trainer khác hoặc người chưa ghi danh vẫn gọi được link tải PDF. Nhóm đã bổ sung kiểm tra quyền sở hữu ở tầng Service, chặn tải file theo trạng thái mở khóa và thêm Route Guard ở Frontend.  
* Chênh lệch cấu hình CORS giữa môi trường Local và Staging Nginx khiến một số request bị chặn; nhóm đã tách cấu hình CORS origins theo biến môi trường trong PR \#57.

## **5\. Kế hoạch công việc Tuần 7**

Trong Tuần 7 (09/12 \- 15/12/2026), nhóm tập trung vào các đầu việc:

* Triển khai tính năng mở rộng Trợ lý AI Tutor (RAG \+ pgvector \+ Gemini): thêm 3 bảng AI, 7 API /api/v1/ai/\* và giao diện Chat AI Drawer.  
* Bổ sung Quiz Timer phía server (POST /api/v1/quizzes/:id/start) để giữ thời gian khi F5 và đồng bộ thời hạn JWT 45 phút.  
* Quét kiểm thử thủ công đủ 44/44 kịch bản (MT-001 đến MT-044) trên Staging v1.0, phân loại lỗi và sửa ngay các lỗi Staging/Backend.  
* Chuẩn hóa toàn bộ tài liệu BA/QA trong docs/ và chốt 5 quyết định phân hệ Quiz (DEC-QUIZ-01..05).

## **6\. Tổng hợp tiến độ 6 tuần đã thực hiện**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |
| Tuần 2 | 02/11 \- 08/11 | Swagger API Contract, Prisma Migration (17 bảng), Seed Data, Core API, Mock HRM, E2E ban đầu | Swagger /api/docs, 17 bảng DB, API cốt lõi, Mock HRM, 6 E2E (Hoàn thành) |
| Tuần 3 | 09/11 \- 15/11 | Nối API thật FE-BE (bỏ mockData), luồng Onboarding 30 ngày và BR-01, BR-02, BR-03 | Onboarding Java 30 ngày, BR-01/02/03, 52 Unit Tests, Docker 4 container (Hoàn thành) |
| Tuần 4 | 16/11 \- 22/11 | Dashboard Admin/Trainer, Báo cáo và Ma trận Năng lực (Export CSV/Excel), nâng cấp Mock HRM Logs | API Reports/Competency, Export UTF-8 BOM, 14 E2E, UAT Candidate Plan (Hoàn thành) |
| Tuần 5 | 23/11 \- 29/11 | Chạy UAT lần 1, hoàn thiện Responsive/Skeleton/Toast, đóng gói Staging v1.0 (5 container \+ Nginx) | Staging v1.0 Nginx, 164 Unit Tests, 18 E2E, User Guide 4 vai trò (Hoàn thành) |
| Tuần 6 | 30/11 \- 08/12 | Course/Learning Path Builder, Giao bài, siết RBAC Trainer/HR/Admin, bảo mật PDF, chuẩn hóa doc/ | PR \#57-\#63: Studio biên soạn, RBAC theo sở hữu, bảo mật PDF (Hoàn thành) |

