-- Chạy đúng một lần trên database đã triển khai để chuyển quyền quản trị
-- từ danh sách email trong biến môi trường sang cột vai_tro.
--
-- Sau khi chạy, cấp quyền admin cho tài khoản cụ thể bằng một trong hai cách:
--   1) Chạy: npm run admin:grant -- <email>
--   2) Chạy SQL: UPDATE nguoi_dung SET vai_tro = 'admin' WHERE email = '<email>';
--
-- Không còn tự động cấp quyền admin dựa trên ADMIN_EMAILS khi đăng nhập/đăng ký.
ALTER TABLE nguoi_dung
  ADD COLUMN vai_tro ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER bi_khoa;

-- Chuyển các tài khoản admin đang có sang cột mới (chạy thủ công với email thật):
-- UPDATE nguoi_dung SET vai_tro = 'admin' WHERE email IN ('admin@example.com');
