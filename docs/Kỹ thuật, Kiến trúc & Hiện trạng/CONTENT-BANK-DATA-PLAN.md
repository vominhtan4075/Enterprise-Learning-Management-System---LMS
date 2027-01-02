# Tài Liệu Quy Chuẩn Dữ Liệu & Kế Hoạch Xây Dựng Ngân Hàng Khóa Học Thật (Content Bank)

## 1. Thông Tin Tài Liệu & Bối Cảnh

| Thuộc tính | Giá trị |
|---|---|
| **Dự án** | Corporate LMS — NovaTech Solutions (`DT02`) |
| **Mục tiêu tài liệu** | Chuẩn hóa quy cách kỹ thuật, cấu trúc bàn giao và phân chia kế hoạch sản xuất **bộ dữ liệu khóa học thật** (`.md`, `.pdf`, link YouTube, Quiz `.xlsx`, lộ trình) để Backend nạp vào hệ thống phục vụ Demo hoàn chỉnh |
| **Căn cứ đối chiếu** | Khung đào tạo Excel (`Tong_Quan`, `Khung_Khoa_Hoc`, `Chi_Tiet_Hoc_Phan`, `Sap_Xep_Lo_Trinh`), mã nguồn Backend (`schema.prisma`, `courses`, `modules`, `lessons`, `files`, `quiz`, `learning-paths`, `hrm`, `competency`, `ai/rag-ingestion`), Frontend (`courses/[id]`, `lib/formatters.ts`) và kế hoạch nhân sự dự án (`VaiTro&Roadmap.docx`, `tuan8.docx`) |
| **Phiên bản / Ngày lập** | `v2.1` — `02/01/2027` *(Đồng bộ `develop` sau PR #108–#131, commit `9489640`: **20/20 khóa**, **92/92 hạng mục** — `21 .txt`, `23 .md`, `20 .pdf` (`6.4 MB`), `28 .xlsx` / **380 câu hỏi** đã nạp lên Azure Staging kèm **AI Tutor RAG 43/43 bài / 674 đoạn**, `150` học viên / `4` phòng ban, `936` lượt thi, `363` điểm năng lực; CI đạt `279/279` Jest Unit Tests)* |
| **Người điều phối** | Đức Huy (`SV01` — BA / Full-stack Lead) |
| **Đầu mối tiếp nhận dữ liệu** | Quang Hưng (`SV02` — Backend Developer) |

### Quy ước nhãn trạng thái (theo chuẩn BA dự án)

- **Đã triển khai**: Đã xác minh trực tiếp trong mã nguồn Backend/Frontend hiện hành, bắt buộc tuân thủ để không lỗi khi nạp/hiển thị.
- **Đã xác nhận**: Khớp trực tiếp với file khung Excel đầu vào của nhóm.
- **Giả định (Assumption)**: Đề xuất quy chuẩn nội bộ cần cả nhóm thống nhất nhanh tại buổi Kick-off.
- **Cần xác nhận (`TBC`)**: Điểm mở cần BA + Backend chốt trước khi sản xuất hàng loạt (tổng hợp tại Mục 9).

### Quyết định Kiến trúc Khởi tạo Dữ liệu (ADR — Full-stack Lead chốt `25/12/2026`)

1. **Không tự động seed các khóa học / lộ trình mẫu giả lập cũ:** `backend/prisma/seed.ts` **KHÔNG** tự động tạo 20 khóa gốc giả lập (`INTERN_GIT_01..LEAD_MGMT_04`), **KHÔNG** gọi `seedAdvancedQuestions` chèn câu hỏi ngoài đề, và **KHÔNG** tạo thêm kỹ năng ngoài phạm vi (như `Giao tiếp & Làm việc nhóm`).
2. **Tách rạch ròi 2 lớp khởi tạo:**
   - **Lớp 1 — Base Seed (bắt buộc):** Chỉ khởi tạo `4 Roles` (`EMPLOYEE`, `TRAINER`, `HR`, `ADMIN`) và `100 Users` mẫu (`admin@novatech.com`, `hr@novatech.com`, `trainer@novatech.com`, `trainer2@novatech.com`, `fresher.java@novatech.com`, ...).
   - **Lớp 2 — Content Bank Ingestion (1 thư mục duy nhất `backend/prisma/content-bank/`):** Toàn bộ khóa học, học phần, bài giảng, Quiz và lộ trình chỉ được nạp từ `backend/prisma/content-bank/` thông qua `00-master-metadata/LMS_Content_Master.xlsx`:
     - **Tiến độ thực tế hiện tại (`31/12/2026`, sau PR #108, #115, #120, #121):** Đã hoàn thiện và **nạp thực tế thành công lên Azure Staging** trọn bộ **20/20 khóa** và **92/92 hạng mục** (`5/5 Onboarding` = 105 câu, `5/5 Java Backend` = 120 câu sau nâng cấp `JAV-L1-01` ở PR #108, `5/5 React Frontend` = 50 câu, `5/5 Cloud & DevOps` = 105 câu) — tổng **28 file Quiz / 380 câu hỏi**, pass `import-training-data.ts --check` với `0` lỗi.
     - **Triển khai Backend Importer & Staging (`31/12/2026`):** `backend/prisma/import-training-data.ts` (PR #115, #120) và tùy chọn `import_content_bank` / `sync_ai_rag_only` trong `.github/workflows/cd.yml` (PR #121) đã hoàn tất; `seed.ts` được giữ lại phục vụ riêng bộ kiểm thử CI tự động. Trên Azure Staging đã xác minh đủ `20` khóa, `40` HP, `64` bài (`20` PDF `6.4 MB`), `28` Quiz / `380` câu, `13` lộ trình, `150` học viên / `4` phòng ban, `936` lượt thi, `363` điểm năng lực và **AI Tutor RAG `43/43` bài (`674` đoạn)** trả lời có trích dẫn chuẩn.
3. **Chuẩn hóa Ma trận Năng lực về ĐÚNG 4 KỸ NĂNG DUY NHẤT:** Mọi khóa học chỉ được gán `Course.skillName` thuộc đúng 1 trong 4 nhãn chuẩn: **`Onboarding`**, **`Java Backend`**, **`React Frontend`**, **`Cloud & DevOps`** *(**Đã triển khai từ PR #101**: cưỡng chế qua `COURSE_SKILLS` tại `backend/src/competency/competency.constants.ts` và `courseSkillOptions` tại `frontend/src/services/courses.service.ts`)*.

### Bối cảnh & Yêu cầu từ Backend

Hiện tại trong `backend/prisma/seed.ts` (**Đã triển khai**), toàn bộ bài học đang dùng đường dẫn giả lập (`https://learn.novatech.com/...`), chưa có file PDF vật lý gắn `File.id`, chưa có nội dung Markdown `contentText` thực tế và chưa có video YouTube thật. Để hệ thống vận hành và trình diễn như một nền tảng LMS doanh nghiệp hoàn chỉnh (bao gồm cả **AI Tutor RAG**), nhóm cần sản xuất đồng bộ **Ngân hàng Dữ liệu Thật (Content Bank)** gồm:

| Chỉ tiêu | Số lượng (**Đã xác nhận**) | Ánh xạ vào CSDL (`schema.prisma`) |
|---|---:|---|
| **Khóa học độc lập** | **20 khóa** (4 mảng × 5 khóa; cấp độ `L1–L4`) | Bảng `courses` (`isPublished = true`) |
| **Học phần (Module)** | **40 học phần** (2 học phần/khóa: `HP1`, `HP2`) | Bảng `modules` (`moduleOrder = 1, 2`) |
| **Bài giảng thực tế (`Lesson`)** | **64 bài** = **21 YouTube** + **23 Markdown** + **20 PDF** | Bảng `lessons` (`VIDEO`, `MARKDOWN`, `PDF`) + bảng `files` (cho 20 PDF) |
| **Bài kiểm tra (`Quiz`)** | **28 đề Quiz** (8 khóa có Quiz cuối mỗi HP; 12 khóa có Quiz cuối khóa ở HP2) | Bảng `quizzes` (quan hệ `1-1` với `modules`) |
| **Ngân hàng câu hỏi (`Question`)** | Kế hoạch gốc **200 câu** (10 câu/khóa); **đã chốt thực tế 380 câu / 28 file `.xlsx`** trên đủ 20/20 khóa đã nạp Staging (Onboarding 105, Java 120, React 50, Cloud 105) | 28 file `.xlsx` → Bảng `questions` |
| **Lộ trình học tập (`LearningPath`)** | **13 lộ trình mẫu** cho **5 vị trí** (`INTERN` → `LEAD`) | Bảng `learning_paths` + `path_courses` |
| **Tổng hạng mục cần chuẩn bị** | **92 hạng mục** (`64 bài học + 28 bộ Quiz Excel`) | Đóng gói chuẩn trong thư mục `backend/prisma/content-bank/` |

---

## 2. Phân Công Nhân Sự & Chia Gói Công Việc (RACI)

Bám sát cơ cấu 5 thành viên dự án (**Đã xác nhận** từ `VaiTro&Roadmap.docx` & `tuan8.docx`), **Quang Hưng (Backend)** tập trung làm đầu mối kỹ thuật tiếp nhận & nạp dữ liệu, còn **4 thành viên còn lại** chia đúng theo **4 mảng đào tạo độc lập** khớp trực tiếp với thế mạnh chuyên môn của từng người. Khối lượng kế hoạch ban đầu là 5 khóa học / 50 câu Quiz / 21–25 mục mỗi người; thực tế hoàn thiện đạt **380 câu Quiz** (Onboarding 105, Java 120, React 50, Cloud 105).

### 2.1 Phân công công việc chi tiết theo 5 Role dự án (**Đã chốt `25/12/2026`**)

| Role & Thành viên | Nhiệm vụ kỹ thuật (Code / Hệ thống) | Nhiệm vụ nội dung Content Bank | Định nghĩa Hoàn thành (DoD) |
|---|---|---|---|
| **Full-stack Lead / BA**<br>**Đức Huy (`SV01`)** | - Chốt ADR khởi tạo dữ liệu & chuẩn **4 kỹ năng duy nhất**.<br>- Bàn giao dữ liệu `READY_TEST` trong `backend/prisma/content-bank/` cho BE test ngay.<br>- Review PR của BE/FE/Content, kiểm soát không phát sinh khóa ngoài đề. | **Gói 1 — `Onboarding`** (`ONB-L1-01` → `L4-01`): **Đã hoàn thiện 5/5 khóa** (PR #98 — 24 mục, 7 đề × 15 câu = 105 câu Quiz) + Review chéo `Java Backend`. | - 5/5 khóa `Onboarding` đạt Checklist QA (**Đã xong — PR #98**).<br>- Mọi PR gộp vào `develop` sạch, CI xanh. |
| **Backend Developer**<br>**Quang Hưng (`SV02`)** | - Viết `backend/prisma/import-training-data.ts` (PR #115, #120) đọc `LMS_Content_Master.xlsx`, copy 20 PDF theo checksum SHA-256 vào `uploads/` kèm dọn PDF cũ và đánh chỉ mục AI Tutor RAG (`--confirm-reset` / `--ai-only`); giữ `seed.ts` cho bộ test CI.<br>- Cưỡng chế **4 kỹ năng duy nhất** (`COURSE_SKILLS`, PR #101) và chuẩn hóa fallback lộ trình `lp-frs-01` (PR #121). | Không làm content bài giảng. | - Đã nạp sạch trọn bộ 20 khóa thật (`380` câu) + AI RAG (`43/43` bài, `674` đoạn) trên Azure Staging (`31/12/2026`).<br>- Ma trận Năng lực hiện đúng **4 cột kỹ năng**.<br>- `279` Unit Tests (17 suites) + `27` API E2E + `26` UI Smoke PASS 100% trên CI. |
| **Frontend Developer**<br>**Thanh Trọng (`SV03`)** | - Đồng bộ danh sách chọn kỹ năng khóa học về đúng **4 kỹ năng duy nhất** (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`) *(đã áp dụng qua `courseSkillOptions` tại `frontend/src/services/courses.service.ts` từ PR #101)*.<br>- Kiểm thử hiển thị Video `.txt` (iframe), PDF viewer, Markdown GFM và Ma trận Năng lực 4 cột (Desktop + Mobile). | **Gói 3 — `React Frontend`** (`REA-L1-01` → `L4-01`): **Đã hoàn thiện 5/5 khóa** (PR #104 — 21 mục, 6 đề = 50 câu Quiz) + Review chéo `Cloud & DevOps`. | - Course Builder chọn đúng 4 kỹ năng chuẩn.<br>- 0 lỗi hiển thị trên phòng học & Ma trận Năng lực.<br>- 5/5 khóa `React Frontend` đạt Checklist QA (**Đã xong — PR #104**). |
| **Assessment / Quiz**<br>**Ngọc Trâm (`SV04`)** | - Rà soát chuẩn 9 cột cho toàn bộ **28 file Quiz `.xlsx`** (**Đã nạp Staging: 28/28 file, 380 câu, 0 lỗi**).<br>- Kiểm chứng chấm điểm `BR-01`, gợi ý ôn tập `BR-03` và công thức `bestScore` cộng dồn vào đúng 4 kỹ năng trên Ma trận Năng lực. | **Gói 2 — `Java Backend`** (`JAV-L1-01` → `L4-01`): **Đã hoàn thiện 5/5 khóa** (PR #103, #108 — 25 mục, 8 đề × 15 câu = 120 câu Quiz) + Review chéo `Onboarding`. | - 28/28 file Quiz `.xlsx` pass `QuizService.importQuestionsFromExcel` (`0` lỗi dòng).<br>- 5/5 khóa `Java Backend` đạt Checklist QA (**Đã xong — PR #103, #108**). |
| **DevOps / QA**<br>**Minh Tân (`SV05`)** | - Xác nhận `backend/Dockerfile` đóng gói đúng `prisma/content-bank*` khi build & CD lên Azure VM.<br>- Verify re-seed nhiều lần không phình đĩa `uploads/`.<br>- Chạy Smoke Test 4 vai trò trên Staging Azure sau khi nạp Data Test & Data chính thức. | **Gói 4 — `Cloud & DevOps`** (`CLD-L1-01` → `L4-01`): **Đã hoàn thiện 5/5 khóa** (PR #99 — 22 mục, 7 đề × 15 câu = 105 câu Quiz) + Review chéo `React Frontend`. | - Pipeline CI/CD Azure xanh, Staging ổn định.<br>- 5/5 khóa `Cloud & DevOps` đạt Checklist QA (**Đã xong — PR #99**). |

### 2.2 Ma trận RACI quy trình sản xuất & nạp dữ liệu

| Giai đoạn / Hạng mục | Đức Huy (`SV01`) | Quang Hưng (`SV02`) | Thanh Trọng (`SV03`) | Ngọc Trâm (`SV04`) | Minh Tân (`SV05`) |
|---|:---:|:---:|:---:|:---:|:---:|
| 1. Chốt quy chuẩn file, Metadata & Data Contract | **A / R** | **R / C** | I | C | I |
| 2. Làm 1 khóa Pilot (`ONB-L1-01`) & test nạp đầu cuối | **R** | **A / R** | C (test UI) | C (test Excel) | I |
| 3. Sản xuất 4 gói nội dung (`.md`, `.pdf`, YouTube, `.xlsx`) | **R** *(Gói 1)* | I | **R** *(Gói 3)* | **R** *(Gói 2)* | **R** *(Gói 4)* |
| 4. Review chéo chất lượng nội dung & kỹ thuật file | **A / R** *(Java)* | I | **R** *(Cloud)* | **R** *(Onboarding + 28 Excel)* | **R** *(React)* |
| 5. Viết Script nạp dữ liệu, Upload PDF & Rebuild AI RAG | C | **A / R** | I | I | C |
| 6. Smoke Test 4 vai trò trên Staging & Chốt Demo | **A** | C | **R** *(UI)* | **R** *(Quiz/Competency)* | **R** *(Staging/E2E)* |

*(R: Người trực tiếp thực hiện | A: Người chịu trách nhiệm cuối | C: Tham vấn / Phối hợp | I: Được cập nhật)*

---

## 3. Đặc Tả Kỹ Thuật Bắt Buộc Cho 4 Định Dạng Nội Dung

Mọi quy tắc kỹ thuật dưới đây được trích xuất **trực tiếp từ mã nguồn đang chạy** của hệ thống (**Đã triển khai**). Tuân thủ tuyệt đối để Backend nạp vào **0 lỗi** và Frontend hiển thị hoàn hảo.

### 3.1 Bài giảng Video YouTube (`ContentType.VIDEO` — 21 mục)

| Hạng mục | Quy chuẩn bắt buộc | Căn cứ mã nguồn |
|---|---|---|
| **Định dạng URL** | **CHỈ chấp nhận 3 dạng URL sau:**<br>1. `https://www.youtube.com/watch?v=<VIDEO_ID>` *(Khuyến nghị chuẩn)*<br>2. `https://youtu.be/<VIDEO_ID>`<br>3. `https://www.youtube.com/embed/<VIDEO_ID>` | `frontend/src/lib/formatters.ts` (`getYoutubeEmbedUrl`) & `backend/src/lessons/lessons.service.ts` (`validateHttpUrl`) |
| **Các loại link BỊ CẤM** | - **KHÔNG** dùng YouTube Shorts (`youtube.com/shorts/...`), link Playlist (`playlist?list=...`), link kênh.<br>- **KHÔNG** chọn video bị chủ kênh khóa nhúng (**Embed disabled**), video Private/Unlisted dễ mất quyền xem, hoặc video giới hạn độ tuổi. | Nếu không khớp 3 mẫu trên, Frontend rơi về thẻ `<video>` HTML5 và **không phát được video YouTube**. |
| **Tiêu chí chọn Video thật** | - Nội dung đúng chủ đề bài học, âm thanh rõ, hình ảnh tối thiểu `720p`.<br>- Thời lượng hợp lý: **5 – 25 phút** (tránh video quá dài > 1 tiếng; nếu dài chỉ chọn khi thật sự khớp bài chuyên sâu L3/L4).<br>- Ưu tiên video tiếng Việt chất lượng hoặc video tiếng Anh kỹ thuật uy tín có phụ đề rõ (`freeCodeCamp`, `Fireship`, `Amigoscode`, `TechWorld with Nana`, `ByteByteGo`, `Web Dev Simplified`, `Hỏi Dân IT`, `HoleTex`, `28Tech`, `F8`, `KubeCraft`...).<br>- Ghi rõ thời lượng thật làm tròn phút (`durationMinutes`, số nguyên `>= 1`). | `CreateLessonDto.durationMinutes` |
| **Cách lưu tệp (Chốt với Backend)** | Mỗi bài Video là **1 tệp `.txt` chỉ chứa duy nhất 1 dòng URL YouTube chuẩn** (UTF-8, không thêm YAML frontmatter hay văn bản thừa). | Chốt trực tiếp với Backend (`Quang Hưng`): `LessonsService` đọc thẳng nội dung `.txt` làm `contentUrl`, `durationMinutes` lấy từ `LMS_Content_Master.xlsx` và `contentText = null` *(AI Tutor RAG sẽ lập chỉ mục toàn bộ 23 bài `.md` + 20 bài `.pdf` phủ đủ 20/20 khóa học)*. |

**Mẫu chuẩn nội dung tệp Video (`.txt`) — chỉ duy nhất 1 dòng link:**

```text
https://www.youtube.com/watch?v=qwYxjoZfiQg
```

---

### 3.2 Bài giảng Markdown (`ContentType.MARKDOWN` — 23 file `.md`)

| Hạng mục | Quy chuẩn bắt buộc | Căn cứ mã nguồn |
|---|---|---|
| **Mã hóa tệp** | Đuôi `.md`, mã hóa **UTF-8 (không BOM)**, ngắt dòng LF (`\n`), không để trống nội dung. | `LessonsService.resolveLessonContent` đọc `buffer.toString('utf-8')` lưu vào `lessons.content_text` |
| **Cú pháp hỗ trợ** | Hỗ trợ đầy đủ **GitHub Flavored Markdown (GFM)**: Heading `# / ## / ###`, bảng `|...|`, danh sách, checklist `- [ ]`, blockquote `>`, fenced code block có gắn ngôn ngữ (```` ```java ````, ```` ```tsx ````, ```` ```yaml ````, ```` ```bash ````). | `frontend/src/app/(portal)/courses/[id]/page.tsx` dùng `ReactMarkdown` + `remarkGfm` |
| **Cú pháp BỊ CẤM** | - **KHÔNG** chèn ảnh theo đường dẫn cục bộ (`./img.png`, `../assets/a.jpg`, `C:\...`) vì sẽ bị vỡ ảnh trên Web.<br>- **KHÔNG** dùng thẻ HTML thô (`<div>`, `<table>`, `<iframe>`, `<script>`, `<style>`) vì Frontend không bật `rehype-raw`, thẻ HTML sẽ in thô thành chữ.<br>- **KHÔNG** nhúng khối Mermaid nếu chưa có renderer Mermaid ở FE (hãy chuyển sơ đồ phức tạp sang bài PDF hoặc dùng sơ đồ ASCII gọn trong code block). | Kiểm tra trực tiếp `courses/[id]/page.tsx` |
| **Cấu trúc tối ưu cho AI Tutor RAG** | - Bắt buộc phân cấp Heading rõ ràng (`#` tiêu đề bài, `##` các mục lớn, `###` tiểu mục) để `chunkMarkdownText` cắt đoạn chuẩn và trích dẫn chính xác tên mục (`heading`) khi AI Tutor trả lời học viên.<br>- Độ dài chuẩn: **600 – 1.200 từ** (~5–15 phút đọc), nội dung thực tế, có ví dụ code chạy được hoặc bảng so sánh / checklist áp dụng ngay. | `backend/src/ai/rag-ingestion.service.ts` (`chunkMarkdownText`) |

**Khung mẫu bài học Markdown chuẩn:**

```markdown
# <Tên bài giảng khớp đúng cột I file Excel>

> **Mục tiêu bài học:** Sau khi hoàn thành bài đọc này, học viên nắm vững ... (2–3 dòng).
> **Thời lượng ước tính:** 15 phút đọc & thực hành.

## 1. Khái niệm cốt lõi & Bối cảnh áp dụng
(Giải thích súc tích, gắn bối cảnh dự án tại NovaTech Solutions)

## 2. Hướng dẫn chi tiết / Quy chuẩn thực hành
### 2.1 Quy tắc / Cấu trúc chuẩn
(Bảng so sánh hoặc ví dụ code rõ ràng, có comment tiếng Việt)

```java
// Ví dụ code minh họa chuẩn (thay ngôn ngữ phù hợp: java / tsx / bash / yaml)
```

### 2.2 Những lỗi thường gặp & Cách xử lý (Best Practices)
| Lỗi thường gặp | Nguyên nhân | Cách khắc phục chuẩn |
|---|---|---|
| ... | ... | ... |

## 3. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Điểm kiểm tra 1
- [ ] Điểm kiểm tra 2
- [ ] Điểm kiểm tra 3

## 4. Tóm tắt nhanh (Key Takeaways)
- Ý chốt 1 (bám sát câu hỏi Quiz của học phần)
- Ý chốt 2
```

---

### 3.3 Bài giảng Tài liệu PDF (`ContentType.PDF` — 20 file `.pdf`)

| Hạng mục | Quy chuẩn bắt buộc | Căn cứ mã nguồn |
|---|---|---|
| **Tính hợp lệ của file** | - Phải là tệp PDF thật bắt đầu bằng **magic bytes `%PDF-`** (không được đổi đuôi `.docx`/`.png` sang `.pdf`).<br>- **Không đặt mật khẩu** bảo vệ (password-protected PDF). | `backend/src/files/files.service.ts` (`validatePdfBuffer`) |
| **Dung lượng tối đa** | - Giới hạn cứng Backend: `MAX_UPLOAD_MB = 20 MB`.<br>- **Quy chuẩn nội bộ dự án (đã chốt với DevOps): `<= 2 MB / file`** (tổng 20 file PDF gọn nhẹ `<= 40 MB`) để đóng gói mượt trong Docker image (`backend/prisma/content-bank/`) và tải nhanh trong iframe phòng học trên Azure VM. | `FilesService` (`MAX_UPLOAD_MB`), `backend/Dockerfile` (`COPY prisma ./prisma`), hiển thị qua `iframe` Blob URL tại `courses/[id]/page.tsx` |
| **BẮT BUỘC: PDF dạng văn bản chọn được (Text-based PDF)** | - Phải xuất trực tiếp từ công cụ soạn thảo (Google Docs, Microsoft Word, Notion, Markdown-to-PDF, Canva/Figma có lớp text, LaTeX).<br>- **TUYỆT ĐỐI KHÔNG dùng PDF dạng ảnh scan / ảnh chụp màn hình ghép lại không có text layer.**<br>- **Cách tự kiểm tra bắt buộc:** Mở file PDF vừa xuất, dùng chuột bôi đen 1 đoạn tiếng Việt và dán ra Notepad — nếu đọc được tiếng Việt có dấu chuẩn, không vỡ chữ → **ĐẠT**. | **Sống còn cho AI Tutor RAG:** `RagIngestionService` dùng thư viện `unpdf` (`extractText`) đọc text từng trang PDF. Nếu PDF chỉ có ảnh, `unpdf` không trích được chữ và AI Tutor báo lỗi/không đọc được tài liệu! |
| **Chuẩn trình bày & Thương hiệu** | - Số trang khuyến nghị: **3 – 8 trang** (khổ A4 dọc cho Sổ tay/Hướng dẫn/Checklist, hoặc 16:9 ngang cho Sơ đồ kiến trúc/Slide).<br>- Font tiếng Việt Unicode chuẩn (`Inter`, `Be Vietnam Pro`, `Roboto`, `Noto Sans`, `Arial`).<br>- Trang đầu có tiêu đề tài liệu, mã khóa học (`VD: ONB-L1-01`), và dòng chân trang/nhãn: **`NovaTech Solutions — Tài liệu Đào tạo Nội bộ`**. | Thẩm mỹ Demo thực tế như doanh nghiệp |

> **Mẹo sản xuất PDF đẹp & nhanh cho nhóm:** Soạn nội dung bằng Markdown hoặc Google Docs (dùng 1 template chung thống nhất màu xanh đậm `#1F3A52` của NovaTech), chèn sơ đồ kiến trúc rõ nét (Draw.io / Excalidraw / Mermaid export SVG/PNG sắc nét đi kèm phần thuyết minh text bên dưới) rồi **Export to PDF** trực tiếp để vừa đẹp mắt vừa giữ 100% lớp text Unicode cho AI Tutor RAG!

---

### 3.4 Bộ đề Quiz định dạng Excel (`.xlsx` — 28 file = 380 câu hỏi thực tế; kế hoạch gốc 200 câu)

Hệ thống **đã triển khai sẵn** API tải mẫu (`GET /api/v1/quizzes/questions-template`) và API nhập Excel (`POST /api/v1/quizzes/:id/questions/import-excel`) tại `backend/src/quiz/quiz.service.ts`.

| Hạng mục | Quy chuẩn bắt buộc | Căn cứ mã nguồn |
|---|---|---|
| **Định dạng & giới hạn** | - Tệp `.xlsx` chuẩn (không dùng `.xls` cũ hay `.csv`), **không đặt mật khẩu**, dung lượng **`<= 5 MB`**, tối đa `500` câu/file.<br>- Mỗi bài Quiz là **1 file `.xlsx` riêng** (tổng **28 file `.xlsx`**). | `QuizService.importQuestionsFromExcel` (`MAX_EXCEL_BYTES = 5MB`, ZIP magic bytes `50 4B 03 04`) |
| **Tên Sheet & dòng dữ liệu** | - Sheet chứa câu hỏi đặt tên chính xác là **`Cau_Hoi`** (đặt ở vị trí đầu tiên).<br>- Dòng 1 là dòng tiêu đề cột; dữ liệu câu hỏi bắt đầu từ **dòng 2**; không để dòng ghi chú xen giữa các câu hỏi. | `QuizService` ưu tiên tìm sheet có tên chuẩn hóa `cau_hoi`, đọc từ dòng `2..rowCount` |
| **Cấu trúc cột chuẩn (9 cột — đã chốt với Backend)** | Phải dùng đúng tiêu đề cột sau để `detectExcelColumns` nhận diện tự động 100% (**KHÔNG thêm cột `Bài học liên quan`**):<br>1. `Nội dung câu hỏi (*)` *(bắt buộc)*<br>2. `Đáp án A (*)` *(bắt buộc)*<br>3. `Đáp án B (*)` *(bắt buộc)*<br>4. `Đáp án C` *(bắt buộc với MCQ 4 phương án)*<br>5. `Đáp án D` *(bắt buộc với MCQ 4 phương án)*<br>6. `Đáp án E` *(để trống)*<br>7. `Đáp án F` *(để trống)*<br>8. `Đáp án đúng (*)` *(bắt buộc: chỉ điền **1 chữ cái in hoa** `A`, `B`, `C`, `D` khớp phương án có nội dung)*<br>9. `Giải thích` *(Khuyến nghị điền — Backend **đã có code tự động đọc cột này** lưu vào `Question.explanation`!)* | `QuizService.detectExcelColumns` (`backend/src/quiz/quiz.service.ts`) & chốt trực tiếp với Backend (`Quang Hưng`) |
| **Cột `Kỹ năng`** | **KHÔNG cần điền cột `Kỹ năng`** trong file Quiz (hoặc để trống). Backend tự động kế thừa `Course.skillName` để gom điểm Ma trận Năng lực đồng nhất. | `QuizService`: `skillName: skillName ? ... : courseSkill` & ghi chú số 5 trong file mẫu của hệ thống |
| **Số lượng câu hỏi mỗi file** | - Kế hoạch ban đầu: 10 câu (Quiz cuối khóa) hoặc 5+5 câu (Quiz cuối học phần).<br>- **Chốt thực tế toàn bộ 28 file (`31/12/2026`, tổng 380 câu đã nạp Staging):** `Onboarding` (7 đề × 15 câu = 105 câu), `Cloud & DevOps` (7 đề × 15 câu = 105 câu), `Java Backend` (8 đề × 15 câu = 120 câu sau PR #108), `React Frontend` (2 đề `REA-L2-01` 5+5 câu + 4 đề × 10 câu = 50 câu). Tất cả 28/28 file đạt chuẩn 9 cột và đầy đủ cột `Giải thích`. | Khớp `backend/prisma/import-training-data.ts` (`380` câu) và kết quả nạp thực tế Azure Staging (`31/12/2026`) |
| **Chất lượng sư phạm (`DEC-QUIZ-01`)** | - Chỉ soạn **trắc nghiệm 1 đáp án đúng (MCQ 4 lựa chọn A–D)** (khớp `DEC-QUIZ-01`).<br>- **100% câu hỏi phải bám sát nội dung bài học thật** (`.md`, `.pdf`, tóm tắt video) của chính khóa học/học phần đó.<br>- Phân bổ đáp án đúng cân đối giữa A, B, C, D (tránh 8/10 câu đều là đáp án A).<br>- Các phương án nhiễu (distractors) hợp lý, độ dài tương đương, không dùng lỗi chính tả hay kiểu mẹo dễ đoán.<br>- Mỗi câu có **1–2 câu `Giải thích`** ngắn gọn vì sao đáp án đó đúng. | `QUIZ-STATUS-AND-DECISIONS.md` (`DEC-QUIZ-01`) |
| **Cấu hình mặc định của đề Quiz** | - `passingScore`: **`70`** (theo BR-01, nằm trong ngưỡng `70–100`; lưu ý với đề 5 câu cần đúng `>= 4/5 = 80%`, đề 10 câu cần đúng `>= 7/10 = 70%`, đề 15 câu cần đúng `>= 11/15 ≈ 73.3%`).<br>- `timeLimitMin`: **`10` phút** (đề 5 câu) / **`15`–`20` phút** (đề 10–15 câu theo `LMS_Content_Master.xlsx`).<br>- `maxAttempts`: **`3`** lượt.<br>- `shuffleQuestions`: **`true`** (mặc định DB từ PR #124 — trộn thứ tự câu hỏi mỗi lượt mới).<br>- `isPublished`: **`true`** (chỉ bật sau khi đã nạp đủ câu hỏi). | `CreateQuizDto`, `DEC-QUIZ-02`, `DEC-QUIZ-05`, PR #124 |

---

## 4. Chuẩn Hóa Metadata 20 Khóa Học, Ma Trận Năng Lực & 13 Lộ Trình

### 4.1 Chuẩn hóa `Course.skillName` về ĐÚNG 4 KỸ NĂNG DUY NHẤT (**Đã chốt chính thức `OQ-01`**)

Trong `backend/src/competency/competency.service.ts` (**Đã triển khai**), hệ thống gom cột trên bảng **Ma trận Năng lực** theo trường `Course.skillName`. Từ **PR #101**, danh sách **đúng 4 nhãn kỹ năng duy nhất** này đã được cưỡng chế đồng bộ ở cả Backend (`COURSE_SKILLS` trong `backend/src/competency/competency.constants.ts`) và Frontend (`courseSkillOptions` trong `frontend/src/services/courses.service.ts`), khớp 100% kế hoạch Content Bank:

| STT | Nhãn `skillName` chuẩn duy nhất (`Course.skillName`) | Các khóa học áp dụng (5 khóa/kỹ năng) | Mảng |
|---:|---|---|---|
| 1 | **`Onboarding`** | `ONB-L1-01`, `ONB-L1-02`, `ONB-L2-01`, `ONB-L3-01`, `ONB-L4-01` | Onboarding |
| 2 | **`Java Backend`** | `JAV-L1-01`, `JAV-L2-01`, `JAV-L2-02`, `JAV-L3-01`, `JAV-L4-01` | Java |
| 3 | **`React Frontend`** | `REA-L1-01`, `REA-L2-01`, `REA-L2-02`, `REA-L3-01`, `REA-L4-01` | React |
| 4 | **`Cloud & DevOps`** | `CLD-L1-01`, `CLD-L2-01`, `CLD-L2-02`, `CLD-L3-01`, `CLD-L4-01` | Cloud |

### 4.2 Bảng Metadata chuẩn 20 khóa học

> Kiểm tra hợp lệ `CreateCourseDto` (**Đã triển khai**): Toàn bộ 20 mã khóa học `ONB-L1-01`..`CLD-L4-01` **khớp 100%** regex `^[A-Z0-9_-]{3,40}$`.

| STT | Mã khóa (`code`) | Mảng | Cấp | Tên khóa học (`title`) | `skillName` đề xuất | Giờ ước tính (`estimatedHours`) | Vị trí Quiz | Owner |
|---:|---|---|:-:|---|---|---:|---|---|
| 1 | `ONB-L1-01` | Onboarding | L1 | Văn hóa, Nội quy & An toàn thông tin (ISMS) | Onboarding | 3 | Cuối khóa (10) | Đức Huy |
| 2 | `ONB-L1-02` | Onboarding | L1 | Công cụ nội bộ & Chuẩn hóa môi trường Dev | Onboarding | 4 | Cuối HP (5+5) | Đức Huy |
| 3 | `ONB-L2-01` | Onboarding | L2 | Quy trình Agile/Scrum, GitFlow & Giao tiếp kỹ thuật | Onboarding | 4 | Cuối HP (5+5) | Đức Huy |
| 4 | `ONB-L3-01` | Onboarding | L3 | Clean Code, Code Review & Technical Spec | Onboarding | 4 | Cuối khóa (10) | Đức Huy |
| 5 | `ONB-L4-01` | Onboarding | L4 | Quản trị đội nhóm kỹ thuật, Tech Debt & Tuyển dụng | Onboarding | 5 | Cuối khóa (10) | Đức Huy |
| 6 | `JAV-L1-01` | Java | L1 | Java Core, OOP & Modern Java (17+) | Java Backend | 6 | Cuối HP (5+5) | Ngọc Trâm |
| 7 | `JAV-L2-01` | Java | L2 | SQL, Spring Data JPA & RESTful API | Java Backend | 8 | Cuối HP (5+5) | Ngọc Trâm |
| 8 | `JAV-L2-02` | Java | L2 | Spring Security, JWT & Unit Testing | Java Backend | 6 | Cuối HP (5+5) | Ngọc Trâm |
| 9 | `JAV-L3-01` | Java | L3 | Java Concurrency, JVM Tuning & Performance | Java Backend | 6 | Cuối khóa (10) | Ngọc Trâm |
| 10 | `JAV-L4-01` | Java | L4 | Kiến trúc Microservices & Hệ thống phân tán | Java Backend | 8 | Cuối khóa (10) | Ngọc Trâm |
| 11 | `REA-L1-01` | React | L1 | React Fundamentals | React Frontend | 5 | Cuối khóa (10) | Thanh Trọng |
| 12 | `REA-L2-01` | React | L2 | React Hooks, Routing & Tích hợp API | React Frontend | 6 | Cuối HP (5+5) | Thanh Trọng |
| 13 | `REA-L2-02` | React | L2 | TypeScript, State Management & Testing | React Frontend | 6 | Cuối khóa (10) | Thanh Trọng |
| 14 | `REA-L3-01` | React | L3 | Tối ưu hiệu năng React & Core Web Vitals | React Frontend | 5 | Cuối khóa (10) | Thanh Trọng |
| 15 | `REA-L4-01` | React | L4 | Kiến trúc Frontend quy mô lớn | React Frontend | 6 | Cuối khóa (10) | Thanh Trọng |
| 16 | `CLD-L1-01` | Cloud | L1 | Nhập môn Cloud Computing & Linux cơ bản | Cloud & DevOps | 5 | Cuối khóa (10) | Minh Tân |
| 17 | `CLD-L2-01` | Cloud | L2 | Docker hóa ứng dụng & CI/CD cơ bản | Cloud & DevOps | 6 | Cuối khóa (10) | Minh Tân |
| 18 | `CLD-L2-02` | Cloud | L2 | Dịch vụ cốt lõi trên Cloud (AWS/GCP) | Cloud & DevOps | 6 | Cuối khóa (10) | Minh Tân |
| 19 | `CLD-L3-01` | Cloud | L3 | Kubernetes & Infrastructure as Code | Cloud & DevOps | 8 | Cuối HP (5+5) | Minh Tân |
| 20 | `CLD-L4-01` | Cloud | L4 | Cloud Architecture, Security & FinOps | Cloud & DevOps | 8 | Cuối HP (5+5) | Minh Tân |

### 4.3 Bảng Metadata 13 Lộ trình học tập & Lưu ý tương thích HRM / Validator

> **Kiểm tra hợp lệ mã nguồn (`Đã triển khai`):**
> 1. **`CreateLearningPathDto.code`:** Bắt buộc **chữ thường** (`^[a-z0-9_-]{3,60}$`) → Chuẩn hóa `LP-INT-01` → `lp-int-01` ... `lp-led-02`.
> 2. **`validatePathStructure` (`path-structure.validator.ts`):** Yêu cầu mọi khóa học trong lộ trình đã xuất bản và **học phần cuối cùng của lộ trình có bài Quiz đã xuất bản**. Vì **20/20 khóa học đều có Quiz ở HP2**, toàn bộ 13 lộ trình đều thỏa điều kiện kiểm định 100%!
> 3. **Cơ chế tự gán lộ trình của `HrmService` & `EnrollmentsService`:** Khi đồng bộ HRM nhân sự mới theo `PositionLevel`, hệ thống chọn lộ trình đầu tiên theo `orderBy: [{ isMandatory: 'desc' }, { createdAt: 'asc' }]`. Do đó, **5 lộ trình chuẩn cho nhân sự mới** của 5 vị trí được đặt `isMandatory = true` và tạo đầu tiên; 8 lộ trình chuyên sâu/nội bộ còn lại đặt `isMandatory = false` (HR gán thủ công theo đúng nhu cầu).

| Mã DB (`code`) | `targetPosition` | Tiêu đề lộ trình (`title`) | `isMandatory` | `estimatedDays` | Danh sách khóa học (`stepOrder` 1 → 4) |
|---|---|---|:---:|---:|---|
| `lp-int-01` | `INTERN` | Lộ trình Onboarding Thực tập sinh (Intern) | **true** *(Mặc định HRM)* | 21 | `ONB-L1-01` → `ONB-L1-02` → `ONB-L2-01` |
| `lp-frs-01` | `FRESHER` | Lộ trình Onboarding 30 ngày — Fresher Java Backend | **true** *(Mặc định HRM)* | 30 | `ONB-L1-01` → `ONB-L2-01` → `JAV-L1-01` → `JAV-L2-01` |
| `lp-frs-02` | `FRESHER` | Lộ trình Onboarding 30 ngày — Fresher React Frontend | false | 30 | `ONB-L1-01` → `ONB-L2-01` → `REA-L1-01` → `REA-L2-01` |
| `lp-frs-03` | `FRESHER` | Lộ trình Onboarding 30 ngày — Fresher Cloud / DevOps | false | 30 | `ONB-L1-01` → `ONB-L2-01` → `CLD-L1-01` → `CLD-L2-01` |
| `lp-frs-04` | `FRESHER` | Lộ trình Nâng bậc Nội bộ — Intern lên Fresher Java | false | 30 | `JAV-L1-01` → `JAV-L2-01` → `JAV-L2-02` → `CLD-L1-01` |
| `lp-jun-01` | `JUNIOR` | Lộ trình Hội nhập Junior Java Backend | **true** *(Mặc định HRM)* | 30 | `ONB-L1-01` → `ONB-L2-01` → `JAV-L2-02` → `CLD-L2-01` |
| `lp-jun-02` | `JUNIOR` | Lộ trình Hội nhập Junior React Frontend | false | 30 | `ONB-L1-01` → `ONB-L2-01` → `REA-L2-02` → `CLD-L2-01` |
| `lp-jun-03` | `JUNIOR` | Lộ trình Nâng bậc Nội bộ — Fresher Java lên Junior | false | 30 | `JAV-L2-02` → `CLD-L2-01` → `CLD-L2-02` → `REA-L1-01` |
| `lp-sen-01` | `SENIOR` | Lộ trình Hội nhập Senior Java Engineer | **true** *(Mặc định HRM)* | 30 | `ONB-L1-01` → `ONB-L3-01` → `JAV-L3-01` → `CLD-L3-01` |
| `lp-sen-02` | `SENIOR` | Lộ trình Hội nhập Senior React Engineer | false | 30 | `ONB-L1-01` → `ONB-L3-01` → `REA-L3-01` → `CLD-L2-01` |
| `lp-sen-03` | `SENIOR` | Lộ trình Nâng bậc Nội bộ — Junior lên Senior Java | false | 30 | `ONB-L3-01` → `JAV-L3-01` → `CLD-L2-02` → `CLD-L3-01` |
| `lp-led-01` | `LEAD` | Lộ trình Hội nhập Tech Lead / Architect | **true** *(Mặc định HRM)* | 30 | `ONB-L1-01` → `ONB-L4-01` → `JAV-L4-01` → `CLD-L4-01` |
| `lp-led-02` | `LEAD` | Lộ trình Nâng bậc Nội bộ — Senior lên Tech Lead | false | 30 | `ONB-L4-01` → `JAV-L4-01` → `REA-L4-01` → `CLD-L4-01` |

---

## 5. Danh Mục Chi Tiết 92 Hạng Mục Theo Từng Thành Viên (Actionable Backlog)

Mỗi thành viên chỉ cần bám đúng bảng công việc của mình dưới đây và đặt tên tệp **chính xác từng ký tự** (ASCII không dấu, không khoảng trắng) để Backend đọc tự động không cần sửa tay.

### 5.1 GÓI 1 — Mảng Onboarding (Phụ trách: Đức Huy `SV01` | Đã hoàn thiện 5/5 khóa tại PR #98: 24 mục, 7 đề × 15 câu = 105 câu Quiz)

Thư mục gốc: `backend/prisma/content-bank/01-onboarding/<MA-KHOA-HOC>/`

| STT Excel | Mã khóa | HP | Tên học phần | Định dạng | Tên bài giảng / Quiz | Số câu | Tên tệp bàn giao chuẩn |
|---:|---|---|---|:-:|---|---:|---|
| 1 | `ONB-L1-01` | HP1 | Giới thiệu công ty & Văn hóa làm việc | YouTube | Video chào mừng từ Ban Giám đốc & Tổng quan hệ sinh thái sản phẩm | 0 | `HP1_01_chao-mung-he-sinh-thai.txt` |
| 2 | `ONB-L1-01` | HP1 | Giới thiệu công ty & Văn hóa làm việc | PDF | Sổ tay nhân viên (Employee Handbook) & Sơ đồ tổ chức | 0 | `HP1_02_so-tay-nhan-vien-so-do-to-chuc.pdf` |
| 3 | `ONB-L1-01` | HP2 | Nội quy lao động & Bảo mật thông tin (ISMS) | MD | Quy định chấm công, nghỉ phép, bảo mật mã nguồn và thiết bị công ty | 0 | `HP2_01_noi-quy-lao-dong-bao-mat-isms.md` |
| 4 | `ONB-L1-01` | HP2 | Nội quy lao động & Bảo mật thông tin (ISMS) | Quiz | Quiz cuối khóa: Văn hóa & An toàn thông tin | 10 | `HP2_quiz_ONB-L1-01.xlsx` |
| 5 | `ONB-L1-02` | HP1 | Hệ thống giao tiếp & Quản lý công việc | MD | Hướng dẫn cấu hình Email, Slack/Teams và VPN nội bộ | 0 | `HP1_01_cau-hinh-email-slack-vpn.md` |
| 6 | `ONB-L1-02` | HP1 | Hệ thống giao tiếp & Quản lý công việc | YouTube | Demo tạo ticket, log work và cập nhật trạng thái trên Jira/Confluence | 0 | `HP1_02_demo-jira-confluence.txt` |
| 7 | `ONB-L1-02` | HP1 | Hệ thống giao tiếp & Quản lý công việc | Quiz | Quiz Học phần 1: Công cụ giao tiếp & Jira | 5 | `HP1_quiz_ONB-L1-02.xlsx` |
| 8 | `ONB-L1-02` | HP2 | Chuẩn hóa môi trường lập trình (Dev Setup) | PDF | Tài liệu cài đặt IDE, SSH Key và phân quyền GitLab/GitHub tổ chức | 0 | `HP2_01_cai-dat-ide-ssh-git.pdf` |
| 9 | `ONB-L1-02` | HP2 | Chuẩn hóa môi trường lập trình (Dev Setup) | MD | Checklist kiểm tra môi trường trước khi nhận task đầu tiên | 0 | `HP2_02_checklist-moi-truong-dev.md` |
| 10 | `ONB-L1-02` | HP2 | Chuẩn hóa môi trường lập trình (Dev Setup) | Quiz | Quiz Học phần 2: Môi trường Dev | 5 | `HP2_quiz_ONB-L1-02.xlsx` |
| 11 | `ONB-L2-01` | HP1 | Vận hành Agile/Scrum & GitFlow công ty | YouTube | Một Sprint 2 tuần tại công ty diễn ra như thế nào? | 0 | `HP1_01_sprint-2-tuan-agile.txt` |
| 12 | `ONB-L2-01` | HP1 | Vận hành Agile/Scrum & GitFlow công ty | MD | Quy ước đặt tên branch, Conventional Commits & Template Pull Request | 0 | `HP1_02_gitflow-conventional-commits-pr.md` |
| 13 | `ONB-L2-01` | HP1 | Vận hành Agile/Scrum & GitFlow công ty | Quiz | Quiz Học phần 1: Agile/Scrum & GitFlow | 5 | `HP1_quiz_ONB-L2-01.xlsx` |
| 14 | `ONB-L2-01` | HP2 | Giao tiếp kỹ thuật, Báo cáo & Đọc tài liệu | PDF | Hướng dẫn đọc SRS/User Story, viết Bug Report & mẫu Daily Report | 0 | `HP2_01_doc-srs-bug-report-daily-report.pdf` |
| 15 | `ONB-L2-01` | HP2 | Giao tiếp kỹ thuật, Báo cáo & Đọc tài liệu | YouTube | Tình huống thực tế: Cách đặt câu hỏi & xử lý khi gặp blocker | 0 | `HP2_02_dat-cau-hoi-xu-ly-blocker.txt` |
| 16 | `ONB-L2-01` | HP2 | Giao tiếp kỹ thuật, Báo cáo & Đọc tài liệu | Quiz | Quiz Học phần 2: Giao tiếp & Đọc tài liệu | 5 | `HP2_quiz_ONB-L2-01.xlsx` |
| 17 | `ONB-L3-01` | HP1 | Clean Code, SonarQube & Văn hóa Code Review | PDF | Bộ quy tắc Coding Convention nội bộ & Checklist Code Review | 0 | `HP1_01_coding-convention-code-review.pdf` |
| 18 | `ONB-L3-01` | HP1 | Clean Code, SonarQube & Văn hóa Code Review | MD | Cách đọc báo cáo SonarQube & nghệ thuật góp ý xây dựng (Constructive Feedback) | 0 | `HP1_02_sonarqube-constructive-feedback.md` |
| 19 | `ONB-L3-01` | HP2 | Viết Technical Spec & Mentoring | YouTube | Cách viết tài liệu thiết kế RFC/ADR và hướng dẫn nhân sự cấp dưới | 0 | `HP2_01_viet-rfc-adr-mentoring.txt` |
| 20 | `ONB-L3-01` | HP2 | Viết Technical Spec & Mentoring | Quiz | Quiz cuối khóa: Clean Code, Review & Tech Spec | 10 | `HP2_quiz_ONB-L3-01.xlsx` |
| 21 | `ONB-L4-01` | HP1 | Technical Leadership & Quản lý nợ kỹ thuật | PDF | Khung đánh giá năng lực (Competency Matrix) nội bộ | 0 | `HP1_01_khung-nang-luc-competency-matrix.pdf` |
| 22 | `ONB-L4-01` | HP1 | Technical Leadership & Quản lý nợ kỹ thuật | MD | Phương pháp định lượng & thương lượng xử lý Tech Debt với Product/Business | 0 | `HP1_02_dinh-luong-xu-ly-tech-debt.md` |
| 23 | `ONB-L4-01` | HP2 | Kỹ năng phỏng vấn & Đánh giá ứng viên | YouTube | Thiết kế bài test kỹ thuật và phỏng vấn đánh giá ứng viên | 0 | `HP2_01_thiet-ke-test-phong-van-ung-vien.txt` |
| 24 | `ONB-L4-01` | HP2 | Kỹ năng phỏng vấn & Đánh giá ứng viên | Quiz | Quiz cuối khóa: Quản trị kỹ thuật & Tuyển dụng | 10 | `HP2_quiz_ONB-L4-01.xlsx` |

---

### 5.2 GÓI 2 — Mảng Java (Phụ trách: Ngọc Trâm `SV04` | Đã hoàn thiện 5/5 khóa tại PR #103 & #108: 25 mục, 8 đề × 15 câu = 120 câu Quiz; bảng dưới ghi định mức kế hoạch gốc)

Thư mục gốc: `backend/prisma/content-bank/02-java/<MA-KHOA-HOC>/`

| STT Excel | Mã khóa | HP | Tên học phần | Định dạng | Tên bài giảng / Quiz | Số câu | Tên tệp bàn giao chuẩn |
|---:|---|---|---|:-:|---|---:|---|
| 25 | `JAV-L1-01` | HP1 | OOP, SOLID & Modern Java (Java 17+) | YouTube | Áp dụng 4 tính chất OOP và nguyên lý SOLID trong dự án thực tế | 0 | `HP1_01_oop-solid-thuc-te.txt` |
| 26 | `JAV-L1-01` | HP1 | OOP, SOLID & Modern Java (Java 17+) | MD | Ghi chú thực hành Record, Optional, Stream API và Lambda Expression | 0 | `HP1_02_modern-java-record-optional-stream.md` |
| 27 | `JAV-L1-01` | HP1 | OOP, SOLID & Modern Java (Java 17+) | Quiz | Quiz Học phần 1: OOP & Modern Java | 5 | `HP1_quiz_JAV-L1-01.xlsx` |
| 28 | `JAV-L1-01` | HP2 | Collections Framework & Exception Handling | PDF | Sơ đồ Java Collections & So sánh hiệu năng List, Set, Map | 0 | `HP2_01_so-do-java-collections-hieu-nang.pdf` |
| 29 | `JAV-L1-01` | HP2 | Collections Framework & Exception Handling | MD | Quy chuẩn xử lý try-catch và thiết kế Custom Exception trong dự án | 0 | `HP2_02_try-catch-custom-exception.md` |
| 30 | `JAV-L1-01` | HP2 | Collections Framework & Exception Handling | Quiz | Quiz Học phần 2: Collections & Exception | 5 | `HP2_quiz_JAV-L1-01.xlsx` |
| 31 | `JAV-L2-01` | HP1 | Thiết kế CSDL (SQL) & Spring Data JPA | YouTube | Các loại JOIN, Index cơ bản, Execution Plan & xử lý N+1 Query | 0 | `HP1_01_sql-join-index-n-plus-1.txt` |
| 32 | `JAV-L2-01` | HP1 | Thiết kế CSDL (SQL) & Spring Data JPA | MD | Mapping Entity, Transaction Management (@Transactional) & Pagination | 0 | `HP1_02_jpa-entity-transactional-pagination.md` |
| 33 | `JAV-L2-01` | HP1 | Thiết kế CSDL (SQL) & Spring Data JPA | Quiz | Quiz Học phần 1: SQL & Spring Data JPA | 5 | `HP1_quiz_JAV-L2-01.xlsx` |
| 34 | `JAV-L2-01` | HP2 | Xây dựng RESTful API chuẩn với Spring Boot | PDF | Quy chuẩn cấu trúc JSON Response, HTTP Status & tài liệu OpenAPI/Swagger | 0 | `HP2_01_chuan-rest-json-http-swagger.pdf` |
| 35 | `JAV-L2-01` | HP2 | Xây dựng RESTful API chuẩn với Spring Boot | MD | Kiến trúc Controller–Service–Repository, DTO/MapStruct & Global Exception | 0 | `HP2_02_layered-architecture-dto-exception.md` |
| 36 | `JAV-L2-01` | HP2 | Xây dựng RESTful API chuẩn với Spring Boot | Quiz | Quiz Học phần 2: RESTful API với Spring Boot | 5 | `HP2_quiz_JAV-L2-01.xlsx` |
| 37 | `JAV-L2-02` | HP1 | Spring Security & Xác thực JWT | YouTube | Kiến trúc Filter Chain trong Spring Security | 0 | `HP1_01_spring-security-filter-chain.txt` |
| 38 | `JAV-L2-02` | HP1 | Spring Security & Xác thực JWT | PDF | Sơ đồ luồng Access Token, Refresh Token và phân quyền RBAC | 0 | `HP1_02_so-do-jwt-refresh-token-rbac.pdf` |
| 39 | `JAV-L2-02` | HP1 | Spring Security & Xác thực JWT | Quiz | Quiz Học phần 1: Spring Security & JWT | 5 | `HP1_quiz_JAV-L2-02.xlsx` |
| 40 | `JAV-L2-02` | HP2 | Unit Testing với JUnit 5 & Mockito | MD | Nguyên lý AAA (Arrange–Act–Assert), Mocking tầng Service & Code Coverage | 0 | `HP2_01_junit5-mockito-aaa-coverage.md` |
| 41 | `JAV-L2-02` | HP2 | Unit Testing với JUnit 5 & Mockito | Quiz | Quiz Học phần 2: Unit Testing Java | 5 | `HP2_quiz_JAV-L2-02.xlsx` |
| 42 | `JAV-L3-01` | HP1 | Đa luồng & Xử lý bất đồng bộ (Concurrency) | YouTube | CompletableFuture, ThreadPoolExecutor và Virtual Threads | 0 | `HP1_01_completablefuture-virtual-threads.txt` |
| 43 | `JAV-L3-01` | HP1 | Đa luồng & Xử lý bất đồng bộ (Concurrency) | MD | Phân tích Deadlock, Race Condition và Concurrent Collections | 0 | `HP1_02_deadlock-race-condition-concurrent.md` |
| 44 | `JAV-L3-01` | HP2 | JVM Internals & Performance Tuning | PDF | Hướng dẫn Garbage Collector & đọc Heap/Thread Dump bằng VisualVM | 0 | `HP2_01_jvm-gc-heap-thread-dump-visualvm.pdf` |
| 45 | `JAV-L3-01` | HP2 | JVM Internals & Performance Tuning | Quiz | Quiz cuối khóa: Concurrency & JVM Tuning | 10 | `HP2_quiz_JAV-L3-01.xlsx` |
| 46 | `JAV-L4-01` | HP1 | Giao tiếp bất đồng bộ & Event-Driven | YouTube | Thiết kế hệ thống chịu tải cao với Apache Kafka | 0 | `HP1_01_event-driven-apache-kafka.txt` |
| 47 | `JAV-L4-01` | HP1 | Giao tiếp bất đồng bộ & Event-Driven | MD | Áp dụng Saga Pattern và Outbox Pattern cho Distributed Transaction | 0 | `HP1_02_saga-outbox-distributed-transaction.md` |
| 48 | `JAV-L4-01` | HP2 | Resilience & Observability hệ thống phân tán | PDF | Tài liệu chuẩn về Circuit Breaker & Distributed Tracing (OpenTelemetry) | 0 | `HP2_01_circuit-breaker-opentelemetry.pdf` |
| 49 | `JAV-L4-01` | HP2 | Resilience & Observability hệ thống phân tán | Quiz | Quiz cuối khóa: Kiến trúc Microservices | 10 | `HP2_quiz_JAV-L4-01.xlsx` |

---

### 5.3 GÓI 3 — Mảng React (Phụ trách: Thanh Trọng `SV03` | Đã hoàn thiện 5/5 khóa tại PR #104: 21 mục, 6 đề = 50 câu Quiz)

Thư mục gốc: `backend/prisma/content-bank/03-react/<MA-KHOA-HOC>/`

| STT Excel | Mã khóa | HP | Tên học phần | Định dạng | Tên bài giảng / Quiz | Số câu | Tên tệp bàn giao chuẩn |
|---:|---|---|---|:-:|---|---:|---|
| 50 | `REA-L1-01` | HP1 | JSX, Components & Props | YouTube | Cách React hoạt động với Virtual DOM và luồng dữ liệu một chiều | 0 | `HP1_01_virtual-dom-unidirectional-flow.txt` |
| 51 | `REA-L1-01` | HP1 | JSX, Components & Props | MD | Hướng dẫn khởi tạo dự án chuẩn công ty với Vite + React | 0 | `HP1_02_khoi-tao-du-an-vite-react.md` |
| 52 | `REA-L1-01` | HP2 | State, Event Handling & Form cơ bản | PDF | Cheatsheet quản lý State, Synthetic Events và Controlled Components | 0 | `HP2_01_cheatsheet-state-events-form.pdf` |
| 53 | `REA-L1-01` | HP2 | State, Event Handling & Form cơ bản | Quiz | Quiz cuối khóa: React Fundamentals | 10 | `HP2_quiz_REA-L1-01.xlsx` |
| 54 | `REA-L2-01` | HP1 | Làm chủ React Hooks & Custom Hooks | YouTube | Những lỗi thường gặp với useEffect và tư duy tách Custom Hook | 0 | `HP1_01_useeffect-pitfalls-custom-hooks.txt` |
| 55 | `REA-L2-01` | HP1 | Làm chủ React Hooks & Custom Hooks | MD | Mẫu Custom Hook gọi API tái sử dụng kèm trạng thái Loading/Error | 0 | `HP1_02_custom-hook-api-loading-error.md` |
| 56 | `REA-L2-01` | HP1 | Làm chủ React Hooks & Custom Hooks | Quiz | Quiz Học phần 1: React Hooks | 5 | `HP1_quiz_REA-L2-01.xlsx` |
| 57 | `REA-L2-01` | HP2 | React Router & Tích hợp API bằng Axios | PDF | Tài liệu chuẩn hóa Axios Interceptors, Protected Routes & Refresh Token | 0 | `HP2_01_axios-interceptors-protected-routes.pdf` |
| 58 | `REA-L2-01` | HP2 | React Router & Tích hợp API bằng Axios | Quiz | Quiz Học phần 2: Routing & API | 5 | `HP2_quiz_REA-L2-01.xlsx` |
| 59 | `REA-L2-02` | HP1 | TypeScript cho React Developer | MD | Generic Types, Utility Types và Typing cho Props/Events/API Response | 0 | `HP1_01_typescript-generics-utility-react.md` |
| 60 | `REA-L2-02` | HP2 | Quản lý State phức tạp & Frontend Testing | YouTube | Phân biệt Server State (TanStack Query) và Client State (Redux Toolkit/Zustand) | 0 | `HP2_01_server-state-vs-client-state.txt` |
| 61 | `REA-L2-02` | HP2 | Quản lý State phức tạp & Frontend Testing | PDF | Kiến trúc tổ chức State & hướng dẫn test component với React Testing Library | 0 | `HP2_02_state-architecture-rtl-testing.pdf` |
| 62 | `REA-L2-02` | HP2 | Quản lý State phức tạp & Frontend Testing | Quiz | Quiz cuối khóa: TypeScript, State & Testing | 10 | `HP2_quiz_REA-L2-02.xlsx` |
| 63 | `REA-L3-01` | HP1 | Rendering Optimization & Profiling | YouTube | Profiling với React DevTools và cơ chế Reconciliation | 0 | `HP1_01_react-devtools-reconciliation.txt` |
| 64 | `REA-L3-01` | HP1 | Rendering Optimization & Profiling | MD | Khi nào nên và không nên dùng useMemo, useCallback, React.memo | 0 | `HP1_02_usememo-usecallback-react-memo.md` |
| 65 | `REA-L3-01` | HP2 | Bundle Size, Caching & Core Web Vitals | PDF | Kỹ thuật Code Splitting, Lazy Loading & tối ưu chỉ số LCP, INP, CLS | 0 | `HP2_01_code-splitting-core-web-vitals.pdf` |
| 66 | `REA-L3-01` | HP2 | Bundle Size, Caching & Core Web Vitals | Quiz | Quiz cuối khóa: React Performance | 10 | `HP2_quiz_REA-L3-01.xlsx` |
| 67 | `REA-L4-01` | HP1 | Monorepo & Design System dùng chung | MD | Xây dựng thư viện UI nội bộ và quản lý đa dự án với Turborepo/Nx | 0 | `HP1_01_monorepo-design-system-turborepo.md` |
| 68 | `REA-L4-01` | HP2 | Micro-frontends & Bảo mật Frontend | YouTube | Module Federation và bài toán chia nhỏ team Frontend độc lập | 0 | `HP2_01_module-federation-microfrontends.txt` |
| 69 | `REA-L4-01` | HP2 | Micro-frontends & Bảo mật Frontend | PDF | Checklist phòng chống XSS, CSRF, CSP và kiểm soát bảo mật Dependency | 0 | `HP2_02_frontend-security-xss-csrf-csp.pdf` |
| 70 | `REA-L4-01` | HP2 | Micro-frontends & Bảo mật Frontend | Quiz | Quiz cuối khóa: Kiến trúc Frontend quy mô lớn | 10 | `HP2_quiz_REA-L4-01.xlsx` |

---

### 5.4 GÓI 4 — Mảng Cloud (Phụ trách: Minh Tân `SV05` | Đã hoàn thiện 5/5 khóa tại PR #99: 22 mục, 7 đề × 15 câu = 105 câu Quiz)

Thư mục gốc: `backend/prisma/content-bank/04-cloud/<MA-KHOA-HOC>/`

| STT Excel | Mã khóa | HP | Tên học phần | Định dạng | Tên bài giảng / Quiz | Số câu | Tên tệp bàn giao chuẩn |
|---:|---|---|---|:-:|---|---:|---|
| 71 | `CLD-L1-01` | HP1 | Tổng quan Điện toán đám mây | YouTube | Phân biệt IaaS, PaaS, SaaS và mô hình Shared Responsibility | 0 | `HP1_01_iaas-paas-saas-shared-responsibility.txt` |
| 72 | `CLD-L1-01` | HP1 | Tổng quan Điện toán đám mây | PDF | Bản đồ các dịch vụ Cloud và môi trường (Dev/Staging/Prod) công ty đang dùng | 0 | `HP1_02_ban-do-cloud-dev-staging-prod.pdf` |
| 73 | `CLD-L1-01` | HP2 | Lệnh Linux thiết yếu cho Developer | MD | 20 lệnh Terminal bắt buộc (ls, grep, chmod, ssh, tail, journalctl, curl...) | 0 | `HP2_01_20-lenh-linux-thiet-yeu.md` |
| 74 | `CLD-L1-01` | HP2 | Lệnh Linux thiết yếu cho Developer | Quiz | Quiz cuối khóa: Cloud & Linux cơ bản | 10 | `HP2_quiz_CLD-L1-01.xlsx` |
| 75 | `CLD-L2-01` | HP1 | Container & Multi-stage Dockerfile | YouTube | Docker vs. Virtual Machine và cơ chế tối ưu Layer Caching | 0 | `HP1_01_docker-vs-vm-layer-caching.txt` |
| 76 | `CLD-L2-01` | HP1 | Container & Multi-stage Dockerfile | MD | Viết Multi-stage Dockerfile chuẩn cho ứng dụng Java và React | 0 | `HP1_02_multi-stage-dockerfile-java-react.md` |
| 77 | `CLD-L2-01` | HP2 | Docker Compose & Pipeline CI/CD cơ bản | PDF | Mẫu cấu hình GitHub Actions / GitLab CI tự động build, test & deploy môi trường Dev | 0 | `HP2_01_cicd-github-actions-gitlab-ci.pdf` |
| 78 | `CLD-L2-01` | HP2 | Docker Compose & Pipeline CI/CD cơ bản | Quiz | Quiz cuối khóa: Docker & CI/CD cơ bản | 10 | `HP2_quiz_CLD-L2-01.xlsx` |
| 79 | `CLD-L2-02` | HP1 | Compute, Storage & Networking trên Cloud | YouTube | Tổng quan VPC, Public/Private Subnet, Security Group và Load Balancer | 0 | `HP1_01_vpc-subnet-sg-load-balancer.txt` |
| 80 | `CLD-L2-02` | HP1 | Compute, Storage & Networking trên Cloud | PDF | Hướng dẫn lưu trữ và phân quyền file an toàn trên S3 / Cloud Storage | 0 | `HP1_02_s3-cloud-storage-phan-quyen.pdf` |
| 81 | `CLD-L2-02` | HP2 | Managed Database & Centralized Logging | MD | Tra cứu log, lọc lỗi và theo dõi sự cố trên CloudWatch / Cloud Logging | 0 | `HP2_01_cloudwatch-cloud-logging-debug.md` |
| 82 | `CLD-L2-02` | HP2 | Managed Database & Centralized Logging | Quiz | Quiz cuối khóa: Dịch vụ cốt lõi AWS/GCP | 10 | `HP2_quiz_CLD-L2-02.xlsx` |
| 83 | `CLD-L3-01` | HP1 | Triển khai & Vận hành Kubernetes (K8s) | YouTube | Kiến trúc K8s: Pod, Deployment, Service, Ingress và ConfigMap/Secret | 0 | `HP1_01_kien-truc-k8s-co-ban.txt` |
| 84 | `CLD-L3-01` | HP1 | Triển khai & Vận hành Kubernetes (K8s) | MD | Cấu hình Autoscaling (HPA), Resource Limits và Liveness/Readiness Probes | 0 | `HP1_02_k8s-hpa-limits-probes.md` |
| 85 | `CLD-L3-01` | HP1 | Triển khai & Vận hành Kubernetes (K8s) | Quiz | Quiz Học phần 1: Kubernetes | 5 | `HP1_quiz_CLD-L3-01.xlsx` |
| 86 | `CLD-L3-01` | HP2 | Infrastructure as Code với Terraform | PDF | Cấu trúc Terraform Modules, quản lý Remote State và quy trình Plan/Apply | 0 | `HP2_01_terraform-modules-remote-state.pdf` |
| 87 | `CLD-L3-01` | HP2 | Infrastructure as Code với Terraform | Quiz | Quiz Học phần 2: Terraform & IaC | 5 | `HP2_quiz_CLD-L3-01.xlsx` |
| 88 | `CLD-L4-01` | HP1 | High Availability & Disaster Recovery | PDF | Chiến lược Multi-AZ/Multi-Region, Backup tự động và RTO/RPO | 0 | `HP1_01_ha-dr-multi-az-rto-rpo.pdf` |
| 89 | `CLD-L4-01` | HP1 | High Availability & Disaster Recovery | Quiz | Quiz Học phần 1: Cloud Architecture & DR | 5 | `HP1_quiz_CLD-L4-01.xlsx` |
| 90 | `CLD-L4-01` | HP2 | Bảo mật IAM/Zero Trust & FinOps | MD | Áp dụng nguyên tắc Least Privilege trong IAM, KMS và Secret Management | 0 | `HP2_01_iam-least-privilege-kms-secrets.md` |
| 91 | `CLD-L4-01` | HP2 | Bảo mật IAM/Zero Trust & FinOps | YouTube | Kiểm soát hóa đơn Cloud, tối ưu Reserved/Spot Instances & cảnh báo ngân sách | 0 | `HP2_02_finops-reserved-spot-budget.txt` |
| 92 | `CLD-L4-01` | HP2 | Bảo mật IAM/Zero Trust & FinOps | Quiz | Quiz Học phần 2: Cloud Security & FinOps | 5 | `HP2_quiz_CLD-L4-01.xlsx` |

---

## 6. Cấu Trúc Thư Mục Bàn Giao & Giao Thức Nạp Cho Backend (`Quang Hưng`)

### 6.1 Cây thư mục bàn giao chuẩn (`backend/prisma/content-bank/`)

Tất cả thành viên nộp bài theo **1 cấu trúc cây thư mục duy nhất** đặt tại **`backend/prisma/content-bank/`** (qua nhánh Git `docs/content-bank-<ten>`). Lý do kỹ thuật (**Đã xác minh tại `backend/Dockerfile`**): `backend/Dockerfile` build từ `./backend` và đã có sẵn lệnh `COPY --from=builder /app/prisma ./prisma` vào image `runner`, nên đặt trong `backend/prisma/content-bank/` sẽ tự động khớp **100% với CI và CD Azure VM** mà không cần sửa Dockerfile hay copy tay file lên server:

```text
backend/prisma/content-bank/
├── 00-master-metadata/
│   ├── LMS_Content_Master.xlsx       # Bảng tổng hợp 20 khóa + 40 HP + 92 mục (kèm URL YouTube, tên file, durationMinutes, description) + 13 lộ trình
│   └── mau-nhap-cau-hoi-quiz.xlsx    # Tệp mẫu tải từ GET /api/v1/quizzes/questions-template
├── 01-onboarding/                    # Đức Huy (SV01)
│   ├── ONB-L1-01/
│   │   ├── HP1_01_chao-mung-he-sinh-thai.txt
│   │   ├── HP1_02_so-tay-nhan-vien-so-do-to-chuc.pdf
│   │   ├── HP2_01_noi-quy-lao-dong-bao-mat-isms.md
│   │   └── HP2_quiz_ONB-L1-01.xlsx
│   ├── ONB-L1-02/ ...
│   ├── ONB-L2-01/ ...
│   ├── ONB-L3-01/ ...
│   └── ONB-L4-01/ ...
├── 02-java/                          # Ngọc Trâm (SV04)
│   ├── JAV-L1-01/ ...
│   └── ...
├── 03-react/                         # Thanh Trọng (SV03)
│   ├── REA-L1-01/ ...
│   └── ...
└── 04-cloud/                         # Minh Tân (SV05)
    ├── CLD-L1-01/ ...
    └── ...
```

### 6.2 Hướng dẫn & Lưu ý kỹ thuật khi Backend (`Quang Hưng`) nạp dữ liệu

Để dữ liệu thật **bền vững qua mọi lần reset DB Staging / CD Azure VM** (`.github/workflows/cd.yml`) và **không phá vỡ kiểm thử tự động**, khuyến nghị áp dụng **Phương án Nạp Tự động Idempotent** kết hợp **Smoke Test UI**:

1. **Cơ chế nạp đã triển khai (`backend/prisma/import-training-data.ts` — PR #115, #120, #121):**
   - Đọc trực tiếp `backend/prisma/content-bank/00-master-metadata/LMS_Content_Master.xlsx` và 4 thư mục mảng (tách riêng khỏi `seed.ts` vốn giữ lại cho bộ kiểm thử CI tự động):
     - **20 `Course` & 40 `Module`:** Tạo mới với `isPublished = true`. Phân bổ quyền sở hữu theo chốt `OQ-03`: **16–18 khóa cho `TR001` (`trainer@novatech.com`)** và **2–4 khóa cho `TR002` (`trainer2@novatech.com`)** để demo luôn cơ chế phân quyền RBAC giữa các Trainer (Trainer không sửa/xem nháp khóa của Trainer khác).
     - **21 bài `VIDEO`:** Đọc trực tiếp 1 dòng URL YouTube (`.trim()`) từ tệp `.txt` lưu vào `contentUrl` (`contentText = null`), lấy `durationMinutes` từ `LMS_Content_Master.xlsx`.
     - **23 bài `MARKDOWN`:** Đọc nội dung UTF-8 của file `.md` lưu vào `contentText`, gán `contentUrl = /api/v1/lessons/<lessonId>`.
     - **20 bài `PDF` (Chống phình ổ đĩa khi re-seed):** Copy file `.pdf` từ `backend/prisma/content-bank/` vào `UPLOAD_DIR` (`./backend/uploads/`) dùng **tên cố định theo mã bài hoặc theo checksum** (VD: `seed-<courseCode>-<slug>.pdf` hoặc `<sha256>.pdf`) thay vì sinh `randomUUID()` mới mỗi lần seed — đảm bảo re-seed nhiều lần sẽ ghi đè idempotent, **không tạo file rác làm phình ổ đĩa Azure VM**; đồng thời ghi đủ bản ghi vào bảng `files` (`SHA-256 checksum`, `sizeBytes`) và gắn `Lesson.fileId = file.id`, `Lesson.contentUrl = /api/v1/files/<file.id>`.
     - **28 `Quiz` & 380 `Question`:** Đọc 28 file `.xlsx` bằng `exceljs` dùng chung parser của `QuizService.importQuestionsFromExcel`, tạo `Quiz` (`passingScore = 70`, `maxAttempts = 3`, `timeLimitMin` theo metadata, `shuffleQuestions = true`, `isPublished = true`) và `Question` (có `explanation`, tự kế thừa `Course.skillName`; BR-03 dùng cơ chế fallback bài học của học phần đã chốt ở `DEC-QUIZ-04`).
     - **13 `LearningPath` & `PathCourse`:** Tạo đúng mã chữ thường `lp-int-01`..`lp-led-02`, đặt `isMandatory = true` cho 5 lộ trình mặc định của 5 cấp bậc (`lp-int-01`, `lp-frs-01`, `lp-jun-01`, `lp-sen-01`, `lp-led-01`) trước các lộ trình còn lại.
2. **Bảo toàn dữ liệu Demo, Dashboard & CI/E2E Tests (Đã xác minh trên CI & Azure Staging):**
   - Trên Staging Content Bank nạp **150 học viên thuộc 4 phòng ban** cộng các tài khoản quản trị (`admin@novatech.com`, `hr@novatech.com`, `trainer@novatech.com`, `fresher.java@novatech.com`, `huan.nguyen@novatech.com`...), `936` lượt thi và `363` điểm năng lực theo 4 kỹ năng chuẩn (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`); riêng CI tiếp tục dùng `seed.ts` (100 users) để chạy nhanh và ổn định.
   - **Đồng bộ CI (`OQ-04`):** `EnrollmentsService.ensureOnboardingPath` đã bổ sung tie-breaker fallback sang `lp-frs-01` (PR #121), trong khi `HrmService` (`DEFAULT_ONBOARDING_PATH_ID = 'path-onboarding-java-30days'`) và `env.validation.ts` (`ONBOARDING_PATH_CODE = 'path-fresher-java'`) giữ tương thích với bộ kiểm thử CI (`lms-e2e.spec.ts`). Toàn bộ **`279` Unit Tests + `27` API E2E + `26` UI Smoke Tests** đều PASS trên CI.
3. **Kích hoạt AI Tutor RAG sau khi nạp dữ liệu (Chống lỗi Rate Limit Gemini Free Tier trên Azure Japan East):**
   - Vì Key Gemini trên Azure Staging (`Japan East`) dùng gói **Free Tier**, gọi `POST /api/v1/ai/index/rebuild` một lúc cho toàn bộ **64 bài học** rất dễ dính lỗi `429 Too Many Requests`.
   - **Giải pháp bắt buộc:**
     - **Cách 1 (Khuyến nghị):** Bổ sung `delay` nhẹ (VD: `1.5–2 giây` giữa các bài hoặc retry backoff khi gặp `429`) trong `RagIngestionService.rebuildAllLessons`.
     - **Cách 2 (Vận hành ngay không cần sửa code):** Gọi `POST /api/v1/ai/index/rebuild` **theo từng `courseId`** (endpoint đã hỗ trợ sẵn `{ "courseId": "<id>" }`) chia thành từng đợt 4–5 khóa cách nhau 1 phút.
   - Gọi `POST /api/v1/ai/index/rebuild` theo từng `courseId` (hoặc thêm delay nhẹ) để lập chỉ mục toàn bộ **23 file MD + 20 file PDF** (phủ đủ 20/20 khóa học) vào bảng `document_chunks` (`pgvector 768` chiều).
   - Lưu ý: 21 bài `VIDEO` lưu bằng file `.txt` (`contentText = null`) sẽ được `RagIngestionService` tự động bỏ qua an toàn (`skippedEmptyLessons = 21`, `errors.length === 0`), còn 43 bài đọc MD/PDF được index đầy đủ cho AI Tutor.
4. **Kiểm chứng chức năng Import Excel trên UI trực tiếp khi Demo:**
   - Giữ sẵn 1 file Quiz `.xlsx` (ví dụ `HP2_quiz_ONB-L1-01.xlsx`) trong máy Demo để trình diễn tính năng `Tải mẫu Excel` → `Nhập câu hỏi từ Excel` trực tiếp trên màn hình Course Builder cho Hội đồng xem.

---

## 7. Lộ Trình Thực Hiện Chi Tiết (Kế Hoạch 5 Ngày Cuốn Chiếu)

> **Cập nhật hoàn tất (`31/12/2026`):** Toàn bộ kế hoạch 5 ngày bên dưới đã hoàn thành và **nạp thành công lên Azure Staging** (20/20 khóa, 92/92 mục, **380 câu hỏi Quiz**, 13 lộ trình, AI Tutor RAG `43/43` bài / `674` đoạn). Bảng bên dưới được lưu giữ làm nhật ký triển khai thực tế của nhóm.

| Mốc thời gian | Giai đoạn | Công việc trọng tâm | Người thực hiện | Đầu ra bắt buộc (Gate) |
|---|---|---|---|---|
| **Ngày 1 (Sáng)** | **Kick-off & Chốt chuẩn** | - Họp nhóm 15–30 phút chốt 5 câu hỏi mở (`OQ-01..05`).<br>- Tạo sẵn khung thư mục `content-bank/`, file `LMS_Content_Master.xlsx` và template 4 định dạng.<br>- Tải file `mau-nhap-cau-hoi-quiz.xlsx` chuẩn từ Backend. | Đức Huy, Quang Hưng & cả nhóm | Thống nhất Data Contract + Khung thư mục sẵn sàng |
| **Ngày 1 (Chiều)** | **Pilot 1 khóa học mẫu (`ONB-L1-01`)** | - **[Đã hoàn tất]** Đức Huy tạo trọn bộ 4 tệp thật của khóa mẫu **`ONB-L1-01`** tại `backend/prisma/content-bank/01-onboarding/ONB-L1-01/` + `00-master-metadata/LMS_Content_Master.xlsx`.<br>- **[Đã hoàn tất]** Quang Hưng chạy nạp End-to-End `ONB-L1-01` + AI RAG index và mở rộng toàn bộ 20 khóa.<br>- Thanh Trọng kiểm tra hiển thị cả 4 định dạng trên UI Phòng học. | Đức Huy, Quang Hưng, Thanh Trọng | **Đạt Gate Pilot End-to-End (5/5 tiêu chí)** |
| **Ngày 2** | **Sản xuất Đợt 1 (10 khóa L1–L2)** | - **Đức Huy:** `ONB-L1-02`, `ONB-L2-01` (12 mục).<br>- **Ngọc Trâm:** `JAV-L1-01`, `JAV-L2-01`, `JAV-L2-02` (17 mục).<br>- **Thanh Trọng:** `REA-L1-01`, `REA-L2-01` (9 mục).<br>- **Minh Tân:** `CLD-L1-01`, `CLD-L2-01`, `CLD-L2-02` (12 mục).<br>- **Quang Hưng:** Hoàn thiện Script Importer đọc `content-bank/`. | 4 thành viên làm content + Quang Hưng (BE) | Đạt `>= 50%` tổng khối lượng (`>= 10 khóa`) đẩy lên kho chung; Script Importer chạy xanh trên khóa Pilot |
| **Ngày 3** | **Sản xuất Đợt 2 (9 khóa L2–L4 còn lại)** | - **Đức Huy:** `ONB-L3-01`, `ONB-L4-01` (8 mục) + hoàn thiện `LMS_Content_Master.xlsx` (20 khóa + 13 lộ trình).<br>- **Ngọc Trâm:** `JAV-L3-01`, `JAV-L4-01` (8 mục).<br>- **Thanh Trọng:** `REA-L2-02`, `REA-L3-01`, `REA-L4-01` (12 mục).<br>- **Minh Tân:** `CLD-L3-01`, `CLD-L4-01` (10 mục). | 4 thành viên làm content | Hoàn thành **100% (20/20 khóa, 92/92 mục, 200/200 câu Quiz)** |
| **Ngày 4** | **Review chéo & QA Kỹ thuật File** | - **Review chéo nội dung & file theo cặp:**<br>  • Đức Huy kiểm tra mảng **Java** (Ngọc Trâm)<br>  • Ngọc Trâm kiểm tra mảng **Onboarding** (Đức Huy) + quét kỹ thuật **28 file Quiz `.xlsx`**<br>  • Thanh Trọng kiểm tra mảng **Cloud** (Minh Tân)<br>  • Minh Tân kiểm tra mảng **React** (Thanh Trọng)<br>- Sửa dứt điểm toàn bộ lỗi phát hiện trước 21:00 Ngày 4 và đóng gói bàn giao chính thức cho Backend. | 4 thành viên (chấm chéo theo Checklist Mục 8) | **0 lỗi định dạng**, 21/21 link YouTube nhúng được, 20/20 PDF copy được chữ, 28/28 file Excel hợp lệ |
| **Ngày 5** | **Nạp hệ thống, RAG Indexing & Nghiệm thu Demo** | - **Quang Hưng:** Chạy Script nạp toàn bộ 20 khóa + 13 lộ trình vào Local & Azure VM Staging, chạy `POST /api/v1/ai/index/rebuild`, xác nhận Unit Test + E2E xanh.<br>- **Cả nhóm:** Smoke Test trực tiếp trên Web Staging cho đủ 4 vai trò (`Employee`, `Trainer`, `HR`, `Admin`), kiểm thử AI Tutor hỏi đáp trên bài thật và chạy thử kịch bản Demo. | Quang Hưng chủ trì nạp; Cả nhóm nghiệm thu | Hệ thống Staging có 100% dữ liệu thật, sẵn sàng Demo bảo vệ |

### 7.1 Bảng 5 Tiêu chí Nghiệm thu Khóa Pilot `ONB-L1-01` (End-to-End Gate cho Quang Hưng)

Trước khi cả nhóm nhân bản đồng loạt cho 19 khóa còn lại, **Quang Hưng (`SV02`)** + **Thanh Trọng (`SV03`)** kiểm chứng trực tiếp khóa `ONB-L1-01` theo đúng 5 tiêu chí sau:

| # | Tiêu chí kiểm chứng End-to-End | Cách kiểm tra thực tế | Kết quả kỳ vọng (PASS) |
|---:|---|---|---|
| **1** | **Script đọc file có nhận đúng không?** | Chạy script đọc `00-master-metadata/LMS_Content_Master.xlsx` và thư mục `01-onboarding/ONB-L1-01/` | Tạo đủ 1 Course `ONB-L1-01`, 2 Modules (`HP1`, `HP2`), 3 Lessons (`VIDEO`, `PDF`, `MARKDOWN`), 1 Quiz (`10` câu), re-seed lần 2 không sinh file PDF trùng trong `uploads/` |
| **2** | **Video YouTube có phát được trên web không?** | Mở bài `HP1_01` trên UI Phòng học (`/courses/:id`) | Trình phát YouTube `iframe` tải & phát được bình thường từ file `.txt` (không báo lỗi "Video unavailable / Embed disabled") |
| **3** | **File PDF mở lên có nét và AI Tutor có đọc được chữ không?** | Mở bài `HP1_02` trong PDF viewer + chạy `POST /api/v1/ai/index/rebuild` (cho riêng `ONB-L1-01`) + hỏi AI Tutor về *giá trị cốt lõi / sơ đồ tổ chức NovaTech* | PDF hiển thị sắc nét, không lỗi font tiếng Việt, bôi đen copy chữ chuẩn; AI Tutor trả lời chính xác và trích dẫn đúng nguồn bài PDF (`skippedEmptyLessons = 0`) |
| **4** | **File `.md` hiển thị có đẹp không?** | Mở bài `HP2_01` trên UI Phòng học (Desktop + Mobile) | Heading `#/##/###`, bảng GFM, khối lưu ý blockquote, danh sách checklist `- [ ]` render rõ ràng, không lộ mã HTML thô hay lỗi vỡ khung |
| **5** | **File Excel Quiz nạp vào có bị lỗi cột/font không?** | Nạp `HP2_quiz_ONB-L1-01.xlsx` qua Script hoặc trực tiếp qua UI `Import Excel` (`POST /api/v1/quizzes/:id/questions/import-excel`) | Nạp thành công **10/10 câu hỏi**, `0` lỗi dòng, tiếng Việt không lỗi font, đọc đủ cột `Đáp án đúng (*)` và `Giải thích`, làm bài & chấm điểm hoạt động đúng BR-01/BR-03 |

---

## 8. Checklist QA Tự Kiểm Tra & Nghiệm Thu Trước Bàn Giao (Definition of Done)

Mỗi thành viên **bắt buộc tự tick đạt 100%** các mục sau trước khi đẩy bàn giao, và người Review chéo kiểm chứng lại toàn bộ:

### A. Kiểm tra cấu trúc & đặt tên
- [ ] Đủ **5 thư mục khóa học** theo đúng mã (`ONB-L1-01`...`CLD-L4-01`).
- [ ] Đủ số lượng tệp của mảng (khớp 100% bảng Mục 5).
- [ ] Toàn bộ tên tệp dùng **chữ không dấu ASCII**, không chứa khoảng trắng hay ký tự đặc biệt (`/\:*?"<>|`).
- [ ] Đã điền đủ `description` (mô tả khóa học & học phần), `durationMinutes`, `youtubeUrl` vào file `LMS_Content_Master.xlsx`.

### B. Kiểm tra Video YouTube (21 bài)
- [ ] Link thuộc đúng 1 trong 3 định dạng `youtube.com/watch?v=...`, `youtu.be/...` hoặc `youtube.com/embed/...` (không dùng Shorts/Playlist).
- [ ] Đã mở thử link ẩn danh: video còn sống, không Private, **cho phép nhúng (Embed)** (test nhanh bằng cách mở link `https://www.youtube.com/embed/<VIDEO_ID>` trên trình duyệt — nếu phát được là ĐẠT!).
- [ ] Tệp `.txt` chỉ chứa **duy nhất 1 dòng đường dẫn YouTube hợp lệ**, không có khoảng trắng/ký tự thừa hay nội dung khác.

### C. Kiểm tra bài đọc Markdown (23 file)
- [ ] File mã hóa UTF-8, mở xem trước tiếng Việt không lỗi font.
- [ ] Không có link ảnh cục bộ (`./...`), không có thẻ HTML thô, code block có gắn tên ngôn ngữ.
- [ ] Có đủ Heading `#` / `##` rõ ràng, độ dài `>= 600` từ, nội dung chuyên môn chính xác, không để chữ giữ chỗ (`Lorem ipsum`, `TBD`, `...`).

### D. Kiểm tra tài liệu PDF (20 file)
- [ ] Là tệp PDF chuẩn (`%PDF-`), không mật khẩu, dung lượng **`<= 2 MB`** (để tối ưu Docker image & tải nhanh trên Azure VM).
- [ ] **Test bắt buộc cho AI RAG:** Mở PDF → bôi đen & copy 1 đoạn tiếng Việt ra Notepad → đọc được tiếng Việt chuẩn không vỡ font (**Text-based PDF**).
- [ ] Hình ảnh/sơ đồ rõ nét, trình bày chuyên nghiệp, có tiêu đề & nhãn `NovaTech Solutions — Tài liệu Đào tạo Nội bộ`.

### E. Kiểm tra bộ Quiz Excel (28 file, thực tế chốt 380 câu; kế hoạch ban đầu 200 câu)
- [ ] Định dạng `.xlsx`, không mật khẩu, dung lượng `<= 5 MB`.
- [ ] Sheet dữ liệu tên chính xác **`Cau_Hoi`**, giữ nguyên dòng tiêu đề ở dòng 1, dữ liệu từ dòng 2.
- [ ] Đúng số câu theo metadata đã chốt (`380` câu toàn bộ 28 file: Onboarding `105`, Java `120`, React `50`, Cloud `105`; mỗi đề đạt tối thiểu mức kế hoạch ban đầu `5` câu cuối HP / `10` câu cuối khóa).
- [ ] Mỗi câu có đủ 4 phương án `A, B, C, D` không trùng lặp; cột `Đáp án đúng (*)` chỉ điền đúng 1 chữ cái `A/B/C/D`; có cột `Giải thích` rõ ràng.
- [ ] **100% câu hỏi nằm trong kiến thức bài giảng thật** của đúng học phần/khóa học đó (không hỏi kiến thức ngoài bài).

---

## 9. Trạng Thái Chốt Các Điểm Mở (`OQ-01` – `OQ-05`)

Cập nhật ngày `01/01/2027` (sau PR #101, #115, #120, #121 — toàn bộ 5 điểm mở đã chốt và triển khai trên Azure Staging):

| Mã | Nội dung | Quyết định và trạng thái triển khai thực tế | Trạng thái |
|---|---|---|---|
| **OQ-01** | **Tên kỹ năng (`Course.skillName`) cho Ma trận Năng lực** | Cưỡng chế đúng **4 kỹ năng duy nhất** (`Onboarding`, `Java Backend`, `React Frontend`, `Cloud & DevOps`) qua `COURSE_SKILLS` (`backend/src/competency/competency.constants.ts`) và `courseSkillOptions` (`frontend/src/services/courses.service.ts`). | **Đã triển khai (PR #101)** |
| **OQ-02** | **Vị trí lưu thư mục `content-bank/` & chống phình ổ đĩa** | Đặt tại **`backend/prisma/content-bank/`** (20 PDF tổng `6.4 MB`) khớp `COPY prisma ./prisma` trong `backend/Dockerfile`; `import-training-data.ts` nạp PDF theo checksum SHA-256 và dọn tệp cũ để re-run không phình ổ đĩa Azure VM. | **Đã triển khai (PR #115, #120)** |
| **OQ-03** | **Quyền sở hữu khóa học (`Course.createdById`)** | Đã phân bổ quyền sở hữu giữa `trainer@novatech.com` và `trainer2@novatech.com` trong `import-training-data.ts` để kiểm chứng phân quyền chéo giữa các Trainer. | **Đã triển khai (PR #115)** |
| **OQ-04** | **Mã lộ trình mới & tương thích CI/E2E** | Dùng `lp-int-01`..`lp-led-02` cho Content Bank Staging (fallback `lp-frs-01` tại `EnrollmentsService` từ PR #121); giữ riêng `seed.ts` cho bộ test CI tự động (`279` Unit Tests + `27` API E2E + `26` UI Smoke PASS). | **Đã triển khai (PR #115, #121)** |
| **OQ-05** | **Ngôn ngữ Video YouTube** | Ưu tiên **Tiếng Việt** cho `Onboarding` & `L1–L2`; cho phép **Tiếng Anh có phụ đề** cho các chủ đề chuyên sâu `L3–L4` (21/21 link nhúng hợp lệ). | **Đã triển khai** |

> **Lưu ý vận hành bổ sung từ DevOps (`Minh Tân`):** Key Gemini trên Azure `Japan East` là gói Free Tier dễ dính rate limit (`429`) nếu rebuild 1 lúc 64 bài → Quang Hưng cân nhắc thêm delay nhẹ giữa các bài hoặc chạy index theo từng `courseId` khi nạp lên Staging (đã ghi nhận tại Mục 6.2 mục 3).
