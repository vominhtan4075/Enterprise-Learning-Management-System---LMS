# Chỉ Mục Tài Liệu & Bảng Đối Chiếu Viết Báo Cáo — Corporate LMS (DT02)

- **Dự án:** Corporate LMS — Nền tảng Quản lý Đào tạo Nội bộ & Đánh giá Năng lực (NovaTech Solutions)
- **Mã đề tài:** `DT02` · **Quy mô mục tiêu:** 150 nhân viên
- **Mốc đồng bộ mã nguồn:** `01/01/2027` · nhánh `develop` sau **PR #101–#126** (`88f06f3`)
- **Mục đích:** Điểm tra cứu tập trung toàn bộ tài liệu trong `docs/`, cung cấp bộ số liệu thống nhất và bản đồ ánh xạ từng chương báo cáo sang đúng tệp nguồn để tránh trích dẫn lệch giữa tài liệu sống và biên bản lịch sử.

---

## 1. Bảng Số Liệu Chuẩn Duy Nhất (Single Source of Truth)

Toàn bộ con số dưới đây đã được đối chiếu trực tiếp với mã nguồn thực tế (`backend/`, `frontend/`, `e2e/`, `.github/workflows/`):

| Nhóm chỉ số | Số liệu chuẩn hiện hành | Nguồn kiểm chứng trực tiếp |
| :--- | :--- | :--- |
| **Cơ sở dữ liệu (PostgreSQL 16 + `pgvector`)** | **24 bảng** (`Prisma models`), **10 enum** (`UserAuditAction`: **35** hành động thuộc 6 nhóm), **11 migrations** *(mới nhất: `20270101000000_quiz_shuffle_questions`)* | [ERD.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ERD.md), [schema.prisma](../backend/prisma/schema.prisma) |
| **Backend REST API (NestJS)** | **16 controllers / 91 REST endpoints** (`/api/v1/*`), Swagger OpenAPI tại `/api/docs`, chuỗi 4 Guard toàn cục (`Throttler`, `JwtAuth`, `MustChangePassword`, `Roles`) | [API-REFERENCE.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md), [guideAPI.md](../backend/guideAPI.md) |
| **Frontend WebApp (Next.js App Router)** | **20 trang `page.tsx`**, **12 service files**, 2 không gian giao diện tách biệt (`Employee` Top Tabs/Bottom Nav và `Staff` Sidebar 3 nhóm) | [STAKEHOLDER-ROLE-MATRIX.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/STAKEHOLDER-ROLE-MATRIX.md) |
| **Phạm vi nghiệp vụ BA** | **4 vai trò** (`ADMIN`, `HR`, `TRAINER`, `EMPLOYEE`), **5 cấp bậc** (`INTERN`–`LEAD`), **45 FR** (`FR-001`–`FR-082`), **12 NFR**, **15 Use Cases**, **33 Business Rules** (`BRC-01`–`BRC-33`), **4 nhóm kỹ năng cố định** (`COURSE_SKILLS`) | [SRS.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md), [BUSINESS-RULES-CATALOG.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-RULES-CATALOG.md) |
| **Kiểm thử tự động & Chịu tải (CI Gate / NFR-011)** | **17 suites / 269/269 Jest Unit Tests PASS** (`oxlint` 0 lỗi) · **7 files / 27 Playwright API E2E** · **5 files / 26 Playwright UI Smoke E2E** · **`k6` 150 VU Staging PASS** (`16,113` req, `0.00%` lỗi, `p95 = 809.76 ms`) · Frontend ESLint nghiêm ngặt + `next build` | [TEST-CASE-CATALOG.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TEST-CASE-CATALOG.md), [LOAD-TEST-150VU-REPORT.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/LOAD-TEST-150VU-REPORT.md), [ci.yml](../.github/workflows/ci.yml) |
| **Kiểm thử thủ công & UAT** | **44/44** kịch bản chức năng (`MT-001`–`MT-044`) **PASS** · Checklist UI/UX **122 mục** (`115 PASS`, `5 Fixed chờ verify Staging`, `2 chưa chạy`: `UI-R07-11`, `UI-R13-09`) | [UI-UX-TEST-PLAN.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/UI-UX-TEST-PLAN.md), [WEEK10-REMAINING-FIX-LIST.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/WEEK10-REMAINING-FIX-LIST.md) |
| **Dữ liệu Content Bank & Azure Staging** | **20 khóa học thật**, **40 học phần**, **64 bài học** (`21` Video, `23` Markdown, `20` PDF `6.4 MB`), **28 đề Quiz / 380 câu hỏi**, **13 lộ trình**, **150 học viên / 4 phòng ban**, **936 lượt thi**, **363 điểm năng lực**, **AI Tutor RAG 43/43 bài (674 đoạn)** | [CONTENT-BANK-DATA-PLAN.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/CONTENT-BANK-DATA-PLAN.md) |
| **Đóng gói & Triển khai** | Local **4 container** (`docker-compose.yml`), Staging **5 container + Nginx Reverse Proxy** (`docker-compose.staging.yml`), CD tự động Azure VM (`cd.yml`, `TRUST_PROXY_HOPS=2`), diễn tập Backup/Restore RTO **`2.00s`** | [staging-demo-runbook.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/staging-demo-runbook.md), [README.md](../README.md) |

