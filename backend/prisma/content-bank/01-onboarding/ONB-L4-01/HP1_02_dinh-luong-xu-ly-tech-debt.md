# Phương pháp Định lượng & Thương lượng Xử lý Tech Debt với Product/Business

> **Mục tiêu bài học:** Biết cách phân loại nợ kỹ thuật (**Technical Debt**) theo góc phần tư thực dụng, đo lường bằng các chỉ số kinh doanh/vận hành cụ thể và thuyết phục **Product Owner / Business** phân bổ ngân sách xử lý bền vững mà không phải xin "dừng tính năng cả tháng để viết lại" tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 20 phút đọc & nghiên cứu tình huống thương lượng.

---

## 1. Hiểu đúng Nợ Kỹ thuật (Technical Debt) qua Góc phần tư Martin Fowler

Không phải mọi khoản nợ kỹ thuật đều là xấu. Giống như nợ tài chính, đôi khi nhóm kỹ thuật chủ động vay nợ ngắn hạn để kịp ra mắt tính năng đúng mốc thị trường, với điều kiện có kế hoạch trả nợ rõ ràng. **Góc phần tư nợ kỹ thuật của Martin Fowler** giúp Tech Lead phân loại chính xác nguồn gốc nợ:

| | **Thận trọng (Prudent)** | **Liều lĩnh (Reckless)** |
|---|---|---|
| **Cố ý (Deliberate)** | *"Chúng ta cần phát hành ngay tuần này để kịp ký hợp đồng và chấp nhận xử lý hệ quả ở Sprint sau."* → **Nợ chiến lược**, cần ghi nhận ticket trả nợ kèm thời hạn rõ ràng. | *"Không có thời gian thiết kế hay viết test đâu, cứ code cho chạy trước đã."* → **Nợ nguy hiểm**, làm tốc độ phát triển sụt giảm nhanh chóng. |
| **Vô ý (Inadvertent)** | *"Sau khi hệ thống chạy thực tế mới nhận ra kiến trúc phân tách module ban đầu chưa tối ưu."* → **Nợ tiến hóa tự nhiên**, cần refactor định kỳ khi nghiệp vụ mở rộng. | *"Layered Architecture là gì? Tại sao không viết hết SQL trong Controller?"* → **Nợ do thiếu chuẩn năng lực**, cần khắc phục qua Onboarding, Code Review và Mentoring. |

### Quy tắc phân biệt Debt thật vs. Sở thích kỹ thuật
- **Là Tech Debt thật:** Gây chậm tốc độ ra tính năng, tăng tỷ lệ bug hồi quy, gây lỗi hiệu năng/downtime, làm tăng chi phí hạ tầng Cloud hoặc tạo rủi ro bảo mật.
- **Không phải Tech Debt:** Muốn đổi từ framework ổn định sang công nghệ mới hơn chỉ vì xu hướng, hoặc muốn đổi phong cách viết code dù hệ thống đang chạy ổn định và ít phải sửa đổi.

---

## 2. Phương pháp Định lượng Nợ Kỹ thuật (Biến vấn đề kỹ thuật thành Số liệu)

Sai lầm phổ biến nhất của Tech Lead là nói với Product Manager: *"Code chỗ này bẩn lắm, cho đội em 2 tuần để refactor"*. Với góc nhìn Business, lời đề nghị thiếu số liệu đó đồng nghĩa với **tốn 2 tuần chi phí nhưng khách hàng không nhận thêm giá trị nào**.

Để thương lượng thành công, Tech Lead tại NovaTech lượng hóa nợ kỹ thuật bằng **4 nhóm chỉ số đo được**:

