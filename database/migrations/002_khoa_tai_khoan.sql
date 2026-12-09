-- Chạy đúng một lần trên database đã triển khai để bật chức năng khóa tài khoản.
ALTER TABLE nguoi_dung
  ADD COLUMN bi_khoa TINYINT(1) NOT NULL DEFAULT 0 AFTER mat_khau_ma_hoa;