---

## 2. Bản Đồ Đối Chiếu: Chương Báo Cáo ↔ Tài Liệu Nguồn

Sử dụng bảng này khi soạn từng phần của Báo cáo Tổng kết / Đồ án để trích đúng nguồn hiện hành:

| Chương / Phần trong Báo cáo | Tài liệu nguồn chính nên trích | Nội dung trọng tâm lấy từ tài liệu |
| :--- | :--- | :--- |
| **Chương 1 — Tổng quan dự án, Bài toán & Phạm vi** | [PROJECT-VISION-SCOPE.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/PROJECT-VISION-SCOPE.md), [STAKEHOLDER-ROLE-MATRIX.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/STAKEHOLDER-ROLE-MATRIX.md), [GLOSSARY.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/GLOSSARY.md) | Bối cảnh NovaTech (150 NV), mục tiêu, phạm vi In-Scope / Out-of-Scope, ma trận Stakeholder & 4 vai trò, phân công 5 thành viên ([README.md](../README.md)). |
| **Chương 2 — Phân tích Yêu cầu & Quy trình Nghiệp vụ (BA)** | [SRS.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md), [USE-CASES.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md), [BUSINESS-PROCESS.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-PROCESS.md), [BUSINESS-RULES-CATALOG.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-RULES-CATALOG.md), [ACCEPTANCE-CRITERIA.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md) | 45 FR, 12 NFR, sơ đồ AS-IS/TO-BE BPMN, 15 Use Cases chi tiết, 33 quy tắc nghiệp vụ (`BR-01..14`, `BRC-01..33`) và tiêu chí nghiệm thu Given–When–Then. |
| **Chương 3 — Thiết kế Kiến trúc, CSDL & Hợp đồng API** | [docs/adr/README.md](./adr/README.md) (`ADR-001`–`004`), [ERD.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ERD.md), [SYSTEM-FLOWS.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/SYSTEM-FLOWS.md), [API-REFERENCE.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md) | Kiến trúc Modular Monolith, phiên 8h `auth_sessions`, AI RAG `pgvector`, `QuizSnapshot` bất biến, ERD 24 bảng, 11 luồng hệ thống Mermaid và danh mục 91 API. |
| **Chương 4 — Triển khai Hệ thống & Dữ liệu Thực tế** | [summaryHeThong.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/summaryHeThong.md), [CONTENT-BANK-DATA-PLAN.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/CONTENT-BANK-DATA-PLAN.md), [staging-demo-runbook.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/staging-demo-runbook.md) | Chi tiết phân hệ FE/BE/Bảo mật/Validation, bộ Content Bank 20 khóa/380 câu + AI RAG 674 đoạn, đóng gói Docker Compose Staging & CI/CD Azure VM. |
| **Chương 5 — Kiểm thử, Đảm bảo Chất lượng & Truy vết** | [TRACEABILITY-MATRIX.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md), [TestCase_plan.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TestCase_plan.md), [TEST-CASE-CATALOG.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TEST-CASE-CATALOG.md), [MANUAL-TEST-CASE-SUITE.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/MANUAL-TEST-CASE-SUITE.md), [UI-UX-TEST-PLAN.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/UI-UX-TEST-PLAN.md), [LOAD-TEST-150VU-REPORT.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/LOAD-TEST-150VU-REPORT.md) | Ma trận truy vết RTM, chiến lược kiểm thử 3 tầng (`269` Unit, `27` API E2E, `26` UI Smoke), kết quả `44/44` ca thủ công, checklist `122` mục UI/UX và kết quả đo tải `k6` 150 VU (`p95 = 809.76 ms`, `0%` lỗi). |
| **Chương 6 — Đánh giá Hạn chế & Hướng phát triển** | [PROJECT-GAPS.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/PROJECT-GAPS.md), Mục 4 bên dưới | Các khoảng trống đã đóng vs còn mở trước Production (`GAP-04, 05, 09, 11, 12, 17`) và lộ trình mở rộng Phase 2. |

