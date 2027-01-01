# Đánh giá Cấu trúc Logic Phân hệ Quiz

> **Cập nhật trạng thái (01/01/2027 — `develop` sau PR #101–#124):**
> Bản đánh giá ngày `17/12/2026` bên dưới được giữ nguyên làm mốc lịch sử MVP v1.0. Tại PR #101 và PR #124, điểm cấu trúc **`ST-04`** (phiên thi bền vững & `idempotencyKey`) đã được khắc phục và phần trộn câu hỏi của **`ST-03`** đã được triển khai:
> - Bổ sung bảng PostgreSQL `quiz_sessions` (`QuizSession`) lưu bền vững phiên thi đang mở kèm `QuizSnapshot` bất biến và ân hạn mạng 15 giây.
> - Mở rộng `quiz_attempts` với `quiz_snapshot`, `version_id` (SHA-256 theo thứ tự biên soạn UUID v7), `total_questions`, `correct_count`, đồng thời kích hoạt `idempotencyKey = attemptId` khi nộp bài qua `POST /quizzes/:id/submit` (bắt buộc `attemptId` từ `POST /quizzes/:id/start`).
> - **`ST-03` (Triển khai `shuffleQuestions` tại PR #124):** Bổ sung `Quiz.shuffleQuestions` (migration #11, mặc định `true`) trộn thứ tự câu hỏi 1 lần bằng Fisher–Yates cho mỗi lượt mới (giữ nguyên khi F5/resume, giữ nguyên thứ tự phương án, không tạo `versionId` mới); đồng thời ẩn danh sách câu hỏi trên `GET /quizzes/:id` trước khi `EMPLOYEE` bắt đầu phiên (`questionCount`, `questions: []`) và áp dụng khóa lạc quan `expected` trên `PUT /quizzes/:id`. Hai hạng mục còn lại của `ST-03` (`shuffleOptions` và rút ngẫu nhiên `questionsPerAttempt` từ ngân hàng câu hỏi) tiếp tục giữ ở Phase 2.
> - Bổ sung `GET /quizzes/:id/versions` & `/:versionId` để tra cứu snapshot đề thi cũ theo thứ tự biên soạn UUID v7 và siết `DELETE /quizzes/:id` chặn cả `ADMIN` lẫn `TRAINER` (`422`) khi đã có lượt thi hoặc phiên thi đang mở.
> - Số liệu kiểm thử hiện tại: `269/269` Backend unit tests (17 suites, gồm `26` ca Quiz tại `quiz.service.spec.ts`), `27/27` API E2E và `26` Playwright UI Smoke E2E trên CI.

## 1. Thông tin tài liệu & Kết luận tổng quan

| Thuộc tính | Giá trị |
|---|---|
| **Dự án** | Corporate LMS — NovaTech Solutions (`DT02`) |
| **Đối tượng đánh giá** | Cấu trúc dữ liệu & logic xử lý phân hệ Quiz (`Quiz`, `Question`, `QuizAttempt`, `QuizService`, `QuizManagerPanel`, `QuizExamPage`) |
| **Ngày đánh giá** | `17/12/2026` (cập nhật đồng bộ nhánh `develop` @ `171fab8`, sau PR #70, #71 & #72) |
| **Kết luận tổng quan** | **Đã hợp lý và đủ ổn định cho phạm vi MVP v1.0** (`188/188` Backend unit tests PASS, trong đó `17/17` thuộc Quiz; đáp ứng tốt luồng đào tạo doanh nghiệp tuần tự). Điểm `ST-01` (nhảy thứ tự câu khi sửa) đã được khắc phục ở mức MVP tại PR #70 (`43a5f7b`); còn **4 điểm nâng cấp cấu trúc (`ST-02` → `ST-05`)** (và mở rộng kéo thả `questionOrder` của `ST-01`) dành cho Phase 2 / Production. |

---

## 2. Những điểm cấu trúc ĐÃ hợp lý (Nên giữ nguyên)

1. **Quan hệ `Module 1 — 0..1 Quiz` (`moduleId @unique`):**
   - **Bằng chứng:** [schema.prisma](../../backend/prisma/schema.prisma) (model `Quiz`), [unlock-engine.ts](../../backend/src/progress/unlock-engine.ts).
   - **Lý do hợp lý:** Phù hợp trực tiếp với mô hình Corporate Onboarding LMS tuần tự (`Học đủ bài bắt buộc → Làm bài kiểm tra học phần → Mở khóa học phần kế tiếp`), giúp logic mở khóa và công thức tính `%` tiến độ đơn giản, minh bạch, tránh rối giao diện cho học viên.

2. **Cấu trúc phương án trả lời `options` dạng JSON `[{ key, text }]` (`2–6` lựa chọn `A–F`):**
   - **Bằng chứng:** [quiz.dto.ts](../../backend/src/quiz/quiz.dto.ts) (`QuizOptionItemDto`), [quiz.service.ts](../../backend/src/quiz/quiz.service.ts) (`normalizeAndValidateOptions`).
   - **Lý do hợp lý:** Đáp ứng linh hoạt cả câu hỏi Đúng/Sai (`2` lựa chọn) lẫn trắc nghiệm nhiều lựa chọn (`4–6` lựa chọn), dễ chuẩn hóa mã đáp án (`A–F`) và thuận tiện khi import hàng loạt từ tệp Excel `.xlsx`.

3. **Xóa mềm (`deletedAt`) kết hợp bật/tắt (`isActive`) trên bảng `Question`:**
   - **Bằng chứng:** [schema.prisma](../../backend/prisma/schema.prisma) (model `Question`), [quiz.service.ts](../../backend/src/quiz/quiz.service.ts) (`updateQuestion`, `deleteQuestion`).
   - **Lý do hợp lý:** Khi Giảng viên chỉnh sửa hoặc xóa câu hỏi, dữ liệu lịch sử `QuizAttempt` của các học viên trước đó vẫn được bảo toàn; đồng thời có lớp bảo vệ chặn xóa/ẩn câu hỏi active cuối cùng của đề đang xuất bản (`422 UNPROCESSABLE_ENTITY`).

4. **Tách biệt luồng hậu nộp bài theo mô hình Event-Driven (`QUIZ_ATTEMPT_COMPLETED`):**
   - **Bằng chứng:** [quiz.service.ts](../../backend/src/quiz/quiz.service.ts), [progress.service.ts](../../backend/src/progress/progress.service.ts), [competency.service.ts](../../backend/src/competency/competency.service.ts), [notifications.service.ts](../../backend/src/notifications/notifications.service.ts).
   - **Lý do hợp lý:** Giữ cho nghiệp vụ chấm điểm Quiz độc lập, không bị lỗi chéo từ các phân hệ vệ tinh; sau khi nộp bài hệ thống tự động đồng bộ tiến độ mở khóa, cập nhật `CompetencyMatrix` theo `bestScore` và phát thông báo `QUIZ_PASSED` / `QUIZ_FAILED`.

---

## 3. 5 điểm cấu trúc CHƯA hợp lý / Bất cập thực tế (`ST-01` → `ST-05`)

### `ST-01` — Thứ tự câu hỏi (`ĐÃ KHẮC PHỤC MỨC MVP tại PR #70 @ 43a5f7b`; Phase 2 bổ sung kéo thả)
- **Mức độ ảnh hưởng:** **Cao** *(Trải nghiệm biên soạn & nhất quán đề thi)*
- **Thực tế hiện tại trong code:** Bảng `Question` trong [schema.prisma](../../backend/prisma/schema.prisma) chưa có cột `questionOrder`. Tại PR #70 (`43a5f7b`), `QuizService` đã bổ sung hàm `generateOrderedQuestionId()` sinh UUID v7 tuần tự theo thời gian (RFC 9562) khi tạo câu hỏi hoặc import Excel và đổi truy vấn sang `orderBy: { id: 'asc' }` tại [quiz.service.ts](../../backend/src/quiz/quiz.service.ts), có unit test xác minh tại [quiz.service.spec.ts](../../backend/src/quiz/quiz.service.spec.ts).
- **Trạng thái:**
  - **Đợt MVP v1.0 (Đã đóng — PR #70):** Đã loại bỏ lỗi nhảy câu hỏi xuống cuối đề khi chỉnh sửa nội dung mà không cần migration DB.
  - **Phase 2 (Nâng cấp DB nếu cần kéo thả):** Bổ sung cột `questionOrder Int` vào bảng `questions` (tương tự `moduleOrder` của `Module` và `lessonOrder` của `Lesson`) nếu nghiệp vụ cần sắp xếp/kéo thả lại thứ tự câu hỏi thủ công.

### `ST-02` — Có ô nhập `explanation` (Giải thích đáp án) nhưng học viên không bao giờ đọc được
- **Mức độ ảnh hưởng:** **Trung bình** *(Hiệu quả học tập)*
- **Thực tế trong code:** Giao diện soạn câu hỏi [quiz-manager-panel.tsx](../../frontend/src/components/features/quiz-manager-panel.tsx) (dòng `790–796`) có ô nhập *"Giải thích đáp án"*. Trước khi nộp bài, backend ẩn `explanation` (đúng nguyên tắc chống lộ đáp án). Tuy nhiên, **sau khi học viên nộp bài cũng chưa có màn hình Xem lại bài làm (Attempt Review)** để hiển thị lại câu nào đúng/sai kèm lời giải `explanation`.
- **Vấn đề thực tế:** Công sức nhập `explanation` của Giảng viên hiện chưa mang lại giá trị cho người học; học viên trượt chỉ biết điểm `%` tổng chứ không biết mình sai ở kiến thức nào.
- **Hướng khắc phục đề xuất:** Ở Phase 2, bổ sung cờ cấu hình `showReviewAfterSubmit` (hoặc chỉ mở lời giải sau khi đạt / hết lượt) và API/UI xem chi tiết một `QuizAttempt` đã nộp.

### `ST-03` — Chưa có cơ chế xáo trộn (`shuffle`) và rút đề ngẫu nhiên từ Ngân hàng câu hỏi
- **Mức độ ảnh hưởng:** **Trung bình** *(Chống học vẹt / chia sẻ đáp án)*
- **Thực tế trong code:** Mọi học viên và mọi lượt thi lại đều nhận **100% cùng bộ câu hỏi theo cùng một thứ tự** và cùng thứ tự phương án `A, B, C, D`. Bên cạnh đó, `Question` gắn cứng trực tiếp vào `quizId` (`1-N`) nên chưa thể tái sử dụng câu hỏi giữa các khóa học khác nhau (trừ khi import lại từ Excel).
- **Vấn đề thực tế:** Với chính sách cho phép thi lại nhiều lần (`maxAttempts` mặc định `3`, tối đa `20`), học viên dễ nhớ vị trí đáp án thay vì hiểu bản chất, hoặc dễ chia sẻ bộ đáp án cố định cho đồng nghiệp.
- **Hướng khắc phục đề xuất:** Ở Phase 2, thêm 2 cờ cấu hình trên `Quiz` là `shuffleQuestions` và `shuffleOptions`, kèm tùy chọn `questionsPerAttempt` (rút ngẫu nhiên $N$ câu từ tập câu hỏi lớn hơn của đề/ngân hàng câu hỏi dùng chung).

### `ST-04` — Thiếu khóa chống gửi đúp (`idempotencyKey` chưa dùng), thiếu `unique` lượt thi và chưa lưu phiên `ACTIVE` xuống DB
- **Mức độ ảnh hưởng:** **Cao khi lên Production** *(Toàn vẹn dữ liệu & concurrency)*
- **Thực tế trong code:**
  - Bảng `QuizAttempt` tại [schema.prisma](../../backend/prisma/schema.prisma) (dòng `277–301`) đã khai báo sẵn cột `idempotencyKey @unique`, nhưng `SubmitQuizDto` và `QuizService.submitQuiz` **chưa sử dụng cột này**.
  - Bảng `quiz_attempts` chưa có ràng buộc `@@unique([userId, quizId, attemptNumber])` và trường `userId` chưa khai báo Foreign Key tới bảng `users`.
  - Phiên thi đang chạy (`ActiveQuizSession`) hiện chỉ lưu trên Redis + `Map` cục bộ thay vì tạo bản ghi `QuizAttempt(status = 'ACTIVE')` trong PostgreSQL.
- **Vấn đề thực tế:**
  1. Nếu mạng chập chờn khiến client gửi 2 request `POST /submit` song song (race condition), hệ thống có rủi ro tạo trùng `attemptNumber` hoặc vượt `maxAttempts`.
  2. Nếu Redis khởi động lại trong lúc học viên đang làm bài, mốc `startedAt` / `expiresAt` của phiên thi đang mở bị mất.
- **Hướng khắc phục đề xuất:** Trước khi chạy Production, gắn `idempotencyKey` từ phiên thi vào `QuizAttempt.create`, bổ sung `@@unique([userId, quizId, attemptNumber])` + FK `userId -> users(id)`, và lưu bản ghi `ACTIVE` xuống DB khi gọi `POST /start`.

### `ST-05` — Một số trường dữ liệu trong cấu trúc đang dư thừa hoặc chưa đồng bộ trọng số
- **Mức độ ảnh hưởng:** **Thấp** *(Gọn gàng schema & khả năng mở rộng)*
- **Thực tế trong code:**
  - `Question.skillName` & `Question.conceptTag`: Có trong DB/DTO nhưng `CompetencyService` chỉ đọc `Course.skillName`, còn `conceptTag` chưa có luồng nào sử dụng.
  - `Quiz.quizType` (`MODULE` | `FINAL`): Có enum trong DB nhưng toàn bộ `UnlockEngine`, validator lộ trình, thông báo và UI đã đối xử đồng nhất mọi Quiz theo cấp học phần.
  - Mọi câu hỏi đều chia đều trọng số (`100 / tổng số câu`), chưa hỗ trợ cột `points` cho câu hỏi tình huống khó hơn câu lý thuyết.
- **Hướng khắc phục đề xuất:**
  - **MVP v1.0:** Giữ nguyên để không phá vỡ schema và `188/188` unit tests hiện có.
  - **Phase 2:** Dọn các trường không dùng hoặc bổ sung `points` nếu nghiệp vụ cần đề thi có trọng số điểm khác nhau giữa các câu.

---

## 4. Tóm tắt Lộ trình Nâng cấp Đề xuất

| Giai đoạn | Hạng mục xử lý | Lý do ưu tiên |
|---|---|---|
| **MVP v1.0 (Đợt này — ĐÃ HOÀN TẤT tại PR #70)** | **Giữ nguyên cấu trúc DB**; đã hoàn tất `CF-03` (bỏ số cứng `"70%"`, nội suy động `passingScore`) và `ST-01` (sinh UUID v7 tuần tự + đổi `orderBy: updatedAt -> id` tại `quiz.service.ts`), toàn bộ `188/188` unit tests PASS. | Giữ ổn định schema, tránh rủi ro migration sát hạn nghiệm thu nhưng đã khắc phục triệt để lỗi nhảy thứ tự câu khi sửa đề và thông điệp điểm chuẩn. |
| **Ưu tiên 1 (Phase 2 / Pre-Production — Đụng DB)** | `ST-01` (thêm cột `questionOrder`) + `ST-04` (kích hoạt `idempotencyKey`, `@@unique`, lưu phiên `ACTIVE` xuống DB) + `CF-04` (bắt buộc `/start` qua API) | Gom toàn bộ thay đổi liên quan DB/migration vào Phase 2 để bảo đảm toàn vẹn dữ liệu khi nhiều học viên nộp bài đồng thời. |
| **Ưu tiên 2 (Phase 2 — Nâng cao trải nghiệm thi)** | `ST-03` (`shuffleQuestions`/`shuffleOptions`, rút đề ngẫu nhiên) + `ST-02` (màn hình xem lại bài làm hiển thị `explanation`) + `ST-05` (trọng số `points` nếu cần) | Chống học vẹt khi thi lại nhiều lần và phát huy giá trị học tập của lời giải sau khi làm bài. |
