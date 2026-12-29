# **BÁO CÁO TIẾN ĐỘ TUẦN 9**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 9 (21/12/2026 \- 27/12/2026) \- Đóng 44/44 ca thủ công, nâng cấp quản trị/CSDL 24 bảng, siết CI UI Smoke và xây dựng Content Bank (PR \#84-\#106) |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 9 (21/12 \- 27/12/2026), nhóm đã hoàn thành 20 Pull Request (PR \#84 \- PR \#106, chốt tại develop @ 0fade77), đóng toàn bộ 44/44 test case chức năng thủ công, mở rộng các tính năng quản trị cốt lõi, siết cổng CI kèm Playwright UI Smoke và hoàn thiện phần lớn bộ học liệu Content Bank.

* Nâng cấp xác thực, quản trị và CSDL lên 24 bảng (10 enum, 10 migrations) và 16 controllers / 91 REST endpoints: bổ sung phiên đăng nhập 8 giờ dùng Refresh Token xoay vòng (auth\_sessions), nhật ký quản trị hệ thống (user\_audit\_logs \- 35 loại hành động, trang /audit-logs), danh mục phòng ban và điều chuyển nhân sự (departments), phiên thi bền vững (quiz\_sessions) cùng quản lý phiên bản đề thi và gia hạn hàng loạt đa khóa học (PR \#84, \#87, \#88, \#93, \#97, \#101, \#106).  
* Chuẩn hóa 4 nhóm kỹ năng khóa học (Onboarding, Java Backend, React Frontend, Cloud & DevOps), đồng bộ bộ lọc báo cáo/ma trận năng lực kèm xuất file theo bộ lọc, hỗ trợ upload file Markdown, chặn HRM tự mở khóa tài khoản bị khóa thủ công và đồng bộ lại tên menu/nút chức năng trang quản trị (PR \#90, \#91, \#97, \#101, \#106).  
* Sửa 5 lỗi giao diện Frontend (PR \#94: nút copy mật khẩu, phân trang Thông báo, loading 4 thẻ KPI, hộp thoại xác nhận HRM, báo lỗi tạo lộ trình trống), xác minh đóng 8/8 lỗi cũ PR \#68/\#71, chốt 44/44 test case thủ công PASS (gồm MT-031 chờ hết giờ 1 phút) và xác minh AI Tutor RAG PASS trên Azure Staging (PR \#100).  
* Siết cổng Frontend ESLint nghiêm ngặt (bỏ \|\| true) và tích hợp chạy tự động 26 kịch bản Playwright UI Smoke E2E vào GitHub Actions CI (PR \#105), nâng kiểm thử tự động lên 258/258 Jest Unit Tests (17 suites), 19/19 API E2E và 26/26 UI Smoke E2E.  
* Xây dựng bộ học liệu Content Bank: hoàn thiện và merge 5 khóa Onboarding (PR \#92, \#95, \#96, \#98) cùng 5 khóa Cloud & DevOps (PR \#99); hoàn thiện học liệu và đề Quiz cho 4 khóa Java (JAV-L2-01..L4-01) và 4 khóa React (REA-L2-01..L4-01) sẵn sàng merge đầu Tuần 10\.  
* Sửa lỗi đảo tên file báo cáo tuần tuan7.docx/tuan8.docx (PR \#85) và đồng bộ bộ tài liệu BA/QA/Kỹ thuật theo develop (PR \#86, \#89, \#102).

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead / Test Lead | Sửa đảo tên file tuan7/tuan8.docx (PR \#85); chốt UX xác nhận thao tác/lọc báo cáo; hoàn thành UAT chéo 6 ca HRM/Thông báo (MT-033, MT-038..042 đạt 6/6 PASS); lập kế hoạch Content Bank, chốt 4 kỹ năng chuẩn và hoàn thiện 5 khóa Onboarding với 7 bộ Quiz 15 câu (PR \#92, \#95, \#96, \#98); đồng bộ tài liệu BA/QA và review PR \#84-\#106 (PR \#86, \#89, \#102). | PR \#85, \#86, \#89, \#92, \#95, \#96, \#98, \#102 merge; 6/6 ca UAT chéo PASS; 5/5 khóa Onboarding đạt chuẩn READY\_TEST. |
| Quang Hưng (SV02) | Backend & Frontend / AI Tutor Dev | Triển khai Refresh Token 8 giờ (auth\_sessions), user\_audit\_logs, quản lý phòng ban và điều chuyển nhân sự (departments), quiz\_sessions, quản lý phiên bản đề thi, bảo toàn dữ liệu khi xóa quiz, gia hạn đa khóa học, upload file Markdown, lọc/xuất báo cáo theo bộ lọc, chuẩn hóa 4 kỹ năng và đồng bộ menu/sơ đồ Admin (PR \#84, \#87, \#88, \#90, \#91, \#93, \#97, \#101, \#106). | 9 PR lớn merge vào develop; CSDL 24 bảng, 91 endpoints, 258/258 Jest Unit Tests pass. |
| Thanh Trọng (SV03) | Frontend Developer & UI/UX Tester | Sửa 5 lỗi giao diện Frontend trên Users, Notifications, Reports, HRM và Learning Paths (PR \#94); tham gia chuẩn hóa 4 kỹ năng khóa học trên UI; biên soạn học liệu 4 khóa React Frontend (REA-L2-01 đến REA-L4-01) mở PR \#104. | PR \#94 đóng 5 lỗi UI Frontend; học liệu 4 khóa React hoàn thiện sẵn sàng merge đầu Tuần 10\. |
| Ngọc Trâm (SV04) | Assessment Dev / Tester | Xác minh hoàn tất bước chờ hết giờ 1 phút Quiz (MT-031) và các ca Quiz/Competency; biên soạn đầy đủ bài học, PDF sơ đồ và ngân hàng câu hỏi Quiz cho 4 khóa Java Backend (JAV-L2-01, JAV-L2-02, JAV-L3-01, JAV-L4-01) cùng cập nhật LMS\_Content\_Master.xlsx (PR \#103). | Xác nhận PASS MT-031; hoàn thiện toàn bộ 4 khóa Java Backend (bài học, PDF và Quiz) sẵn sàng merge đầu Tuần 10\. |
| Minh Tân (SV05) | QA / DevOps / Integration | Xác minh độc lập đóng 8/8 lỗi cũ và chốt báo cáo 44/44 MT PASS trên Azure Staging, sửa mock UI Smoke sau PR \#97 (PR \#100); hoàn thiện 5 khóa Cloud & DevOps kèm 7 bộ Quiz 15 câu (PR \#99); siết cổng Frontend ESLint và đưa 26 kịch bản Playwright UI Smoke vào CI (PR \#105). | PR \#99, \#100, \#105 merge; 44/44 MT PASS; 5/5 khóa Cloud READY\_TEST; CI chạy đủ 19 API E2E \+ 26 UI Smoke E2E. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| 21/12 \- 22/12 (Thứ 2 \- Thứ 3\) | Sửa đảo tên file tuần (PR \#85), đồng bộ tài liệu (PR \#86, \#89); triển khai phiên 8 giờ Refresh Token, user\_audit\_logs, thông báo nổi khi thao tác (PR \#84, \#87, \#88, \#90); UAT chéo 6 ca HRM/Thông báo (6/6 PASS). | Đức Huy, Quang Hưng |
| 23/12 \- 25/12 (Thứ 4 \- Thứ 6\) | Hoàn thiện bộ lọc báo cáo/HRM và xuất file theo bộ lọc, upload Markdown, bảo toàn ghi danh khi xóa khóa (PR \#91, \#93); sửa 5 lỗi UI Frontend (PR \#94); chốt kế hoạch Content Bank, chuẩn hóa 4 kỹ năng và hoàn thiện khóa pilot \+ mảng Cloud (PR \#92, \#95, \#96). | Cả 5 thành viên |
| 26/12 \- 27/12 (Thứ 7 \- CN) | Hoàn thiện 5 khóa Onboarding (PR \#98) và 5 khóa Cloud (PR \#99); hoàn thiện nội dung 4 khóa Java (PR \#103) và 4 khóa React (PR \#104); chốt báo cáo 44/44 MT PASS (PR \#100); bổ sung quản lý phòng ban, phiên bản đề thi, gia hạn đa khóa, đồng bộ menu Admin (PR \#97, \#101, \#106); siết CI Lint \+ 26 UI Smoke (PR \#105) và đồng bộ tài liệu (PR \#102). | Cả 5 thành viên |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Nhiều thành viên cùng cập nhật file LMS\_Content\_Master.xlsx và nhánh giao diện nên phát sinh xung đột merge (PR \#94, \#99). Nhóm đã thống nhất chuẩn hóa thư mục Content Bank theo từng mảng chuyên môn và xử lý xung đột trước khi merge.  
* Khi đưa 26 kịch bản Playwright UI Smoke lên GitHub Actions Linux CI phát sinh lỗi con trỏ chuột đè vào sidebar hover ở test ghi danh; Minh Tân đã bổ sung thao tác di chuyển chuột ra khỏi sidebar trong PR \#105 để CI chạy ổn định.  
* Vẫn còn 5 lỗi UI mức phụ mở trong mã nguồn (BUG-UI-03, 06, 07, 08, 10\) và cần chạy UAT chéo cho màn hình mới /audit-logs (Route 20); nhóm chuyển sang xử lý dứt điểm đầu Tuần 10\.

## **5\. Kế hoạch công việc Tuần 10 và lộ trình tới ngày bảo vệ (16/01/2027)**

Trong Tuần 10 (28/12/2026 \- 03/01/2027), nhóm tập trung merge nốt 8 khóa Content Bank (Java/React), hoàn tất UAT chéo /audit-logs, đóng 5 lỗi UI còn mở và bổ sung E2E còn thiếu:

* Merge PR \#103 (4 khóa Java) và PR \#104 (4 khóa React), đồng bộ toàn bộ tài liệu BA/QA/API (91 endpoints, 24 bảng, 258 Unit Tests) và hoàn tất UAT chéo màn hình /audit-logs.  
* Xử lý dứt điểm 5 lỗi UI còn mở (BUG-UI-03, 06, 07, 08, 10), kiểm tra lại trên Azure Staging và viết script nạp tự động 20 khóa Content Bank lên Staging.  
* Bổ sung API E2E cho luồng giao đào tạo thủ công và ma trận RBAC (GAP-07, GAP-08) trước khi đóng băng mã nguồn ở Tuần 11\.

| Tuần | Thời gian | Trọng tâm chính | Cột mốc đầu ra |
| :---- | :---- | :---- | :---- |
| Tuần 10 | 28/12 \- 03/01/2027 | Merge đủ 20 khóa Content Bank, hoàn tất UAT chéo /audit-logs, đóng 5 lỗi UI còn mở và bổ sung E2E giao bài/RBAC (GAP-07, GAP-08). | 20/20 khóa Content Bank sẵn sàng; 0 lỗi UI còn mở; bộ E2E mở rộng xanh. |
| Tuần 11 | 04/01 \- 10/01/2027 | Đóng băng mã nguồn (Code Freeze), gộp develop sang main, gắn Release v1.0.0, hoàn thiện User Guide 4 vai trò và Biên bản UAT. | Bản phát hành v1.0.0 và bộ tài liệu bàn giao đầy đủ. |
| Tuần 12 (Bảo vệ) | 11/01 \- 16/01/2027 | Hoàn thiện Slide thuyết trình, quay Video Demo dự phòng, reset dữ liệu sạch trên Azure Staging, diễn tập nhóm và bảo vệ. | Bảo vệ / Nghiệm thu đồ án ngày 16/01/2027. |

## **6\. Tổng hợp tiến độ 9 tuần đã thực hiện**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |
| Tuần 2 | 02/11 \- 08/11 | Swagger API Contract, Prisma Migration (17 bảng), Seed Data, Core API, Mock HRM, E2E ban đầu | Swagger /api/docs, 17 bảng DB, API cốt lõi, Mock HRM, 6 E2E (Hoàn thành) |
| Tuần 3 | 09/11 \- 15/11 | Nối API thật FE-BE (bỏ mockData), luồng Onboarding 30 ngày và BR-01, BR-02, BR-03 | Onboarding Java 30 ngày, BR-01/02/03, 52 Unit Tests, Docker 4 container (Hoàn thành) |
| Tuần 4 | 16/11 \- 22/11 | Dashboard Admin/Trainer, Báo cáo và Ma trận Năng lực (Export CSV/Excel), nâng cấp Mock HRM Logs | API Reports/Competency, Export UTF-8 BOM, 14 E2E, UAT Candidate Plan (Hoàn thành) |
| Tuần 5 | 23/11 \- 29/11 | Chạy UAT lần 1, hoàn thiện Responsive/Skeleton/Toast, đóng gói Staging v1.0 (5 container \+ Nginx) | Staging v1.0 Nginx, 164 Unit Tests, 18 E2E, User Guide 4 vai trò (Hoàn thành) |
| Tuần 6 | 30/11 \- 08/12 | Course/Learning Path Builder, Giao bài, siết RBAC Trainer/HR/Admin, bảo mật PDF, chuẩn hóa doc/ | PR \#57-\#63: Studio biên soạn, RBAC theo sở hữu, bảo mật PDF (Hoàn thành) |
| Tuần 7 | 09/12 \- 15/12 | AI Tutor RAG (pgvector \+ Gemini), server-side Quiz Timer, quét 44/44 MT, sửa 4 bug Ops/BE, chuẩn hóa docs/ | PR \#64-\#70: AI RAG (20 bảng), báo cáo 44 MT, chốt DEC-QUIZ-01..05 (Hoàn thành) |
| Tuần 8 | 16/12 \- 20/12 | Sửa 4/4 bug FE, CD tự động Azure VM (HTTPS), tối ưu Mobile/AI RAG, UI Smoke và UI/UX Đợt 1-2 | PR \#71-\#83: 202 Unit Tests, Azure CD HTTPS, 5/5 UI Smoke, 38/110 mục UI/UX (Hoàn thành) |
| Tuần 9 | 21/12 \- 27/12 | Phiên 8h Refresh Token, Audit Logs, Phòng ban, Quiz Sessions, siết CI UI Smoke, đóng 44/44 MT và Content Bank | PR \#84-\#106: 24 bảng, 91 APIs, 258 Unit Tests, 26 UI Smoke, 44/44 MT PASS (Hoàn thành) |

