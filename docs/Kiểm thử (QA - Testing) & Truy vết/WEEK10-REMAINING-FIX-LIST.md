# Danh Sách Công Việc Cần Sửa & Hoàn Thiện Còn Lại — Tuần 10

- **Ngày đối chiếu:** `01/01/2027`
- **Cơ sở mã nguồn:** nhánh `develop` sau **PR #124** (`5ac7018`, bổ sung trộn câu hỏi Quiz `shuffleQuestions`, ẩn câu hỏi trước khi mở phiên cho `EMPLOYEE` và khóa lạc quan `expected` trên `PUT /quizzes/:id`; PR #121 đã deploy Azure Staging run `52883308646`; PR #119 đã đóng theo Hướng B)
- **Trạng thái CI/CD (`01/01/2027`):** `FIX-02` → `FIX-10` đã **MERGED vào `develop` và live trên Azure Staging** (`https://novatech-lms.duckdns.org`); CI xanh toàn phần (`next build`, `oxlint`, `eslint`, **`269/269` Jest Unit Tests** / 17 suites, **`27` API E2E**, **`26` UI Smoke**); dữ liệu Staging giữ nguyên mốc **20 khóa thật / 380 câu hỏi + AI Tutor RAG `43/43` bài (`674` đoạn)**. Còn `FIX-11..13` (Cross-UAT trên Staging, deploy & smoke-test nhanh PR #124, và Báo cáo Tuần 10).
- **Mốc hoàn thành:** Trước **Code Freeze ngày `04/01/2027`** (chốt kiểm thử & báo cáo ngày `03/01/2027`).
- **Tài liệu liên quan:**
  - [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md) — Bảng 122 mục kiểm thử UI/UX (`120/122` đã kiểm: `114 PASS` · `6 FAIL/Chờ verify` · `2 chưa chạy thủ công` gồm `UI-R07-11`, `UI-R13-09`).
  - [CONTENT-BANK-DATA-PLAN.md](../Kỹ%20thuật,%20Kiến%20trúc%20&%20Hiện%20trạng/CONTENT-BANK-DATA-PLAN.md) — Quy chuẩn Content Bank 20 khóa thật.

---

## 1. Bảng Tổng Hợp 13 Hạng Mục Cần Xử Lý

| Mã | Mức độ | Hạng mục / Mã lỗi liên quan | Phụ trách chính | Phối hợp / Verify | Trạng thái hiện tại |
| :--- | :---: | :--- | :--- | :--- | :--- |
| `FIX-01` | **P0** | Xử lý PR #119 (5 file Quiz React) & đồng bộ số lượng câu hỏi Content Bank | Thanh Trọng (SV03) | Đức Huy (review), Ngọc Trâm (đối soát) | **Closed (Chốt Hướng B — giữ mốc `380` câu đang chạy ổn định trên Staging, đóng PR #119 để tránh reset lại `674` đoạn AI RAG)** |
| `FIX-02` | **P0** | Chốt `reset_seed_data` trên Staging, đồng bộ lộ trình mặc định HRM (`lp-frs-01`) & xác nhận nạp 20 khóa + AI RAG trên Azure Staging | Quang Hưng (SV02) | Minh Tân (SV05 — Ops/CD) | **Staging ĐÃ NẠP XONG mốc 380 câu (Tân xác nhận 31/12):** 20 khóa, 40 HP, 64 bài (20 PDF `6.4 MB`), 28 Quiz/380 câu, 13 lộ trình, 150 HV/4 phòng ban, 936 lượt thi, 363 điểm năng lực, AI RAG `43/43` bài (`674` đoạn), `0` lỗi console. Code `cd.yml` + fallback `lp-frs-01` đã sửa local. |
| `FIX-03` | **P1** | `BUG-UI-08` — Sửa gốc `positionSummary` ở Backend (`/competency`) & gỡ workaround FE | Quang Hưng (SV02 — BE) | Thanh Trọng (FE), Ngọc Trâm (verify) | **Fixed in Code** (BE + Excel `MT-037` + 2 unit tests + gỡ workaround FE + mock UI Smoke; chờ verify Staging) |
| `FIX-04` | **P1** | `BUG-UI-02` — Sửa dòng đếm phụ & `syncTargets` dùng `prunedSelectedCodes` (`/hrm` Tab 1) | Thanh Trọng (SV03) | Đức Huy (verify) | **Closed (`31/12` — Đức Huy verify PASS trên Azure Staging)** |
| `FIX-05` | **P1** | `BUG-UI-07` & `BUG-UI-06` — Bổ sung đủ thanh sticky mobile `< 1024px` & `scroll-mt-28` (`/quizzes/[id]`) | Thanh Trọng (SV03) | Ngọc Trâm (verify) | **Fixed in Code** (đủ timer, số câu đã làm, lưới câu hỏi, nút Nộp bài + `scroll-mt-28`; chờ verify Staging) |
| `FIX-06` | **P1** | `BUG-UI-10` — Đổi ô nhập phương án trả lời sang `Textarea` nhiều dòng (`QuizManagerPanel`) | Thanh Trọng (SV03) | Ngọc Trâm (verify) | **Fixed in Code** (chờ verify Staging) |
| `FIX-07` | **P1** | `BUG-UI-03` & `UI-RISK-07` — Debounce 250ms, bỏ lọc cục bộ thừa & sửa placeholder (`/hrm` Tab 3, `/enrollments`) | Thanh Trọng (SV03) | Đức Huy (`/hrm`), Minh Tân (`/enrollments`) | **Closed (`31/12` — Đức Huy verify PASS `BUG-UI-03` `/hrm` Tab 3 & Minh Tân verify PASS `UI-RISK-07` `/enrollments` trên Azure Staging)** |
| `FIX-08` | **P1** | `UI-R09-04` — Bổ sung tiêu đề `<h1>` trên `/progress` | Thanh Trọng (SV03) | Minh Tân (verify) | **Closed (`31/12` — Minh Tân verify PASS `UI-R09-04` trên Azure Staging)** |
| `FIX-09` | **P1** | `UI-R12-04` & `UI-R13-04` — Khóa nút chống bấm lặp (Xuất bản/Ẩn nháp ở `/courses`, xóa học phần/bài giảng ở Builder) | Thanh Trọng (SV03) | Minh Tân (verify) | **Closed (`31/12` — Minh Tân verify PASS `UI-R12-04` `/courses` & `UI-R13-04` Builder trên Azure Staging)** |
| `FIX-10` | **P1** | `UI-RISK-05` — Bọc `overflow-x-auto` cho bảng lịch sử thi ở `/courses/[id]` | Thanh Trọng (SV03) | Minh Tân (verify) | **Closed (`31/12` — Minh Tân verify PASS `UI-RISK-05` `/courses/[id]` trên Azure Staging)** |
| `FIX-11` | **P1** | Hoàn tất 2 mục kiểm thử thủ công còn trống (`UI-R07-11`, `UI-R13-09`; đã chốt `UI-R13-08` PASS) | Ngọc Trâm (SV04) | Đức Huy (tổng hợp) | 2/122 mục chưa chạy (đã bổ sung 2 dòng lên Google Docs) |
| `FIX-12` | **P1** | Kiểm thử chéo (Cross-UAT) trên Azure Staging đóng sạch `BUG-UI-02..10` và nhóm P1 | Ngọc Trâm, Đức Huy, Minh Tân | Cả nhóm | **In Progress (`31/12` — Đức Huy đóng `BUG-UI-02/03`; Minh Tân đóng `5/5` nhóm P1; còn Ngọc Trâm verify `BUG-UI-06..10` & chờ >15 TB cho `BUG-UI-04`)** |
| `FIX-13` | **P1** | Cập nhật `UI-UX-TEST-PLAN.md` (`122/122 PASS`, `0` bug mở) & hoàn thiện `Báo cáo tuần 10.md` | Đức Huy (SV01) | Minh Tân (chốt cổng CI) | Mốc hoàn thành Chủ nhật `03/01/2027` |

*(Nhóm P2 như ẩn/hiện mật khẩu ở `/change-password`, `/profile` (`UI-RISK-10`) và kiểm tra file Excel > 5MB phía client (`UI-RISK-09`) chỉ thực hiện sau khi đóng toàn bộ 13 mục trên.)*

---

## 2. Checklist Giao Việc Chi Tiết Theo Từng Thành Viên

### SV02 — Quang Hưng (Backend / AI)

- [x] **`FIX-02` (P0) — Chốt kịch bản nạp Content Bank Staging & lộ trình mặc định HRM:** *(Đã sửa `.github/workflows/cd.yml`, `staging-demo-runbook.md`, bổ sung tie-breaker `{ code: 'asc' }` cho `lp-frs-01` + unit test; còn bước chạy thực tế trên Azure Staging sau khi merge)*
  - Phối hợp Minh Tân chốt phương án `seed.ts` (giữ nhẹ cho CI E2E) và `import-training-data.ts` (dữ liệu 20 khóa thật + AI RAG cho Staging), cập nhật `.github/workflows/cd.yml` (dòng 102–106) để thao tác `reset_seed_data` không ghi đè ngược dữ liệu giả lập cũ lên Staging.
  - Chuẩn hóa lộ trình mặc định HRM: cập nhật `backend/src/hrm/hrm.service.ts` (dòng 84 và 925–977) trả về `matchedPath.code` thay vì hardcode `'path-onboarding-java-30days'`, đồng thời rà soát fallback `'path-fresher-java'` trong `backend/src/config/env.validation.ts` (dòng 30) và `backend/src/enrollments/enrollments.service.ts` (dòng 166) sang `lp-frs-01` (đảm bảo không phá vỡ Unit/E2E tests đang chạy trên CI).
  - Chạy `import-training-data.ts` (`--confirm-reset` / `--ai-only`) trên Azure Staging cùng Minh Tân, xác nhận 20/20 khóa, 4 cột kỹ năng Ma trận năng lực và AI Tutor trích dẫn đúng trên cả 4 mảng.
- [x] **`FIX-03` (P1) — Fix gốc `BUG-UI-08` trong `competency.service.ts`:** *(Đã sửa `competency.service.ts`, `reports.service.ts` giữ đúng `MT-037` + 2 unit tests PASS)*
  - Vị trí: `backend/src/competency/competency.service.ts` (dòng 223–290).
  - Yêu cầu: Trong `getCompetencyMatrix`, truy vấn danh sách nhân sự theo `trainerId`, `departmentId`, `learningPathId` (chưa lọc `query.position`), tính `positionSummary = this.aggregateByFivePositions(allEmployees)`, sau đó mới lọc `employees` theo `query.position` để trả về bảng.
  - Giữ nguyên logic xuất Excel (`exportCompetencyMatrix`) tổng hợp theo danh sách sau lọc (`MT-037`).
  - Bổ sung Unit Test trong `backend/src/competency/competency.service.spec.ts` cho trường hợp lọc đồng thời `position` + `departmentId`.

### SV03 — Thanh Trọng (Frontend / UI & Content Bank React)

- [x] **`FIX-01` (P0) — Chốt xử lý PR #119 (Quiz React L1–L4):** *(Đã chốt Hướng B ngày `31/12/2026`: giữ nguyên bộ Content Bank `380` câu đã nạp hoàn chỉnh + `43/43` bài AI Tutor RAG (`674` đoạn) trên Azure Staging, đóng PR #119 để không phải reset lại chỉ mục AI RAG trước Code Freeze)*
  - Kiểm tra lại cả 6 đề Quiz của mảng `03-react/` (bao gồm `REA-L2-01/HP2_quiz_REA-L2-01.xlsx` hiện chưa có trong PR #119).
  - Cập nhật đồng bộ số câu hỏi (`quizQuestionCount`) và thời gian (`timeLimitMin`) trong `backend/prisma/content-bank/00-master-metadata/LMS_Content_Master.xlsx`, tổng số câu kỳ vọng trong `backend/prisma/import-training-data.ts` (dòng 263, hiện là `380`), và bảng trạng thái mảng `03-react/` trong `backend/prisma/content-bank/README.md`.
  - Xác minh bằng `npx tsx prisma/import-training-data.ts --check` đạt 0 lỗi trước khi merge.
- [x] **`FIX-04` (P1) — Fix triệt để `BUG-UI-02` (`/hrm` Tab 1):** *(Đã thay bằng `prunedSelectedCodes` trên dòng đếm phụ, nút header, `syncTargets` và `syncScope`)*
  - Vị trí: `frontend/src/app/(portal)/hrm/page.tsx` (dòng 225–234 và 410–421).
  - Yêu cầu: Thay `selectedCodes` bằng `prunedSelectedCodes` tại dòng đếm phụ dưới bảng (`Đã chọn X nhân sự`), `syncTargets` và `syncScope` để khi đổi bộ lọc sang `"Đã nghỉ việc"`, bộ đếm phụ khớp hoàn toàn với nút tiêu đề.
- [x] **`FIX-05` (P1) — Hoàn thiện `BUG-UI-07` & `BUG-UI-06` (`/quizzes/[id]`):** *(Đã bổ sung đủ 4 thành phần sticky mobile + bảng lưới câu hỏi thu gọn + `scroll-mt-28 lg:scroll-mt-24`)*
  - Vị trí: `frontend/src/app/(portal)/quizzes/[id]/page.tsx` (dòng 409–445).
  - Yêu cầu: Mở rộng thanh sticky `lg:hidden` trên màn hình `< 1024px` hiển thị đủ 4 thành phần gọn: đồng hồ đếm ngược, số câu đã làm (`X/Y`), nút mở lưới câu hỏi và nút `Nộp bài` (giữ nguyên bố cục 2 cột trên desktop). Đổi lớp cuộn thẻ `#q-{id}` sang `scroll-mt-28 lg:scroll-mt-24`.
- [x] **`FIX-06` (P1) — Hoàn thiện `BUG-UI-10` (`QuizManagerPanel`):** *(Đã đổi sang `<textarea rows={2}>` và căn `items-start`)*
  - Vị trí: `frontend/src/components/features/quiz-manager-panel.tsx` (dòng 800–840).
  - Yêu cầu: Đổi ô nhập nội dung phương án trong Drawer từ `<input type="text">` sang `<textarea rows={2} ... />` hỗ trợ nhiều dòng (căn `items-start` cho radio và nút xóa phương án).
- [x] **`FIX-07` (P1) — Tinh chỉnh `BUG-UI-03` & `UI-RISK-07` (Debounce & dọn lọc thừa):** *(Đã thêm debounce `250ms`, gỡ `filteredTableRows`, sửa placeholder và cập nhật mock UI Smoke)*
  - Vị trí: `frontend/src/app/(portal)/hrm/page.tsx` (dòng 173–184, 657) và `frontend/src/app/(portal)/enrollments/page.tsx` (dòng 895–968, 1605–1610).
  - Yêu cầu: Thêm debounce `250ms` khi nhập từ khóa tìm kiếm, gỡ bộ lọc client `filteredTableRows` dư thừa ở `/enrollments`, và bỏ cụm `"trong trang"` khỏi placeholder của cả hai ô tìm kiếm.
- [x] **`FIX-08` (P1) — `UI-R09-04` (`/progress`):** *(Đã thêm `<h1>Tiến độ học tập</h1>`)*
  - Vị trí: `frontend/src/app/(portal)/progress/page.tsx` (dòng 430–438).
  - Yêu cầu: Thêm tiêu đề `<h1>Tiến độ học tập</h1>` (hoặc `PageHeader`) ở đầu trang khi dữ liệu đã tải xong để đồng bộ với `/my-learning`.
- [x] **`FIX-09` (P1) — `UI-R12-04` & `UI-R13-04` (Chống bấm lặp):** *(Đã thêm `togglingCourseId`, `deletingModule`, `deletingLesson`)*
  - Vị trí: `frontend/src/app/(portal)/courses/page.tsx` (dòng 121–137, 247–255) và `frontend/src/app/(portal)/courses/[id]/builder/page.tsx` (dòng 340–355, 561–576, 1561–1577).
  - Yêu cầu: Thêm state `togglingCourseId` khóa nút Xuất bản/Ẩn nháp khi đang gọi API; thêm state `deletingModule` và `deletingLesson` truyền vào prop `loading` của 2 `ConfirmDialog` xóa học phần và xóa bài giảng.
- [x] **`FIX-10` (P1) — `UI-RISK-05` (`/courses/[id]`):** *(Đã bọc `<div className="overflow-x-auto">` quanh bảng lịch sử thi)*
  - Vị trí: `frontend/src/app/(portal)/courses/[id]/page.tsx` (dòng 981–1052).
  - Yêu cầu: Bọc `<div className="overflow-x-auto">` quanh bảng lịch sử làm bài kiểm tra, xác nhận không tràn ngang hoặc ép cột trên `375px` và `768px`.
- [x] **Gỡ workaround `BUG-UI-08` sau khi Hưng merge `FIX-03`:** *(Đã gỡ `basePositionSummary` ở `competency/page.tsx` và đồng bộ mock `ui-ux-smoke.spec.ts`)*
  - Vị trí: `frontend/src/app/(portal)/competency/page.tsx` (dòng 47–169).
  - Yêu cầu: Xóa state tạm `basePositionSummary`, dùng trực tiếp `matrixData?.positionSummary` từ API đã sửa gốc.

### SV04 — Ngọc Trâm (Assessment / Tester)

- [x] **`FIX-01` (P0) — Đối soát 4 khóa React theo mốc chốt `380` câu:** *(Đã đóng theo Hướng B ngày `31/12/2026` — giữ nguyên mốc `380` câu đã nạp hoàn chỉnh + `43/43` bài AI Tutor RAG trên Azure Staging, đóng PR #119)*
- [ ] **`FIX-11` (P1) — Chạy nốt 2 mục kiểm thử thủ công còn trống trên Azure Staging** *(đã bổ sung 2 dòng lên tab Google Docs; riêng `UI-R13-08` đã đồng bộ `PASS` ở PR #126 vì Backend chặn sớm `404`)*:
  - `UI-R07-11`: Nhãn `"Hết giờ"` (`EXPIRED`) & badge `"Đề xxxxxxxx"` trong bảng lịch sử làm bài trên `/courses/[id]`.
  - `UI-R13-09`: Modal `"Phiên bản"` (`QuizHistory`) và khóa nút `"Xóa đề"` trên `/courses/[id]/builder` *(mở đề đã có ít nhất 1 lượt thi)*.
- [ ] **`FIX-12` (P1) — Kiểm thử chéo đóng 5 lỗi UI mảng Quiz, Studio & Năng lực (kèm smoke-test PR #124):**
  - Xác nhận PASS trên `https://novatech-lms.duckdns.org` cho `BUG-UI-06`, `BUG-UI-07`, `BUG-UI-08`, `BUG-UI-09`, `BUG-UI-10` sau khi các PR sửa lỗi được deploy, đồng thời kiểm tra nhanh công tắc `"Trộn thứ tự câu hỏi"` (`shuffleQuestions`) & xung đột `409` trên `QuizManagerPanel` (PR #124).

### SV05 — Minh Tân (QA / DevOps)

- [x] **`FIX-02` (P0) — Phối hợp vận hành nạp Content Bank 20 khóa + AI RAG trên Azure Staging:** *(Minh Tân đã xác nhận nạp xong trên Azure Staging ngày `31/12/2026` ở mốc `380` câu: 20 khóa, 40 HP, 64 bài / 20 PDF `6.4 MB`, 28 Quiz / `380` câu, 13 lộ trình, 150 HV / 4 phòng ban, 936 lượt thi, 363 điểm năng lực, AI Tutor RAG `43/43` bài / `674` đoạn có trích dẫn chuẩn, `0` lỗi console. Đồng thời đã cập nhật `.github/workflows/cd.yml` tách tùy chọn `import_content_bank` / `sync_ai_rag_only`.)*
  - Rà soát và cập nhật bước `reset_seed_data` trong `.github/workflows/cd.yml` (dòng 102–106) thống nhất với Hưng để tránh ghi đè dữ liệu giả lập cũ lên Staging.
  - Chạy và xác nhận dung lượng thư mục `uploads/` không phình khi chạy nạp lại trên Azure VM; lưu bằng chứng trạng thái Staging ổn định (20 khóa, 13 lộ trình, 4 kỹ năng, AI Tutor RAG hoạt động).
- [x] **`FIX-12` (P1) — Kiểm thử chéo nhóm tối ưu P1:** *(Minh Tân đã verify **5/5 PASS** trên Azure Staging ngày `31/12/2026` tại nhánh `develop @ 5ac7018`: `UI-RISK-05` bảng lịch sử thi `/courses/[id]` bọc `overflow-x-auto` `0px` tràn ngang ở `375px`/`768px`/`1440px`; `UI-RISK-07` tìm kiếm server-side debounce `250ms` xuyên trang + escape wildcard ở `/enrollments`; `UI-R09-04` `<h1>Tiến độ học tập</h1>` + xử lý HTTP `500` sạch `unhandledrejection` ở `/progress`; `UI-R12-04` chống bấm lặp Xuất bản/Ẩn nháp + `ConfirmDialog` xóa ở `/courses`; `UI-R13-04` validate `"Lưu và thêm bài tiếp"` + `loading` chống bấm lặp `ConfirmDialog` xóa bài giảng/học phần ở Builder; đã dọn sạch dữ liệu `[W10]`.)*
  - Verify PASS trên Azure Staging cho `UI-RISK-05`, `UI-RISK-07`, `UI-R09-04`, `UI-R12-04`, `UI-R13-04` sau khi Trọng gộp PR.
- [ ] **Chốt cổng CI cuối tuần (03/01):**
  - Đảm bảo nhánh `develop` xanh 100%: `0` lỗi ESLint/Build, `269+` Unit Tests, `27` API E2E, `26+` UI Smoke (và xác nhận deploy PR #124 lên Azure Staging).

### SV01 — Đức Huy (BA / Lead)

- [x] **`FIX-01` (P0) — Chốt phương án xử lý PR #119:** Đã chốt Hướng B ngày `31/12/2026` (giữ mốc `380` câu + AI RAG trên Staging, đóng PR #119).
- [x] **Review & gộp PR cho `FIX-02` đến `FIX-10`:** Đã gộp PR #121 (`e501018`) lên `develop` và dọn sạch 48 tệp trùng lặp cục bộ trên máy Mac (xác minh `oxlint` 0 lỗi, `tsc` 0 lỗi, `265/265` Jest tests PASS).
- [x] **Soạn bộ 4 ADR kiến trúc tại `docs/adr/`** (`001`..`004` + `README.md`) và **đồng bộ `PROJECT-GAPS.md`** (đóng `GAP-07`, `GAP-08`, cập nhật mốc `380` câu & `265` unit tests).
- [x] **`FIX-12` (phần Đức Huy) — Kiểm thử chéo trên Azure Staging (`31/12`):** Đã verify **PASS** và đóng `BUG-UI-02` (`/hrm` Tab 1) và `BUG-UI-03` (`/hrm` Tab 3); `BUG-UI-04` (`/notifications` Employee) đã xác minh có thanh phân trang trong code (`notifications/page.tsx:318-341`), đang chờ tài khoản Employee trên Staging có >15 thông báo để verify chuyển trang thực tế.
- [ ] **`FIX-13` (P1) — Tổng hợp kết quả `FIX-11`/`FIX-12` từ Trâm & Tân để chốt `UI-UX-TEST-PLAN.md` (`122/122 PASS`, `0` bug mở) và hoàn thiện `docs/Tiến độ tuần/Báo cáo tuần 10.md`** trước mốc Code Freeze `04/01/2027`.

---

## 3. Tiêu Chí Nghiệm Thu Trước Code Freeze (`04/01/2027`)

1. **Dữ liệu & Staging:** `20/20` khóa Content Bank thật (đủ 4 mảng kỹ năng) và chỉ mục AI Tutor RAG chạy ổn định trên `https://novatech-lms.duckdns.org`, không trùng dữ liệu khi chạy lại.
2. **Chất lượng giao diện & API:** `0` lỗi mở (`BUG-UI-01..10` đều đã verify PASS bởi người không viết code); `122/122` mục trong `UI-UX-TEST-PLAN.md` có kết quả xác minh.
3. **Cổng tự động hóa CI/CD:** GitHub Actions xanh 100% (`Frontend Lint/Build`, `Backend Lint/Build`, `269+` Jest Unit Tests, `27` Playwright API E2E, `26+` Playwright UI Smoke) và `PR` tồn đọng trên nhánh `develop` bằng `0`.
