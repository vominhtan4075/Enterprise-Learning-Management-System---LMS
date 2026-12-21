# Traceability Matrix — Corporate LMS

## 1. Mục đích và quy ước

Ma trận nối yêu cầu trong [SRS](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md) với Use Case, API/chức năng, Acceptance Criteria và test/evidence hiện có. Dùng để rà soát trước phát triển, code review và UAT; một liên kết tới test **không** có nghĩa test đã chạy pass trong lần build hiện tại.

| Nhãn kiểm thử | Ý nghĩa |
|---|---|
| **Unit** | Có unit/service test trong repository; chỉ xác minh phạm vi và điều kiện mà test cụ thể bao phủ. |
| **E2E** | Có test đi qua API thật hoặc luồng end-to-end tương ứng. |
| **Config** | Có cấu hình/deployment file nhưng chưa đồng nghĩa đã triển khai thành công trên môi trường mục tiêu. |
| **Gap** | Chưa tìm thấy test tự động trực tiếp hoặc yêu cầu chưa đủ định lượng để nghiệm thu. Cần tạo test/UAT evidence. |

### Quy ước đường dẫn API và test

- API dùng base `/api/v1`; các đường dẫn trong bảng là phần sau base path nếu không ghi đầy đủ.
- Mã `AC-UCxx-nn` tham chiếu [Acceptance Criteria](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md).
- Test case E2E dùng ID được ghi trong tên test; test service ghi theo tên file và mô tả `it(...)`.
- Các file test cho thấy **test case đã được viết**, không chứng minh rằng CI/E2E đã pass trong lần chạy hiện tại.
- Mỗi dải FR trong một hàng đều dùng chung Use Case/API/AC/test được liệt kê; nếu một FR cần mapping khác, hãy tách thành hàng riêng khi cập nhật SRS.

## 2. Functional Requirements → Use Case → API → Acceptance Criteria → Test

