# Tổng hợp Hiện trạng, Chức năng & Quyết định Nghiệp vụ Phân hệ Quiz

> **Cập nhật hiện trạng (01/01/2027 — `develop` sau PR #101–#124):**
> Bảng thông tin ngày `17/12/2026` và 5 quyết định chốt nghiệm thu MVP v1.0 (`DEC-QUIZ-01`–`DEC-QUIZ-05`) bên dưới được giữ nguyên làm hồ sơ phê duyệt lịch sử. Từ PR #101–#106 và PR #124, phân hệ Quiz đã được nâng cấp bổ sung:
> - **Phiên thi bền vững & Snapshot đề thi (PR #101):** Bổ sung bảng PostgreSQL `quiz_sessions` (`QuizSession`, tổng schema toàn hệ thống hiện là 24 models, 11 migrations) lưu `QuizSnapshot` bất biến với ân hạn mạng 15 giây; `POST /quizzes/:id/start` khởi tạo/khôi phục phiên và trả `attemptId`; `POST /quizzes/:id/submit` bắt buộc `attemptId` (chống gửi đúp bằng `idempotencyKey = attemptId`), chấm điểm từ snapshot và lưu `versionId` (SHA-256 trên thứ tự biên soạn UUID v7) cùng `quizSnapshot` vào `QuizAttempt`; phiên quá hạn ghi nhận `EXPIRED` (`0%`, trả `422`).
> - **Trộn thứ tự câu hỏi, ẩn câu hỏi trước phiên & Khóa lạc quan cấu hình đề (PR #124):** Bổ sung cột `Quiz.shuffleQuestions` (migration #11, mặc định `true`) trộn thứ tự câu hỏi 1 lần bằng Fisher–Yates cho mỗi lượt mới (giữ nguyên khi F5/resume, giữ nguyên phương án `options`, chỉ áp dụng cho lượt mới và không tạo `versionId` mới); `GET /quizzes/:id` với `EMPLOYEE` chưa bắt đầu phiên chỉ trả `questionCount`, lịch sử lượt thi và `questions: []`; `PUT /quizzes/:id` hỗ trợ khóa lạc quan `expected` trả `409 CONFLICT` và ghi thêm `shuffleQuestions` (`Bật`/`Tắt`) vào nhật ký `QUIZ_SETTINGS_CHANGE`.
> - **Lịch sử phiên bản đề thi & Quyền xóa bảo toàn dữ liệu:** Bổ sung 2 endpoint `GET /quizzes/:id/versions` và `GET /quizzes/:id/versions/:versionId` (tổng REST API toàn hệ thống: 16 controllers / 91 endpoints) cho `ADMIN` và `TRAINER` chủ khóa xem lại các phiên bản đề cũ theo thứ tự biên soạn UUID v7; `DELETE /quizzes/:id` hiện chặn **cả `ADMIN` và `TRAINER`** (`422`) khi đã có lượt thi hoặc phiên thi đang mở; `DELETE /questions/:id` xóa mềm bảo toàn snapshot.
> - **Audit Log & Kiểm thử:** Ghi nhận 9 hành động kiểm toán Quiz/Question trong bộ 35 hành động `UserAuditAction`; kiểm thử tự động đạt **26/26** ca runtime trong `quiz.service.spec.ts` (**269/269** unit tests toàn Backend trên 17 suites), **27/27** API E2E và **26** Playwright UI Smoke E2E chạy trên CI.

## 1. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| **Dự án** | Corporate LMS — NovaTech Solutions (`DT02`) |
| **Phạm vi** | Phân hệ Bài kiểm tra & Ngân hàng câu hỏi (`Quiz`, `Question`, `QuizAttempt`) |
| **Phiên bản** | `1.0` — Baseline chốt nghiệm thu MVP |
| **Ngày cập nhật** | `17/12/2026` (đối chiếu nhánh `develop` @ `171fab8`, sau PR #70, #71 & #72) |
| **Người chốt nghiệp vụ / Test Lead** | Đức Huy (BA / Test Lead) |
| **Căn cứ xác minh** | Mã nguồn Backend/Frontend, Prisma Schema, Unit Tests (`188/188 PASS` toàn Backend; `17/17 PASS` phân hệ Quiz), E2E Tests, Kết quả quét Staging (`44/44` ca) và bộ tài liệu BA/QA hiện hành |

### Quy ước nhãn trạng thái trong tài liệu

| Nhãn trạng thái | Ý nghĩa |
|---|---|
| **Đã triển khai** | Đã xác minh trực tiếp trong mã nguồn Backend, Database Schema, Frontend UI và có kiểm thử bao phủ. |
| **Có cấu hình** | Hành vi điều khiển được qua dữ liệu cấu hình trên từng bản ghi hoặc biến môi trường đang có hiệu lực. |
| **Đã chốt chính sách MVP v1.0** | Quyết định nghiệp vụ đã được BA / Product Owner phê duyệt chính thức cho đợt nghiệm thu MVP v1.0 (đóng trạng thái `TBC`). |
| **Ngoài phạm vi MVP (Phase 2)** | Hạng mục được thống nhất dời sang giai đoạn mở rộng tiếp theo, không tính là lỗi/thiếu sót của MVP v1.0. |

---

## 2. Tóm tắt Trạng thái Kiểm thử & Sẵn sàng Nghiệm thu

| Cấp độ kiểm thử | Trạng thái | Bằng chứng xác minh | Ghi chú |
|---|---|---|---|
| **Unit Test Backend** | **17/17 PASS** *(toàn Backend `188/188 PASS`)* | [quiz.service.spec.ts](../../backend/src/quiz/quiz.service.spec.ts) | Bao phủ chấm điểm `BR-01`, gợi ý ôn tập `BR-03` + fallback, ràng buộc `1-1` Module–Quiz, ẩn đáp án theo role, chặn vượt `maxAttempts`, import Excel `.xlsx` (`append`/`replace`), khóa phiên `/start` chống F5 & hết giờ, quyền xóa/hủy xuất bản, cố định thứ tự câu hỏi UUID v7 (`ST-01`) & điểm chuẩn động (`CF-03`). |
| **E2E Automation (Playwright)** | **PASS** | [lms-e2e.spec.ts](../../e2e/tests/lms-e2e.spec.ts) (`TC06`), [week5-regression.spec.ts](../../e2e/tests/week5-regression.spec.ts) (`TC16`), [week4-reports.spec.ts](../../e2e/tests/week4-reports.spec.ts) | Xác minh luồng nộp trượt → lấy gợi ý ôn tập → thi lại đạt (`TC06`), chặn `422 BR02_LOCK_CONSTRAINT` khi mở quiz đang khóa (`TC16`) và báo cáo điểm quiz. |
| **Manual UAT Staging (`MT-026`–`MT-031`)** | **6/6 PASS** *(0 bug code)* | [full-44-manual-test-results.md](./full-44-manual-test-results.md) | Toàn bộ 6 ca Quiz (kèm 2 ca Competency `MT-036`–`MT-037`) đã UAT chéo **PASS** trên Staging (`de37957`). |
| **Điểm cần chạy xác nhận cuối khi UAT** | **1 bước nhỏ ở `MT-031`** | [quizzes/[id]/page.tsx](../../frontend/src/app/%28portal%29/quizzes/%5Bid%5D/page.tsx) | Cần tạo 1 đề thi thử đặt `timeLimitMin = 1` phút trên trình duyệt để quan sát trực tiếp đồng hồ đếm về `00:00` và tự động nộp bài (`auto-submit`). |

---

## 3. Tổng hợp Kiến trúc & Chức năng Quiz (**Đã triển khai**)

### 3.1 Mô hình dữ liệu (`Prisma Schema`)

Tham chiếu: [schema.prisma](../../backend/prisma/schema.prisma)

- **`Quiz` (`quizzes`):** Quan hệ **`1-1`** với `Module` (`moduleId @unique`). Lưu `title`, `passingScore` (`Decimal(5,2)`, mặc định `70`), `timeLimitMin` (`Int?`, tùy chọn), `quizType` (`MODULE` | `FINAL`, mặc định `MODULE`), `maxAttempts` (`Int`, mặc định `3`), `isPublished` (`Boolean`, mặc định `false`).
- **`Question` (`questions`):** Quan hệ `N-1` với `Quiz` và `N-1` tùy chọn với `Lesson` (`relatedLessonId`). Lưu `questionText`, `options` (`Json` mảng `[{ key, text }]`), `correctAnswer`, `skillName`, `explanation`, `conceptTag`, `isActive` (mặc định `true`) và hỗ trợ **xóa mềm** (`deletedAt`) để bảo toàn lịch sử bài làm.
- **`QuizAttempt` (`quiz_attempts`):** Lưu lịch sử từng lượt thi của học viên gồm `userId`, `quizId`, `score` (`0–100`), `isPassed`, `attemptNumber`, `status` (`ACTIVE` | `SUBMITTED` | `EXPIRED`), `answers` (snapshot JSON đáp án đã nộp), `startedAt`, `expiresAt`, `submittedAt`.

### 3.2 Danh mục REST API & Ma trận Phân quyền (`RBAC`)

Tham chiếu: [quiz.controller.ts](../../backend/src/quiz/quiz.controller.ts), [quiz.dto.ts](../../backend/src/quiz/quiz.dto.ts), [quiz.service.ts](../../backend/src/quiz/quiz.service.ts)

| Phương thức & Endpoint (`/api/v1/...`) | `EMPLOYEE` | `TRAINER` (Chủ khóa) | `TRAINER` (Khác) | `HR` | `ADMIN` | Mục đích & Ràng buộc chính |
|---|:---:|:---:|:---:|:---:|:---:|---|
| `POST /modules/:moduleId/quiz` | `403` | **Cho phép** | `403` | `403` | **Cho phép** | Tạo Quiz nháp (`isPublished=false`) gắn `1-1` với Module; tạo trùng trả `409 CONFLICT`; truyền `isPublished=true` ngay khi tạo trả `422`. |
| `PUT /quizzes/:id` | `403` | **Cho phép** | `403` | `403` | **Cho phép** | Cập nhật `passingScore` (`70–100`), `timeLimitMin` (`1–240` hoặc `null`), `maxAttempts` (`1–20`), `isPublished`. Cả `TRAINER` và `ADMIN` đều bị chặn `422` nếu xuất bản khi `< 1` câu hỏi active. Chặn `TRAINER` hủy xuất bản khi có học viên `IN_PROGRESS`. |
| `DELETE /quizzes/:id` | `403` | **Có điều kiện** | `403` | `403` | **Toàn quyền** | `TRAINER` chỉ xóa được khi đề chưa có lượt thi nào và (nếu đang xuất bản) khóa học không có học viên `IN_PROGRESS`. `ADMIN` có quyền xóa quản trị trong transaction. |
| `GET /quizzes/:id` | **Theo mở khóa** | **Full đáp án** | `404` | **Ẩn đáp án** *(khóa đã publish)* | **Full đáp án** | `EMPLOYEE` được kiểm tra qua `AccessService` (`403 NOT_ENROLLED` / `422 BR02_LOCK_CONSTRAINT`), chỉ nhận câu hỏi active đã ẩn `correctAnswer` & `explanation` kèm thống kê lượt thi và `activeSession`. |
| `POST /quizzes/:id/start` | **Cho phép** | `403` | `403` | `403` | `403` | Khởi tạo hoặc khôi phục phiên thi tính giờ trên Redis (`lms:quiz:session:{quizId}:{userId}`) + bộ nhớ cục bộ; chống `F5` reset đồng hồ; chặn `422 QUIZ_MAX_ATTEMPTS_REACHED` nếu hết lượt. |
| `POST /quizzes/:id/submit` | **Cho phép** | `403` | `403` | `403` | `403` | Chấm điểm tự động trên các câu active; ân hạn mạng `15 giây` khi kiểm tra hết giờ (quá hạn ghi `EXPIRED`, `0%`); phát sự kiện `QUIZ_ATTEMPT_COMPLETED`. |
| `GET /quizzes/:id/retake-suggestions` | **Cho phép** | *(Theo lịch sử cá nhân)* | *(Theo lịch sử cá nhân)* | *(Theo lịch sử cá nhân)* | *(Theo lịch sử cá nhân)* | Trả danh sách bài học gợi ý ôn tập từ lượt thi gần nhất chưa đạt (`BR-03`), ưu tiên `relatedLessonId` của câu sai, fallback về bài học đầu tiên của Module. |
| `POST /quizzes/:id/questions` | `403` | **Cho phép** | `403` | `403` | **Cho phép** | Thêm câu hỏi MCQ (`2–6` phương án, mã không trùng, `correctAnswer` khớp `options[].key`); tự kế thừa `Course.skillName` nếu không truyền `skillName`. |
| `PUT /questions/:id` | `403` | **Cho phép** | `403` | `403` | **Cho phép** | Cập nhật câu hỏi; chặn `TRAINER` tắt (`isActive=false`) câu hỏi active cuối cùng của đề đang xuất bản (`422`). |
| `DELETE /questions/:id` | `403` | **Cho phép** | `403` | `403` | **Cho phép** | Xóa mềm (`deletedAt = now`, `isActive = false`); chặn `TRAINER` xóa câu active cuối cùng của đề đang xuất bản (`422`). |
| `GET /quizzes/questions-template` | `403` | **Cho phép** | **Cho phép** | `403` | **Cho phép** | Tải tệp mẫu `mau-nhap-cau-hoi-quiz.xlsx` (gồm sheet `Cau_Hoi` và `Huong_Dan`). |
| `POST /quizzes/:id/questions/import-excel` | `403` | **Cho phép** | `403` | `403` | **Cho phép** | Nhập hàng loạt từ `.xlsx` (tối đa `5 MB`, `500` câu/lần, chế độ `append` hoặc `replace`), kiểm tra magic bytes ZIP/XLSX và báo lỗi chi tiết theo từng dòng. |

### 3.3 Trải nghiệm Giao diện Frontend (`Next.js`)

1. **Bảng biên soạn đề thi trong Course Builder ([quiz-manager-panel.tsx](../../frontend/src/components/features/quiz-manager-panel.tsx)):**
   - Khởi tạo đề nháp, chỉnh sửa cấu hình trực tiếp (`title`, `passingScore`, `timeLimitMin`, `maxAttempts`), bật/tắt xuất bản, xóa đề và mở trang xem thử.
   - Drawer thêm/sửa câu hỏi trắc nghiệm từ `2–6` phương án (`A`–`F`), đánh dấu đáp án đúng trực quan, nhập giải thích và bật/tắt hiển thị.
   - Modal tải file Excel mẫu và nhập câu hỏi hàng loạt (`append` / `replace`) kèm danh sách dòng lỗi chi tiết.
2. **Tổng quan bài kiểm tra tại Lớp học ([courses/[id]/page.tsx](../../frontend/src/app/%28portal%29/courses/%5Bid%5D/page.tsx)):**
   - Hiển thị banner chúc mừng mở khóa Quiz ngay khi học viên hoàn thành bài giảng bắt buộc cuối cùng của học phần.
   - Hiển thị 4 thẻ thông số (Số câu hỏi, Thời gian, Điểm chuẩn đạt, Số lượt đã làm/tối đa), bảng lịch sử các lần làm bài kèm `Điểm cao nhất`, khối gợi ý ôn lại các bài giảng trong học phần khi chưa đạt, và nút hành động theo ngữ cảnh (`Bắt đầu làm bài` / `Tiếp tục làm bài` / `Làm lại bài` / `Đã hết lượt làm bài`).
3. **Phòng thi trực tuyến ([quizzes/[id]/page.tsx](../../frontend/src/app/%28portal%29/quizzes/%5Bid%5D/page.tsx)):**
   - Đồng bộ phiên thi với `POST /quizzes/:id/start`, đếm ngược thời gian thực (đổi cảnh báo đỏ khi còn `<= 2 phút`), tự nộp bài khi về `00:00`.
   - Lưu nháp đáp án đang chọn và cờ đánh dấu câu hỏi (`Đánh dấu` xem lại) vào `sessionStorage` gắn theo `startedAt` của phiên thi để giữ nguyên trạng thái khi nhấn `F5`.
   - Bảng điều hướng nhanh theo số thứ tự câu hỏi; chặn nộp thủ công nếu còn câu hỏi chưa chọn đáp án; cảnh báo xác nhận khi tạm rời phòng thi đang đếm giờ.

### 3.4 Tích hợp Hậu xử lý sau khi Nộp bài (`Event-Driven`)

Khi học viên nộp bài (hoặc phiên thi bị ghi nhận `EXPIRED`), `QuizService` phát sự kiện `DomainEvents.QUIZ_ATTEMPT_COMPLETED` kích hoạt 3 luồng đồng bộ độc lập:
1. **Tiến độ & Mở khóa ([progress.service.ts](../../backend/src/progress/progress.service.ts), [access.service.ts](../../backend/src/progress/access.service.ts)):** Tính lại `%` hoàn thành của `CourseEnrollment` và `PathEnrollment` (`tổng mục = bài học bắt buộc + quiz đã xuất bản`); tự động mở khóa học phần/khóa học kế tiếp khi đạt.
2. **Ma trận năng lực ([competency.service.ts](../../backend/src/competency/competency.service.ts)):** Lấy điểm cao nhất (`bestScore`) của học viên trên từng Quiz rồi tính trung bình cộng theo `skillName` cập nhật vào bảng `CompetencyMatrix`.
3. **Thông báo ([notifications.service.ts](../../backend/src/notifications/notifications.service.ts)):** Tạo thông báo trong ứng dụng `QUIZ_PASSED` hoặc `QUIZ_FAILED` cho học viên, chống trùng bằng `dedupeKey = quiz:attempt:{attemptId}:{userId}`.

---

## 4. Quyết định Chính thức Chốt các Điểm Mở (`TBC`) cho MVP v1.0

Bảng dưới đây ghi nhận quyết định chính thức của BA / Test Lead ngày `15/12/2026` để đóng các điểm `TBC` liên quan đến phân hệ Quiz trước nghiệm thu MVP v1.0:

| Mã Quyết định | Tham chiếu Quy tắc / Gap | Vấn đề cần chốt trước đó (`TBC`) | Quyết định Chính thức cho MVP v1.0 (**Đã chốt**) | Hệ quả đối với Code & Kiểm thử UAT |
|---|---|---|---|---|
| **DEC-QUIZ-01** | `GAP-16`, `D-08`, `SRS` Mục 1.2 & 9.9 | Tài liệu kỹ thuật nêu 200 câu MCQ, nhưng một tài liệu roadmap cũ nhắc tới cả MCQ và tự luận ngắn (`short-answer`). | **Chốt MVP v1.0 chỉ hỗ trợ câu hỏi trắc nghiệm 1 đáp án đúng (MCQ từ `2–6` lựa chọn `A–F`).** Dạng câu hỏi nhiều đáp án đúng và tự luận ngắn chính thức chuyển sang **Ngoài phạm vi MVP (Phase 2)**. | Giữ nguyên Schema/DTO/Service/UI hiện tại. Đóng câu hỏi mở `D-08` và chuyển `GAP-16` sang backlog Phase 2. |
| **DEC-QUIZ-02** | `BR-01`, `BRC-01`, `BRC-02`, `GAP-06`, `GAP-15` | 1) Có cho phép học viên thi lại sau khi đã Đạt (`isPassed = true`) không?<br/>2) Ngưỡng điểm đạt tối thiểu có đổi qua biến môi trường `QUIZ_PASS_MIN` không? | 1) **Cho phép học viên thi lại để cải thiện `bestScore` miễn còn lượt (`remainingAttempts > 0` theo `maxAttempts`)**, phù hợp với công thức Ma trận năng lực lấy `bestScore`.<br/>2) **Biến `QUIZ_PASS_MIN` (cùng các biến `COMPETENCY_*_MIN`) đã được gỡ khỏi `env.validation.ts`; điểm chuẩn đạt được cấu hình trực tiếp trên từng đề trong khoảng `70–100%`** (mặc định `70%`) → **đóng phần Quiz của `GAP-06`**. | Giữ nguyên nút `"Làm lại bài"` trên UI và logic kiểm tra lượt của BE. Khi UAT `MT-029`/`MT-030`, việc còn thấy nút làm lại sau khi đạt (nếu còn lượt) là **đúng thiết kế**. |
| **DEC-QUIZ-03** | `BR-07`, `BRC-03`, `BRC-13`, `GAP-02`, `GAP-15` | Phân biệt hành vi giữa `quizType = MODULE` và `FINAL` như thế nào? Có bắt buộc bắn cảnh báo riêng `FINAL_FAILED_ALERT` cho HR/Trainer trong MVP không? | **Chốt MVP v1.0 đối xử đồng nhất mọi Quiz theo cấp Học phần (Module):**<br/>- Mở khóa tuần tự theo thứ tự Course → Module → Bài học bắt buộc → Quiz.<br/>- Lộ trình hợp lệ khi mọi khóa học đã xuất bản và **học phần cuối cùng của lộ trình có bài Quiz đã xuất bản**.<br/>- Thông báo kết quả gửi thống nhất `QUIZ_PASSED` / `QUIZ_FAILED` cho học viên.<br/>- Việc tách quy tắc riêng cho `FINAL` Quiz và cảnh báo `FINAL_FAILED_ALERT` chuyển sang **Phase 2**. | Không cần thêm dropdown `quizType` trên `QuizManagerPanel` ở v1.0. Kết quả kiểm định lộ trình ở `MT-016` và thông báo quiz hiện hành hoàn toàn khớp chuẩn. |
| **DEC-QUIZ-04** | `BR-03`, `BRC-04`, `AC-UC10-04`, `MT-029` | Backend gợi ý bài ôn tập theo `relatedLessonId` của câu sai (fallback bài đầu module), còn UI lớp học gợi ý ôn lại toàn bộ bài giảng trong học phần vừa trượt. | **Chốt MVP v1.0 chấp nhận thiết kế bổ trợ 2 tầng hiện tại:**<br/>- **Tầng API (`POST /submit` & `GET /retake-suggestions`):** Trả `suggestedLessons` theo `relatedLessonId` của câu trả lời sai (fallback bài đầu tiên của học phần).<br/>- **Tầng UI Lớp học (`/courses/:id`):** Khi học viên có lượt làm chưa đạt, hiển thị khối gợi ý ôn lại danh sách bài giảng của học phần đó để điều hướng học lại ngay.<br/>- Tính năng gắn `relatedLessonId` từng câu trên giao diện Course Builder đưa vào cải tiến UX Phase 2. | Không phát sinh bug lệch FE ↔ BE trong đợt nghiệm thu 44 ca MVP v1.0; cả kiểm thử API (`TC06`, `MT-029`) và kiểm thử UI lớp học đều đạt tiêu chí. |
| **DEC-QUIZ-05** | `AC-UC05-02`, `AC-UC05-05` | Tài liệu `ACCEPTANCE-CRITERIA.md` cũ ghi `AC-UC05-05` ở trạng thái `Cần xác nhận` về việc `ADMIN` có bị chặn xuất bản đề thi `0` câu hỏi giống `TRAINER` hay không. | **Chốt thống nhất cả `TRAINER` và `ADMIN` đều không được xuất bản đề thi khi chưa có ít nhất `1` câu hỏi đang hoạt động (`isActive = true`, chưa xóa mềm).** | Đã khớp 100% với code tại `QuizService.updateQuiz` & `createQuizForModule` và đã được chứng minh bằng unit test số 16 trong `quiz.service.spec.ts`. |

