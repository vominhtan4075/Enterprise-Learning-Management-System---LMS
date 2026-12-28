# JPA Entity, Quản lý Transaction (@Transactional) và Phân trang Tối ưu

| Thông tin | Chi tiết |
| :--- | :--- |
| **Mã khóa học** | `JAV-L2-01` — SQL, Spring Data JPA & RESTful API |
| **Học phần** | HP1 — Thiết kế CSDL (SQL) & Spring Data JPA |
| **Thứ tự bài học** | Bài 2 / 3 (sau Video SQL JOIN, Index & N+1 Query) |
| **Loại học liệu** | `MARKDOWN` (UTF-8) |
| **Thời lượng ước tính** | 20 phút |
| **Đường dẫn kho học liệu** | `02-java/JAV-L2-01/HP1_02_jpa-entity-transactional-pagination.md` |
| **Phiên bản** | `v1.0` — 2026-12-26 |

---

## Mục lục

1. [Mục tiêu học tập](#1-mục-tiêu-học-tập)
2. [Thiết kế JPA Entity an toàn & chiến lược FetchType](#2-thiết-kế-jpa-entity-an-toàn--chiến-lược-fetchtype)
3. [Triệt tiêu lỗi N+1 Query với JOIN FETCH & @EntityGraph](#3-triệt-tiêu-lỗi-n1-query-với-join-fetch--entitygraph)
4. [Quản lý Transaction chuẩn với @Transactional](#4-quản-lý-transaction-chuẩn-với-transactional)
5. [Phân trang hiệu năng cao: Page, Slice và bẫy HHH90003004](#5-phân-trang-hiệu-năng-cao-page-slice-và-bẫy-hhh90003004)
6. [Tối ưu Index SQL & đọc Execution Plan (EXPLAIN)](#6-tối-ưu-index-sql--đọc-execution-plan-explain)
7. [Những lỗi thường gặp (Common Pitfalls)](#7-những-lỗi-thường-gặp-common-pitfalls)
8. [Checklist áp dụng & Ôn tập nhanh](#8-checklist-áp-dụng--ôn-tập-nhanh)
9. [Bài tập thực hành & Tài liệu tham khảo](#9-bài-tập-thực-hành--tài-liệu-tham-khảo)

---

## 1. Mục tiêu học tập

Sau khi hoàn thành bài học này, học viên có thể:

- Thiết kế JPA Entity với quan hệ `@ManyToOne`, `@OneToMany`, `@OneToOne` tuân thủ mặc định `FetchType.LAZY` để kiểm soát chính xác thời điểm tải dữ liệu.
- Phát hiện và xử lý triệt để bài toán N+1 Query bằng `JOIN FETCH`, `@EntityGraph` hoặc DTO Projection.
- Sử dụng đúng thuộc tính `readOnly`, `propagation` (`REQUIRED`, `REQUIRES_NEW`) và `rollbackFor` của `@Transactional`, đồng thời tránh lỗi self-invocation bỏ qua Spring AOP proxy.
- Phân biệt `Page<T>` và `Slice<T>` trong Spring Data JPA, cũng như tránh lỗi phân trang trong RAM (`HHH90003004`) khi fetch collection.
- Vận dụng quy tắc leftmost prefix và tránh bọc hàm lên cột index khi tối ưu truy vấn SQL trên PostgreSQL.

---

## 2. Thiết kế JPA Entity an toàn & chiến lược FetchType

### 2.1. Mặc định nguy hiểm của JPA Specification

Theo đặc tả JPA/Hibernate, các quan hệ có giá trị mặc định khác nhau:

| Loại quan hệ | Mặc định FetchType | Khuyến nghị thực chiến | Lý do |
| :--- | :--- | :--- | :--- |
| `@ManyToOne` | `EAGER` | Luôn đặt tường minh `FetchType.LAZY` | Tránh kéo bản ghi cha dư thừa và phát sinh query phụ hàng loạt |
| `@OneToOne` | `EAGER` | Luôn đặt tường minh `FetchType.LAZY` | Giảm JOIN không cần thiết ở các màn hình chỉ đọc bảng chính |
| `@OneToMany` | `LAZY` | Giữ `LAZY` | Không tải toàn bộ tập con khi chỉ cần thông tin bản ghi cha |
| `@ManyToMany` | `LAZY` | Giữ `LAZY` (ưu tiên tách bảng trung gian) | Dễ quản lý thêm cột nghiệp vụ như `enrolledAt`, `progress` |

### 2.2. Ví dụ thiết kế Entity trong hệ thống Corporate LMS

```java
@Entity
@Table(name = "lessons")
public class Lesson {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(name = "lesson_order", nullable = false)
    private Integer lessonOrder;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "module_id", nullable = false)
    private CourseModule module;

    protected Lesson() {}

    public Lesson(String title, Integer lessonOrder, CourseModule module) {
        this.title = title;
        this.lessonOrder = lessonOrder;
        this.module = module;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public Integer getLessonOrder() {
        return lessonOrder;
    }

    public CourseModule getModule() {
        return module;
    }
}
```

Điểm cần lưu ý:

- Không trả trực tiếp JPA Entity ra Controller JSON: quan hệ `LAZY` hai chiều dễ gây `LazyInitializationException` khi session Hibernate đã đóng, đệ quy serialize vô hạn (`StackOverflowError`), hoặc vô tình lộ các trường nhạy cảm (như `passwordHash`). Luôn ánh xạ sang DTO/Record tại tầng Service.
- Không sinh `equals()`/`hashCode()`/`toString()` dựa trên các field quan hệ `LAZY` (tránh kích hoạt truy vấn ẩn ngoài ý muốn).

---

## 3. Triệt tiêu lỗi N+1 Query với JOIN FETCH & @EntityGraph

### 3.1. Cơ chế phát sinh N+1 Query

Giả sử hệ thống cần hiển thị 50 bài học kèm tên học phần (`module.getTitle()`):

```text
1 truy vấn SELECT lấy 50 bản ghi Lesson
+ 50 truy vấn SELECT lấy CourseModule theo từng module_id trong vòng lặp
= 51 câu SQL thay vì 1 câu duy nhất
```

### 3.2. Giải pháp 1: `JOIN FETCH` trong JPQL

```java
public interface LessonRepository extends JpaRepository<Lesson, Long> {

    @Query("SELECT l FROM Lesson l JOIN FETCH l.module WHERE l.module.course.id = :courseId ORDER BY l.lessonOrder ASC")
    List<Lesson> findAllByCourseIdWithModule(@Param("courseId") Long courseId);
}
```

### 3.3. Giải pháp 2: `@EntityGraph` (khai báo gọn, tái sử dụng tốt)

```java
public interface LessonRepository extends JpaRepository<Lesson, Long> {

    @EntityGraph(attributePaths = {"module"})
    List<Lesson> findByLessonOrderGreaterThanEqualOrderByLessonOrderAsc(Integer minOrder);
}
```

### 3.4. So sánh nhanh cách khắc phục N+1

| Phương án | Số query SQL | Khi nào nên dùng | Lưu ý |
| :--- | :--- | :--- | :--- |
| `JOIN FETCH` | 1 | Truy vấn JPQL cố định, cần Inner/Left Join rõ ràng | Cẩn thận không ghép trực tiếp với `Pageable` trên `@OneToMany` |
| `@EntityGraph` | 1 | Query method có sẵn của Spring Data JPA | Sinh `LEFT OUTER JOIN`, dễ tái sử dụng |
| DTO Projection | 1 | Màn hình chỉ đọc một vài cột tổng hợp | Nhẹ nhất, không tạo Persistence Context snapshot |

---

## 4. Quản lý Transaction chuẩn với @Transactional

### 4.1. Luồng proxy của Spring AOP

Spring bọc bean `@Service` trong một proxy. Interceptor của `@Transactional` chỉ chạy khi lời gọi đi **từ bean bên ngoài qua proxy**.

```text
Controller  --->  [Spring AOP Proxy: Begin/Commit/Rollback]  --->  CourseService.enroll()
                                                                         |
                                                                         v (this.writeAuditLog())
                                                              [BỎ QUA PROXY -> Không tạo TX mới!]
```

Hiện tượng gọi method nội bộ bằng `this.otherMethod()` trong cùng một class gọi là **self-invocation**. Khi đó cấu hình `@Transactional(propagation = REQUIRES_NEW)` trên `otherMethod()` sẽ **không có tác dụng**. Để tách transaction thật sự, cần đặt `writeAuditLog()` sang một bean riêng (ví dụ `AuditLogService`).

### 4.2. Thuộc tính `readOnly = true`

```java
@Service
public class CourseQueryService {

    private final CourseRepository courseRepository;

    public CourseQueryService(CourseRepository courseRepository) {
        this.courseRepository = courseRepository;
    }

    @Transactional(readOnly = true)
    public List<CourseSummaryDto> getActiveCourses() {
        return courseRepository.findActiveSummaries();
    }
}
```

Đặt `readOnly = true` cho luồng chỉ đọc giúp Hibernate tắt cơ chế **dirty checking** (không lưu bản snapshot đối chiếu lúc flush), giảm tiêu thụ bộ nhớ JVM và cho phép driver/database tối ưu đường đọc (hoặc định tuyến sang read-replica).

### 4.3. Quy tắc Rollback mặc định & `REQUIRES_NEW` cho Audit Log

| Loại ngoại lệ | Hành vi mặc định của Spring | Cách xử lý nếu muốn rollback |
| :--- | :--- | :--- |
| `RuntimeException` (ví dụ `IllegalStateException`, `BusinessException`) | Tự động rollback | Mặc định đã đúng |
| `Error` | Tự động rollback | Mặc định đã đúng |
| Checked Exception (ví dụ `IOException`, `SQLException`) | **KHÔNG** tự động rollback | Khai báo `@Transactional(rollbackFor = Exception.class)` |

Ví dụ tách `AuditLogService` dùng `REQUIRES_NEW` để nhật ký vẫn được lưu kể cả khi giao dịch nghiệp vụ chính rollback:

```java
@Service
public class AuditLogService {

    private final AuditLogRepository auditLogRepository;

    public AuditLogService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordAttempt(String actorEmail, String action, String detail) {
        auditLogRepository.save(new AuditLog(actorEmail, action, detail));
    }
}
```

Bảng tóm tắt các mức `Propagation` phổ biến:

| Mức Propagation | Hành vi khi đã có Transaction cha | Ứng dụng điển hình |
| :--- | :--- | :--- |
| `REQUIRED` (mặc định) | Tham gia chung transaction hiện tại | Nghiệp vụ chuẩn cần commit/rollback đồng bộ |
| `REQUIRES_NEW` | Tạm treo transaction cha, mở transaction độc lập mới | Ghi `AuditLog`, lưu sự kiện cảnh báo bảo mật |
| `SUPPORTS` | Chạy trong TX nếu có, không có thì chạy non-TX | Đọc dữ liệu phụ trợ |
| `NEVER` | Ném ngoại lệ nếu đang tồn tại TX | Hàm không được phép giữ DB connection trong TX |

---

## 5. Phân trang hiệu năng cao: Page, Slice và bẫy HHH90003004

### 5.1. So sánh `Page<T>` và `Slice<T>`

| Tiêu chí | `Page<T>` | `Slice<T>` |
| :--- | :--- | :--- |
| Câu `SELECT COUNT(*)` | Có (chạy thêm 1 query đếm tổng bản ghi) | Không (chỉ query `size + 1` dòng để tính `hasNext()`) |
| Thông tin trả về | `totalElements`, `totalPages`, `content` | `hasNext()`, `content` |
| Phù hợp cho UI | Phân trang số (1, 2, 3... N) bảng quản trị | Infinite scroll / nút "Tải thêm" trên bảng triệu dòng |

```java
public interface CourseRepository extends JpaRepository<Course, Long> {

    Page<Course> findByStatus(CourseStatus status, Pageable pageable);

    Slice<Course> findSliceByStatusOrderByCreatedAtDesc(CourseStatus status, Pageable pageable);
}
```

### 5.2. Tránh lỗi `HHH90003004` khi kết hợp `JOIN FETCH` trên `@OneToMany` và `Pageable`

Nếu viết `@Query("SELECT c FROM Course c JOIN FETCH c.modules")` kèm `Pageable`, Hibernate sẽ in cảnh báo `HHH90003004: firstResult/maxResults specified with collection fetch; applying in memory` và **nạp toàn bộ bảng vào RAM** rồi tự cắt trang, rất dễ gây `OutOfMemoryError` trên production.

**Cách khắc phục chuẩn 2 bước:**

1. Truy vấn phân trang lấy danh sách `id` khóa học (có `LIMIT`/`OFFSET` chuẩn trên SQL).
2. Dùng danh sách `id` nhỏ đó để `JOIN FETCH` lấy chi tiết `modules`.

```java
public interface CourseRepository extends JpaRepository<Course, Long> {

    @Query("SELECT c.id FROM Course c WHERE c.status = :status ORDER BY c.id ASC")
    Page<Long> findIdsByStatus(@Param("status") CourseStatus status, Pageable pageable);

    @Query("SELECT DISTINCT c FROM Course c LEFT JOIN FETCH c.modules WHERE c.id IN :ids ORDER BY c.id ASC")
    List<Course> findWithModulesByIds(@Param("ids") List<Long> ids);
}
```

---

## 6. Tối ưu Index SQL & đọc Execution Plan (EXPLAIN)

### 6.1. Nhận diện vấn đề qua `EXPLAIN ANALYZE`

```sql
EXPLAIN ANALYZE
SELECT id, email, full_name
FROM employees
WHERE department_id = 3 AND status = 'ACTIVE';
```

Dấu hiệu cảnh báo trên bảng lớn (từ vài trăm nghìn đến hàng triệu dòng):

- Xuất hiện `Seq Scan` (PostgreSQL) hoặc `Full Table Scan` (MySQL) kèm chi phí lớn và thời gian thực thi cao -> thiếu index phù hợp hoặc điều kiện `WHERE` làm vô hiệu index.
- Mục tiêu là chuyển sang `Index Scan`, `Bitmap Index Scan`, hoặc `Index Only Scan`.

### 6.2. Quy tắc Leftmost Prefix cho Composite Index

Với composite index:

```sql
CREATE INDEX idx_employees_dept_status_created
ON employees (department_id, status, created_at);
```

| Điều kiện `WHERE` | Tận dụng index? | Giải thích |
| :--- | :--- | :--- |
| `WHERE department_id = 3` | Có | Khớp tiền tố đầu tiên |
| `WHERE department_id = 3 AND status = 'ACTIVE'` | Có (tối ưu) | Khớp 2 cột liên tiếp từ trái |
| `WHERE department_id = 3 AND status = 'ACTIVE' AND created_at >= '2026-01-01'` | Có (tối ưu nhất) | Khớp cả 3 cột |
| `WHERE status = 'ACTIVE' AND created_at >= '2026-01-01'` | Không hiệu quả | Thiếu cột đầu `department_id` |
| `WHERE created_at >= '2026-01-01'` | Không hiệu quả | Vi phạm quy tắc leftmost prefix |

### 6.3. Hai sai lầm index phổ biến

1. **Bọc hàm lên cột được index:** `WHERE LOWER(email) = 'a@nt.vn'` ngăn DB tra cứu trực tiếp cây B-Tree giá trị gốc. Khắc phục bằng chuẩn hóa chữ thường trước khi lưu hoặc tạo expression/functional index:

```sql
CREATE INDEX idx_employees_lower_email ON employees (LOWER(email));
```

2. **Tạo quá nhiều index dư thừa:** Mỗi index bổ sung đều tốn thêm dung lượng đĩa/RAM và làm **chậm mọi thao tác `INSERT`, `UPDATE`, `DELETE`** do DB phải cập nhật lại cấu trúc B-Tree của tất cả các index liên quan.

3. **Nhắc lại JOIN cơ bản:** `LEFT JOIN` luôn giữ lại toàn bộ bản ghi từ bảng bên trái và điền `NULL` cho các cột của bảng bên phải nếu không có dòng khớp (khác `INNER JOIN` chỉ lấy dòng giao nhau).

---

## 7. Những lỗi thường gặp (Common Pitfalls)

| Lỗi thường gặp | Hậu quả | Cách khắc phục |
| :--- | :--- | :--- |
| Giữ mặc định `EAGER` trên `@ManyToOne` | Kéo theo hàng loạt truy vấn ẩn, phình bộ nhớ | Chủ động ghi `fetch = FetchType.LAZY` |
| Gọi method `@Transactional(REQUIRES_NEW)` trong cùng class | Self-invocation bỏ qua Spring Proxy, rollback chung theo cha | Tách sang bean Service riêng |
| Ném Checked Exception mà quên `rollbackFor` | Transaction vẫn commit dữ liệu dở dang | Dùng Unchecked Exception hoặc đặt `rollbackFor = Exception.class` |
| Ghép `JOIN FETCH @OneToMany` với `Pageable` | Cảnh báo `HHH90003004`, nguy cơ OOM khi bảng lớn | Phân trang lấy `ID` trước, `JOIN FETCH` theo `IN (:ids)` sau |
| Dùng `WHERE LOWER(col)` hoặc wildcard đầu `LIKE '%abc'` | Optimizer chuyển sang `Seq Scan` | Dùng functional index hoặc chuẩn hóa dữ liệu đầu vào |
| Trả Entity hai chiều thẳng ra REST Controller | `LazyInitializationException` / JSON đệ quy / lộ dữ liệu | Ánh xạ sang DTO Record trước khi trả |

---

## 8. Checklist áp dụng & Ôn tập nhanh

- [ ] Tất cả `@ManyToOne` và `@OneToOne` đã khai báo tường minh `fetch = FetchType.LAZY`.
- [ ] Mọi endpoint danh sách trả DTO và đã kiểm tra SQL log (không phát sinh N+1 query).
- [ ] Mọi method truy vấn đọc ở tầng Service đặt `@Transactional(readOnly = true)`.
- [ ] Nghiệp vụ ghi Audit Log tách bean riêng với `Propagation.REQUIRES_NEW`.
- [ ] Hiểu rõ sự khác nhau giữa `Page<T>` (chạy thêm `COUNT(*)`) và `Slice<T>` (chỉ `hasNext()`).
- [ ] Không dùng `JOIN FETCH` collection kèm `Pageable` trực tiếp.
- [ ] Truy vấn lọc nhiều cột đã kiểm tra bằng `EXPLAIN ANALYZE`, tuân thủ leftmost prefix và không bọc hàm lên cột đã index.
- [ ] Đã rà soát không tạo index dư thừa gây chậm lệnh ghi.

---

## 9. Bài tập thực hành & Tài liệu tham khảo

**Bài tập áp dụng (bối cảnh Corporate LMS - NovaTech Solutions):**

1. Viết truy vấn phân trang danh sách `Course` có trạng thái `PUBLISHED` kèm toàn bộ `CourseModule` theo kỹ thuật 2 bước (lấy `Page<Long>` trước, sau đó `JOIN FETCH` theo `IN :ids`). Bật thống kê SQL và chứng minh không có `HHH90003004` cũng như không có N+1.
2. Tạo composite index trên bảng `quiz_attempts (user_id, quiz_id, created_at)` và chạy `EXPLAIN ANALYZE` cho 2 truy vấn: có cột `user_id` và bỏ qua cột `user_id`. Ghi nhận sự khác biệt giữa `Index Scan` và `Seq Scan`.

**Tài liệu chính thức:**

- Spring Data JPA Reference Documentation (Pagination, Entity Graphs, Projections)
- Spring Framework Core — Transaction Management (`@Transactional` Proxy Semantics)
- PostgreSQL Official Docs — Using `EXPLAIN`, Multicolumn Indexes & Expression Indexes
