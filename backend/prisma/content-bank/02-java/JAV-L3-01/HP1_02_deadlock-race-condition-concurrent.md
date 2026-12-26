# ThreadPool, CompletableFuture, Virtual Threads và Phòng chống Deadlock / Race Condition

| Thông tin | Chi tiết |
| :--- | :--- |
| **Mã khóa học** | `JAV-L3-01` — Concurrency, Multithreading & JVM Performance |
| **Học phần** | HP1 — Lập trình Bất đồng bộ & Đa luồng an toàn |
| **Thứ tự bài học** | Bài 2 / 2 (sau Video CompletableFuture & Virtual Threads) |
| **Loại học liệu** | `MARKDOWN` (UTF-8) |
| **Thời lượng ước tính** | 20 phút |
| **Đường dẫn kho học liệu** | `02-java/JAV-L3-01/HP1_02_deadlock-race-condition-concurrent.md` |
| **Phiên bản** | `v1.0` — 2026-12-26 |

---

## Mục lục

1. [Mục tiêu học tập](#1-mục-tiêu-học-tập)
2. [Vòng đời xử lý tác vụ của ThreadPoolExecutor](#2-vòng-đời-xử-lý-tác-vụ-của-threadpoolexecutor)
3. [CompletableFuture & Virtual Threads (Java 21)](#3-completablefuture--virtual-threads-java-21)
4. [Race Condition, volatile & lớp nguyên tử (Atomic / LongAdder)](#4-race-condition-volatile--lớp-nguyên-tử-atomic--longadder)
5. [Deadlock: 4 điều kiện Coffman & kỹ thuật Lock Ordering](#5-deadlock-4-điều-kiện-coffman--kỹ-thuật-lock-ordering)
6. [Concurrent Collections: ConcurrentHashMap & CopyOnWriteArrayList](#6-concurrent-collections-concurrenthashmap--copyonwritearraylist)
7. [Những lỗi thường gặp (Common Pitfalls)](#7-những-lỗi-thường-gặp-common-pitfalls)
8. [Checklist áp dụng & Ôn tập nhanh](#8-checklist-áp-dụng--ôn-tập-nhanh)
9. [Bài tập thực hành & Tài liệu tham khảo](#9-bài-tập-thực-hành--tài-liệu-tham-khảo)

---

## 1. Mục tiêu học tập

Sau khi hoàn thành bài học này, học viên có thể:

- Giải thích chính xác thứ tự phân phối tác vụ trong `ThreadPoolExecutor` (`corePoolSize` → `workQueue` → `maximumPoolSize` → `RejectedExecutionHandler`).
- Kết hợp `CompletableFuture` (`thenApply`, `thenCompose`) với executor riêng hoặc **Virtual Threads (Java 21)** mà không làm nghẽn `ForkJoinPool.commonPool()`.
- Giải thích vì sao `volatile` không bảo đảm tính nguyên tử cho `count++` và lựa chọn đúng `AtomicInteger` / `LongAdder`.
- Nhận diện 4 điều kiện Coffman gây Deadlock và áp dụng **Lock Ordering** để triệt tiêu nguy cơ Deadlock.
- Sử dụng đúng `ConcurrentHashMap` (`computeIfAbsent`, `merge`) và `CopyOnWriteArrayList` trong môi trường đa luồng.

---

## 2. Vòng đời xử lý tác vụ của ThreadPoolExecutor

```text
Task mới gửi vào
      |
      v
[activeThreads < corePoolSize?] --CÓ--> Tạo/dùng Core Thread xử lý ngay
      |
    KHÔNG
      v
[workQueue còn chỗ trống?]     --CÓ--> Đưa Task vào workQueue chờ
      |
    KHÔNG
      v
[activeThreads < maxPoolSize?] --CÓ--> Tạo thêm Thread phụ tới maxPoolSize
      |
    KHÔNG
      v
Thực thi RejectedExecutionHandler (AbortPolicy, CallerRunsPolicy...)
```

> **Cảnh báo:** Khi số thread đạt `corePoolSize`, pool **không** lập tức mở thêm tới `maximumPoolSize` mà sẽ **xếp tác vụ vào `workQueue` trước**. Dùng `Executors.newFixedThreadPool()` hoặc `newCachedThreadPool()` không giới hạn queue/thread dễ gây `OutOfMemoryError` dưới tải đột biến; hãy luôn khởi tạo `ThreadPoolExecutor` với queue có giới hạn (`ArrayBlockingQueue`).

---

## 3. CompletableFuture & Virtual Threads (Java 21)

### 3.1. Tuyệt đối không chạy tác vụ I/O blocking trên `ForkJoinPool.commonPool()`

`CompletableFuture.supplyAsync(supplier)` (không truyền tham số executor) mặc định dùng `ForkJoinPool.commonPool()` vốn có số luồng rất nhỏ (xấp xỉ số lõi CPU) dành cho tác vụ CPU-bound. Đưa các lời gọi HTTP/DB blocking vào đây sẽ gây **thread starvation** cho toàn bộ ứng dụng và Parallel Stream dùng chung JVM.

### 3.2. Phân biệt `thenApply`, `thenCompose` và `thenRun`

| Phương thức | Kiểu đầu vào callback | Kiểu trả về | Tương đương với |
| :--- | :--- | :--- | :--- |
| `thenApply` | `Function<T, U>` | `CompletableFuture<U>` | `Stream.map` |
| `thenCompose` | `Function<T, CompletableFuture<U>>` | `CompletableFuture<U>` (đã làm phẳng) | `Stream.flatMap` |
| `thenRun` | `Runnable` | `CompletableFuture<Void>` | Thực thi tác vụ phụ không nhận/trả dữ liệu |

```java
ExecutorService ioExecutor = Executors.newVirtualThreadPerTaskExecutor();

CompletableFuture<UserProfileDto> profileFuture = CompletableFuture
        .supplyAsync(() -> userClient.fetchBasicUser(userId), ioExecutor)
        .thenCompose(user -> CompletableFuture.supplyAsync(
                () -> competencyClient.fetchMatrix(user.id()), ioExecutor
        ));
```

### 3.3. Lợi thế của Virtual Threads (Project Loom, Java 21)

| Tiêu chí | Platform Thread (OS Thread) | Virtual Thread (JVM quản lý) |
| :--- | :--- | :--- |
| Chi phí bộ nhớ stack | ~1 MB / thread | Rất nhỏ (vài KB, co giãn động) |
| Khi chờ I/O (HTTP/DB) | Chặn luôn OS thread | Tự động **unmount** khỏi carrier thread |
| Số luồng đồng thời | Vài trăm – vài nghìn | Hàng trăm nghìn luồng blocking |
| Bài toán phù hợp | Tác vụ CPU-bound nặng | Dịch vụ web I/O-bound có độ đồng thời cao |

---

## 4. Race Condition, volatile & lớp nguyên tử (Atomic / LongAdder)

### 4.1. Vì sao `private volatile int count = 0;` vẫn SAI khi 10 thread cùng chạy `count++`?

Từ khóa `volatile` chỉ bảo đảm:

1. **Visibility** (nhìn thấy giá trị mới nhất giữa các CPU core / thread).
2. **Ordering** (ngăn trình biên dịch/CPU sắp xếp lại lệnh phá vỡ thứ tự happened-before).

`volatile` **KHÔNG bảo đảm tính nguyên tử (atomicity)** cho chuỗi thao tác phức hợp đọc–cộng–ghi (`count++` thực chất gồm 3 bước: `READ -> ADD 1 -> WRITE`). Hai thread cùng đọc `10` sẽ cùng ghi đè `11`, làm **mất lượt tăng (Lost Update)**.

### 4.2. Giải pháp đúng

```java
public class QuizSubmissionCounter {

    private final AtomicInteger totalSubmissions = new AtomicInteger(0);
    private final LongAdder highContentionViews = new LongAdder();

    public int recordSubmission() {
        return totalSubmissions.incrementAndGet();
    }

    public void recordView() {
        highContentionViews.increment();
    }

    public long getTotalViews() {
        return highContentionViews.sum();
    }
}
```

- `AtomicInteger` (dùng lệnh phần cứng CAS — Compare-And-Swap): lý tưởng cho biến đếm tranh chấp vừa phải.
- `LongAdder`: tách nhiều ô đếm cục bộ, giảm contention mạnh khi có rất nhiều thread cùng ghi liên tục.

---

## 5. Deadlock: 4 điều kiện Coffman & kỹ thuật Lock Ordering

### 5.1. Bốn điều kiện Coffman (phải đồng thời xảy ra mới sinh Deadlock)

1. **Mutual Exclusion** (Loại trừ tương hỗ): tài nguyên chỉ cho tối đa 1 thread giữ tại một thời điểm.
2. **Hold and Wait** (Giữ và chờ): thread đang giữ khóa A lại chờ lấy khóa B.
3. **No Preemption** (Không cưỡng chế thu hồi): không thể tước khóa từ thread khác.
4. **Circular Wait** (Chờ đợi vòng tròn): T1 giữ A chờ B, T2 giữ B chờ A.

*(Lưu ý: Garbage Collection không nằm trong 4 điều kiện Coffman.)*

### 5.2. Triệt tiêu Deadlock bằng Lock Ordering

Cách đơn giản và hiệu quả nhất trong thực tế là **luôn chiếm các khóa theo cùng một thứ tự cố định** (ví dụ so sánh ID tăng dần), phá vỡ triệt để điều kiện **Circular Wait**:

```java
public class WalletTransferService {

    public void transfer(Wallet from, Wallet to, BigDecimal amount) {
        Wallet firstLock = from.getId() < to.getId() ? from : to;
        Wallet secondLock = from.getId() < to.getId() ? to : from;

        synchronized (firstLock) {
            synchronized (secondLock) {
                from.debit(amount);
                to.credit(amount);
            }
        }
    }
}
```

Với tình huống nâng cao, kết hợp `ReentrantLock.tryLock(timeout, TimeUnit.MILLISECONDS)` để chủ động hủy chờ và ghi log cảnh báo nếu tranh chấp vượt ngưỡng.

---

## 6. Concurrent Collections: ConcurrentHashMap & CopyOnWriteArrayList

### 6.1. `ConcurrentHashMap`

- **Không cho phép** `key == null` hoặc `value == null` (tránh mơ hồ giữa "key không tồn tại" và "giá trị là null" trong môi trường đa luồng).
- Thao tác `if (!map.containsKey(k)) { map.put(k, v); }` **không an toàn** (check-then-act race condition). Luôn dùng các phương thức nguyên tử như `computeIfAbsent` hoặc `merge`.

```java
ConcurrentHashMap<String, AtomicInteger> errorCounts = new ConcurrentHashMap<>();

public void incrementError(String errorCode) {
    errorCounts.computeIfAbsent(errorCode, key -> new AtomicInteger(0)).incrementAndGet();
}
```

### 6.2. `CopyOnWriteArrayList`

- Dành cho danh sách **đọc rất nhiều (~99%), ghi rất ít (~1%)** (ví dụ danh sách event listener, danh sách cấu hình plugin).
- Mọi thao tác đọc hoàn toàn **lock-free** và không ném `ConcurrentModificationException`.
- Mỗi lần ghi (`add`/`remove`) sẽ sao chép sang mảng mới nên không dùng cho danh sách cập nhật liên tục.

---

## 7. Những lỗi thường gặp (Common Pitfalls)

| Lỗi thường gặp | Hậu quả | Cách khắc phục |
| :--- | :--- | :--- |
| Chạy HTTP/DB call bằng `supplyAsync()` không truyền executor | Nghẽn `ForkJoinPool.commonPool()`, treo cả Parallel Stream | Truyền Virtual Threads hoặc custom `ThreadPoolExecutor` |
| Dùng `volatile` cho biến đếm `count++` | Sai lệch số liệu do Lost Update | Dùng `AtomicInteger` / `LongAdder` |
| Lồng `synchronized` không theo thứ tự cố định | Deadlock treo ứng dụng khi 2 luồng ngược chiều | Áp dụng Lock Ordering theo ID tăng dần |
| Gọi `containsKey` rồi `put` trên `ConcurrentHashMap` | Race condition ghi đè dữ liệu | Dùng `computeIfAbsent` / `merge` |
| Dùng `thenApply` với hàm trả `CompletableFuture` | Kiểu lồng `CompletableFuture<CompletableFuture<T>>` | Đổi sang `thenCompose` |

---

## 8. Checklist áp dụng & Ôn tập nhanh

- [ ] Nắm vững luồng `corePoolSize` → `workQueue` → `maximumPoolSize` → `RejectionHandler`.
- [ ] Mọi tác vụ I/O blocking bất đồng bộ đều có executor riêng hoặc `newVirtualThreadPerTaskExecutor()`.
- [ ] Phân biệt rõ `thenCompose` (làm phẳng nested future) với `thenApply`.
- [ ] Không dùng `volatile` thay thế atomicity; dùng `AtomicInteger` / `LongAdder` cho bộ đếm.
- [ ] Ghi nhớ đủ 4 điều kiện Coffman và triệt tiêu Circular Wait bằng Lock Ordering.
- [ ] Dùng `ConcurrentHashMap` đúng cách (không `null`, dùng `computeIfAbsent`/`merge`).
- [ ] Chọn `CopyOnWriteArrayList` cho kịch bản đọc 99% / ghi 1%.

---

## 9. Bài tập thực hành & Tài liệu tham khảo

**Bài tập áp dụng (bối cảnh Corporate LMS - NovaTech Solutions):**

1. Giả lập 20 luồng đồng thời cập nhật điểm `QuizAttempt` bằng `Executors.newVirtualThreadPerTaskExecutor()` và đối chiếu kết quả giữa `volatile int`, `AtomicInteger` và `synchronized`.
2. Dùng `CompletableFuture.allOf` gọi song song 3 tác vụ giả lập (thông tin khóa học, tiến độ bài học, ma trận năng lực) trên `ioExecutor` riêng kèm timeout an toàn `.orTimeout(3, TimeUnit.SECONDS)`.

**Tài liệu chính thức:**

- Java 21 Documentation — Virtual Threads (JEP 444)
- `java.util.concurrent` API Docs (`ThreadPoolExecutor`, `CompletableFuture`, `ConcurrentHashMap`)