# Kiến trúc Phân tầng (Layered Architecture), DTO/MapStruct và Xử lý Ngoại lệ Tập trung

| Thông tin | Chi tiết |
| :--- | :--- |
| **Mã khóa học** | `JAV-L2-01` — SQL, Spring Data JPA & RESTful API |
| **Học phần** | HP2 — Xây dựng RESTful API chuẩn với Spring Boot |
| **Thứ tự bài học** | Bài 2 / 3 (sau PDF Chuẩn REST, JSON, HTTP Status & Swagger) |
| **Loại học liệu** | `MARKDOWN` (UTF-8) |
| **Thời lượng ước tính** | 20 phút |
| **Đường dẫn kho học liệu** | `02-java/JAV-L2-01/HP2_02_layered-architecture-dto-exception.md` |
| **Phiên bản** | `v1.0` — 2026-12-26 |

---

## Mục lục

1. [Mục tiêu học tập](#1-mục-tiêu-học-tập)
2. [Kiến trúc phân tầng chuẩn & ranh giới trách nhiệm](#2-kiến-trúc-phân-tầng-chuẩn--ranh-giới-trách-nhiệm)
3. [Constructor Injection thay cho Field Injection](#3-constructor-injection-thay-cho-field-injection)
4. [Thiết kế DTO với Java Record & ánh xạ compile-time bằng MapStruct](#4-thiết-kế-dto-với-java-record--ánh-xạ-compile-time-bằng-mapstruct)
5. [Bean Validation với @Valid & chuẩn hóa lỗi đầu vào](#5-bean-validation-với-valid--chuẩn-hóa-lỗi-đầu-vào)
6. [Xử lý ngoại lệ tập trung với @RestControllerAdvice & nguyên tắc bảo mật](#6-xử-lý-ngoại-lệ-tập-trung-với-restcontrolleradvice--nguyên-tắc-bảo-mật)
7. [Những lỗi thường gặp (Common Pitfalls)](#7-những-lỗi-thường-gặp-common-pitfalls)
8. [Checklist áp dụng & Ôn tập nhanh](#8-checklist-áp-dụng--ôn-tập-nhanh)
9. [Bài tập thực hành & Tài liệu tham khảo](#9-bài-tập-thực-hành--tài-liệu-tham-khảo)

---

## 1. Mục tiêu học tập

Sau khi hoàn thành bài học này, học viên có thể:

- Phân tách rạch ròi trách nhiệm giữa `Controller`, `Service`, `Repository` và `GlobalExceptionHandler`.
- Áp dụng Constructor Injection với biến `final` để tăng tính bất biến, phát hiện sớm vòng lặp phụ thuộc và dễ viết Unit Test.
- Thiết kế DTO bất biến bằng Java `record` và chuyển đổi dữ liệu type-safe lúc biên dịch bằng MapStruct.
- Kích hoạt Bean Validation (`@Valid`) và bắt `MethodArgumentNotValidException` trả JSON chuẩn hóa.
- Cài đặt `@RestControllerAdvice` xử lý ngoại lệ tập trung, phân biệt rõ mã HTTP (`400`, `404`, `409`, `422`, `500`) và bảo mật tuyệt đối không để lộ stack trace ra client.

---

## 2. Kiến trúc phân tầng chuẩn & ranh giới trách nhiệm

```text
HTTP Request (JSON)
        |
        v
+-------------------------------------------------------------+
| Controller Layer (@RestController)                          |
| - Định tuyến URL, HTTP Method & Status Code                 |
| - Kích hoạt Bean Validation (@Valid) trên Request DTO       |
| - KHÔNG chứa business rule, KHÔNG gọi thẳng Repository      |
+-------------------------------------------------------------+
        |
        v (Request DTO)
+-------------------------------------------------------------+
| Service Layer (@Service + @Transactional)                   |
| - Kiểm tra quy tắc nghiệp vụ (BR-01, BR-02, BR-03...)       |
| - Quản lý ranh giới giao dịch (@Transactional)              |
| - Ánh xạ Entity <-> DTO qua MapStruct                       |
| - Ném BusinessException / ConflictException có mã lỗi rõ    |
+-------------------------------------------------------------+
        |
        v (Entity)
+-------------------------------------------------------------+
| Repository Layer (Spring Data JPA)                          |
| - Truy vấn CSDL, JOIN FETCH, EntityGraph, Pagination        |
+-------------------------------------------------------------+
```

Tất cả ngoại lệ đi ngược lên từ tầng Service hoặc tầng Web đều được chặn bởi **một điểm duy nhất** là `@RestControllerAdvice` để ánh xạ thành phản hồi JSON thống nhất kèm mã HTTP chính xác.

| Tình huống lỗi | Ngoại lệ gợi ý | HTTP Status |
| :--- | :--- | :--- |
| Sai cú pháp / thiếu trường bắt buộc `@Valid` | `MethodArgumentNotValidException` | `400 Bad Request` |
| Không tìm thấy khóa học / bài học | `ResourceNotFoundException` | `404 Not Found` |
| Trùng mã khóa học (`code` đã tồn tại) | `DuplicateResourceException` | `409 Conflict` |
| Vi phạm quy tắc mở khóa tuần tự `BR-02` | `BusinessRuleException` | `422 Unprocessable Entity` |
| Lỗi hệ thống không lường trước | `Exception` | `500 Internal Server Error` |

---

## 3. Constructor Injection thay cho Field Injection

**Nên tránh** dùng `@Autowired` trực tiếp trên field vì field không thể `final`, khó khởi tạo đối tượng bằng `new` trong Unit Test thuần Java và che giấu việc một class đang phụ thuộc quá nhiều service khác.

**Chuẩn khuyến nghị:** Constructor Injection kết hợp field `private final`.

```java
@Service
public class CourseService {

    private final CourseRepository courseRepository;
    private final CourseMapper courseMapper;

    public CourseService(CourseRepository courseRepository, CourseMapper courseMapper) {
        this.courseRepository = courseRepository;
        this.courseMapper = courseMapper;
    }

    @Transactional
    public CourseResponse createCourse(CreateCourseRequest request) {
        if (courseRepository.existsByCode(request.code())) {
            throw new DuplicateResourceException("COURSE_CODE_EXISTS", "Mã khóa học đã tồn tại: " + request.code());
        }
        Course entity = courseMapper.toEntity(request);
        Course saved = courseRepository.save(entity);
        return courseMapper.toResponse(saved);
    }
}
```

Lợi ích chính của Constructor Injection:

- Đảm bảo bean luôn đầy đủ dependency ngay lúc khởi tạo (tránh `NullPointerException`).
- Hỗ trợ khai báo biến `final` bất biến (thread-safe).
- Spring phát hiện sớm vòng lặp phụ thuộc (circular dependency) ngay khi khởi động ứng dụng.
- Viết Unit Test bằng JUnit 5 + Mockito gọn nhẹ mà không cần khởi động Spring Context.

---

## 4. Thiết kế DTO với Java Record & ánh xạ compile-time bằng MapStruct

### 4.1. Định nghĩa Request/Response DTO bằng `record`

```java
public record CreateCourseRequest(
        @NotBlank(message = "Mã khóa học không được để trống")
        @Size(max = 30, message = "Mã khóa học tối đa 30 ký tự")
        String code,

        @NotBlank(message = "Tên khóa học không được để trống")
        @Size(max = 160, message = "Tên khóa học tối đa 160 ký tự")
        String title,

        @Min(value = 1, message = "Thời lượng tối thiểu 1 phút")
        int durationMinutes
) {}

public record CourseResponse(
        Long id,
        String code,
        String title,
        int durationMinutes,
        String status
) {}
```

### 4.2. MapStruct vs BeanUtils / ModelMapper

| Tiêu chí | MapStruct | BeanUtils / ModelMapper |
| :--- | :--- | :--- |
| Cơ chế chuyển đổi | Sinh mã Java trực tiếp lúc **compile-time** | Dùng **reflection** lúc runtime |
| Hiệu năng | Nhanh ngang gọi getter/setter thủ công | Chậm hơn và tốn CPU/memory allocation |
| Phát hiện lỗi | Báo lỗi thiếu/sai kiểu ngay khi biên dịch | Chỉ phát hiện khi chạy thật (nguy cơ field bị `null` ngầm) |

```java
@Mapper(componentModel = "spring", unmappedTargetPolicy = ReportingPolicy.IGNORE)
public interface CourseMapper {

    @Mapping(target = "id", ignore = true)
    @Mapping(target = "status", constant = "DRAFT")
    Course toEntity(CreateCourseRequest request);

    CourseResponse toResponse(Course course);
}
```

---

## 5. Bean Validation với @Valid & chuẩn hóa lỗi đầu vào

Đặt `@Valid` ngay trước `@RequestBody` tại Controller để kích hoạt Hibernate Validator kiểm tra các ràng buộc `@NotBlank`, `@Size`, `@Min`, `@Email`. Nếu dữ liệu sai, Spring ném `MethodArgumentNotValidException` chứa danh sách `FieldError` chi tiết.

```java
@RestController
@RequestMapping("/api/v1/courses")
public class CourseController {

    private final CourseService courseService;

    public CourseController(CourseService courseService) {
        this.courseService = courseService;
    }

    @PostMapping
    public ResponseEntity<CourseResponse> createCourse(@Valid @RequestBody CreateCourseRequest request) {
        CourseResponse created = courseService.createCourse(request);
        URI location = URI.create("/api/v1/courses/" + created.id());
        return ResponseEntity.created(location).body(created);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCourse(@PathVariable Long id) {
        courseService.deleteCourse(id);
        return ResponseEntity.noContent().build();
    }
}
```

---

## 6. Xử lý ngoại lệ tập trung với @RestControllerAdvice & nguyên tắc bảo mật

### 6.1. Cấu trúc payload lỗi chuẩn hóa

```java
public record ErrorResponse(
        String errorCode,
        String message,
        Map<String, String> fieldErrors,
        Instant timestamp
) {}
```

### 6.2. Triển khai `GlobalExceptionHandler`

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ErrorResponse> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new LinkedHashMap<>();
        for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {
            errors.put(fieldError.getField(), fieldError.getDefaultMessage());
        }
        ErrorResponse body = new ErrorResponse(
                "VALIDATION_ERROR",
                "Dữ liệu đầu vào không hợp lệ",
                errors,
                Instant.now()
        );
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    @ExceptionHandler(DuplicateResourceException.class)
    public ResponseEntity<ErrorResponse> handleConflict(DuplicateResourceException ex) {
        ErrorResponse body = new ErrorResponse(ex.getErrorCode(), ex.getMessage(), Map.of(), Instant.now());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
    }

    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<ErrorResponse> handleBusinessRule(BusinessRuleException ex) {
        ErrorResponse body = new ErrorResponse(ex.getErrorCode(), ex.getMessage(), Map.of(), Instant.now());
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(body);
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<ErrorResponse> handleNotFound(ResourceNotFoundException ex) {
        ErrorResponse body = new ErrorResponse(ex.getErrorCode(), ex.getMessage(), Map.of(), Instant.now());
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(body);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpected(Exception ex) {
        log.error("Unhandled server exception", ex);
        ErrorResponse body = new ErrorResponse(
                "INTERNAL_SERVER_ERROR",
                "Hệ thống đang gặp sự cố, vui lòng thử lại sau",
                Map.of(),
                Instant.now()
        );
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }
}
```

### 6.3. Nguyên tắc bảo mật bắt buộc ở handler tổng quát

Trong `@ExceptionHandler(Exception.class)`:

- **Bắt buộc** ghi đầy đủ stack trace phía server bằng **SLF4J** (`log.error("...", ex)`) để đội ngũ vận hành điều tra.
- **Tuyệt đối không** trả `ex.getMessage()` của lỗi SQL/Java nội bộ hoặc stack trace ra client, tránh làm lộ tên class, phiên bản thư viện, câu lệnh SQL hoặc cấu trúc bảng.

---

## 7. Những lỗi thường gặp (Common Pitfalls)

| Lỗi thường gặp | Hậu quả | Cách khắc phục |
| :--- | :--- | :--- |
| Đặt `try-catch` lặp lại trong từng method Controller | Code trùng lặp, định dạng lỗi không đồng nhất | Tập trung toàn bộ tại `@RestControllerAdvice` |
| Đặt logic nghiệp vụ / `@Transactional` ở Controller | Khó tái sử dụng và phá vỡ ranh giới giao dịch | Đẩy toàn bộ về tầng `Service` |
| Dùng `@Autowired` trực tiếp trên field | Khó test, cho phép object ở trạng thái chưa đầy đủ | Chuyển sang Constructor Injection + `final` |
| Quên `@Valid` trước `@RequestBody` | Các annotation `@NotBlank`, `@Min` hoàn toàn không chạy | Luôn thêm `@Valid` trên parameter Controller |
| Trả `200 OK` kèm text `"ERROR"` cho lỗi hệ thống | Frontend và hệ thống monitoring không nhận diện được lỗi | Trả đúng mã HTTP `4xx`/`5xx` |
| Trả nguyên stack trace trong `500` response | Rủi ro bảo mật nghiêm trọng (Information Disclosure) | Log nội bộ SLF4J, trả thông báo tổng quát |

---

## 8. Checklist áp dụng & Ôn tập nhanh

- [ ] Controller chỉ lo HTTP routing, `@Valid` DTO và trả `ResponseEntity` đúng mã (`200`, `201`, `204`).
- [ ] Service chứa toàn bộ kiểm tra nghiệp vụ và `@Transactional`.
- [ ] Sử dụng Constructor Injection (`private final`) thay vì `@Autowired` field.
- [ ] Sử dụng DTO `record` + MapStruct compile-time mapping thay vì trả Entity hoặc dùng reflection mapper.
- [ ] Có `@RestControllerAdvice` bắt `MethodArgumentNotValidException` (`400`), `Conflict` (`409`), `BusinessRule` (`422`), `NotFound` (`404`), `Exception` (`500`).
- [ ] `handleUnexpected(Exception.class)` ghi log đầy đủ phía server và trả thông điệp an toàn ra client.

---

## 9. Bài tập thực hành & Tài liệu tham khảo

**Bài tập áp dụng (bối cảnh Corporate LMS - NovaTech Solutions):**

1. Xây dựng endpoint `POST /api/v1/enrollments/{enrollmentId}/lessons/{lessonId}/complete` tuân thủ 3 tầng `Controller -> Service -> Repository`: nếu bài học trước chưa hoàn thành, Service ném `BusinessRuleException("BR_02_LOCKED", ...)` và `@RestControllerAdvice` trả `422 Unprocessable Entity`.
2. Bổ sung `CreateQuizRequest` với validation `@Min(1)`, `@Max(100)` cho `passingScore` (mặc định `70`), kiểm tra phản hồi `400 Bad Request` chứa chi tiết từng field lỗi khi truyền dữ liệu sai.

**Tài liệu chính thức:**

- Spring Boot Docs — Error Handling & `@RestControllerAdvice`
- Jakarta Bean Validation Specification & Hibernate Validator
- MapStruct Reference Guide (Spring Component Model)