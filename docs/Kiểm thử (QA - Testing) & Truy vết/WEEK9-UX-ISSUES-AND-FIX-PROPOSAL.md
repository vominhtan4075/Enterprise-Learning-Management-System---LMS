# Trao đổi & đề xuất xử lý các điểm trải nghiệm người dùng — Tuần 9

> **Mục đích:** Tổng hợp ngắn gọn, dễ hiểu các điểm vướng về trải nghiệm người dùng cần thống nhất sớm trong Tuần 9 để cả nhóm (BA, Dev, Tester, QA) cùng xem, góp ý và chốt cách làm chung.
>
> **Trạng thái:** Mục 1 đã đồng thuận (4/5 thành viên: Huy, Hưng, Trâm, Tân; riêng `/users` đã bổ sung `ConfirmDialog` ở PR #88) · Mục 2 đã đồng thuận **Phương án A** (3/5 thành viên: Huy, Trâm, Tân; chờ Dev xác nhận) · **Cập nhật:** 22/12/2026 (đồng bộ từ Google Drive `Document_DT2`)

---

## Tóm tắt nhanh

| Vấn đề | Trang liên quan | Mô tả ngắn gọn | Trạng thái & Hướng xử lý |
| :--- | :--- | :--- | :--- |
| **`UI-RISK-06`** | Trang Lộ trình học, HRM, Quản lý người dùng | Các thao tác quan trọng (gỡ khóa học, đồng bộ hàng loạt, đổi quyền/khóa tài khoản) bấm là chạy ngay, dễ bấm nhầm. | **Đã chốt & triển khai 1/3:** Trang **Quản lý người dùng (`/users`)** đã bổ sung `ConfirmDialog` ở PR #88 (`admin-users.spec.ts`); còn `/hrm` và `/learning-paths/[id]` đang chờ bổ sung. |
| **`BUG-UI-02`** | Trang Đồng bộ nhân sự HRM | Bấm đồng bộ chưa hỏi xác nhận; khi đổi bộ lọc Phòng ban / Trạng thái thì bộ đếm số người đã chọn không khớp với danh sách mới, bấm đồng bộ bị lệch số lượng hoặc báo lỗi rỗng. | **Đã đồng thuận (Huy, Hưng, Trâm, Tân):** Thêm hộp thoại xác nhận; giữ chọn cộng dồn khi gõ ô Tìm kiếm, đồng thời lọc bỏ các `selectedCodes` không còn trong danh sách khi đổi bộ lọc Phòng ban / Trạng thái. |
| **`UI-RISK-08`** | Trang Ma trận năng lực (`BUG-UI-09`) | Lọc theo tên hoặc chọn *"Chỉ nhân sự thiếu hụt"* rồi bấm xuất Excel thì file tải về vẫn chứa toàn bộ danh sách cũ, không khớp với bảng đang xem. | **Đồng thuận Phương án A (Huy, Trâm, Tân):** Xuất Excel đúng theo đủ 5 bộ lọc đang bật, khóa nút khi 0 kết quả và đồng bộ lại sheet `Position Summary` khớp danh sách sau lọc (chờ Dev xác nhận). |

---

## 1. Xác nhận thao tác & tích chọn đồng bộ nhân sự (`BUG-UI-02` & `UI-RISK-06`)

### Kết quả trao đổi mới nhất với Dev Backend (22/12/2026)
- **Phần hộp thoại hỏi xác nhận (`UI-RISK-06` — Đã chốt):** Dev xác nhận sẽ bổ sung hộp thoại hỏi xác nhận cho **cả 3 phần**:
  1. Đồng bộ nhân sự hàng loạt ở trang **HRM**.
  2. Gỡ khóa học khỏi lộ trình ở trang **Chi tiết lộ trình học**.
  3. Đổi vai trò / khóa tài khoản ở trang **Quản lý người dùng**.
- **Phần tích chọn đồng bộ nhân sự ở trang HRM (`BUG-UI-02` — Cần thống nhất rõ 2 tình huống):**
  - **Tình huống hợp lý (giữ theo ý Dev):** Khi người dùng gõ ô **Tìm kiếm** để tìm người A rồi tích chọn, sau đó gõ tìm tiếp người B để tích chọn cộng dồn → việc giữ lại các tích chọn cũ là **hợp lý, không phải lỗi**. Miễn là khi bấm đồng bộ, hộp thoại xác nhận hiển thị rõ đúng số lượng (hoặc tên/mã) những người sắp đồng bộ để người dùng kiểm tra lại.
  - **Lỗi thật sự vẫn đang xảy ra khi đổi bộ lọc Phòng ban hoặc Trạng thái làm việc:** Vì 2 bộ lọc này tải lại danh sách mới từ máy chủ nên những người đã tích chọn trước đó không còn trong danh sách hiện tại nữa, dẫn đến 2 lỗi hiển thị:
    - *Ví dụ 1:* Tích chọn 1 người *Đang làm việc* → đổi bộ lọc sang *Đã nghỉ việc* → nút vẫn ghi **"Đồng bộ 1 người đã chọn"**, nhưng bấm vào thì hệ thống báo lỗi *"Không có nhân sự nào trong danh sách để đồng bộ"*.
    - *Ví dụ 2:* Tích chọn 1 người *Đang làm việc* + 1 người *Đã nghỉ việc* → đổi bộ lọc sang *Đã nghỉ việc* → nút vẫn ghi **"Đồng bộ 2 người đã chọn"**, nhưng bấm xong hệ thống chỉ đồng bộ có **1 người**.

### Hướng xử lý chốt gọn cho `BUG-UI-02` & `UI-RISK-06`
1. Thêm hộp thoại xác nhận cho **cả 3 màn hình** như Dev đã xác nhận.
2. Tại trang **HRM**: giữ nguyên tính năng chọn cộng dồn khi gõ ô **Tìm kiếm**; chỉ cần bổ sung bước **tự lọc bỏ các lựa chọn không còn tồn tại trong danh sách mới khi người dùng đổi bộ lọc Phòng ban hoặc Trạng thái làm việc**, đồng thời hiển thị đúng số lượng/danh sách thực tế trên hộp thoại xác nhận.

---

## 2. Xuất file Excel không khớp với danh sách đang lọc (`UI-RISK-08`)

### Chuyện gì đang xảy ra?
Trên trang **Ma trận năng lực**, người dùng có thể lọc danh sách theo **5 tiêu chí**: Phòng ban, Cấp bậc, Lộ trình, Tìm theo tên nhân sự, và ô tích *"Chỉ nhân sự thiếu hụt"*.

Tuy nhiên, hiện tại nút **"Xuất Excel (.xlsx)"** chỉ mới áp dụng **3 tiêu chí đầu** (Phòng ban, Cấp bậc, Lộ trình), còn 2 tiêu chí sau (Tìm theo tên và Chỉ nhân sự thiếu hụt) lại bị bỏ qua.

**Ví dụ dễ thấy:** HR tích chọn *"Chỉ nhân sự thiếu hụt"* để xem riêng 5 người cần đào tạo bổ sung, rồi bấm Xuất Excel để gửi báo cáo — nhưng file tải về lại hiện ra toàn bộ 30 người của phòng ban đó. Điều này dễ gây hiểu nhầm cho người dùng và dễ bị bắt lỗi khi trình bày sản phẩm.

### Đề xuất cách xử lý để nhóm chọn
- **Phương án A (Khuyến nghị — Thấy gì xuất nấy):**
  - Cho phần xử lý xuất Excel ở máy chủ nhận đầy đủ cả **5 bộ lọc** giống hệt trên màn hình. Khi người dùng lọc ra danh sách nào thì file Excel tải về sẽ chỉ chứa đúng những nhân sự đó.
  - Nếu bảng đang lọc ra 0 nhân sự thì tạm khóa nút Xuất Excel để tránh tải về file trống.
  - *Ưu điểm:* Đúng với suy nghĩ tự nhiên của người dùng và phục vụ đúng nhu cầu thực tế của HR khi cần xuất riêng danh sách nhân sự thiếu hụt.

- **Phương án B (Giữ nguyên cách xuất cũ, chỉ giải thích thêm trên giao diện):**
  - Không sửa phần xuất file ở máy chủ, chỉ thêm một dòng chú thích nhỏ gần nút Xuất Excel (ví dụ: *"File Excel xuất toàn bộ nhân sự theo Phòng ban / Cấp bậc / Lộ trình"*).
  - *Điểm cần cân nhắc:* Nhanh nhất cho lập trình viên, nhưng chưa giải quyết được nhu cầu xuất riêng danh sách nhân sự thiếu hụt.

---

## 3. Bảng góp ý & chốt phương án của cả nhóm

| Thành viên | Vai trò | Ý kiến mục 1 (`BUG-UI-02` & `UI-RISK-06`) | Ý kiến mục 2 (`UI-RISK-08`) | Ghi chú thêm |
| :--- | :--- | :--- | :--- | :--- |
| **Đức Huy (SV01)** | BA Lead | Đồng ý thêm xác nhận cả 3 phần + giữ chọn cộng dồn khi tìm kiếm; nhờ xử lý lỗi lệch bộ đếm khi đổi Phòng ban/Trạng thái | Đề xuất Phương án A | Đã cập nhật vào `UI-UX-TEST-PLAN.md` |
| **Quang Hưng (SV02)** | Dev Backend | **Đã xác nhận:** Bổ sung hộp thoại xác nhận cho cả 3 phần; đề xuất giữ tích chọn khi tìm kiếm ở HRM | *[Chờ ý kiến]* | Kiểm tra lại phần đổi bộ lọc Phòng ban/Trạng thái ở HRM & xác nhận phần lọc xuất Excel |
| **Thanh Trọng (SV03)** | Dev FE | *[Chờ ý kiến]* | *[Chờ ý kiến]* | Phối hợp kiểm tra UI/UX trên các màn liên quan |
| **Ngọc Trâm (SV04)** | Tester | Đồng ý với ý kiến bổ sung hộp thoại xác nhận cho cả 3 phần và đề xuất tích chọn đồng bộ nhân sự ở trang HRM | Đồng ý đề xuất **Phương án A** | Phối hợp kiểm tra lại trang Năng lực (đã log `BUG-UI-09`) |
| **Minh Tân (SV05)** | QA / DevOps | Đồng ý bổ sung hộp thoại xác nhận cho cả 3 màn hình + giữ chọn cộng dồn khi tìm kiếm ở HRM; cần lọc lại `selectedCodes` khi đổi bộ lọc Phòng ban/Trạng thái để tránh lệch bộ đếm và hiện rõ danh sách/số lượng sắp đồng bộ trên hộp thoại. | Đồng ý **Phương án A** (xuất Excel khớp cả 5 bộ lọc và khóa nút khi 0 kết quả); cần đồng bộ lại số liệu sheet `Position Summary` khớp với danh sách sau lọc. | Sẽ verify độc lập `BUG-UI-02`, `UI-RISK-06` và `UI-RISK-08` trên Azure Staging ngay sau khi Dev merge fix. |
