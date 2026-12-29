# **BÁO CÁO TIẾN ĐỘ TUẦN 8**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 8 (16/12/2026 \- 20/12/2026) \- Sửa 4 lỗi FE, CD Azure VM Staging, tối ưu Mobile/AI RAG và kiểm thử UI/UX Đợt 1-2 (PR \#71-\#83) |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 8, nhóm hoàn tất sửa 4/4 lỗi Frontend từ đợt quét QA, đưa hệ thống lên máy chủ Azure VM bằng luồng CD tự động có HTTPS, nâng cấp giao diện Học viên/Mobile và AI Tutor RAG (đạt 202/202 Unit Tests), đồng thời ban hành và thực thi Đợt 1-2 bộ kiểm tra UI/UX cùng Playwright UI Smoke Test (PR \#71 \- PR \#83).

* Sửa xong 4/4 lỗi Frontend tại PR \#71 (3e91516): phân biệt lỗi 401 với lỗi 502/mất mạng để giữ phiên đăng nhập (BUG-FE-01), thêm auth guard cho /change-password (BUG-FE-02), bỏ tự điền mật khẩu demo ở /login (BUG-FE-03) và thêm chọn số dòng/trang ở /users (BUG-FE-04).  
* Thiết lập luồng CD tự động triển khai Staging lên Azure VM (.github/workflows/cd.yml, PR \#75, \#76) tại địa chỉ https\://novatech-lms.duckdns.org, có kiểm tra tự động HTTPS redirect và Swagger /api/docs.  
* Nâng cấp UI/UX Học viên, Mobile và AI Tutor RAG (PR \#74, \#77, \#81, \#82): làm lại thanh điều hướng, trang chủ học viên, phòng học trên điện thoại, tách nút tròn kéo-thả AiTutorButton, cập nhật model AI, lọc chặt lessonId, dùng Redis sliding window Lua script và mở rộng lên 202/202 Unit Tests (17 suites).  
* Bổ sung bộ Playwright UI Smoke Test (test:ui-smoke đạt 5/5 PASS, 0 lỗi Console, 0px tràn ngang trên 16 routes, PR \#78), đồng bộ tài liệu BA (ERD 20 bảng, SRS, Use Case, System Flows) và chạy xong 38/110 mục trong UI-UX-TEST-PLAN.md (ghi nhận 5 lỗi BUG-UI-01..05, PR \#72, \#73, \#79, \#80, \#83).

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead / Test Lead | Ban hành UI-UX-TEST-PLAN.md (110 mục / 19 routes) và đồng bộ bộ tài liệu BA/QA (ERD 20 bảng, SRS, Use Case, System Flows, 202 unit tests); chạy xong 22/22 mục UI/UX phụ trách và báo BUG-UI-04, BUG-UI-05; review PR \#71-\#83 và lập kế hoạch Tuần 9\. | PR \#72, \#73, \#79, \#80, \#83 merge; hoàn thành 22/22 mục UI/UX Đợt 1-2; bộ docs/ đồng bộ tới commit 0fe9bc6. |
| Quang Hưng (SV02) | Backend & Frontend / AI RAG Dev | Nâng cấp giao diện Học viên và Mobile (thanh điều hướng, Learner Dashboard, My Learning, phòng học, thông tin Quiz); nâng cấp AI Tutor RAG (nút kéo-thả AiTutorButton, cập nhật model AI, lọc lessonId, Redis Lua rate limit) và bổ sung \+14 unit tests. | PR \#74, \#77, \#81, \#82 merge develop; 202/202 Unit Tests (17 suites) pass; giao diện Học viên và AI Tutor chạy ổn định. |
| Thanh Trọng (SV03) | Frontend Developer | Sửa 4/4 lỗi Frontend BUG-FE-01..04 (PR \#71) trên auth-context.tsx, /change-password, /login và /users; tiếp nhận 57 mục kiểm tra UI/UX để chạy và sửa các lỗi UI mới đầu Tuần 9\. | PR \#71 đóng code 4/4 BUG-FE; Frontend build production 0 lỗi. |
| Ngọc Trâm (SV04) | Assessment Tester | Rà soát hiển thị thông tin Quiz và bài ôn tập sau đợt nâng cấp PR \#74/\#77; chuẩn bị dữ liệu và kịch bản chạy bước chờ hết giờ 1 phút (MT-031), 14 mục UI/UX Quiz/Năng lực và UAT chéo 17 ca trong Tuần 9\. | Sẵn sàng kịch bản MT-031 (1 phút), danh sách 14 mục UI/UX và 17 ca UAT chéo. |
| Minh Tân (SV05) | QA / DevOps / Integration | Thiết lập CD tự động lên Azure VM (.github/workflows/cd.yml kèm kiểm tra HTTPS và Swagger, PR \#75, \#76); viết Playwright UI Smoke Test (5/5 PASS trên 16 routes, PR \#78); chạy 16/16 mục UI/UX (/profile, /users, /hrm, UI-SYS) và ghi nhận BUG-UI-01..03. | PR \#75, \#76 (Azure CD HTTPS), PR \#78 (5/5 UI Smoke PASS), hoàn thành 16/16 mục UI/UX Đợt 1-2. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| 16/12 \- 17/12 (Ngày 1 \- 2\) | Sửa 4/4 bug Frontend (PR \#71); đồng bộ tài liệu BA/QA và ban hành UI-UX-TEST-PLAN.md (PR \#72, \#73); thiết lập CD lên Azure VM (PR \#75, \#76); nâng cấp điều hướng và trang chủ học viên (PR \#74). | Thanh Trọng, Đức Huy, Minh Tân, Quang Hưng |
| 18/12 (Ngày 3\) | Bổ sung Playwright UI Smoke (5/5 PASS, PR \#78); tối ưu phòng học Mobile (PR \#77, \#81); chạy kiểm thử UI/UX Đợt 1-2 (38/110 mục) và cập nhật tài liệu BA (PR \#79, \#80). | Minh Tân, Quang Hưng, Đức Huy |
| 19/12 \- 20/12 (Ngày 4 \- 5\) | Nâng cấp AI Tutor RAG BE/FE, tách nút AiTutorButton kéo-thả và nâng lên 202/202 Unit Tests (PR \#82); chốt tài liệu cuối tuần và lập kế hoạch 4 tuần cuối hướng tới mốc bảo vệ 16/01/2027 (PR \#83). | Quang Hưng, Đức Huy, Cả nhóm |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Đợt kiểm tra UI/UX Đợt 1-2 (38/110 mục) phát hiện 5 lỗi giao diện mới (BUG-UI-01 đến BUG-UI-05: nút copy mật khẩu, tick ẩn ở HRM, tìm kiếm chỉ lọc 1 trang, thiếu phân trang Thông báo, lệch loading 4 thẻ KPI) cùng một số điểm vướng trên màn hình điện thoại. Nhóm đã gom toàn bộ vào kế hoạch xử lý ngay đầu Tuần 9\.  
* Số mục UI/UX còn tồn ở mảng của Thanh Trọng là 57 mục; nhóm thống nhất cơ chế kiểm tra tiến độ giữa Tuần 9 để Đức Huy và Minh Tân chia tải nếu cần.

## **5\. Kế hoạch công việc Tuần 9**

Còn 4 tuần trước ngày Bảo vệ (16/01/2027), trong Tuần 9 (21/12 \- 27/12/2026) nhóm tập trung vào các đầu việc:

* Sửa xong 5/5 lỗi giao diện BUG-UI-01..05 và các điểm UX trên điện thoại (đồng hồ Quiz, cuộn bảng lịch sử, tìm kiếm nhiều trang).  
* Chạy hết 72 mục kiểm tra UI/UX còn lại để đẩy tiến độ từ 34,5% lên 100%.  
* Xác minh độc lập lại 8 lỗi cũ (PR \#68, \#71), chạy bước chờ hết giờ 1 phút (MT-031) và hoàn tất UAT chéo 44/44 ca trên Azure Staging.

## **6\. Tổng hợp tiến độ 8 tuần đã thực hiện**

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