---

## 5. Chuẩn hóa Tiêu chí Nghiệm thu (`AC`) & Kịch bản Test Thủ công (`MT-026`–`MT-031`)

Bảng dưới đây chuẩn hóa Expected Result của 6 kịch bản kiểm thử Quiz trong bộ 44 ca UAT theo đúng các quyết định `DEC-QUIZ-01`..`05`:

| Mã TC | Tên kịch bản & Ưu tiên | Truy vết `FR` / `UC` / `AC` | Kết quả mong đợi chuẩn hóa (Baseline nghiệm thu v1.0) | Trạng thái Staging (`de37957`) |
|---|---|---|---|---|
| **MT-026** | Tạo quiz và câu hỏi hợp lệ (`P0`) | `FR-040`, `FR-041`; `UC-05`; `AC-UC05-02`, `AC-UC05-04`, `AC-UC05-05` | - Tạo Quiz nháp thành công (`201`, `isPublished=false`), cấu hình hợp lệ trong ngưỡng `passingScore` `70–100%`, `timeLimitMin` `1–240` phút (hoặc để trống), `maxAttempts` `1–20`.<br/>- Thêm câu hỏi MCQ (`2–6` phương án `A–F`, 1 đáp án đúng) hoặc import `.xlsx` hợp lệ thành công (`201`).<br/>- Xuất bản Quiz khi có `0` câu active bị chặn `422 UNPROCESSABLE_ENTITY` đối với **cả `TRAINER` và `ADMIN`**; khi có `>= 1` câu active thì xuất bản thành công (`200`). | **PASS** |
| **MT-027** | Không tạo quiz trùng trong cùng module (`P1`) | `FR-040`, `BR-07`; `UC-05`; `AC-UC05-01` | - Mỗi Module chỉ gắn tối đa `1` Quiz. Gọi tạo Quiz thứ hai trên Module đã có Quiz bị từ chối `409 CONFLICT` (UI chỉ hiển thị khung quản trị đề hiện có, không hiện nút tạo mới). | **PASS** |
| **MT-028** | Không lộ đáp án trước khi nộp (`P0`) | `FR-042`, `NFR-003`; `UC-05`, `UC-10`; `AC-UC05-03`, `AC-UC10-05` | - `EMPLOYEE` gọi `GET /api/v1/quizzes/:id` nhận danh sách câu hỏi active nhưng **không có** trường `correctAnswer` và `explanation`.<br/>- Các vai trò `TRAINER` / `HR` / `ADMIN` không thể gọi `POST /start` hoặc `POST /submit` (`403 AUTH_FORBIDDEN`), xem thử đề không sinh bản ghi `QuizAttempt`. | **PASS** |
| **MT-029** | Nộp quiz trượt, gợi ý ôn tập và thi lại (`P0`) | `FR-043`, `FR-045`, `BR-01`, `BR-03`; `UC-10`; `AC-UC10-01`, `AC-UC10-02`, `AC-UC10-04` | - Nộp điểm `< passingScore`: trả `isPassed=false`, API trả mảng `suggestedLessons` (theo `relatedLessonId` hoặc fallback bài đầu học phần), UI lớp học hiển thị khối gợi ý ôn lại bài giảng của học phần; tạo thông báo `QUIZ_FAILED`.<br/>- Thi lại đạt `>= passingScore`: trả `isPassed=true`, `suggestedLessons=[]`, cập nhật tiến độ mở khóa chặng kế tiếp, đồng bộ `bestScore` sang `CompetencyMatrix` và tạo thông báo `QUIZ_PASSED`.<br/>- Nếu đã Đạt nhưng vẫn còn lượt (`remainingAttempts > 0`), học viên vẫn được phép làm lại để cải thiện `bestScore` (`DEC-QUIZ-02`). | **PASS** |
| **MT-030** | Giới hạn lượt thi (`P0`) | `FR-043`, `BR-04`; `UC-10`; `AC-UC10-03` | - Khi số lượt đã thực hiện chạm `maxAttempts`, UI khóa nút bắt đầu làm bài và hiển thị badge `"Đã hết lượt làm bài (X/X)"`; gọi trực tiếp API `POST /start` hoặc `POST /submit` bị từ chối `422 QUIZ_MAX_ATTEMPTS_REACHED` và không sinh thêm `QuizAttempt`. | **PASS** |
| **MT-031** | Hết giờ và F5 khi làm quiz (`P1`) | `FR-044`; `UC-10`; `AC-UC10-06`, `AC-UC10-07` | - Bắt đầu bài thi có `timeLimitMin` gọi `POST /quizzes/:id/start` cố định `startedAt`/`expiresAt` trên máy chủ.<br/>- Chọn đáp án và nhấn `F5`: các đáp án đã chọn + cờ đánh dấu câu hỏi được khôi phục nguyên vẹn, đồng hồ tiếp tục đếm lùi từ thời gian còn lại của server (không reset).<br/>- Khi đồng hồ chạm `00:00`: trình duyệt tự động nộp bài (`auto-submit`). Nếu nộp trễ quá hạn server (+ `15s` ân hạn), server khóa phiên, ghi nhận 1 lượt `EXPIRED` (`0%`, `isPassed=false`) và trả `422`. | **PASS\*** *(Đã PASS API & F5; cần chạy nốt 1 đề `1 phút` chờ `00:00` khi UAT tay)* |