### 2.1 Nhóm chỉ số Tốc độ & Độ ổn định (DORA & Delivery Metrics)
1. **Lead Time for Changes (Thời gian đưa 1 thay đổi lên Production):** Ví dụ: cùng một loại báo cáo nhỏ, ở module sạch mất `1 ngày`, nhưng ở module cũ nhiều nợ kỹ thuật mất `4 ngày` do phụ thuộc chằng chịt và phải test tay toàn bộ.
2. **Change Failure Rate (Tỷ lệ phát hành gây lỗi / hồi quy):** Đo số lần hotfix hoặc bug mở lại trên cùng một phân hệ trong 3 Sprint gần nhất.
3. **Tỷ lệ thời gian "Chữa cháy" (Unplanned Work Ratio):** Tỷ lệ giờ công mỗi Sprint phải đổ vào sửa bug hồi quy, xử lý sự cố Production hoặc hỗ trợ thủ công thay vì làm tính năng mới.

### 2.2 Nhóm chỉ số Chất lượng Mã nguồn & Chi phí Vận hành
- **SonarQube Remediation Effort:** Thời gian ước tính để dọn các điểm nóng (`Hotspot Files` — những tệp vừa có độ phức tạp cao vừa có tần suất sửa đổi `git churn` cao nhất).
- **Chi phí Hạ tầng / Hiệu năng:** Ví dụ truy vấn N+1 hoặc thiếu cache làm tăng thời gian phản hồi API từ `150ms` lên `2.8s` và đội chi phí RDS/VM thêm `35%/tháng`.
- **Rủi ro Bảo mật & Tuân thủ:** Thư viện hết vòng đời hỗ trợ (EOL) hoặc lỗ hổng `High/Critical` có nguy cơ chặn duyệt hợp đồng khách hàng doanh nghiệp.

### 2.3 Công thức tính Chi phí Lãi suất (Interest Cost) ngắn gọn

```text
Lãi suất nợ kỹ thuật / Quý = (Giờ công phát sinh thêm mỗi Sprint × Số Sprint/Quý)
                           + (Chi phí sự cố / downtime + Chi phí hạ tầng dư thừa)

So sánh với:
Chi phí trả nợ (Principal) = Giờ công dự kiến để refactor + viết Regression Test
```

Khi **Chi phí lãi suất trong 1–2 quý > Chi phí trả nợ**, quyết định đầu tư refactor trở thành một bài toán kinh doanh rõ ràng chứ không còn là cảm tính kỹ thuật.

---

## 3. Ba Chiến lược Xử lý & Thương lượng Hiệu quả với Product / Business

### 3.1 Chiến lược 1 — Ngân sách Chất lượng cố định (15%–20% Capacity Allocation)
- Thống nhất từ cấp quản lý sản phẩm dành cố định **15%–20% tổng năng lực (Story Points / giờ công) mỗi Sprint** cho các hạng mục chất lượng kỹ thuật (Tech Debt, nâng cấp thư viện bảo mật, tối ưu truy vấn chậm, cải thiện độ phủ test).
- Cách này tránh cảnh dồn nợ nhiều tháng rồi xin "Sprint chỉ sửa nợ" khiến lộ trình sản phẩm bị đóng băng đột ngột.

### 3.2 Chiến lược 2 — Quy tắc Boy Scout & Đính kèm vào Tính năng (Piggyback Refactoring)
- Ưu tiên refactor **đúng những vùng mã đang có thay đổi nghiệp vụ thường xuyên** (vùng nóng — High Churn & High Complexity), không lãng phí công sức sửa những module cũ ít đụng tới.
- Khi ước lượng một tính năng mới đụng vào vùng mã cũ, cộng trực tiếp thời gian viết **Characterization Test** và làm sạch cục bộ vào ước lượng tổng của ticket.

### 3.3 Chiến lược 3 — Trình bày Business Case theo Khung "Rủi ro – Chi phí – Lựa chọn"
Thay vì yêu cầu duy nhất một phương án, luôn đưa ra **2–3 lựa chọn minh bạch** để Product/Business cùng đồng quyết định:

