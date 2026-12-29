# **BÁO CÁO TIẾN ĐỘ TUẦN 4**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 4 (16/11/2026 \- 22/11/2026) \- Dashboard Quản trị, Ma trận Năng lực, HRM Logs và UAT Candidate |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 4, nhóm hoàn thiện phân hệ Dashboard Quản trị cho Admin/Trainer, xây dựng Báo cáo thống kê và Ma trận Năng lực toàn công ty có xuất file Excel/CSV, mở rộng đồng bộ nhân sự Mock HRM kèm lịch sử đồng bộ và soạn bộ 9 kịch bản UAT Candidate.

* Xây dựng Dashboard Quản trị cho Admin và Trainer gồm các thẻ chỉ số tổng quan (Stat Cards), biểu đồ tròn tỷ lệ hoàn thành và biểu đồ cột phân bổ điểm số.  
* Triển khai bộ API Báo cáo (/api/v1/reports/company, /api/v1/reports/competency-matrix, /export) có lọc theo phòng ban, cấp bậc, thời gian; đánh B-Tree Index PostgreSQL và Redis cache TTL 15 phút (phản hồi \< 200ms); xuất CSV/Excel chèn UTF-8 BOM.  
* Hoàn thiện thuật toán tự động tính và đồng bộ CompetencyMatrix từ QuizAttempt (MAX score), phân loại 3 mức thành thạo theo 5 cấp bậc (Intern, Fresher, Junior, Senior, Lead).  
* Nâng cấp Mock HRM API xử lý nhân sự nghỉ việc (khóa tài khoản, thu hồi JWT), đổi vị trí (tự chuyển lộ trình) và ghi lịch sử vào HrmSyncLog kèm màn hình tra cứu nhật ký đồng bộ.  
* Soạn UAT Candidate Plan gồm 9 kịch bản chính (UAT-SEC-01/02, UAT-PATH-01, UAT-BR02-01, UAT-QUIZ-01/02/03, UAT-REP-01, UAT-HRM-01) và nâng bộ kiểm thử tự động lên 142/142 Jest Unit Tests, 14/14 Playwright E2E.

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead | Cập nhật SRS v1.2 (thêm phân hệ Dashboard, Báo cáo, Ma trận Năng lực); chốt Swagger Specs cho /reports/\* và /hrm/logs; soạn kế hoạch và 9 kịch bản UAT Candidate; review PR vào develop. | Tài liệu SRS v1.2, bộ 9 kịch bản UAT Candidate, các PR được review và merge. |
| Quang Hưng (SV02) | Backend Developer | Triển khai API báo cáo công ty, Ma trận Năng lực và xuất file CSV/Excel chèn UTF-8 BOM (\\uFEFF); tạo B-Tree Index và Redis cache TTL 15 phút (\< 200ms); nâng cấp POST /hrm/sync-users và GET /hrm/logs. | Bộ API Báo cáo, Export UTF-8 BOM và HRM Sync Logs; Swagger UI cập nhật đủ specs. |
| Thanh Trọng (SV03) | Frontend Developer | Dựng Dashboard Admin/Trainer với Stat Cards và biểu đồ; xây dựng màn hình Báo cáo, Ma trận Năng lực có bộ lọc và nút xuất file; dựng trang Lịch sử đồng bộ HRM; thêm Loading Skeleton, Empty/Error states. | Giao diện Dashboard, Báo cáo/Ma trận Năng lực có Export, trang HRM Sync Logs; build 0 lỗi TypeScript. |
| Ngọc Trâm (SV04) | Assessment Developer | Hoàn thiện syncCompetencyFromQuiz() tính MAX(score) và upsert vào competency\_matrices; viết phân loại mức thành thạo theo 5 cấp bậc và recalculateAllCompetencies(); viết competency.service.spec.ts. | Logic tính Ma trận Năng lực theo 5 cấp bậc; Jest Unit Test pass 100% (coverage \>= 90%, Lines 98.96%). |
| Minh Tân (SV05) | QA / DevOps / Integration | Mở rộng Mock HRM xử lý nghỉ việc và đổi chức danh; bổ sung và chạy thật 14/14 kịch bản Playwright E2E (RBAC, Dashboard, Ma trận Năng lực, Export UTF-8 BOM, HRM); duy trì Docker 4 container và CI xanh. | 14/14 Playwright E2E pass 100%, 142/142 Jest Unit Tests pass, oxlint 0 lỗi trên CI. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| Ngày 1 \- Ngày 2 (16/11 \- 17/11) | Thống nhất cấu trúc Dashboard, chốt Swagger API Báo cáo/HRM Logs và soạn UAT Plan; dựng DTO/endpoints báo cáo, khung UI Dashboard/Ma trận Năng lực, CompetencyService và kịch bản E2E báo cáo. | Cả 5 thành viên |
| Ngày 2 \- Ngày 4 (18/11 \- 20/11) | Nối API thật cho Dashboard, biểu đồ và nút xuất Excel/CSV; tạo B-Tree Index và Redis cache; hoàn thiện phân loại 5 cấp bậc kèm Unit Test; cập nhật SRS v1.2. | Thanh Trọng, Quang Hưng, Ngọc Trâm, Đức Huy |
| Ngày 4 \- Ngày 5 (21/11 \- 22/11) | Nối thông luồng Dashboard, Báo cáo và HRM Sync Logs; chạy thật 14/14 Playwright E2E; chạy thử UAT Candidate trên local/staging, review PR và tổng kết Tuần 4\. | Cả 5 thành viên |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* File CSV xuất từ hệ thống khi mở bằng Microsoft Excel bị lỗi font tiếng Việt. Nhóm đã xử lý bằng cách chèn ký tự UTF-8 BOM (\\uFEFF) ở đầu luồng dữ liệu xuất file từ Backend.  
* Các truy vấn tổng hợp Ma trận Năng lực trên 150 nhân sự ban đầu có thời gian phản hồi cao. Nhóm đã thêm B-Tree Index trên các cột khóa ngoại và dùng Redis cache 15 phút để đưa tốc độ xuống dưới 200ms.

