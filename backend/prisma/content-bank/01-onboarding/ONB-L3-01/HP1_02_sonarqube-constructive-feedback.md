# Cách Đọc Báo cáo SonarQube & Nghệ thuật Góp ý Xây dựng (Constructive Feedback)

> **Mục tiêu bài học:** Biết cách đọc hiểu các chỉ số cốt lõi và Quality Gate trên **SonarQube** để ưu tiên xử lý nợ kỹ thuật đúng trọng tâm, đồng thời thực hành văn hóa **Constructive Feedback** trong Code Review và hướng dẫn đồng đội tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 15 phút đọc & thực hành phân tích tình huống.

---

## 1. Hiểu đúng Báo cáo SonarQube & Nguyên tắc Clean as You Code

Trong quy trình CI/CD tại NovaTech, mọi Pull Request vào `develop` và `main` đều được quét phân tích mã tĩnh tự động bằng **SonarQube**. Mục tiêu không phải là chạy đua xóa hết cảnh báo lịch sử trong một ngày, mà là áp dụng triết lý **Clean as You Code**: đảm bảo **100% mã nguồn mới (New Code)** trên mỗi PR phải vượt qua **Quality Gate**.

### 1.1 Bốn nhóm chỉ số trọng yếu trên bảng điều khiển SonarQube

| Nhóm chỉ số | Ý nghĩa thực tế | Ngưỡng Quality Gate chuẩn NovaTech (New Code) | Mức độ ưu tiên xử lý |
|---|---|---|---|
| **Bugs (Reliability)** | Đoạn mã có khả năng gây lỗi khi chạy (NullPointer, đóng thiếu tài nguyên, điều kiện luôn đúng/sai) | `0` New Bugs (Rating **A**) | **Bắt buộc sửa trước khi merge** |
| **Vulnerabilities & Security Hotspots** | Lỗ hổng bảo mật (SQL Injection, XSS, hard-coded secret, thuật toán băm yếu) và điểm nhạy cảm cần con người rà soát | `0` Vulnerabilities (Rating **A**); `100%` Security Hotspots đã được review | **Khẩn cấp — Không được bỏ qua** |
| **Code Smells (Maintainability)** | Mã khó đọc, hàm quá phức tạp (**Cognitive Complexity** cao), biến thừa, cấu trúc khó bảo trì | Maintainability Rating **A** (Technical Debt Ratio `<= 5%`) | Xử lý các mức `Blocker / Critical / Major` ngay trong PR |
| **Coverage & Duplications** | Tỷ lệ dòng mã mới được phủ bởi Unit/Integration Test và tỷ lệ đoạn mã lặp lại | Line Coverage trên New Code **`>= 80%`**; Duplicated Lines **`<= 3%`** | Bổ sung test cho luồng chính và edge-case; tách helper khi lặp `>= 3` lần |

### 1.2 Phân biệt Security Vulnerability và Security Hotspot
- **Vulnerability:** Hệ thống phân tích xác định chắc chắn có lỗi bảo mật cần sửa mã nguồn (ví dụ: nối chuỗi trực tiếp vào truy vấn SQL).
- **Security Hotspot:** Một điểm mã có liên quan đến bảo mật nhưng cần kỹ sư đọc bối cảnh để xác nhận (ví dụ: cấu hình CORS, hàm tạo số ngẫu nhiên, biểu thức chính quy có nguy cơ ReDoS). Người phát triển phải bấm vào SonarQube để chọn `Fixed` (nếu có rủi ro) hoặc `Safe` kèm lý do rõ ràng (nếu đã được kiểm soát).

### 1.3 Đọc chỉ số Cognitive Complexity thay vì chỉ đếm số dòng hàm
Một hàm 40 dòng nhưng có 4 tầng `if/else` lồng trong vòng lặp sẽ có **Cognitive Complexity** rất cao và rất dễ phát sinh lỗi khi sửa đổi. Cách giảm nhanh độ phức tạp nhận thức là dùng **Guard Clause (`early return`)** và tách bước nghiệp vụ rõ nghĩa:

