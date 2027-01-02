# BÁO CÁO TIẾN ĐỘ TUẦN 10

| Thuộc tính | Nội dung |
| :--- | :--- |
| Đề tài | DT02 — Hệ thống Quản lý Đào tạo Nội bộ và Đánh giá Năng lực (Corporate LMS — NovaTech Solutions) |
| Đơn vị thực tập | Công ty CP Giải pháp Công nghệ ZEN (Zentech) |
| Hướng dẫn / Nhóm | Hướng dẫn: Thầy Lê Quốc Tuấn, GĐ. Trịnh Văn Chung \| Nhóm: 5 sinh viên (SV01–SV05, nhóm trưởng: Đức Huy) |
| Thời gian | Tuần 10 (`28/12/2026 – 03/01/2027`) — Hoàn tất Content Bank 20 khóa + AI RAG trên Staging, đóng `GAP-07`/`08`/`11`, chốt Cross-UAT và đo tải 150 VU (PR #103, #104, #108–#134) |

## 1. Nội dung công việc nhóm đã thực hiện

Trong Tuần 10 (`28/12/2026 – 03/01/2027`), nhóm gộp thêm hơn 25 Pull Request vào nhánh `develop` (đến PR #134 & PR #128, không còn PR tồn đọng), hoàn thiện toàn bộ hạng mục trọng tâm trước mốc đóng băng mã nguồn (`04/01/2027`):

- Hoàn tất ngân hàng học liệu thật Content Bank và nạp lên Azure Staging: gộp 4 khóa Java Backend (PR #103, #108) và 4 khóa React Frontend (PR #104), hoàn thiện script `backend/prisma/import-training-data.ts` (PR #115, #120) cùng tùy chọn nạp riêng trong `.github/workflows/cd.yml` (PR #121). Toàn bộ 20 khóa học thật (40 học phần, 64 bài giảng gồm 20 tệp PDF `6.4 MB`, 28 đề Quiz với 380 câu hỏi, 13 lộ trình, 150 học viên thuộc 4 phòng ban, 936 lượt thi, 363 điểm năng lực) và chỉ mục AI Tutor RAG 43/43 bài (674–675 đoạn `pgvector`) đã vận hành ổn định trên Azure Staging.
- Bổ sung 2 bộ Playwright API E2E mới (PR #116) đóng `GAP-07` (luồng giao đào tạo thủ công đến báo cáo, `TC19–TC21`) và `GAP-08` (ma trận phân quyền 4 vai trò trên toàn bộ nhóm API nhạy cảm, `TC22–TC26`), nâng tổng API E2E lên 27 ca chạy bắt buộc trên CI.
- Nâng cấp phân hệ Quiz và bảo mật hạ tầng HTTP: bổ sung cờ trộn câu hỏi `shuffleQuestions` (migration `20270101000000_quiz_shuffle_questions`), ẩn danh sách câu hỏi trước khi mở phiên cho học viên và khóa lạc quan `expected` trả `409` khi chỉnh sửa cấu hình đề (PR #124); bổ sung `TRUST_PROXY_HOPS`, `THROTTLE_GLOBAL_LIMIT`, `ENABLE_SWAGGER` cùng ánh xạ `X-Forwarded-Proto` trên Nginx và 10 Jest unit tests mới trong `common.spec.ts` (PR #129), nâng tổng bộ kiểm thử đơn vị lên **17 suites / 279/279 test PASS**.
- Sửa dứt điểm toàn bộ lỗi UI mở, 5 hạng mục tối ưu P1 và lỗi nhảy giao diện khi mở AI Tutor Drawer (PR #117, #118, #121, #128), xóa tệp thừa `simple-charts.tsx`, sau đó hoàn tất Cross-UAT trên Azure Staging: đóng `BUG-UI-02`, `BUG-UI-03` và `UI-R13-08` (PR #126), đóng `5/5` mục tối ưu P1 (PR #125), đóng `UI-R07-11`, `UI-R13-09`, `BUG-UI-06..10` (PR #130) và xác minh đóng nốt `BUG-UI-04` (`UI-R10-04` với `18` thông báo trên tài khoản Employee `user-nv002`, PR #133), hoàn tất checklist UI/UX đạt **122/122 PASS (`100%`)**.
- Thực hiện kiểm thử chịu tải `k6` 150 người dùng đồng thời và diễn tập sao lưu/khôi phục trên Azure Staging (PR #131): đạt `16,113` yêu cầu (`97.36 req/s`), `0.00%` lỗi, `p95 = 809.76 ms`, `p99 = 1.32s` (`GAP-11` đạt chuẩn `NFR-011`) và Data Restore RTO `2.00s` khớp 100% 11/11 bảng cùng 20/20 tệp PDF (`GAP-04` có bằng chứng Staging).
- Chuẩn hóa và hợp nhất bộ hồ sơ dự án để đối chiếu viết báo cáo (PR #122, #123, #127, #132–#134): bổ sung 5 quyết định kiến trúc (`docs/adr/001`–`005`), chỉ mục `docs/README.md`, nâng cấp bộ 30 sơ đồ kiến trúc/Use Case/ERD/API/luồng hệ thống trong `doc/diagrams/`, đặc tả API + ví dụ JSON (`API-REFERENCE.md`, `API-CONTRACT-EXAMPLES.md`), tài liệu kiến trúc & bảo mật (`ARCHITECTURE-AND-SECURITY.md`) và báo cáo tổng hợp kiểm thử (`QA-SUMMARY-REPORT.md`).

## 2. Kết quả thực hiện của từng thành viên

| Sinh viên | Vai trò | Công việc đã thực hiện | Kết quả / Sản phẩm |
| :--- | :--- | :--- | :--- |
| Đức Huy (SV01) | BA / Full-stack Lead / Test Lead | Chốt `TBC-01..03` và phương án giữ mốc 380 câu (đóng PR #119 tránh reset chỉ mục AI RAG); tổ chức lại cấu trúc `docs/`, viết bộ ADR (`001`–`005`), hợp nhất bộ tài liệu BA/QA/API/Kỹ thuật và nâng cấp 30 sơ đồ hệ thống (PR #110–#114, #122, #123, #127, #132–#134); review & gộp PR #121, #128; thực hiện Cross-UAT đóng `BUG-UI-02`, `BUG-UI-03` và đồng bộ `UI-R13-08`. | Bộ hồ sơ `docs/` + 30 sơ đồ `doc/diagrams/` đồng bộ hoàn chỉnh; `BUG-UI-02`/`03` đóng; chốt mốc 380 câu + 5 ADR; 0 PR tồn đọng. |
| Quang Hưng (SV02) | Backend & AI Dev | Hoàn thiện `import-training-data.ts` (PR #115, #120), sửa gốc `positionSummary` (`BUG-UI-08`), tìm kiếm server-side `/hrm` và `/enrollments` (PR #118, #121), bổ sung `shuffleQuestions`, ẩn câu hỏi trước `/start` và khóa lạc quan `expected` trên Quiz (PR #124), sửa lỗi nhảy bố cục khi mở AI Tutor Drawer kèm test Playwright (PR #128), bổ sung `TRUST_PROXY_HOPS`, `THROTTLE_GLOBAL_LIMIT`, `ENABLE_SWAGGER` và +10 unit test (PR #129). | PR #109, #115, #118, #120, #124, #128, #129 merge xanh; 279/279 Jest tests PASS; backend sẵn sàng sau 2 lớp proxy. |
| Thanh Trọng (SV03) | Frontend & UI/UX Dev | Hoàn thiện và gộp 4 khóa React Frontend (PR #104); sửa trọn bộ `BUG-UI-02..04`, `BUG-UI-06..07`, `BUG-UI-10` và 5 mục tối ưu P1 (debounce 250ms, thanh sticky mobile phòng thi, textarea phương án Quiz, tiêu đề `<h1>` trang tiến độ, chống double-submit, `overflow-x-auto` lịch sử thi) trong PR #117 và #121. | 5/5 khóa React vào Content Bank; toàn bộ lỗi UI mở và 5 mục P1 được sửa sạch và deploy Staging. |
| Ngọc Trâm (SV04) | Assessment Dev / Tester | Hoàn thiện và gộp 4 khóa Java Backend (PR #103), nâng cấp `JAV-L1-01` lên 15 câu (PR #108); đối soát 28 tệp Quiz `.xlsx` (380 câu, 0 lỗi dòng); xác minh thủ công PASS `UI-R07-11` (`JAV-L2-01`), `UI-R13-09`, `UI-R10-04` (`BUG-UI-04` với `18` thông báo trên `user-nv002`) và chốt đóng `BUG-UI-04`, `BUG-UI-06..10` trên Azure Staging. | 5/5 khóa Java (120 câu) & 28/28 tệp Excel sạch lỗi; PR #103, #108, #130 merge; UI/UX đạt 122/122 PASS (`100%`). |
| Minh Tân (SV05) | QA / DevOps / Integration | Xây dựng 2 bộ API E2E đóng `GAP-07` và `GAP-08` (PR #116); trực tiếp vận hành nạp 20 khóa Content Bank + AI RAG 43/43 bài lên Azure Staging và tách tùy chọn CD; verify đóng `5/5` mục tối ưu P1 (PR #125); xây kịch bản đo tải `k6` 150 VU (`e2e/load-test/lms-150vu.js`) đạt `0.00%` lỗi và diễn tập Backup/Restore đạt RTO `2.00s` (PR #131). | PR #116, #125, #126, #131 merge; CI đạt 27 API E2E + 26 UI Smoke; báo cáo `k6` 150 VU & biên bản RTO `2.00s`. |

## 3. Tiến độ thực hiện theo ngày

| Thời gian | Nội dung thực hiện | Thành viên tham gia |
| :--- | :--- | :--- |
| 28/12 – 29/12 (Thứ 2 – Thứ 3) | Merge 4 khóa Java (PR #103, #108) và 4 khóa React (PR #104); tái cấu trúc thư mục `docs/` và chốt `TBC-01..03` (PR #110–#114); hoàn thiện script nạp Content Bank (PR #115) và thêm 2 bộ E2E đóng `GAP-07`/`GAP-08` (PR #116). | Cả 5 thành viên |
| 30/12 – 31/12 (Thứ 4 – Thứ 5) | Sửa toàn bộ `BUG-UI-02..10` và 5 mục P1 (PR #117, #118, #121); chốt Hướng B giữ mốc 380 câu (đóng PR #119) và nạp thành công 20 khóa + AI RAG 43/43 bài lên Azure Staging; viết bộ ADR và đồng bộ docs (PR #122, #123); Cross-UAT đóng `BUG-UI-02/03`, `5/5` P1 và `UI-R13-08` (PR #125, #126). | Cả 5 thành viên |
| 01/01 – 02/01 (Thứ 6 – Thứ 7) | Triển khai `shuffleQuestions` + khóa lạc quan `expected` (PR #124), sửa lỗi nhảy giao diện AI Tutor Drawer (PR #128), `TRUST_PROXY_HOPS` + `ENABLE_SWAGGER` + 10 Jest tests (PR #129); đóng `UI-R07-11`, `UI-R13-09`, `BUG-UI-04` và `BUG-UI-06..10` (PR #130, #133); đo tải `k6` 150 VU và diễn tập Backup/Restore RTO `2.00s` (PR #131); hợp nhất bộ tài liệu, cập nhật 30 sơ đồ hệ thống (PR #132, #134) và xóa tệp thừa `simple-charts.tsx`. | Cả 5 thành viên |

## 4. Khó khăn, vướng mắc và hướng xử lý

- Khi đề xuất nâng thêm câu hỏi React ở PR #119, nhóm đánh giá việc nạp lại sẽ phải reset toàn bộ 674 đoạn vector AI RAG trên khóa Gemini Free Tier sát ngày đóng băng mã nguồn; nhóm thống nhất chốt Hướng B giữ ổn định bộ 380 câu đã kiểm chứng trên Staging.
- Chạy `k6` 150 VU từ 1 IP duy nhất chạm ngưỡng `THROTTLE_GLOBAL_LIMIT=200/phút`; nhờ PR #129 cấu hình động qua biến môi trường, nhóm nâng tạm ngưỡng trong đúng 2 phút 30 giây đo tải rồi khôi phục ngay về `200` sau khi hoàn tất.
- Sau khi reset Content Bank trên Staging, tài khoản học viên mặc định ban đầu chưa có >15 thông báo để kiểm tra chuyển trang `BUG-UI-04` (`UI-R10-04`); nhóm đã xác minh trực tiếp trên tài khoản Employee `user-nv002` (`18` thông báo, `2` trang) ngày `01/01/2027` và đóng sạch mục UI/UX cuối cùng (`122/122` PASS).

## 5. Kế hoạch công việc Tuần 11 (`04/01 – 10/01/2027`)

- Thực hiện đóng băng mã nguồn (`Code Freeze` ngày `04/01/2027`), gộp `develop` sang `main` và gắn tag phát hành `v1.0.0`.
- Hoàn thiện Hướng dẫn sử dụng 4 vai trò, ký Biên bản nghiệm thu UAT theo [QA-SUMMARY-REPORT.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/QA-SUMMARY-REPORT.md) và biên soạn Báo cáo Tổng kết đồ án dựa trên chỉ mục [docs/README.md](../README.md).
- Chuẩn bị Slide thuyết trình và quay Video Demo dự phòng theo kịch bản 8–10 phút trong [staging-demo-runbook.md](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/staging-demo-runbook.md) cho buổi bảo vệ ngày `16/01/2027`.