## **5\. Kế hoạch công việc Tuần 5**

Trong Tuần 5 (23/11 \- 29/11/2026), nhóm tập trung vào các đầu việc:

* Tổ chức chạy kiểm thử UAT chính thức (9 kịch bản) với Mentor, ghi nhận UAT Defect Log và sửa các lỗi phát sinh.  
* Hoàn thiện Responsive trên Desktop/Tablet/Mobile, bổ sung Skeleton Loading, Toast Notifications và Error Boundaries.  
* Đóng gói môi trường Staging v1.0 (5 container gồm Nginx Reverse Proxy), mở rộng lên 18 Playwright E2E và soạn Cẩm nang Hướng dẫn Sử dụng cho 4 vai trò.

## **6\. Tổng hợp tiến độ 4 tuần đã thực hiện**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |
| Tuần 2 | 02/11 \- 08/11 | Swagger API Contract, Prisma Migration (17 bảng), Seed Data, Core API, Mock HRM, E2E ban đầu | Swagger /api/docs, 17 bảng DB, API cốt lõi, Mock HRM, 6 E2E (Hoàn thành) |
| Tuần 3 | 09/11 \- 15/11 | Nối API thật FE-BE (bỏ mockData), luồng Onboarding 30 ngày và BR-01, BR-02, BR-03 | Onboarding Java 30 ngày, BR-01/02/03, 52 Unit Tests, Docker 4 container (Hoàn thành) |
| Tuần 4 | 16/11 \- 22/11 | Dashboard Admin/Trainer, Báo cáo và Ma trận Năng lực (Export CSV/Excel), nâng cấp Mock HRM Logs | API Reports/Competency, Export UTF-8 BOM, 14 E2E, UAT Candidate Plan (Hoàn thành) |

