# 20 Lệnh Linux Terminal Thiết Yếu cho Developer

> **Mục tiêu bài học:** Thành thạo nhóm lệnh Linux cơ bản phục vụ thao tác tệp, kiểm tra tiến trình, đọc log, kiểm tra mạng và kết nối máy chủ Staging/Production an toàn.

## 1. Nhóm lệnh Điều hướng & Quản lý tệp
| Lệnh | Công dụng chính | Ví dụ thực tế |
|---|---|---|
| `pwd` / `ls -la` | Xem thư mục hiện tại & liệt kê cả file ẩn kèm quyền | `ls -la /var/www` |
| `cd` / `mkdir -p` | Chuyển thư mục / tạo thư mục lồng nhau | `mkdir -p logs/app` |
| `cp` / `mv` / `rm` | Sao chép, di chuyển/đổi tên, xóa tệp | `cp .env.example .env` |
| `chmod` / `chown` | Phân quyền đọc-ghi-thực thi & đổi chủ sở hữu | `chmod 600 ~/.ssh/id_ed25519` |

## 2. Nhóm lệnh Đọc & Tra cứu Log sự cố
- `cat` / `less`: Xem toàn bộ hoặc cuộn đọc file lớn.
- `tail -f <file>`: Theo dõi log thời gian thực (real-time) khi debug API.
- `grep -rn "ERROR" logs/`: Tìm kiếm chuỗi lỗi đệ quy trong thư mục log kèm số dòng.
- `journalctl -u nginx -n 50`: Xem 50 dòng log gần nhất của dịch vụ systemd.

## 3. Nhóm lệnh Hệ thống, Mạng & Kết nối từ xa
- `ps aux` / `top` / `htop`: Kiểm tra tiến trình đang chạy, mức tiêu thụ CPU/RAM.
- `df -h` / `du -sh *`: Kiểm tra dung lượng ổ đĩa còn trống và kích thước từng thư mục.
- `ss -tulpn` (hoặc `lsof -i :8080`): Kiểm tra cổng mạng nào đang mở và tiến trình nào chiếm cổng.
- `curl -I https://staging.novatech.com/api/v1/health`: Kiểm tra nhanh HTTP status header của endpoint.
- `ssh user@host`: Kết nối điều khiển máy chủ từ xa qua giao thức mã hóa SSH (cổng mặc định 22).

## 4. Tóm tắt nhanh
- Luôn đặt quyền `chmod 600` cho khóa bí mật SSH (`id_ed25519` / `.pem`).
- Kết hợp `tail -f` + `grep` + `curl -I` + `df -h` để chẩn đoán 80% sự cố triển khai trên máy chủ Linux.
