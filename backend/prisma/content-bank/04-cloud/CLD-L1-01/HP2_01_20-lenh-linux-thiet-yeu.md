# 20 Lệnh Linux Terminal Thiết Yếu Cho Lập Trình Viên

> **Mục tiêu bài học:** Thành thạo **20 lệnh Linux Terminal cốt lõi** chia theo 5 nhóm nghiệp vụ (Điều hướng & Tệp tin, Quyền truy cập, Tìm kiếm & Đọc Log, Mạng & API, Giám sát Hệ thống & SSH) để tự tin thao tác trên máy chủ Dev/Staging và container Docker tại **NovaTech Solutions**.
> **Thời lượng ước tính:** 20 phút đọc & thực hành lệnh mẫu.

---

## 1. Vì sao mọi lập trình viên NovaTech cần thành thạo Linux Terminal?

Trên môi trường doanh nghiệp, hơn 95% máy chủ Cloud (**Ubuntu LTS**, **Amazon Linux**), Docker Container và Kubernetes Pod đều vận hành trên nhân **Linux** không có giao diện đồ họa (GUI). Khi Staging gặp lỗi 502 Bad Gateway, container bị dừng đột ngột hoặc cần kiểm tra tệp cấu hình Nginx, việc nắm chắc 20 lệnh Terminal cơ bản giúp bạn khoanh vùng nguyên nhân trong vài phút thay vì chờ đợi đội DevOps.

---

## 2. Nhóm 1 — Điều hướng thư mục và thao tác tệp tin (6 lệnh)

| STT | Lệnh | Công dụng chính | Cú pháp thực chiến tại NovaTech |
|---|---|---|---|
| 1 | `pwd` | In đường dẫn thư mục làm việc hiện tại | `pwd` |
| 2 | `ls` | Liệt kê tệp/thư mục kèm quyền và kích thước | `ls -lah /home/lmsadmin/corporate-lms` |
| 3 | `cd` | Di chuyển giữa các thư mục | `cd /var/log/nginx` hoặc `cd -` (quay lại thư mục trước) |
| 4 | `cp` | Sao chép tệp hoặc toàn bộ thư mục (`-r`) | `cp -r ./nginx ./nginx.bak` |
| 5 | `mv` | Di chuyển hoặc đổi tên tệp/thư mục | `mv docker-compose.yml docker-compose.old.yml` |
| 6 | `rm` | Xóa tệp hoặc thư mục (cần cực kỳ cẩn trọng) | `rm -f temp.log` hoặc `rm -rf ./dist` |

```bash
# Kiểm tra nhanh không gian thư mục dự án và phân biệt tệp ẩn (.env, .gitignore)
cd /home/lmsadmin/corporate-lms
pwd
ls -lah
```

> **Cảnh báo an toàn:** Tuyệt đối không chạy `rm -rf /` hoặc `rm -rf *` khi chưa kiểm tra `pwd`. Trước khi xóa thư mục quan trọng trên máy chủ Staging, hãy chạy `ls` với cùng mẫu đường dẫn để xác nhận chính xác danh sách tệp sẽ bị xóa.

---

## 3. Nhóm 2 — Phân quyền tệp tin và quyền thực thi (2 lệnh)

Linux quản lý quyền truy cập theo 3 đối tượng (**Owner – Group – Others**) với 3 giá trị số bát phân: **Read (`r = 4`)**, **Write (`w = 2`)**, **Execute (`x = 1`)**.

| STT | Lệnh | Ý nghĩa & Mức quyền tiêu chuẩn | Ví dụ áp dụng |
|---|---|---|---|
| 7 | `chmod` | Thay đổi quyền đọc/ghi/thực thi tệp | `chmod 400 ~/.ssh/vm-lms-key.pem` (khóa SSH chỉ chủ sở hữu đọc) |
| 8 | `chown` | Đổi chủ sở hữu (`user:group`) của tệp/thư mục | `sudo chown -R lmsadmin:lmsadmin /home/lmsadmin/uploads` |

Ba bộ quyền `chmod` xuất hiện thường xuyên nhất trong công việc:
- **`400` (`r--------`):** Bắt buộc cho tệp khóa riêng tư SSH (`.pem`). OpenSSH sẽ từ chối kết nối với lỗi `UNPROTECTED PRIVATE KEY FILE` nếu khóa có quyền quá rộng như `644` hoặc `777`.
- **`644` (`rw-r--r--`):** Quyền chuẩn cho tệp cấu hình (`.conf`, `.yml`, `.json`) — chủ sở hữu đọc/ghi, người khác chỉ đọc.
- **`755` (`rwxr-xr-x`):** Quyền chuẩn cho thư mục và script triển khai (`.sh`). **Nghiêm cấm dùng `chmod 777`** trên môi trường Staging/Production vì cho phép mọi tiến trình tùy ý sửa hoặc thực thi mã độc.

---

## 4. Nhóm 3 — Xem nội dung, tìm kiếm văn bản và theo dõi Log (5 lệnh)

| STT | Lệnh | Công dụng chính | Cú pháp thực chiến |
|---|---|---|---|
| 9 | `cat` | In toàn bộ nội dung tệp nhỏ hoặc nối tệp | `cat /etc/nginx/conf.d/default.conf` |
| 10 | `less` | Đọc tệp log dung lượng lớn theo trang (tìm bằng `/`, thoát `q`) | `less /var/log/nginx/error.log` |
| 11 | `tail` | Xem `n` dòng cuối hoặc theo dõi log thời gian thực (`-f`) | `tail -n 100 -f /var/log/app/backend.log` |
| 12 | `grep` | Lọc dòng theo từ khóa hoặc biểu thức chính quy | `grep -rnE "ERROR\|502" /var/log/nginx/` |
| 13 | `find` | Tìm tệp/thư mục theo tên, dung lượng hoặc thời gian sửa | `find /var/log -name "*.log" -mtime +14` |