---

## 3. Phân Loại Tài Liệu Sống vs Biên Bản Lịch Sử / Lưu Trữ

> **Lưu ý khi trích dẫn:** Chỉ lấy số liệu hiện hành của dự án từ nhóm **Tài liệu sống**. Nhóm **Biên bản lịch sử / Lưu trữ** được giữ nguyên để chứng minh quá trình thực hiện, ra quyết định và xử lý lỗi theo từng tuần.

| Nhóm | Danh sách tệp | Cách sử dụng khi viết báo cáo |
| :--- | :--- | :--- |
| **Tài liệu sống (Living Docs — đồng bộ `01/01/2027`)** | `SRS.md`, `ERD.md`, `PROJECT-VISION-SCOPE.md`, `STAKEHOLDER-ROLE-MATRIX.md`, `USE-CASES.md`, `ACCEPTANCE-CRITERIA.md`, `BUSINESS-PROCESS.md`, `BUSINESS-RULES-CATALOG.md`, `GLOSSARY.md`, `API-REFERENCE.md`, `SYSTEM-FLOWS.md`, `summaryHeThong.md`, `PROJECT-GAPS.md`, `CONTENT-BANK-DATA-PLAN.md`, `staging-demo-runbook.md`, `TRACEABILITY-MATRIX.md`, `TestCase_plan.md`, `TEST-CASE-CATALOG.md`, `MANUAL-TEST-CASE-SUITE.md`, `UI-UX-TEST-PLAN.md`, `LOAD-TEST-150VU-REPORT.md`, `WEEK10-REMAINING-FIX-LIST.md`, `docs/adr/*` | Nguồn chuẩn duy nhất cho mọi số liệu, đặc tả, sơ đồ và trạng thái hiện tại. |
| **Hồ sơ quyết định Quiz có hộp cập nhật đầu trang** | [QUIZ-STATUS-AND-DECISIONS.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/QUIZ-STATUS-AND-DECISIONS.md), [QUIZ-CONFLICTS-AND-RESOLUTIONS.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/QUIZ-CONFLICTS-AND-RESOLUTIONS.md), [QUIZ-STRUCTURE-EVALUATION.md](./T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/QUIZ-STRUCTURE-EVALUATION.md) | Dùng để dẫn chứng các quyết định `DEC-QUIZ-01..05`, `CF-01..06` và `ST-01..05`; hiện trạng sau PR #101–#124 xem ở hộp ghi chú đầu mỗi tệp. |
| **Biên bản lịch sử & Lưu trữ (Archive)** | [quiz-schema-proposal.md](./K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/quiz-schema-proposal.md), [full-44-manual-test-results.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/full-44-manual-test-results.md), [WEEK9-CROSS-UAT-DUC-HUY.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/WEEK9-CROSS-UAT-DUC-HUY.md), [WEEK9-UX-ISSUES-AND-FIX-PROPOSAL.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/WEEK9-UX-ISSUES-AND-FIX-PROPOSAL.md), [other-members-bug-fix-list.md](./Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/other-members-bug-fix-list.md), `docs/Tiến độ tuần/Báo cáo tuần 1–9.md` | Chỉ dùng làm bằng chứng tiến độ theo tuần và nhật ký chốt lỗi; **không** dùng làm nguồn số liệu hiện hành của bản cuối. |

---

## 4. Tóm Tắt Quyết Định Kiến Trúc (ADR) & Hướng Phát Triển Phase 2

