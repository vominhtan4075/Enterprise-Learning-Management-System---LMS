# Unit Testing với JUnit 5, Mockito, Mô hình AAA và Code Coverage

| Thông tin | Chi tiết |
| :--- | :--- |
| **Mã khóa học** | `JAV-L2-02` — Spring Security, JWT & Unit Testing |
| **Học phần** | HP2 — Unit Testing với JUnit 5, Mockito & Code Coverage |
| **Thứ tự bài học** | Bài 1 / 2 (trước Quiz HP2) |
| **Loại học liệu** | `MARKDOWN` (UTF-8) |
| **Thời lượng ước tính** | 20 phút |
| **Đường dẫn kho học liệu** | `02-java/JAV-L2-02/HP2_01_junit5-mockito-aaa-coverage.md` |
| **Phiên bản** | `v1.0` — 2026-12-26 |

---

## Mục lục

1. [Mục tiêu học tập](#1-mục-tiêu-học-tập)
2. [Nguyên lý FIRST & cấu trúc AAA (Arrange – Act – Assert)](#2-nguyên-lý-first--cấu-trúc-aaa-arrange--act--assert)
3. [Vòng đời JUnit 5 & tích hợp MockitoExtension](#3-vòng-đời-junit-5--tích-hợp-mockitoextension)
4. [Mocking thực chiến: @Mock, @Spy, @InjectMocks, verify & ArgumentCaptor](#4-mocking-thực-chiến-mock-spy-injectmocks-verify--argumentcaptor)
5. [Kiểm thử giá trị biên (BVA) với @ParameterizedTest](#5-kiểm-thử-giá-trị-biên-bva-với-parameterizedtest)
6. [Spring Boot Test Slices (@WebMvcTest, @DataJpaTest, @SpringBootTest)](#6-spring-boot-test-slices-webmvctest-datajpatest-springboottest)
7. [Line Coverage vs Branch Coverage & hiểu đúng mục tiêu 90%](#7-line-coverage-vs-branch-coverage--hiểu-đúng-mục-tiêu-90)
8. [Những lỗi thường gặp (Common Pitfalls)](#8-những-lỗi-thường-gặp-common-pitfalls)
9. [Checklist áp dụng & Ôn tập nhanh](#9-checklist-áp-dụng--ôn-tập-nhanh)
10. [Bài tập thực hành & Tài liệu tham khảo](#10-bài-tập-thực-hành--tài-liệu-tham-khảo)

---

## 1. Mục tiêu học tập

Sau khi hoàn thành bài học này, học viên có thể:

- Viết Unit Test sạch theo nguyên lý **FIRST** và cấu trúc chuẩn **AAA (Arrange – Act – Assert)**.
- Tách bạch rõ khi nào dùng `@Mock`, `@Spy`, `@InjectMocks`, `assertThrows`, `verify(..., never())` và `ArgumentCaptor<T>`.
- Thiết kế bộ dữ liệu biên (**Boundary Value Analysis — BVA**) gọn gàng bằng `@ParameterizedTest` + `@CsvSource` cho quy tắc chấm điểm `BR-01` (`score >= 70.00`).
- Chọn đúng test slice của Spring Boot (`@WebMvcTest`, `@DataJpaTest`, `@SpringBootTest`) để tối ưu tốc độ CI/CD.
- Phân biệt **Branch Coverage** với **Line Coverage** và tránh bẫy "chạy cho có coverage".

---

## 2. Nguyên lý FIRST & cấu trúc AAA (Arrange – Act – Assert)

Một Unit Test chất lượng cao phải thỏa mãn bộ tiêu chí **FIRST**:

| Chữ cái | Ý nghĩa | Thực hành cụ thể |
| :--- | :--- | :--- |
| **F** — Fast | Nhanh | Chạy thuần Java (ms), không khởi động Spring Context hay kết nối DB thật |
| **I** — Independent / Isolated | Độc lập | Không phụ thuộc thứ tự chạy; reset dữ liệu trước từng test |
| **R** — Repeatable | Lặp lại ổn định | Luôn cho cùng kết quả trên mọi máy (local, CI) và mọi múi giờ |
| **S** — Self-validating | Tự kiểm chứng | Dùng assertion tự động (`assertEquals`, `assertThrows`), không soi `System.out` |
| **T** — Timely | Kịp thời | Viết song song cùng tính năng hoặc ngay khi sửa bug |

Cấu trúc chuẩn **AAA**:

- **Arrange**: Khởi tạo dữ liệu đầu vào và stub hành vi cho các `@Mock`.
- **Act**: Gọi duy nhất phương thức đang cần kiểm thử (System Under Test — SUT).
- **Assert**: Kiểm tra kết quả trả về, ngoại lệ và tương tác mock (`verify`).

---

## 3. Vòng đời JUnit 5 & tích hợp MockitoExtension

| Annotation | Tần suất thực thi | Mục đích sử dụng |
| :--- | :--- | :--- |
| `@BeforeAll` | 1 lần trước toàn bộ class test | Khởi tạo tài nguyên nặng dùng chung bất biến |
| `@BeforeEach` | Trước **mỗi** method `@Test` | Reset dữ liệu test đảm bảo độc lập, không nhiễm trạng thái chéo |
| `@AfterEach` | Sau **mỗi** method `@Test` | Dọn dẹp trạng thái cục bộ (ThreadLocal, temp file) |
| `@AfterAll` | 1 lần sau toàn bộ class test | Đóng tài nguyên chung |

Gắn `@ExtendWith(MockitoExtension.class)` trên class test để JUnit 5 tự động khởi tạo `@Mock`, `@Spy`, `@InjectMocks` thuần Java mà **không cần khởi động Spring Context**, đồng thời bật mặc định **strict stubbing**.

> **Lưu ý về Strict Stubbing:** Nếu bạn khai báo `when(userRepo.findById(1L)).thenReturn(Optional.of(user))` nhưng thực tế Service lại gọi `userRepo.findById(2L)`, Mockito sẽ ném ngay `UnnecessaryStubbingException` để cảnh báo sớm stub thừa hoặc tham số lệch.

---

## 4. Mocking thực chiến: @Mock, @Spy, @InjectMocks, verify & ArgumentCaptor

### 4.1. Phân biệt `@Mock`, `@Spy` và `@InjectMocks`

| Annotation | Bản chất | Hành vi mặc định khi không stub |
| :--- | :--- | :--- |
| `@Mock` | Đối tượng giả hoàn toàn | Không chạy logic thật; trả giá trị mặc định (`null`, `0`, `false`, collection rỗng) |
| `@Spy` | Bọc một object thật | Gọi trực tiếp code thật, chỉ thay thế những method được stub rõ ràng |
| `@InjectMocks` | Tạo thể hiện thật của class cần test (SUT) | Tự động tiêm các `@Mock`/`@Spy` cùng class test qua constructor/field |

### 4.2. Ví dụ Unit Test đầy đủ (bối cảnh `CourseService` & `QuizGradingService`)

```java
@ExtendWith(MockitoExtension.class)
class CourseServiceTest {

    @Mock
    private CourseRepository courseRepository;

    @Mock
    private CourseMapper courseMapper;

    @InjectMocks
    private CourseService courseService;

    private CreateCourseRequest validRequest;

    @BeforeEach
    void setUp() {
        validRequest = new CreateCourseRequest("JAV-L2-01", "Spring Data JPA", 120);
    }

    @Test
    void createCourse_whenCodeDuplicated_throwsConflictAndNeverSaves() {
        when(courseRepository.existsByCode("JAV-L2-01")).thenReturn(true);

        DuplicateResourceException ex = assertThrows(
                DuplicateResourceException.class,
                () -> courseService.createCourse(validRequest)
        );

        assertEquals("COURSE_CODE_EXISTS", ex.getErrorCode());
        verify(courseRepository, never()).save(any(Course.class));
    }

    @Test
    void createCourse_whenValid_savesNormalizedEntity() {
        Course mappedEntity = new Course("JAV-L2-01", "Spring Data JPA", 120, CourseStatus.DRAFT);
        CourseResponse expected = new CourseResponse(10L, "JAV-L2-01", "Spring Data JPA", 120, "DRAFT");

        when(courseRepository.existsByCode("JAV-L2-01")).thenReturn(false);
        when(courseMapper.toEntity(validRequest)).thenReturn(mappedEntity);
        when(courseRepository.save(any(Course.class))).thenReturn(mappedEntity);
        when(courseMapper.toResponse(mappedEntity)).thenReturn(expected);

        CourseResponse actual = courseService.createCourse(validRequest);

        ArgumentCaptor<Course> captor = ArgumentCaptor.forClass(Course.class);
        verify(courseRepository).save(captor.capture());
        assertEquals("JAV-L2-01", captor.getValue().getCode());
        assertEquals(CourseStatus.DRAFT, captor.getValue().getStatus());
        assertEquals(expected, actual);
    }
}
```

Điểm cần ghi nhớ:

- `assertThrows(Expected.class, () -> ...)` bắt ngoại lệ và trả về chính object ngoại lệ để kiểm tra tiếp `errorCode` hoặc `message`.
- `verify(courseRepository, never()).save(any())` đảm bảo luồng dừng sớm vì lỗi tuyệt đối không ghi nhầm xuống DB.
- `ArgumentCaptor<Course>` giúp "chụp" đúng object thực tế mà Service dựng lên trước khi lưu để assert chi tiết từng field.

---

## 5. Kiểm thử giá trị biên (BVA) với @ParameterizedTest

Thay vì viết 5–6 hàm `@Test` giống hệt nhau để kiểm thử ngưỡng đạt `BR-01` (`passingScore = 70.00`), hãy dùng `@ParameterizedTest` + `@CsvSource`.

```java
class QuizGradingServiceTest {

    private QuizGradingService gradingService;

    @BeforeEach
    void setUp() {
        gradingService = new QuizGradingService();
    }

    @ParameterizedTest(name = "score={0}, passing={1} -> passed={2}")
    @CsvSource({
            "0.00, 70.00, false",
            "69.99, 70.00, false",
            "70.00, 70.00, true",
            "70.01, 70.00, true",
            "100.00, 70.00, true"
    })
    void isPassed_evaluatesExactBoundaryCorrectly(BigDecimal score, BigDecimal passingScore, boolean expected) {
        boolean result = gradingService.isPassed(score, passingScore);

        assertEquals(expected, result);
    }
}
```

Bộ mốc biên tối thiểu quanh ngưỡng `70.00` là **`69.99` (dưới ngưỡng), `70.00` (đúng ngưỡng), `70.01` (trên ngưỡng)** giúp bắt ngay bug kinh điển nhầm giữa `>` và `>=` hoặc lỗi làm tròn số thực trước khi so sánh.

---

## 6. Spring Boot Test Slices (@WebMvcTest, @DataJpaTest, @SpringBootTest)

| Annotation | Tầng được nạp | Tốc độ | Mục tiêu kiểm thử |
| :--- | :--- | :--- | :--- |
| `@ExtendWith(MockitoExtension.class)` | Thuần Java (không nạp Spring) | Rất nhanh | Business logic trong Service, Utility |
| `@WebMvcTest(CourseController.class)` | Web/MVC (Controller, Filter, Advice) | Nhanh | URL routing, `@Valid` DTO, HTTP Status, JSON |
| `@DataJpaTest` | Persistence (JPA, Repository, DB in-memory/Testcontainers) | Trung bình | Query JPQL, `JOIN FETCH`, constraint SQL |
| `@SpringBootTest` | Toàn bộ Application Context | Chậm | Kiểm thử tích hợp End-to-End (ít số lượng) |

---

## 7. Line Coverage vs Branch Coverage & hiểu đúng mục tiêu 90%

### 7.1. Vì sao Branch Coverage quan trọng hơn Line Coverage?

Xét đoạn code:

```java
public boolean canUnlockNext(boolean passedCurrent, boolean hasPrerequisite) {
    if (passedCurrent && hasPrerequisite) {
        return true;
    }
    return false;
}
```

Một test truyền `(true, true)` và một test truyền `(false, true)` đạt **100% Line Coverage**, nhưng chưa bao giờ kiểm tra nhánh `hasPrerequisite = false`. **Branch Coverage** buộc đo cả nhánh đúng và sai của từng điều kiện rẽ nhánh (`if`/`else`, `&&`, `||`, ternary).

### 7.2. Hiểu đúng về mục tiêu Coverage 90% (ví dụ với JaCoCo)

- Code Coverage cao chỉ phản ánh **phần code đã được thực thi qua**, hoàn toàn **không bảo đảm hết bug**.
- Một test không có `assert` ý nghĩa hoặc thiếu case biên (`69.99`, `null`, list rỗng) vẫn kéo % coverage lên cao nhưng vô dụng trong việc phát hiện sai lệch nghiệp vụ.

---

## 8. Những lỗi thường gặp (Common Pitfalls)

| Lỗi thường gặp | Hậu quả | Cách khắc phục |
| :--- | :--- | :--- |
| Dùng `@SpringBootTest` để test hàm tính toán Service | Suite test mất nhiều phút, CI chậm | Chuyển sang `@ExtendWith(MockitoExtension.class)` |
| Bỏ quên `verify(..., never())` khi test nhánh lỗi | Bug ghi nhầm dữ liệu vào DB vẫn lọt qua | Luôn assert không có side effect ngoài ý muốn |
| Test chỉ dùng mốc giữa (`0`, `50`, `100`) | Bỏ sót lỗi lệch ngưỡng `<` vs `<=` ở `69.99`/`70.00` | Bổ sung `@ParameterizedTest` với BVA |
| Chia sẻ biến static mutable giữa các `@Test` | Test pass khi chạy lẻ nhưng fail khi chạy chung | Reset dữ liệu mới trong `@BeforeEach` |
| Stub thừa gây `UnnecessaryStubbingException` | Test báo fail dù assert đúng | Giữ chỉ những stub thực sự được gọi |

---

## 9. Checklist áp dụng & Ôn tập nhanh

- [ ] Test tuân thủ nguyên lý FIRST và chia 3 khối AAA rõ ràng.
- [ ] Unit Test tầng Service dùng `@ExtendWith(MockitoExtension.class)` (không boot Spring).
- [ ] Kiểm tra đúng ngoại lệ bằng `assertThrows`, kiểm tra không ghi nhầm bằng `verify(repo, never())`.
- [ ] Dùng `ArgumentCaptor<T>` soi chi tiết entity truyền vào `save()`.
- [ ] Dùng `@ParameterizedTest` kiểm thử bộ biên `69.99`, `70.00`, `70.01`.
- [ ] Dùng `@WebMvcTest` khi test Controller/Validation/Advice thay vì `@SpringBootTest`.
- [ ] Quan tâm Branch Coverage và chất lượng Assertion, không chạy đua con số Line Coverage hình thức.

---

## 10. Bài tập thực hành & Tài liệu tham khảo

**Bài tập áp dụng (bối cảnh Corporate LMS - NovaTech Solutions):**

1. Viết `QuizServiceTest` kiểm thử quy tắc `BR-03`: khi điểm `< 70.00`, trả danh sách `suggestedLessons` không rỗng; nếu `relatedLessonId` bị `null` thì fallback sang bài học đầu tiên của module.
2. Viết `CourseControllerTest` dùng `@WebMvcTest` + `MockMvc` gửi `POST /api/v1/courses` với `title` rỗng và verify HTTP `400 Bad Request` cùng JSON có `errorCode = "VALIDATION_ERROR"`.

**Tài liệu chính thức:**

- JUnit 5 User Guide (`@ParameterizedTest`, Lifecycle Annotations, Assertions)
- Mockito Official Documentation (`MockitoExtension`, `ArgumentCaptor`, Strict Stubbing)
- Spring Boot Testing Reference Guide (Test Slices & MockMvc)