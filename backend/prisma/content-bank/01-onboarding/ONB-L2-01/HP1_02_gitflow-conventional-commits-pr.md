# Quy ước Đặt tên Branch, Conventional Commits & Template Pull Request

> **Mục tiêu bài học:** Nắm vững quy chuẩn quản lý nhánh GitFlow nội bộ, viết lịch sử commit theo chuẩn **Conventional Commits** và tạo Pull Request gọn, dễ review, khớp với quy trình Sprint 2 tuần tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 15 phút đọc & đối chiếu thực hành.

---

## 1. Mô hình Quản lý Nhánh (GitFlow Chuẩn Hóa)

Toàn bộ dự án phần mềm tại NovaTech vận hành theo mô hình **GitFlow tinh gọn** gắn với môi trường CI/CD (`develop` → Staging, `main` → Production).

### 1.1 Vai trò các nhánh chính và nhánh làm việc

| Loại nhánh | Quy ước đặt tên | Tách từ nhánh | Merge vào nhánh | Mục đích & Bảo vệ |
|---|---|---|---|---|
| **Production** | `main` | — | — | Phiên bản ổn định đang chạy Production; **cấm push trực tiếp**, chỉ nhận PR từ `develop` hoặc `hotfix/*` |
| **Tích hợp (Staging)** | `develop` | `main` | `main` (khi release) | Nhánh tích hợp Sprint hiện tại, tự động deploy lên Staging; **cấm push trực tiếp** |
| **Tính năng mới** | `feature/<ma-ticket>-<mo-ta-ngan>` | `develop` | `develop` | Phát triển User Story hoặc tính năng mới (VD: `feature/LMS-104-quiz-excel-import`) |
| **Sửa lỗi thường** | `fix/<ma-ticket>-<mo-ta-ngan>` | `develop` | `develop` | Sửa lỗi phát hiện trong Sprint hoặc trên Staging (VD: `fix/LMS-118-timezone-overdue`) |
| **Sửa lỗi khẩn Prod** | `hotfix/<ma-ticket>-<mo-ta-ngan>` | `main` | `main` **và** `develop` | Vá sự cố nghiêm trọng trên Production cần phát hành ngay ngoài chu kỳ Sprint |
| **Tài liệu / Cấu hình** | `docs/<mo-ta>` hoặc `chore/<mo-ta>` | `develop` | `develop` | Cập nhật tài liệu SRS/ADR, cấu hình CI, phụ thuộc không đổi nghiệp vụ |

### 1.2 Quy tắc đặt tên nhánh bắt buộc
- Chỉ dùng **chữ thường không dấu ASCII**, số và dấu gạch nối `-` (`kebab-case`).
- Luôn gắn mã ticket Jira (ví dụ `LMS-104`) ngay sau tiền tố loại nhánh để công cụ tự động liên kết trạng thái trên bảng Sprint.
- Xóa nhánh làm việc ngay sau khi Pull Request được merge để giữ danh sách nhánh gọn sạch.

---

## 2. Chuẩn Viết Thông điệp Commit (Conventional Commits)

Lịch sử commit rõ ràng giúp đồng đội truy vết nguyên nhân lỗi nhanh chóng (`git blame`, `git bisect`) và hỗ trợ tự động sinh Release Notes. NovaTech áp dụng chuẩn **Conventional Commits 1.0.0**:

```text
<type>(<scope>): <mô tả ngắn gọn ở dạng mệnh lệnh>

[phần thân giải thích TẠI SAO thay đổi — tùy chọn]

[footer tham chiếu ticket hoặc BREAKING CHANGE — tùy chọn]
```

### 2.1 Danh mục các `type` được phép sử dụng

| `type` | Khi nào sử dụng | Ví dụ chuẩn |
|---|---|---|
| `feat` | Thêm tính năng mới cho người dùng | `feat(quiz): ho tro nhap cau hoi tu file excel` |
| `fix` | Sửa lỗi nghiệp vụ hoặc lỗi giao diện | `fix(auth): chan refresh token da bi thu hoi` |
| `refactor` | Tái cấu trúc mã nguồn, không đổi hành vi đầu ra | `refactor(reports): tach ham tinh ty le hoan thanh` |
| `test` | Bổ sung hoặc cập nhật Unit / Integration / E2E test | `test(hrm): bo sung unit test dong bo nhan su moi` |
| `docs` | Cập nhật README, SRS, ADR hoặc tài liệu API | `docs(api): bo sung mo ta ma loi 409 conflict` |
| `chore` | Cập nhật cấu hình build, CI, dependency, script | `chore(ci): nang phien ban node len 20 lts` |
| `perf` | Cải thiện hiệu năng (truy vấn SQL, cache, render) | `perf(courses): them index cho cot skill_name` |

### 2.2 Những lỗi viết commit cần tránh
- **Tránh thông điệp mơ hồ:** `update code`, `fix bug`, `wip`, `final v2`, `sua lai`.
- **Tránh gộp nhiều vấn đề vào 1 commit lớn:** Mỗi commit nên đại diện cho một bước thay đổi nguyên tử (atomic change) có thể revert độc lập mà không làm hỏng tính năng khác.
- **Luôn kiểm tra `git diff --staged`** trước khi chạy `git commit` để không để sót `console.log`, mã gỡ lỗi tạm hoặc tệp `.env`.

---

## 3. Template Pull Request Chuẩn & Nguyên tắc Atomic PR

