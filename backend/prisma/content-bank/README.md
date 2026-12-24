# NovaTech LMS — Ngân Hàng Nội Dung Khóa Học Thật (`backend/prisma/content-bank/`)

Thư mục này chứa toàn bộ bộ dữ liệu đào tạo thật (**20 khóa học**, **40 học phần**, **64 bài giảng**, **28 đề Quiz / 200 câu hỏi**, **13 lộ trình**) để Backend nạp trực tiếp vào CSDL và đóng gói tự động trong `backend/Dockerfile` (`COPY prisma ./prisma`).

Xem đầy đủ quy chuẩn kỹ thuật, phân công và checklist QA tại:
`docs/Kỹ thuật, Kiến trúc & Hiện trạng/CONTENT-BANK-DATA-PLAN.md`

## Cấu trúc thư mục

- `00-master-metadata/`
  - `LMS_Content_Master.xlsx`: Metadata tổng hợp 20 khóa, 40 học phần, 92 mục bài học/Quiz và 13 lộ trình.
  - `mau-nhap-cau-hoi-quiz.xlsx`: File Excel mẫu chuẩn `QuizService` (sheet `Cau_Hoi`, cột `Giải thích` & `Bài học liên quan`).
- `01-onboarding/` — **Đức Huy (`SV01`)**: `ONB-L1-01` *(Pilot — Đã hoàn thiện)*, `ONB-L1-02`, `ONB-L2-01`, `ONB-L3-01`, `ONB-L4-01`.
- `02-java/` — **Ngọc Trâm (`SV04`)**: `JAV-L1-01`, `JAV-L2-01`, `JAV-L2-02`, `JAV-L3-01`, `JAV-L4-01`.
- `03-react/` — **Thanh Trọng (`SV03`)**: `REA-L1-01`, `REA-L2-01`, `REA-L2-02`, `REA-L3-01`, `REA-L4-01`.
- `04-cloud/` — **Minh Tân (`SV05`)**: `CLD-L1-01`, `CLD-L2-01`, `CLD-L2-02`, `CLD-L3-01`, `CLD-L4-01`.

## Quy tắc nhanh trước khi nộp bài

1. **Tên file:** Đúng chính xác theo cột `relativeFilePath` trong `LMS_Content_Master.xlsx` (ASCII không dấu, không khoảng trắng).
2. **YouTube (`.video.md`):** Chỉ dùng URL `youtube.com/watch?v=...`, `youtu.be/...` hoặc `youtube.com/embed/...` (cấm Shorts/Playlist/khóa nhúng); kèm tóm tắt `150–300` từ cho AI Tutor RAG.
3. **PDF (`.pdf`):** Tệp PDF thật (`%PDF-`), không mật khẩu, **`<= 2 MB/file`**, bắt buộc **Text-based PDF** (bôi đen copy được tiếng Việt có dấu để `unpdf` trích xuất cho AI Tutor).
4. **Markdown (`.md`):** UTF-8 không BOM, có Heading `#/##/###`, không dùng ảnh cục bộ `./...`, không dùng thẻ HTML thô.
5. **Quiz Excel (`.xlsx`):** Dùng mẫu `mau-nhap-cau-hoi-quiz.xlsx`, giữ nguyên tên sheet **`Cau_Hoi`**, điền từ dòng 2, cột `Đáp án đúng (*)` chỉ ghi 1 chữ cái `A/B/C/D`, điền đầy đủ cột `Giải thích`.
