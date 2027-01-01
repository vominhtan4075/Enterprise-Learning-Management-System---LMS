# BÁO CÁO TỔNG HỢP HIỆN TRẠNG TRIỂN KHAI HỆ THỐNG (SYSTEM IMPLEMENTATION SUMMARY)
**Dự án:** Hệ thống Quản lý Đào tạo Nội bộ & Đánh giá Năng lực Nhân sự — **Corporate LMS NovaTech**  
**Mục đích tài liệu:** Cung cấp hiện trạng nghiệp vụ và kỹ thuật **chính xác 100% theo mã nguồn thực tế** (Backend NestJS + Prisma PostgreSQL/pgvector + Redis & Frontend Next.js) để Business Analyst (BA) và QA đối chiếu thiết kế Test Case (API Testing & UI/E2E Testing).  
**Ngày trích xuất mã nguồn:** 14/12/2026 (cập nhật đồng bộ tới 01/01/2027 — nhánh `develop` sau PR #101–#124 & deploy Azure Staging run `52883308646`)

---

## Thông tin nền tảng kỹ thuật cần biết khi kiểm thử
- **Backend API:** Chạy mặc định tại `http://localhost:3000`, tiền tố toàn cục `/api/v1` (Swagger UI tại `/api/docs`), gồm **16 controller / 91 REST endpoints**.
- **Frontend Web Portal:** Chạy tại `http://localhost:3001` (Next.js App Router, **20 trang `page.tsx`**).
- **Cơ sở dữ liệu & Bộ nhớ đệm:** PostgreSQL 16 tích hợp `pgvector` (**24 bảng dữ liệu / 10 enums / 11 migrations**: 21 bảng nghiệp vụ lõi gồm `departments`, `quiz_sessions`, `auth_sessions`, `user_audit_logs` + 3 bảng AI RAG `document_chunks`, `ai_chat_sessions`, `ai_chat_messages`) + Redis (dùng cho cache `v6` danh sách/dashboard, khóa đăng nhập sai và giới hạn tần suất hỏi AI Tutor; cả phiên đăng nhập `auth_sessions` lẫn phiên làm bài kiểm tra `quiz_sessions` đều lưu bền vững trực tiếp trên PostgreSQL).
- **Kiểm thử tự động & CI (`.github/workflows/ci.yml`):** Backend Jest Unit Tests **17 suites / 269/269 runtime tests** (sau PR #124 thêm +4 test Quiz); Playwright API E2E **7 tệp / 27 tests** (bổ sung `week10-assignment-e2e.spec.ts` `TC19–TC21` cho `GAP-07` và `week10-rbac-matrix.spec.ts` `TC22–TC26` cho `GAP-08` ở PR #116); Playwright UI Smoke E2E **5 tệp / 26 runtime tests** (23 khai báo tĩnh) tích hợp chạy trực tiếp trong CI cùng kiểm tra chặt Frontend ESLint (PR #105).
- **Dữ liệu Content Bank & Azure Staging (PR #115, #120, #121):** Đã nạp hoàn chỉnh bộ dữ liệu thật qua `backend/prisma/import-training-data.ts` (và tích hợp tùy chọn `import_content_bank` / `sync_ai_rag_only` trong `.github/workflows/cd.yml`) gồm **20 khóa học thật, 40 học phần, 64 bài học (20 PDF `6.4 MB`), 28 đề Quiz / 380 câu hỏi, 13 lộ trình, 150 học viên theo 4 phòng ban, 936 lượt thi, 363 điểm năng lực** và **AI Tutor RAG đã đánh chỉ mục 43/43 bài (674 đoạn)**.
- **Tài khoản Seed mặc định (mật khẩu chung `Password123!`):**
  - `admin@novatech.com` (`ADMIN` – cấp bậc `LEAD`)
  - `hr@novatech.com` (`HR` – cấp bậc `SENIOR`)
  - `trainer@novatech.com` (`TRAINER` – cấp bậc `SENIOR`)
  - `fresher.java@novatech.com` (`EMPLOYEE` – cấp bậc `FRESHER`)
  - `huan.nguyen@novatech.com` (`EMPLOYEE` – cấp bậc `JUNIOR`)
  - `khanh.nguyen3@novatech.com` (`EMPLOYEE` – cấp bậc `INTERN`)

---

## 1. ĐỐI TƯỢNG & PHÂN QUYỀN (ACTORS & PERMISSIONS)

### 1.1. Danh sách Vai trò (Roles) & Tác nhân trong Database / Middleware
1. **4 Vai trò người dùng chính thức trong CSDL** (bảng `roles`, enum `RoleCode`, nhúng trực tiếp trong JWT payload):
   - **`EMPLOYEE` (Học viên / Nhân viên):** Chỉ xem và học các khóa học, lộ trình đã xuất bản và được phân công cho mình; làm bài kiểm tra tính điểm chính thức; theo dõi tiến độ & năng lực cá nhân; hỏi đáp AI Tutor trên các bài học đã mở khóa.
   - **`TRAINER` (Giảng viên nội bộ):** Tạo và biên soạn khóa học, học phần, bài giảng, tệp PDF, đề kiểm tra Quiz **do chính mình tạo** (`createdById === user.id`); tự xuất bản/hủy xuất bản khóa học của mình; xem các khóa học đã xuất bản của hệ thống; giao khóa học lẻ của mình cho học viên và gia hạn các lượt giao đó; xem báo cáo trong phạm vi lớp mình phụ trách.
   - **`HR` (Quản trị Đào tạo & Nhân sự):** Thiết kế và quản lý Lộ trình học tập theo 5 cấp bậc vị trí (`LearningPath`); xem toàn bộ khóa học **đã xuất bản** (không xem/sửa được bản nháp riêng của Giảng viên); giao lộ trình và khóa học lẻ cho cá nhân/phòng ban/cấp bậc; gia hạn & hủy ghi danh; đồng bộ nhân sự từ HRM; xem và xuất báo cáo toàn công ty; kích hoạt quét nhắc hạn và tính lại Ma trận năng lực.
   - **`ADMIN` (Quản trị viên hệ thống):** Toàn quyền trên mọi phân hệ; là vai trò duy nhất quản lý tài khoản người dùng & phòng ban (`/users`) và tra cứu Nhật ký quản trị hệ thống (`/audit-logs`, 35 loại hành động); có đặc quyền vượt qua (override) nhiều chốt chặn bảo vệ cấu trúc của `TRAINER` và `HR`, ngoại trừ các chốt chặn bảo toàn lịch sử thi như `DELETE /quizzes/:id` khi đã có lượt thi hoặc phiên thi đang mở (chi tiết ở Mục 4).
2. **Tác nhân tích hợp bên ngoài (`SYSTEM_HRM` qua `ApiKeyGuard`):**
   - Xác thực bằng header `x-api-key` khớp hằng thời gian (`timingSafeEqual`) với biến môi trường `HRM_API_KEY` trên 2 API: `GET /api/v1/hrm/employees` và `POST /api/v1/hrm/sync-users`.
   - *Lưu ý triển khai:* `ApiKeyGuard` cũng cho phép người dùng đăng nhập có JWT thuộc vai trò `ADMIN` hoặc `HR` gọi trực tiếp 2 API này từ giao diện Web mà không cần đính kèm header `x-api-key`.
3. **5 Cấp bậc vị trí công việc (`enum PositionLevel` trên bảng `users`):**
   - `INTERN`, `FRESHER`, `JUNIOR`, `SENIOR`, `LEAD` — Không dùng để phân quyền tính năng hệ thống, nhưng quyết định **Lộ trình Onboarding tự động** và **Ngưỡng điểm chuẩn đạt yêu cầu** trên Ma trận năng lực.
4. **Chuỗi 4 tầng Guard toàn cục tại Backend (`AppModule`):**
   - Mọi request đi qua lần lượt: `ThrottlerGuard` (giới hạn request/phút) $\rightarrow$ `JwtAuthGuard` (kiểm tra chữ ký HS256, `sub`, `sid`, `tokenVersion`, trạng thái `isActive`/`deletedAt` và bản ghi `auth_sessions` còn hạn trực tiếp trên PostgreSQL) $\rightarrow$ `MustChangePasswordGuard` (chặn toàn bộ API với mã `403 AUTH_MUST_CHANGE_PASSWORD` nếu `mustChangePassword = true`, ngoại trừ `/api/v1/auth/me`, `/api/v1/auth/change-password`, `/api/v1/auth/logout`, `/api/v1/auth/refresh`, `/api/v1/health`) $\rightarrow$ `RolesGuard` (đối chiếu `@Roles(...)`).

### 1.2. Bảng ma trận phân quyền chi tiết theo từng Module (Backend API thực tế)
> **Lưu ý quan trọng cho BA:** Trong toàn bộ source code hiện tại **KHÔNG có luồng "Gửi duyệt / Phê duyệt (Approval)"** cho Khóa học hay Lộ trình. Khóa học chỉ có 2 trạng thái `Bản nháp (isPublished = false)` $\leftrightarrow$ `Đã xuất bản (isPublished = true)` do chính `TRAINER` sở hữu hoặc `ADMIN` bật/tắt trực tiếp.

| Phân hệ / Module | Thao tác nghiệp vụ | `EMPLOYEE` | `TRAINER` | `HR` | `ADMIN` | Hệ thống HRM (`x-api-key`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **1. Xác thực & Hồ sơ (`Auth`)** | Đăng nhập (`POST /auth/login`), Cấp lại token (`POST /auth/refresh`), Đăng xuất (`POST /auth/logout`) | ✅ | ✅ | ✅ | ✅ | ❌ |
| | Xem hồ sơ (`GET /auth/me`), Đổi họ tên hiển thị (`PUT /auth/me`), Đổi mật khẩu (`POST /auth/change-password`) | ✅ (Chính mình) | ✅ (Chính mình) | ✅ (Chính mình) | ✅ (Chính mình) | ❌ |
| **2. Người dùng & Phòng ban (`Users`)** | Xem danh sách người dùng (`GET /users`) & Danh mục phòng ban (`GET /users/departments`) | ❌ (403) | ✅ *(Chỉ trả về `EMPLOYEE` đang active với 5 trường rút gọn; phòng ban không trả `userCount`)* | ✅ *(Xem đầy đủ user; phòng ban không trả `userCount`)* | ✅ *(Xem đầy đủ user và `userCount` từng phòng ban)* | ❌ |
| | Tạo/Sửa/Đổi Role/Khóa/Mở/Xóa mềm user; Thêm/Đổi tên/Chuyển nhân sự/Xóa phòng ban (`/users/departments*`); Tra cứu nhật ký quản trị (`GET /users/audit-logs`) | ❌ (403) | ❌ (403) | ❌ (403) | ✅ *(Chặn tự khóa/hạ quyền/xóa chính mình hoặc Admin cuối; đổi tên phòng ban cascade FK; chuyển phòng ban `Serializable` + `expectedCount`; xóa phòng ban chặn `409` nếu còn user; nhật ký phủ 35 `UserAuditAction`)* | ❌ |
| **3. Khóa học (`Courses`)** | Xem danh sách & chi tiết (`GET /courses`, `GET /courses/:id`) | ✅ *(Chỉ khóa đã xuất bản VÀ đã giao cho mình; ẩn `contentUrl/Text/fileId` ở cây khóa học)* | ✅ *(Chỉ các khóa học do chính mình tạo ra; khóa của GV khác trả 404)* | ✅ *(Chỉ khóa đã xuất bản; khóa nháp trả 404)* | ✅ *(Tất cả khóa học kể cả nháp)* | ❌ |
| | Tạo khóa học nháp (`POST /courses`) | ❌ (403) | ✅ *(Bắt buộc `skillName` thuộc 4 nhóm kỹ năng chuẩn)* | ❌ (403) | ✅ *(Bắt buộc `skillName` thuộc 4 nhóm kỹ năng chuẩn)* | ❌ |
| | Sửa khóa học (`PUT /courses/:id`) | ❌ (403) | ✅ *(Chỉ khóa mình tạo; chặn sửa `code` nếu đã có người học)* | ❌ (403) | ✅ *(Mọi khóa học, sửa được cả `code`)* | ❌ |
| | Xuất bản / Hủy xuất bản (`PATCH /courses/:id/publish`) | ❌ (403) | ✅ *(Chỉ khóa mình tạo; cần $\ge 1$ module & $\ge 1$ lesson; chặn ẩn nếu đang có người học/thuộc lộ trình)* | ❌ (403) | ✅ *(Vẫn bắt buộc $\ge 1$ module & $\ge 1$ lesson khi xuất bản; được phép cưỡng bức ẩn nháp)* | ❌ |
| | Xóa mềm khóa học (`DELETE /courses/:id`) | ❌ (403) | ✅ *(Chỉ khóa mình tạo; chặn nếu thuộc lộ trình active hoặc có người đang `IN_PROGRESS`)* | ❌ (403) | ✅ *(Xóa mềm được cả khóa đang dùng)* | ❌ |
| **4. Học phần & Bài giảng (`Modules` & `Lessons`)** | Tạo / Sửa / Đổi thứ tự / Xóa mềm Học phần & Bài giảng | ❌ (403) | ✅ *(Chỉ trên khóa học mình tạo; chịu ràng buộc bảo vệ tiến độ người học)* | ❌ (403) | ✅ *(Toàn quyền trên mọi khóa học)* | ❌ |
| | Xem nội dung bài giảng (`GET /lessons/:id`) | ✅ *(Phải được ghi danh VÀ bài học không bị khóa theo BR-02)* | ✅ *(Chỉ bài giảng thuộc khóa học do chính mình tạo)* | ✅ *(Chỉ khóa đã publish)* | ✅ | ❌ |
| **5. Tệp tài liệu PDF (`Files`)** | Tải lên PDF (`POST /files`) | ❌ (403) | ✅ | ❌ (403) | ✅ | ❌ |
| | Xem / Tải luồng PDF (`GET /files/:id`) | ✅ *(Thuộc khóa đã giao & có ít nhất 1 bài gắn file đã mở khóa BR-02)* | ✅ *(Chỉ file mình tải lên hoặc gắn với bài thuộc khóa mình tạo)* | ✅ *(File gắn với bài của khóa đã publish)* | ✅ | ❌ |
| **6. Đề kiểm tra & Câu hỏi (`Quizzes`)** | Tạo / Sửa / Xuất bản / Xóa đề Quiz; Xem lịch sử phiên bản đề (`GET /quizzes/:id/versions`, `/:versionId`); Thêm / Sửa / Xóa mềm câu hỏi; Tải mẫu & Import Excel (`.xlsx`) | ❌ (403) | ✅ *(Chỉ trên khóa học do chính mình tạo; `DELETE /quizzes/:id` bị chặn `422` nếu đã có lượt thi hoặc phiên thi đang mở)* | ❌ (403) | ✅ *(Toàn quyền; riêng `DELETE /quizzes/:id` vẫn bị chặn `422` nếu đã có lượt thi hoặc phiên thi đang mở)* | ❌ |
| | Xem thông tin đề thi (`GET /quizzes/:id`) | ✅ *(Phải mở khóa BR-02; trước khi bắt đầu phiên chỉ nhận `questionCount`, lịch sử lượt thi và `questions: []`; chỉ nhận câu hỏi ẩn đáp án trong phiên đang làm)* | ✅ *(Chỉ đề thi thuộc khóa học do chính mình tạo; khóa của GV khác trả 404)* | ✅ *(Chỉ khóa đã publish; thấy đề ẩn đáp án)* | ✅ *(Thấy đầy đủ đáp án & cấu hình)* | ❌ |
| | Khởi tạo/khôi phục phiên thi PostgreSQL `QuizSession` (`POST /quizzes/:id/start`) & Nộp bài idempotent kèm `attemptId` (`POST /quizzes/:id/submit`) | ✅ *(Vai trò duy nhất được thi & nộp bài)* | ❌ (403) | ❌ (403) | ❌ (403) | ❌ |
| | Xem gợi ý ôn tập khi trượt (`GET /quizzes/:id/retake-suggestions`) | ✅ *(Dữ liệu lượt thi gần nhất của chính mình)* | ✅ *(Không khóa `@Roles`, nhưng chỉ tìm theo `actor.id` nên trả 404 vì GV không thi)* | ✅ *(Tương tự: trả 404)* | ✅ *(Tương tự: trả 404)* | ❌ |
| **7. Lộ trình học tập (`Learning Paths`)** | Xem danh sách & chi tiết (`GET /learning-paths`, `GET /learning-paths/:id`) | ✅ *(Chỉ lộ trình đã được giao cho mình + kèm trạng thái khóa BR-02)* | ✅ *(Chỉ lộ trình có chứa khóa học do chính mình tạo; ẩn cấu trúc các chặng của GV khác)* | ✅ | ✅ | ❌ |
| | Kiểm tra cấu trúc chuẩn (`GET /learning-paths/:id/validation`) | ❌ (403) | ✅ *(Chỉ lộ trình có chứa khóa học do chính mình tạo)* | ✅ | ✅ | ❌ |
| | Tạo / Sửa / Lưu trữ (Archive) lộ trình; Thêm / Gỡ / Sắp xếp khóa học trong lộ trình | ❌ (403) | ❌ (403) | ✅ *(Chặn sửa cấu trúc/archive nếu đang có học viên `IN_PROGRESS`)* | ✅ *(Được phép override ngay cả khi đang có người học)* | ❌ |
| **8. Ghi danh & Giao bài (`Enrollments`)** | Giao khóa học lẻ (`POST /enrollments`) | ❌ (403) | ✅ *(Chỉ giao được khóa học đã publish do chính mình tạo)* | ✅ *(Mọi khóa học đã publish)* | ✅ *(Giao được cả khóa học nháp)* | ❌ |
| | Giao lộ trình học tập (`POST /assignments/path`) | ❌ (403) | ❌ (403) | ✅ *(Lộ trình phải đạt chuẩn cấu trúc)* | ✅ *(Hỗ trợ cờ `allowIncomplete=true` bỏ qua lỗi cấu trúc)* | ❌ |
| | Xem danh sách ghi danh (`GET /enrollments`) | ✅ *(Chỉ của chính mình)* | ✅ *(Chỉ khóa học lẻ do mình giao hoặc thuộc khóa mình tạo; không thấy PathEnrollment)* | ✅ *(Toàn bộ)* | ✅ *(Toàn bộ)* | ❌ |
| | Gia hạn hạn chót đơn lẻ (`PUT /enrollments/:id`) & hàng loạt đa chương trình (`POST /enrollments/extend`) | ❌ (403) | ✅ *(Chỉ bản ghi khóa học lẻ do mình giao hoặc thuộc khóa mình tạo; chặn `403` với mục lộ trình `PATH`)* | ✅ *(Toàn bộ `COURSE`, `PATH`, `MIXED`)* | ✅ *(Toàn bộ `COURSE`, `PATH`, `MIXED`)* | ❌ |
| | Hủy ghi danh (`DELETE /enrollments/:id`) | ❌ (403) | ❌ (403) | ✅ | ✅ | ❌ |
| **9. Tiến độ học tập (`Progress`)** | Xem tiến độ cá nhân (`GET /progress/my-progress`) | ✅ *(Tự kích hoạt auto-onboarding nếu chưa có lộ trình)* | ✅ *(Trả mảng rỗng)* | ✅ *(Trả mảng rỗng)* | ✅ *(Trả mảng rỗng)* | ❌ |
| | Đánh dấu hoàn thành bài học (`POST /progress/update`) | ✅ *(Chỉ `EMPLOYEE`)* | ❌ (403) | ❌ (403) | ❌ (403) | ❌ |
| **10. Năng lực & Báo cáo (`Competency` & `Reports`)** | Xem Dashboard (`GET /reports/dashboard`) & Năng lực cá nhân (`GET /reports/competency-matrix/me`) | ✅ *(Số liệu cá nhân)* | ✅ *(Số liệu lớp phụ trách)* | ✅ *(Số liệu toàn công ty)* | ✅ *(Số liệu toàn công ty)* | ❌ |
| | Xem Ma trận năng lực, Xuất Excel (5 bộ lọc), Danh mục khóa học báo cáo (`GET /reports/course-options`), Báo cáo hoàn thành & Báo cáo điểm Quiz (hỗ trợ lọc `year`/`quarter`) | ❌ (403) | ✅ *(API & UI lọc theo phạm vi học viên thuộc lớp mình phụ trách)* | ✅ *(Toàn công ty)* | ✅ *(Toàn công ty)* | ❌ |
| | Đồng bộ/Tính lại toàn bộ Ma trận năng lực (`POST /competency/recalculate`) | ❌ (403) | ❌ (403) | ✅ | ✅ | ❌ |
| **11. Thông báo (`Notifications`)** | Xem thông báo, Đánh dấu đã đọc 1 hoặc tất cả (`GET`, `PATCH /:id/read`, `PATCH /read-all`) | ✅ *(Của chính mình)* | ✅ *(Của chính mình)* | ✅ *(Của chính mình)* | ✅ *(Của chính mình)* | ❌ |
| | Kích hoạt quét nhắc hạn & quá hạn ngay (`POST /notifications/reminders/run`) | ❌ (403) | ❌ (403) | ✅ | ✅ | ❌ |
| **12. Đồng bộ HRM (`HRM`)** | Lấy nguồn nhân sự giả lập (`GET /hrm/employees`) & Đồng bộ (`POST /hrm/sync-users`) | ❌ (403) | ❌ (403) | ✅ *(Qua JWT)* | ✅ *(Qua JWT)* | ✅ *(Qua `x-api-key`)* |
| | Xem lịch sử đồng bộ (`GET /hrm/sync-logs`, `/:id`) & Đối soát đào tạo (`GET /hrm/training-status`) | ❌ (403) | ❌ (403) | ✅ | ✅ | ❌ *(Cần JWT HR/ADMIN)* |
| **13. Trợ lý AI Tutor (`AI RAG`)** | Xem trạng thái AI, Hỏi đáp RAG, Xem/Xóa lịch sử phiên chat (`/ai/status`, `/ai/chat`, `/ai/sessions`) | ✅ *(Dành riêng cho Học viên; chỉ tra cứu trên bài học đã giao & đã mở khóa BR-02)* | ❌ (403) | ❌ (403) | ❌ (403) | ❌ |
| | Nhúng vector lại 1 bài học (`POST /ai/index/lesson/:lessonId`) | ❌ (403) | ✅ *(Chỉ bài thuộc khóa mình tạo)* | ❌ (403) | ✅ | ❌ |
| | Đồng bộ chỉ mục vector toàn bộ / theo khóa (`POST /ai/index/rebuild`) | ❌ (403) | ❌ (403) | ❌ (403) | ✅ *(Chỉ `ADMIN`)* | ❌ |

### 1.3. Phân quyền Menu & Route Guard ở Frontend (`frontend/src/lib/rbac.ts`)
Frontend kiểm soát hiển thị Menu điều hướng (`NAV_ITEMS`, chia thanh Sidebar quản trị thành 3 nhóm) và quyền truy cập đường dẫn qua hàm `canAccessRoute(pathname, role)` trong `PortalProtectedLayout` (nếu không đủ quyền sẽ hiển thị màn hình *"Bạn không có quyền truy cập khu vực này"*), đồng bộ hoàn toàn với phân quyền Backend:
- **Nhóm `Đào tạo` (`main`):** `Tổng quan đào tạo` (`/dashboard`), `Quản lý khóa học` (`/courses`), `Quản lý lộ trình` (`/learning-paths`), `Quản lý ghi danh` (`/enrollments`).
- **Nhóm `Theo dõi và báo cáo` (`monitoring`):** `Ma trận năng lực` (`/competency`), `Báo cáo đào tạo` (`/reports`).
- **Nhóm `Quản trị hệ thống` (`management`):** `Đồng bộ nhân sự` (`/hrm` — `HR`, `ADMIN`), `Quản lý người dùng` (`/users` — `ADMIN`), `Nhật ký quản trị` (`/audit-logs` — `ADMIN`).

Quy tắc phạm vi các route trọng yếu:
1. **Trang `/competency` (`Ma trận năng lực`) & `/reports` (`Báo cáo đào tạo`):** Mở cho `HR`, `ADMIN`, `TRAINER` (với `TRAINER`, dữ liệu tự động lọc theo phạm vi học viên và quiz thuộc khóa mình phụ trách, đồng thời ẩn nút đồng bộ toàn cục `POST /competency/recalculate`).
2. **Trang `/learning-paths` (`Quản lý lộ trình`) và `/learning-paths/[id]`:** Mở cho `HR`, `ADMIN` (toàn quyền biên tập) và `TRAINER` (chế độ chỉ đọc — chỉ hiển thị các lộ trình có chứa khóa học của giảng viên đó, ẩn chi tiết các chặng thuộc giảng viên khác); riêng `/learning-paths/[id]` mở thêm cho `EMPLOYEE` xem tiến độ lộ trình của mình.
3. **Trang `/courses` (`Quản lý khóa học`) vs `/courses/[id]` vs `/courses/[id]/builder`:** Danh mục quản trị `/courses` chỉ mở cho `TRAINER`, `HR`, `ADMIN` (chặn `EMPLOYEE`); Phòng học `/courses/[id]` mở cho học viên đã ghi danh; Studio `/courses/[id]/builder` chỉ mở cho `ADMIN` và `TRAINER`.

---

## 2. DANH SÁCH CHỨC NĂNG ĐÃ TRIỂN KHAI (IMPLEMENTED FEATURES)

### 2.1. Đăng nhập, Phiên 8 giờ, Đổi mật khẩu bắt buộc & Hồ sơ (`/login`, `/change-password`, `/profile`)
- **Đăng nhập (`/login`) & Duy trì phiên 8 giờ (`auth_sessions`):** Gọi `POST /api/v1/auth/login` tạo bản ghi `AuthSession` có hạn cố định **8 giờ** từ lúc đăng nhập, đặt cookie `lms_refresh` (`HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/v1/auth`) và cấp JWT Access Token thời hạn **45 phút (`45m`)** lưu trong `sessionStorage`. Khi access token sắp hết hạn hoặc nhận `401`, `api-client.ts` tự gọi `POST /api/v1/auth/refresh` (kèm header `x-lms-session` và cookie `lms_refresh`) để xoay vòng refresh token an toàn và cấp Access Token mới mà không làm mất câu trả lời đang làm (kể cả trong phòng thi Quiz), đồng thời vẫn tự đăng xuất đúng mốc 8 giờ.
- **Đổi mật khẩu lần đầu (`/change-password`):** Tự động chuyển hướng cưỡng bức nếu `user.mustChangePassword === true` hoặc khi bất kỳ API nào trả lỗi `403 AUTH_MUST_CHANGE_PASSWORD`. Sau khi đổi mật khẩu thành công, Backend tăng `tokenVersion` (+1), xóa toàn bộ `auth_sessions` của người dùng đó và xóa cookie `lms_refresh`, sau đó Frontend tự động đăng nhập lại bằng mật khẩu mới để cấp phiên mới mượt mà.
- **Hồ sơ cá nhân (`/profile`):** Cho phép mọi vai trò sửa duy nhất trường **Họ và tên hiển thị** (`PUT /auth/me`) và đổi mật khẩu chủ động; các trường Email, Vai trò, Cấp bậc, Phòng ban, Mã nhân viên khóa `disabled` (chỉ đọc).
- **Đăng xuất:** Xóa riêng bản ghi `auth_sessions` theo `(userId, sid)` của trình duyệt hiện tại (cô lập phiên giữa các trình duyệt), xóa cookie `lms_refresh` và dọn sạch `sessionStorage`. Các phiên quá hạn được cron `@Cron('17 * * * *')` tự động dọn mỗi giờ.

### 2.2. Trang chủ Tổng quan theo hai giao diện tách biệt (`/dashboard`)
- **Giao diện Học viên (`LearnerDashboardView` — chủ đề màu Xanh lá `#176552`, thanh tab ngang trên đỉnh):**
  - Tự động gợi ý tác vụ học tập kế tiếp (`nextUp`: bài giảng tiếp theo hoặc đề kiểm tra vừa mở khóa) kèm nút đi thẳng vào phòng học.
  - Khay chương trình đang theo học (ưu tiên hiển thị mục Quá hạn $\rightarrow$ Đang học $\rightarrow$ Hoàn thành) và **Lịch tháng tương tác** đánh dấu màu các ngày có hạn chót (`deadline`).
- **Giao diện Nhân sự quản trị (`StaffDashboardView` — menu `Tổng quan đào tạo`, thanh Sidebar dọc 3 nhóm thu gọn được):**
  - Nâng cấp bộ lọc theo **Năm / Quý**, dải cảnh báo đỏ số lượt ghi danh đang quá hạn có liên kết mở thẳng danh sách quá hạn (drill-down từ `overdueEnrollments`) và **5 biểu đồ tương tác** dựa trên dữ liệu `roster` (khớp ghi danh đang hoạt động) và `monthlyAttempts` (lượt thi đạt/chưa đạt theo từng tháng giờ Việt Nam UTC+7) từ `GET /reports/dashboard` (cache `v6`).

### 2.3. Quản lý người dùng, Phòng ban & Nhật ký quản trị (`/users`, `/audit-logs` — Chỉ `ADMIN`)
- Danh sách người dùng phân trang (`DataTable` kèm cột sticky và chọn số dòng/trang), tìm kiếm theo họ tên/email/mã NV, lọc theo Vai trò, Cấp bậc, Phòng ban, Trạng thái hoạt động.
- **Quản trị danh mục Phòng ban (`/users/departments*`):** Thêm phòng ban mới (tên duy nhất không phân biệt hoa thường), đổi tên phòng ban tự động lan truyền sang toàn bộ tài khoản liên kết qua FK `ON UPDATE CASCADE`, chuyển toàn bộ (`ALL`) hoặc nhóm tài khoản chọn lọc (`SELECTED`) sang phòng ban khác trong giao dịch `Serializable` có kiểm tra `expectedCount` (`409` nếu lệch số lượng, ghi `PROFILE_UPDATE`), và xóa phòng ban (chặn `409` nếu vẫn còn tài khoản chưa xóa mềm).
- Tạo người dùng mới: Nếu Admin **để trống ô mật khẩu**, Backend tự sinh mật khẩu ngẫu nhiên dạng `Nv@<base64>9!` ($\ge 12$ ký tự), bật `mustChangePassword = true` và trả `temporaryPassword` để UI bật hộp thoại cho Admin sao chép gửi nhân viên.
- Đổi Role, Khóa / Mở khóa tài khoản, Xóa mềm tài khoản: Có hộp thoại xác nhận (`ConfirmDialog`) trước khi thực thi, tăng `tokenVersion`, xóa `auth_sessions`/cache để thu hồi phiên ngay lập tức và ghi vết bất biến vào bảng `user_audit_logs` trong cùng transaction.
- **Nhật ký quản trị (`/audit-logs`):** Trang tra cứu lịch sử thao tác quản trị toàn hệ thống (`GET /api/v1/users/audit-logs`, chỉ `ADMIN`) phủ đủ **35 hành động `UserAuditAction`** thuộc 6 nhóm quản trị (Tài khoản, Ghi danh, Phòng ban, Khóa học & học liệu, Đề kiểm tra, Lộ trình) trên 7 service; hỗ trợ tìm kiếm theo người thực hiện/đối tượng/mã NV và mã/tiêu đề khóa học hoặc lộ trình trong cột `enrollment` JSONB, lọc theo loại hành động và khoảng ngày `from`–`to` theo giờ Việt Nam, phân trang `25` dòng/trang (tối đa `100`).

### 2.4. Quản lý khóa học & Studio Biên soạn Khóa học (`/courses`, `/courses/[id]/builder`)
- **Danh sách khóa học (`/courses`):** Tìm kiếm theo tên/mã, lọc `Tất cả / Đã xuất bản / Bản nháp` (riêng `TRAINER` chỉ thấy các khóa học do chính mình biên soạn; `HR` chỉ thấy khóa học đã xuất bản). Khi tạo khóa học mới (`POST /api/v1/courses`), trường `skillName` là bắt buộc và phải chọn trong **4 nhóm kỹ năng chuẩn** (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`).
- **Studio Biên soạn 2 khung (`/courses/[id]/builder` — `ADMIN` & Owner `TRAINER`):**
  - Khung trái: Cây đề cương toàn khóa học, tạo nhanh Học phần (`Module`), đổi thứ tự Học phần lên/xuống (chạy Transaction 2 bước trên Backend để không vi phạm ràng buộc thứ tự dương).
  - Khung phải (3 tab theo Học phần):
    1. **Bài giảng (`LESSONS`):** Tạo/sửa/xóa mềm/đổi thứ tự bài học với 3 định dạng: `VIDEO` (nhúng link YouTube hoặc `<video>` trực tiếp), `PDF` (tải tệp PDF lên máy chủ qua `POST /api/v1/files`, chặn nhập nhầm link video vào loại PDF — PR #93), `MARKDOWN` (soạn văn bản Markdown trực tiếp hoặc tải lên tệp `.md` UTF-8 tối đa 1 MB qua `multipart/form-data` — PR #93), cấu hình thời lượng phút và cờ **Bài học bắt buộc (`isRequired`)**.
    2. **Đề kiểm tra (`QUIZ` — `QuizManagerPanel`):** Quản lý đề thi trắc nghiệm gắn 1-1 với Học phần (xem chi tiết tại Mục 2.5).
    3. **Thiết lập học phần (`CONFIG`):** Sửa tên, mô tả, mốc ngày gợi ý Onboarding (`dayStart`, `dayEnd`).

### 2.5. Ngân hàng Câu hỏi Quiz, Lịch sử Phiên bản đề & Nhập từ Excel (`QuizManagerPanel`)
- Thiết lập đề kiểm tra đồng nhất cho từng Học phần (không bắt phân loại `MODULE` hay `FINAL` để tối giản thao tác cho người ra đề): Tên đề, Điểm chuẩn đạt (`70–100%`), Thời gian làm bài (`phút` hoặc bỏ trống/`null` = không giới hạn), Số lượt làm tối đa (`1–20`), **Trộn thứ tự câu hỏi (`shuffleQuestions`, mặc định bật `true`, chỉ áp dụng cho lượt làm bài mới — PR #124)**, Xuất bản / Hủy xuất bản / Xóa đề. Khi lưu cấu hình đề (`PUT /quizzes/:id`), Frontend chỉ gửi các trường đã thay đổi kèm khóa lạc quan `expected` (trả `409 CONFLICT` nếu có người sửa đồng thời) và bảo toàn cấu hình chưa lưu khi thao tác câu hỏi; nhật ký `QUIZ_SETTINGS_CHANGE` ghi nhận thêm `shuffleQuestions` (`Bật`/`Tắt`). Riêng `DELETE /quizzes/:id` chặn **cả `ADMIN` lẫn `TRAINER`** (`422`) nếu đề thi đã có lượt thi hoặc phiên thi đang mở để bảo toàn lịch sử (hướng dẫn hủy xuất bản thay thế).
- Biên soạn câu hỏi trắc nghiệm **1 đáp án đúng** (từ 2 đến 6 phương án `A..F`), nhập giải thích đáp án và bật/tắt trạng thái hoạt động (`isActive`) của từng câu; xóa câu hỏi (`DELETE /questions/:id`) thực hiện xóa mềm (`deletedAt`, `isActive: false`) nhằm giữ nguyên snapshot đề cũ. Nhãn kỹ năng đánh giá năng lực được khai báo **1 lần duy nhất ở cấp Khóa học (`Course.skillName`)** theo 4 nhóm kỹ năng chuẩn.
- **Tra cứu phiên bản đề đã chấm (`GET /quizzes/:id/versions`, `GET /quizzes/:id/versions/:versionId`):** Cho phép `ADMIN` và `TRAINER` chủ khóa xem danh sách các phiên bản đề (`{ id, firstUsed, attempts }`) đã có lượt thi và mở xem lại `QuizSnapshot` đóng băng (câu hỏi và đáp án đúng tại thời điểm học viên làm bài).
- **Nhập câu hỏi hàng loạt từ Excel (`.xlsx`):**
  - Tải file mẫu chuẩn hóa tạo động bằng `ExcelJS` (`GET /quizzes/questions-template`) gồm sheet `Cau_Hoi` và `Huong_Dan`.
  - Tải lên file `.xlsx` (`POST /quizzes/:id/questions/import-excel`) với 2 chế độ: **Cộng nối tiếp (`append`)** hoặc **Thay thế toàn bộ câu cũ (`replace` — xóa mềm câu cũ)**. Báo lỗi chi tiết từng dòng nếu thiếu câu hỏi, dưới 2 lựa chọn, hoặc đáp án đúng không khớp cột có nội dung.

### 2.6. Quản lý lộ trình 5 Cấp bậc (`/learning-paths`, `/learning-paths/[id]`)
- Quản lý danh mục lộ trình theo 5 cấp bậc (`INTERN` $\rightarrow$ `LEAD`), lọc theo cấp bậc, tạo/sửa/lưu trữ (`archive`). Tự sinh mã slug không dấu nếu bỏ trống ô `code`.
- Trang chi tiết lộ trình (`/learning-paths/[id]`):
  - Với `HR/ADMIN`: Thêm khóa học đã xuất bản vào lộ trình, đổi thứ tự chặng lên/xuống, gỡ khóa học và xem bảng **Kiểm tra điều kiện giao bài trực tiếp** (`validateStructure`: kiểm tra các khóa đã xuất bản, học phần có bài học, và học phần cuối cùng có Quiz đã xuất bản).
  - Với `TRAINER`: Chỉ xem được các lộ trình có chứa khóa học của mình (chế độ chỉ đọc & xem bảng kiểm tra cấu trúc); chỉ mở được vào các chặng khóa học do mình phụ trách.
  - Với `EMPLOYEE`: Hiển thị cây chương trình học theo từng chặng kèm trạng thái `Đã hoàn thành / Đang mở / Chưa mở (Locked)`.

### 2.7. Quản lý ghi danh & Gia hạn hàng loạt (`/enrollments`)
- Bảng theo dõi hợp nhất cả 2 loại ghi danh: **Lộ trình (`PATH`)** và **Khóa học lẻ (`COURSE`)**, lọc theo trạng thái (`Đang theo học`, `Quá hạn`, `Đã hoàn thành`), loại hình, phòng ban (khớp chính xác không phân biệt hoa thường), khoảng ngày giao `from`–`to` theo giờ Việt Nam và từ khóa; mỗi bản ghi khóa học trả kèm `course.isPublished`.
- **Trình thuật sĩ Giao bài (Modal Wizard):**
  - Chọn giao Khóa học lẻ (`HR`, `ADMIN`, `TRAINER`) hoặc Lộ trình (`HR`, `ADMIN`).
  - 3 phương thức chọn người nhận: **(1) Chọn đích danh từng nhân viên** (hỗ trợ tìm kiếm, lọc và **dán hàng loạt danh sách email/mã NV** cách nhau bằng dấu phẩy/xuống dòng để tự động khớp), **(2) Giao theo Phòng ban**, **(3) Giao theo Cấp bậc vị trí**.
  - Tự động bỏ qua nhân sự đã được giao trước đó (`skippedCount`) khi giao hàng loạt, tạo thông báo in-app, gửi email thông báo và ghi nhật ký `ENROLL`.
- **Gia hạn hạn chót đơn lẻ (`PUT /enrollments/:id`) và hàng loạt đa chương trình (`POST /enrollments/extend`):** Hỗ trợ 3 chế độ `COURSE`, `PATH`, `MIXED` trong một giao dịch nguyên tử; áp dụng khóa lạc quan `previousDeadline` (trả `409` nếu hạn chót đã bị người khác sửa trước đó); tự động đưa bản ghi đang `OVERDUE` về lại `IN_PROGRESS`, xóa các khóa chống trùng nhắc hạn cũ (`reminder:<id>:*`), phát sinh thông báo `DEADLINE_REMINDER` với `dedupeKey` dạng `extension:<type>:<id>:<iso>` và ghi nhật ký `DEADLINE_CHANGE`. `TRAINER` bị chặn `403` với mục lộ trình và giới hạn theo khóa mình tạo/giao.
- **Hủy ghi danh (`DELETE /enrollments/:id`):** Xóa bản ghi giao bài, ghi nhật ký `UNENROLL` kèm bản chụp JSONB `enrollment`, nhưng giữ nguyên lịch sử bài đã học (`UserProgress`) và lịch sử điểm thi (`QuizAttempt`) trong DB — nếu giao lại sau này sẽ tự động khôi phục `% tiến độ` đã tích lũy.

### 2.8. Không gian Lớp học, Phòng thi Quiz & Trợ lý AI Tutor (`/courses/[id]`, `/quizzes/[id]`)
- **Phòng học trực tuyến (`/courses/[id]`):**
  - Cột trái hiển thị cây Học phần / Bài giảng / Đề kiểm tra với biểu tượng khóa tuần tự `BR-02`.
  - Trình phát nội dung: Khung nhúng YouTube / Video HTML5, Trình đọc Markdown GFM, và **Trình xem PDF bảo mật** (tải luồng nhị phân có đính kèm Bearer JWT qua `apiBlob('/files/:id')` rồi dựng `Blob URL` trên trình duyệt, hỗ trợ tải về và mở toàn màn hình).
  - Thanh điều hướng cố định dưới đáy: *Bài trước*, nút **Đánh dấu hoàn thành** (chỉ hiện với `EMPLOYEE`), *Bài tiếp theo* hoặc *Bài kiểm tra học phần*.
- **Trợ lý học tập NovaTech AI Tutor (`AiTutorDrawer` ngay trong lớp học — dành riêng cho `EMPLOYEE`):**
  - Chỉ hiển thị và cho phép sử dụng đối với vai trò **Học viên (`EMPLOYEE`)** khi khóa học đã được mở khóa. Khung chat trượt bên phải cho phép chuyển phạm vi hỏi đáp giữa **Bài đang mở** và **Toàn khóa học** (chỉ truy xuất các bài đã mở khóa `BR-02` bằng tìm kiếm tương đồng vector `pgvector` + Google Gemini).
  - Hiển thị câu trả lời Markdown kèm **thẻ nguồn trích dẫn** (`Nguồn 1`, tên bài học, học phần, `% tương đồng`); bấm vào thẻ nguồn tự động chuyển bài giảng trên màn hình lớp học.
  - Lưu, xem lại và xóa lịch sử phiên hội thoại theo từng khóa học; việc nhúng chỉ mục vector học liệu được thực hiện tự động ở nền mỗi khi Giảng viên/Admin tạo hoặc cập nhật bài giảng (hoặc qua API quản trị chỉ mục `/ai/index/*`).
- **Phòng thi Trắc nghiệm (`/quizzes/[id]?start=1`):**
  - Khi học viên bắt đầu làm bài, Frontend gọi `POST /api/v1/quizzes/:id/start` để khởi tạo hoặc khôi phục phiên thi bền vững `QuizSession` trực tiếp trên PostgreSQL (thay thế phiên lưu Redis), khóa mốc `startedAt`, `expiresAt` và trả về `attemptId` cùng bản chụp đề `QuizSnapshot` bất biến (ẩn `correctAnswer`). Nếu đề bật `shuffleQuestions` (mặc định `true`), hệ thống trộn thứ tự câu hỏi một lần bằng Fisher–Yates khi tạo phiên mới (giữ nguyên thứ tự các phương án `options`). Nếu học viên bấm **F5 tải lại trang** hoặc tạm rời phòng thi rồi quay lại, đồng hồ vẫn tiếp tục đếm ngược đúng số giây còn lại từ máy chủ (không bị reset giờ), giữ nguyên thứ tự câu hỏi đã đóng băng trong phiên và khôi phục các đáp án đang chọn dở.
  - Nộp bài (`POST /api/v1/quizzes/:id/submit`) yêu cầu `{ attemptId, answers }`, đảm bảo idempotent theo `idempotencyKey = attemptId`, chấm điểm trực tiếp từ `QuizSession.snapshot`, tính mã SHA-256 `versionId` trên thứ tự biên soạn gốc UUID v7 (`versionSnapshot` — do đó việc trộn câu không tạo phiên bản đề mới) và lưu `quizSnapshot`, `totalQuestions`, `correctCount` vào `QuizAttempt`. Đồng hồ đổi màu cảnh báo đỏ khi còn $\le 120$ giây và **tự động nộp bài khi hết giờ**; nếu nộp muộn vượt ngưỡng trễ mạng 15 giây, lượt thi bị ghi nhận `EXPIRED` (`0%`, `422`).
  - Bảng ô số điều hướng câu hỏi, gắn cờ **"Đánh dấu"** (`Flag`) câu phân vân để xem lại, cảnh báo xác nhận nếu bấm tạm rời phòng thi.

### 2.9. Học tập của tôi, Tiến độ, Ma trận Năng lực & Báo cáo (`/my-learning`, `/progress`, `/competency`, `/reports`)
- **Khóa học của tôi (`/my-learning` — `EMPLOYEE`):** Thẻ chương trình học phân tab `Tất cả / Lộ trình / Khóa học lẻ` và lọc theo trạng thái.
- **Tiến độ học tập (`/progress` — `EMPLOYEE`):** Biểu đồ vòng (Donut Chart) tỷ lệ hoàn thành có trọng số theo số khóa học, thống kê số bài học xong / bài thi đạt / điểm trung bình, và biểu đồ cột đối chiếu điểm từng kỹ năng của cá nhân với đường chuẩn cấp bậc hiện tại.
- **Ma trận năng lực (`/competency` — `HR`, `ADMIN`, `TRAINER`):** Dải thống kê chuẩn năng lực theo 5 cấp bậc (nhấn vào từng cấp bậc để lọc nhanh), bảng Heatmap kỹ năng đánh dấu màu `Đạt chuẩn` / `Thiếu hụt (kèm độ lệch điểm)` kèm bộ lọc trạng thái (`Đạt chuẩn / Thiếu hụt / Chưa đánh giá`, PR #91), nút **Đồng bộ điểm** (`POST /competency/recalculate` — chỉ `HR`/`ADMIN`) và **Xuất Excel `.xlsx`** 2 sheet (`Competency Matrix` & `Position Summary`) khớp đủ 5 bộ lọc (`department`, `position`, `learningPathId`, `status`, `search` — PR #91).
- **Báo cáo đào tạo (`/reports` — `HR`, `ADMIN`, `TRAINER`):** Gồm 2 tab *Tiến độ hoàn thành* (KPI tổng hợp có Skeleton khi tải lại — PR #94, lọc theo năm/quý giờ Việt Nam và khóa học kể cả khóa đã xóa còn lịch sử qua `GET /reports/course-options` — PR #97, biểu đồ ngang theo phòng ban, bảng chi tiết từng nhân viên) và *Kết quả đề kiểm tra* (số lượt nộp, số học viên dự thi, điểm trung bình, tỷ lệ đạt từng đề, hỗ trợ lọc `year`/`quarter`).

### 2.10. Trung tâm Thông báo & Tiến trình Nhắc hạn Tự động (`/notifications`)
- Biểu tượng chuông trên thanh Header tự động hỏi vòng (polling) mỗi **45 giây** lấy 6 thông báo mới nhất và số lượng chưa đọc (`unreadCount`). Bấm vào thông báo tự động đánh dấu đã đọc và điều hướng tới đúng Khóa học / Lộ trình / Đề thi tương ứng.
- Trang `/notifications`: Lọc `Tất cả / Chưa đọc`, đánh dấu đọc tất cả, và nút **"Quét nhắc hạn ngay"** (`ADMIN`, `HR`) để kích hoạt tức thì job quét nhắc hạn (`D-3`, `D-1`, `D-0`) & chuyển trạng thái quá hạn (`OVERDUE`) vốn chạy tự động bằng Cron lúc **08:00 sáng hàng ngày** (múi giờ `Asia/Ho_Chi_Minh`) kèm gửi email qua `nodemailer` (SMTP / MailHog).

### 2.11. Đồng bộ nhân sự (`/hrm` — `HR`, `ADMIN`)
- **Tab 1 – Nguồn nhân sự HRM:** Đọc danh sách từ `GET /api/v1/hrm/employees`, chọn từng người hoặc tất cả để bấm **Đồng bộ** (`POST /api/v1/hrm/sync-users`) xử lý tự động các kịch bản: Nhân sự mới (`CREATED` + gán lộ trình), Đổi chức danh/phòng ban (`POSITION_CHANGED` / `UPDATED`), Nghỉ việc (`RESIGNED` $\rightarrow$ khóa tài khoản `isActive = false` & thu hồi token). Hệ thống bắt buộc kiểm tra phòng ban phải tồn tại trong danh mục `departments`, giữ nguyên trạng thái khóa (`isActive = false`, không tự mở khóa và bỏ qua tự gán lộ trình) đối với tài khoản bị khóa thủ công, và từ chối tài khoản đã xóa mềm (`FAILED`).
- **Tab 2 – Nhật ký đồng bộ:** Tra cứu phân trang bảng `hrm_sync_logs`, lọc theo `INITIATED / SKIPPED / FAILED` và mở Drawer xem chi tiết JSON payload gốc.
- **Tab 3 – Đối soát kết quả đào tạo:** Gọi `GET /api/v1/hrm/training-status` xem tiến độ tổng hợp và điểm năng lực trung bình của toàn bộ nhân viên để phản hồi ngược cho HRM.

---

### 2.12. GHI CHÚ QUAN TRỌNG VỀ MOCK DATA, TÍNH NĂNG BÁN PHẦN & LỆCH NỐI DÂY (CODE REALITY CHECK)
Phần này tổng hợp **đúng hiện trạng code** các chỗ đang giả lập hoặc chưa nối dây trọn vẹn giữa Backend và Frontend để BA lưu ý khi viết Test Case:

1. **Nguồn dữ liệu nhân sự HRM đang dùng Mock Data cố định trong bộ nhớ (`HrmService.mockHrmEmployees`):**
   - Endpoint `GET /api/v1/hrm/employees` không kết nối hệ thống HRM thật bên ngoài mà trả về mảng cứng 5 nhân sự mẫu (`NV-2026-089` đến `NV-2026-093`, gồm 4 người `ACTIVE` và 1 người `RESIGNED`). Tuy nhiên, khi bấm **Đồng bộ** (`POST /api/v1/hrm/sync-users`), dữ liệu được ghi thật 100% vào các bảng `users`, `path_enrollments` và `hrm_sync_logs` trong PostgreSQL.
2. **Thiết kế chủ đích tối giản hóa khi ra đề Quiz (Đồng nhất loại đề, gắn Kỹ năng theo Khóa học & Gợi ý ôn tập theo Học phần):**
   - Dù schema DB vẫn giữ các cột mở rộng (`Quiz.quizType`, `Question.relatedLessonId`, `Question.skillName`), giao diện Studio (`quiz-manager-panel.tsx`) **chủ đích lược bỏ** việc chọn phân loại `MODULE / FINAL`, gắn `skill` hay gắn bài giảng trên từng câu hỏi để giảng viên tạo đề và nhập Excel nhanh gọn.
   - Điểm Ma trận năng lực tự động tổng hợp theo `Course.skillName` của khóa học; mọi đề kiểm tra đều xử lý thông báo `QUIZ_PASSED / QUIZ_FAILED` đồng nhất cho học viên; và khi thi chưa đạt, màn hình Đề kiểm tra trong Phòng học (`/courses/[id]`) tự động liệt kê danh sách toàn bộ bài giảng thuộc Học phần đó để học viên bấm vào ôn lại ngay.
3. **Xuất Excel & Hồ sơ Ma trận năng lực khi nhân sự chưa làm bài (`NOT_ASSESSED`):**
   - Cả báo cáo toàn công ty (`GET /reports/competency-matrix`) và hồ sơ năng lực cá nhân (`GET /reports/competency-matrix/me` – quét cả lộ trình lẫn khóa học lẻ) đều đánh dấu kỹ năng chưa thi là `score = null`, `status = NOT_ASSESSED`, `level = UNRATED` (không quy thành `0% GAP` và không tính vào mẫu số `avgScore`).
   - Trên giao diện Web `/competency` và biểu đồ kỹ năng `/progress`, kỹ năng chưa thi hiển thị dấu `—`. Khi xuất Excel (`exportCompetencyMatrixExcel` trong `reports.service.ts`, cập nhật PR #91), các ô `NOT_ASSESSED` xuất chuỗi **`"Chưa đánh giá"`**, và toàn bộ file Excel + sheet `Position Summary` đều áp dụng đủ 5 bộ lọc (`department`, `position`, `learningPathId`, `status`, `search`).

---

## 3. CÁC LUỒNG NGHIỆP VỤ CHÍNH (MAIN USER FLOWS & STATUS TRANSITIONS)

### 3.1. Luồng 1: Khởi tạo nhân sự, Đổi mật khẩu lần đầu & Tự động Onboarding
1. **Khởi tạo tài khoản:**
   - *Cách A (Admin tạo thủ công tại `/users`):* Admin tạo tài khoản `EMPLOYEE` không nhập mật khẩu $\rightarrow$ Hệ thống sinh mật khẩu tạm, đặt `isActive = true`, `mustChangePassword = true`.
   - *Cách B (Đồng bộ HRM tại `/hrm` hoặc `POST /api/v1/hrm/sync-users`):* HRM đẩy nhân sự mới (`employmentStatus = ACTIVE`) $\rightarrow$ Hệ thống ánh xạ chức danh sang `PositionLevel` (qua `PositionMapper`, mặc định fallback `FRESHER`), tạo user với mật khẩu mặc định `SEED_DEMO_PASSWORD` (`Password123!`), đặt `mustChangePassword = true`, đồng thời tự động tìm Lộ trình có cùng `targetPosition` (ưu tiên `isMandatory = true`) để tạo `PathEnrollment` (`source = HRM`).
2. **Đăng nhập lần đầu (`POST /api/v1/auth/login`):**
   - Hệ thống kiểm tra khóa tạm 15 phút trên Redis, đối chiếu mật khẩu & `isActive = true`.
   - Nếu `lastLoginAt === null` đối với `EMPLOYEE` chưa có `PathEnrollment` nào: `AuthService` ủy quyền thống nhất cho `EnrollmentsService.ensureOnboardingPath` để tự động gán lộ trình chuẩn theo cấp bậc (`path-intern`, `ONBOARDING_PATH_CODE` mặc định `path-fresher-java`, `path-junior`, `path-senior`, `path-lead` hoặc fallback theo `targetPosition`), hạn chót `23:59:59.999` (UTC+7) sau `30` ngày, đồng thời tạo thông báo chào mừng in-app.
   - Trả JWT kèm cờ `mustChangePassword: true`.
3. **Cưỡng bức đổi mật khẩu:**
   - `MustChangePasswordGuard` chặn toàn bộ thao tác khác (403). Frontend tự động đẩy sang `/change-password`.
   - Nhân viên đổi sang mật khẩu mới đạt chuẩn độ mạnh $\rightarrow$ Backend cập nhật `mustChangePassword = false`, tăng `tokenVersion` (+1) $\rightarrow$ Frontend tự đăng nhập lại và chuyển vào `/dashboard`.
4. **Kích hoạt Onboarding dự phòng khi vào Dashboard:**
   - Khi `EMPLOYEE` mở `/dashboard` hoặc `/my-learning` (gọi `GET /api/v1/progress/my-progress`), nếu nhân viên ở **bất kỳ cấp bậc nào** (`INTERN` $\rightarrow$ `LEAD`) vẫn chưa có `PathEnrollment` nào, `EnrollmentsService.ensureOnboardingPath` sẽ tự động tìm lộ trình chuẩn theo mã `path-intern`, `path-fresher-java`, `path-junior`, `path-senior`, `path-lead` để gán tự động (`source = AUTO_ONBOARDING`) và gửi thông báo chào mừng.

### 3.2. Luồng 2: Biên soạn Khóa học $\rightarrow$ Đề thi Quiz $\rightarrow$ Xuất bản (Không có bước Duyệt)
1. **Tạo khóa học nháp:** `TRAINER` (hoặc `ADMIN`) tạo khóa học tại `/courses` $\rightarrow$ `Course` khởi tạo với `isPublished = false` (Bản nháp). Ở trạng thái này `EMPLOYEE` và `HR` hoàn toàn không nhìn thấy khóa học.
2. **Xây dựng cấu trúc tại Studio (`/courses/[id]/builder`):**
   - Tạo tối thiểu 1 `Module` (`moduleOrder` tự tăng `1..n`).
   - Trong mỗi `Module`, tạo các `Lesson` (`VIDEO`, `PDF` hoặc `MARKDOWN`). Ngay khi tạo/sửa bài học, `LessonsService` phát sự kiện `lesson.content.changed` để `RagIngestionService` tự động bóc tách văn bản (kể cả đọc các trang PDF bằng `unpdf`), băm SHA-256 và nhúng vector 768 chiều lên bảng `document_chunks` (nếu máy chủ đã cấu hình `GEMINI_API_KEY`).
   - (Tùy chọn cho khóa lẻ, bắt buộc cho học phần cuối của Lộ trình): Tạo đề thi `Quiz` cho `Module` (`isPublished = false`), thêm ít nhất 1 câu hỏi active (thủ công hoặc import file `.xlsx`), sau đó bật **Xuất bản đề thi** (`PUT /quizzes/:id` với `isPublished = true`).
3. **Xuất bản khóa học (`PATCH /api/v1/courses/:id/publish`):**
   - Với `TRAINER`: Hệ thống kiểm tra khóa học phải có **$\ge 1$ học phần VÀ $\ge 1$ bài giảng** đang hoạt động $\rightarrow$ Chuyển `Course.isPublished = true`. Ngay lập tức `HR` thấy khóa học để ghép vào Lộ trình hoặc giao bài.

### 3.3. Luồng 3: Thiết kế Lộ trình Vị trí $\rightarrow$ Kiểm tra Cấu trúc $\rightarrow$ Phân công Đào tạo
1. **Tạo & Ghép chặng lộ trình:** `HR` (hoặc `ADMIN`) tạo `LearningPath` gắn với `targetPosition`, sau đó lần lượt thêm các khóa học đã xuất bản vào lộ trình (`stepOrder = 1..n`).
2. **Kiểm tra cấu trúc hợp lệ (`GET /learning-paths/:id/validation`):**
   - Mọi khóa học trong lộ trình đều phải đang `isPublished = true` và chưa bị xóa mềm.
   - Không có học phần rỗng (học phần không có bài giảng nào và cũng không có Quiz đã xuất bản).
   - **Học phần cuối cùng của khóa học cuối cùng** trong lộ trình bắt buộc phải có **1 đề kiểm tra Quiz đã xuất bản (`isPublished = true`)**.
3. **Giao bài (`POST /assignments/path` hoặc `POST /enrollments`):**
   - Hệ thống kiểm tra `deadline > now` (nếu truyền dạng `YYYY-MM-DD` sẽ tự quy về `23:59:59.999+07:00` cuối ngày đó theo giờ Việt Nam).
   - Lọc danh sách nhân viên `EMPLOYEE` đang `isActive = true` và `deletedAt = null` (tối đa 500 người/lần).
   - Tính ngay `% tiến độ ban đầu` dựa trên các bài học/quiz mà học viên có thể đã hoàn thành từ trước $\rightarrow$ Khởi tạo bản ghi `IN_PROGRESS` (hoặc `COMPLETED` ngay nếu đã học xong 100% từ trước), tạo `Notification` (`ENROLLMENT_ASSIGNED`) và gửi email.

### 3.4. Luồng 4: Học viên Học tuần tự (`BR-02`) $\rightarrow$ Thi Quiz (`BR-01`, `BR-03`) $\rightarrow$ Tính điểm & Hoàn thành
1. **Mở khóa tuần tự khi vào học (`AccessService` & `computeUnlock`):**
   - Chặng 1 (`stepOrder = 1`), Học phần 1 (`moduleOrder = 1`) mở sẵn (`UNLOCKED`). Các bài giảng bên trong Học phần đang mở đều ở trạng thái `UNLOCKED` (do mặc định `STRICT_LESSON_ORDER = false`).
   - Đề kiểm tra Quiz của Học phần 1 ở trạng thái `LOCKED` cho tới khi học viên hoàn thành toàn bộ bài giảng có `isRequired = true` trong Học phần 1.
   - Học phần $k+1$ (và Khóa học chặng $s+1$ kế tiếp trong Lộ trình) ở trạng thái `LOCKED` cho tới khi Học phần $k$ hoàn thành toàn bộ bài bắt buộc **VÀ** vượt qua bài Quiz đã xuất bản của Học phần $k$ (nếu Học phần $k$ có Quiz đã xuất bản).
2. **Đánh dấu hoàn thành bài học (`POST /api/v1/progress/update`):**
   - Ghi nhận `UserProgress (isCompleted = true)` (idempotent — gọi nhiều lần không lỗi).
   - Tính lại `progressPercentage` cho mọi `CourseEnrollment` và `PathEnrollment` liên quan. Nếu khóa học không có Quiz nào và đó là bài bắt buộc cuối cùng, Enrollment chuyển ngay sang `COMPLETED`.
3. **Làm bài & Chấm điểm Quiz (`POST /api/v1/quizzes/:id/start` & `POST /api/v1/quizzes/:id/submit`):**
   - Khởi tạo/khôi phục `QuizSession` trên PostgreSQL trả về `attemptId` và bản chụp `QuizSnapshot` bất biến (ẩn `correctAnswer`; nếu `shuffleQuestions = true` thì trộn thứ tự câu 1 lần bằng Fisher–Yates cho phiên mới, giữ nguyên phương án).
   - Khi nộp bài: bắt buộc truyền `{ attemptId, answers }`; kiểm tra bài Quiz đã mở khóa (`BR-02`), idempotent theo `idempotencyKey = attemptId`, số lượt đã làm `< maxAttempts` và hạn `expiresAt` (cộng 15 giây trễ mạng; quá hạn ghi `EXPIRED`, `0%`, `422`).
   - Chấm điểm trực tiếp từ `QuizSession.snapshot`: `score = (số câu chọn đúng / tổng số câu hỏi trong snapshot) * 100`, tính `versionId` (SHA-256 trên thứ tự biên soạn UUID v7) và lưu `quizSnapshot`, `totalQuestions`, `correctCount` vào `QuizAttempt`.
   - **Nếu Đạt (`score >= passingScore`, tối thiểu 70% theo `BR-01`):**
     - Lưu `QuizAttempt (isPassed = true)`.
     - Phát sự kiện `quiz.attempt.completed`:
       1. `ProgressService` cập nhật `% tiến độ` Enrollment; tự động mở khóa Học phần/Khóa học tiếp theo; nếu đạt 100% toàn khóa/lộ trình thì chuyển `Enrollment.status = COMPLETED` và ghi `completedAt`.
       2. `CompetencyService` lấy điểm cao nhất (`MAX(score)`) của từng Quiz thuộc cùng kỹ năng (`Course.skillName` hoặc tên chuẩn hóa từ tiêu đề Module), tính trung bình cộng và cập nhật vào bảng `competency_matrices`.
       3. `NotificationsService` tạo thông báo chúc mừng `QUIZ_PASSED` (và thông báo hoàn thành lộ trình nếu xong 100% lộ trình).
   - **Nếu Trượt (`score < passingScore`):**
     - Lưu `QuizAttempt (isPassed = false)`, trừ 1 lượt làm bài, trả về `suggestedLessons` (`BR-03`) và gửi thông báo `QUIZ_FAILED` cho học viên.
     - Trên giao diện Phòng học (`/courses/[id]?quizId=...`), khung thông tin Đề kiểm tra tự động hiển thị danh sách toàn bộ bài giảng thuộc Học phần đó để học viên bấm vào ôn tập lại ngay trước khi thi lượt tiếp theo.
     - Khi dùng hết `maxAttempts` mà vẫn chưa đạt (hoặc kể cả đã đạt), nút làm bài bị khóa với thông báo *"Đã hết lượt làm bài (X/X)"*.

### 3.5. Bảng tổng hợp Chuyển đổi Trạng thái (Status Transitions)

| Thực thể | Các trạng thái trong Code | Điều kiện chuyển đổi trạng thái chính xác |
| :--- | :--- | :--- |
| **Tài khoản (`User`)** | `Active + MustChangePassword` $\rightarrow$ `Active` $\leftrightarrow$ `Locked (isActive=false)` $\rightarrow$ `Soft-Deleted (deletedAt != null)` | - Tạo không mật khẩu / Đồng bộ HRM mới $\rightarrow$ `isActive=true, mustChangePassword=true`.<br>- Đổi mật khẩu thành công $\rightarrow$ `mustChangePassword=false`.<br>- Admin khóa hoặc HRM đồng bộ `RESIGNED` $\rightarrow$ `isActive=false` (tăng `tokenVersion`).<br>- Chỉ Admin mở khóa $\rightarrow$ `isActive=true` (HRM đồng bộ `ACTIVE` cho tài khoản đang khóa sẽ **giữ nguyên** `isActive=false` và không tự gán lộ trình).<br>- Admin xóa user $\rightarrow$ `deletedAt = now(), isActive = false` (không thể khôi phục từ UI; HRM đồng bộ lại sẽ bị từ chối `FAILED`). |
| **Khóa học (`Course`) & Đề thi (`Quiz`)** | `Draft (isPublished=false)` $\leftrightarrow$ `Published (isPublished=true)` $\rightarrow$ `Deleted` | - Tạo mới luôn ở `isPublished=false` (chặn truyền `isPublished=true` lúc mới tạo đề thi 0 câu hỏi).<br>- `Course` sang `Published` (mọi vai trò kể cả `ADMIN`): bắt buộc có $\ge 1$ module & $\ge 1$ lesson.<br>- `Quiz` sang `Published` (mọi vai trò kể cả `ADMIN`): bắt buộc có $\ge 1$ câu hỏi `isActive=true`.<br>- `Published` về lại `Draft`: `TRAINER` bị chặn nếu khóa học đang có học viên `IN_PROGRESS` (cả `CourseEnrollment` lẻ lẫn `PathEnrollment` lộ trình) hoặc khóa học đang nằm trong Lộ trình active; `ADMIN` có quyền cưỡng bức hủy xuất bản/xóa khóa học khi khẩn cấp.<br>- Xóa `Quiz` (`DELETE /quizzes/:id`): chặn **cả `ADMIN` lẫn `TRAINER`** (`422`) nếu đã có lượt thi hoặc phiên thi `QuizSession` đang mở. |
| **Ghi danh (`CourseEnrollment` / `PathEnrollment`)** | `IN_PROGRESS` $\rightarrow$ `OVERDUE` $\leftrightarrow$ `IN_PROGRESS` $\rightarrow$ `COMPLETED` | - Giao mới: `IN_PROGRESS` (hoặc `COMPLETED` ngay nếu dữ liệu lịch sử của học viên đã hoàn thành đủ 100% mục yêu cầu).<br>- `IN_PROGRESS` $\rightarrow$ `OVERDUE`: **(1) Lúc đọc dữ liệu (Read-time):** hàm `computeEffectiveStatus` tự trả về `OVERDUE` ngay lập tức nếu `status !== COMPLETED && deadline < now`; **(2) Lúc chạy Cron 08:00 sáng (hoặc bấm nút Quét nhắc hạn):** cập nhật cứng cột `status = OVERDUE` vào DB.<br>- `OVERDUE` $\rightarrow$ `IN_PROGRESS`: Khi HR/Trainer/Admin gia hạn `deadline` mới lớn hơn hiện tại.<br>- `IN_PROGRESS` / `OVERDUE` $\rightarrow$ `COMPLETED`: Vẫn cho phép học viên học tiếp khi đã `OVERDUE`! Ngay khi hoàn thành 100% bài bắt buộc + đỗ hết Quiz published, trạng thái chuyển sang `COMPLETED`.<br>- `COMPLETED` $\rightarrow$ `IN_PROGRESS` / `OVERDUE`: Xảy ra trên cả `CourseEnrollment` và `PathEnrollment` khi thêm mới bài học bắt buộc, xuất bản thêm đề thi Quiz, hoặc thêm chặng khóa học mới vào Lộ trình đã hoàn thành (hệ thống tự động tính lại `% tiến độ`, hạ trạng thái theo `deadline` hiện tại và xóa `completedAt = null`). |
| **Mở khóa học liệu (`UnlockState` — tính động)** | `LOCKED` $\rightarrow$ `UNLOCKED` $\rightarrow$ `COMPLETED` | - Không lưu cứng trong DB mà tính động mỗi lần truy vấn qua `computeUnlock()`.<br>- Học viên không thể bỏ đánh dấu hoàn thành bài học (`isCompleted=false` bị chặn lỗi `422`). |

---

## 4. CÁC RÀNG BUỘC & QUY TẮC HỆ THỐNG (BUSINESS RULES, VALIDATIONS & EDGE CASES)

### 4.1. Bảng tổng hợp điều kiện Validate dữ liệu (Frontend & Backend)

| Hạng mục / Trường dữ liệu | Ràng buộc tại Backend (DTO / Service) | Ràng buộc tại Frontend (UI) | Mã lỗi HTTP khi vi phạm |
| :--- | :--- | :--- | :---: |
| **Giới hạn tải Request & Rate Limit** | - Body JSON / URL-encoded tối đa **1 MB**.<br>- Toàn cục: tối đa **200 requests / 60 giây / IP**.<br>- API `POST /auth/login`: tối đa **10 requests / 60 giây / IP**.<br>- Nhập sai mật khẩu (hoặc đăng nhập vào tài khoản đang bị khóa): tối đa **5 lần sai / 15 phút** trên cặp `IP + Email`.<br>- API `POST /ai/chat`: tối đa **15 câu hỏi / 60 giây / userId** (sliding window Lua script trên Redis; trả `503 AI_SERVICE_UNAVAILABLE` nếu Redis gián đoạn). | Hiển thị nguyên văn thông báo lỗi từ Backend. | `413` (Body > 1MB)<br>`429 TOO_MANY_REQUESTS`<br>`429 AI_RATE_LIMIT_EXCEEDED`<br>`503 AI_SERVICE_UNAVAILABLE` |
| **Mật khẩu (`Password`)** | - Đồng bộ trên cả **Đổi mật khẩu (`ChangePasswordDto`)** lẫn **Admin tạo/cập nhật user (`CreateUserDto` / `UpdateUserDto` khi truyền `password`)**: $\ge 8$ ký tự, bắt buộc có đủ 4 nhóm: chữ hoa `A-Z`, chữ thường `a-z`, chữ số `0-9`, ký tự đặc biệt.<br>- Riêng khi đổi mật khẩu (`ChangePasswordDto`): mật khẩu mới **phải khác mật khẩu hiện tại**. | Trang `/change-password` & `/profile` kiểm tra trực quan đủ 5 tiêu chí + khớp mật khẩu xác nhận; trang `/users` hiển thị gợi ý chuẩn mật khẩu mạnh. | `400 BAD_REQUEST` |
| **Họ và tên (`fullName`)** | - `UpdateProfileDto` (`PUT /auth/me`): `2 – 100` ký tự.<br>- `CreateUserDto` (`POST /users`): Không rỗng (`@IsNotEmpty`), không giới hạn max length ở DTO. | Kiểm tra `required` / không để trống khoảng trắng. | `400 BAD_REQUEST` |
| **Phòng ban (`Department`)** | - `name`: không rỗng, tối đa `120` ký tự, duy nhất không phân biệt hoa thường, không chấp nhận `"unassigned"`.<br>- Chuyển phòng ban (`POST /users/departments/:id/transfer`): `scope: 'ALL' | 'SELECTED'`, `expectedCount >= 1`, bắt buộc `userIds` khi `SELECTED`; chạy `Serializable`, lệch `expectedCount` trả `409`.<br>- Xóa phòng ban: chặn `409` nếu còn tài khoản chưa xóa mềm. | Modal quản lý phòng ban kiểm tra tên không rỗng và truyền `expectedCount` theo danh sách hiển thị trước khi xác nhận chuyển. | `400 BAD_REQUEST`<br>`409 CONFLICT` |
| **Khóa học (`Course`)** | - `code`: Tự chuyển in hoa, khớp regex `^[A-Z0-9_-]{3,40}$`, duy nhất toàn bảng `courses` (kể cả khóa đã xóa mềm!).<br>- `title`: `3 – 200` ký tự.<br>- `skillName`: **bắt buộc** khi tạo mới và thuộc đúng 4 nhóm chuẩn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`).<br>- `estimatedHours`: số nguyên $\ge 0$. | Input `code` tự `.toUpperCase()`, dropdown chọn bắt buộc 1 trong 4 nhóm `skillName`, `estimatedHours` `min=0` (mặc định `8`). | `400 BAD_REQUEST`<br>`409 CONFLICT` (trùng `code`) |
| **Học phần (`Module`)** | - `title`: `2 – 200` ký tự.<br>- `moduleOrder`: số nguyên $\ge 1$.<br>- `dayStart`, `dayEnd`: số nguyên $\ge 1$, bắt buộc `dayEnd >= dayStart` nếu nhập cả hai. | Kiểm tra tên không rỗng; sắp xếp bằng nút mũi tên Lên/Xuống. | `400 BAD_REQUEST` |
| **Bài giảng (`Lesson`)** | - `title`: `2 – 200` ký tự; `durationMinutes`: số nguyên $\ge 0$; `lessonOrder`: số nguyên $\ge 1$.<br>- `VIDEO`: Bắt buộc `contentUrl` là URL hợp lệ và giao thức chỉ nhận `http:` hoặc `https:` (chặn XSS `javascript:`).<br>- `PDF`: Bắt buộc có file upload multipart, hoặc `fileId` tồn tại trong DB, hoặc `contentUrl` hợp lệ (PR #93: chặn URL YouTube và tệp video `.mp4/.webm/.mov/.m4v/.m3u8`).<br>- `MARKDOWN`: Bắt buộc có `contentText` không rỗng hoặc tải lên tệp `.md` mã hóa UTF-8 hợp lệ (không chứa byte null, dung lượng tối đa **1 MB** — PR #93). Khi đổi `contentType` lúc cập nhật, không tái sử dụng nguồn nội dung cũ khác loại. | Kiểm tra tiêu đề không rỗng; tách form nhập theo từng `contentType`; hỗ trợ chọn tệp `.md` trực tiếp trên Studio biên soạn (PR #93). | `400 BAD_REQUEST`<br>`404 NOT_FOUND` (sai `fileId`) |
| **Tải lên Tệp PDF (`POST /files`)** | - Dung lượng tối đa: **`MAX_UPLOAD_MB = 20 MB`**.<br>- Kiểm tra chữ ký nhị phân đầu file (**Magic Bytes**): 5 byte đầu tiên bắt buộc là `%PDF-` (đổi đuôi file `.exe`/`.png` sang `.pdf` sẽ bị chặn ngay).<br>- Lưu tên vật lý UUID + tính `SHA-256` checksum. | Kiểm tra nhanh `file.size <= 20 * 1024 * 1024` trước khi upload. | `400 BAD_REQUEST` |
| **Đề kiểm tra & Câu hỏi (`Quiz` & `Question`)** | - Mỗi `Module` tối đa **1 `Quiz`** (quan hệ 1-1).<br>- `title`: tối đa `255` ký tự.<br>- `passingScore` (**BR-01**): từ **`70` đến `100`** (mặc định `70`).<br>- `timeLimitMin`: số nguyên từ **`1` đến `240` phút**, hoặc `null` (không giới hạn).<br>- `maxAttempts`: số nguyên từ **`1` đến `20` lượt** (mặc định `3`).<br>- `shuffleQuestions`: boolean chặt (mặc định `true`, không nhận `null` hoặc chuỗi).<br>- `PUT /quizzes/:id`: hỗ trợ khóa lạc quan theo trường qua `expected` (trả `409 CONFLICT` và không ghi audit nếu giá trị gốc đã thay đổi đồng thời).<br>- `POST /quizzes/:id/submit`: bắt buộc `attemptId` từ phiên `QuizSession` (idempotent theo `idempotencyKey = attemptId`); quá `expiresAt + 15s` ghi `EXPIRED` (`0%`, `422`).<br>- `DELETE /quizzes/:id`: chặn cả `ADMIN` lẫn `TRAINER` (`422`) khi đã có lượt thi hoặc phiên thi đang mở.<br>- `Question`: `2 – 6` phương án lựa chọn (`key` tối đa 10 ký tự, không trùng nhau; `text` tối đa 1000 ký tự); `correctAnswer` phải khớp 1 `key`; `relatedLessonId` (nếu có) phải thuộc cùng khóa học; xóa câu hỏi thực hiện xóa mềm (`deletedAt`, `isActive=false`). | Input `passingScore` `min=70 max=100`, `maxAttempts` `min=1 max=20`, `timeLimitMin` `min=1`, công tắc `shuffleQuestions` (gửi kèm `expected` cho các trường đã đổi); giới hạn thêm/xóa từ 2 đến 6 lựa chọn `A..F`. | `400 BAD_REQUEST`<br>`409 CONFLICT` (Module đã có Quiz hoặc xung đột `expected`)<br>`422 UNPROCESSABLE_ENTITY` (xóa đề đã có lượt/phiên thi hoặc nộp quá hạn) |
| **Nhập câu hỏi từ Excel (`import-excel`)** | - Chỉ nhận file `.xlsx` (kiểm tra ZIP magic bytes `PK\x03\x04` hoặc đuôi `.xlsx`), tối đa **5 MB**, tối đa **500 câu hỏi / lần import**.<br>- Nếu **bất kỳ 1 dòng nào lỗi**, toàn bộ file bị từ chối (atomic rollback) và trả danh sách lỗi dòng chi tiết. | Modal chọn file `.xlsx` và hiển thị danh sách lỗi từng dòng từ `ApiError.details`. | `400 BAD_REQUEST` |
| **Lộ trình học tập (`LearningPath`)** | - `title`: `3 – 200` ký tự; `estimatedDays`: số nguyên $\ge 0$ (mặc định `30`).<br>- `code` (nếu truyền): chữ thường, khớp regex `^[a-z0-9_-]{3,60}$`, duy nhất.<br>- Không cho thêm trùng 1 khóa học 2 lần vào cùng lộ trình. | `estimatedDays` `min=1` trên form UI; lọc ẩn các khóa học đã có trong lộ trình khỏi dropdown chọn thêm. | `400 BAD_REQUEST`<br>`409 CONFLICT` |
| **Ghi danh & Gia hạn (`Enrollments`)** | - `deadline`: Bắt buộc **lớn hơn thời điểm hiện tại (`> now`)**. Chuỗi `YYYY-MM-DD` được chuẩn hóa thành `23:59:59.999+07:00`.<br>- Số học viên khớp điều kiện giao hàng loạt: **`1 – 500` người/lần** (chỉ tính `EMPLOYEE` đang `isActive=true, deletedAt=null`).<br>- Giao đơn lẻ (`userId`) cho người đã được giao: báo lỗi `409 CONFLICT`. Giao hàng loạt (`userIds[]`, `department`, `position`): tự động bỏ qua người trùng (`skippedCount`).<br>- Gia hạn (`PUT /enrollments/:id`, `POST /enrollments/extend`): hỗ trợ `previousDeadline` khóa lạc quan (`409` khi lệch), `POST /enrollments/extend` nhận `COURSE | PATH | MIXED` với `changes[]` duy nhất theo `id`. | Mặc định gợi ý hạn chót `+30 ngày` khi giao mới và `+14 ngày` khi gia hạn; gửi kèm `previousDeadline` để tránh ghi đè đồng thời. | `400 BAD_REQUEST` (deadline quá khứ)<br>`403 AUTH_FORBIDDEN`<br>`409 CONFLICT`<br>`422 UNPROCESSABLE_ENTITY` (0 người khớp hoặc > 500 người) |
| **AI Tutor (`GET /ai/status`, `POST /ai/chat`)** | - `question`: `2 – 2000` ký tự; `GET /ai/status` nhận thêm query `courseId`/`lessonId` và trả `state` (`READY`, `NOT_CONFIGURED`, `NO_ACCESSIBLE_LESSONS`, `NO_INDEXED_CONTENT`, `RATE_LIMIT_UNAVAILABLE`, `STORAGE_UNAVAILABLE`) + `ready`.<br>- Cần cấu hình `GEMINI_API_KEY` trên server (model chat mặc định: `gemini-3.5-flash-lite`).<br>- Ngưỡng tương đồng vector tối thiểu `RAG_MIN_SIMILARITY = 0.45`, lấy tối đa `RAG_TOP_K = 5` đoạn học liệu, gửi kèm tối đa `6` tin nhắn lịch sử gần nhất (có xác minh lại quyền truy cập các `citations` trong lịch sử). | Khóa ô nhập chat và hiện banner cảnh báo nếu `status.configured === false`. | `400 BAD_REQUEST`<br>`403 AUTH_FORBIDDEN`<br>`422 BR02_LOCK_CONSTRAINT`<br>`429 AI_RATE_LIMIT_EXCEEDED`<br>`503 AI_SERVICE_UNAVAILABLE` |

### 4.2. Các Quy tắc Tính toán & Công thức Nghiệp vụ trong Code
1. **Công thức tính `% Tiến độ` (`Enrollment.progressPercentage` trên Backend):**
   - $\text{Tổng mục bắt buộc (totalItems)} = (\text{Số bài học có } \texttt{isRequired = true}) + (\text{Số bài Quiz có } \texttt{isPublished = true})$.
   - $\text{Số mục đã đạt (doneItems)} = (\text{Số bài học } \texttt{isRequired = true} \text{ đã hoàn thành}) + (\text{Số bài Quiz } \texttt{isPublished = true} \text{ đã thi ĐẠT } \texttt{isPassed = true})$.
   - $\text{progressPercentage} = \text{round}\left(\frac{\text{doneItems}}{\text{totalItems}} \times 100,\ 1\right)$ (làm tròn 1 chữ số thập phân; bằng `0` nếu `totalItems = 0`).
   - *Quy tắc thống nhất `requiredLessons(lessons, hasPublishedQuiz)` (`unlock-engine.ts`):* Được áp dụng đồng bộ trên `unlock-engine`, `courses`, `enrollments` và `learning-paths` — nếu một Học phần **không có bài Quiz xuất bản** VÀ **tất cả bài giảng trong học phần đó đều đặt `isRequired = false` (tự chọn)**, toàn bộ bài giảng trong học phần đó vẫn được tính vào tiến độ và điều kiện mở khóa để học phần không bị tự hoàn thành khống ở mức 0%.
2. **Công thức tính điểm & phân loại Ma trận Năng lực (`CompetencyService`):**
   - Cố định đúng **4 nhóm kỹ năng chuẩn** (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`) ánh xạ từ `Course.skillName`.
   - Chỉ tính cho tài khoản `EMPLOYEE` đang hoạt động (`isActive = true`, `deletedAt = null`) và **bỏ qua các lượt thi `EXPIRED`**. Với `TRAINER`, dữ liệu được giới hạn đồng thời theo học viên thuộc lớp mình phụ trách và các bài Quiz nằm trong khóa học do chính giảng viên đó tạo.
   - Điểm kỹ năng = Trung bình cộng của **điểm cao nhất (`MAX(score)`)** trên từng bài Quiz hợp lệ mà nhân viên đã làm thuộc nhóm kỹ năng đó (kể cả lượt thi trượt khác `EXPIRED` vẫn được ghi nhận điểm vào Ma trận năng lực).
   - **Ngưỡng điểm chuẩn đạt yêu cầu (`requiredScore`) theo từng Cấp bậc vị trí:**
     - `INTERN`: **60.0%** | `FRESHER`: **70.0%** | `JUNIOR`: **75.0%** | `SENIOR`: **85.0%** | `LEAD`: **90.0%**.
   - **Phân loại trạng thái & cấp độ kỹ năng:**
     - Chưa có lượt thi nào: `status = NOT_ASSESSED`, `level = UNRATED`, `gapDelta = -requiredScore`.
     - `score < requiredScore`: `status = GAP` (Thiếu hụt), `level = NEEDS_IMPROVEMENT`, `gapDelta = score - requiredScore` (số âm).
     - `requiredScore <= score < min(97, requiredScore + 15)`: `status = PASSED`, `level = PROFICIENT`.
     - `score >= min(97, requiredScore + 15)`: `status = PASSED`, `level = ADVANCED`.
3. **Quy tắc mốc ngày Nhắc hạn tự động (`calcReminderKind` theo múi giờ UTC+7):**
   - So sánh hiệu số ngày dương lịch Việt Nam (`UTC+7`) giữa `deadline` và thời điểm quét:
     - Còn đúng **3 ngày** (`D-3`), **1 ngày** (`D-1`), hoặc **trong ngày hết hạn** (`D-0` khi `deadline >= now`): gửi thông báo `DEADLINE_REMINDER` + email cho học viên.
     - Còn **2 ngày** (`D-2`) hoặc **> 3 ngày**: Không gửi nhắc nhở.
     - Đã qua hạn (`deadline < now`): Chuyển trạng thái DB sang `OVERDUE`, gửi thông báo `ENROLLMENT_OVERDUE` cho **cả Học viên lẫn Người giao bài (`assignedBy`)**, đồng thời gửi email cảnh báo cho học viên. Mỗi mốc dùng `dedupeKey` gắn kèm ngày `deadline` nên không bao giờ gửi trùng thông báo trong cùng một hạn chót.

### 4.3. Các Trường hợp Ngoại lệ (Edge Cases) ĐÃ ĐƯỢC XỬ LÝ TỐT trong Code
- **Chống vượt cấp Lộ trình bằng Khóa học lẻ:** Nếu một khóa học nằm ở Chặng 2 của Lộ trình mà học viên đang bị khóa (`LOCKED`), dù ai đó giao thêm chính khóa học đó dưới dạng Khóa học lẻ (`CourseEnrollment`), `AccessService` (`assertCanAccessLesson` / `assertCanAccessQuiz`) vẫn ưu tiên quy tắc khóa của Lộ trình chứ không cho mở khóa vượt cấp.
- **Chống chèn ngang làm khóa ngược tiến độ:** Khi khóa học đang có học viên `IN_PROGRESS`, `TRAINER` không được phép đảo thứ tự các Học phần (`reorder`) và không được chèn Học phần mới vào giữa (chỉ được thêm Học phần nối tiếp vào cuối khóa học).
- **Bảo vệ tài khoản `ADMIN` cuối cùng:** Hệ thống đếm số `ADMIN` đang `isActive = true, deletedAt = null`; nếu chỉ còn 1 Admin duy nhất thì chặn mọi thao tác tự khóa, tự xóa hoặc hạ quyền Admin đó (`422`).
- **Xử lý trùng mã nhân viên (`employeeCode`) khi đồng bộ HRM:** Nếu HRM đẩy một email mới nhưng lại mang `employeeCode` đang thuộc về một user khác trong DB, `HrmService.resolveSafeEmployeeCode` tự động bỏ qua trường `employeeCode` để tạo tài khoản thành công thay vì văng lỗi Unique Constraint làm gãy tiến trình đồng bộ.
- **Tự động tính lại tiến độ & hạ trạng thái khi thay đổi cấu trúc học liệu:** Khi Giảng viên/Admin thêm hoặc xóa bài học bắt buộc, đổi cờ `isRequired`, xuất bản/hủy xuất bản đề Quiz, xóa học phần, hoặc thêm khóa học mới vào Lộ trình, hệ thống phát sự kiện `COURSE_STRUCTURE_CHANGED` (hoặc `recalculatePathEnrollments`) để tự động tính lại `% tiến độ` cho cả `CourseEnrollment` lẫn `PathEnrollment` liên quan; nếu học viên trước đó đã `COMPLETED` (100%) nhưng phát sinh học liệu mới chưa làm, trạng thái tự động hạ về `IN_PROGRESS` (hoặc `OVERDUE` nếu hạn chót cũ đã qua) và xóa `completedAt = null`.
- **Xử lý ghi danh & bảo toàn lịch sử khi khóa học bị xóa mềm (PR #97):** `enrollment.helpers.ts` tách rõ `activeCourseEnrollment`/`activePathEnrollment` (khóa đã xóa mềm không xuất hiện trong danh sách học, danh sách ghi danh đang hoạt động và không phát sinh thông báo nhắc hạn; lộ trình chỉ còn hoạt động khi chưa archive và còn ít nhất 1 khóa chưa xóa) với `reportableCourseEnrollment`/`reportablePathEnrollment` (báo cáo đào tạo `/reports/*` và đối soát HRM `/hrm/training-status` vẫn bảo toàn các bản ghi đã `COMPLETED` của khóa bị xóa; khi lọc báo cáo theo năm/quý còn thống kê cả nhánh `stopped` cho các ghi danh dở dang bị dừng do xóa khóa).

### 4.4. Các Điểm Đặc Thù Nghiệp vụ BA & QA Cần Đặc Biệt Lưu Ý Khi Viết Test Case
1. **Đồng bộ công thức `% Tiến độ` giữa Thanh tiến độ trong Phòng học (UI) và Tiến độ Ghi danh (Backend):**
   - Cả thanh *"Tiến độ khóa học"* ở cột trái trang Phòng học `/courses/[id]/page.tsx` và Backend (`My Learning`, `Dashboard`, `Reports`, `Enrollments`) đều dùng chung công thức: `(bài giảng bắt buộc đã xong + Quiz published đã đỗ) / (tổng bài giảng bắt buộc + tổng Quiz published)` làm tròn 1 chữ số thập phân. Các bài giảng tự chọn (`isRequired = false`) và đề thi nháp (`isPublished = false`) không tính vào mẫu số tiến độ.
2. **Học viên hoàn thành khóa học hoặc lộ trình sau khi đã quá hạn (`OVERDUE`):**
   - Khi học viên hoàn thành nốt học liệu bắt buộc cuối cùng của một khóa học lẻ hoặc lộ trình đang ở trạng thái quá hạn (`status = OVERDUE`), cả `CourseEnrollment` và `PathEnrollment` đều cho phép chuyển trạng thái sang `COMPLETED` (`progressPercentage = 100%`). BA nên lưu ý hệ thống **không khóa quyền làm bài** khi quá hạn `deadline`.
3. **Vẫn cho phép thi lại Quiz sau khi đã ĐẠT (`hasPassed = true`) cho đến khi hết `maxAttempts`:**
   - Cả Backend (`submitQuiz`) và Frontend (`Làm lại bài`) đều cho phép học viên đã thi Đạt (ví dụ đạt 75%) tiếp tục bấm thi lại nếu vẫn còn lượt (`attemptsUsed < maxAttempts`) để cải thiện điểm trên Ma trận năng lực (vì Ma trận năng lực lấy `MAX(score)` và trạng thái mở khóa dùng `pastAttempts.some(a => a.isPassed)` nên dù lượt thi lại bị điểm thấp hơn 70% cũng không làm khóa lại học phần đã mở). BA nên xác nhận rõ đây là tính năng "thi cải thiện điểm" để viết kỳ vọng Test Case chính xác.
4. **Hành vi phạm vi *"Bài đang mở"* & kiểm soát phiên chat của AI Tutor RAG (cập nhật PR #82):**
   - Khi học viên chọn tab **"Bài đang mở"** (`lessonId` được truyền lên), Backend (`RagRetrievalService.resolveAllowedLessonIds`) kiểm tra bài học thuộc đúng khóa học đã chọn, đã xuất bản và đã mở khóa theo `BR-02`, sau đó **lọc chặt chỉ truy xuất trong đúng bài học đó** (đã bỏ cơ chế `boostedScore` lấy chéo bài khác; xếp hạng thuần theo `similarity`).
   - Hệ thống kiểm tra trước phạm vi có đoạn học liệu đã lập chỉ mục hay không (`hasIndexedContent`) trước khi gọi embedding (và không còn fallback tạo chunk từ tiêu đề/mô tả rỗng). Nếu người dùng đổi `courseId`/`lessonId` khác với phiên chat cũ, Backend tạo phiên mới thay vì ghi đè phạm vi phiên cũ; khi tải lịch sử phiên, Backend xác minh lại quyền truy cập toàn bộ `citations` (trả `403` nếu học viên không còn quyền xem nguồn cũ).
5. **Nhật ký `assignedPathId` trong `hrm_sync_logs` khi đồng bộ nhân sự cấp `FRESHER`:**
   - Trong `HrmService.assignPathForPosition`, khi đồng bộ nhân viên cấp `FRESHER`, hệ thống gán đúng lộ trình `path-fresher-java` trong bảng `path_enrollments`, nhưng giá trị lưu vào cột log `hrm_sync_logs.assigned_path_id` lại trả về hằng số chuỗi `'path-onboarding-java-30days'`. Các cấp bậc khác (`INTERN`, `JUNIOR`, `SENIOR`, `LEAD`) thì ghi đúng mã `code` thực tế của lộ trình trong DB.
6. **Quyền khẩn cấp của `ADMIN` khi gỡ/xóa học liệu đang sử dụng:**
   - Các điều kiện toàn vẹn cấu trúc tối thiểu khi **Xuất bản** (*"Không xuất bản khóa học rỗng 0 bài"*, *"Không xuất bản đề Quiz 0 câu hỏi"*) và chốt chặn **xóa đề Quiz khi đã có lượt thi hoặc phiên thi `QuizSession` đang mở (`DELETE /quizzes/:id` $\rightarrow$ `422`)** được áp dụng bắt buộc cho **mọi vai trò kể cả `ADMIN`**.
   - Các chốt chặn **Hủy xuất bản / Xóa khóa học / Chỉnh sửa cấu trúc khi đang có người học `IN_PROGRESS`** hoặc *"Giao khóa học nháp"* chỉ chặn đối với `TRAINER` và `HR`, còn `ADMIN` được phép thực thi quyền quản trị khẩn cấp (`200/201`). Do đó khi viết Test Case kiểm tra chặn lỗi `422` cho hành vi xóa/ẩn khóa học đang có người học, QA cần test bằng tài khoản **`TRAINER`** hoặc **`HR`**.