| Lựa chọn | Thời gian đầu tư | Tác động tới lộ trình tính năng | Hệ quả kinh doanh & Rủi ro |
|---|---|---|---|
| **Phương án A (Không xử lý ngay)** | `0 ngày` | Không trễ Sprint hiện tại | Tốn thêm `~3 ngày công/Sprint` sửa bug hồi quy; nguy cơ chậm tải trang Báo cáo khi vượt 10.000 bản ghi |
| **Phương án B (Xử lý trọng tâm — Khuyến nghị)** | `3 ngày` (gói gọn trong 20% budget) | Giảm 1 story nhỏ mức P2 | Giảm thời gian tải từ `2.8s → < 300ms`, chặn 80% bug lặp lại trên module Báo cáo, tăng tốc 3 tính năng Q2 |
| **Phương án C (Viết lại toàn bộ module)** | `15 ngày` | Trễ mốc phát hành Q1 | Rủi ro hồi quy cao, không cần thiết ở quy mô hiện tại |

---

## 4. Quy chuẩn Thiết kế Bài Test Kỹ thuật & Phỏng vấn Đánh giá Ứng viên (`L4`)

Bên cạnh quản trị nợ kỹ thuật, Tech Lead (`L4`) chịu trách nhiệm trực tiếp nâng chuẩn đầu vào đội ngũ thông qua **Phỏng vấn có cấu trúc (Structured Interview)**:
- **Bài test thực tế, sát công việc:** Hạn chế câu đố mẹo rời xa thực tế; ưu tiên bài tập thực chiến (review 1 đoạn PR có sẵn lỗi bảo mật/N+1, thiết kế API/DB nhỏ trong 45–60 phút, hoặc pair-programming gỡ lỗi) tôn trọng thời gian ứng viên (`<= 2–3 giờ` nếu là take-home test).
- **Chấm điểm theo Rubric 4 trụ cột trên thang 1–4** (`1: Strong No-Hire` → `4: Strong Hire`): *Tư duy phân tích & giải quyết vấn đề*, *Năng lực lập trình & kiến trúc*, *Kiểm thử & xử lý edge-case*, và *Giao tiếp & hợp tác*.
- **Giảm thiên kiến tuyển dụng (Anti-Bias):** Mỗi ứng viên tối thiểu **2 người phỏng vấn** chấm điểm độc lập trước khi họp tổng kết (Debrief), mọi nhận xét phải dựa trên **bằng chứng cụ thể quan sát được trong buổi phỏng vấn** thay vì cảm tính.

---

## 5. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Phân loại được 4 nhóm nợ kỹ thuật trong **Góc phần tư Martin Fowler** và phân biệt nợ kỹ thuật thật với sở thích cá nhân.
- [ ] Biết dùng số liệu (**Lead Time, Change Failure Rate, Unplanned Work, chi phí hạ tầng, điểm nóng High Churn**) để tính "lãi suất nợ".
- [ ] Nắm vững 3 chiến lược thương lượng với Product/Business (**ngân sách 15–20% mỗi Sprint**, **Boy Scout/High-Churn**, và **bảng 2–3 phương án minh bạch**).
- [ ] Hiểu nguyên tắc thiết kế **Structured Interview** kèm **Rubric 4 trụ cột thang 1–4** để đánh giá ứng viên công bằng, dựa trên bằng chứng.

---

## 6. Tóm tắt nhanh (Key Takeaways)
- Chỉ ưu tiên trả nợ kỹ thuật ở các **vùng nóng** (sửa đổi thường xuyên, độ phức tạp cao, tác động trực tiếp đến tốc độ giao hàng, độ ổn định hoặc chi phí).
- Nói chuyện với Product/Business bằng **ngôn ngữ tác động kinh doanh và lựa chọn đánh đổi** (thay vì ngôn ngữ "code bẩn"), duy trì ngân sách chất lượng cố định **15–20% mỗi Sprint**.
- Trong tuyển dụng kỹ thuật, áp dụng **Phỏng vấn có cấu trúc** với **Rubric 4 trụ cột** và chấm điểm độc lập dựa trên bằng chứng giúp giảm thiên kiến và bảo vệ chất lượng đội ngũ lâu dài.
