**KẾ HOẠCH XÂY DỰNG TEST CASE — CORPORATE LMS**

Dự án: Corporate LMS — NovaTech Solutions \| Cập nhật: 01/01/2027 (`develop` sau PR #101–#124 & deploy Azure Staging run `52883308646`)

Tài liệu liên quan:

- [TEST-CASE-CATALOG.md](./TEST-CASE-CATALOG.md) — 38 nhóm kịch bản (`LMS-TC-01`–`LMS-TC-38`), truy vết FR/UC/AC/BRC và bảng phân bổ 17 unit suites + 12 E2E suites (7 API + 5 UI Smoke).
- [MANUAL-TEST-CASE-SUITE.md](./MANUAL-TEST-CASE-SUITE.md) — 44 test case thủ công (`MT-001`–`MT-044`) có tiền điều kiện, bước thực hiện và expected result.
- [TRACEABILITY-MATRIX.md](./TRACEABILITY-MATRIX.md) — ma trận FR/NFR/UC/AC/BRC/API/test/evidence.
- [full-44-manual-test-results.md](./full-44-manual-test-results.md) — bảng tổng hợp kết quả chốt 44/44 test case chức năng PASS (Tuần 9).
- [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md) — kế hoạch kiểm thử UI/UX (122 mục) và trạng thái Cross-UAT đóng các bản sửa PR #117–#121.
- [other-members-bug-fix-list.md](./other-members-bug-fix-list.md) — hồ sơ đóng bug đợt 44 ca theo thành viên.

# **1. Mục tiêu**

Chuyển các yêu cầu chức năng, Use Case, Acceptance Criteria và Business Rules hiện có thành bộ test case **có thể thực thi và truy vết được**. Đây là kế hoạch tổ chức và kiểm soát chất lượng kiểm thử, không thay thế biên bản nghiệm thu chính thức của chủ sở hữu sản phẩm.

Nguồn đầu vào phục vụ xây dựng và đối chiếu bộ test case gồm:

- **SRS** ([SRS.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md)) — 45 yêu cầu chức năng (`FR-001`–`FR-082`, gồm `FR-008`) và 12 yêu cầu phi chức năng (`NFR-001`–`NFR-012`)
- **Use Cases** ([USE-CASES.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md)) — 15 luồng nghiệp vụ (`UC-01`–`UC-15`)
- **Acceptance Criteria** ([ACCEPTANCE-CRITERIA.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md))
- **Business Rules Catalog** ([BUSINESS-RULES-CATALOG.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-RULES-CATALOG.md)) — 33 quy tắc nghiệp vụ (`BRC-01`–`BRC-33`)
- **Traceability Matrix** ([TRACEABILITY-MATRIX.md](./TRACEABILITY-MATRIX.md))
- **Hiện trạng triển khai hệ thống** ([summaryHeThong.md](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/summaryHeThong.md))

# **2. Cách tổ chức bộ test case**

## **2.1 Định dạng một test case**

Mỗi test case phải được chuẩn hóa đầy đủ 11 trường thông tin sau để bảo đảm khả năng tái lập và truy vết:

| Trường | Nội dung |
| :---- | :---- |
| **Test Case ID** | Mã duy nhất, ví dụ `TC-AUTH-001`. |
| **Requirement/UC/AC** | Mã FR, UC, AC và BRC liên quan. |
| **Tên và mục tiêu** | Hành vi cần xác minh, viết ngắn và rõ. |
| **Mức ưu tiên** | P0 bắt buộc, P1 quan trọng, P2 trước production/theo scope. |
| **Loại kiểm thử** | Positive, negative, boundary, permission, integration, regression hoặc UAT. |
| **Tiền điều kiện** | Role, tài khoản, dữ liệu và trạng thái ban đầu. |
| **Bước thực hiện** | Các thao tác cụ thể, đủ để người khác lặp lại. |
| **Kết quả mong đợi** | Status/API response/UI/DB state cụ thể, không dùng mô tả mơ hồ như “hoạt động đúng”. |
| **Cách chạy** | Manual, Jest/Supertest, Playwright API hoặc Playwright browser. |
| **Kết quả thực tế** | Chỉ điền sau khi chạy: Pass, Fail, Blocked hoặc Not Run. |
| **Bằng chứng/Defect** | Report, log, ảnh hoặc ID lỗi; gắn với commit và môi trường. |

## **2.2 Quy ước mã**

- Dùng ID theo nhóm: `TC-AUTH-*`, `TC-RBAC-*`, `TC-CONTENT-*`, `TC-PATH-*`, `TC-ENROLL-*`, `TC-PROGRESS-*`, `TC-QUIZ-*`, `TC-NOTIF-*`, `TC-REPORT-*`, `TC-HRM-*`, `TC-FILE-*`, `TC-NFR-*`.
- Giữ nguyên các ID đang có: `TC01`–`TC10`, `TC15`–`TC26` (`week10-assignment-e2e.spec.ts` `TC19–TC21`, `week10-rbac-matrix.spec.ts` `TC22–TC26`) và `TC-HRM-01`–`04`; test case mới phải tham chiếu ID automation tương ứng, không đổi mã cũ hàng loạt. Hiện không có mã `TC11`–`TC14` trong repository; không xem nhóm `TC-HRM` là mã thay thế.
- Mỗi yêu cầu FR phải liên kết tới ít nhất một test case hoặc được đánh dấu rõ Not Testable/Needs Decision kèm lý do.
- `TEST-CASE-CATALOG.md` dùng mã `LMS-TC-01`–`LMS-TC-38` cho 38 nhóm kịch bản bao phủ FR/UC/NFR/BRC.
- `MANUAL-TEST-CASE-SUITE.md` dùng mã `MT-001`–`MT-044` cho 44 test case thủ công.
- Hai bộ mã bổ sung cho nhau: một kịch bản `LMS-TC` có thể được triển khai thành một hoặc nhiều test thủ công `MT` hoặc ca tự động hóa Jest/Playwright.

# **3. Phạm vi test case theo ưu tiên**

Phạm vi kiểm thử được phân bổ thành 9 nhóm chức năng/phi chức năng gắn trực tiếp với mức độ ưu tiên trước demo và trước production:

| Nhóm | Yêu cầu / Use Case | Nội dung cần kiểm thử | Ưu tiên |
| :---- | :---- | :---- | ----- |
| **Xác thực, tài khoản và phòng ban** | FR-001–008; UC-01–03 | Login sai/đúng, JWT `45m` + phiên refresh token 8 giờ (`auth_sessions`, cookie `lms_refresh`), đổi mật khẩu lần đầu, logout cô lập phiên, tài khoản bị khóa, CRUD user, quản trị danh mục phòng ban & điều chuyển nhân sự `Serializable` (`/users/departments*`, `FR-008`), **Nhật ký quản trị** 35 hành động / 6 nhóm (`/audit-logs`), lọc/phân trang, role access và truy cập sai scope. | **P0** |
| **Nội dung và file** | FR-010–016; UC-04 | Tạo/sửa/xóa mềm/publish course với 4 nhóm kỹ năng chuẩn `COURSE_SKILLS`, module, lesson; sắp xếp; upload `.md` UTF-8 `<= 1 MB`, chặn URL video ở bài PDF; file PDF hợp lệ/không hợp lệ/quá 20 MB; truy cập file khi chưa enroll/chưa mở khóa; chặn xóa quiz đã có lượt/phiên thi cho cả `ADMIN` và `TRAINER`. | **P0/P1** |
| **Path và enrollment** | FR-020–026; UC-06–08, UC-13 | Validation path, thứ tự course, giao cho người/nhóm, deadline theo giờ Việt Nam, duplicate, **gia hạn hàng loạt đa khóa/lộ trình** (`POST /enrollments/extend` kèm khóa lạc quan `previousDeadline` & rollback nguyên tử), hủy ghi danh lưu snapshot `UNENROLL`, khóa học xóa mềm giữ lịch sử báo cáo và onboarding Fresher. | **P0/P1** |
| **Học tập và unlock** | FR-030–033; UC-09 | Đánh dấu hoàn thành, công thức tiến độ thống nhất `requiredLessons(lessons, hasPublishedQuiz)`, trạng thái lesson/course/module locked/unlocked, thử truy cập trực tiếp qua API và các cấu hình strict order. | **P0** |
| **Quiz** | FR-040–045; UC-05, UC-10 | Cấu hình quiz/câu hỏi MCQ, tùy chọn trộn câu hỏi `shuffleQuestions` (mặc định bật, không tạo `versionId` mới), khóa lạc quan `expected` (`409`), xóa mềm câu hỏi, import Excel, ẩn danh sách câu hỏi trước phiên cho `EMPLOYEE` (`questionCount`, `questions: []`) & ẩn đáp án, phiên thi bền vững PostgreSQL `QuizSession` kèm `QuizSnapshot` & `versionId` (SHA-256 theo thứ tự biên soạn UUID v7), bắt buộc `attemptId` khi nộp, tra cứu `/quizzes/:id/versions*`, điểm dưới/bằng/trên ngưỡng, retake, max attempts, timeout `+15s` (`EXPIRED`), khôi phục sau F5 và gợi ý ôn tập. | **P0** |
| **Thông báo** | FR-050–052; UC-11 | Tạo/đọc thông báo, unread count, thông báo gia hạn `DEADLINE_REMINDER` và reset khóa nhắc cũ khi gia hạn, D-3/D-1/D-0, overdue, timezone, dedupe, scheduler và email lỗi/retry. | **P1** |
| **Dashboard và competency** | FR-060–064; UC-12 | **Tổng quan đào tạo** (`/dashboard`) theo role với bộ lọc Năm/Quý, 5 biểu đồ (`roster`, `monthlyAttempts`) & drill-down quá hạn sang `/enrollments` và gia hạn; điều hướng 3 nhóm PR #106 (`Đào tạo`, `Theo dõi và báo cáo`, `Quản trị hệ thống`); Ma trận năng lực cố định 4 nhóm `COURSE_SKILLS` bỏ `EXPIRED`; recalculate; lọc `year`/`quarter`/`course-options` và export Excel 5 bộ lọc. | **P1** |
| **Mock HRM** | FR-070–071; UC-13 | Auth API key/JWT, tạo/cập nhật/đổi cấp bậc/nghỉ việc, bảo vệ trạng thái khóa thủ công (`isActive: false`, không tự gán lộ trình), kiểm tra phòng ban thuộc `departments`, từ chối tài khoản xóa mềm (`FAILED`), duplicate, invalid payload, log và đối soát đào tạo. | **P1** |
| **Health và production NFR** | UC-14, NFR-009, NFR-011 | CI Gate (PR #105 strict FE lint + Playwright UI Smoke), healthcheck khi PostgreSQL/Redis lỗi; load 150 concurrent, backup/restore và browser/accessibility khi có ngưỡng được duyệt. | **P2** |

# **4. Thứ tự xây dựng và chạy cuốn chiếu**

Không chờ viết xong toàn bộ test case mới bắt đầu chạy. Mỗi lát chức năng đi theo vòng **viết tối thiểu → review nhanh → chạy → ghi lỗi → sửa/chạy lại**. Thứ tự ưu tiên theo hạn demo; không giả định ngày demo cụ thể.

| Đợt | Làm và chạy cuốn chiếu | Tiêu chí hoàn thành |
| :---- | :---- | :---- |
| **0 — Sẵn sàng demo** | Chuẩn bị môi trường/database test, seed tối thiểu, tài khoản 4 role; chốt các expected result P0. Test bị ảnh hưởng bởi quyết định chưa duyệt ghi Blocked — Needs Decision. | Có thể chạy smoke và tạo evidence trên môi trường demo; không dùng production data. |
| **1 — P0 trước demo** | Viết, review và chạy ngay các case auth/JWT/RBAC; nội dung được giao và unlock; luồng onboarding Fresher; quiz `QuizSession` pass/fail/retake và khôi phục bài + timer khi F5; gia hạn hàng loạt nguyên tử. | Tất cả case P0 có kết quả/evidence; blocker/critical được sửa hoặc ghi rõ rủi ro và người chấp thuận. |
| **2 — P1 sau khi P0 ổn định** | Bổ sung và chạy phòng ban/điều chuyển, Nhật ký quản trị 35 hành động, assignment/deadline, reminder, Mock HRM, competency/report/export, nội dung và lỗi tích hợp. | Có mapping FR/UC/AC/BRC, kết quả và defect owner cho từng case P1. |
| **3 — P2 nhẹ** | Chạy checklist smoke ngắn cho health, UI cơ bản và production readiness đã được phê duyệt. Không mở rộng load 150 concurrent, backup/restore hay accessibility thành test nghiệm thu nếu chưa có tiêu chí/ngưỡng và thời gian. | Ghi rõ Not Run/Out of Scope/Blocked và lý do; không báo pass cho test chưa chạy. |

> **Nguyên tắc demo:** P0 cần chạy và báo cáo trước demo; P1 chạy khi lát P0 ổn định; P2 chỉ chạy nhẹ theo checklist. Việc bổ sung automation tiếp tục song song theo từng PR và được cổng CI kiểm soát.

# **5. Phân công 4 thành viên**

Mỗi thành viên phụ trách một mảng test; phần sửa lỗi do nhóm phát triển xử lý, không dùng thành viên sửa lỗi làm người duyệt nghiệm thu cho chính phần mình.

| Thành viên | Trách nhiệm chính | Test case thủ công | Trách nhiệm UAT chéo |
| :---- | :---- | :---- | :---- |
| **Huy — BA / Test Lead** | Quản lý traceability FR–UC–AC–BRC, expected result, ưu tiên P0/P1/P2, login/authentication, RBAC, thông báo UI, dashboard/report theo vai trò và điều phối defect. | MT-001–MT-010, MT-032, MT-034–MT-035 (13 ca) | Kiểm tra phần Mock HRM, Notification/Reminder và Healthcheck của Tân (`MT-033`, `MT-038`–`MT-042`). |
| **Trâm — Assessment Tester** | Quiz (`QuizSession`/versioning), điểm, retake, max attempts, competency matrix, timer/F5 và gợi ý ôn tập. | MT-026–MT-031, MT-036–MT-037 (8 ca) | Kiểm tra phần khóa học, Learning Path, giao bài/tiến độ và UI của Trọng (`MT-011`–`MT-025`, `MT-043`–`MT-044`). |
| **Trọng — Frontend/UAT Tester** | UI course/module/lesson/Learning Path, giao khóa học/lộ trình, gia hạn, onboarding Fresher, luồng học/unlock/tiến độ của Employee, responsive, loading/empty/error. | MT-011–MT-025, MT-043–MT-044 (17 ca) | Kiểm tra phần Auth/RBAC, thông báo UI và Dashboard/Report của Huy (`MT-001`–`MT-010`, `MT-032`, `MT-034`–`MT-035`). |
| **Tân — QA / DevOps** | Chuẩn bị môi trường, seed/reset dữ liệu, Mock HRM, notification/reminder, healthcheck, API integration, automation/CI Gate, evidence và test report. | MT-033, MT-038–MT-042 (6 ca) | Kiểm tra phần Quiz và Competency Matrix của Trâm (`MT-026`–`MT-031`, `MT-036`–`MT-037`). |

## 5.1 Kế hoạch chạy theo từng đợt

| Đợt | Huy | Trâm | Trọng | Tân |
| :---- | :---- | :---- | :---- | :---- |
| **Demo P0** | Duyệt expected; chạy Auth/RBAC và dashboard P0; ghi defect, evidence. | Chạy quiz và competency P0. | Chạy giao bài, onboarding, course/path, unlock/progress và luồng UI Employee/Trainer. | Chuẩn bị seed/môi trường; chạy HRM P0, health smoke, automation/E2E và tổng hợp evidence. |
| **P1** | Chạy dashboard/report, profile, notification UI, UAT chéo `/audit-logs` và review traceability. | Chạy case quiz boundary, timer/F5, retake, export/competency. | Chạy CRUD course/module/lesson/PDF, deadline, learning path, responsive và loading/empty/error (`MT-043`–`MT-044`). | Chạy HRM đầy đủ, reminder, healthcheck, API contract, CI Gate và Docker/Nginx smoke. |
| **P2** | Xác nhận decision mở và scope; điều phối UAT. | Chạy UAT chéo phần course/path/progress của Trọng. | Chạy kiểm tra hiển thị mật khẩu (`MT-004`) và UAT chéo phần Auth/Report của Huy. | Chạy load/backup/restore chỉ khi workload và ngưỡng production được duyệt; UAT chéo Quiz/Competency của Trâm. |

## 5.2 Quy tắc UAT chéo

- Không ai tự nghiệm thu phần do mình phát triển hoặc sửa trực tiếp.
- Mỗi P0 phải có ít nhất một người kiểm thử chéo khác người thực thi.
- Huy chốt tình trạng PASS/FAIL/BLOCKED sau khi lấy evidence và defect owner.
- Tân lưu kết quả chạy, commit SHA, ngày chạy, môi trường và log bằng chứng.
- Phân công có thể đổi trong tuần chạy test nhưng không bỏ qua kiểm thử chéo và không ghi tên người không tham gia.

# **6. Tiêu chí hoàn thành bộ test case**

- Bao phủ đủ **45 FR** (`FR-001`–`FR-082`, gồm `FR-008`): mỗi FR có ít nhất một case hoặc lý do Not Testable/Blocked.
- **100% case P0** có tiền điều kiện, bước thực hiện, expected result và owner thuộc 4 thành viên Huy, Trâm, Trọng hoặc Tân.
- P0 được thực thi cuốn chiếu; trước demo phải lưu kết quả và evidence cho các case P0 đã chốt.
- Quyền được kiểm tra cả allow/deny; luồng quiz/unlock/deadline/transfer có trường hợp biên.
- Expected result của quyết định chưa duyệt không được đánh dấu final.
- Mỗi case tự động hóa có đường dẫn tới test file/test title hiện có hoặc backlog automation rõ ràng.
- Bản test case được review trước khi dùng làm bằng chứng nghiệm thu.

## **6.1 Tình trạng hiện tại và Cổng chất lượng CI (`01/01/2027`, `develop` sau PR #101–#124)**

- **Hạ tầng dữ liệu và API:** **24 bảng**, **10 enum** (`UserAuditAction` gồm **35 hành động** thuộc 6 nhóm), **11 migrations** (`backend/prisma/migrations/`), **16 controllers / 91 REST endpoints**.
- **Cổng chất lượng CI (`.github/workflows/ci.yml`, PR #105 `8faf93a`):**
  - Siết chặt **Frontend ESLint** (`npm run lint`, bỏ `|| true`) và production build Next.js (`NODE_ENV=production`).
  - Tích hợp **Playwright UI Smoke (`npm run test:ui-smoke`)** trực tiếp vào job `Corporate LMS CI` (tự khởi động Backend + Frontend qua `e2e/playwright.ui.config.ts`) và upload artifact `playwright-ui-smoke-report` lưu 7 ngày song song `playwright-e2e-report`.
- **Backend Unit Tests (Jest ESM — kiểm chứng ngày 01/01/2027):** **17 suites / 269/269 runtime tests PASS** (PR #124 bổ sung +4 test cho `quiz.service.spec.ts`; chi tiết từng suite tại [TEST-CASE-CATALOG.md](./TEST-CASE-CATALOG.md)).
- **Playwright API E2E (`e2e/tests/`):** **7 files / 27 runtime tests** (`auth-session.spec.ts` 1, `lms-e2e.spec.ts` 6, `week4-hrm.spec.ts` 4, `week4-reports.spec.ts` 4, `week5-regression.spec.ts` 4, `week10-assignment-e2e.spec.ts` 3, `week10-rbac-matrix.spec.ts` 5 — đóng `GAP-07` và `GAP-08` ở PR #116).
- **Playwright UI Smoke E2E (`e2e/ui-tests/`):** **5 files / 26 runtime tests** (`admin-users.spec.ts` 4, `ai-tutor.spec.ts` 2, `audit-logs.spec.ts` 5, `session.spec.ts` 2, `ui-ux-smoke.spec.ts` 13).
- **Manual Functional UAT (`MT-001`–`MT-044`):** **44/44 PASS** (Tuần 9, xem [full-44-manual-test-results.md](./full-44-manual-test-results.md)).
- **Content Bank & AI Tutor RAG trên Azure Staging (`31/12/2026`):** Đã nạp hoàn chỉnh **20/20 khóa học thật** (`40` học phần, `64` bài học / `20` PDF `6.4 MB`, `28` đề Quiz / **`380` câu hỏi**, `13` lộ trình, `150` học viên / `4` phòng ban, `936` lượt thi, `363` điểm năng lực) cùng **AI Tutor RAG `43/43` bài (`674` đoạn)** trả lời có trích dẫn chuẩn, `0` lỗi console.
- **UAT chéo & các lỗi UI (`31/12/2026`):** Đã hoàn tất UAT chéo `/audit-logs` (`4/4 PASS`), `UI-R04-01..04` (`4/4 PASS`), 6 mục Admin/Staff mới PR #101–#106 (`6/6 PASS`); toàn bộ lỗi UI mở (`BUG-UI-02, 03, 04, 06, 07, 08, 10`) và tối ưu P1 đã sửa xong trong code & deploy Staging (PR #117, #118, #121).
- **Các hạng mục còn lại trước Code Freeze (`04/01/2027`):** Hoàn tất 2 mục thủ công cuối (`UI-R07-11`, `UI-R13-09`) và Cross-UAT đóng phần còn lại (`BUG-UI-04, 06, 07, 08, 09, 10`) trên Azure Staging tại [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md) *(nhóm P1 đã đóng `5/5 PASS` ở PR #125 và `UI-R13-08` `PASS` ở PR #126 — tổng `115/122 PASS`)*.

# **7. Quy tắc chạy và báo cáo**

- Chạy trên database test có thể seed/reset; không dùng production.
- Khi thực thi, ghi Pass/Fail/Blocked/Not Run, ngày chạy, commit SHA, môi trường và bằng chứng.
- Fail phải tạo defect có bước tái hiện, mức độ, owner và liên kết test case.
- Chạy lại case lỗi và regression liên quan sau khi sửa; không đánh dấu pass chỉ vì code đã được cập nhật.
- Mục tiêu **150 concurrent** chỉ viết thành pass/fail sau khi PO duyệt workload, latency/error threshold và thời gian soak.
