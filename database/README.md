# Thư mục Cơ sở dữ liệu (MySQL)

Thư mục này chứa kịch bản khởi tạo cơ sở dữ liệu MySQL cho ứng dụng **Quản lý Tài chính Cá nhân**.

## Danh sách 17 bảng (Tên tiếng Việt không dấu)
1. `nguoi_dung`: Tài khoản người dùng, thông tin đăng nhập, chu kỳ lương và gói dịch vụ.
2. `vi_tien`: Các ví tiền (tiền mặt, ngân hàng, ví điện tử) và số dư hiện tại.
3. `chuyen_tien_vi`: Lịch sử chuyển tiền nội bộ giữa các ví.
4. `danh_muc`: Danh mục thu nhập và chi tiêu.
5. `giao_dich`: Lịch sử giao dịch thu, chi gắn với ví và danh mục.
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

## Cách khởi tạo nhanh
- **Cách 1 (Tự động):** Khi chạy Backend (`npm run dev`), hệ thống tự động kết nối MySQL, tạo database `quan_ly_tai_chinh_ca_nhan`, tạo toàn bộ 17 bảng từ file `schema.sql` và nạp dữ liệu mẫu.
- **Cách 2 (Thủ công):** Mở **MySQL Workbench** hoặc **phpMyAdmin**, chọn Import / Run SQL Script và chọn file `database/schema.sql`.