### 4.1 Bốn Quyết định Kiến trúc Cốt lõi (`docs/adr/`)

| Mã ADR | Quyết định | Lý do & Giá trị thực tế |
| :--- | :--- | :--- |
| [ADR-001](./adr/001-modular-monolith-architecture.md) | **Modular Monolith trên NestJS** (16 module) | Bảo toàn giao dịch ACID xuyên module (nộp Quiz → mở khóa `BR-02` → năng lực → audit log), phù hợp đội 5 người và quy mô 150 nhân sự, vận hành gọn trong 5 container Staging. |
| [ADR-002](./adr/002-postgres-auth-sessions-refresh-rotation.md) | **Phiên đăng nhập 8 giờ & Refresh Token xoay vòng trên PostgreSQL** (`auth_sessions`) | Tránh đăng xuất giữa chừng khi làm bài thi, cô lập đăng xuất theo từng trình duyệt, thu hồi tức thì khi khóa tài khoản/đổi mật khẩu mà không phụ thuộc trạng thái Redis. |
| [ADR-003](./adr/003-pgvector-rag-in-primary-postgres.md) | **AI Tutor RAG bằng `pgvector` ngay trong PostgreSQL chính** | Lọc cứng quyền truy cập (`NOT_ENROLLED`, `BR-02`, `isPublished`, `deletedAt`) qua `INNER JOIN` trước khi tìm kiếm vector, triệt tiêu rủi ro rò rỉ học liệu khi đồng bộ 2 CSDL riêng. |
| [ADR-004](./adr/004-raw-json-api-and-immutable-quiz-snapshot.md) | **Raw JSON cho API thành công & `QuizSnapshot` bất biến** | Giữ ổn định hợp đồng giữa 91 API và 12 FE services; đóng băng đề/thứ tự câu hỏi theo từng `QuizSession` (`shuffleQuestions` bằng Fisher–Yates), tính `versionId` theo thứ tự gốc UUID v7 và bảo toàn lịch sử chấm điểm. |

### 4.2 Hạn chế đã biết & Lộ trình Mở rộng Phase 2 (dùng cho Chương Kết luận)

1. **Hạ tầng & Vận hành Production (`GAP-04`, `GAP-09`, `GAP-11`, `GAP-12`, `GAP-17`):** Bổ sung `trust proxy` phía sau Nginx và biến `ENABLE_SWAGGER`; đo tải thực tế 150 người dùng đồng thời (`k6`) cùng diễn tập backup/restore; chuyển lưu trữ PDF sang Object Storage (Azure Blob / S3) có mã hóa at-rest và signed URL; bổ sung tích hợp kiểm thử SMTP thật cho nhắc hạn.
2. **Tích hợp HRM Production & Hàng đợi nền (`GAP-05`):** Thay Mock HRM bằng adapter kết nối HRM thật kèm hàng đợi BullMQ trên Redis (retry backoff, dead-letter queue và fallback cache khi hệ thống HRM gián đoạn).
3. **Mở rộng Tính năng Giá trị cao cho Doanh nghiệp:**
   - **AI Quiz Generator cho Giảng viên:** Tận dụng sẵn `DocumentChunk` (674 đoạn) và Gemini để sinh câu hỏi trắc nghiệm nháp kèm giải thích theo bài học cho giảng viên duyệt trước khi lưu.
   - **Đề xuất & Giao nhanh khóa học từ Skill Gap:** Nối trực tiếp các kỹ năng `GAP` trên Ma trận năng lực sang gợi ý khóa học bù lỗ hổng cho học viên và nút giao nhanh cho HR.
   - **Chứng chỉ hoàn thành khóa học / lộ trình (PDF + mã xác thực công khai)** và **Khảo sát đánh giá chất lượng khóa học (CSAT)** sau khi hoàn tất.
   - **Ngân hàng câu hỏi độc lập (Question Pool) & đa dạng loại câu hỏi (`GAP-16`, `ST-03`):** Rút ngẫu nhiên `N` câu theo kỹ năng/độ khó, hỗ trợ trộn phương án (`shuffleOptions`), câu nhiều đáp án đúng và tự luận ngắn.
   - **SSO Doanh nghiệp (OIDC / Microsoft Entra ID / Google Workspace)** và luồng tự đặt lại mật khẩu qua email.
