# Báo cáo cập nhật dự án — 08/12/2026

> **Ghi chú lịch sử:** từ 11/12/2026, quyền quản trị được lưu ở cột `vai_tro` thay vì suy ra từ `ADMIN_EMAILS`. Nội dung dưới đây phản ánh trạng thái tại thời điểm 08/12/2026.

## Tóm tắt

Hôm nay dự án được cập nhật theo hai hướng: cải thiện trải nghiệm và khả năng tiếp cận của giao diện hiện có; xây dựng khu vực quản trị để tra cứu tài khoản và điều chỉnh gói dịch vụ. Người dùng xác nhận đã chạy migration trên TiDB Cloud và push code lên Git.

## Cập nhật giao diện

- Cho phép người dùng Free xem trước cách phân bổ ngân sách theo phương pháp 6 chiếc lọ; thao tác áp dụng vẫn yêu cầu Pro.
- Giữ trạng thái biểu mẫu khi chuyển qua lại giữa các trang đã mở, đồng thời làm mới dữ liệu danh sách khi quay lại trang.
- Thêm tìm kiếm hướng dẫn, ưu tiên nội dung liên quan đến trang hiện tại và thêm lối tắt mở hướng dẫn.
- Bổ sung xác nhận trước các thao tác xóa; cải thiện thông báo tải lỗi, thông báo trạng thái và thao tác thử tải lại.
- Thêm phím tắt ghi giao dịch nhanh (`N`/`Ctrl+N`), tìm giao dịch (`/`) và đóng hộp thoại (`Esc`).
- Cải thiện nhãn biểu mẫu, tên nút, mô tả lỗi đăng nhập, focus bàn phím và nhãn cho các nút biểu tượng.
- Cho phép nhập số tiền theo cách viết có dấu phân cách hàng nghìn, ví dụ `120000` hoặc `120.000`.

## Khu vực quản trị

- Thêm trang admin gồm số liệu tổng quan Free/Pro, tìm kiếm tài khoản theo tên/email/ID và lọc theo gói.
- Admin có thể chuyển tài khoản về Free hoặc cấp Pro 30/365 ngày. Thao tác cần lý do, có xác nhận và được lưu trong nhật ký quản trị.
- Gói Pro do admin cấp được phân biệt với gói thanh toán và không tạo đơn hàng giả.
- Backend kiểm tra quyền admin theo danh sách email `ADMIN_EMAILS`; giao diện không phải cơ chế cấp quyền.
- Trang admin chỉ đọc thông tin tài khoản/gói; không hiển thị giao dịch hoặc số dư của người dùng.

## Database và triển khai

- Thêm cột `nguon_goi_dich_vu` và bảng `nhat_ky_quan_tri_goi` vào schema.
- Tạo migration cho database đã tồn tại: `database/migrations/001_quan_tri_goi_dich_vu.sql`.
- Cập nhật cấu hình môi trường mẫu và hướng dẫn cài đặt trong `database/README.md`.
- Theo xác nhận của người dùng: migration TiDB Cloud đã chạy thành công và code đã được push lên Git.
- Quyền admin dùng email cấu hình trong môi trường backend; cần bảo đảm biến `ADMIN_EMAILS` áp dụng cho Production và ứng dụng/backend đã nhận cấu hình mới.

## Kiểm tra và việc còn lại

- `git diff --check`: đã chạy, không phát hiện lỗi định dạng.
- Chưa chạy build hoặc kiểm thử tự động.
- Cần kiểm tra trên bản Production: đăng nhập bằng tài khoản email admin, thấy mục **Quản trị tài khoản**, tìm được tài khoản và xác minh nhật ký sau một lần điều chỉnh gói thử nghiệm.
- Phạm vi hiện tại chưa có thao tác khóa/mở khóa hoặc xóa tài khoản.

## Các tệp chính

- `frontend/src/components/QuanTriTaiKhoan.jsx`
- `backend/routes/quanTriRoutes.js`
- `backend/middleware/xacThucJwt.js`
- `database/schema.sql`
- `database/migrations/001_quan_tri_goi_dich_vu.sql`
- `database/README.md`
- `frontend/src/App.jsx`
