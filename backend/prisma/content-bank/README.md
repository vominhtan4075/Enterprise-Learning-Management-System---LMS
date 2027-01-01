# NovaTech LMS — Ngân Hàng Nội Dung Khóa Học Thật (`backend/prisma/content-bank/`)

Thư mục duy nhất chứa toàn bộ bộ dữ liệu đào tạo thật (**20 khóa học**, **4 kỹ năng duy nhất**, **40 học phần**, **64 bài giảng**, **28 đề Quiz / 380 câu hỏi**, **13 lộ trình**) để Backend nạp trực tiếp vào CSDL và đóng gói tự động trong `backend/Dockerfile` (`COPY prisma ./prisma`).

Xem đầy đủ quy chuẩn kỹ thuật, phân công 5 Role và checklist QA tại:
`docs/Kỹ thuật, Kiến trúc & Hiện trạng/CONTENT-BANK-DATA-PLAN.md`

## 4 Kỹ năng duy nhất (`Course.skillName`) & Trạng thái hiện tại (01/01/2027)

| Mảng & Thư mục | Kỹ năng duy nhất | Thành viên phụ trách | Khóa đã sẵn sàng (`READY_TEST` & Đã nạp Staging) | Khóa còn lại (`TODO`) |
|---|---|---|---|---|
| `01-onboarding/` | **`Onboarding`** | **Đức Huy (`SV01`)** | **5/5 khóa** (`ONB-L1-01`, `ONB-L1-02`, `ONB-L2-01`, `ONB-L3-01`, `ONB-L4-01` — 24 mục, 105 câu Quiz — 15 câu/đề) | *(Hoàn thành)* |
| `02-java/` | **`Java Backend`** | **Ngọc Trâm (`SV04`)** | **5/5 khóa** (`JAV-L1-01` (**`TR001`**), `JAV-L2-01`, `JAV-L2-02`, `JAV-L3-01`, `JAV-L4-01` — 8 đề, 120 câu Quiz — 15 câu/đề) | *(Hoàn thành)* |
| `03-react/` | **`React Frontend`** | **Thanh Trọng (`SV03`)** | **5/5 khóa** (`REA-L1-01` (**`TR001`**), `REA-L2-01`, `REA-L2-02`, `REA-L3-01`, `REA-L4-01` — 21 mục, 6 đề = 50 câu Quiz) | *(Hoàn thành)* |
| `04-cloud/` | **`Cloud & DevOps`** | **Minh Tân (`SV05`)** | **5/5 khóa** (`CLD-L1-01` (**`TR002`**), `CLD-L2-01`, `CLD-L2-02`, `CLD-L3-01`, `CLD-L4-01` — 22 mục, 105 câu Quiz — 15 câu/đề) | *(Hoàn thành)* |

> **Trạng thái nạp dữ liệu (`31/12/2026` — PR #115, #120, #121):** Toàn bộ **20/20 khóa học** và **92/92 hạng mục** (`21 .txt`, `23 .md`, `20 .pdf` `6.4 MB`, `28 .xlsx` / **`380` câu hỏi**) đã vượt qua `npx tsx prisma/import-training-data.ts --check` với **0 lỗi** và đã nạp thành công lên Azure Staging kèm **AI Tutor RAG `43/43` bài (`674` đoạn)**, `150` học viên / `4` phòng ban, `936` lượt thi và `363` điểm năng lực.

## Quy tắc nhanh trước khi nộp bài

1. **Tên file:** Đúng chính xác theo cột `relativeFilePath` trong `00-master-metadata/LMS_Content_Master.xlsx` (ASCII không dấu, không khoảng trắng).
2. **YouTube (`.txt`):** File `.txt` chỉ chứa **duy nhất 1 dòng URL YouTube** (`youtube.com/watch?v=...`, `youtu.be/...` hoặc `youtube.com/embed/...`; cấm Shorts/Playlist/khóa nhúng).
3. **PDF (`.pdf`):** Tệp PDF thật (`%PDF-`), không mật khẩu, **`<= 2 MB/file`**, bắt buộc **Text-based PDF** (bôi đen copy được tiếng Việt có dấu để `unpdf` trích xuất cho AI Tutor).
4. **Markdown (`.md`):** UTF-8 không BOM, có Heading `#/##/###`, không dùng ảnh cục bộ `./...`, không dùng thẻ HTML thô.
5. **Quiz Excel (`.xlsx`):** Copy từ `00-master-metadata/mau-nhap-cau-hoi-quiz.xlsx` (đúng **9 cột** chuẩn `QuizService`, giữ tên sheet **`Cau_Hoi`**, điền từ dòng 2, không thêm cột thừa).