```typescript
// Trước refactor: lồng sâu nhiều tầng if/else (Cognitive Complexity cao)
function canSubmitQuiz(user: User, attempt: Attempt, quiz: Quiz): boolean {
  if (user.isActive) {
    if (quiz.isPublished) {
      if (attempt.status === 'IN_PROGRESS') {
        if (attempt.attemptNumber <= quiz.maxAttempts) {
          return true;
        }
      }
    }
  }
  return false;
}

// Sau refactor: phẳng, dễ đọc với Guard Clause (Cognitive Complexity thấp)
function canSubmitQuiz(user: User, attempt: Attempt, quiz: Quiz): boolean {
  if (!user.isActive || !quiz.isPublished) return false;
  if (attempt.status !== 'IN_PROGRESS') return false;
  return attempt.attemptNumber <= quiz.maxAttempts;
}
```

### 1.4 Quy tắc xử lý False Positive trên SonarQube
- **Không tùy tiện dùng `// NOSONAR` hay `@SuppressWarnings`** để qua mặt Quality Gate cho nhanh.
- Nếu thực sự là cảnh báo sai (False Positive) do đặc thù framework, hãy đánh dấu trên giao diện SonarQube kèm **lý do kỹ thuật cụ thể** để Reviewer kiểm chứng trong cùng PR.

---

## 2. Nghệ thuật Góp ý Xây dựng (Constructive Feedback) trong Code Review

Mục tiêu của Code Review là **nâng chất lượng hệ thống và chia sẻ tri thức giữa các thành viên**, không phải để phán xét năng lực cá nhân. Một nhận xét thiếu tinh tế có thể khiến nhân sự mới e ngại mở PR hoặc phòng thủ thay vì tiếp thu.

### 2.1 Nguyên tắc 4C khi viết bình luận Code Review
1. **Code, not Person (Tập trung vào mã nguồn, không công kích cá nhân):** Dùng chủ ngữ trung tính (`"Đoạn truy vấn này có thể gây N+1..."` thay vì `"Sao bạn lại viết vòng lặp query dở thế này?"`).
2. **Clarity & Reason (Chỉ rõ TẠI SAO):** Luôn nêu hệ quả kỹ thuật (hiệu năng, bảo mật, khó bảo trì, sai yêu cầu nghiệp vụ) thay vì chỉ nói cảm tính `"Đổi lại giúp mình"`.
3. **Concrete Suggestion (Đề xuất hướng giải quyết cụ thể):** Khi phát hiện vấn đề, gợi ý ngắn gọn giải pháp hoặc đoạn mã tham khảo để tác giả hiểu ngay phương án tối ưu.
4. **Categorized Priority (Phân loại rõ mức độ bắt buộc bằng nhãn tiền tố):**

| Nhãn tiền tố | Ý nghĩa đối với tác giả PR | Có chặn merge không? |
|---|---|---|
| `[blocker]` | Lỗi logic, lỗ hổng bảo mật/IDOR, mất dữ liệu, vi phạm AC | **Có** — Bắt buộc sửa trước khi Approve |
| `[suggestion]` | Đề xuất cải thiện cấu trúc, hiệu năng hoặc khả năng mở rộng đáng kể | Trao đổi thống nhất; nên áp dụng trong PR hoặc tạo ticket follow-up |
| `[question]` | Cần tác giả làm rõ bối cảnh nghiệp vụ hoặc lý do chọn giải pháp | Chờ tác giả giải đáp để cùng hiểu chung |
| `[nit]` | Góp ý nhỏ về đặt tên, chính tả comment, định dạng phụ | **Không chặn merge** — Tác giả tự cân nhắc sửa |
| `[praise]` | Ghi nhận đoạn code sạch, test kỹ hoặc cách xử lý hay | Khuyến khích tinh thần học hỏi trong nhóm |

### 2.2 Bảng đối chiếu nhận xét nên tránh vs. Constructive Feedback chuẩn

