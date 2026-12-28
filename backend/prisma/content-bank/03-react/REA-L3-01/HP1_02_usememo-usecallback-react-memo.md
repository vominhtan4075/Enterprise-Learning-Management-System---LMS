# Khi nào nên và không nên dùng useMemo, useCallback, React.memo

> **Mục tiêu bài học:** Sau bài này, học viên hiểu ba công cụ memoization của React, biết cách đo hiệu năng trước khi áp dụng và tránh dùng memoization như một cách sửa lỗi state hoặc dependency.
> **Thời lượng ước tính:** 12 phút đọc và thực hành.

## 1. Khái niệm cốt lõi & Bối cảnh áp dụng

Khi component render, React gọi lại hàm component để tạo giao diện mới. Danh sách khóa học lớn, bộ lọc phức tạp hoặc biểu đồ tiến độ đôi khi khiến việc này tốn thời gian. Nhưng render lại không mặc nhiên là lỗi; tối ưu sớm có thể làm code khó hiểu, tăng chi phí so sánh và gây lỗi dependency.

`useMemo`, `useCallback` và `React.memo` đều liên quan đến memoization nhưng giải quyết các vấn đề khác nhau:

| Công cụ | Ghi nhớ điều gì? | Dùng khi |
|---|---|---|
| `useMemo` | Giá trị trả về từ một phép tính | Phép tính thực sự tốn kém hoặc cần giữ tham chiếu ổn định |
| `useCallback` | Tham chiếu của một hàm | Hàm được truyền xuống component đã memo hoặc là dependency cần ổn định |
| `React.memo` | Kết quả render của component dựa trên props | Component con render tốn kém và props thường không đổi |

Memoization là tối ưu hiệu năng, không phải nơi lưu dữ liệu nghiệp vụ. Ứng dụng phải đúng ngay cả khi React tính lại giá trị memo hoặc render lại component.

## 2. Hướng dẫn chi tiết / Quy chuẩn thực hành

### 2.1 `useMemo`: ghi nhớ kết quả tính toán

```tsx
import { useMemo, useState } from 'react';

type Course = { id: string; title: string; level: number };

function CourseCatalog({ courses }: { courses: Course[] }) {
  const [query, setQuery] = useState('');

  const visibleCourses = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return courses
      .filter((course) => course.title.toLocaleLowerCase().includes(normalizedQuery))
      .toSorted((a, b) => a.title.localeCompare(b.title));
  }, [courses, query]);

  return (
    <section>
      <label>
        Tìm khóa học
        <input value={query} onChange={(event) => setQuery(event.currentTarget.value)} />
      </label>
      <ul>
        {visibleCourses.map((course) => (
          <li key={course.id}>{course.title} — Level {course.level}</li>
        ))}
      </ul>
    </section>
  );
}
```

`useMemo` gọi hàm tính trong lần render đầu và tái sử dụng kết quả khi các dependency không đổi theo phép so sánh `Object.is`. Ví dụ chỉ có ích nếu lọc/sắp xếp trên tập dữ liệu lớn đã được đo là tốn thời gian. Với danh sách nhỏ, viết phép tính trực tiếp thường dễ đọc hơn. Không dùng `useMemo` để tránh cập nhật state; nếu một giá trị có thể suy ra từ props/state hiện có, hãy tính từ nguồn dữ liệu đó thay vì đồng bộ thêm một state trùng lặp.

Dependency phải bao gồm mọi giá trị bên ngoài mà hàm tính đọc; thiếu `query` hoặc `courses` có thể giữ kết quả cũ. Không sửa trực tiếp mảng `courses`; tạo kết quả mới bằng `filter` và `toSorted`.

### 2.2 `useCallback`: giữ ổn định tham chiếu hàm khi cần

Mỗi lần render, biểu thức hàm tạo tham chiếu mới; thường không sao. Nhưng nếu truyền hàm làm prop cho component con dùng `React.memo`, tham chiếu mới có thể khiến props bị xem là thay đổi.

```tsx
import { memo, useCallback, useState } from 'react';

type CourseRowProps = { id: string; title: string; onOpen: (id: string) => void };

const CourseRow = memo(function CourseRow({ id, title, onOpen }: CourseRowProps) {
  return <button onClick={() => onOpen(id)}>{title}</button>;
});

function CourseList({ courses }: { courses: { id: string; title: string }[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const handleOpen = useCallback((id: string) => setSelectedId(id), []);

  return (
    <>
      {courses.map((course) => (
        <CourseRow key={course.id} {...course} onOpen={handleOpen} />
      ))}
      <p>Đang chọn: {selectedId ?? 'Chưa chọn'}</p>
    </>
  );
}
```

`useCallback` giữ tham chiếu hàm khi dependency không đổi; nó không làm thân hàm chạy nhanh hơn. Callback đọc biến ngoài như `selectedId` thường phải khai báo biến đó trong dependency. Luôn khai báo dependency đầy đủ; không tắt lint để giữ callback cũ.

### 2.3 `React.memo`: bỏ qua render con khi props không đổi

`React.memo(Component)` tạo component được memo hóa. React mặc định so sánh nông props; object, array hoặc function mới tạo được xem là khác. Component vẫn render khi state nội bộ hoặc context nó dùng thay đổi, nên memo không có nghĩa component chỉ render một lần.

Nếu profiler cho thấy object hoặc callback mới làm mất lợi ích, hãy cân nhắc ổn định tham chiếu. Không bọc mọi prop theo thói quen. Hàm so sánh props tùy chỉnh có thể gây giao diện cũ nếu bỏ qua prop ảnh hưởng tới kết quả.

### 2.4 Đo trước, tối ưu sau

Dùng React DevTools Profiler để xem component nào render, thời gian và nguyên nhân cập nhật. Chọn nút thắt tái hiện được, thay đổi nhỏ rồi đo lại. Nếu lợi ích không đáng kể hoặc dependency khó quản lý, bỏ tối ưu.

React Compiler có thể tự tối ưu một số trường hợp khi được cấu hình. Dù dùng compiler hay không, component vẫn cần tuân thủ tính thuần và không sửa props/state trực tiếp.

## 3. Checklist tự kiểm tra trước khi chuyển bài

- [ ] Đã quan sát render chậm bằng profiler hoặc phép đo trước khi thêm memoization.
- [ ] `useMemo` chỉ giữ phép tính có chi phí đáng kể hoặc giá trị cần tham chiếu ổn định.
- [ ] `useCallback` có lý do cụ thể, chẳng hạn prop của component memoized hoặc dependency cần ổn định.
- [ ] `React.memo` đặt quanh component con render tốn kém và thường nhận props ổn định.
- [ ] Dependency đầy đủ; không dùng memoization thay cho state, effect hay xử lý dữ liệu đúng cách.
- [ ] Đã đo lại sau tối ưu và xác nhận giao diện/hành vi vẫn đúng.

## 4. Tóm tắt nhanh (Key Takeaways)

- `useMemo` ghi nhớ giá trị; `useCallback` ghi nhớ tham chiếu hàm; `React.memo` có thể bỏ qua render con khi props không đổi.
- Các công cụ này chỉ tối ưu hiệu năng, không phải nơi lưu dữ liệu và không đảm bảo component không bao giờ render.
- Dùng profiler để tìm vấn đề thật, khai báo dependency đúng và ưu tiên code rõ ràng trước.
