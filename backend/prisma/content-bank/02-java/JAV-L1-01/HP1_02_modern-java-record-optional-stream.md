# Ghi chú thực hành SOLID, Record, Optional, Stream API & Lambda (Java 17+)

> **Mục tiêu bài học:** Nắm vững 5 nguyên lý SOLID (bổ trợ video `HP1_01_oop-solid-thuc-te.txt`) và ứng dụng chính xác các tính năng Java hiện đại (`record`, `Optional`, Stream API, Lambda & Method Reference — chính thức từ Java 16, phổ biến từ bản LTS Java 17+) giúp mã nguồn gọn gàng, bất biến và an toàn trước `NullPointerException`.

## 1. Tóm tắt 5 nguyên lý SOLID (bổ trợ video HP1_01)
| Nguyên lý | Nội dung cốt lõi | Cách áp dụng thực tế (Spring Boot / Java) |
|---|---|---|
| **SRP** (Single Responsibility) | Mỗi lớp chỉ đảm nhận một trách nhiệm duy nhất (một lý do duy nhất để thay đổi) | Tách riêng Controller (HTTP), Service (nghiệp vụ) và Repository (truy vấn DB) |
| **OCP** (Open/Closed) | Mở cho mở rộng, đóng cho sửa đổi logic ổn định | Khi thêm phương thức thanh toán mới (ví dụ MoMo), tạo lớp mới `implements` interface chung thay vì sửa chuỗi `if/else` cũ |
| **LSP** (Liskov Substitution) | Lớp con phải thay thế được lớp cha ở mọi nơi mà không phá vỡ hợp đồng hành vi | Không ghi đè hàm lớp cha rồi ném `UnsupportedOperationException` cho hành vi lớp cha cam kết hỗ trợ |
| **ISP** (Interface Segregation) | Tách interface lớn ("fat interface") thành các interface nhỏ chuyên biệt | Lớp triển khai không bị ép cài đặt những phương thức không sử dụng |
| **DIP** (Dependency Inversion) | Module cấp cao phụ thuộc vào abstraction thay vì chi tiết cấp thấp | Service phụ thuộc interface Repository và nhận triển khai qua constructor injection để dễ thay thế và mock khi Unit Test |

## 2. Java Record — Lớp dữ liệu bất biến gọn nhẹ
`record` (chính thức từ Java 16, phổ biến ở bản LTS Java 17+) tự động sinh canonical constructor, phương thức **accessor** trùng tên component, `equals()`, `hashCode()` và `toString()`:

```java
public record EmployeeDto(String employeeCode, String fullName, List<String> skills) {
    public EmployeeDto {
        skills = List.copyOf(skills);
    }
}
```

- **Truy xuất dữ liệu đúng:** Gọi `emp.fullName()` — **không** phải `emp.getFullName()`. `record` không có tiền tố `get` và không tự sinh `setter` hay cho phép gán lại field trực tiếp.
- **Đặc điểm kế thừa:** `record` mặc định là `final` nên **không thể** `extends` lớp khác, nhưng có thể `implements` interface và khai báo phương thức tùy chỉnh.
- **Lưu ý bất biến nông (shallow immutability):** `record` giảm đáng kể mã lặp (boilerplate), nhưng nếu component là `List`, `Map` hoặc object mutable thì vẫn có thể bị thay đổi nội dung bên trong. Cần sao chép phòng thủ (như `List.copyOf(...)` trong compact constructor ở trên) trước khi dùng chung trong môi trường đa luồng.

## 3. Optional — Phòng tránh NullPointerException
Chỉ dùng `Optional<T>` làm **kiểu trả về** cho phương thức tìm kiếm có thể không có dữ liệu; tránh dùng làm field của Entity/DTO hay tham số phương thức:

```java
User user = userRepository.findByEmail(email)
    .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy nhân sự"));

String roleName = roleRepository.findByCode(code)
    .orElseGet(() -> loadDefaultRoleFromDb());

Optional<Address> address = userRepository.findByEmail(email)
    .flatMap(User::findAddress);
```

- **Tuyệt đối tránh:** Gọi trực tiếp `optional.get()` khi chưa kiểm tra `isPresent()`.
- **`orElse()` vs `orElseGet()`:** `orElse(expr)` luôn tính toán biểu thức `expr` ngay cả khi `Optional` đã có giá trị (*eager evaluation*). `orElseGet(() -> expr)` chỉ chạy `Supplier` khi `Optional` rỗng (*lazy evaluation*), nên bắt buộc dùng `orElseGet()` khi giá trị mặc định tốn chi phí (gọi DB, API ngoài).
- **`map()` vs `flatMap()`:** Nếu hàm bên trong đã trả về `Optional<Address>`, dùng `map()` sẽ bị lồng thành `Optional<Optional<Address>>`; dùng `flatMap()` để làm phẳng về `Optional<Address>`.

## 4. Stream API, Lambda Expression & Method Reference
Stream xử lý tập hợp theo phong cách khai báo (declarative), phân tách rõ **thao tác trung gian** (*intermediate*, chạy lười: `filter`, `map`, `sorted`, `distinct`) và **thao tác kết thúc** (*terminal*, kích hoạt thực thi: `toList`, `collect`, `reduce`):

```java
List<String> passedEmails = scores.stream()
    .filter(s -> s.score() >= 70)
    .map(ScoreRecord::email)
    .distinct()
    .toList();
```

- **Cơ chế đánh giá lười (lazy):** Nếu chỉ viết `stream().filter(...).map(...)` mà **không** gọi thao tác kết thúc, toàn bộ pipeline sẽ không chạy.
- **`distinct()`:** Thao tác trung gian dùng `equals()` và `hashCode()` để loại bỏ phần tử trùng lặp trong luồng kết quả mà **không làm biến đổi** danh sách `scores` gốc.
- **Lambda & Method Reference:** `s -> s.score() >= 70` là Lambda Expression; `ScoreRecord::email` là **Method Reference**, dạng rút gọn tương đương `s -> s.email()`.
- **Lưu ý `.toList()` (Java 16+):** Trả về `List` **bất biến** — gọi `.add()`/`.remove()` trên kết quả sẽ ném `UnsupportedOperationException`. Khi cần danh sách chỉnh sửa được, dùng `.collect(Collectors.toCollection(ArrayList::new))`.
- **Tránh side-effect:** Không sửa đổi collection bên ngoài (như gọi `externalList.add(...)`) bên trong `filter()`, `map()` hoặc `forEach()`.

## 5. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Giải thích và nêu được ví dụ áp dụng đúng cho cả 5 nguyên lý SOLID (SRP, OCP, LSP, ISP, DIP).
- [ ] Truy xuất đúng accessor của `record` (`emp.fullName()`), phân biệt được bất biến nông và biết dùng `List.copyOf()` trong compact constructor.
- [ ] Phân biệt được `orElse()` vs `orElseGet()` (eager vs lazy), `map()` vs `flatMap()` trên `Optional`, và tránh gọi trực tiếp `get()`.
- [ ] Phân biệt được thao tác trung gian vs kết thúc của Stream, giải thích được `distinct()`, Method Reference (`ScoreRecord::email`) và đặc tính bất biến của `.toList()`.
- [ ] Viết được pipeline Stream không gây side-effect lên dữ liệu bên ngoài.