**KẾ HOẠCH XÂY DỰNG TEST CASE — CORPORATE LMS**

Dự án: Corporate LMS — NovaTech Solutions  \|  Cập nhật: 26/12/2026 (`develop` @ `e6a5897`, sau PR #90–#100)

Tài liệu liên quan:

- [TEST-CASE-CATALOG.md](./TEST-CASE-CATALOG.md) — 32 scenario/coverage group, truy vết FR/UC/AC.
- [MANUAL-TEST-CASE-SUITE.md](./MANUAL-TEST-CASE-SUITE.md) — 44 test case thủ công có tiền điều kiện, bước thực hiện và expected result.
- [TRACEABILITY-MATRIX.md](./TRACEABILITY-MATRIX.md) — ma trận FR/UC/AC/API/test/evidence.
- [full-44-manual-test-results.md](./full-44-manual-test-results.md) — bảng tổng hợp kết quả chốt 44/44 test case chức năng PASS (`26/12/2026` @ `eeff5bd`, PR #100).
- [other-members-bug-fix-list.md](./other-members-bug-fix-list.md) — hồ sơ đóng 7/7 bug đợt 44 ca theo thành viên.

# **1\. Mục tiêu**

Chuyển các yêu cầu chức năng, Use Case và Acceptance Criteria hiện có thành bộ test case **có thể thực thi và truy vết được**. Đây là kế hoạch viết test case, không phải kết quả chạy test hay xác nhận sản phẩm đã nghiệm thu.

Nguồn đầu vào phục vụ xây dựng và đối chiếu bộ test case gồm:

· **SRS** (SRS.md) — yêu cầu chức năng (`FR-001–FR-082`) và phi chức năng (`NFR-001–NFR-012`)

· **Use Cases** (USE-CASES.md) — 15 luồng nghiệp vụ (`UC-01–UC-15`)

· **Acceptance Criteria** (ACCEPTANCE-CRITERIA.md)

· **Traceability Matrix** (TRACEABILITY-MATRIX.md)

· **Hiện trạng triển khai hệ thống** ([summaryHeThong.md](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/summaryHeThong.md))

# **2\. Cách tổ chức bộ test case**

## **2.1 Định dạng một test case**

Mỗi test case phải được chuẩn hóa đầy đủ 11 trường thông tin sau để bảo đảm khả năng tái lập và truy vết:

| Trường | Nội dung |
| :---- | :---- |
| **Test Case ID** | Mã duy nhất, ví dụ TC-AUTH-001. |
| **Requirement/UC/AC** | Mã FR, UC và AC liên quan. |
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

· Dùng ID theo nhóm: TC-AUTH-\*, TC-RBAC-\*, TC-CONTENT-\*, TC-PATH-\*, TC-ENROLL-\*, TC-PROGRESS-\*, TC-QUIZ-\*, TC-NOTIF-\*, TC-REPORT-\*, TC-HRM-\*, TC-FILE-\*, TC-NFR-\*.

· Giữ nguyên các ID đang có: TC01–TC10, TC15–TC18 và TC-HRM-01–04; test case mới phải tham chiếu ID automation tương ứng, không đổi mã cũ hàng loạt. Hiện không tìm thấy mã TC11–TC14 trong repository; không tự xem nhóm TC-HRM là các mã thay thế.

· Mỗi yêu cầu FR phải liên kết tới ít nhất một test case hoặc được đánh dấu rõ Not Testable/Needs Decision kèm lý do.

· `TEST-CASE-CATALOG.md` dùng mã `LMS-TC-xx` cho 32 nhóm scenario bao phủ FR/UC/NFR.
· `MANUAL-TEST-CASE-SUITE.md` dùng mã `MT-xxx` cho 44 test case thủ công có thể bàn giao ngay.
· Hai bộ mã bổ sung cho nhau: một scenario LMS-TC có thể được triển khai thành một hoặc nhiều test thủ công MT.

# **3\. Phạm vi test case theo ưu tiên**

Phạm vi kiểm thử được phân bổ thành 9 nhóm chức năng/phi chức năng gắn trực tiếp với mức độ ưu tiên trước demo và trước production:

| Nhóm | Yêu cầu / Use Case | Nội dung cần viết | Ưu tiên |
| :---- | :---- | :---- | ----- |
| **Xác thực và tài khoản** | FR-001–007; UC-01–03 | Login sai/đúng, JWT `45m` + phiên refresh token 8 giờ (`auth_sessions`, cookie `lms_refresh` — PR #68, #84), đổi mật khẩu lần đầu, logout cô lập phiên, tài khoản bị khóa, CRUD user, Nhật ký quản trị tài khoản (`/audit-logs`, PR #87), lọc/phân trang, role access và truy cập sai scope. | **P0** |
| **Nội dung và file** | FR-010–016; UC-04 | Tạo/sửa/xóa mềm/publish course, module, lesson; sắp xếp; file PDF hợp lệ/không hợp lệ/quá cỡ; truy cập file khi chưa enroll/chưa mở khóa. | **P0/P1** |
| **Path và enrollment** | FR-020–026; UC-06–08, UC-13 | Validation path, thứ tự course, giao cho người/nhóm, deadline, duplicate, extend/cancel, nguồn giao và onboarding. | **P0/P1** |
| **Học tập và unlock** | FR-030–033; UC-09 | Đánh dấu hoàn thành, tiến độ, lesson/course/module locked/unlocked, thử truy cập trực tiếp qua API và các cấu hình strict order. | **P0** |
| **Quiz** | FR-040–045; UC-05, UC-10 | Cấu hình quiz/câu hỏi, import Excel, ẩn đáp án, điểm dưới/bằng/trên ngưỡng, retake, max attempts, timeout, khôi phục đáp án/timer sau F5 và gợi ý ôn tập. | **P0** |
| **Thông báo** | FR-050–052; UC-11 | Tạo/đọc thông báo, unread count, D-3/D-1/D-0, overdue, timezone, dedupe, scheduler và email lỗi/retry. | **P1** |
| **Dashboard và competency** | FR-060–064; UC-12 | Dashboard theo role, phạm vi dữ liệu, score/status theo skill, recalculate, filter và export Excel. | **P1** |
| **Mock HRM** | FR-070–071; UC-13 | Auth API key/JWT, tạo/cập nhật/đổi cấp bậc/nghỉ việc, duplicate, invalid payload, log và training status. | **P1** |
| **Health và production NFR** | UC-14, NFR-011 | Healthcheck khi PostgreSQL/Redis lỗi; load 150 concurrent, backup/restore và browser/accessibility khi có ngưỡng được duyệt. | **P2** |

 

# **4\. Thứ tự xây dựng và chạy cuốn chiếu**

Không chờ viết xong toàn bộ test case mới bắt đầu chạy. Mỗi lát chức năng đi theo vòng **viết tối thiểu → review nhanh → chạy → ghi lỗi → sửa/chạy lại**. Thứ tự ưu tiên theo hạn demo; không giả định ngày demo cụ thể.

| Đợt | Làm và chạy cuốn chiếu | Tiêu chí hoàn thành |
| :---- | :---- | :---- |
| **0 — Sẵn sàng demo** | Chuẩn bị môi trường/database test, seed tối thiểu, tài khoản 4 role; chốt các expected result P0. Test bị ảnh hưởng bởi quyết định chưa duyệt ghi Blocked — Needs Decision. | Có thể chạy smoke và tạo evidence trên môi trường demo; không dùng production data. |
| **1 — P0 trước demo** | Viết, review và chạy ngay các case auth/JWT/RBAC; nội dung được giao và unlock; luồng onboarding Fresher; quiz pass/fail/retake và khôi phục bài \+ timer khi F5. Ưu tiên case hiện có, bổ sung case thiếu; không chờ hoàn thiện toàn bộ catalog. | Tất cả case P0 có kết quả/evidence; blocker/critical được sửa hoặc ghi rõ rủi ro và người chấp thuận. |
| **2 — P1 sau khi P0 ổn định** | Bổ sung và chạy assignment/deadline, reminder, Mock HRM, competency/report/export, nội dung và lỗi tích hợp. | Có mapping FR/UC/AC, kết quả và defect owner cho từng case P1. |
| **3 — P2 nhẹ** | Chạy checklist smoke ngắn cho health, UI cơ bản và production readiness đã được phê duyệt. Không mở rộng load 150 concurrent, backup/restore hay accessibility thành test nghiệm thu nếu chưa có tiêu chí/ngưỡng và thời gian. | Ghi rõ Not Run/Out of Scope/Blocked và lý do; không báo pass cho test chưa chạy. |

 

| Nguyên tắc demo P0 cần chạy và báo cáo trước demo; P1 chạy khi lát P0 ổn định; P2 chỉ chạy nhẹ theo checklist. Việc viết catalog đầy đủ tiếp tục song song sau demo, không làm chậm xác minh P0. |
| :---- |

 

# **5\. Phân công 4 thành viên**

Mỗi thành viên phụ trách một mảng test; phần sửa lỗi do đúng chức năng đang phát triển xử lý bởi nhóm phát triển, không dùng thành viên test đó làm người duyệt nghiệm thu cho chính phần mình.

| Thành viên | Trách nhiệm chính | Test case thủ công | Trách nhiệm UAT chéo |
| :---- | :---- | :---- | :---- |
| **Huy — BA / Test Lead** | Quản lý traceability FR–UC–AC, expected result, ưu tiên P0/P1/P2, login/authentication, RBAC, thông báo UI, dashboard/report theo vai trò và điều phối defect. | MT-001–MT-010, MT-032, MT-034–MT-035 (13 ca) | Kiểm tra phần Mock HRM, Notification/Reminder và Healthcheck của Tân (`MT-033`, `MT-038–MT-042`). |
| **Trâm — Assessment Tester** | Quiz, điểm, retake, max attempts, competency matrix, timer/F5 và gợi ý ôn tập. | MT-026–MT-031, MT-036–MT-037 (8 ca) | Kiểm tra phần khóa học, Learning Path, giao bài/tiến độ và UI của Trọng (`MT-011–MT-025`, `MT-043–MT-044`). |
| **Trọng — Frontend/UAT Tester** | UI course/module/lesson/Learning Path, giao khóa học/lộ trình, onboarding Fresher, luồng học/unlock/tiến độ của Employee, responsive, loading/empty/error. | MT-011–MT-025, MT-043–MT-044 (17 ca) | Kiểm tra phần Auth/RBAC, thông báo UI và Dashboard/Report của Huy (`MT-001–MT-010`, `MT-032`, `MT-034–MT-035`). |
| **Tân — QA / DevOps** | Chuẩn bị môi trường, seed/reset dữ liệu, Mock HRM, notification/reminder, healthcheck, API integration, automation, evidence và test report. | MT-033, MT-038–MT-042 (6 ca) | Kiểm tra phần Quiz và Competency Matrix của Trâm (`MT-026–MT-031`, `MT-036–MT-037`). |

## 5.1 Kế hoạch chạy theo từng đợt

| Đợt | Huy | Trâm | Trọng | Tân |
| :---- | :---- | :---- | :---- | :---- |
| **Demo P0** | Duyệt expected; chạy Auth/RBAC và dashboard P0; ghi defect, evidence. | Chạy quiz và competency P0. | Chạy giao bài, onboarding, course/path, unlock/progress và luồng UI Employee/Trainer. | Chuẩn bị seed/môi trường; chạy HRM P0, health smoke, automation/E2E và tổng hợp evidence. |
| **P1** | Chạy dashboard/report, profile, notification UI và review traceability. | Chạy case quiz boundary, timer/F5, retake, export/competency. | Chạy CRUD course/module/lesson/PDF, deadline, learning path, responsive và loading/empty/error (`MT-043–MT-044`). | Chạy HRM đầy đủ, reminder, healthcheck, API contract, Docker/Nginx smoke. |
| **P2** | Xác nhận decision mở và scope; điều phối UAT. | Chạy UAT chéo phần course/path/progress của Trọng. | Chạy kiểm tra hiển thị mật khẩu (`MT-004`) và UAT chéo phần Auth/Report của Huy. | Chạy load/backup/restore chỉ khi workload và ngưỡng production được duyệt; UAT chéo Quiz/Competency của Trâm. |

## 5.2 Quy tắc UAT chéo

- Không ai tự nghiệm thu phần do mình phát triển hoặc sửa trực tiếp.
- Mỗi P0 phải có ít nhất một người kiểm thử chéo khác người thực thi.
- Huy chốt tình trạng PASS/FAIL/BLOCKED sau khi lấy evidence và defect owner.
- Tân lưu kết quả chạy, commit SHA, ngày chạy, môi trường và log bằng chứng.
- Phân công có thể đổi trong tuần chạy test nhưng không bỏ qua kiểm thử chéo và không ghi tên người không tham gia.

 

# **6\. Tiêu chí hoàn thành bộ test case**

· Bao phủ đủ **40 FR**: mỗi FR có ít nhất một case hoặc lý do Not Testable/Blocked.

· **100% case P0** có tiền điều kiện, bước thực hiện, expected result và owner thuộc 4 thành viên Huy, Trâm, Trọng hoặc Tân.

· P0 được thực thi cuốn chiếu; trước demo phải lưu kết quả và evidence cho các case P0 đã chốt.

· Quyền được kiểm tra cả allow/deny; luồng quiz/unlock/deadline có trường hợp biên.

· Expected result của quyết định chưa duyệt không được đánh dấu final.

· Mỗi case tự động hóa có đường dẫn tới test file/test title hiện có hoặc backlog automation rõ ràng.

· Bản test case được review trước khi dùng làm bằng chứng nghiệm thu.

# **6.1 Tình trạng hiện tại sau đợt thực thi (`26/12/2026` @ `e6a5897`, PR #100)**

· Backend unit: **229/229 test pass** (`17/17` suites, sau PR #90–#97 bổ sung upload `.md`, lọc báo cáo năm/quý & xử lý khóa đã xóa).
· Backend typecheck và lint (`oxlint`): **pass** (`0 warnings, 0 errors`, `119` files).
· Frontend build và typecheck: **pass**.
· Playwright API E2E: **19/19 kịch bản** (`e2e/tests/`, gồm `auth-session.spec.ts`).
· Playwright UI/UX Smoke (`npm --prefix e2e run test:ui-smoke`, 5 file spec: `ui-ux-smoke`, `admin-users`, `audit-logs`, `ai-tutor`, `session`): **19/19 PASS trên Azure Staging** ngày 26/12 (PR #100 — `0` lỗi console/hydration, `0px` tràn ngang `1440×900` & `375×812`, đã đồng bộ mock `/reports/course-options`).
· **44/44 kịch bản kiểm thử chức năng thủ công (`MT-001`–`MT-044`):** **44/44 PASS**, đóng toàn bộ **8/8 lỗi cũ** của PR #68 (`BUG-OPS-01..02`, `BUG-BE-02..03`) và PR #71 (`BUG-FE-01..04`) cùng `BUG-DOC-01..03` và bước chờ hết giờ `00:00` của `MT-031` ([full-44-manual-test-results.md](./full-44-manual-test-results.md)).
· **Route 20 `/audit-logs` (`UI-R20-01..03`, PR #87):** Minh Tân đã kiểm chứng 3/3 PASS trên Azure Staging ngày 24/12 (chờ Huy UAT chéo).
· **AI Tutor (RAG)** (PR #64–#66, #82, #84): đã tích hợp đầy đủ Backend (7 API `/api/v1/ai/*`), Frontend (`ai-tutor-button.tsx`, `ai-tutor-drawer.tsx`), có UI E2E `ai-tutor.spec.ts` và đã xác minh **PASS** trên Azure Staging với `GEMINI_API_KEY` thật (PR #100); **vẫn giữ ngoài phạm vi 44 ca UAT chức năng MVP đợt này (`N/A`)**.
· **Content Bank (`backend/prisma/content-bank/`, PR #96, #98, #99):** đã xác minh `0` lỗi bằng `exceljs@4` + `unpdf@3` cho **12/20 khóa `READY_TEST`** (`5/5` Onboarding + `5/5` Cloud + `JAV-L1-01` + `REA-L1-01`, `17` file Quiz / `230` câu).
· **Các hạng mục còn xử lý trước bàn giao:** đóng nốt **5 lỗi UI mở trong code** (`BUG-UI-03`, `06`, `07`, `08`, `10`), verify thủ công `BUG-UI-02`/`04`, hoàn tất điền xác nhận Mục 11 Google Docs phần Trọng/Trâm (`MT-011–MT-025`), hoàn thiện 8 khóa Content Bank còn lại, và mở rộng ma trận RBAC E2E / reminder integration / production NFR khi có ngưỡng duyệt.

# **7\. Quy tắc chạy và báo cáo**

· Chạy trên database test có thể seed/reset; không dùng production.

· Khi thực thi, ghi Pass/Fail/Blocked/Not Run, ngày chạy, commit SHA, môi trường và bằng chứng.

· Fail phải tạo defect có bước tái hiện, mức độ, owner và liên kết test case.

· Chạy lại case lỗi và regression liên quan sau khi sửa; không đánh dấu pass chỉ vì code đã được cập nhật.

· Mục tiêu **150 concurrent** chỉ viết thành pass/fail sau khi PO duyệt workload, latency/error threshold và thời gian soak.

