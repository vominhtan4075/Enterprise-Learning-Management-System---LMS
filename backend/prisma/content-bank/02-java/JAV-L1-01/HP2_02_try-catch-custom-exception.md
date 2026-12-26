# Quy chuẩn Xử lý Exception & Thiết kế Custom Exception trong Dự án Java

> **Mục tiêu bài học:** Phân biệt Checked vs Unchecked Exception, sử dụng `try-with-resources` và thiết kế hệ thống Custom Exception thống nhất cho tầng Service/API.

## 1. Checked vs Unchecked Exception
| Đặc điểm | Checked Exception | Unchecked Exception (`RuntimeException`) |
|---|---|---|
| Kiểm tra tại compile-time | Bắt buộc `try-catch` hoặc `throws` | Không bắt buộc khai báo |
| Ví dụ điển hình | `IOException`, `SQLException` | `NullPointerException`, `IllegalArgumentException` |
| Khuyến nghị nghiệp vụ | Dùng khi caller có thể khôi phục lỗi | Dùng cho Business Exception trong Spring Boot (hỗ trợ rollback `@Transactional`) |

## 2. Quy chuẩn try-with-resources & Không nuốt lỗi
- Luôn dùng `try-with-resources` cho mọi tài nguyên triển khai `AutoCloseable` (File stream, DB connection) để tự động đóng kết nối kể cả khi có lỗi.
- **Cấm tuyệt đối** khối `catch (Exception e) {}` rỗng (nuốt lỗi) hoặc chỉ gọi `e.printStackTrace()`. Phải log đầy đủ ngữ cảnh bằng SLF4J (`logger.error(...)`) hoặc chuyển đổi sang Custom Exception.

## 3. Thiết kế Custom Business Exception chuẩn
```java
public class BusinessException extends RuntimeException {
    private final String errorCode;
    private final int httpStatus;

    public BusinessException(String errorCode, String message, int httpStatus) {
        super(message);
        this.errorCode = errorCode;
        this.httpStatus = httpStatus;
    }
}
```

## 4. Tóm tắt nhanh
- Ưu tiên kế thừa `RuntimeException` cho lỗi nghiệp vụ để tương thích cơ chế rollback mặc định của Spring `@Transactional`.
- Trả mã lỗi thống nhất (`errorCode`, `message`) qua `@RestControllerAdvice` thay vì lộ stack trace ra client.
