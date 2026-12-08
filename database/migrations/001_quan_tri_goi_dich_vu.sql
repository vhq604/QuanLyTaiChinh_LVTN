-- Chạy đúng một lần trên database đã tồn tại trước khi triển khai phiên bản admin.
ALTER TABLE nguoi_dung
  ADD COLUMN nguon_goi_dich_vu ENUM('paid', 'admin') NOT NULL DEFAULT 'paid' AFTER goi_dich_vu;

CREATE TABLE IF NOT EXISTS nhat_ky_quan_tri_goi (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ma_quan_tri BIGINT UNSIGNED NOT NULL,
  ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
  goi_cu VARCHAR(30) NOT NULL,
  goi_moi VARCHAR(30) NOT NULL,
  han_cu DATETIME DEFAULT NULL,
  han_moi DATETIME DEFAULT NULL,
  ly_do VARCHAR(255) NOT NULL,
  ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_nhat_ky_quan_tri_thoi_gian (ngay_tao),
  FOREIGN KEY (ma_quan_tri) REFERENCES nguoi_dung(id) ON DELETE RESTRICT,
  FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
