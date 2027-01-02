# Báo cáo Rà soát Xung đột Liên phân hệ & Tài liệu — Phân hệ Quiz

> **Cập nhật trạng thái (01/01/2027 — `develop` sau PR #101–#124):**
> Tài liệu dưới đây là bản chụp lịch sử tại mốc rà soát `17/12/2026` (giữ nguyên phân tích gốc). Tiến độ xử lý các điểm tồn đọng sau PR #101–#124:
> - **`CF-04` (Đã xử lý tại PR #101):** `POST /quizzes/:id/start` nay tạo/khôi phục phiên thi bền vững trong bảng PostgreSQL `QuizSession` kèm `QuizSnapshot` bất biến và trả `attemptId`; `POST /quizzes/:id/submit` bắt buộc truyền `attemptId` (kích hoạt chống gửi đúp `idempotencyKey = attemptId`).
> - **`CF-05` (Đã đồng bộ tiếp tại PR #101–#124):** `API-REFERENCE.md` đã đồng bộ đầy đủ 16 controllers / 91 endpoints, bao gồm `GET /quizzes/:id/versions*`, `Quiz.shuffleQuestions` (migration #11), ẩn câu hỏi trước khi mở phiên trên `GET /quizzes/:id` cho `EMPLOYEE` và khóa lạc quan `expected` (`409`) trên `PUT /quizzes/:id`.
> - **Độ phủ kiểm thử hiện tại:** `269/269` Jest unit tests (17 suites, trong đó `26` ca runtime tại `quiz.service.spec.ts`), `27/27` API E2E và `26` Playwright UI Smoke E2E trên CI.

## 1. Thông tin tài liệu

| Thuộc tính | Giá trị |
|---|---|
| **Dự án** | Corporate LMS — NovaTech Solutions (`DT02`) |
| **Phạm vi rà soát** | Giao cắt giữa phân hệ **Quiz** với **Competency Matrix**, **Progress & Unlock Engine**, **Reports & Dashboard**, **Course Builder UI**, **AI Tutor (RAG)** và **Bộ tài liệu BA / API / QA** |
| **Ngày rà soát** | `17/12/2026` (cập nhật đồng bộ nhánh `develop` @ `171fab8`, sau PR #70, #71 & #72 — `188/188` Backend unit tests PASS) |
| **Người phụ trách rà soát** | Đức Huy (BA / Test Lead) |
| **Tài liệu đi kèm** | [QUIZ-STATUS-AND-DECISIONS.md](./QUIZ-STATUS-AND-DECISIONS.md) |

---

## 2. Bảng Tổng quan 6 Điểm Xung đột & Phân loại Ưu tiên

| Mã xung đột | Phân loại lệch chuẩn | Mức độ | Các phần đang xung đột | Đợt xử lý đề xuất | Đầu mối xử lý |
|---|---|:---:|---|---|---|
| **CF-01** (`GAP-QUIZ-01`) | `Schema/Config-Only` & `FE ↔ BE Mismatch` | **Medium** | `Quiz/Question` (`Question.skillName`) ↔ `CompetencyService` (`Course.skillName`) & `QuizManagerPanel` UI | **MVP v1.0** *(chốt quy ước + sửa step test)* / **Phase 2** *(nếu chấm đa kỹ năng)* | BA / Test Lead (`MT-026`) |
| **CF-02** (`GAP-QUIZ-02`) | `Rule Drift` (Khác công thức thống kê) | **Low–Medium** | `CompetencyMatrix` (`MAX(score)` theo người học) ↔ `Reports / Dashboard` (`AVG(score)` trên mọi lượt `QuizAttempt`) | **MVP v1.0** *(đã ghi rõ định nghĩa + đã sửa `overallAvgScore` chỉ chia cho quiz có lượt làm tại PR #70 @ `ec9ebc2`)* / **Phase 2** *(thêm `learnerPassRate`)* | BA / Test Lead & Backend |
| **CF-03** (`GAP-QUIZ-03`) | `Rule Drift` (Hardcode thông báo) | **Low** | Cấu hình `passingScore` động (`70–100%`) & thi lại sau khi Đạt ↔ Chuỗi cứng `"70%"` ở `UnlockEngine` & `getRetakeSuggestions` | **ĐÃ ĐÓNG (PR #70 @ `43a5f7b`, `ec9ebc2`, `3a524b9`)** | Backend (`Quiz` / `Progress`) |
| **CF-04** (`GAP-QUIZ-04`) | `Code-Only` ( Tương thích ngược API) | **Medium** *(Bảo mật)* | Phòng thi Web bắt buộc `POST /start` ↔ API `POST /submit` vẫn cho phép nộp thẳng không cần phiên `/start` | **Giữ cho Demo/E2E v1.0** → **Bắt buộc đóng trước Production** | Backend (`Quiz`) & QA (`TC06`) |
| **CF-05** (`GAP-03`) | `Doc ↔ Code Drift` | **High** *(Tài liệu API)* | `backend/guideAPI.md` ↔ `quiz.controller.ts` / `quiz.service.ts` / `API-REFERENCE.md` | **ĐÃ ĐÓNG (PR #70 @ `3a524b9`)** | Backend / BA |
| **CF-06** (`GAP-QUIZ-06`) | `Doc-to-Doc Conflict` | **Medium** *(Hồ sơ UAT)* | Quyết định chốt tại `QUIZ-STATUS-AND-DECISIONS.md` ↔ Các mục `TBC` cũ trong `SRS`, `BRC`, `AC`, `PROJECT-GAPS`, `RTM`, `MANUAL-TEST-CASE-SUITE` | **ĐÃ ĐÓNG (15/12/2026)** | BA / Test Lead |

---

## 3. Phân tích Chi tiết Từng Xung đột & Hướng Giải quyết

### 3.1 `CF-01` — Xung đột nguồn kỹ năng `skillName` giữa cấp Câu hỏi và cấp Khóa học

- **Bằng chứng đối chiếu:**
  - **Phía Phân hệ Quiz & Tài liệu Test:**
    - Bảng `questions` trong [schema.prisma](../../backend/prisma/schema.prisma) có cột `skill_name`; DTO [quiz.dto.ts](../../backend/src/quiz/quiz.dto.ts) (`CreateQuestionDto.skillName`) và bộ đọc Excel [quiz.service.ts](../../backend/src/quiz/quiz.service.ts) cho phép truyền kỹ năng riêng trên từng câu hỏi.
    - Kịch bản `MT-026` (bước 4) tại [MANUAL-TEST-CASE-SUITE.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/MANUAL-TEST-CASE-SUITE.md) ghi: *"Thêm câu hỏi với 2–6 phương án, đáp án đúng, giải thích và skill"*.
  - **Phía Phân hệ Competency & UI Course Builder:**
    - Giao diện [quiz-manager-panel.tsx](../../frontend/src/components/features/quiz-manager-panel.tsx) **không có trường nhập `skillName`** trong Drawer tạo/sửa câu hỏi (khớp với hướng dẫn tại sheet `Huong_Dan` của file Excel mẫu: *"Kỹ năng được khai báo 1 lần duy nhất ở cấp Khóa học"*).
    - Hàm `resolveSkillFromModule` tại [competency.service.ts](../../backend/src/competency/competency.service.ts) **hoàn toàn không đọc `Question.skillName`**, mà chỉ lấy `Course.skillName` (hoặc chuẩn hóa từ tên Module/Course).
- **Rủi ro / Hệ quả:**
  1. Khi chạy UAT thủ công ca `MT-026` trên trình duyệt, tester không thấy ô nhập `skill` ở form câu hỏi dễ dẫn đến báo lỗi UI giả.
  2. Nếu tích hợp qua API truyền `Question.skillName` khác với `Course.skillName`, điểm năng lực không được tách theo kỹ năng của từng câu hỏi như tên trường gợi ý.
- **Hướng giải quyết đề xuất:**
  - **Ngắn hạn (MVP v1.0 — Khuyến nghị):**
    1. Chốt quy tắc nghiệp vụ: **Mỗi Khóa học đánh giá theo nhãn kỹ năng cấp Khóa học (`Course.skillName`)**; cột `Question.skillName` ở DB chỉ giữ vai trò kế thừa metadata từ khóa học.
    2. Cập nhật bước 4 của `MT-026` trong `MANUAL-TEST-CASE-SUITE.md` thành: *"Thêm câu hỏi với 2–6 phương án, đáp án đúng và giải thích (nhãn kỹ năng kế thừa tự động từ Khóa học)"*.
  - **Dài hạn (Phase 2 — Nếu nghiệp vụ cần đề thi tổng hợp đa kỹ năng):**
    - Sửa `CompetencyService` chấm lại điểm thành phần theo nhóm `Question.skillName` dựa trên snapshot `QuizAttempt.answers` và mở thêm ô chọn `skillName` trên `QuizManagerPanel`.

---

### 3.2 `CF-02` — Chênh lệch công thức Điểm trung bình & Tỷ lệ đỗ giữa `CompetencyMatrix` và `Reports / Dashboard`

- **Bằng chứng đối chiếu:**
  - **Phía Ma trận Năng lực & Tiến độ:**
    - Theo quyết định `DEC-QUIZ-02` và logic tại [competency.service.ts](../../backend/src/competency/competency.service.ts), hệ thống khuyến khích học viên ôn tập và thi lại, nên năng lực lấy **`MAX(score)` (`bestScore`) của từng học viên trên mỗi Quiz**.
    - Tiến độ mở khóa tại [access.service.ts](../../backend/src/progress/access.service.ts) đánh dấu Quiz `COMPLETED` chỉ cần có **ít nhất 1 lượt** `isPassed = true`.
  - **Phía Báo cáo Điểm Quiz & Dashboard quản trị:**
    - Hàm `getQuizScoresReport` và `getDashboard` tại [reports.service.ts](../../backend/src/reports/reports.service.ts) tính `avgScore` và `passRate` bằng trung bình cộng trên **toàn bộ bản ghi `QuizAttempt` trong CSDL** (`passedAttempts / totalAttempts`), bao gồm cả các lượt thi trượt trước đó hoặc lượt hết giờ bị khóa `EXPIRED = 0%`.
    - Ngoài ra, chỉ số tổng `overallAvgScore` tại [reports.service.ts](../../backend/src/reports/reports.service.ts) (dòng `602–607`) hiện đang chia cho **`items.length` (tổng số quiz, kể cả các quiz chưa có lượt làm nào đang có `avgScore = 0%`)**, làm kéo thấp điểm trung bình toàn hệ thống khi còn nhiều đề mới tạo chưa có người làm.
- **Rủi ro / Hệ quả:**
  - Ví dụ thực tế: Học viên A thi lần 1 đạt `0%` (trượt), ôn bài rồi thi lần 2 đạt `100%` (Đạt).
    - Trên **Tiến độ & Ma trận năng lực (`MT-036`)**: Học viên đạt `100%` (`100%` học viên vượt chuẩn).
    - Trên **Dashboard & Báo cáo Điểm Quiz (`MT-034`, `MT-035`)**: Điểm trung bình hiển thị `50%` và Tỷ lệ đỗ hiển thị `50%` (`1/2` lượt).
  - Nếu HR hoặc Hội đồng nghiệm thu đối chiếu chéo 2 màn hình mà không có chú thích công thức, sẽ tưởng hệ thống tính sai.
- **Hướng giải quyết đề xuất:**
  - **Ngắn hạn (MVP v1.0 — Khuyến nghị):**
    - Giữ nguyên mã nguồn Backend (để bảo toàn toàn bộ unit test và E2E `week4-reports.spec.ts`).
    - Ghi rõ định nghĩa vào `BUSINESS-RULES-CATALOG.md` và `SRS.md`:
      - **Báo cáo Điểm Quiz (`/reports/quiz-scores`)**: Đo lường *độ khó đề thi & hiệu suất theo lượt làm bài (`Attempt-based`)*.
      - **Ma trận Năng lực (`/reports/competency-matrix`)**: Đo lường *mức độ thành thạo đạt được của nhân sự (`Learner Best-score`)*.
  - **Dài hạn (Phase 2):**
    - Bổ sung thêm 2 trường `passedLearners` và `learnerPassRate` (`passedLearners / uniqueLearners`) vào response của `GET /api/v1/reports/quiz-scores`.
    - Chuẩn hóa lại công thức `overallAvgScore` để chỉ chia trung bình trên các quiz đã có ít nhất `1` lượt làm (`totalAttempts > 0`) hoặc tính trung bình có trọng số theo số lượt thi.

---

### 3.3 `CF-03` — Cấu hình `passingScore` động (`70–100%`) xung đột với thông điệp gắn cứng `"70%"` và trạng thái Đạt trước đó

- **Bằng chứng đối chiếu:**
  - **Cấu hình đề thi:** [quiz.dto.ts](../../backend/src/quiz/quiz.dto.ts) (`CreateQuizDto`, `UpdateQuizDto`) và `DEC-QUIZ-02` cho phép đặt `passingScore` tùy chỉnh từ `70%` đến `100%` (ví dụ đề nâng cao yêu cầu `85%`), đồng thời cho phép thi lại sau khi đã Đạt.
  - **Chuỗi thông báo đang gắn cứng:**
    1. Tại [unlock-engine.ts](../../backend/src/progress/unlock-engine.ts) (dòng `184`): Lý do khóa học phần tiếp theo gắn cứng `"Vui lòng vượt qua bài kiểm tra của ... (điểm >= 70%)"` ngay cả khi đề yêu cầu `85%`.
    2. Tại [quiz.service.ts](../../backend/src/quiz/quiz.service.ts) (`getRetakeSuggestions`, dòng `1238–1286`):
       - Gắn cứng chuỗi `"Bạn chưa đạt điểm chuẩn 70%..."` (nếu đề yêu cầu `85%` và học viên đạt `75%`, thông báo trả về gây mâu thuẫn: đạt `75%` nhưng lại báo chưa đạt chuẩn `70%`).
       - Chỉ kiểm tra lượt thi mới nhất (`lastAttempt`). Nếu học viên đã Đạt ở lần 1 (`80%`), sau đó thi lại lần 2 để cải thiện điểm nhưng chỉ đạt `60%`, endpoint `GET /retake-suggestions` lại báo học viên chưa hoàn thành bài kiểm tra và kích hoạt chế độ thi lại, trong khi `AccessService` vẫn ghi nhận học viên **đã Đạt** Quiz đó.
- **Hướng giải quyết đề xuất:**
  - **Sửa code nhỏ, rủi ro cực thấp (nếu nhóm mở đợt fix bug trước bàn giao):**
    1. Trong `QuizService.getRetakeSuggestions`: Kiểm tra nếu học viên đã có bất kỳ lượt thi nào `isPassed = true` thì trả ngay `"Bạn đã hoàn thành bài kiểm tra này."` (`suggestedLessons: []`); nếu chưa đạt lần nào thì nội suy động `${Number(quiz?.passingScore ?? 70)}%` thay cho số cứng `70%`.
    2. Trong `unlock-engine.ts`: Đổi `"(điểm >= 70%)"` thành `"đạt điểm chuẩn yêu cầu"` (hoặc truyền `passingScore` vào `QuizNode`).

---

### 3.4 `CF-04` — Xung đột bảo vệ thời gian làm bài giữa luồng UI (`POST /start`) và gọi thẳng API (`POST /submit`)

- **Bằng chứng đối chiếu:**
  - **Luồng UI Phòng thi:** [quizzes/[id]/page.tsx](../../frontend/src/app/%28portal%29/quizzes/%5Bid%5D/page.tsx) luôn gọi `POST /api/v1/quizzes/:id/start` để khóa mốc `startedAt` / `expiresAt` trên Redis trước khi học viên làm bài.
  - **Luồng Backend `submitQuiz`:** Tại [quiz.service.ts](../../backend/src/quiz/quiz.service.ts) (dòng `1112–1174`), server chỉ kiểm tra quá hạn giờ **nếu `activeSession` khác `null`**. Trường hợp `activeSession == null` (học viên không mở trang thi mà dùng công cụ API gọi `GET /quizzes/:id` lấy danh sách câu hỏi, tra cứu tài liệu không giới hạn thời gian rồi gọi thẳng `POST /quizzes/:id/submit`), hệ thống vẫn chấm điểm hợp lệ.
  - **Nguyên nhân tồn tại:** Giữ tương thích ngược cho kịch bản E2E `TC06` trong [lms-e2e.spec.ts](../../e2e/tests/lms-e2e.spec.ts) (đang gọi trực tiếp `POST /submit` không qua `POST /start`).
- **Hướng giải quyết đề xuất:**
  - **Trong đợt Demo / Nghiệm thu MVP v1.0:** Giữ nguyên hành vi hiện tại để không làm gãy bài kiểm thử tự động `TC06` trên CI.
  - **Trước khi vận hành Production:**
    1. Tại `QuizService.submitQuiz`: Nếu `quiz.timeLimitMin != null && quiz.timeLimitMin > 0` mà không tìm thấy `activeSession`, trả lỗi `422 UNPROCESSABLE_ENTITY` (`"Vui lòng khởi tạo phiên làm bài trước khi nộp bài."`).
    2. Cập nhật `e2e/tests/lms-e2e.spec.ts` (`TC06`): Thêm 1 lệnh gọi `POST /api/v1/quizzes/${quizId}/start` trước bước gọi `POST /submit`.

---

### 3.5 `CF-05` — Xung đột Hợp đồng API giữa `backend/guideAPI.md` và Code thực tế (`GAP-03`)

- **Bằng chứng đối chiếu:**
  So sánh [backend/guideAPI.md](../../backend/guideAPI.md) (dòng `76–80`, `181–197`) với [quiz.controller.ts](../../backend/src/quiz/quiz.controller.ts), [quiz.service.ts](../../backend/src/quiz/quiz.service.ts) và [API-REFERENCE.md](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md):
  1. **Quyền xem đáp án của `HR` (`GET /quizzes/:id`):** `guideAPI.md` ghi `HR` nhận đầy đủ `correctAnswer` và `explanation`. Thực tế `QuizService.getQuizForTaking` (dòng `863–869`) **ẩn hoàn toàn đáp án đối với `HR`** (chỉ `ADMIN` và `TRAINER` chủ khóa học mới nhận đáp án).
  2. **Quyền nộp bài (`POST /quizzes/:id/submit`):** `guideAPI.md` ghi cột Role là `"Mọi Role"`. Thực tế Controller gắn `@Roles(RoleCode.EMPLOYEE)` (các role khác bị chặn `403 AUTH_FORBIDDEN`).
  3. **Thiếu API phiên thi:** `guideAPI.md` chưa liệt kê endpoint `POST /api/v1/quizzes/:id/start`.
- **Hướng giải quyết đề xuất:**
  - Cập nhật trực tiếp bảng tổng hợp và Module 11 trong `backend/guideAPI.md` theo đúng ma trận phân quyền tại Mục `3.2` của [QUIZ-STATUS-AND-DECISIONS.md](./QUIZ-STATUS-AND-DECISIONS.md).

---

### 3.6 `CF-06` — Xung đột nội dung giữa các file Tài liệu BA / QA cũ với Bản chốt Quyết định Quiz

- **Bằng chứng đối chiếu:**
  Do các quyết định `DEC-QUIZ-01` → `DEC-QUIZ-05` vừa được chốt tập trung tại [QUIZ-STATUS-AND-DECISIONS.md](./QUIZ-STATUS-AND-DECISIONS.md), một số tài liệu thành phần vẫn còn lưu trạng thái `Cần xác nhận (TBC)` hoặc câu chữ cũ:
  1. [ACCEPTANCE-CRITERIA.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/ACCEPTANCE-CRITERIA.md) (`AC-UC05-05`): Vẫn ghi `ADMIN` xuất bản đề thi 0 câu hỏi *"hành vi hiện tại khác luồng TRAINER; cần xác nhận"* → **Mâu thuẫn với code thực tế** (`QuizService.updateQuiz` dòng `164–174` chặn cả `ADMIN` và đã có unit test số 16 chứng minh).
  2. [MANUAL-TEST-CASE-SUITE.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/MANUAL-TEST-CASE-SUITE.md):
     - `MT-026`: Còn ghi nhập `skill` ở form câu hỏi và chỉ nhắc chặn publish đối với `TRAINER`.
     - `MT-031`: Còn câu ghi chú cũ *"Trường hợp F5 chưa hoạt động phải ghi BLOCKED/FAIL..."* từ trước commit `f9eb786`.
  3. [BUSINESS-RULES-CATALOG.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/BUSINESS-RULES-CATALOG.md): `BRC-02`, `BRC-13` và Mục `6` (câu hỏi `1, 2, 3, 5`) vẫn để trạng thái chờ chốt về thi lại sau khi đạt, ngưỡng 70%, `FINAL` quiz và hết giờ.
  4. [SRS.md](../T%C3%A0i%20li%E1%BB%87u%20nghi%E1%BB%87p%20v%E1%BB%A5%20%28BA%29/SRS.md) (Mục `1.2` & `9.9`) và [TRACEABILITY-MATRIX.md](../Ki%E1%BB%83m%20th%E1%BB%AD%20%28QA%20-%20Testing%29%20&%20Truy%20v%E1%BA%BFt/TRACEABILITY-MATRIX.md) (`D-08`): Vẫn để mở câu hỏi tự luận ngắn có thuộc MVP hay không.
  5. [PROJECT-GAPS.md](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/PROJECT-GAPS.md): Mục `4` dòng `59` vẫn còn sót cụm *"Đóng các khoảng trống kỹ thuật P0/P1: quiz timeout enforcement nếu cần"* dù `GAP-01` ở đầu bảng đã đóng; `GAP-15` và `GAP-16` chưa cập nhật trạng thái đã chốt scope MVP.
- **Hướng giải quyết đề xuất:**
  - Đồng bộ đồng loạt 6 tệp tài liệu trên tham chiếu về `DEC-QUIZ-01`..`05` để bộ hồ sơ BA & QA hoàn toàn nhất quán trước buổi bảo vệ / nghiệm thu.

---

## 4. Các Điểm Giao cắt Liên phân hệ ĐÃ KIỂM CHỨNG AN TOÀN (Không xung đột)

Để đội dự án yên tâm khi nghiệm thu, 4 điểm giao cắt nhạy cảm dưới đây đã được kiểm tra mã nguồn và xác nhận **hoạt động đồng bộ, không có xung đột**:

1. **Quiz ↔ Trợ lý AI Tutor (RAG) ([ai/rag-retrieval.service.ts](../../backend/src/ai/rag-retrieval.service.ts)):**
   - Pipeline vector hóa chỉ đánh chỉ mục nội dung bài giảng (`Lesson` → `DocumentChunk`), **không truy cập bảng `questions`**, không làm lộ `correctAnswer` hay `explanation`. Ngoài ra, Drawer AI Tutor không được nhúng vào màn hình phòng thi `/quizzes/[id]`.
2. **Thay đổi cấu trúc Quiz ↔ Tiến độ Enrollment ([enrollments.service.ts](../../backend/src/enrollments/enrollments.service.ts)):**
   - Khi Giảng viên/Admin xuất bản, hủy xuất bản hoặc xóa Quiz, `QuizService` phát sự kiện `COURSE_STRUCTURE_CHANGED` giúp `EnrollmentsService` tự động tính lại `%` tiến độ của mọi học viên liên quan và xóa cache Redis.
3. **Thi lại Quiz sau khi hoàn thành Lộ trình ↔ Thông báo ([notifications.service.ts](../../backend/src/notifications/notifications.service.ts)):**
   - Khi học viên thi lại Quiz để cải thiện điểm trên một Lộ trình đã `COMPLETED`, sự kiện `PATH_COMPLETED` có khóa chống trùng `dedupeKey = path:completed:{pathId}:{userId}` (`skipDuplicates: true`) nên **không gửi lặp** thông báo chúc mừng hoàn thành lộ trình.
4. **Hủy Ghi danh (`Enrollment`) ↔ Lịch sử Lượt thi (`QuizAttempt`):**
   - Thao tác hủy ghi danh của HR/Admin chỉ xóa bản ghi Enrollment, giữ nguyên toàn bộ lịch sử `QuizAttempt` và `CompetencyMatrix` (đã xác minh `PASS` tại `MT-025`).

---

## 5. Checklist Hành động Đề xuất theo Giai đoạn

### Giai đoạn A — Làm ngay trước Nghiệm thu / Demo MVP v1.0 *(0 rủi ro gãy code)*
- [x] **Đồng bộ `backend/guideAPI.md` (`CF-05`) — Đã hoàn tất tại PR #70 (`3a524b9`):** Đã chuẩn hóa 16 controllers / 80 endpoints khớp Swagger `/api/docs`, sửa quyền `GET /quizzes/:id` của `HR` (ẩn đáp án), sửa quyền `POST /quizzes/:id/submit` (`EMPLOYEE` only) và bổ sung `POST /quizzes/:id/start`.
- [x] **Đồng bộ bộ tài liệu BA & QA (`CF-06`, `CF-01`, `CF-02`) — Đã hoàn tất ngày `15/12/2026`:**
  - Đã cập nhật `BUSINESS-RULES-CATALOG.md`, `SRS.md`, `ACCEPTANCE-CRITERIA.md` (`AC-UC05-05`), `PROJECT-GAPS.md` (`GAP-06`, `GAP-15`, `GAP-16`, `GAP-18`), `summaryHeThong.md`, `TestCase_plan.md`, `TEST-CASE-CATALOG.md`, `TRACEABILITY-MATRIX.md` (`D-08`).
  - Đã cập nhật `MANUAL-TEST-CASE-SUITE.md` (`MT-024`, `MT-026`, `MT-029`, `MT-031`).
  - Đã bổ sung ghi chú phân biệt số liệu `Attempt-based` (Báo cáo Quiz) vs `Learner Best-score` (Ma trận năng lực).

### Giai đoạn B — Chỉnh sửa Code nhẹ an toàn cho đợt MVP v1.0 *(không đụng DB schema)*
- [x] **Chuẩn hóa chuỗi thông báo động (`CF-03`) & `overallAvgScore` (`CF-02`) — Đã hoàn tất tại PR #70 (`43a5f7b`, `ec9ebc2`, `3a524b9`):** Đã cập nhật `QuizService.getRetakeSuggestions` (kiểm tra `passedAttemptCount > 0` trên mọi lượt + hiển thị động `${passingScore}%`), truyền `passingScore` từ `AccessService` sang `unlock-engine.ts`, chuẩn hóa `overallAvgScore` chỉ chia trung bình trên các quiz đã có lượt thi (`totalAttempts > 0`), và bổ sung unit tests (tổng `188/188 PASS`).
- [x] **Chống nhảy thứ tự câu tạm thời (`ST-01`) — Đã hoàn tất tại PR #70 (`43a5f7b`):** Đã sinh UUID v7 tuần tự (`generateOrderedQuestionId`) cho `Question.id` và đổi `orderBy: { updatedAt: 'asc' }` → `orderBy: { id: 'asc' }` tại [quiz.service.ts](../../backend/src/quiz/quiz.service.ts) để giữ cố định thứ tự tạo/import Excel khi sửa câu hỏi.

### Giai đoạn C — Backlog Phase 2 / Trước vận hành Production *(các hạng mục đụng DB / migration giữ nguyên sang Phase 2)*
- [ ] **Nâng cấp DB & khóa toàn vẹn lượt thi (`ST-01`, `ST-04`, `CF-04`):** Bổ sung cột `questionOrder` (nếu cần kéo thả đổi thứ tự câu), kích hoạt `idempotencyKey` + `@@unique([userId, quizId, attemptNumber])`, lưu phiên `ACTIVE` xuống DB, và bắt buộc có `activeSession` từ `/start` khi nộp đề có giới hạn thời gian (kèm cập nhật E2E `TC06`).
- [ ] **Mở rộng thống kê & đa kỹ năng (`CF-01`, `CF-02`):** Thêm `learnerPassRate` trong `/reports/quiz-scores` và đánh giá nhu cầu chấm đa kỹ năng ở cấp từng câu hỏi (`Question.skillName`).
