# Quy chuẩn Xử lý Exception & Thiết kế Custom Exception trong Dự án Java

> **Mục tiêu bài học:** Phân biệt Checked vs Unchecked Exception, áp dụng `try-with-resources`, tuân thủ quy chuẩn logging SLF4J và thiết kế Custom Business Exception thống nhất cùng `@RestControllerAdvice` cho tầng Service/API.

## 1. Checked vs Unchecked Exception
| Đặc điểm | Checked Exception | Unchecked Exception (`RuntimeException`) |
|---|---|---|
| Kiểm tra tại compile-time | Bắt buộc `try-catch` hoặc khai báo `throws` | Không bắt buộc khai báo |
| Ví dụ điển hình | `IOException`, `SQLException` | `NullPointerException`, `IllegalArgumentException`, `ArithmeticException`, `IndexOutOfBoundsException`, `IllegalStateException` |
| Khuyến nghị nghiệp vụ | Dùng khi caller có thể chủ động khôi phục lỗi | Dùng cho Business Exception trong Spring Boot |
| Hành vi `@Transactional` mặc định | **Không** tự rollback (phải cấu hình `rollbackFor`) | **Tự động rollback** với `RuntimeException` và `Error` |

## 2. Quy chuẩn try-with-resources & Không nuốt lỗi
- Luôn dùng `try-with-resources` cho mọi tài nguyên triển khai `AutoCloseable` (hoặc `Closeable`, như File stream, DB connection) để JVM tự động gọi `close()` kể cả khi phát sinh lỗi:

```java
try (var input = Files.newInputStream(filePath)) {
    return input.readAllBytes();
} catch (IOException ex) {
    logger.error("Không thể đọc file cấu hình tại path={}", filePath, ex);
    throw new BusinessException("FILE_READ_ERROR", "Không thể đọc tệp dữ liệu", 500, ex);
}
```

- **Cấm tuyệt đối** khối `catch (Exception e) {}` rỗng (nuốt lỗi làm mất ngữ cảnh sự cố) hoặc chỉ gọi `e.printStackTrace()`.
- Luôn ghi log đầy đủ ngữ cảnh bằng SLF4J (truyền đối tượng ngoại lệ làm tham số cuối để giữ nguyên stack trace) và giữ `cause` gốc khi chuyển đổi sang Custom Exception.

## 3. Thiết kế Custom Business Exception chuẩn
Cung cấp getter để tầng xử lý lỗi tập trung đọc được `errorCode` và `httpStatus`, đồng thời hỗ trợ constructor giữ `Throwable cause`:

```java
public class BusinessException extends RuntimeException {
    private final String errorCode;
    private final int httpStatus;

    public BusinessException(String errorCode, String message, int httpStatus) {
        super(message);
        this.errorCode = errorCode;
        this.httpStatus = httpStatus;
    }

    public BusinessException(String errorCode, String message, int httpStatus, Throwable cause) {
        super(message, cause);
        this.errorCode = errorCode;
        this.httpStatus = httpStatus;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public int getHttpStatus() {
        return httpStatus;
    }
}
```

## 4. Xử lý lỗi tập trung qua `@RestControllerAdvice`
Chuẩn hóa JSON trả về (`errorCode`, `message`) đúng HTTP status và tuyệt đối **không** lộ stack trace ra phía client:

```java
public record ErrorResponse(String errorCode, String message) {}

@RestControllerAdvice
public class GlobalExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ErrorResponse> handleBusiness(BusinessException ex) {
        log.warn("Lỗi nghiệp vụ code={}: {}", ex.getErrorCode(), ex.getMessage());
        ErrorResponse body = new ErrorResponse(ex.getErrorCode(), ex.getMessage());
        return ResponseEntity.status(ex.getHttpStatus()).body(body);
    }
}
```

## 5. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Phân biệt đúng các cặp Checked Exception (`IOException`, `SQLException`) và Unchecked Exception (`RuntimeException`).
- [ ] Giải thích được vì sao Business Exception kế thừa `RuntimeException` để khớp cơ chế rollback mặc định của Spring `@Transactional`.
- [ ] Biết dùng `try-with-resources` cho tài nguyên triển khai `AutoCloseable` / `Closeable`.
- [ ] Không viết `catch` rỗng hay `e.printStackTrace()`; truyền `ex` vào SLF4J và giữ `cause` khi wrap exception.
- [ ] Trả lỗi có cấu trúc (`errorCode`, `message`) qua `@RestControllerAdvice`, không lộ stack trace ra client.