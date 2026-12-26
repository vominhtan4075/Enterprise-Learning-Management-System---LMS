# Sơ đồ Thực thể – Liên kết (ERD) — Corporate LMS

| Thuộc tính | Giá trị |
|---|---|
| Phiên bản | 1.2 — đồng bộ 100% theo `backend/prisma/schema.prisma` |
| Ngày cập nhật | 26/12/2026 (`develop` @ `e6a5897`, đối chiếu sau PR #90–#100 — `schema.prisma` giữ nguyên 22 models, 10 enums) |
| Mã dự án | DT02 — Corporate LMS (NovaTech Solutions) |
| Hệ quản trị CSDL | PostgreSQL + extension `pgvector` (`vector(768)`) |
| Quy mô lược đồ | **22 bảng** (14 bảng lõi `[W2]` + 3 bảng mở rộng `[EXT-09..11]` + 3 bảng AI Tutor RAG `[EXT-17..18]` + 2 bảng Phiên đăng nhập & Nhật ký quản trị `auth_sessions`, `user_audit_logs`) và **10 Enum** |

---

## 1. Sơ đồ ERD tổng thể (22 bảng)

> **Quy ước ký hiệu Mermaid:** `||` = đúng 1; `o|` = 0 hoặc 1; `o{` = 0 hoặc nhiều.  
> Các đường nét liền (`--`) thể hiện khóa ngoại (`FK`) có khai báo quan hệ trực tiếp trong `schema.prisma`. Các đường nét đứt (`..`) thể hiện **liên kết logic ở tầng nghiệp vụ** (không khai báo ràng buộc FK cứng trong DB — xem chi tiết Mục 4).

```mermaid
erDiagram
    ROLES ||--o{ USERS : "gán vai trò"

    USERS ||--o{ COURSES : "tạo khóa học"
    USERS ||--o{ FILES : "tải lên"
    USERS ||--o{ COURSE_ENROLLMENTS : "được giao khóa"
    USERS o|--o{ COURSE_ENROLLMENTS : "giao khóa (assigned_by)"
    USERS ||--o{ PATH_ENROLLMENTS : "được giao lộ trình"
    USERS o|--o{ PATH_ENROLLMENTS : "giao lộ trình (assigned_by)"
    USERS ||--o{ USER_PROGRESSES : "hoàn thành bài học"
    USERS ||--o{ COMPETENCY_MATRICES : "đánh giá kỹ năng"
    USERS ||--o{ NOTIFICATIONS : "nhận thông báo"
    USERS ||--o{ AI_CHAT_SESSIONS : "tạo phiên AI"
    USERS ||--o{ AUTH_SESSIONS : "duy trì phiên 8h"

    COURSES ||--o{ MODULES : "gồm học phần"
    COURSES ||--o{ COURSE_ENROLLMENTS : "được ghi danh"
    COURSES ||--o{ PATH_COURSES : "thuộc lộ trình"

    LEARNING_PATHS ||--o{ PATH_COURSES : "chứa chặng"
    LEARNING_PATHS ||--o{ PATH_ENROLLMENTS : "được ghi danh"

    MODULES ||--o{ LESSONS : "gồm bài học"
    MODULES ||--o| QUIZZES : "có tối đa 1 quiz"

    FILES o|--o{ LESSONS : "đính kèm PDF"
    LESSONS ||--o{ USER_PROGRESSES : "được theo dõi"
    LESSONS o|--o{ QUESTIONS : "gợi ý ôn tập"
    LESSONS ||--o{ DOCUMENT_CHUNKS : "nhúng vector RAG"

    QUIZZES ||--o{ QUESTIONS : "gồm câu hỏi"
    QUIZZES ||--o{ QUIZ_ATTEMPTS : "có lượt làm bài"

    AI_CHAT_SESSIONS ||--o{ AI_CHAT_MESSAGES : "gồm tin nhắn"

    USERS ||..o{ QUIZ_ATTEMPTS : "user_id (logic)"
    USERS o|..o{ HRM_SYNC_LOGS : "user_id (logic)"
    USERS o|..o{ USER_AUDIT_LOGS : "actor_id / target_id (snapshot)"
    LEARNING_PATHS o|..o{ HRM_SYNC_LOGS : "assigned_path_id (logic)"
```

---

## 2. Sơ đồ ERD chi tiết thuộc tính theo từng phân hệ

### 2.1 Phân hệ Người dùng, Phân quyền, Thông báo & HRM

```mermaid
erDiagram
    ROLES {
        int id PK "autoincrement"
        RoleCode code UK "EMPLOYEE|TRAINER|HR|ADMIN"
    }

    USERS {
        uuid id PK
        string email UK
        string password "bcrypt hash"
        string full_name
        int role_id FK
        PositionLevel position "NOT NULL"
        string department
        string employee_code UK "HRM idempotency key"
        string job_title
        boolean is_active "default true"
        boolean must_change_password "default false"
        int token_version "default 0"
        datetime start_date
        datetime last_login_at
        datetime created_at
        datetime updated_at
        datetime deleted_at "soft delete"
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK "Cascade"
        NotificationType type
        string title
        string body
        string dedupe_key UK "chống gửi trùng"
        string ref_type "course|path|quiz"
        string ref_id
        boolean email_sent "default false"
        datetime read_at
        datetime created_at
    }

    HRM_SYNC_LOGS {
        uuid id PK
        string employee_code
        string email
        json payload
        HrmSyncStatus status "INITIATED|SKIPPED|FAILED"
        string message
        uuid user_id "logic ref"
        uuid assigned_path_id "logic ref"
        datetime created_at
    }

    AUTH_SESSIONS {
        string id PK "session UUID (sid)"
        uuid user_id FK "Cascade"
        int token_version
        string refresh_hash UK "SHA-256"
        datetime expires_at "login + 8h"
    }

    USER_AUDIT_LOGS {
        uuid id PK
        datetime created_at
        UserAuditAction action "CREATE|PROFILE_UPDATE|ROLE_CHANGE|LOCK|UNLOCK|DELETE"
        uuid actor_id "snapshot"
        string actor_name
        string actor_email
        uuid target_id "snapshot"
        string target_name
        string target_email
        string employee_code
        string previous_value
        string new_value
        string[] changed_fields
    }

    ROLES ||--o{ USERS : "role_id"
    USERS ||--o{ AUTH_SESSIONS : "user_id"
    USERS ||--o{ NOTIFICATIONS : "user_id"
    USERS o|..o{ HRM_SYNC_LOGS : "user_id"
    USERS o|..o{ USER_AUDIT_LOGS : "actor_id / target_id"
```

### 2.2 Phân hệ Khóa học, Học liệu, Lộ trình & Giao bài

```mermaid
erDiagram
    COURSES {
        uuid id PK
        string code UK "regex ^[A-Z0-9_-]{3,40}$"
        string title
        string description
        uuid created_by FK
        string skill_name
        int estimated_hours "default 0"
        boolean is_published "default false"
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }

    MODULES {
        uuid id PK
        uuid course_id FK
        string title
        int module_order "> 0"
        string description
        int day_start
        int day_end
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }

    LESSONS {
        uuid id PK
        uuid module_id FK
        string title
        ContentType content_type "VIDEO|PDF|MARKDOWN"
        string content_url "NOT NULL"
        int lesson_order "> 0"
        int duration_minutes "default 0"
        boolean is_required "default true"
        text content_text "Markdown nội tuyến"
        uuid file_id FK
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }

    FILES {
        uuid id PK
        string storage_key UK
        string original_name
        string mime_type
        int size_bytes "<= 20MB"
        string checksum "SHA-256"
        uuid uploaded_by FK
        datetime created_at
    }

    LEARNING_PATHS {
        uuid id PK
        string code UK
        string title
        PositionLevel target_position
        string description
        boolean is_mandatory "default true"
        int estimated_days "default 0"
        datetime created_at
        datetime updated_at
        datetime archived_at
    }

    PATH_COURSES {
        uuid id PK
        uuid path_id FK "UK(path_id, course_id)"
        uuid course_id FK
        int step_order "> 0"
    }

    COURSE_ENROLLMENTS {
        uuid id PK
        uuid user_id FK "UK(user_id, course_id)"
        uuid course_id FK
        EnrollmentStatus status "default IN_PROGRESS"
        datetime deadline "NOT NULL"
        uuid assigned_by FK
        datetime completed_at
        decimal progress_percentage "0-100"
        EnrollmentSource source "default MANUAL"
        datetime created_at
        datetime updated_at
    }

    PATH_ENROLLMENTS {
        uuid id PK
        uuid user_id FK "UK(user_id, path_id)"
        uuid path_id FK
        EnrollmentStatus status "default IN_PROGRESS"
        datetime deadline "NOT NULL"
        uuid assigned_by FK
        datetime completed_at
        decimal progress_percentage "0-100"
        EnrollmentSource source "default MANUAL"
        datetime created_at
        datetime updated_at
    }

    USER_PROGRESSES {
        uuid id PK
        uuid user_id FK "UK(user_id, lesson_id)"
        uuid lesson_id FK
        boolean is_completed "default false"
        datetime completed_at
        datetime created_at
    }

    COURSES ||--o{ MODULES : "course_id"
    MODULES ||--o{ LESSONS : "module_id"
    FILES o|--o{ LESSONS : "file_id"
    LEARNING_PATHS ||--o{ PATH_COURSES : "path_id"
    COURSES ||--o{ PATH_COURSES : "course_id"
    COURSES ||--o{ COURSE_ENROLLMENTS : "course_id"
    LEARNING_PATHS ||--o{ PATH_ENROLLMENTS : "path_id"
    LESSONS ||--o{ USER_PROGRESSES : "lesson_id"
```

### 2.3 Phân hệ Quiz, Năng lực & AI Tutor (RAG)

```mermaid
erDiagram
    QUIZZES {
        uuid id PK
        uuid module_id UK "FK 1-1 Module"
        string title
        decimal passing_score "70-100, default 70"
        int time_limit_min "> 0"
        QuizType quiz_type "MODULE|FINAL"
        int max_attempts "default 3 (1-20)"
        boolean is_published "default false"
        datetime created_at
    }

    QUESTIONS {
        uuid id PK "UUID v7 cố định thứ tự"
        uuid quiz_id FK
        text question_text
        json options "[{key, text}] 2-6 lựa chọn A-F"
        string correct_answer
        uuid related_lesson_id FK
        string skill_name
        text explanation
        string concept_tag
        boolean is_active "default true"
        datetime updated_at
        datetime deleted_at
    }

    QUIZ_ATTEMPTS {
        uuid id PK
        uuid user_id "logic ref Users"
        uuid quiz_id FK
        decimal score "0-100"
        boolean is_passed
        int attempt_number
        string status "ACTIVE|SUBMITTED|EXPIRED"
        json answers "snapshot đáp án"
        string idempotency_key UK
        datetime started_at
        datetime expires_at
        datetime submitted_at
        datetime created_at
    }

    COMPETENCY_MATRICES {
        uuid id PK
        uuid user_id FK "UK(user_id, skill_name)"
        string skill_name "chuỗi, không FK"
        decimal proficiency_score "0-100 (bestScore)"
        datetime updated_at
    }

    DOCUMENT_CHUNKS {
        uuid id PK
        uuid course_id "index"
        uuid module_id
        uuid lesson_id FK "Cascade, UK(lesson_id, chunk_index)"
        int chunk_index
        string heading
        text content
        string content_hash
        int token_count "default 0"
        vector_768 embedding "pgvector(768)"
        datetime created_at
        datetime updated_at
    }

    AI_CHAT_SESSIONS {
        uuid id PK
        uuid user_id FK "Cascade"
        uuid course_id "logic ref"
        uuid lesson_id "logic ref"
        string title
        datetime created_at
        datetime updated_at
        datetime deleted_at
    }

    AI_CHAT_MESSAGES {
        uuid id PK
        uuid session_id FK "Cascade"
        ChatRole role "USER|ASSISTANT"
        text content
        json citations
        int latency_ms
        datetime created_at
    }

    QUIZZES ||--o{ QUESTIONS : "quiz_id"
    QUIZZES ||--o{ QUIZ_ATTEMPTS : "quiz_id"
    AI_CHAT_SESSIONS ||--o{ AI_CHAT_MESSAGES : "session_id"
```

---

## 3. Danh mục 10 Enum trong cơ sở dữ liệu

| Enum | Các giá trị hợp lệ | Bảng sử dụng |
|---|---|---|
| `RoleCode` | `EMPLOYEE`, `TRAINER`, `HR`, `ADMIN` | `roles.code` |
| `PositionLevel` | `INTERN`, `FRESHER`, `JUNIOR`, `SENIOR`, `LEAD` | `users.position`, `learning_paths.target_position` |
| `ContentType` | `VIDEO`, `PDF`, `MARKDOWN` | `lessons.content_type` |
| `EnrollmentStatus` | `IN_PROGRESS`, `COMPLETED`, `OVERDUE` | `course_enrollments.status`, `path_enrollments.status` |
| `EnrollmentSource` | `MANUAL`, `HRM`, `AUTO_ONBOARDING` | `course_enrollments.source`, `path_enrollments.source` |
| `QuizType` | `MODULE`, `FINAL` *(MVP v1.0 xử lý đồng nhất theo `DEC-QUIZ-03`)* | `quizzes.quiz_type` |
| `NotificationType` | `WELCOME`, `ENROLLMENT_ASSIGNED`, `DEADLINE_REMINDER`, `ENROLLMENT_OVERDUE`, `FINAL_FAILED_ALERT`, `QUIZ_PASSED`, `QUIZ_FAILED` | `notifications.type` |
| `HrmSyncStatus` | `INITIATED`, `SKIPPED`, `FAILED` | `hrm_sync_logs.status` |
| `ChatRole` | `USER`, `ASSISTANT` | `ai_chat_messages.role` |
| `UserAuditAction` | `CREATE`, `PROFILE_UPDATE`, `ROLE_CHANGE`, `LOCK`, `UNLOCK`, `DELETE` | `user_audit_logs.action` |

---

## 4. Ràng buộc quan trọng & Các liên kết không khai báo FK cứng

### 4.1 Ràng buộc duy nhất (Unique Constraints) & Chỉ mục chính
- `users`: `email` (UK), `employee_code` (UK), index `(position, department)`.
- `auth_sessions`: `refresh_hash` (UK), index `(user_id)`, `(expires_at)`.
- `user_audit_logs`: index `(created_at, id)`, `(action, created_at, id)`.
- `courses`: `code` (UK).
- `learning_paths`: `code` (UK).
- `quizzes`: `module_id` (UK — đảm bảo quan hệ **1–1** giữa `Module` và `Quiz`, tương ứng `BR-07`).
- `path_courses`: `UK(path_id, course_id)`.
- `course_enrollments`: `UK(user_id, course_id)`, index `(status, deadline)`, `(assigned_by)`.
- `path_enrollments`: `UK(user_id, path_id)`, index `(status, deadline)`, `(assigned_by)`.
- `user_progresses`: `UK(user_id, lesson_id)`.
- `competency_matrices`: `UK(user_id, skill_name)`.
- `quiz_attempts`: `idempotency_key` (UK), index `(user_id, quiz_id)`.
- `notifications`: `dedupe_key` (UK — chống gửi nhắc hạn trùng), index `(user_id, read_at, created_at)`.
- `document_chunks`: `UK(lesson_id, chunk_index)`, index `(lesson_id)`, `(course_id)`.
- `ai_chat_sessions`: index `(user_id, updated_at)`.
- `ai_chat_messages`: index `(session_id, created_at)`.

### 4.2 Liên kết logic không khai báo Foreign Key trong `schema.prisma`
Để tránh ngộ nhận giữa quan hệ nghiệp vụ và ràng buộc vật lý DB, các cột sau **đang lưu ID/chuỗi tham chiếu nhưng không có FK ở tầng Prisma/PostgreSQL**:
1. `quiz_attempts.user_id` → tham chiếu logic tới `users.id` (bảo toàn lịch sử thi ngay cả khi tài khoản thay đổi).
2. `hrm_sync_logs.user_id` và `hrm_sync_logs.assigned_path_id` → tham chiếu logic tới `users.id` và `learning_paths.id` (nhật ký audit độc lập).
3. `notifications.ref_type` & `notifications.ref_id` → tham chiếu đa hình (`"course"` | `"path"` | `"quiz"`).
4. `competency_matrices.skill_name` → lưu chuỗi tên kỹ năng trực tiếp (không có bảng `skills` riêng).
5. `document_chunks.course_id` & `document_chunks.module_id` → denormalize để lọc nhanh phạm vi khóa học khi truy vấn `pgvector` (FK vật lý gắn qua `lesson_id` với `onDelete: Cascade`).
6. `ai_chat_sessions.course_id` & `ai_chat_sessions.lesson_id` → lưu ngữ cảnh khởi tạo phiên chat (FK vật lý gắn qua `user_id` với `onDelete: Cascade`).
7. `user_audit_logs.actor_id` & `user_audit_logs.target_id` → lưu snapshot định danh (`actor_name/email`, `target_name/email`, `employee_code`) không dùng FK cứng để nhật ký vẫn đọc được đầy đủ sau khi tài khoản đổi tên hoặc bị xóa mềm.

### 4.3 Chính sách xóa mềm (Soft Delete) & Cascade
- **Soft delete (`deleted_at`):** `users`, `courses`, `modules`, `lessons`, `questions`, `ai_chat_sessions`.
- **Lưu trữ (`archived_at`):** `learning_paths`.
- **Delete Cascade:** `auth_sessions` (theo `users`), `notifications` (theo `users`), `document_chunks` (theo `lessons`), `ai_chat_sessions` (theo `users`), `ai_chat_messages` (theo `ai_chat_sessions`).

---

## 5. Tài liệu liên quan
- [Đặc tả yêu cầu phần mềm (`SRS.md`)](./SRS.md)
- [Đặc tả Use Case (`USE-CASES.md`)](./USE-CASES.md)
- [Sơ đồ tổng quan & Luồng hệ thống (`SYSTEM-FLOWS.md`)](../K%E1%BB%B9%20thu%E1%BA%ADt%2C%20Ki%E1%BA%BFn%20tr%C3%BAc%20&%20Hi%E1%BB%87n%20tr%E1%BA%A1ng/SYSTEM-FLOWS.md)
- [Prisma Schema gốc (`backend/prisma/schema.prisma`)](../../backend/prisma/schema.prisma)
