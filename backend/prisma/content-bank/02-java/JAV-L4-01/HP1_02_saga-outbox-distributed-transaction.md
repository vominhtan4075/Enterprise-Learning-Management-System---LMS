# Giao dịch Phân tán: Saga Pattern, Transactional Outbox và Idempotent Consumer

| Thông tin | Chi tiết |
| :--- | :--- |
| **Mã khóa học** | `JAV-L4-01` — Event-Driven Microservices, Distributed Transactions & Observability |
| **Học phần** | HP1 — Kiến trúc Event-Driven với Apache Kafka & Giao dịch phân tán |
| **Thứ tự bài học** | Bài 2 / 2 (sau Video Event-Driven Architecture với Apache Kafka) |
| **Loại học liệu** | `MARKDOWN` (UTF-8) |
| **Thời lượng ước tính** | 25 phút |
| **Đường dẫn kho học liệu** | `02-java/JAV-L4-01/HP1_02_saga-outbox-distributed-transaction.md` |
| **Phiên bản** | `v1.0` — 2026-12-26 |

---

## Mục lục

1. [Mục tiêu học tập](#1-mục-tiêu-học-tập)
2. [Nhắc nhanh Kafka Production (Ordering, Consumer Group, acks, DLQ)](#2-nhắc-nhanh-kafka-production-ordering-consumer-group-acks-dlq)
3. [Vì sao chọn Saga Pattern thay vì 2PC?](#3-vì-sao-chọn-saga-pattern-thay-vì-2pc)
4. [So sánh Choreography vs Orchestration & Compensating Transaction](#4-so-sánh-choreography-vs-orchestration--compensating-transaction)
5. [Transactional Outbox Pattern: giải quyết triệt để Dual-Write](#5-transactional-outbox-pattern-giải-quyết-triệt-để-dual-write)
6. [At-Least-Once Delivery & thiết kế Idempotent Consumer](#6-at-least-once-delivery--thiết-kế-idempotent-consumer)
7. [Những lỗi thường gặp (Common Pitfalls)](#7-những-lỗi-thường-gặp-common-pitfalls)
8. [Checklist áp dụng & Ôn tập nhanh](#8-checklist-áp-dụng--ôn-tập-nhanh)
9. [Bài tập thực hành & Tài liệu tham khảo](#9-bài-tập-thực-hành--tài-liệu-tham-khảo)

---

## 1. Mục tiêu học tập

Sau khi hoàn thành bài học này, học viên có thể:

- Cấu hình an toàn các thông số cốt lõi của Apache Kafka (Partition Key, `acks=all`, `min.insync.replicas`, `enable.idempotence=true`, Dead Letter Queue).
- Lý giải vì sao hệ thống Microservices ưu tiên **Saga Pattern** thay cho giao dịch khóa 2 pha (**2PC**).
- Lựa chọn phù hợp giữa **Choreography** và **Orchestration** theo độ phức tạp quy trình nghiệp vụ.
- Triển khai **Transactional Outbox Pattern** để loại bỏ lỗi **dual-write** giữa PostgreSQL và Kafka.
- Thiết kế **Idempotent Consumer** (bảng `processed_events` với ràng buộc `UNIQUE`) đạt ngữ nghĩa *Effectively-Once* khi broker gửi lặp theo *At-Least-Once Delivery*.

---

## 2. Nhắc nhanh Kafka Production (Ordering, Consumer Group, acks, DLQ)

| Khái niệm | Nguyên tắc cốt lõi cần nhớ |
| :--- | :--- |
| **Ordering (Thứ tự)** | Kafka **chỉ đảm bảo thứ tự bên trong 1 Partition**. Gán `message key` (ví dụ `userId` hoặc `orderId`) để mọi event cùng đối tượng luôn đi vào cùng một partition. |
| **Consumer Group** | Trong cùng 1 Consumer Group, mỗi partition chỉ gán cho **tối đa 1 consumer**. Nếu Topic có `4` partition và Group có `6` consumer, chỉ `4` consumer đọc dữ liệu, `2` consumer còn lại **idle**. |
| **Producer Durability** | Dùng `acks=all` + `min.insync.replicas=2` + `enable.idempotence=true` để giảm tối đa nguy cơ mất hoặc trùng message khi broker leader failover/retry. |
| **Dead Letter Queue (DLQ)** | Sau số lần retry tối đa, đẩy message lỗi độc hại (*poison pill*) sang topic `*.DLT` / DLQ để cô lập lỗi, không làm nghẽn Consumer Group và cho phép kiểm tra/replay sau. |

```yaml
spring:
  kafka:
    producer:
      acks: all
      properties:
        enable.idempotence: true
        retries: 2147483647
        max.in.flight.requests.per.connection: 5
```

---

## 3. Vì sao chọn Saga Pattern thay vì 2PC?

Trong kiến trúc *Database-per-Service*, một thao tác nghiệp vụ (ví dụ: nhân viên hoàn thành khóa học -> cập nhật `Competency Matrix` -> đồng bộ `HRM` -> gửi email chứng chỉ) đi qua nhiều service độc lập.

| Tiêu chí | Two-Phase Commit (2PC) | Saga Pattern |
| :--- | :--- | :--- |
| Khóa tài nguyên | Giữ lock xuyên suốt nhiều service trong lúc chờ Coordinator | Không giữ distributed lock; từng service commit **local transaction** |
| Khả năng chịu lỗi & mở rộng | Kém; 1 service chậm kéo nghẽn toàn chuỗi | Cao; ưu tiên Availability và xử lý bất đồng bộ |
| Mô hình nhất quán | Strong Consistency (đắt đỏ) | Eventual Consistency |
| Khi có bước thất bại | Rollback đồng bộ toàn cục | Chạy **Compensating Transaction** (giao dịch bù trừ) |

---

## 4. So sánh Choreography vs Orchestration & Compensating Transaction

### 4.1. Hai mô hình phối hợp Saga

```text
[CHOREOGRAPHY - Phi tập trung]
QuizService --(QuizPassedEvent)--> CompetencyService --(MatrixUpdatedEvent)--> HrmSyncService

[ORCHESTRATION - Điều phối trung tâm]
                    +--> QuizService
SagaOrchestrator ---+--> CompetencyService
                    +--> HrmSyncService (fail -> gửi lệnh bù trừ quay ngược)
```

| Tiêu chí | Choreography | Orchestration |
| :--- | :--- | :--- |
| Thành phần điều phối | Không có trung tâm; service tự lắng nghe event và phản ứng | Có 1 **Saga Orchestrator** trung tâm gửi command và nhận reply |
| Ưu điểm | Giảm phụ thuộc (loose coupling), gọn nhẹ khi chỉ 2–3 bước | Nhìn rõ toàn bộ trạng thái luồng, dễ quản lý bù trừ & timeout |
| Nhược điểm | Dễ rối thành mạng event vòng lặp khi quy trình > 4 bước | Orchestrator cần được thiết kế bền vững (tránh chứa logic domain dư thừa) |
| Khi nào chọn | Quy trình đơn giản 2–3 service | Quy trình nghiệp vụ phức tạp (> 4 bước) có nhiều nhánh rẽ |

### 4.2. Compensating Transaction (Giao dịch bù trừ)

Vì local transaction trước đó đã `COMMIT`, khi bước `N` thất bại ta không thể dùng `ROLLBACK` của SQL mà phải kích hoạt hành động đảo ngược theo ngữ nghĩa nghiệp vụ (ví dụ: `reserveSeat()` -> bù trừ `releaseSeat()`, `markCourseCompleted()` -> bù trừ `revertCompletionStatus()`). Các giao dịch bù trừ cũng bắt buộc phải **idempotent** và có thể retry an toàn.

---

## 5. Transactional Outbox Pattern: giải quyết triệt để Dual-Write

### 5.1. Bài toán Dual-Write

Nếu Service gọi `repository.save(attempt)` (PostgreSQL) rồi ngay sau đó gọi `kafkaTemplate.send(...)` (Kafka):

- DB commit thành công nhưng mạng rớt/crash JVM trước khi Kafka nhận event -> **mất sự kiện** (dữ liệu 2 service lệch nhau vĩnh viễn).
- Kafka gửi event thành công nhưng DB commit thất bại -> **phát sự kiện ma** (*phantom event*).

### 5.2. Kiến trúc Outbox an toàn

```text
+------------ CÙNG 1 LOCAL DB TRANSACTION ------------+
|  1. INSERT/UPDATE bảng nghiệp vụ (quiz_attempts)    |
|  2. INSERT event vào bảng outbox_events             |
+-----------------------------------------------------+
                          |
                          v (Commit nguyên tử)
             [Outbox Relay / Debezium CDC]
                          |
                          v
                   [Apache Kafka]
```

### 5.3. Thiết kế bảng `outbox_events` (PostgreSQL)

```sql
CREATE TABLE outbox_events (
    id              UUID PRIMARY KEY,
    aggregate_type  VARCHAR(80)  NOT NULL,
    aggregate_id    VARCHAR(100) NOT NULL,
    event_type      VARCHAR(100) NOT NULL,
    payload         JSONB        NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    published_at    TIMESTAMPTZ
);

CREATE INDEX idx_outbox_pending ON outbox_events (created_at) WHERE status = 'PENDING';
```

### 5.4. Code ghi Outbox trong cùng local transaction

```java
@Service
public class QuizCompletionService {

    private final QuizAttemptRepository attemptRepository;
    private final OutboxEventRepository outboxRepository;
    private final ObjectMapper objectMapper;

    public QuizCompletionService(
            QuizAttemptRepository attemptRepository,
            OutboxEventRepository outboxRepository,
            ObjectMapper objectMapper
    ) {
        this.attemptRepository = attemptRepository;
        this.outboxRepository = outboxRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public QuizAttempt completeAttempt(QuizAttempt attempt) throws JsonProcessingException {
        QuizAttempt saved = attemptRepository.save(attempt);
        String payload = objectMapper.writeValueAsString(
                new QuizCompletedPayload(saved.getId(), saved.getUserId(), saved.getScorePercentage())
        );
        OutboxEvent event = OutboxEvent.pending(
                UUID.randomUUID(),
                "QuizAttempt",
                saved.getId().toString(),
                "QUIZ_COMPLETED",
                payload
        );
        outboxRepository.save(event);
        return saved;
    }
}
```

Có 2 cách chuyển dòng `PENDING` từ bảng `outbox_events` sang Kafka:

- **Polling Publisher**: Scheduled job đọc batch dòng `PENDING` (dùng `FOR UPDATE SKIP LOCKED` khi chạy nhiều instance), publish lên Kafka rồi đánh dấu `PUBLISHED`.
- **Transaction Log Tailing (CDC — Debezium)**: Đọc trực tiếp WAL của PostgreSQL, độ trễ thấp và không tạo tải polling lên DB.

---

## 6. At-Least-Once Delivery & thiết kế Idempotent Consumer

Outbox Relay có thể gửi cùng một event lên Kafka nhiều hơn 1 lần (ví dụ đã gửi tới broker nhưng crash trước khi cập nhật `status = 'PUBLISHED'`). Do đó toàn hệ thống đạt mức **At-Least-Once Delivery**.

Để bảo đảm **không xử lý trùng** (ví dụ không cộng điểm/trừ tiền 2 lần), phía Consumer phải triển khai **Idempotent Consumer** bằng bảng `processed_events` có khóa chính hoặc `UNIQUE` constraint trên `event_id` ngay trong **cùng DB transaction** với nghiệp vụ:

```sql
CREATE TABLE processed_events (
    event_id      UUID PRIMARY KEY,
    consumer_name VARCHAR(100) NOT NULL,
    processed_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

```java
@Service
public class CompetencyEventConsumer {

    private final ProcessedEventRepository processedEventRepository;
    private final CompetencyService competencyService;

    public CompetencyEventConsumer(
            ProcessedEventRepository processedEventRepository,
            CompetencyService competencyService
    ) {
        this.processedEventRepository = processedEventRepository;
        this.competencyService = competencyService;
    }

    @Transactional
    public void handleQuizCompleted(UUID eventId, QuizCompletedPayload payload) {
        boolean inserted = processedEventRepository.tryInsert(eventId, "competency-updater") == 1;
        if (!inserted) {
            return;
        }
        competencyService.syncFromQuizResult(payload);
    }
}
```

*(Phương thức `tryInsert` sử dụng `INSERT INTO processed_events ... ON CONFLICT (event_id) DO NOTHING` ở PostgreSQL để loại bỏ triệt để race condition kể cả khi 2 message trùng tới song song.)*

Sự kết hợp **Transactional Outbox (Producer)** + **Idempotent Consumer (Consumer)** mang lại ngữ nghĩa **Effectively-Once Processing** bền vững trên production.

---

## 7. Những lỗi thường gặp (Common Pitfalls)

| Lỗi thường gặp | Hậu quả | Cách khắc phục |
| :--- | :--- | :--- |
| Gọi `kafkaTemplate.send()` bên trong `@Transactional` DB | Rủi ro dual-write: mất event hoặc gửi event ma | Ghi vào bảng `outbox_events` trong cùng DB transaction |
| Check `existsById(eventId)` rồi mới xử lý tách rời | Race condition khi 2 worker đọc trùng đồng thời | Dùng `INSERT ... ON CONFLICT DO NOTHING` với `UNIQUE`/`PK` |
| Tăng số Consumer vượt quá số Partition | Consumer thừa ngồi idle, không tăng throughput | Scale số partition tương ứng số consumer cần thiết |
| Retry vô hạn poison pill trực tiếp trên topic chính | Tắc nghẽn toàn bộ Consumer Group (lag tăng vọt) | Giới hạn retry + backoff, sau đó đẩy sang DLQ |
| Viết giao dịch bù trừ không idempotent | Replay sự cố gây trừ/cộng sai lần 2 | Thiết kế mọi compensating transaction an toàn khi gọi lặp |

---

## 8. Checklist áp dụng & Ôn tập nhanh

- [ ] Gán message key rõ ràng để bảo toàn thứ tự trong từng Partition Kafka.
- [ ] Cấu hình `acks=all`, `min.insync.replicas` và `enable.idempotence=true` ở Producer.
- [ ] Đã có DLQ để cô lập poison pill và quy trình theo dõi/replay.
- [ ] Giải thích rõ lý do chọn Saga thay 2PC và ranh giới chọn Choreography vs Orchestration.
- [ ] Không dual-write: ghi nghiệp vụ + `outbox_events` trong cùng 1 local DB transaction.
- [ ] Consumer lưu `event_id` UNIQUE trong cùng transaction nghiệp vụ để đạt Effectively-Once.

---

## 9. Bài tập thực hành & Tài liệu tham khảo

**Bài tập áp dụng (bối cảnh Corporate LMS - NovaTech Solutions):**

1. Thiết kế luồng **Orchestration Saga** cho kịch bản *"Hoàn thành khóa học bắt buộc → Cập nhật Ma trận năng lực → Đồng bộ Mock HRM → Gửi email chúc mừng"*, chỉ rõ giao dịch bù trừ cho từng bước nếu Mock HRM trả lỗi `503`.
2. Cài đặt bảng `outbox_events` và `processed_events` trên PostgreSQL local; giả lập gửi lặp cùng 1 `eventId` 5 lần và xác nhận điểm ma trận năng lực chỉ được cập nhật đúng 1 lần duy nhất.

**Tài liệu chính thức:**

- Apache Kafka Documentation (Producer Configs, Consumer Groups, Idempotence)
- Debezium Documentation — Outbox Event Router Pattern
- Microservices.io Patterns — Saga & Transactional Outbox