# Mẫu Custom Hook gọi API tái sử dụng kèm trạng thái Loading/Error

> **Mục tiêu bài học:** Sau bài này, học viên biết đóng gói logic gọi API vào Custom Hook có thể tái sử dụng, quản lý ba trạng thái loading/data/error bằng TypeScript và hủy request khi dữ liệu đầu vào thay đổi hoặc component bị gỡ khỏi giao diện.
> **Thời lượng ước tính:** 12 phút đọc và thực hành.

## 1. Khái niệm cốt lõi & Bối cảnh áp dụng

Custom Hook là hàm JavaScript/TypeScript có tên bắt đầu bằng `use`, bên trong có thể gọi các React Hooks như `useState` và `useEffect`. Hook giúp tái sử dụng **logic có trạng thái** giữa nhiều component mà không phải sao chép các đoạn `fetch`, loading và xử lý lỗi. Hook không phải component: nó trả dữ liệu và trạng thái để component quyết định giao diện cần hiển thị.

Trong một cổng đào tạo, nhiều màn hình có thể cần tải thông tin khóa học, danh sách bài học hoặc tiến độ học tập. Thay vì để mỗi component tự quản lý các trạng thái theo cách khác nhau, ta tạo hook tổng quát `useFetch<T>`. `T` mô tả kiểu dữ liệu thành công; dữ liệu chưa tải được biểu diễn bằng `null`, còn lỗi được biểu diễn bằng thông báo dễ hiển thị.

Ba trạng thái cần phân biệt:

| Trạng thái | Ý nghĩa | Giao diện thường dùng |
|---|---|---|
| `loading` | Request đang được xử lý | Spinner hoặc skeleton |
| `data` | Request thành công | Nội dung chính |
| `error` | Request thất bại | Thông báo lỗi và nút thử lại |

## 2. Hướng dẫn chi tiết / Quy chuẩn thực hành

### 2.1 Tạo Custom Hook có kiểu dữ liệu rõ ràng

```tsx
import { useEffect, useState } from 'react';

type FetchState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Đã xảy ra lỗi không xác định.';
}

export function useFetch<T>(url: string | null): FetchState<T> {
  const [state, setState] = useState<FetchState<T>>({
    data: null,
    loading: url !== null,
    error: null,
  });

  useEffect(() => {
    if (url === null) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    const controller = new AbortController();
    setState({ data: null, loading: true, error: null });

    async function load(): Promise<void> {
      try {
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Yêu cầu thất bại (HTTP ${response.status}).`);
        }

        const result = (await response.json()) as T;
        setState({ data: result, loading: false, error: null });
      } catch (error: unknown) {
        if (error instanceof Error && error.name === 'AbortError') return;
        setState({ data: null, loading: false, error: getErrorMessage(error) });
      }
    }

    void load();
    return () => controller.abort();
  }, [url]);

  return state;
}
```

`T` cho phép mỗi nơi gọi hook chỉ định kiểu phản hồi, ví dụ `useFetch<Course[]>('/api/courses')`. `url` có thể là `null` khi chưa đủ thông tin để gửi request; khi đó hook không gọi mạng và trả về trạng thái rỗng. Kiểm tra `response.ok` là cần thiết vì `fetch` thường vẫn resolve Promise khi máy chủ trả HTTP 4xx/5xx.

`AbortController` hủy request cũ khi URL đổi hoặc effect cleanup chạy. Điều này tránh để kết quả cũ ghi đè dữ liệu mới và giảm cập nhật không cần thiết. `url` là dependency vì effect phải chạy lại khi tài nguyên cần tải thay đổi. Không đưa object hoặc callback mới tạo ở mỗi lần render vào dependency nếu không thực sự cần thiết; chúng có thể khiến effect chạy lặp.

### 2.2 Dùng hook trong component

```tsx
type Course = { id: string; title: string };

function CourseList() {
  const { data, loading, error } = useFetch<Course[]>('/api/courses');

  if (loading) return <p>Đang tải khóa học…</p>;
  if (error) return <p role="alert">Không thể tải dữ liệu: {error}</p>;
  if (!data?.length) return <p>Chưa có khóa học.</p>;

  return (
    <ul>
      {data.map((course) => <li key={course.id}>{course.title}</li>)}
    </ul>
  );
}
```

Component gọi hook ở cấp cao nhất, không gọi bên trong `if`, vòng lặp hoặc hàm lồng nhau. Component chỉ tập trung trình bày; hook chịu trách nhiệm lấy và mô hình hóa trạng thái dữ liệu. Cần kiểm tra hình dạng JSON tại ranh giới API nếu dữ liệu bên ngoài không đáng tin cậy: ép kiểu `as T` chỉ giúp TypeScript biên dịch, không xác thực dữ liệu thực lúc chạy.

### 2.3 Những lỗi thường gặp & Cách xử lý

| Lỗi thường gặp | Nguyên nhân | Cách khắc phục |
|---|---|---|
| Không hiện lỗi với HTTP 404/500 | Chỉ bắt lỗi Promise, không kiểm tra `response.ok` | Chủ động ném lỗi khi response không thành công |
| Kết quả cũ ghi đè kết quả mới | Không hủy request trước khi URL đổi | Dùng `AbortController` và cleanup trong effect |
| Giao diện mắc ở loading | Không chuyển trạng thái sau thành công hoặc thất bại | Cập nhật đủ nhánh thành công, lỗi và URL rỗng |
| Hook chạy lặp liên tục | Dependency thay đổi tham chiếu qua mỗi render | Dùng dependency ổn định và khai báo dependency đúng |
| Tin rằng `as T` kiểm tra JSON | TypeScript không xác thực dữ liệu runtime | Kiểm tra dữ liệu hoặc dùng schema validator tại biên API |

## 3. Checklist tự kiểm tra trước khi chuyển bài

- [ ] Hook có tên bắt đầu bằng `use` và gọi Hooks theo đúng thứ tự.
- [ ] Phân biệt rõ loading, dữ liệu thành công, dữ liệu rỗng và lỗi.
- [ ] Kiểm tra `response.ok`, có cleanup hủy request và xử lý `AbortError`.
- [ ] Dependency của effect gồm URL; URL rỗng không tạo request.
- [ ] Component gọi hook ở cấp cao nhất và dùng `key` ổn định khi render danh sách.
- [ ] Không xem ép kiểu TypeScript là bước xác thực JSON runtime.

## 4. Tóm tắt nhanh (Key Takeaways)

- Custom Hook tái sử dụng logic stateful; component giữ trách nhiệm trình bày giao diện.
- Mô hình hóa `loading`, `data` và `error` tường minh giúp các màn hình có hành vi nhất quán.
- Kiểm tra HTTP status, khai báo dependency chính xác và hủy request cũ để tránh lỗi bất đồng bộ.
- Kiểu generic hỗ trợ kiểm tra lúc biên dịch, nhưng dữ liệu API vẫn cần được xác thực khi chạy nếu cần bảo đảm cấu trúc.
