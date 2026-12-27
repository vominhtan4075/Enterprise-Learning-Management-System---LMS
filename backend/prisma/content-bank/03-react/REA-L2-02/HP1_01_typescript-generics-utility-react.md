# Generic Types, Utility Types và Typing cho Props/Events/API Response

> **Mục tiêu bài học:** Sau bài này, học viên dùng TypeScript để mô tả props, sự kiện form và dữ liệu API trong React; áp dụng Generics và Utility Types để tái sử dụng kiểu an toàn mà không lạm dụng `any`.
> **Thời lượng ước tính:** 12 phút đọc và thực hành.

## 1. Khái niệm cốt lõi & Bối cảnh áp dụng

TypeScript giúp phát hiện nhiều lỗi kiểu dữ liệu ngay khi phát triển, trước khi người dùng gặp lỗi trên giao diện. Với React, kiểu dữ liệu thường xuất hiện ở props component, state, event handler và dữ liệu nhận từ API. Khai báo kiểu rõ ràng giúp component được tái sử dụng, IDE gợi ý chính xác và thay đổi hợp đồng dữ liệu dễ truy vết.

Generics cho phép định nghĩa một cấu trúc kiểu tổng quát rồi cung cấp kiểu cụ thể tại nơi sử dụng. Utility Types là các kiểu dựng sẵn như `Pick`, `Omit`, `Partial` và `Readonly`, dùng để biến đổi kiểu hiện có thay vì lặp lại khai báo. Kết hợp hai kỹ thuật này hữu ích khi xây dựng các component dùng chung trong cổng học tập, chẳng hạn nút chọn khóa học, biểu mẫu cập nhật hồ sơ hoặc danh sách kết quả API.

## 2. Hướng dẫn chi tiết / Quy chuẩn thực hành

### 2.1 Khai báo props và dùng Utility Types

Bắt đầu từ kiểu miền nghiệp vụ rồi tạo kiểu props theo đúng nhu cầu của component:

```tsx
type Course = {
  id: string;
  title: string;
  description: string;
  isPublished: boolean;
};

type CourseCardProps = {
  course: Readonly<Pick<Course, 'id' | 'title' | 'description'>>;
  onOpen: (courseId: Course['id']) => void;
};

function CourseCard({ course, onOpen }: CourseCardProps) {
  return (
    <article>
      <h2>{course.title}</h2>
      <p>{course.description}</p>
      <button type="button" onClick={() => onOpen(course.id)}>
        Xem khóa học
      </button>
    </article>
  );
}
```

`Pick<Course, ...>` chỉ lấy các trường mà thẻ cần hiển thị; `Readonly` thể hiện component chỉ đọc dữ liệu nhận từ cha. `Course['id']` là indexed access type, giúp tham số callback tự đồng bộ với kiểu ID của khóa học nếu kiểu gốc thay đổi. Props là hợp đồng giữa component cha và con: component con không tự sửa props mà gọi callback để yêu cầu cha xử lý hành động.

Các Utility Types thường dùng:

| Kiểu | Ý nghĩa | Ví dụ ứng dụng |
|---|---|---|
| `Pick<T, K>` | Chọn một số thuộc tính của `T` | Props chỉ cần ID và tiêu đề |
| `Omit<T, K>` | Loại một số thuộc tính khỏi `T` | Tạo input không cho người dùng tự nhập ID hệ thống |
| `Partial<T>` | Biến mọi thuộc tính thành tùy chọn | Dữ liệu cập nhật một phần |
| `Readonly<T>` | Đánh dấu thuộc tính chỉ đọc | Ngăn component vô tình sửa object đầu vào |

Dùng Utility Types để diễn tả mục đích rõ ràng, nhưng không nên tạo các kiểu biến đổi lồng nhau khó hiểu. Với dữ liệu cập nhật, `Partial<Course>` chỉ hữu ích nếu API thật sự cho phép cập nhật từng trường; quy tắc nghiệp vụ vẫn phải được thể hiện riêng.

### 2.2 Generics cho component dùng lại

Một component danh sách có thể làm việc với nhiều loại dữ liệu nếu nhận hàm lấy khóa và hàm render phần tử:

