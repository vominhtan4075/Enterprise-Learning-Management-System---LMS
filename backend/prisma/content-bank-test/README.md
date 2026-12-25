# Bản Data Test 4 Kỹ Năng (`backend/prisma/content-bank-test/`) — Dành cho Backend Test

Bản dữ liệu kiểm thử gọn nhẹ, độc lập, bám sát **100% yêu cầu gốc của đề bài** để **Quang Hưng (`SV02`)** kiểm chứng trọn vẹn quy trình nạp dữ liệu mới (thay thế cơ chế auto-seed 20 khóa giả lập cũ) trước khi nạp bộ chính thức 20 khóa.

## Phạm vi dữ liệu trong gói Test

| Mã khóa | Kỹ năng duy nhất (`skillName`) | Trainer sở hữu | Cấu trúc bài học & Quiz | Mục tiêu test |
|---|---|---|---|---|
| `ONB-L1-01` | **`Onboarding`** | `TR001` | 1 `.txt`, 1 `.pdf`, 1 `.md`, **1 Quiz (10 câu ở HP2)** | Luồng chuẩn khóa 1 Quiz cuối khóa |
| `JAV-L1-01` | **`Java Backend`** | `TR001` | 1 `.txt`, 1 `.pdf`, 2 `.md`, **2 Quiz (HP1: 5 câu + HP2: 5 câu)** | Luồng khóa có Quiz cuối mỗi học phần |
| `REA-L1-01` | **`React Frontend`** | `TR001` | 1 `.txt`, 1 `.pdf`, 1 `.md`, **1 Quiz (10 câu ở HP2)** | Hiển thị code block TSX, PDF Cheatsheet |
| `CLD-L1-01` | **`Cloud & DevOps`** | **`TR002`** | 1 `.txt`, 1 `.pdf`, 1 `.md`, **1 Quiz (10 câu ở HP2)** | **RBAC Trainer:** `TR001` không thấy/sửa được khóa của `TR002` |

- **Lộ trình test (`lp-test-4skills`):** Ghép tuần tự `ONB-L1-01` → `JAV-L1-01` → `REA-L1-01` → `CLD-L1-01` (`targetPosition: FRESHER`, `isMandatory: true`, `estimatedDays: 30`).
- **Tổng số:** `4 khóa`, `8 học phần`, `13 bài học` (`4 .txt` + `5 .md` + `4 .pdf`), `5 đề Quiz` (`40 câu hỏi`), `1 lộ trình`.

## 6 Kịch bản Quang Hưng cần verify trên gói Test này

1. **Tách Base Seed:** Chỉ khởi tạo `4 Roles` + `100 Users`, **không** tự sinh 20 khóa mẫu cũ (`INTERN_GIT_01..LEAD_MGMT_04`) và **không** chạy `seedAdvancedQuestions`.
2. **Nạp tự động từ `00-master-metadata/LMS_Test_Master.xlsx`:** Đọc đúng 4 khóa, 8 HP, 13 bài học (`.txt` → `contentUrl`, `.md` → `contentText`, `.pdf` → copy tên cố định/checksum vào `uploads/`), 5 Quiz Excel (9 cột chuẩn), 1 lộ trình.
3. **Ma trận Năng lực đúng 4 cột:** Kiểm tra API `/api/v1/reports/competency-matrix` và file Export Excel chỉ hiển thị **đúng 4 kỹ năng duy nhất**: `Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`.
4. **Mở khóa tuần tự BR-02 & Thi lại BR-01/BR-03:** Học viên `fresher.java@novatech.com` học theo `lp-test-4skills`, hoàn thành HP1 mới mở HP2, đạt Quiz `>= 70%` mới mở khóa tiếp theo.
5. **Phân quyền RBAC giữa 2 Trainer:** Đăng nhập `trainer@novatech.com` (`TR001`) chỉ thấy 3 khóa (`ONB`, `JAV`, `REA`), không sửa được `CLD-L1-01` của `trainer2@novatech.com` (`TR002`).
6. **AI Tutor RAG:** Chạy `POST /api/v1/ai/index/rebuild` (chỉ có 9 bài MD+PDF nên rất nhẹ, không lo rate limit Free Tier) và hỏi AI Tutor trên cả 4 khóa.