| Yêu cầu SRS | Use Case | API / chức năng chính | AC liên quan | Test/evidence hiện có và trạng thái |
|---|---|---|---|---|
| **FR-001–003** — đăng nhập, hồ sơ/đổi mật khẩu/đăng xuất, bắt buộc đổi mật khẩu lần đầu | UC-01, UC-02 | `/auth/login`, `/auth/me`, `/auth/change-password`, `/auth/logout`; JWT strategy (**đã chốt & đồng bộ `45m`** trên Local/Staging/CI tại PR #68 @ `924c455`, đóng `BUG-OPS-02`), `sessionStorage` ở FE, token version, `MustChangePasswordGuard` | AC-UC01-01–05; AC-UC02-01–03 | **Unit:** [auth.service.spec.ts](../../backend/src/auth/auth.service.spec.ts) — đăng nhập sai/đúng, token version, MustChangePasswordGuard. **E2E:** [lms-e2e.spec.ts](../../e2e/tests/lms-e2e.spec.ts) — TC05 login/JWT/`/auth/me`. **Ghi chú:** Verify lại `MT-001` trên Staging mới sau PR #68. |
| **FR-004–006** — ADMIN quản trị user; tìm kiếm/lọc/phân trang theo scope; backend RBAC | UC-03; xuyên suốt UC-01–14 | `/users`, roles guard, scopes tại service/controller | AC-UC03-01–04; quyền tương ứng ở AC từng UC | **Unit:** [users.service.spec.ts](../../backend/src/users/users.service.spec.ts), [auth.service.spec.ts](../../backend/src/auth/auth.service.spec.ts) — chặn tự hạ quyền/khóa và ADMIN cuối, scope TRAINER, phân trang. **E2E:** [week5-regression.spec.ts](../../e2e/tests/week5-regression.spec.ts) — TC18 TRAINER scope. **Gap:** không có E2E bao phủ đầy đủ ma trận 4 vai trò cho mọi endpoint. |
| **FR-010–014** — CRUD Course/Module/Lesson, nội dung, PDF và publish | UC-04 | `/courses`, `/modules`, `/lessons`, `/files` | AC-UC04-01–04 | **Unit:** [courses.service.spec.ts](../../backend/src/courses/courses.service.spec.ts), [modules.service.spec.ts](../../backend/src/modules/modules.service.spec.ts), [lessons.service.spec.ts](../../backend/src/lessons/lessons.service.spec.ts), [files.service.spec.ts](../../backend/src/files/files.service.spec.ts) — ownership, publish, reorder, xác thực PDF/giới hạn upload. **Gap:** chưa tìm thấy E2E chuyên biệt cho toàn bộ luồng biên soạn. |
| **FR-015–016** — chặn nội dung chưa giao/chưa mở; bảo vệ cấu trúc và lịch sử học/thi | UC-04, UC-05, UC-09, UC-10 | `/courses/:id`, `/lessons/:id`, `/files/:id`, `/quizzes/:id`; enrollment/access guards; hạn chế xóa/sửa cấu trúc | AC-UC04-05, AC-UC05-06, AC-UC09-02–03, AC-UC10-03 | **Unit:** courses, lessons, files, modules, quiz và progress service specs có case quyền sở hữu, enrollment, lock và lịch sử. **E2E:** week5 TC16 kiểm tra lesson/quiz khóa trả `BR02_LOCK_CONSTRAINT`. |
| **FR-020–021** — quản lý LearningPath, sắp thứ tự và kiểm định trước khi giao | UC-06 | `/learning-paths`, `/learning-paths/:id/courses`, `/learning-paths/:id/validation` | AC-UC06-01–04 | **Unit:** [learning-paths.service.spec.ts](../../backend/src/learning-paths/learning-paths.service.spec.ts) — validator, path linh hoạt, khóa cuối, `PATH_IN_USE`, quyền ADMIN/HR. **Gap:** chưa thấy E2E riêng cho biên soạn/validation path. |
| **FR-022–026** — giao khóa/lộ trình, ghi nguồn/trạng thái/deadline, gia hạn/hủy và onboarding | UC-07, UC-08, UC-13 | `/enrollments`, `/assignments/path`, `/enrollments/:id`, onboarding trong auth/enrollment/HRM | AC-UC07-01–07, AC-UC08-01–03, AC-UC13-02/06 | **Unit:** [enrollments.service.spec.ts](../../backend/src/enrollments/enrollments.service.spec.ts), [auth.service.spec.ts](../../backend/src/auth/auth.service.spec.ts), [hrm.service.spec.ts](../../backend/src/hrm/hrm.service.spec.ts) — deadline, trùng, quyền TRAINER, gán onboarding và nguồn. **E2E:** lms-e2e TC03/TC04 và week4-hrm TC-HRM-02–04 bao phủ onboarding/sync. **Gap:** chưa thấy E2E assignment khóa/lộ trình thủ công và gia hạn/hủy. |
| **FR-030–033** — xem công việc học, hoàn thành bài, trạng thái và quy tắc mở khóa | UC-09 | `/progress/my-progress`, `/progress/update`, `/lessons/:id`, `/quizzes/:id`; unlock engine | AC-UC09-01–06; AC-UC09-05 cần xác nhận policy | **Unit:** [progress.service.spec.ts](../../backend/src/progress/progress.service.spec.ts) — thứ tự course/module, lesson/quiz lock, merge enrollment và cấm `isCompleted=false`. **E2E:** week5 TC16 kiểm tra endpoint lesson/quiz bị khóa. |
| **FR-040–045** — cấu hình quiz/câu hỏi, ẩn đáp án, chấm điểm, giới hạn lượt, timeout và gợi ý ôn tập | UC-05, UC-10 | `/modules/:moduleId/quiz`, `/quizzes`, `/quizzes/:id/questions`, `/quizzes/:id/start`, `/quizzes/:id/submit`, `/quizzes/:id/retake-suggestions`, import Excel | AC-UC05-01–06, AC-UC10-01–07 | **Unit:** [quiz.service.spec.ts](../../backend/src/quiz/quiz.service.spec.ts) — điểm đạt, gợi ý, quiz/module uniqueness, ẩn đáp án, lượt tối đa, RBAC, import, phiên thi `start`/timeout. **E2E:** lms-e2e TC06 fail/retake/pass; week5 TC16 lock. **Manual UAT:** `MT-031` (timeout & khôi phục sau F5) đã **PASS** trên Staging. |
| **FR-050–052** — tạo/xem/đọc thông báo, nhắc hạn định kỳ và quá hạn | UC-11 | `/notifications`, `/notifications/read-all`, `/notifications/reminders/run`; scheduler | AC-UC11-01–05 | **Unit:** [notifications.service.spec.ts](../../backend/src/notifications/notifications.service.spec.ts) — D-3/D-1/D-0, overdue, dedupe, quyền đọc. **Gap:** chưa thấy E2E riêng cho lịch cron và email trên môi trường mailer thật. |
| **FR-060–064** — dashboard, báo cáo, competency matrix, cá nhân/role scope, export và tính lại | UC-12 | `/reports/*`, `/reports/competency-matrix`, `/reports/competency-matrix/export`, `/competency/recalculate` | AC-UC12-01–06 | **Unit:** [reports.service.spec.ts](../../backend/src/reports/reports.service.spec.ts), [competency.service.spec.ts](../../backend/src/competency/competency.service.spec.ts) — phạm vi, tổng hợp, ngưỡng, Excel. **E2E:** [week4-reports.spec.ts](../../e2e/tests/week4-reports.spec.ts) TC07–TC09; week5 TC17 competency thresholds/status. |
| **FR-070–071** — Mock HRM sync, log và training status | UC-13 | `/hrm/employees`, `/hrm/sync-users`, `/hrm/sync-logs`, `/hrm/training-status` | AC-UC13-01–05 | **Unit:** [hrm.service.spec.ts](../../backend/src/hrm/hrm.service.spec.ts) — create/update, resigned, skipped/failed, log và training status. **E2E:** lms-e2e TC02–TC04; [week4-hrm.spec.ts](../../e2e/tests/week4-hrm.spec.ts) TC-HRM-01–04; week4-reports TC10. |
| **UC-14 (SRS chưa có FR ID riêng)** — healthcheck public và tình trạng phụ thuộc | UC-14 | `GET /health`; [health.controller.ts](../../backend/src/health/health.controller.ts) | AC-UC14-01–02; yêu cầu chức năng cần cân nhắc bổ sung vào SRS | **E2E:** lms-e2e TC01. **Gap:** test hiện có kiểm tra health response cơ bản; cần kiểm tra riêng trạng thái lỗi PostgreSQL/Redis. |
| **FR-080–082 (bổ sung PR #64–#66, nâng cấp PR #82)** — Trợ lý AI Tutor (RAG + pgvector + Gemini) | UC-15 | `/ai/status` (`?courseId=&lessonId=` trả `state`/`ready`), `/ai/chat` (`gemini-3.5-flash-lite`, Redis Lua rate limit, xác minh trích dẫn & lịch sử), `/ai/sessions`, `/ai/sessions/:id`, `/ai/index/lesson/:lessonId`, `/ai/index/rebuild`; [ai.controller.ts](../../backend/src/ai/ai.controller.ts); [ai-tutor-button.tsx](../../frontend/src/components/features/ai-tutor-button.tsx); [ai-tutor-drawer.tsx](../../frontend/src/components/features/ai-tutor-drawer.tsx) | Chưa chốt AC UAT chính thức (tạm đánh dấu N/A trong 44 ca v1.0) | **Unit:** [ai.service.spec.ts](../../backend/src/ai/ai.service.spec.ts) (mở rộng tại PR #82, nâng tổng Backend lên `202/202` tests) — kiểm tra RAG retrieval, trạng thái theo phạm vi, giới hạn tần suất Redis Lua (15 câu/phút/userId, fail-closed `503`), cô lập phạm vi phiên và xác minh quyền trích dẫn lịch sử. **Gap:** chưa có E2E và kịch bản manual UAT riêng cho AI Tutor. |

## 3. Non-functional Requirements → Evidence → Verification gap

| Yêu cầu SRS | Use Case / AC liên quan | Evidence/test hiện có | Cách xác minh / gap |
|---|---|---|---|
| **NFR-001–003** — mật khẩu, JWT/RBAC, không lộ đáp án, bảo vệ file/nội dung | UC-01, UC-03–05, UC-09–10, UC-13; AC-UC01-01–05, AC-UC03-03, AC-UC05-03, AC-UC09-02–03, AC-UC10-03/05, AC-UC13-01 | [auth.service.spec.ts](../../backend/src/auth/auth.service.spec.ts), [quiz.service.spec.ts](../../backend/src/quiz/quiz.service.spec.ts), [files.service.spec.ts](../../backend/src/files/files.service.spec.ts); E2E lms-e2e TC05, week5 TC16/TC18 | Unit/E2E có các case trọng yếu. **Gap:** rà soát quyền/file và lộ đáp án theo ma trận endpoint đầy đủ; test bảo mật độc lập chưa được liệt kê ở đây. |
| **NFR-004** — secrets production và che dữ liệu nhạy cảm trong log | Chức năng xác thực, cấu hình, logging; chưa có UC/AC riêng | [env.validation.ts](../../backend/src/config/env.validation.ts) | **Gap:** cần kiểm tra cấu hình production/secrets và log redaction; không thấy test tự động trực tiếp trong các suite đã rà soát. |
| **NFR-005** — toàn vẹn dữ liệu, lịch sử và soft delete | UC-03–13; tiêu chí cụ thể nằm trong AC của các thao tác tương ứng | [schema.prisma](../../backend/prisma/schema.prisma); unit specs của users, courses, modules, lessons, enrollments, quiz | Unit test bao phủ một số ràng buộc nghiệp vụ. Cần migration/integration test cho các constraint DB và lưu vết lịch sử quan trọng. |
| **NFR-006** — request ID, log và health của PostgreSQL/Redis | UC-14; AC-UC14-01–02 | [common.spec.ts](../../backend/src/common/common.spec.ts); E2E lms-e2e TC01 | TC01 kiểm tra health endpoint; **Gap:** cần xác nhận health phản ánh lỗi riêng từng dependency và request ID/log trên production. |
| **NFR-007** — lỗi API có cấu trúc, phân trang/lọc | Xuyên suốt API; UC-03, UC-07/08, UC-12 | [common.spec.ts](../../backend/src/common/common.spec.ts), [users.service.spec.ts](../../backend/src/users/users.service.spec.ts), [enrollments.service.spec.ts](../../backend/src/enrollments/enrollments.service.spec.ts) | Có unit coverage cho error mapping/pagination; cần API contract test tổng thể cho các endpoint và response envelope tùy cấu hình. |
| **NFR-008** — PDF tối đa 20 MB, xác minh định dạng | UC-04; AC-UC04-03 | [files.service.spec.ts](../../backend/src/files/files.service.spec.ts) | Unit cases kiểm tra magic bytes PDF, file quá giới hạn và lưu file hợp lệ. |
| **NFR-009** — lint/build/unit/E2E trong CI | Pipeline; không gắn với một UC cụ thể | [ci.yml](../../.github/workflows/ci.yml), [ui-ux-smoke.spec.ts](../../e2e/ui-tests/ui-ux-smoke.spec.ts) | **Config & test evidence:** CI chạy lint/build, `202/202` Backend unit tests (sau PR #82) và `18/18` API E2E; ngoài ra có `npm --prefix e2e run test:ui-smoke` (`5/5 PASS`, PR #78). Cần tham chiếu trạng thái run cụ thể khi nghiệm thu. |
| **NFR-010** — Docker Compose, staging qua Nginx và CD Azure VM | Deploy/runtime; không gắn với một UC cụ thể | [docker-compose.yml](../../docker-compose.yml), [docker-compose.staging.yml](../../docker-compose.staging.yml), [cd.yml](../../.github/workflows/cd.yml) | **Config evidence:** có cấu hình local/staging và workflow CD tự động triển khai Azure VM kiểm tra HTTPS redirect, `/nginx-health` và Swagger `/api/docs` (PR #75–#76). **Gap:** cần đối chiếu log deploy và smoke test thực tế trước release. |
| **NFR-011** — hiệu năng/khả dụng/backup/RPO-RTO | Vận hành production; chưa có UC/AC định lượng | Tài liệu tổng quan đặt mục tiêu 150 truy cập đồng thời; chưa có kết quả load test | **Gap / blocked:** chưa có workload, latency/error threshold, uptime, backup, RPO/RTO được duyệt; cần kiểm thử tải ít nhất 150 concurrent cùng failover/restore test sau khi chốt tiêu chí. |
| **NFR-012** — UX, trạng thái tải/lỗi/rỗng và điều hướng theo vai trò | Xuyên suốt UI; AC chức năng tại UC tương ứng và checklist [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md) | [ui-ux-smoke.spec.ts](../../e2e/ui-tests/ui-ux-smoke.spec.ts) (`5/5 PASS` trên 16 routes ở `1440×900` & `375×812`, PR #78); E2E lms-e2e TC05; **chưa có frontend unit/component test** | **Gap:** đã hoàn thành 38/110 mục trong [UI-UX-TEST-PLAN.md](./UI-UX-TEST-PLAN.md) (ghi nhận `BUG-UI-01..05`); cần tiếp tục UAT các route còn lại và bổ sung component test cho form/tương tác sâu. |

## 4. Decision Log cần xử lý trước baseline nghiệm thu

| ID | Quyết định mở trong SRS | Yêu cầu/UC bị ảnh hưởng | Hệ quả với test |
|---|---|---|---|
| D-01 | LearningPath có cấu trúc cố định 5 chặng hay số lượng linh hoạt? | FR-020–021, UC-06 | Chốt bộ dữ liệu path hợp lệ/không hợp lệ và sửa AC-UC06 nếu cần. |
| D-02 | Mặc định và phạm vi `STRICT_LESSON_ORDER` là gì? | FR-032–033, UC-09 | Chạy test với cả false/true và xác nhận thứ tự lesson/module/course. |
| D-03 | Auth hiện tại cho HRM mock và hợp đồng HRM production sẽ như thế nào? | FR-070–071, UC-13, NFR-001 | Tách test mock khỏi contract/security test của tích hợp production. |
| D-04 | Công thức competency, trạng thái chưa đánh giá và taxonomy kỹ năng có được phê duyệt không? | FR-062–063, UC-12 | Chốt expected score/status trước khi chấp nhận kết quả báo cáo. |
| D-05 | Múi giờ, thời điểm, email/in-app, chống trùng và ngày nghỉ của nhắc hạn? | FR-050–052, UC-11 | Bổ sung E2E với mailer và timezone sau khi chính sách được chốt. |
| D-06 | Chốt workload/latency/error threshold cho mục tiêu 150 truy cập đồng thời, uptime, backup và khôi phục? | NFR-011 | Mục tiêu 150 concurrent đã có trong tài liệu đầu vào nhưng chưa có load test; chưa thể đánh pass/fail cho performance/availability/DR. |
| D-07 | Quyền xem trước nội dung/quiz/đáp án của HR, TRAINER và ADMIN? | FR-042, UC-05/10, NFR-003 | Cần ma trận quyền được duyệt và test truy cập theo từng vai trò. |
| D-08 | Quiz MVP chỉ hỗ trợ MCQ hay có thêm câu tự luận ngắn; nếu có thì chấm theo cơ chế nào? | FR-040–044, UC-05, UC-10, NFR-007 | **Đã chốt (`DEC-QUIZ-01`, 15/12/2026):** MVP v1.0 chỉ hỗ trợ trắc nghiệm 1 đáp án đúng (MCQ `2–6` lựa chọn `A–F`); tự luận ngắn chuyển sang Phase 2. |
| D-09 | Tài liệu nội bộ cần mã hóa khi truyền, khi lưu, hay cả hai; ai quản lý khóa và backup? | FR-014; yêu cầu NFR bảo mật bổ sung nếu được phê duyệt | Chưa thể đánh giá tuân thủ yêu cầu bảo vệ file; cần quyết định và bằng chứng cấu hình/kiểm thử storage. |
| D-10 | Chốt phiên bản OpenAPI và endpoint prefix nào là hợp đồng chuẩn? | FR-070–071, UC-13, NFR-007 | Tài liệu đầu vào khác nhau về phiên bản OpenAPI và đường dẫn HRM; cần đối chiếu với Swagger backend trước tích hợp. |
| D-11 | AI Tutor có đưa vào phạm vi nghiệm thu UAT chính thức không? | FR-080–082, UC-15; Backend AI RAG (PR #64) & Frontend drawer (PR #65–#66) đã triển khai | **Đã chốt:** tạm tính là mục bổ sung ngoài 44 ca UAT MVP đợt này (`N/A`); sẽ bổ sung kịch bản manual/E2E riêng nếu mở rộng nghiệm thu ở đợt kế tiếp. |

## 5. Khoảng trống ưu tiên và đề xuất bổ sung test

1. **P0 — Verify lại Staging sau PR #68, #70, #71 & RBAC theo ma trận:** Đã merge fix `BUG-OPS-02` (JWT `45m`, PR #68 @ `924c455`), `ST-01`/`CF-03`/`CF-05` (PR #70 @ `a0a6374`) và 4 bug FE (`BUG-FE-01..04`, PR #71 @ `3e91516`). Cần chạy lại regression xác nhận trên Staging mới và bổ sung E2E cho các vai trò/route nhạy cảm, nhất là quyền xem nội dung/đáp án, thao tác HR/ADMIN và scope TRAINER.
2. **P1 — AI Tutor (RAG) UAT:** quyết định đưa vào phạm vi nghiệm thu hay giữ N/A; nếu đưa vào, bổ sung test E2E/UAT cho `POST /ai/chat`, trích dẫn nguồn và rate limit.
3. **P1 — Assignment end-to-end:** bổ sung luồng giao khóa/lộ trình → người học nhìn thấy enrollment → hoàn tất → trạng thái/report cập nhật; unit tests hiện có không thay thế luồng tích hợp.
4. **P1 — Reminder/email:** kiểm tra cron timezone, D-3/D-1/D-0, dedupe sau gia hạn và tình huống mailer lỗi trên môi trường tích hợp.
5. **P1 — User management/profile/course authoring UI:** chưa thấy bộ frontend component test; bổ sung UI E2E/UAT cho validation, loading, lỗi và dữ liệu rỗng.
6. **P1 — NFR production:** kiểm thử tải 150 concurrent cùng threshold và chạy backup/restore, dependency failure khi NFR-011 được định lượng.

## 6. Tài liệu tham chiếu

- [Những vấn đề còn thiếu / cần hoàn thiện](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/PROJECT-GAPS.md)
- [SRS](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md)
- [Use Cases](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md)
- [User Stories & Acceptance Criteria](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md)
- [Kế hoạch Test Case](./TestCase_plan.md)
- [Test Case Catalog](./TEST-CASE-CATALOG.md)
- [Bộ Test Thủ Công](./MANUAL-TEST-CASE-SUITE.md)
- [Kết quả quét 44/44 Test Thủ Công](./full-44-manual-test-results.md)
- [Danh sách Bug theo thành viên](./other-members-bug-fix-list.md)
- [Báo cáo hiện trạng triển khai hệ thống](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/summaryHeThong.md)
- [Business Rules Catalog](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-RULES-CATALOG.md)
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md)
- [CI workflow](../../.github/workflows/ci.yml)
- [Prisma schema](../../backend/prisma/schema.prisma)
