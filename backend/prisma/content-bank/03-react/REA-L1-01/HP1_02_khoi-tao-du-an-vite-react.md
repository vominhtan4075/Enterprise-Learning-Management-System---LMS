# Hướng dẫn Khởi tạo Dự án Chuẩn Công ty với Vite + React

> **Mục tiêu bài học:** Khởi tạo nhanh dự án React + TypeScript bằng **Vite**, hiểu cấu trúc thư mục chuẩn feature-first và nguyên tắc luồng dữ liệu một chiều (Unidirectional Data Flow).

## 1. Vì sao chọn Vite thay cho Create React App?
- **Khởi động tức thì:** Vite phục vụ mã nguồn qua Native ES Modules (ESM) và dùng `esbuild` để tiền đóng gói phụ thuộc nhanh gấp 10–100 lần.
- **Hot Module Replacement (HMR) siêu nhanh:** Chỉ cập nhật đúng module vừa sửa mà giữ nguyên state của ứng dụng.

## 2. Lệnh khởi tạo chuẩn
```bash
npm create vite@latest novatech-portal -- --template react-ts
cd novatech-portal
npm install
npm run dev
```

## 3. Cấu trúc thư mục chuẩn Frontend tại NovaTech
- `src/components/ui/`: Các nguyên tử giao diện tái sử dụng (Button, Input, Modal).
- `src/features/<domain>/`: Đóng gói component, hook và API theo từng miền nghiệp vụ.
- `src/services/`: Tập trung toàn bộ lời gọi REST API qua một HTTP client duy nhất.
- `src/types/`: Khai báo kiểu TypeScript đồng bộ với DTO của Backend.

## 4. Nguyên tắc JSX, Components & Props
- **Props là bất biến (Read-only):** Component con tuyệt đối không tự sửa trực tiếp `props` nhận từ cha; muốn thay đổi dữ liệu phải gọi hàm callback do cha truyền xuống.
- **Luồng dữ liệu một chiều (One-way Data Flow):** Dữ liệu truyền từ cha xuống con qua `props`, giúp dễ truy vết lỗi và dự đoán hành vi UI.
