# **BÁO CÁO TIẾN ĐỘ TUẦN 7**

| Đề tài | DT02 \- Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS \- NovaTech Solutions) |
| :---- | :---- |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01 \- SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 7 (09/12/2026 \- 15/12/2026) \- AI Tutor RAG, quét 44 ca thủ công và đồng bộ tài liệu docs/ (PR \#64-\#70) |

## **1\. Nội dung công việc nhóm đã thực hiện**

Trong Tuần 7, nhóm vừa triển khai tính năng mở rộng Trợ lý học tập AI Tutor dùng kiến trúc RAG (PostgreSQL pgvector \+ Gemini Embeddings), vừa quét kiểm thử thủ công 44/44 kịch bản nghiệp vụ trên Staging v1.0, sửa 4/4 lỗi Staging/Backend và cập nhật đồng bộ hơn 20 tài liệu trong docs/ (PR \#64 \- PR \#70).

* Triển khai AI Tutor RAG: cài pgvector và thêm 3 bảng (document\_chunks, ai\_chat\_sessions, ai\_chat\_messages \- nâng tổng lên 20 bảng tại mốc Tuần 7), 7 API /api/v1/ai/\*, unit test ai.service.spec.ts và giao diện Chat AI Drawer cho học viên (PR \#64-\#66).  
* Bổ sung POST /api/v1/quizzes/:id/start lưu mốc thời gian phía server giúp khôi phục đồng hồ/đáp án khi F5 (đóng GAP-01), cố định thứ tự câu hỏi UUID v7, điểm chuẩn động, chuẩn hóa overallAvgScore và đồng bộ backend/guideAPI.md với 16 controllers / 80 endpoints mốc Tuần 7 (PR \#66, \#70).  
* Quét đủ 44/44 test case thủ công (MT-001 đến MT-044) trên Staging v1.0 tại commit de37957 (32 PASS, 10 PASS có lỗi phụ, 2 FAIL) và sửa xong 4/4 lỗi Staging/BE ở PR \#68 (BUG-OPS-01 Nginx, BUG-OPS-02 JWT 45m, BUG-BE-02 UTC+7, BUG-BE-03 403 NOT\_ENROLLED).  
* Cập nhật đồng bộ hơn 20 tài liệu BA/QA trong docs/ (SRS 40 FR, 14 UC, AC, RTM, TestCase\_plan, 44 MT, PROJECT-GAPS), chốt 5 quyết định Quiz (DEC-QUIZ-01..05) và đóng 3/3 BUG-DOC (PR \#67, \#69).

## **2\. Kết quả thực hiện của từng thành viên**

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :---- | :---- | :---- | :---- |
| Đức Huy (SV01) | BA / Full-stack Lead / Test Lead | Cập nhật hơn 20 tài liệu BA/QA/Kỹ thuật trong docs/ (SRS, Use Case, AC, RTM, TestCase\_plan, 44 MT, PROJECT-GAPS); chốt 5 quyết định Quiz (DEC-QUIZ-01..05) và đóng 3/3 BUG-DOC (PR \#67, \#69); điều phối danh sách bug và review PR \#64-\#70. | PR \#67, \#69 merge develop; bộ tài liệu docs/ khớp mã nguồn; chốt DEC-QUIZ-01..05 và đóng GAP-01/06/16/18. |
| Quang Hưng (SV02) | Backend & AI/RAG Developer | Cài pgvector, migration 3 bảng AI, tách văn bản bài giảng, nhúng vector Gemini, viết 7 API /ai/\* \+ unit test và Chat AI Drawer (PR \#64, \#65); thêm Quiz Timer (/start), chỉnh JWT 45 phút (PR \#66); sửa UUID v7, điểm chuẩn động, avgScore và đồng bộ guideAPI.md (PR \#70). | PR \#64, \#65, \#66, \#70 merge; AI Tutor RAG chạy ổn định; guideAPI.md khớp 16 controllers / 80 APIs mốc Tuần 7\. |
| Thanh Trọng (SV03) | Frontend Developer | Tiếp nhận hồ sơ tái hiện và tìm nguyên nhân gốc 4 lỗi Frontend từ đợt quét 44 ca (BUG-FE-01 xóa phiên khi 502, BUG-FE-02 thiếu guard /change-password, BUG-FE-03 tự điền mật khẩu demo /login, BUG-FE-04 phân trang /users); chuẩn bị nhánh sửa đầu Tuần 8\. | Xác định rõ nguyên nhân gốc 4/4 BUG-FE và kế hoạch sửa trên auth-context và các trang liên quan. |
| Ngọc Trâm (SV04) | Assessment Tester | Phối hợp đối chiếu kiểm thử chéo 8 kịch bản Quiz và Competency (MT-026 đến MT-031, MT-036, MT-037) đạt 8/8 PASS; tham gia thống nhất 5 quyết định Quiz (DEC-QUIZ-01..05). | 8/8 ca Quiz và Competency PASS chéo, 0 lỗi code phát sinh ở phân hệ đánh giá. |
| Minh Tân (SV05) | QA / DevOps / Integration | Chạy quét đủ 44/44 test case thủ công trên Staging v1.0 (de37957), lập full-44-manual-test-results.md và other-members-bug-fix-list.md; sửa xong 4/4 lỗi Staging/BE ở PR \#68 (Nginx, JWT 45m, UTC+7, 403 NOT\_ENROLLED). | Báo cáo quét 44/44 MT kèm bằng chứng; PR \#68 đóng 4/4 bug Ops/BE; đóng GAP-18 đồng bộ JWT 45 phút. |

## **3\. Tiến độ thực hiện theo ngày**

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :---- | :---- | :---- |
| 09/12 \- 11/12 (Ngày 1 \- 2\) | Cài pgvector, migration 3 bảng AI, tách tài liệu, nhúng vector Gemini, viết API RAG và unit test (PR \#64); rà soát chênh lệch giữa code develop và tài liệu BA/QA cũ. | Quang Hưng, Đức Huy |
| 12/12 \- 14/12 (Ngày 3 \- 4\) | Dựng Chat AI Drawer, bổ sung server-side Quiz Timer và chỉnh JWT 45 phút (PR \#65, \#66); chạy quét 44/44 ca thủ công (MT-001 đến MT-044) trên Staging v1.0 và tổng hợp danh sách bug. | Quang Hưng, Minh Tân |
| 15/12 (Ngày 5\) | Sửa 4/4 bug Staging/BE (PR \#68); cập nhật 20+ tài liệu docs/, chốt DEC-QUIZ-01..05 và đóng 3/3 BUG-DOC (PR \#67, \#69); sửa UUID v7, avgScore và đồng bộ guideAPI.md (PR \#70); bàn giao 4 bug FE sang Tuần 8\. | Cả 5 thành viên |

## **4\. Khó khăn, vướng mắc và hướng xử lý**

* Khi quét 44 ca trên Staging phát hiện 4 lỗi hạ tầng/Backend (trùng header /nginx-health, lệch thời hạn JWT giữa môi trường, sai lệch ngày nhắc hạn do múi giờ UTC thay vì UTC+7, mã lỗi chưa thống nhất khi chưa ghi danh) và 4 lỗi Frontend. Nhóm đã vá ngay 4 lỗi Staging/BE trong PR \#68 và bàn giao 4 lỗi FE cho Thanh Trọng xử lý đầu Tuần 8\.  
* Một số quy định về phân hệ Quiz (dạng câu hỏi, ngưỡng đạt, thi lại) còn hiểu khác nhau giữa tài liệu cũ và code; nhóm đã chốt rõ 5 quyết định DEC-QUIZ-01..05 cho phạm vi MVP v1.0.

## **5\. Kế hoạch công việc Tuần 8**

Trong Tuần 8 (16/12 \- 20/12/2026), nhóm tập trung vào các đầu việc:

* Sửa dứt điểm 4/4 lỗi Frontend (BUG-FE-01..04) trong PR \#71.  
* Thiết lập CD tự động triển khai Staging lên máy chủ Azure VM kèm kiểm tra HTTPS và Swagger.  
* Nâng cấp giao diện Học viên/Mobile và hệ thống AI Tutor RAG, nâng độ phủ Unit Test lên trên 200 ca.  
* Ban hành kế hoạch kiểm tra giao diện UI-UX-TEST-PLAN.md, thêm Playwright UI Smoke Test và chạy kiểm thử UI/UX Đợt 1-2.

## **6\. Tổng hợp tiến độ 7 tuần đã thực hiện**

| Tuần | Thời gian | Trọng tâm thực hiện | Kết quả chính |
| :---- | :---- | :---- | :---- |
| Tuần 1 | 26/10 \- 01/11 | Kick-off, Docker local (Postgres/Redis), khung NestJS/Next.js, CI Lint/Build, phác thảo SRS/ERD | Repo Git Flow, Docker local, CI xanh, Quiz seed, UI mock (Hoàn thành) |
| Tuần 2 | 02/11 \- 08/11 | Swagger API Contract, Prisma Migration (17 bảng), Seed Data, Core API, Mock HRM, E2E ban đầu | Swagger /api/docs, 17 bảng DB, API cốt lõi, Mock HRM, 6 E2E (Hoàn thành) |
| Tuần 3 | 09/11 \- 15/11 | Nối API thật FE-BE (bỏ mockData), luồng Onboarding 30 ngày và BR-01, BR-02, BR-03 | Onboarding Java 30 ngày, BR-01/02/03, 52 Unit Tests, Docker 4 container (Hoàn thành) |
| Tuần 4 | 16/11 \- 22/11 | Dashboard Admin/Trainer, Báo cáo và Ma trận Năng lực (Export CSV/Excel), nâng cấp Mock HRM Logs | API Reports/Competency, Export UTF-8 BOM, 14 E2E, UAT Candidate Plan (Hoàn thành) |
| Tuần 5 | 23/11 \- 29/11 | Chạy UAT lần 1, hoàn thiện Responsive/Skeleton/Toast, đóng gói Staging v1.0 (5 container \+ Nginx) | Staging v1.0 Nginx, 164 Unit Tests, 18 E2E, User Guide 4 vai trò (Hoàn thành) |
| Tuần 6 | 30/11 \- 08/12 | Course/Learning Path Builder, Giao bài, siết RBAC Trainer/HR/Admin, bảo mật PDF, chuẩn hóa doc/ | PR \#57-\#63: Studio biên soạn, RBAC theo sở hữu, bảo mật PDF (Hoàn thành) |
| Tuần 7 | 09/12 \- 15/12 | AI Tutor RAG (pgvector \+ Gemini), server-side Quiz Timer, quét 44/44 MT, sửa 4 bug Ops/BE, chuẩn hóa docs/ | PR \#64-\#70: AI RAG (20 bảng), báo cáo 44 MT, chốt DEC-QUIZ-01..05 (Hoàn thành) |

