# Báo Cáo Tổng Hợp Kiểm Thử & Đảm Bảo Chất Lượng (QA Summary Report)

- **Dự án:** Corporate LMS — NovaTech Solutions (`DT02`)
- **Mốc tổng hợp:** `02/01/2027` · nhánh `develop` sau **PR #101–#131** (commit `9489640`)
- **Môi trường kiểm chứng:** GitHub Actions CI + Azure VM Staging (`https://novatech-lms.duckdns.org`, `Standard_B2ls_v2` 2 vCPU / 4 GiB RAM)
- **Mục đích:** Điểm tổng hợp duy nhất toàn bộ số liệu kiểm thử tự động, kiểm thử thủ công, chịu tải, khôi phục dữ liệu và vòng đời lỗi để trích dẫn trực tiếp vào Chương Kiểm thử của Báo cáo Tổng kết và hồ sơ nghiệm thu v1.0.0.

---

## 1. Bảng tổng hợp kết quả theo từng tầng kiểm thử

| Tầng kiểm thử | Công cụ / Nguồn | Quy mô thực tế (`9489640`) | Kết quả | Tài liệu chi tiết |
| :--- | :--- | :--- | :---: | :--- |
| **Tầng 1 — Backend Unit Tests** | Jest ESM (`backend/src/**/*.spec.ts`) | **17 suites / 279 tests** *(tăng +10 ca ở PR #129 trong `common.spec.ts`)* | **279/279 PASS** (`100%`) | [TEST-CASE-CATALOG.md](./TEST-CASE-CATALOG.md) |
| **Tầng 1b — NestJS Supertest E2E** | Jest + Supertest (`backend/test/app.e2e-spec.ts`) | **1 suite / 4 tests** *(chạy cục bộ, tách ngoài CI)* | **4/4** (đã cập nhật PR #129) | `backend/test/app.e2e-spec.ts` |
| **Tầng 2 — Playwright API E2E** | Playwright (`e2e/tests/*.spec.ts`, chạy trên CI) | **7 files / 27 runtime tests** *(gồm `TC19–TC26` đóng `GAP-07`/`GAP-08`)* | **27/27 PASS** (`100%`) | [TEST-CASE-CATALOG.md](./TEST-CASE-CATALOG.md) |
| **Tầng 3 — Playwright UI Smoke E2E** | Playwright (`e2e/ui-tests/*.spec.ts`, chạy trên CI) | **5 files / 26 runtime tests** *(23 khai báo tĩnh, kiểm `1440px` & `375px`)* | **26/26 PASS** (`100%`) | [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md) |
| **Tầng 4 — Static Analysis & Build** | `oxlint`, Frontend ESLint (strict), `nest build`, `next build`, Docker config check | Toàn bộ Backend (91 APIs) & Frontend (20 routes) | **0 lỗi** trên CI | [ci.yml](../../.github/workflows/ci.yml) |
| **Tầng 5 — Kiểm thử chức năng thủ công** | Bộ 44 kịch bản 4 vai trò (`MT-001`–`MT-044`) | **44 kịch bản** (UAT chéo 4 thành viên) | **44/44 PASS** (`100%`) | [MANUAL-TEST-CASE-SUITE.md](./MANUAL-TEST-CASE-SUITE.md), [full-44-manual-test-results.md](../archive/full-44-manual-test-results.md) |
| **Tầng 6 — Kiểm thử UI/UX theo Route** | Checklist 20 routes + Global Shell (`UI-SYS` & `UI-R01..R20`) | **122 hạng mục** (`1440px`, `1280px`, `768px`, `375px`) | **121/122 PASS** (`99.2%`, 1 mục chờ dữ liệu >15 TB) | [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md) |
| **Tầng 7 — Chịu tải (`NFR-011`)** | Grafana `k6 v2.4.0` (`e2e/load-test/lms-150vu.js`) | **150 VU đồng thời**, 15 endpoints, `2m30s` trên Azure Staging | **PASS** (`16,113` req, `0.00%` lỗi, `p95 = 809.76 ms`) | [LOAD-TEST-150VU-REPORT.md](./LOAD-TEST-150VU-REPORT.md) |
| **Tầng 8 — Diễn tập Sao lưu/Khôi phục (`GAP-04`)** | `pg_dump -Fc` + `tar` volume `staging_uploads` + `pg_restore` | Toàn bộ 24 bảng (kiểm đếm 11 bảng chính + 675 vector) & 20 PDF (`6.4 MB`) | **PASS** (Data Restore RTO **`2.00s`**, khớp `100%`) | [staging-demo-runbook.md](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/staging-demo-runbook.md) |

---

## 2. Độ phủ yêu cầu nghiệp vụ và dữ liệu kiểm thử

- **Truy vết yêu cầu (RTM):** Toàn bộ **45 FR (`FR-001`–`FR-082`)**, **12 NFR (`NFR-001`–`NFR-012`)**, **15 Use Cases (`UC-01`–`UC-15`)** và **34 Business Rules (`BRC-01`–`BRC-34`)** đều đã ánh xạ tới test case cụ thể trong [TRACEABILITY-MATRIX.md](./TRACEABILITY-MATRIX.md).
- **Dữ liệu kiểm thử tách 2 môi trường:**
  - **CI tự động (`backend/prisma/seed.ts`):** 100 tài khoản, 20 khóa học mẫu, 5 lộ trình, 230 câu hỏi — đảm bảo pipeline CI chạy nhanh và lặp lại ổn định.
  - **Azure Staging (`backend/prisma/import-training-data.ts`):** 150 học viên thuộc 4 phòng ban, 20 khóa học thật, 40 học phần, 64 bài giảng (21 Video, 23 Markdown, 20 PDF `6.4 MB`), 28 đề Quiz / 380 câu hỏi, 13 lộ trình, 936 lượt thi, 363 điểm năng lực và AI Tutor RAG đã đánh chỉ mục 43/43 bài (674–675 đoạn `pgvector`).

---

## 3. Tổng hợp vòng đời Defect (Đóng lỗi)

| Đợt kiểm thử | Nhóm mã lỗi | Tổng phát hiện | Đã đóng (`Closed`) | Còn mở / Ngoại lệ | Ghi chú xử lý |
| :--- | :--- | :---: | :---: | :---: | :--- |
| Đợt 44 ca chức năng (Tuần 7–9) | `BUG-FE-01..04`, `BUG-BE-02..03`, `BUG-OPS-01..02` | 8 | **8** | 0 | Đã đóng sạch qua PR #68, #69, #71 và xác minh độc lập tại PR #100 (`full-44-manual-test-results.md`). |
| Đợt UI/UX 122 mục (Tuần 8–10) | `BUG-UI-01..10` | 10 | **9** | **1** | Đã đóng `BUG-UI-01` & `05` (PR #94), `BUG-UI-02` & `03` (31/12), `BUG-UI-06..10` (PR #130). Duy nhất **`BUG-UI-04`** (`UI-R10-04` phân trang `/notifications` nhánh `EMPLOYEE`) đã sửa xong code (PR #117), chờ tạo >15 thông báo mẫu để verify chuyển trang trên Staging. |
| Nhóm tối ưu P1 (Tuần 10) | `UI-RISK-05`, `UI-RISK-07`, `UI-R09-04`, `UI-R12-04`, `UI-R13-04` | 5 | **5** | 0 | Đã sửa tại PR #117–#121 và Minh Tân xác minh **5/5 PASS** trên Azure Staging ngày `31/12/2026` (PR #125). |
| **Tổng cộng** | | **23** | **22** | **1** | **Tỷ lệ đóng lỗi: `95.7%` (0 lỗi Critical/Blocker/Major mở trên mã nguồn).** |

---

## 4. Giới hạn đã biết và hạng mục ngoài phạm vi MVP v1.0

1. **`BUG-UI-04` (`UI-R10-04`):** Đã hoàn thiện thanh phân trang trong mã nguồn (`frontend/src/app/(portal)/notifications/page.tsx:318-341`), trạng thái rỗng trên Staging sạch lỗi; cần sinh >15 thông báo mẫu cho tài khoản `EMPLOYEE` để hoàn tất xác minh chuyển trang đạt `122/122` trước Code Freeze `04/01/2027`.
2. **AI Tutor RAG (`GAP-19`, `DEC-MVP-01`):** Đã có 32 Jest unit tests, 2 Playwright UI E2E chạy trên CI và xác minh trực tiếp trên Azure Staging với `GEMINI_API_KEY` thật, nhưng giữ tách riêng ngoài bộ 44 ca UAT chức năng MVP đợt đầu.
3. **Các kiểm thử dành cho giai đoạn Production (Phase 2):** Tích hợp SMTP thật cho cron nhắc hạn (`GAP-09`), tích hợp HRM thật (`GAP-05`), mã hóa tệp PDF at-rest (`GAP-17`), chính sách vòng đời dữ liệu (`GAP-12`), unit/component test riêng cho Frontend (`GAP-13`), và sửa 2 điểm kỹ thuật nhỏ ghi nhận tại `GAP-03` (`GET /reports/quiz-scores` chưa lọc `department`/`position`, `AllExceptionsFilter` ghi đè payload `503` của `GET /health`).

---

## 5. Khung Biên bản Nghiệm thu UAT (Sẵn sàng ký xác nhận Tuần 11)

- **Phiên bản đề xuất gắn tag:** `v1.0.0` (sau Code Freeze `04/01/2027`, từ nhánh `develop @ 9489640+`)
- **Điều kiện nghiệm thu:** CI xanh 100%, 0 lỗi Critical/Blocker mở, 44/44 MT PASS, 121–122/122 UI/UX PASS, `k6` 150 VU PASS và Backup/Restore RTO `2.00s`.

| Vai trò / Phạm vi nghiệm thu | Người thực hiện chính | Người UAT chéo | Trạng thái xác nhận | Ngày ký |
| :--- | :--- | :--- | :---: | :---: |
| Auth, RBAC, Dashboard, Reports, Audit Logs | Đức Huy (`SV01`) | Thanh Trọng / Minh Tân | Đạt (`[ ] Ký chốt v1.0.0`) | `.../.../2027` |
| Quiz, Phiên bản đề, Ma trận Năng lực | Ngọc Trâm (`SV04`) | Minh Tân | Đạt (`[ ] Ký chốt v1.0.0`) | `.../.../2027` |
| Courses, Learning Paths, Enrollments, Progress, Mobile UI | Thanh Trọng (`SV03`) | Ngọc Trâm / Đức Huy | Đạt (`[ ] Ký chốt v1.0.0`) | `.../.../2027` |
| HRM, Notifications, CI/CD, Load Test 150 VU & Backup RTO | Minh Tân (`SV05`) | Đức Huy / Quang Hưng | Đạt (`[ ] Ký chốt v1.0.0`) | `.../.../2027` |
| Duyệt bàn giao kỹ thuật (Backend / AI / Kiến trúc) | Quang Hưng (`SV02`) | Đức Huy (`SV01`) | Đạt (`[ ] Ký chốt v1.0.0`) | `.../.../2027` |