```bash
# Chuỗi pipe thực chiến: lọc 20 dòng lỗi 5xx mới nhất và đếm tần suất theo mã lỗi
grep " 50[0-4] " /var/log/nginx/access.log | tail -n 20
```

---

## 5. Nhóm 4 — Kết nối từ xa, kiểm tra mạng và gọi API (3 lệnh)

| STT | Lệnh | Công dụng chính | Cú pháp thực chiến |
|---|---|---|---|
| 14 | `ssh` | Đăng nhập điều khiển máy chủ Linux từ xa qua giao thức mã hóa | `ssh -i ~/.ssh/vm-lms-key.pem lmsadmin@40.115.232.28` |
| 15 | `curl` | Gửi HTTP Request kiểm tra API, Header, TLS và Health Check | `curl -fsS -I https://novatech-lms.duckdns.org/api/v1/health` |
| 16 | `ss` | Kiểm tra cổng TCP/UDP đang lắng nghe (thay thế `netstat` cũ) | `ss -tulpn` |

Các cờ `curl` lập trình viên Backend/QA dùng hằng ngày:
- `-I`: Chỉ lấy HTTP Response Headers (kiểm tra nhanh mã `200 OK`, `301`, `403`, chứng chỉ TLS).
- `-sS`: Ẩn thanh tiến trình (`silent`) nhưng vẫn in thông báo lỗi khi kết nối thất bại.
- `-X POST -H "Content-Type: application/json" -d '{"email":"..."}'`: Gửi JSON payload kiểm thử nhanh API ngay từ máy chủ mà không cần Postman.

---

## 6. Nhóm 5 — Giám sát tiến trình, tài nguyên và dịch vụ hệ thống (4 lệnh)

| STT | Lệnh | Công dụng chính | Cú pháp thực chiến |
|---|---|---|---|
| 17 | `ps` | Liệt kê tiến trình đang chạy và mã định danh PID | `ps aux \| grep node` |
| 18 | `df` / `du` | Kiểm tra dung lượng ổ đĩa trống (`df`) và kích thước thư mục (`du`) | `df -h` và `du -sh /var/lib/docker/*` |
| 19 | `free` | Kiểm tra bộ nhớ RAM, bộ đệm và Swap đang sử dụng | `free -m` |
| 20 | `journalctl` | Tra cứu log của dịch vụ `systemd` (Docker, Nginx, SSHD) | `sudo journalctl -u docker -n 50 --no-pager` |

```bash
# Bộ 4 lệnh khám sức khỏe nhanh khi máy chủ Staging có dấu hiệu chậm
df -h
free -m
ss -tulpn | grep -E "80|443|3000|3001"
sudo journalctl -u nginx --since "30 minutes ago" --no-pager
```

---

## 7. Những lỗi thường gặp của lập trình viên mới & Cách xử lý chuẩn

| Tình huống thường gặp | Hành động sai (Cần tránh) | Hành động chuẩn tại NovaTech |
|---|---|---|
| Lỗi `Permission denied` khi chạy script hoặc SSH bằng file `.pem` | Chạy `chmod 777` cho toàn bộ thư mục để "chạy cho xong" | Dùng đúng `chmod 400` cho khóa SSH và `chmod 755` cho file script |
| Đọc tệp log Production nặng 2 GB bằng lệnh `cat` | Gõ `cat app.log` làm treo phiên SSH do đổ hàng triệu dòng | Dùng `tail -n 200`, `less` hoặc kết hợp `grep` với khoảng thời gian |
| Máy chủ hết dung lượng đĩa gây lỗi ghi PostgreSQL | Khởi động lại máy chủ mà không kiểm tra nguyên nhân | Chạy `df -h` và `du -sh /*` để tìm thư mục chiếm đĩa (thường là log cũ hoặc Docker build cache) rồi dọn an toàn |
| Gửi `curl` kiểm tra API có redirect mà thấy kết quả rỗng | Kết luận sai rằng API bị lỗi | Bổ sung cờ `-iL` (hiện header và tự theo dõi redirect) hoặc `-v` (verbose) để đọc rõ mã trạng thái |

---

## 8. Checklist tự kiểm tra trước khi chuyển bài
- [ ] Phân biệt được ý nghĩa quyền `chmod 400`, `644`, `755` và lý do cấm dùng `777`.
- [ ] Biết dùng kết hợp `tail -f`, `grep` và `journalctl -u <service>` để truy vết sự cố dịch vụ.
- [ ] Kiểm tra được tình trạng ổ đĩa (`df -h`), bộ nhớ (`free -m`) và cổng mạng đang mở (`ss -tulpn`).
- [ ] Gửi được lệnh `curl` kiểm tra endpoint `/health` và đọc mã trạng thái HTTP.

---

## 9. Tóm tắt nhanh (Key Takeaways)
- **Điều hướng & Tệp tin:** `pwd`, `ls -lah`, `cd`, `cp`, `mv`, `rm` (luôn kiểm tra đường dẫn trước khi xóa).
- **Bảo mật quyền truy cập:** `chmod 400` bắt buộc cho khóa SSH `.pem`; dùng `chown` thay vì mở quyền `777`.
- **Truy vết & Vận hành:** Kết hợp `tail -f`, `grep`, `less`, `journalctl`, `curl`, `ss -tulpn`, `df -h` và `free -m` giúp chẩn đoán nhanh 90% sự cố hàng ngày trên máy chủ Linux.