| Nhận xét chưa đạt (Gây phòng thủ) | Nhận xét xây dựng (Constructive Feedback) |
|---|---|
| *"Code chỗ này viết rối quá, làm lại đi."* | *"`[suggestion]` Hàm `processEnrollment` hiện lồng 4 tầng `if/else` (Cognitive Complexity = 18). Mình gợi ý tách phần kiểm tra điều kiện tiên quyết bằng `early return` để dễ đọc và dễ viết unit test cho từng nhánh lỗi."* |
| *"Thiếu check quyền rồi, sao không cẩn thận gì hết?"* | *"`[blocker]` Endpoint `PATCH /courses/:id` hiện chưa kiểm tra `course.createdById === currentUser.id` cho vai trò `TRAINER`, dễ dẫn tới lỗi IDOR khi Trainer khác sửa nháp khóa học. Cần bổ sung kiểm tra quyền ở tầng Service kèm 1 unit test trả `403`."* |
| *"Đặt tên biến kiểu gì thế?"* | *"`[nit]` Biến `d` ở dòng 42 hơi ngắn; đổi sang `remainingDays` sẽ giúp người đọc sau nắm ngay đơn vị thời gian mà không cần kéo lên xem khai báo."* |

---

## 3. Vai trò của RFC / ADR và Mentoring cho Kỹ sư Senior (`L3`)

Ở cấp độ Senior (`ONB-L3-01`), đóng góp không chỉ dừng ở việc tự viết mã sạch mà còn mở rộng sang thiết kế kỹ thuật và nâng tầm đội ngũ:
- **RFC (Request for Comments):** Bản đề xuất thiết kế viết *trước khi code* các thay đổi kiến trúc lớn, nêu rõ Bối cảnh, Mục tiêu / Ngoài phạm vi (Non-Goals), Phương án đề xuất, Các phương án đã cân nhắc và Rủi ro triển khai để cả nhóm phản biện bất đồng bộ.
- **ADR (Architecture Decision Record):** Bản ghi lịch sử gọn nhẹ (`docs/adr/NNN-ten.md`) chốt lại **Status – Context – Decision – Consequences** sau khi thống nhất, lưu cùng kho Git để các thế hệ kỹ sư sau hiểu rõ *vì sao* hệ thống chọn giải pháp đó.
- **Mentoring hiệu quả:** Đặt câu hỏi gợi mở giúp Junior tự tìm nguyên nhân gốc thay vì ngồi gõ hộ toàn bộ code; kết hợp Pair Programming cho các bài toán khó và phản hồi định kỳ bằng ví dụ cụ thể.

---

## 4. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Phân biệt được 4 nhóm chỉ số SonarQube (**Bugs, Vulnerabilities/Hotspots, Code Smells, Coverage/Duplications**) và triết lý **Clean as You Code**.
- [ ] Biết dùng **Guard Clause (`early return`)** để giảm Cognitive Complexity và không lạm dụng `NOSONAR`.
- [ ] Áp dụng thành thạo nhãn mức độ (`[blocker]`, `[suggestion]`, `[question]`, `[nit]`, `[praise]`) cùng nguyên tắc 4C khi review PR.
- [ ] Phân biệt rõ mục đích giữa **RFC** (đề xuất thảo luận trước khi làm) và **ADR** (lưu vết quyết định kiến trúc dài hạn).

---

## 5. Tóm tắt nhanh (Key Takeaways)
- **SonarQube Quality Gate** tập trung vào mã nguồn mới (New Code): `0` Bugs, `0` Vulnerabilities, `100%` Security Hotspots đã rà soát và Line Coverage `>= 80%`.
- **Constructive Feedback** luôn hướng vào mã nguồn, nêu rõ lý do kỹ thuật, đề xuất phương án cụ thể và gắn nhãn ưu tiên (`[blocker]` vs `[nit]`).
- Kết hợp **RFC** (thảo luận trước khi triển khai) và **ADR** (ghi nhận quyết định lâu dài) giúp giảm tranh cãi cảm tính và giữ tri thức kiến trúc bền vững cho nhóm.
