# Xây dựng thư viện UI nội bộ và quản lý đa dự án với Turborepo/Nx

> **Mục tiêu bài học:** Sau bài này, học viên hiểu cách tổ chức Monorepo cho nhiều ứng dụng Frontend, thiết kế thư viện UI nội bộ có phiên bản và cấu hình tác vụ dùng chung bằng Turborepo hoặc Nx. Học viên cũng biết các ranh giới cần giữ để chia sẻ mã mà không tạo phụ thuộc chéo khó bảo trì.
> **Thời lượng ước tính:** 15 phút đọc và thực hành.

## 1. Khái niệm cốt lõi & Bối cảnh áp dụng

Monorepo là một kho Git chứa nhiều ứng dụng và package liên quan. Nhóm có thể cập nhật thư viện UI và các ứng dụng tiêu thụ trong cùng một pull request, đồng thời chia sẻ cấu hình lint, TypeScript, test và CI.

Monorepo không đồng nghĩa với một ứng dụng lớn. Mỗi package cần mục đích và API công khai rõ ràng. UI nên độc lập với nghiệp vụ: tính năng ghi danh thuộc app hoặc package domain, không nằm trong Button dùng chung.

Turborepo và Nx điều phối task theo quan hệ phụ thuộc và tận dụng cache. Chọn một công cụ theo quy mô nhóm, hệ sinh thái và nhu cầu plugin.

## 2. Thiết kế cấu trúc Monorepo

Ví dụ một cấu trúc feature-first có thể tách ứng dụng khỏi package dùng chung:

```text
apps/
  employee-portal/
  trainer-portal/
  admin-console/
packages/
  ui/
  eslint-config/
  tsconfig/
  api-client/
```

`apps/*` chứa ứng dụng có thể chạy và triển khai riêng; `packages/ui` chứa component dùng chung. Package cấu hình chia sẻ quy tắc kỹ thuật. Chỉ tạo `api-client` khi nhiều ứng dụng cần chung DTO hoặc client. Tránh phụ thuộc ngược từ package UI vào app và không để package cấu hình kéo theo mã runtime.

Khai báo `name`, scripts, dependencies và exports trong `package.json`. Consumer nên nhập qua API công khai như `@novatech/ui`, không import sâu vào `src/components/...`; nếu không, cấu trúc nội bộ trở thành hợp đồng và khó đổi.

## 3. Xây dựng Design System và package UI

Design System gồm component, token thiết kế, quy ước accessibility, tài liệu và quy trình thay đổi. Bắt đầu với thành phần được nhiều nhóm dùng như Button, Input, Dialog; xác định variants và trạng thái thay vì tạo component riêng cho từng màn hình.

```tsx
export type ButtonProps = {
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  children: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
};

export function Button({
  variant = 'primary',
  disabled = false,
  children,
  onClick,
}: ButtonProps) {
  return (
    <button
      type="button"
      className={`button button--${variant}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
```

Component dùng chung cần hỗ trợ bàn phím, focus rõ, nhãn truy cập được và trạng thái disabled đúng ngữ nghĩa. Tránh API quá tổng quát. Tập trung token màu, khoảng cách và typography trong theme chung để các app nhất quán và dễ đổi nhận diện.

Kiểm thử hành vi quan trọng: Button gọi callback khi kích hoạt và không gọi khi disabled. Storybook có thể trình bày variants, trạng thái và cách dùng. Tài liệu cần nêu API và thay đổi phá vỡ tương thích.

## 4. Khai báo tác vụ với Turborepo hoặc Nx

Turborepo sử dụng `turbo.json` để khai báo task pipeline. Ví dụ:

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "dist/**"]
    },
    "test": {
      "dependsOn": ["build"],
      "outputs": ["coverage/**"]
    },
    "lint": {}
  }
}
```

`^build` yêu cầu build dependency trước app. Khai báo `outputs` chính xác để cache lưu và khôi phục artifact cần thiết. Không đưa secret, credential hoặc kết quả không xác định vào cache dùng chung.

Nx mô hình hóa app và package trong project graph; target có thể đặt trong `project.json` hoặc plugin. Affected tasks chỉ kiểm tra project liên quan. Dù chọn công cụ nào, scripts nên chạy độc lập trong từng package.

## 5. Phiên bản, phụ thuộc và CI

Dùng một package manager và lockfile ở gốc. Workspace (npm, pnpm hoặc Yarn) liên kết package nội bộ. Khai báo React là peer dependency phù hợp cho thư viện UI để tránh bundle nhiều bản React và lỗi hooks.

Thống nhất versioning: phát hành riêng theo SemVer hoặc đồng bộ nội bộ. Thay đổi phá vỡ API cần major version hoặc kế hoạch migration. CI cài theo lockfile, chạy lint, typecheck, test và build project bị ảnh hưởng; cache chỉ tăng tốc, không được làm sai kết quả.

| Lỗi thường gặp                          | Nguyên nhân                                                    | Cách khắc phục                                                              |
| ------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Sửa một package làm hỏng nhiều app     | API công khai không có hợp đồng hoặc thiếu test consumer | Giữ exports ổn định, kiểm thử và build các consumer bị ảnh hưởng   |
| Import sâu vào source package             | Chưa định nghĩa entry point/export rõ ràng                 | Tạo public exports và dùng package name                                     |
| Cache trả artifact cũ hoặc thiếu        | Task inputs/outputs khai báo sai                                | Khai báo dependency và outputs chính xác; chạy CI sạch để đối chiếu |
| UI package chứa logic nghiệp vụ          | Ranh giới domain và presentation không rõ                    | Đưa nghiệp vụ về app/domain package, giữ UI component trung lập         |
| Hai phiên bản React trong dependency tree | Khai báo React như dependency runtime trực tiếp của library | Dùng peer dependency và kiểm tra cây dependency                            |

## 6. Checklist tự kiểm tra trước khi chuyển bài

- [ ] Mỗi app/package có trách nhiệm và chủ sở hữu rõ ràng; không có phụ thuộc vòng.
- [ ] Thư viện UI có API công khai, component dùng chung, token và quy ước accessibility.
- [ ] Ứng dụng import package qua public exports, không import đường dẫn nội bộ.
- [ ] Chọn một công cụ điều phối (Turborepo hoặc Nx) và khai báo task/dependency/cache phù hợp.
- [ ] Có một lockfile nhất quán, versioning rõ và peer dependency phù hợp cho React.
- [ ] CI kiểm tra đúng các project bị ảnh hưởng; cache không chứa secret và không ảnh hưởng tính đúng đắn.

## 7. Tóm tắt nhanh (Key Takeaways)

- Monorepo hỗ trợ chia sẻ mã và thay đổi đồng bộ, nhưng cần ranh giới app/package cùng public API rõ ràng.
- Design System bao gồm component, token, accessibility, tài liệu và quy trình thay đổi.
- Turborepo và Nx điều phối task theo dependency graph và cache; hãy chọn một công cụ theo nhu cầu dự án.
- Tối ưu cache, workspace và CI chỉ có giá trị khi build/test vẫn tái lập và đáng tin cậy.
