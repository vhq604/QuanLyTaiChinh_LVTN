# Thư mục Cơ sở dữ liệu (MySQL)

Thư mục này chứa kịch bản khởi tạo cơ sở dữ liệu MySQL cho ứng dụng **Quản lý Tài chính Cá nhân**.

## Danh sách 19 bảng (Tên tiếng Việt không dấu)
1. `nguoi_dung`: Tài khoản người dùng, trạng thái khóa, thông tin đăng nhập, chu kỳ lương và gói dịch vụ.
2. `vi_tien`: Các nguồn tiền (tiền mặt, ngân hàng, thanh toán điện tử) và số dư hiện tại.
3. `chuyen_tien_vi`: Lịch sử chuyển tiền nội bộ giữa các nguồn tiền.
4. `danh_muc`: Danh mục thu nhập và chi tiêu.
5. `giao_dich`: Lịch sử giao dịch thu, chi gắn với nguồn tiền và danh mục.
6. `mau_giao_dich`: Mẫu ghi nhanh giao dịch 1 chạm.
7. `ngan_sach`: Hạn mức ngân sách theo danh mục và chu kỳ thời gian.
8. `muc_tieu_tiet_kiem`: Các mục tiêu tích lũy tài chính.
9. `dong_gop_tiet_kiem`: Lịch sử các lần nạp tiền vào mục tiêu tiết kiệm.
10. `khoan_vay_no`: Các khoản cho vay và đi vay.
11. `thanh_toan_vay_no`: Lịch sử thanh toán từng phần hoặc tất toán khoản vay nợ.
12. `huy_hieu`: Danh sách huy hiệu thành tích hệ thống.
13. `thu_thach`: Danh sách thử thách tiết kiệm.
14. `tham_gia_thu_thach`: Tiến độ tham gia thử thách của người dùng.
15. `huy_hieu_nguoi_dung`: Các huy hiệu người dùng đã mở khóa.
16. `don_hang_goi_pro`: Lịch sử nâng cấp gói Pro.
17. `lich_su_quang_cao`: Lịch sử xem video minh họa nhận 6h dùng thử Pro; backend giới hạn 3 lượt mỗi ngày.
18. `nhat_ky_quan_tri_goi`: Lịch sử admin điều chỉnh gói, người thực hiện và lý do.
19. `ma_dat_lai_mat_khau`: Hash mã khôi phục, tài khoản sở hữu và thời hạn sử dụng.

## Cách khởi tạo nhanh
- **Cách 1 (Tự động):** Khi chạy Backend (`npm run dev`), hệ thống tự động kết nối MySQL, tạo database `quan_ly_tai_chinh_ca_nhan`, tạo các bảng từ file `schema.sql` và nạp dữ liệu mẫu.
- **Cách 2 (Thủ công):** Mở **MySQL Workbench** hoặc **phpMyAdmin**, chọn Import / Run SQL Script và chọn file `database/schema.sql`.

## Cập nhật database đã tồn tại cho khu vực quản trị
- Trên môi trường local, backend thêm cột nguồn gói và bảng nhật ký quản trị khi khởi tạo schema.
- Với database triển khai sẵn (ví dụ Vercel/TiDB), chạy một lần `database/migrations/001_quan_tri_goi_dich_vu.sql` trước khi cập nhật backend. Tệp này chỉ dành cho database chưa có cột `nguon_goi_dich_vu`.
- Với database đã triển khai, chạy một lần `database/migrations/002_khoa_tai_khoan.sql` để thêm trạng thái khóa tài khoản. Backend local sẽ tự thêm cột này khi khởi động.
- Với database đã triển khai, chạy một lần `database/migrations/003_dat_lai_mat_khau.sql` để tạo bảng mã khôi phục mật khẩu.
- Cấu hình `RESEND_API_KEY` và `RESEND_FROM_EMAIL` ở môi trường backend (xem `.env.example`) để gửi email khôi phục. Địa chỉ gửi phải thuộc domain đã xác minh trên Resend; `APP_BASE_URL` phải là URL frontend công khai chính xác để liên kết đặt lại mật khẩu hoạt động.
- Mã khôi phục được lưu dạng hash, hết hạn sau 30 phút và chỉ dùng một lần. Tài khoản Google cũng có thể đặt mật khẩu riêng của ứng dụng qua email đã xác minh; đăng nhập Google vẫn hoạt động bình thường.
- Đặt `ADMIN_EMAILS` trong môi trường backend thành danh sách email tài khoản admin, phân tách bằng dấu phẩy. Không dùng email này ở frontend để cấp quyền; API luôn xác minh ở backend.
- Gói Pro được admin cấp là quyền thủ công 30/365 ngày, không tạo đơn hàng hay ghi nhận thanh toán. Mọi lần điều chỉnh cần có lý do và được lưu trong `nhat_ky_quan_tri_goi`.
