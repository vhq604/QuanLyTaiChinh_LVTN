# Thư mục Cơ sở dữ liệu (MySQL)

Thư mục này chứa kịch bản khởi tạo cơ sở dữ liệu MySQL cho ứng dụng **Quản lý Tài chính Cá nhân**.

## Danh sách 20 bảng (Tên tiếng Việt không dấu)
1. `nguoi_dung`: Tài khoản người dùng, trạng thái khóa, vai trò, thông tin đăng nhập, chu kỳ lương và gói dịch vụ.
2. `tai_khoan_lien_ket`: Liên kết tài khoản nội bộ với tài khoản Google (OAuth).
3. `ma_dat_lai_mat_khau`: Hash mã khôi phục, tài khoản sở hữu và thời hạn sử dụng.
4. `vi_tien`: Các nguồn tiền (tiền mặt, ngân hàng, thanh toán điện tử) và số dư hiện tại.
5. `chuyen_tien_vi`: Lịch sử chuyển tiền nội bộ giữa các nguồn tiền.
6. `danh_muc`: Danh mục thu nhập và chi tiêu.
7. `giao_dich`: Lịch sử giao dịch thu, chi gắn với nguồn tiền và danh mục.
8. `mau_giao_dich`: Mẫu ghi nhanh giao dịch 1 chạm.
9. `ngan_sach`: Hạn mức ngân sách theo danh mục và chu kỳ thời gian.
10. `muc_tieu_tiet_kiem`: Các mục tiêu tích lũy tài chính.
11. `dong_gop_tiet_kiem`: Lịch sử các lần nạp tiền vào mục tiêu tiết kiệm.
12. `khoan_vay_no`: Các khoản cho vay và đi vay.
13. `thanh_toan_vay_no`: Lịch sử thanh toán từng phần hoặc tất toán khoản vay nợ.
14. `huy_hieu`: Danh sách huy hiệu thành tích hệ thống.
15. `thu_thach`: Danh sách thử thách tiết kiệm.
16. `tham_gia_thu_thach`: Tiến độ tham gia thử thách của người dùng.
17. `huy_hieu_nguoi_dung`: Các huy hiệu người dùng đã mở khóa.
18. `don_hang_goi_pro`: Lịch sử nâng cấp gói Pro.
19. `lich_su_quang_cao`: Lịch sử xem video minh họa nhận 6h dùng thử Pro; backend giới hạn 3 lượt mỗi ngày.
20. `nhat_ky_quan_tri_goi`: Lịch sử admin điều chỉnh gói, người thực hiện và lý do.

> Sơ đồ ERD khớp schema hiện tại: `docs/diagrams/erd_tu_schema.mmd`.

## Cách khởi tạo nhanh
- **Cách 1 (Tự động):** Khi chạy Backend (`npm run dev`), hệ thống tự động kết nối MySQL, tạo database `quan_ly_tai_chinh_ca_nhan`, tạo các bảng từ file `schema.sql` và nạp dữ liệu mẫu.
- **Cách 2 (Thủ công):** Mở **MySQL Workbench** hoặc **phpMyAdmin**, chọn Import / Run SQL Script và chọn file `database/schema.sql`.

## Bộ dữ liệu demo phục vụ bảo vệ đồ án

Dataset được sinh trong `backend/services/duLieuMau.js`, tính lùi từ ngày chạy nên lúc nào cũng có “tháng này / tháng trước”.

### Tài khoản
| Vai trò | Email | Mật khẩu | Ghi chú |
| --- | --- | --- | --- |
| Nhân viên văn phòng (chính) | `demo@taichinh.vn` | `Demo@123` | Chốt lương ngày 5, đang dùng Pro do admin cấp |
| Quản trị viên | Email đầu tiên trong `ADMIN_EMAILS` | `Admin@123` nếu tài khoản được seed tạo mới | Chỉ dùng khi seed ở môi trường phát triển; production cấp quyền bằng `npm run admin:grant -- <email>` |
| Tài khoản phụ | `nguoidung.khoa@taichinh.vn` | `Demo@123` | Đang bị khóa sẵn để admin mở khóa trên sân khấu |

