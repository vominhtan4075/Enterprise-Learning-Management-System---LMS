# ADR-003: Tích hợp AI Tutor RAG bằng `pgvector` ngay trong PostgreSQL chính

- **Trạng thái:** Đã áp dụng (PR #82, PR #84, nạp chỉ mục Staging ngày 31/12/2026)
- **Ngày ghi nhận:** 31/12/2026
- **Người tổng hợp:** Đức Huy (SV01) · **Phối hợp kỹ thuật:** Quang Hưng (SV02), Minh Tân (SV05)

## 1. Bối cảnh
Phân hệ AI Tutor cho phép học viên hỏi đáp trực tiếp theo học liệu nội bộ (Markdown và PDF) kèm trích dẫn nguồn bài học. Yêu cầu bắt buộc về nghiệp vụ và bảo mật là AI Tutor **chỉ được tra cứu trên các bài học thuộc khóa học đã xuất bản, đã được giao cho học viên đó và đã mở khóa theo luật tuần tự `BR-02`**, tuyệt đối không để lộ nội dung khóa nháp hoặc bài học chưa mở khóa.

## 2. Quyết định
Sử dụng extension **`pgvector`** chạy ngay trên cơ sở dữ liệu PostgreSQL 16 chính (`image: pgvector/pgvector:pg16`) với 3 bảng mới trong Prisma: `document_chunks` (cột `embedding Unsupported("vector(768)")`), `ai_chat_sessions` và `ai_chat_messages`.

Luồng truy xuất RAG trong [rag-retrieval.service.ts](../../backend/src/ai/rag-retrieval.service.ts) áp dụng cơ chế **lọc cứng quyền truy cập trước khi tìm kiếm vector (pre-filtering)**:
1. Tính tập `allowedLessonIds` của học viên qua `resolveAllowedLessonIds` (kiểm tra ghi danh và trạng thái mở khóa `BR-02`). Nếu rỗng, bỏ qua bước gọi embedding.
2. Truy vấn SQL tham số hóa `INNER JOIN` trực tiếp `document_chunks` với `lessons`, `modules`, `courses` (yêu cầu `deleted_at IS NULL` và `c.is_published = true`) và điều kiện `dc.lesson_id = ANY(${allowedLessonIds}::text[])` trước khi tính độ tương đồng vector (Top-K mặc định `RAG_TOP_K=5`, ngưỡng tối thiểu `RAG_MIN_SIMILARITY=0.45`).
3. Cache vector câu hỏi trong Redis (`3600s`) và giới hạn tần suất hỏi theo người dùng (`AI_RATE_LIMIT_PER_MINUTE=15`).

## 3. Phương án đã cân nhắc và loại bỏ
- **Dựng thêm Vector Database độc lập (Qdrant, Milvus hoặc dịch vụ SaaS như Pinecone):** Loại bỏ vì làm tăng thêm container/dịch vụ cần giám sát trên Azure VM, phát sinh bài toán đồng bộ trạng thái hai chiều khi giảng viên sửa/xóa mềm bài học hoặc ẩn nháp khóa học, và dễ rò rỉ dữ liệu nếu metadata phân quyền bị lệch giữa PostgreSQL và Vector DB.
- **Đưa toàn bộ nội dung khóa học vào prompt của LLM (không dùng RAG):** Loại bỏ vì tốn token, chậm và không trích dẫn chính xác đoạn/tiêu đề bài học khi kho học liệu có 20 khóa (43 bài học văn bản/PDF, 674 đoạn).

## 4. Hệ quả và đánh đổi
- **Lợi ích đạt được:** Đảm bảo tính nhất quán tức thì giữa quyền học (`BR-02`), trạng thái xuất bản/xóa mềm và tập dữ liệu tìm kiếm của AI nhờ `INNER JOIN` và `ON DELETE CASCADE` ngay trong PostgreSQL; quy mô hiện tại trên Staging (674 đoạn đợt nạp ban đầu ngày 31/12/2026; 675 đoạn khi diễn tập backup ngày 01/01/2027) truy vấn rất nhanh; không tăng thêm hạ tầng ngoài container Postgres sẵn có.
- **Đánh đổi chấp nhận:** Lưu và truy vấn vector dùng chung tài nguyên CPU/RAM với giao dịch OLTP của PostgreSQL. Khi kho học liệu mở rộng lên hàng trăm nghìn đoạn ở quy mô doanh nghiệp lớn, cần tối ưu thêm chỉ mục HNSW/IVFFlat hoặc tách read-replica / cụm vector riêng.

## 5. Bằng chứng triển khai trong mã nguồn
- Schema vector và lịch sử hội thoại: [backend/prisma/schema.prisma](../../backend/prisma/schema.prisma) (`DocumentChunk`, `AiChatSession`, `AiChatMessage`)
- Truy xuất lọc quyền `BR-02`: [backend/src/ai/rag-retrieval.service.ts](../../backend/src/ai/rag-retrieval.service.ts), [backend/src/ai/ai.service.ts](../../backend/src/ai/ai.service.ts)
- Kiểm thử unit & UI E2E: [backend/src/ai/ai.service.spec.ts](../../backend/src/ai/ai.service.spec.ts), [e2e/ui-tests/ai-tutor.spec.ts](../../e2e/ui-tests/ai-tutor.spec.ts)
