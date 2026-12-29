# NovaTech LMS — Ngân Hàng Nội Dung Khóa Học Thật (`backend/prisma/content-bank/`)

Thư mục duy nhất chứa toàn bộ bộ dữ liệu đào tạo thật (**20 khóa học**, **4 kỹ năng duy nhất**, **40 học phần**, **64 bài giảng**, **28 đề Quiz / 200 câu hỏi**, **13 lộ trình**) để Backend nạp trực tiếp vào CSDL và đóng gói tự động trong `backend/Dockerfile` (`COPY prisma ./prisma`).

Xem đầy đủ quy chuẩn kỹ thuật, phân công 5 Role và checklist QA tại:
`docs/Kỹ thuật, Kiến trúc & Hiện trạng/CONTENT-BANK-DATA-PLAN.md`

## 4 Kỹ năng duy nhất (`Course.skillName`) & Trạng thái hiện tại

| Mảng & Thư mục | Kỹ năng duy nhất | Thành viên phụ trách | Khóa đã sẵn sàng test (`READY_TEST`) | Khóa còn lại (`TODO`) |
|---|---|---|---|---|
| `01-onboarding/` | **`Onboarding`** | **Đức Huy (`SV01`)** | **5/5 khóa** (`ONB-L1-01`, `ONB-L1-02`, `ONB-L2-01`, `ONB-L3-01`, `ONB-L4-01` — 24 mục, 105 câu Quiz — 15 câu/đề) | *(Hoàn thành)* |
| `02-java/` | **`Java Backend`** | **Ngọc Trâm (`SV04`)** | **5/5 khóa** (`JAV-L1-01` (**`TR001`**), `JAV-L2-01`, `JAV-L2-02`, `JAV-L3-01`, `JAV-L4-01` — 8 đề, 120 câu Quiz — 15 câu/đề) | *(Hoàn thành)* |
| `03-react/` | **`React Frontend`** | **Thanh Trọng (`SV03`)** | `REA-L1-01` (`TR001`, 1 Quiz 10 câu) | `REA-L2-01`, `REA-L2-02`, `REA-L3-01`, `REA-L4-01` |
| `04-cloud/` | **`Cloud & DevOps`** | **Minh Tân (`SV05`)** | **5/5 khóa** (`CLD-L1-01` (**`TR002`**), `CLD-L2-01`, `CLD-L2-02`, `CLD-L3-01`, `CLD-L4-01` — 22 mục, 105 câu Quiz — 15 câu/đề) | *(Hoàn thành)* |

> **Dành cho Quang Hưng (`SV02` — Backend Test):** Trong `00-master-metadata/LMS_Content_Master.xlsx`, hiện đã có **12 khóa `READY_TEST`** (toàn bộ **5/5 khóa `01-onboarding/`**, toàn bộ **5/5 khóa `04-cloud/`** cùng 2 khóa đại diện `JAV-L1-01`, `REA-L1-01`, chia `TR001` vs `TR002`). Backend có thể lọc nạp các khóa có `status = READY_TEST` để test trọn vẹn cả **4 kỹ năng duy nhất**, **2 kiểu Quiz**, **RBAC 2 Trainer** và **AI Tutor RAG** ngay lập tức; sau khi các thành viên hoàn tất 8 khóa `TODO` còn lại chỉ cần chạy lại cùng 1 script là nạp đủ 20 khóa!

## Quy tắc nhanh trước khi nộp bài

1. **Tên file:** Đúng chính xác theo cột `relativeFilePath` trong `00-master-metadata/LMS_Content_Master.xlsx` (ASCII không dấu, không khoảng trắng).
2. **YouTube (`.txt`):** File `.txt` chỉ chứa **duy nhất 1 dòng URL YouTube** (`youtube.com/watch?v=...`, `youtu.be/...` hoặc `youtube.com/embed/...`; cấm Shorts/Playlist/khóa nhúng).
3. **PDF (`.pdf`):** Tệp PDF thật (`%PDF-`), không mật khẩu, **`<= 2 MB/file`**, bắt buộc **Text-based PDF** (bôi đen copy được tiếng Việt có dấu để `unpdf` trích xuất cho AI Tutor).
4. **Markdown (`.md`):** UTF-8 không BOM, có Heading `#/##/###`, không dùng ảnh cục bộ `./...`, không dùng thẻ HTML thô.
5. **Quiz Excel (`.xlsx`):** Copy từ `00-master-metadata/mau-nhap-cau-hoi-quiz.xlsx` (đúng **9 cột** chuẩn `QuizService`, giữ tên sheet **`Cau_Hoi`**, điền từ dòng 2, không thêm cột thừa).