Một Pull Request tốt giúp người review hiểu bối cảnh trong **3 phút đầu tiên** thay vì phải đoán ý định qua hàng trăm dòng mã.

### 3.1 Nguyên tắc kích thước & phạm vi PR
- **1 PR = 1 vấn đề logic / 1 ticket:** Không trộn lẫn việc sửa lỗi, thêm tính năng mới và reformat hàng loạt tệp cũ trong cùng một PR.
- **Kích thước tối ưu:** Giữ phạm vi thay đổi gọn (khuyến nghị `<= 300–400` dòng mã nghiệp vụ). Với User Story lớn, chia thành các PR nhỏ theo từng tầng hoặc feature flag để review sớm và giảm xung đột merge.

### 3.2 Mẫu mô tả Pull Request bắt buộc tại NovaTech

```markdown
## Tóm tắt thay đổi
- Mô tả ngắn gọn 2–3 ý về vấn đề được giải quyết và cách tiếp cận chính.
- Liên kết ticket Jira: `Closes LMS-104`

## Phạm vi ảnh hưởng
- Backend: `src/quiz/quiz.service.ts` (bổ sung parser cột Giải thích)
- Database: Không thay đổi schema / Có migration `20261226_...`

## Bằng chứng kiểm thử (Evidence)
- [x] `npm run lint` & `npm run build` xanh
- [x] Unit test (`npm test`): 14/14 pass
- [x] Đã tự kiểm thử luồng chính và edge-case trên local (đính kèm ảnh/video nếu có thay đổi UI)

## Checklist tác giả tự kiểm tra trước khi gửi review
- [x] Không chứa secret, mật khẩu hay dữ liệu nhạy cảm (.env)
- [x] Đã cập nhật nhánh mới nhất từ `develop` và không còn conflict
- [x] Đã tự đọc lại toàn bộ `Files changed` trên GitHub/GitLab
```

---

## 4. Đồng bộ Nhánh & Xử lý Xung đột (Merge Conflict) An toàn

Khi nhánh `develop` có thay đổi mới trong lúc bạn đang phát triển nhánh `feature/*`, đồng bộ theo quy trình sau:

```bash
# 1. Lấy thay đổi mới nhất từ kho trung tâm
git fetch origin

# 2. Đồng bộ nhánh feature với origin/develop (ưu tiên rebase trên nhánh cá nhân)
git rebase origin/develop

# 3. Nếu có conflict: mở file xử lý cẩn thận, chạy lại test rồi tiếp tục
git add <file-da-xu-ly>
git rebase --continue

# 4. Đẩy lên nhánh feature an toàn bằng --force-with-lease (KHÔNG dùng --force trần)
git push --force-with-lease origin feature/LMS-104-quiz-excel-import
```

- **Quy tắc an toàn:** Chỉ `rebase` trên nhánh cá nhân chưa có người khác cùng commit chung; **tuyệt đối không rebase** các nhánh dùng chung (`main`, `develop`). Sau khi giải quyết conflict, **bắt buộc chạy lại build và unit test** trước khi đẩy lên PR.

---

## 5. Bảng các lỗi quy trình Git phổ biến & Cách phòng tránh

| Lỗi thường gặp | Hệ quả trong nhóm | Cách xử lý chuẩn |
|---|---|---|
| Code trực tiếp trên `develop` rồi mới nhớ ra chưa tạo nhánh | Không đẩy được lên remote do Branch Protection hoặc trộn lẫn code | Chạy `git checkout -b feature/<ticket>-<mo-ta>` trước khi commit để mang thay đổi sang nhánh mới |
| Mở PR dài 1.500 dòng gồm cả tính năng lẫn format toàn bộ file cũ | Reviewer dễ bỏ sót lỗi nghiêm trọng, kéo dài thời gian merge cả Sprint | Tách thành nhiều PR nhỏ theo từng lát cắt dọc; không reformat code cũ ngoài phạm vi task |
| Dùng `git push --force` sau khi rebase trên nhánh làm việc chung | Ghi đè và làm mất commit của đồng nghiệp | Chỉ dùng `git push --force-with-lease` trên nhánh cá nhân; nhánh làm chung ưu tiên `git merge` |

---

## 6. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Phân biệt chính xác vai trò và hướng merge của `main`, `develop`, `feature/*`, `fix/*`, `hotfix/*`.
- [ ] Viết thành thạo tiêu đề commit đúng chuẩn **Conventional Commits** (`type(scope): description`).
- [ ] Nắm vững bố cục **Template Pull Request** gồm Tóm tắt, Phạm vi, Bằng chứng kiểm thử và Checklist tự kiểm tra.
- [ ] Hiểu nguyên tắc sử dụng `git rebase` kết hợp `git push --force-with-lease` an toàn và không rebase nhánh dùng chung.

---

## 7. Tóm tắt nhanh (Key Takeaways)
- Mọi thay đổi đều đi qua nhánh riêng gắn mã ticket Jira (`feature/<ticket>-<mo-ta>`, `fix/<ticket>-<mo-ta>`) và merge vào `develop` qua Pull Request có review + CI xanh; riêng `hotfix/*` tách từ `main` phải merge ngược về cả `main` và `develop`.
- Tuân thủ **Conventional Commits** và nguyên tắc **Atomic PR** (`1 PR = 1 vấn đề logic`) giúp review nhanh, giảm bug hồi quy và dễ truy vết lịch sử.
- Sau khi xử lý merge conflict, luôn chạy lại build và unit test trước khi cập nhật PR.
