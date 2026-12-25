# Ghi chú thực hành Record, Optional, Stream API & Lambda (Java 17+)

> **Mục tiêu bài học:** Ứng dụng thành thạo các tính năng hiện đại từ Java 17+ giúp mã nguồn ngắn gọn, bất biến (immutable) và an toàn trước `NullPointerException`.

## 1. Java Record — DTO bất biến gọn nhẹ
Từ Java 16+, `record` tự động sinh constructor, getter, `equals()`, `hashCode()` và `toString()` cho lớp chứa dữ liệu bất biến:

```java
public record EmployeeDto(String employeeCode, String fullName, String skillName) {}
```

- **Ưu điểm:** Giảm 80% mã lặp (boilerplate), an toàn khi dùng trong môi trường đa luồng.
- **Lưu ý:** `record` mặc định là `final`, không thể kế thừa lớp khác (`extends`) nhưng có thể `implements` interface.

## 2. Optional — Phòng tránh NullPointerException
Thay vì trả về `null` gây lỗi lúc chạy, phương thức tìm kiếm nên trả về `Optional<T>`:

```java
User user = userRepository.findByEmail(email)
    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nhân sự"));
```

- **Tuyệt đối tránh:** Gọi trực tiếp `optional.get()` khi chưa kiểm tra `isPresent()`.
- **Nên dùng:** `orElse()`, `orElseGet()` (lazy evaluation), `orElseThrow()`, `map()`, `flatMap()`.

## 3. Stream API & Lambda Expression
Stream giúp xử lý tập hợp theo phong cách khai báo (declarative), phân tách rõ thao tác trung gian (`filter`, `map`, `sorted`) và thao tác kết thúc (`toList`, `collect`, `reduce`):

```java
List<String> passedEmails = scores.stream()
    .filter(s -> s.score() >= 70)
    .map(ScoreRecord::email)
    .distinct()
    .toList();
```

## 4. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Phân biệt được khi nào dùng `record` thay cho `class` thông thường.
- [ ] Biết dùng `orElseGet()` thay cho `orElse()` khi giá trị mặc định cần tính toán tốn chi phí.
- [ ] Viết được pipeline `stream().filter().map().toList()` không gây side-effect.