```tsx
type SelectProps<T> = {
  options: readonly T[];
  getId: (option: T) => string;
  getLabel: (option: T) => string;
  onSelect: (option: T) => void;
};

function Select<T>({ options, getId, getLabel, onSelect }: SelectProps<T>) {
  return (
    <ul>
      {options.map((option) => (
        <li key={getId(option)}>
          <button type="button" onClick={() => onSelect(option)}>
            {getLabel(option)}
          </button>
        </li>
      ))}
    </ul>
  );
}
```

Khi truyền danh sách `Course`, TypeScript suy luận `T` là `Course`, nên callback `onSelect` nhận đúng kiểu khóa học thay vì `any`. `getId` tạo khóa ổn định cho React; không dùng chỉ số mảng làm `key` nếu danh sách có thể sắp xếp, thêm hoặc xóa phần tử. Chỉ thêm ràng buộc generic như `T extends { id: string }` khi component thực sự cần truy cập `id` trực tiếp; nếu không, truyền hàm `getId` làm component linh hoạt hơn.

### 2.3 Typing sự kiện form

React cung cấp kiểu sự kiện để mô tả chính xác phần tử phát sinh sự kiện. Ví dụ controlled input:

```tsx
import { useState, type ChangeEvent, type FormEvent } from 'react';

function CourseSearch() {
  const [query, setQuery] = useState('');

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setQuery(event.currentTarget.value);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    console.log('Tìm khóa học:', query.trim());
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="course-query">Tên khóa học</label>
      <input id="course-query" value={query} onChange={handleChange} />
      <button type="submit">Tìm kiếm</button>
    </form>
  );
}
```

Chọn kiểu theo phần tử và loại sự kiện: `ChangeEvent<HTMLInputElement>` cho input, `ChangeEvent<HTMLTextAreaElement>` cho textarea và `FormEvent<HTMLFormElement>` cho submit form. `currentTarget` là phần tử mà handler được gắn vào, thường phù hợp để đọc giá trị input hơn `target`, vốn có kiểu rộng hơn.

### 2.4 Kiểu API response và ranh giới runtime

Có thể dùng generic để giữ kiểu của payload trong một cấu trúc phản hồi chung:

```tsx
type ApiResponse<T> = {
  data: T;
  message: string;
};

type CourseSummary = Pick<Course, 'id' | 'title'>;

async function getCourses(): Promise<ApiResponse<CourseSummary[]>> {
  const response = await fetch('/api/courses');
  if (!response.ok) {
    throw new Error(`Không tải được danh sách (HTTP ${response.status}).`);
  }
  return (await response.json()) as ApiResponse<CourseSummary[]>;
}
```

Lưu ý: `as ApiResponse<...>` không xác minh JSON lúc chạy; nó chỉ yêu cầu TypeScript tin người viết. Với dữ liệu ngoài ứng dụng, hãy xác thực payload tại biên API bằng kiểm tra runtime hoặc schema validator, xử lý lỗi mạng/HTTP, và không đưa dữ liệu chưa kiểm tra vào state như thể đã chắc chắn đúng kiểu.

## 3. Checklist tự kiểm tra trước khi chuyển bài

- [ ] Props mô tả đúng dữ liệu component cần; callback có kiểu tham số và giá trị trả về phù hợp.
- [ ] Dùng `Pick`, `Omit`, `Partial`, `Readonly` đúng mục đích thay vì chép lại kiểu hoặc dùng `any`.
- [ ] Generic có thể được suy luận tại nơi gọi và chỉ có constraint khi cần.
- [ ] Event handler dùng kiểu React đúng với input, textarea hoặc form.
- [ ] API response có xử lý HTTP lỗi; hiểu rằng ép kiểu không thay thế xác thực runtime.
- [ ] Danh sách React dùng `key` ổn định, duy nhất theo phần tử.

## 4. Tóm tắt nhanh (Key Takeaways)

- Generics tái sử dụng cấu trúc kiểu mà vẫn giữ thông tin kiểu cụ thể.
- Utility Types giúp tạo kiểu props/request từ kiểu miền nghiệp vụ có sẵn.
- Gõ kiểu props, callback và React events rõ ràng để component an toàn, dễ bảo trì.
- TypeScript kiểm tra lúc biên dịch; dữ liệu API vẫn cần kiểm tra khi chạy nếu cần bảo đảm cấu trúc.
