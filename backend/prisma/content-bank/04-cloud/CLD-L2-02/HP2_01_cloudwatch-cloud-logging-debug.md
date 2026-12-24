# Tra Cứu Log, Lọc Lỗi và Theo Dõi Sự Cố Trên CloudWatch / Cloud Logging

> **Mục tiêu bài học:** Chuẩn hóa ghi nhận **Structured Logging (JSON)**, biết cách tổ chức Log Group/Retention, viết truy vấn lọc sự cố bằng **CloudWatch Logs Insights** và **GCP Cloud Logging**, đồng thời thiết lập **Metric Filter & Alarm** phát hiện lỗi chủ động tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 20 phút đọc & thực hành câu truy vấn mẫu.

---

## 1. Vì sao phải dùng Centralized Logging trên Cloud?

Khi ứng dụng chạy trên nhiều container hoặc nhiều máy chủ phía sau Load Balancer (Auto Scaling), việc SSH vào từng máy để chạy `tail -f` vừa chậm, vừa không khả thi vì **container bị hủy sẽ làm mất toàn bộ log cục bộ**. Giải pháp chuẩn là thu thập log tập trung về **AWS CloudWatch Logs** hoặc **Google Cloud Logging** thông qua luồng chuẩn `stdout` / `stderr` của ứng dụng.

---

## 2. Chuẩn hóa Structured Logging (JSON) & Correlation ID

Thay vì ghi log dạng chuỗi văn bản tự do rất khó phân tích (`Error user login failed 500`), mọi dịch vụ Backend tại NovaTech bắt buộc xuất log dưới dạng **JSON một dòng (Single-line JSON)** kèm trường truy vết `requestId` (hay `correlationId`):

```json
{
  "timestamp": "2026-12-24T08:15:42.193Z",
  "level": "ERROR",
  "service": "lms-backend",
  "env": "staging",
  "requestId": "req-9f82a1c4",
  "method": "POST",
  "path": "/api/v1/ai-tutor/chat",
  "statusCode": 502,
  "durationMs": 4215,
  "userId": "usr_emp_012",
  "errorCode": "AI_PROVIDER_TIMEOUT",
  "message": "Gemini API timed out after 4000ms"
}
```

### Quy tắc bảo vệ dữ liệu trong Log (PII & Secrets Redaction)
- **Nghiêm cấm ghi vào log:** Mật khẩu (`password`), `Authorization: Bearer <token>`, `JWT_SECRET`, `GEMINI_API_KEY`, số CCCD hoặc thông tin thẻ ngân hàng.
- **Đúng mức độ log (`Log Level`):**
  - `DEBUG`: Chỉ bật trên Dev/local khi gỡ lỗi sâu; **tắt trên Production** để tránh đội chi phí lưu trữ CloudWatch.
  - `INFO`: Sự kiện nghiệp vụ chính (khởi động dịch vụ, hoàn thành sync HRM, gửi email thành công).
  - `WARN`: Tình huống bất thường nhưng hệ thống tự xử lý được (retry thành công, gần chạm rate limit, nhập sai mật khẩu).
  - `ERROR`: Lỗi làm hỏng yêu cầu của người dùng (HTTP `5xx`, mất kết nối PostgreSQL, ngoại lệ chưa bắt).

---

## 3. Tổ chức Log Groups và Chính sách Lưu trữ (Retention Policy)

Tại AWS CloudWatch, log được phân cấp thành **Log Group** (theo dịch vụ & môi trường) → **Log Stream** (theo từng container/instance):
- Quy ước đặt tên: `/novatech/<env>/<service>` (ví dụ: `/novatech/prod/lms-backend`, `/novatech/staging/nginx-proxy`).
- **Bắt buộc cấu hình Retention Policy:** Mặc định CloudWatch giữ log **vĩnh viễn (`Never Expire`)**, gây lãng phí chi phí hàng tháng. Chuẩn NovaTech quy định:
  - Môi trường **Dev**: giữ **7 ngày**.
  - Môi trường **Staging**: giữ **14 – 30 ngày**.
  - Môi trường **Production**: giữ **90 ngày** trên CloudWatch nóng, sau đó tự động xuất lưu trữ lạnh sang **S3 Glacier** trong 1 năm phục vụ kiểm toán (**Audit**).

---

## 4. Truy vấn lọc lỗi thực chiến trên AWS CloudWatch Logs Insights

**CloudWatch Logs Insights** tự động phân tích (auto-discover) các trường JSON và cho phép viết truy vấn kiểu pipeline tương tự SQL:

### 4.1 Tìm 20 lỗi `5xx` mới nhất của `lms-backend`
```text
fields @timestamp, requestId, method, path, statusCode, errorCode, message
| filter level = "ERROR" and statusCode >= 500
| sort @timestamp desc
| limit 20
```

### 4.2 Truy vết trọn vẹn hành trình một yêu cầu theo `requestId`
```text
fields @timestamp, service, level, path, durationMs, message
| filter requestId = "req-9f82a1c4"
| sort @timestamp asc
```

### 4.3 Thống kê Top 10 endpoint chậm nhất (P95 Latency)
```text
filter ispresent(durationMs)
| stats count() as totalReq, avg(durationMs) as avgMs, pct(durationMs, 95) as p95Ms by path
| sort p95Ms desc
| limit 10
```

---

## 5. Truy vấn lọc lỗi tương đương trên Google Cloud Logging

