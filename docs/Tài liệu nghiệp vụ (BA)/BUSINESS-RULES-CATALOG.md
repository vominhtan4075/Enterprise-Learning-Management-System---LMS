# Business Rules Catalog — Corporate LMS

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.6 — đồng bộ hiện trạng repository (34 quy tắc `BRC-01` đến `BRC-34`) |
| Ngày cập nhật | 02/01/2027 (nhánh `develop` sau PR #101–#131, commit `9489640`) |
| Mã dự án | DT02 — Corporate LMS (NovaTech Solutions) |

## 1. Mục đích và cách đọc

Catalog ghi lại các quy tắc nghiệp vụ đang được thực thi trong repository, tách biệt giữa phần đã triển khai, cấu hình mặc định và các chính sách còn cần Product Owner/HR xác nhận. Mã `BRC-*` được dùng riêng cho catalog để không trùng các mã `BR-*` đã có trong SRS.

| Trạng thái | Ý nghĩa |
|---|---|
| **Đã triển khai** | Có logic/ràng buộc backend hoặc schema thực thi. |
| **Có cấu hình** | Hành vi có thể thay đổi theo dữ liệu/cấu hình môi trường. |
| **Cần xác nhận / TBC** | Repository chưa đủ căn cứ để kết luận chính sách mong muốn hoặc cần phê duyệt vận hành production. |

## 2. Quiz, phiên thi và lượt thi

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-01 | Quiz đạt khi điểm phần trăm lớn hơn hoặc bằng `passingScore` của quiz. | Mặc định **70%**; backend chấp nhận cấu hình **70–100%** trên từng đề. Điểm = `correctCount / totalQuestions × 100` tính theo `QuizSession.snapshot`. | **Đã triển khai (`DEC-QUIZ-02`).** Biến `QUIZ_PASS_MIN` đã gỡ khỏi `env.validation.ts`; ngưỡng đạt cấu hình trực tiếp `70–100%` trên từng đề. |
| BRC-02 | Số lượt nộp quiz bị giới hạn theo `maxAttempts`. | Mặc định **3 lượt**; DTO cho phép **1–20**. Hết lượt thì backend từ chối submit với `QUIZ_MAX_ATTEMPTS_REACHED` (HTTP 422). | **Đã triển khai (`DEC-QUIZ-02`).** Cho phép học viên thi lại sau khi đã đạt miễn còn lượt (`remainingAttempts > 0`) để cải thiện điểm tốt nhất cho Ma trận năng lực. |
| BRC-03 | Mỗi quiz thuộc tối đa một module; MVP v1.0 đối xử đồng nhất mọi quiz theo cấp học phần. | `moduleId` là duy nhất; loại mặc định `MODULE` (chặng cuối lộ trình bắt buộc có quiz đã xuất bản). | **Đã triển khai (`DEC-QUIZ-03`).** |
| BRC-04 | Khi không đạt, hệ thống cung cấp gợi ý học liệu để ôn tập. | API trả `suggestedLessons` theo `relatedLessonId` của câu sai (fallback bài đầu module); giao diện lớp học hiển thị danh sách bài giảng trong học phần vừa trượt để ôn nhanh. | **Đã triển khai (`DEC-QUIZ-04`).** Không đạt không tự làm tăng điểm hoặc tự đánh dấu đạt. |
| BRC-05 | Quiz chỉ được bắt đầu và nộp chính thức bởi học viên `EMPLOYEE`. | Các vai trò khác (`TRAINER`, `HR`, `ADMIN`) bị chặn `403` trên `/start` và `/submit`; học viên còn phải được ghi danh và quiz phải mở khóa. | **Đã triển khai.** Phân quyền phía backend là nguồn quyết định. |
| BRC-06 | Giới hạn thời gian làm quiz (`timeLimitMin`), phiên thi bền vững (`QuizSession`) và nộp bài chống trùng (`idempotencyKey`). | `timeLimitMin` tùy chọn (**1–240 phút**, truyền `null` để bỏ giới hạn). `POST /api/v1/quizzes/:id/start` tạo hoặc khôi phục bản ghi **`QuizSession`** trên PostgreSQL (ân hạn **15 giây**), chụp snapshot bất biến (`QuizSnapshot` giữ thứ tự câu của phiên — đã trộn 1 lần bằng Fisher–Yates nếu `shuffleQuestions = true`) và trả `attemptId`. `POST /api/v1/quizzes/:id/submit` bắt buộc truyền `attemptId` (làm `idempotencyKey`), chấm điểm từ `QuizSession.snapshot`, tính `versionId = sha256(versionSnapshot)` (theo thứ tự biên soạn UUID v7 nên trộn câu không tạo phiên bản đề mới), lưu `quizSnapshot`, `totalQuestions`, `correctCount`. Nếu nộp quá hạn + 15 giây, ghi 1 lượt `EXPIRED` (`0%`) và trả HTTP `422`. | **Đã triển khai (PR #101–#106, #124).** Đảm bảo khôi phục nguyên vẹn đồng hồ/câu hỏi khi F5 và miễn nhiễm với sửa đổi câu hỏi diễn ra song song. |

## 3. Mở khóa nội dung và hoàn thành

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-07 | Chỉ truy cập được bài học/quiz nằm trong ít nhất một enrollment hợp lệ của người học. | Không có enrollment phù hợp: `NOT_ENROLLED` (HTTP 403). Nội dung bị khóa: `BR02_LOCK_CONSTRAINT` (HTTP 422). | **Đã triển khai.** Nếu người học có nhiều enrollment bao phủ cùng nội dung, hệ thống gộp kết quả; nội dung mở ở một ngữ cảnh được xem là mở. |
| BRC-08 | Course trong LearningPath được mở theo `stepOrder`; module trong course được mở theo `moduleOrder`. | Module/course kế tiếp chỉ mở khi module/course trước hoàn thành. Module hoàn thành khi các bài học bắt buộc hiệu lực hoàn tất và quiz published của module (nếu có) đã đạt. | **Đã triển khai.** |
| BRC-09 | Quy tắc bài học bắt buộc hiệu lực (`requiredLessons`) cho mở khóa và hoàn thành học phần. | Nếu học phần **không có quiz đã xuất bản** và toàn bộ bài học trong học phần có `isRequired = false`, **mọi bài học** trong học phần đều trở thành điều kiện mở khóa và hoàn thành. Nếu học phần **có quiz đã xuất bản**, chỉ các bài có `isRequired = true` và quiz đó được tính (nếu không có bài bắt buộc nào thì mở thẳng quiz). | **Đã triển khai (PR #101–#106).** Áp dụng thống nhất trên 4 phân hệ: `unlock-engine`, `courses`, `enrollments`, `learning-paths`. |
| BRC-10 | `STRICT_LESSON_ORDER` điều khiển thứ tự bài học trong một module. | Mặc định **false**: các bài đủ điều kiện trong module không bị khóa theo thứ tự từng bài. Khi `true`, điều kiện thứ tự xét theo các bài bắt buộc; bài tùy chọn có thể bị khóa nếu đứng sau bài bắt buộc chưa hoàn thành. | **Có cấu hình.** Thứ tự module/course trong lộ trình luôn tuần tự, không phụ thuộc cờ này. |
| BRC-11 | Chỉ ghi nhận hoàn thành bài học, không hỗ trợ bỏ đánh dấu hoàn thành trong MVP. | Request `isCompleted=false` bị từ chối. | **Đã triển khai.** |
| BRC-12 | Tiến độ enrollment tính thống nhất theo quy tắc `requiredLessons` và quiz published. | Tổng mục = số `requiredLessons` hiệu lực (theo `BRC-09`) + số quiz đã xuất bản; hoàn thành mục = bài thuộc tập đó đã hoàn thành + quiz đã đạt. Phần trăm làm tròn 1 chữ số; enrollment hoàn thành khi tổng mục > 0 và mọi mục đã hoàn thành. | **Đã triển khai (PR #101–#106).** Đảm bảo khớp 100% số liệu tiến độ giữa `unlock-engine`, màn hình khóa học, danh sách ghi danh và lộ trình. |
| BRC-13 | Đối xử đồng nhất mọi Quiz theo học phần trong MVP v1.0 (chưa tách luật riêng cho `FINAL`). | Logic mở khóa xét enrollment, thứ tự course/module, `requiredLessons` và quiz của học phần; học phần cuối lộ trình bắt buộc có quiz published; thông báo gửi thống nhất `QUIZ_PASSED`/`QUIZ_FAILED`. | **Đã triển khai (`DEC-QUIZ-03`).** Tách luật riêng cho `FINAL` và cảnh báo `FINAL_FAILED_ALERT` thuộc Phase 2. |

## 4. Deadline, trạng thái và nhắc hạn

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-14 | Enrollment phải có deadline trong tương lai khi giao hoặc cập nhật hạn. | `YYYY-MM-DD` được hiểu là cuối ngày **23:59:59.999 Asia/Ho_Chi_Minh** (chọn ngày hôm nay được chấp nhận, khớp mốc nhắc hạn `D-0`). Timestamp khác phân tích theo thời điểm cụ thể. Deadline không hợp lệ hoặc `<= now` bị từ chối (`400 BAD_REQUEST`). | **Đã triển khai.** |
| BRC-15 | Enrollment chưa hoàn thành chuyển thành quá hạn khi deadline đã qua; hoàn thành giữ trạng thái `COMPLETED`. | Quá hạn khi `deadline < now`; trạng thái hiệu lực của enrollment đã hoàn thành không bị đổi thành `OVERDUE` khi deadline đi qua. Khi gia hạn sang ngày tương lai qua `POST /enrollments/extend`, bản ghi `OVERDUE` tự chuyển lại thành `IN_PROGRESS`. | **Đã triển khai.** |
| BRC-16 | Quét nhắc hạn chạy hàng ngày và xử lý các mốc lịch D-3, D-1, D-0. | Mặc định **08:00**, múi giờ `Asia/Ho_Chi_Minh`. Không nhắc ở D-2 theo helper hiện tại. Enrollment quá hạn được đánh dấu `OVERDUE`. | **Đã triển khai.** |
| BRC-17 | Chống tạo lặp thông báo cùng loại cho cùng enrollment/ngày deadline/người nhận. | `dedupeKey` gắn enrollment, loại nhắc, ngày deadline và người nhận. Khi gia hạn qua `POST /enrollments/extend`, hệ thống xóa các khóa `reminder:<id>:*` cũ và phát thông báo gia hạn `DEADLINE_REMINDER` với khóa `extension:<type>:<id>:<iso>`. | **Đã triển khai (PR #101–#106).** |
| BRC-18 | Nhắc hạn gửi Notification trong ứng dụng và email cho học viên; khi quá hạn, thông báo cũng gửi cho người giao nếu khác học viên. | Email được thử gửi khi tạo thông báo mới thành công; quá hạn dùng loại `ENROLLMENT_OVERDUE`. | **Đã triển khai.** Email phụ thuộc cấu hình dịch vụ mail. |
| BRC-19 | Quyền cập nhật và gia hạn deadline phụ thuộc vai trò và phạm vi sở hữu. | `HR` và `ADMIN` được gia hạn cả khóa học và lộ trình (`COURSE`, `PATH`, `MIXED`). `TRAINER` chỉ được gia hạn khóa học do mình tạo hoặc trực tiếp phụ trách, và bị chặn (`403`) đối với mọi ghi danh lộ trình. | **Đã triển khai (PR #101–#106).** |

## 5. Chuẩn và cách tính năng lực

### 5.1 Ngưỡng đạt theo cấp bậc

| Cấp bậc | Điểm yêu cầu tối thiểu | Điều kiện PASSED |
|---|---:|---|
| INTERN | 60% | Điểm năng lực sau làm tròn 2 chữ số ≥ 60 |
| FRESHER | 70% | Điểm năng lực sau làm tròn 2 chữ số ≥ 70 |
| JUNIOR | 75% | Điểm năng lực sau làm tròn 2 chữ số ≥ 75 |
| SENIOR | 85% | Điểm năng lực sau làm tròn 2 chữ số ≥ 85 |
| LEAD | 90% | Điểm năng lực sau làm tròn 2 chữ số ≥ 90 |

### 5.2 Quy tắc tính và phân loại

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-20 | Điểm năng lực tổng hợp riêng theo người dùng và nhóm kỹ năng chuẩn, bỏ qua lượt thi `EXPIRED`. | Chỉ tính các học viên `EMPLOYEE` đang hoạt động (`isActive = true`, chưa xóa mềm). Bỏ qua mọi lượt thi trạng thái `EXPIRED`. Với mỗi quiz thuộc một nhóm kỹ năng, lấy điểm cao nhất của các lượt hợp lệ; sau đó tính trung bình cộng theo nhóm kỹ năng, làm tròn 2 chữ số. Với vai trò `TRAINER`, phạm vi tính được giới hạn đồng thời theo học viên thuộc phạm vi và quiz thuộc khóa do chính giảng viên tạo. | **Đã triển khai (PR #101–#106).** Không dùng lần thi gần nhất. |
| BRC-21 | Chuẩn hóa cố định 4 nhóm kỹ năng (`COURSE_SKILLS`) cho khóa học và Ma trận năng lực. | 4 nhóm kỹ năng chuẩn: **`Onboarding`**, **`Java Backend`**, **`React Frontend`**, **`Cloud & DevOps`**. Bắt buộc chọn 1 trong 4 giá trị này khi tạo khóa học (`POST /courses`). Ma trận năng lực cố định đúng 4 nhóm này để đảm bảo thống nhất toàn tổ chức. | **Đã triển khai (PR #101–#106).** Thay thế cơ chế tự suy đoán tên kỹ năng tự do trên Ma trận năng lực. |
| BRC-22 | Phân loại mức năng lực theo ngưỡng vị trí và quy chuẩn hiển thị trạng thái chưa đánh giá. | Không có điểm: `NOT_ASSESSED` / `UNRATED` (hiển thị `"—"` trên UI và `"Chưa đánh giá"` trong file Excel xuất ra). Dưới chuẩn: `GAP` / `NEEDS_IMPROVEMENT`. Đạt chuẩn: `PASSED` / `PROFICIENT`. Mức `ADVANCED` bắt đầu tại `min(điểm yêu cầu + 15, 97)` (INTERN 75, FRESHER 85, JUNIOR 90, SENIOR 97, LEAD 97). | **Đã triển khai (PR #101–#106).** |
| BRC-23 | Nộp quiz kích hoạt đồng bộ điểm năng lực; HR/ADMIN có thể yêu cầu tính lại. | Tính lại qua `POST /competency/recalculate` vẫn lọc `EMPLOYEE` đang hoạt động, bỏ qua `EXPIRED`, lấy điểm cao nhất từng quiz rồi tính trung bình theo 4 nhóm kỹ năng chuẩn. | **Đã triển khai.** |

> **Lưu ý đối chiếu số liệu:** Các biến `COMPETENCY_PROFICIENT_MIN` và `COMPETENCY_ADVANCED_MIN` đã được gỡ bỏ khỏi `env.validation.ts`; logic phân loại dùng trực tiếp `POSITION_REQUIRED_SCORES` trong `competency.constants.ts`. Phân biệt rõ: **Ma trận Năng lực** tính theo điểm cao nhất của học viên đang hoạt động (`Learner Best-score`, bỏ `EXPIRED`), còn **Báo cáo Điểm Quiz** (`/reports/quiz-scores`) thống kê trung bình và tỷ lệ đạt theo từng lượt thi (`Attempt-based`).

### 5.3 Phiên đăng nhập, Nhật ký quản trị, AI Tutor và toàn vẹn nội dung/báo cáo

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-24 | Thời hạn phiên đăng nhập 8 giờ, JWT Access Token `45m` và xoay vòng Refresh Token (`auth_sessions`). | **Access Token** hạn `JWT_EXPIRES_IN=45m` (lưu `sessionStorage`); **AuthSession** hạn cố định **8 giờ** từ lúc đăng nhập, refresh token lưu trong cookie `lms_refresh` (`HttpOnly`, `Secure`, `SameSite=Strict`, hash SHA-256 trong `auth_sessions`). `POST /api/v1/auth/refresh` xoay vòng token nguyên tử; `JwtStrategy` xác thực trên PostgreSQL (`sid`, `tokenVersion`); `POST /auth/logout` chỉ hủy phiên trình duyệt hiện tại; `change-password` hủy toàn bộ phiên; cron `@Cron('17 * * * *')` dọn phiên hết hạn mỗi giờ. | **Đã triển khai.** |
| BRC-25 | Phạm vi truy vấn, xác minh trích dẫn và giới hạn tần suất Trợ lý AI Tutor (RAG). | Chỉ `EMPLOYEE` được gọi `/api/v1/ai/status`, `/api/v1/ai/chat` và `/api/v1/ai/sessions`; truy vấn `DocumentChunk` (`pgvector(768)`) lọc theo bài học đã ghi danh và mở khóa; cô lập phạm vi phiên, xác minh lại quyền truy cập `citations` lịch sử (`403 AUTH_FORBIDDEN`) và xác minh trích dẫn `[Nguồn X]`; giới hạn **15 câu hỏi / 60 giây / userId** qua sliding-window Lua script trên Redis (`429 AI_RATE_LIMIT_EXCEEDED`, hoặc `503 AI_SERVICE_UNAVAILABLE` nếu Redis gián đoạn). | **Đã triển khai** (ngoài 44 ca UAT MVP đợt 1). |
| BRC-26 | Ghi vết bất biến Nhật ký quản trị cho **35 hành động** (`user_audit_logs`). | Ghi nhận đồng bộ trong cùng transaction cho **35 giá trị `UserAuditAction`** thuộc 6 nhóm: **Tài khoản (6)** (`CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE`), **Ghi danh (3)** (`ENROLL`, `DEADLINE_CHANGE`, `UNENROLL` kèm snapshot JSONB `enrollment`), **Phòng ban (3)** (`DEPARTMENT_CREATE`, `DEPARTMENT_RENAME`, `DEPARTMENT_DELETE`), **Khóa học & học liệu (8)** (`COURSE_CREATE`, `COURSE_SKILL_CHANGE`, `COURSE_PUBLISH`, `COURSE_UNPUBLISH`, `COURSE_DELETE`, `MODULE_DELETE`, `LESSON_DELETE`, `LESSON_CONTENT_CHANGE`), **Đề kiểm tra (9)** (`QUIZ_CREATE`, `QUIZ_DELETE`, `QUIZ_PUBLISH`, `QUIZ_UNPUBLISH`, `QUIZ_SETTINGS_CHANGE`, `QUESTION_CREATE`, `QUESTION_UPDATE`, `QUESTION_DELETE`, `QUESTIONS_IMPORT`), **Lộ trình (6)** (`PATH_CREATE`, `PATH_UPDATE`, `PATH_ARCHIVE`, `PATH_COURSE_ADD`, `PATH_COURSE_REMOVE`, `PATH_REORDER`). Lưu snapshot `actorName/Email`, `targetName/Email`, `employeeCode`, `previousValue`, `newValue`, `changedFields` (tuyệt đối không lưu mật khẩu hay mã băm). Chỉ `ADMIN` được tra cứu qua `GET /api/v1/users/audit-logs` (`Cache-Control: private, no-store`). | **Đã triển khai (PR #87, mở rộng PR #101–#106).** |
| BRC-27 | Xác thực tệp `.md` tải lên và chặn đường dẫn video trên bài `PDF`. | Khi tạo/sửa bài học `MARKDOWN` có đính kèm `file`, tệp bắt buộc có đuôi `.md`, mã hóa UTF-8 hợp lệ, không chứa byte null (`\0`) và dung lượng **`<= 1 MB`** (vi phạm trả `400 BAD_REQUEST`). Với bài `PDF` dùng `contentUrl` ngoài `/api/v1/files/`, chặn URL YouTube (`youtube.com`, `youtu.be`, `youtube-nocookie.com`) và đuôi video (`.mp4`, `.webm`, `.mov`, `.m4v`, `.m3u8`). Khi đổi `contentType`, không tái sử dụng nguồn nội dung cũ. | **Đã triển khai.** |
| BRC-28 | Bảo toàn lịch sử báo cáo khi khóa học bị xóa mềm và bộ lọc báo cáo theo năm/quý. | Tách 2 phạm vi trong `enrollment.helpers.ts`: **(1) Ghi danh đang hoạt động** (khóa chưa xóa mềm; lộ trình chưa archive và còn ít nhất 1 khóa chưa xóa) dùng cho danh sách học, quản lý ghi danh, tự gán onboarding và quét nhắc hạn; **(2) Ghi danh có thể báo cáo** (gồm cả bản ghi `COMPLETED` của khóa/lộ trình đã xóa/lưu trữ) dùng cho báo cáo đào tạo và đối soát HRM. `GET /reports/completion` và `GET /reports/quiz-scores` hỗ trợ `year` (`1900–9999`), `quarter` (`1–4`, bắt buộc có `year`, theo giờ Việt Nam UTC+7); `GET /reports/course-options` trả cả khóa đã xóa nhưng còn lịch sử. | **Đã triển khai.** |

### 5.4 Toàn vẹn phòng ban, gia hạn ghi danh, phiên bản đề, trộn câu hỏi và đồng bộ HRM

| ID | Quy tắc | Giá trị/điều kiện hiện tại | Trạng thái và ghi chú |
|---|---|---|---|
| BRC-29 | Quản trị danh mục phòng ban (`departments`) và chuyển nhân sự nguyên tử. | `GET /users/departments` mở cho `ADMIN`, `HR`, `TRAINER` (chỉ `ADMIN` nhận `userCount`). Tạo phòng ban (`POST /users/departments`) từ chối chuỗi trống, giá trị `"unassigned"` và tên trùng không phân biệt hoa/thường (`409`), ghi `DEPARTMENT_CREATE`. Đổi tên (`PATCH /users/departments/:id`) tự đồng bộ `users.department` qua khóa ngoại `ON UPDATE CASCADE`, ghi `DEPARTMENT_RENAME`. Chuyển nhân sự (`POST /users/departments/:id/transfer`) chạy transaction `Serializable`, hỗ trợ `scope: 'ALL' | 'SELECTED'`, kiểm tra khóa lạc quan `expectedCount` (sai lệch trả `409`), chuyển cả tài khoản đang bị khóa, bảo toàn lịch sử học/điểm thi và ghi `PROFILE_UPDATE` cho từng nhân sự. Xóa phòng ban (`DELETE /users/departments/:id`) bị chặn `409` nếu còn nhân sự chưa xóa mềm; tự động đặt `department = null` trên tài khoản đã xóa mềm trước khi xóa và ghi `DEPARTMENT_DELETE`. | **Đã triển khai (PR #101–#106).** Chỉ `ADMIN` được tạo, đổi tên, chuyển nhân sự và xóa phòng ban. |
| BRC-30 | Gia hạn ghi danh hàng loạt nguyên tử (`POST /enrollments/extend`) và bảo toàn lịch sử khi hủy ghi danh (`DELETE /enrollments/:id`). | `POST /enrollments/extend` hỗ trợ chế độ `COURSE`, `PATH`, `MIXED` trong một transaction nguyên tử: bắt buộc truyền `previousDeadline` cho từng mục (trả `409` nếu hạn hiện tại đã thay đổi); từ chối mục `COMPLETED` hoặc `deadline <= currentDeadline` (`400`); `TRAINER` bị chặn `403` đối với lộ trình và chỉ gia hạn được khóa mình tạo/được giao; chuyển `OVERDUE -> IN_PROGRESS`, xóa `reminder:<id>:*`, tạo thông báo `DEADLINE_REMINDER` với `dedupeKey` `extension:<type>:<id>:<iso>`, ghi `DEADLINE_CHANGE`. Hủy ghi danh (`DELETE /enrollments/:id` — `HR`, `ADMIN`) bảo toàn toàn bộ `UserProgress` và `QuizAttempt`, đồng thời ghi `UNENROLL` kèm snapshot JSONB `enrollment`. | **Đã triển khai (PR #101–#106).** |
| BRC-31 | Bảo vệ lịch sử đề thi, xóa mềm câu hỏi và tra cứu phiên bản đề (`versions`). | Mỗi lượt nộp quiz lưu `quizSnapshot` (theo thứ tự câu của lượt thi) và mã phiên bản `versionId = sha256(versionSnapshot)` tính trên thứ tự biên soạn gốc UUID v7 (trộn câu không tạo phiên bản mới). `ADMIN` và `TRAINER` chủ khóa tra cứu các phiên bản đề cũ qua `GET /quizzes/:id/versions` và `GET /quizzes/:id/versions/:versionId` (trả về theo thứ tự biên soạn UUID v7). Thao tác `DELETE /quizzes/:id` bị chặn (`422`) đối với **cả `ADMIN` và `TRAINER`** nếu quiz đã có `QuizAttempt` hoặc đang có `QuizSession` hoạt động (yêu cầu hủy xuất bản `unpublish` để giữ nguyên lịch sử). Thao tác `DELETE /questions/:id` thực hiện xóa mềm (`deletedAt`, `isActive: false`) nhằm bảo toàn snapshot các lượt thi trước đó. | **Đã triển khai (PR #101–#106, #124).** Khép lỗ hổng xóa cứng làm mất lịch sử đánh giá kể cả ở vai trò `ADMIN`. |
| BRC-32 | Bảo vệ trạng thái khóa thủ công và xác thực danh mục phòng ban khi đồng bộ HRM (`POST /hrm/sync-users`). | Đồng bộ HRM **không** tự mở khóa tài khoản đang bị khóa (`isActive: false`): hệ thống chỉ cập nhật các trường hồ sơ, giữ nguyên `isActive: false`, bỏ qua tự động gán lộ trình (`assignedPathId: null`) và ghi `HrmSyncLog` trạng thái `INITIATED` với thông điệp `'Đã cập nhật hồ sơ, giữ nguyên trạng thái khóa và không giao lộ trình.'`. Với nhân sự đang làm việc, `department` bắt buộc tồn tại trong bảng `departments`; tài khoản đã xóa mềm bị từ chối (`FAILED`). Với nhân sự nghỉ việc (offboarding), hệ thống đặt `isActive: false`, tăng `tokenVersion` để thu hồi toàn bộ phiên đăng nhập và không ghi đè `department`. | **Đã triển khai (PR #101–#106).** Ngăn luồng đồng bộ định kỳ ghi đè quyết định khóa tài khoản của quản trị viên. |
| BRC-33 | Trộn thứ tự câu hỏi theo lượt thi (`shuffleQuestions`), ẩn nội dung câu hỏi trước khi bắt đầu phiên và khóa lạc quan cấu hình đề (`expected`). | `Quiz.shuffleQuestions` là boolean chặt (mặc định `true`, từ chối `null`/chuỗi). Khi tạo phiên mới qua `POST /quizzes/:id/start` với `shuffleQuestions = true`, câu hỏi được trộn 1 lần bằng Fisher–Yates (`crypto.randomInt`), giữ nguyên khi F5/tiếp tục phiên, giữ nguyên thứ tự các phương án `options`, thay đổi cài đặt chỉ áp dụng cho lượt mới và không tạo `versionId` mới; khi tắt, học viên làm theo thứ tự biên soạn UUID v7. Trước khi mở phiên, `GET /quizzes/:id` với `EMPLOYEE` chỉ trả `questionCount`, lịch sử lượt thi và `questions: []`. Khi cập nhật qua `PUT /quizzes/:id`, trường tùy chọn `expected` đối chiếu giá trị gốc của các trường đang sửa — trả `409 CONFLICT` và không ghi audit nếu đã bị người khác sửa trước; khi thành công ghi `QUIZ_SETTINGS_CHANGE` gồm cả `shuffleQuestions` (`Bật`/`Tắt`). | **Đã triển khai (PR #124).** Ngăn lộ câu hỏi trước khi bấm bắt đầu và tránh ghi đè cấu hình khi nhiều người cùng biên soạn. |
| BRC-34 | Kiểm soát reverse proxy (`TRUST_PROXY_HOPS`), giới hạn tần suất động (`THROTTLE_GLOBAL_LIMIT`) và bật/tắt Swagger (`ENABLE_SWAGGER`). | `TRUST_PROXY_HOPS` mặc định `1` (chạy trực tiếp `0`, qua Nginx `1`, trên Azure qua Caddy và Nginx đặt `2`) để xác định đúng IP khách và `X-Forwarded-Proto` cho `checkOrigin` và khóa đăng nhập sai. `THROTTLE_GLOBAL_LIMIT` mặc định `200` yêu cầu mỗi 60 giây/IP. `ENABLE_SWAGGER` mặc định `false` khi `NODE_ENV=production` và `true` ở `development`/`test` (Staging đặt `true` phục vụ kiểm thử CD). | **Có cấu hình (PR #129).** Kiểm chứng bằng 10 unit test mới trong `common.spec.ts` và đợt đo tải `k6` 150 VU (PR #131). |

## 6. Nhật ký quyết định nghiệp vụ đã chốt và điểm còn mở

### 6.1 Nhật ký quyết định đã chốt cho MVP v1.0 (Business Decision Log)

| Mã quyết định | Nội dung đã chốt | Áp dụng trong hệ thống |
| :--- | :--- | :--- |
| `DEC-QUIZ-01` | MVP v1.0 chỉ hỗ trợ câu hỏi trắc nghiệm một đáp án đúng (`MCQ`, 2 đến 6 phương án `A–F`). | Câu nhiều đáp án đúng và tự luận ngắn chuyển sang Phase 2 (`Question`, `quiz.service.ts`). |
| `DEC-QUIZ-02` | Ngưỡng đạt cấu hình trực tiếp `70–100%` trên từng đề (gỡ `QUIZ_PASS_MIN`); học viên được thi lại sau khi đã đạt nếu còn lượt. | Tính điểm năng lực theo `bestScore` của từng quiz (`BRC-01`, `BRC-02`, `BRC-20`). |
| `DEC-QUIZ-03` | Xử lý đồng nhất mọi quiz theo cấp học phần; học phần cuối lộ trình bắt buộc có quiz đã xuất bản. | Tách quy tắc riêng cho `FINAL` và cảnh báo `FINAL_FAILED_ALERT` chuyển sang Phase 2 (`BRC-03`, `BRC-13`). |
| `DEC-QUIZ-04` | Khi thi chưa đạt, API trả `suggestedLessons` theo `relatedLessonId` của câu sai (fallback bài đầu module); UI phòng học liệt kê bài học trong học phần để ôn nhanh. | Đã xác minh ở `MT-030` và `quiz.service.spec.ts` (`BRC-04`). |
| `DEC-QUIZ-05` | Quản lý thời gian làm bài phía server qua bảng `quiz_sessions` (ân hạn mạng 15 giây), khôi phục khi F5 và tự nộp khi hết giờ; quá hạn ghi 1 lượt `EXPIRED` (`0%`, HTTP `422`). | Đã xác minh ở `MT-031`, `UI-R07-11` (`PASS`) và `session.spec.ts` (`BRC-06`). |
| `TBC-01` | Chuẩn hóa hiển thị số liệu Dashboard quản trị (`roster` khớp ghi danh đang hoạt động, `monthlyAttempts` theo giờ Việt Nam UTC+7, biểu ngữ quá hạn có drill-down). | Đã kiểm chứng ở `UI-R04-07`, `UI-R04-08` và `reports.service.spec.ts`. |
| `TBC-02` | Khóa học đã xuất bản được tái sử dụng đồng thời trong Lộ trình và khi giao khóa học lẻ; mở khóa gộp theo ngữ cảnh hợp lệ. | Đã kiểm chứng ở `BRC-07`, `week10-assignment-e2e.spec.ts`. |
| `TBC-03` | Baseline MVP v1.0 chốt 13 lộ trình theo 5 cấp bậc (`INTERN` đến `LEAD`) kết hợp chuyên môn (5 lộ trình `isMandatory=true`), 4 nhóm kỹ năng cố định `COURSE_SKILLS` và `STRICT_LESSON_ORDER=false`. | Đã nạp đầy đủ trên Azure Staging (20 khóa, 380 câu hỏi, 13 lộ trình) trong `CONTENT-BANK-DATA-PLAN.md`. |

### 6.2 Các điểm còn mở cần chủ sở hữu nghiệp vụ chốt trước Production

1. ~~Có cho phép thi lại sau khi đã đạt nếu vẫn còn lượt hay không?~~ — Đã chốt MVP v1.0 (`DEC-QUIZ-02`): cho phép thi lại cải thiện điểm tốt nhất miễn còn lượt (`maxAttempts`).
2. ~~Điểm đạt có luôn tối thiểu 70%, hay cần cho phép cấu hình thấp hơn theo quiz/đợt đào tạo?~~ — Đã chốt MVP v1.0 (`DEC-QUIZ-02`): cấu hình trực tiếp `70–100%` trên từng đề.
3. ~~Quiz `FINAL` có cần điều kiện riêng trên toàn LearningPath không?~~ — Đã chốt MVP v1.0 (`DEC-QUIZ-03`): đối xử đồng nhất theo học phần; tách riêng `FINAL` và `FINAL_FAILED_ALERT` chuyển sang Phase 2.
4. Khi `STRICT_LESSON_ORDER=true`, thứ tự chỉ áp dụng cho bài bắt buộc hay mọi bài học? *(Cần xác nhận / TBC)*
5. ~~Hết thời gian làm quiz xử lý ra sao, và bộ đếm lượt được tính tại lúc bắt đầu hay lúc nộp?~~ — Đã triển khai và chốt (`BRC-06`): phiên thi `QuizSession` lưu trên PostgreSQL, tự nộp khi `00:00`, nộp quá hạn (+ 15 giây ân hạn) ghi 1 lượt `EXPIRED` (`0%`, HTTP `422`).
6. Chuẩn `ADVANCED` (`điểm yêu cầu + 15`, trần `97`) có phù hợp cho mọi cấp bậc/nhóm kỹ năng không? *(Cần xác nhận / TBC)*
7. ~~Taxonomy kỹ năng có cần chuẩn hóa cố định hay để tự do?~~ — Đã chuẩn hóa MVP (`BRC-21`): cố định 4 nhóm `COURSE_SKILLS` (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`). Cần xác nhận lộ trình mở rộng danh mục kỹ năng động cho Phase 2. *(Cần xác nhận / TBC)*
8. SLA xử lý enrollment quá hạn và chính sách lưu trữ dài hạn cho nhật ký quản trị 35 hành động (`user_audit_logs`). *(Cần xác nhận / TBC)*

## 7. Nguồn đối chiếu

- [Glossary](./GLOSSARY.md) — thuật ngữ chuẩn và cách dùng tên kỹ thuật.
- [SRS](./SRS.md) — nhóm quy tắc nghiệp vụ `BR-01` đến `BR-14`; catalog dùng mã `BRC-*` riêng và diễn giải chi tiết hơn.
- [Business Process / BPMN](./BUSINESS-PROCESS.md) — luồng quy trình và ngoại lệ.
- [Stakeholder & Role Matrix](./STAKEHOLDER-ROLE-MATRIX.md) — ma trận phân quyền và bản đồ điều hướng.
- [API Reference](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/API-REFERENCE.md) — endpoint và quyền API.
- [Quiz service](../../backend/src/quiz/quiz.service.ts), [Quiz DTO](../../backend/src/quiz/quiz.dto.ts), [Prisma schema](../../backend/prisma/schema.prisma).
- [Unlock engine](../../backend/src/progress/unlock-engine.ts), [Access service](../../backend/src/progress/access.service.ts), [Environment validation](../../backend/src/config/env.validation.ts).
- [Enrollment helpers](../../backend/src/enrollments/enrollment.helpers.ts), [Enrollment service](../../backend/src/enrollments/enrollments.service.ts).
- [Reminder helper](../../backend/src/notifications/reminder.helper.ts), [Notifications service](../../backend/src/notifications/notifications.service.ts).
- [Competency constants](../../backend/src/competency/competency.constants.ts), [Competency service](../../backend/src/competency/competency.service.ts).
- [Users service](../../backend/src/users/users.service.ts), [HRM service](../../backend/src/hrm/hrm.service.ts).