---

## 6. Đối chiếu Truy vết tới Bộ Tài liệu Dự án

Tài liệu này đóng vai trò là bản chốt quy chiếu tập trung cho phân hệ Quiz, liên kết trực tiếp với các tài liệu hiện có trong `docs/`:

- **Báo cáo rà soát xung đột & hướng xử lý liên phân hệ:** [QUIZ-CONFLICTS-AND-RESOLUTIONS.md](./QUIZ-CONFLICTS-AND-RESOLUTIONS.md) (`CF-01`–`CF-06`).
- **Đặc tả yêu cầu phần mềm:** [SRS.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md) — Mục `1.2`, `3.5` (`FR-040`–`FR-045`), `4` (`BR-01`–`BR-04`, `BR-07`) và Mục `9.9`.
- **Danh mục quy tắc nghiệp vụ:** [BUSINESS-RULES-CATALOG.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-RULES-CATALOG.md) — Mục `2` (`BRC-01`–`BRC-06`), Mục `3` (`BRC-09`, `BRC-12`, `BRC-13`) và Mục `6` (câu hỏi mở `1, 2, 3, 5`).
- **Tiêu chí nghiệm thu:** [ACCEPTANCE-CRITERIA.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md) — `UC-05` (`AC-UC05-01`–`08`) và `UC-10` (`AC-UC10-01`–`08`).
- **Đặc tả ca sử dụng:** [USE-CASES.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/USE-CASES.md) — `UC-05` (Quản lý quiz và ngân hàng câu hỏi) và `UC-10` (Làm quiz và xem kết quả).
- **Phân tích khoảng trống dự án:** [PROJECT-GAPS.md](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/PROJECT-GAPS.md) — `GAP-01` (Đã đóng), `GAP-02`, `GAP-06`, `GAP-15`, `GAP-16`.
- **Ma trận truy vết & Bộ kiểm thử:** [TRACEABILITY-MATRIX.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md) (`FR-040–045`, `D-08`), [TEST-CASE-CATALOG.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TEST-CASE-CATALOG.md) (`LMS-TC-15`–`18`), [MANUAL-TEST-CASE-SUITE.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/MANUAL-TEST-CASE-SUITE.md) (`MT-026`–`MT-031`).