Trên **GCP Cloud Logging (Logs Explorer)**, cú pháp bộ lọc dùng trực tiếp tên trường `jsonPayload` và `severity`:

```text
resource.type="cloud_run_revision"
resource.labels.service_name="lms-backend"
severity>=ERROR
jsonPayload.statusCode>=500
jsonPayload.path:"/api/v1/"
timestamp>="2026-12-24T00:00:00Z"
```

---

## 6. Biến Log thành Cảnh báo chủ động (Metric Filter & Alarm)

Không ai có thể ngồi nhìn màn hình log 24/7. Đội DevOps/QA biến các mẫu lỗi thành **Metric Filter** và gắn **CloudWatch Alarm** bắn cảnh báo tự động về kênh Slack `#ops-alerts` qua **Amazon SNS**:

| Loại cảnh báo | Điều kiện kích hoạt (Threshold) | Kênh nhận & Hành động xử lý |
|---|---|---|
| **Tỷ lệ lỗi 5xx tăng đột biến** | `statusCode >= 500` vượt quá **10 lần trong 5 phút** | Bắn cảnh báo Slack `#ops-alerts` (Mức P1); kiểm tra log gần nhất và trạng thái DB |
| **Độ trễ API suy giảm** | `P95 durationMs > 2000ms` liên tiếp **3 chu kỳ (15 phút)** | Kiểm tra truy vấn SQL chậm, CPU Container và kết nối dịch vụ bên thứ ba |
| **Khởi động lại Container liên tục** | Phát hiện `OOMKilled` hoặc `Exit Code 137` `>= 2 lần / 10 phút` | Tăng giới hạn bộ nhớ hoặc phân tích rò rỉ bộ nhớ (Memory Leak) |

---

## 7. Quy trình 4 bước xử lý sự cố (Incident Triage) bằng Log

1. **Xác định khung thời gian và mã truy vết:** Hỏi người báo lỗi thời điểm xảy ra (quy đổi sang **UTC**) và lấy `requestId` từ Response Header `X-Request-Id`.
2. **Khoanh vùng tầng lỗi:** Lọc song song log của **Load Balancer/Nginx** và **Backend** để biết lỗi nằm ở mạng (`502/504`), tầng xác thực (`401/403`) hay logic ứng dụng (`500`).
3. **Đối chiếu chỉ số hạ tầng (Metrics):** Xem đồng thời biểu đồ **CPU, Memory, DB Connections** tại đúng khung giờ xảy ra lỗi để tránh nhầm lẫn triệu chứng với nguyên nhân gốc (**Root Cause**).
4. **Ghi nhận Post-mortem:** Sau khi khắc phục, bổ sung Metric Filter hoặc kiểm thử tự động để ngăn lỗi tương tự tái diễn.

---

## 8. Những lỗi thường gặp & Cách xử lý chuẩn

| Tình huống thường gặp | Hành động sai (Cần tránh) | Hành động chuẩn tại NovaTech |
|---|---|---|
| Ghi log bằng `console.log("Error:", err)` dạng nhiều dòng text | Làm vỡ dòng trên CloudWatch thành 15 bản ghi rời rạc, không lọc được theo trường | Dùng thư viện Structured Logger (`Pino` / `Winston` / `SLF4J JSON`) xuất **JSON 1 dòng** |
| Quên đặt Retention cho Log Group mới tạo | Để `Never Expire`, hóa đơn CloudWatch tăng dần không kiểm soát | Bắt buộc gán `retention_in_days` (7/30/90 ngày) ngay trong Terraform/IaC |
| In toàn bộ `req.headers` hoặc `req.body` khi debug lỗi đăng nhập | Làm rò rỉ mật khẩu người dùng và JWT vào hệ thống log tập trung | Cấu hình **Redaction list** tự động che `password`, `authorization`, `cookie`, `apiKey` |
| Quên đổi múi giờ Việt Nam (`UTC+7`) sang `UTC` khi tìm log | Truy vấn nhầm lệch 7 tiếng và kết luận "không thấy lỗi trong log" | Luôn kiểm tra bộ chọn múi giờ (`Local` vs `UTC`) trên giao diện CloudWatch / GCP |

---

## 9. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Biết cách xuất log ứng dụng ra `stdout`/`stderr` ở định dạng **JSON một dòng** kèm `requestId`.
- [ ] Nắm vững quy tắc **không ghi mật khẩu/token/PII** vào log và chuẩn **Retention Policy** theo môi trường.
- [ ] Viết được câu truy vấn lọc lỗi `5xx`, truy vết theo `requestId` và tính `P95 latency` trên **CloudWatch Logs Insights**.
- [ ] Hiểu cơ chế kết hợp **Metric Filter + CloudWatch Alarm + SNS** để cảnh báo sự cố chủ động.

---

## 10. Tóm tắt nhanh (Key Takeaways)
- Ứng dụng Cloud-native luôn ghi **Structured JSON Log** ra `stdout`/`stderr` gắn **`requestId`** và đẩy tập trung về **CloudWatch Logs / Cloud Logging**.
- Luôn cấu hình **Log Retention** (7/30/90 ngày) để tối ưu chi phí và bật **Redaction** bảo vệ dữ liệu nhạy cảm.
- Kết hợp **Logs Insights** để truy vết nhanh theo `requestId`/`P95` với **Metric Filter + Alarm** để phát hiện sự cố trước khi người dùng báo lỗi.