### Dữ liệu đã phủ
- **6 tháng giao dịch** (5 tháng lịch sử + tháng hiện tại), 15–18 giao dịch/tháng; tháng gần nhất cố ý chi cao để biểu đồ có biến động.
- **3 ví:** Tiền mặt, Vietcombank, MoMo + 7 giao dịch chuyển tiền nội bộ (rút tiền mặt hằng tháng và ATM 500.000đ).
- **Danh mục:** bộ mặc định + danh mục tự tạo “Chăm sóc thú cưng”.
- **Mẫu ghi nhanh:** Cà phê sáng, Cơm trưa văn phòng, Đổ xăng xe máy.
- **5 ngân sách tháng hiện tại:** Ăn uống 80% (cảnh báo), Mua sắm 120% (vượt), Nhà ở 100% (cố định), Di chuyển 40%, Giải trí 60%.
- **3 mục tiêu tiết kiệm:** đang thực hiện (có 4 lần đóng góp), đã hoàn thành, đã hủy.
- **4 khoản vay nợ:** cho vay trả một phần, đi vay sắp đến hạn, đi vay quá hạn, đã trả xong.
- **3 thử thách:** đang tham gia (~60%), đã hoàn thành (kèm huy hiệu), thất bại.
- **Gói Pro + nhật ký quản trị:** admin cấp Pro thủ công cho tài khoản demo, có ghi log để demo trang quản trị.

### Cách nạp lại
```bash
npm run seed          # chỉ nạp khi tài khoản demo chưa có dữ liệu
npm run seed:reset    # xóa dữ liệu demo cũ của demo@taichinh.vn rồi nạp lại
```
`--reset` chỉ xóa dữ liệu tài chính của đúng tài khoản được seed, không đụng tới tài khoản khác. Có thể chỉ định tài khoản khác bằng `npm run seed -- --email user@example.com` (tài khoản phải tồn tại trước).

Dataset được sinh tương đối theo ngày chạy nên có thể dựng lại đúng kịch bản trên máy khác bằng `npm run seed:reset`. Nếu cần tệp CSV giao dịch để nộp kèm, đăng nhập tài khoản demo (đang Pro) và dùng chức năng xuất CSV/XLSX ở màn Thống kê.

## Cập nhật database đã tồn tại cho khu vực quản trị
- Trên môi trường local, backend thêm cột nguồn gói và bảng nhật ký quản trị khi khởi tạo schema.
- Với database triển khai sẵn (ví dụ Vercel/TiDB), chạy một lần `database/migrations/001_quan_tri_goi_dich_vu.sql` trước khi cập nhật backend. Tệp này chỉ dành cho database chưa có cột `nguon_goi_dich_vu`.
- Với database đã triển khai, chạy một lần `database/migrations/002_khoa_tai_khoan.sql` để thêm trạng thái khóa tài khoản. Backend local sẽ tự thêm cột này khi khởi động.
- Với database đã triển khai, chạy một lần `database/migrations/003_dat_lai_mat_khau.sql` để tạo bảng mã khôi phục mật khẩu.
- Chạy `database/migrations/004_vai_tro_quan_tri.sql` để thêm cột `vai_tro`. Sau đó cấp quyền admin bằng `npm run admin:grant -- <email>` (hoặc `npm run admin:revoke -- <email>` để thu hồi). Quyền admin **không còn** suy ra từ danh sách email trong biến môi trường.
- Chạy `database/migrations/005_trang_thai_don_hang.sql` để đổi mặc định trạng thái đơn hàng từ `paid` sang `pending`.
- Cấu hình `RESEND_API_KEY` và `RESEND_FROM_EMAIL` ở môi trường backend (xem `.env.example`) để gửi email khôi phục. Địa chỉ gửi phải thuộc domain đã xác minh trên Resend; `APP_BASE_URL` phải là URL frontend công khai chính xác để liên kết đặt lại mật khẩu hoạt động.
- Mã khôi phục được lưu dạng hash, hết hạn sau 30 phút và chỉ dùng một lần. Tài khoản Google cũng có thể đặt mật khẩu riêng của ứng dụng qua email đã xác minh; đăng nhập Google vẫn hoạt động bình thường.
- Quyền admin được lưu ở cột `vai_tro` của bảng `nguoi_dung`. Cấp quyền bằng `npm run admin:grant -- <email>`, thu hồi bằng `npm run admin:revoke -- <email>`. `ADMIN_EMAILS` chỉ còn dùng để tạo tài khoản admin cho bộ dữ liệu demo ở môi trường phát triển; không dùng email để cấp quyền khi đăng nhập.
- Gói Pro được admin cấp là quyền thủ công 30/365 ngày, không tạo đơn hàng hay ghi nhận thanh toán. Mọi lần điều chỉnh cần có lý do và được lưu trong `nhat_ky_quan_tri_goi`.
