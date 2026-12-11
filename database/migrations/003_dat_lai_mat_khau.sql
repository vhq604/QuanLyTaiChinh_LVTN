CREATE TABLE IF NOT EXISTS ma_dat_lai_mat_khau (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_hash CHAR(64) NOT NULL UNIQUE,
    het_han DATETIME NOT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_ma_dat_lai_nguoi_dung (ma_nguoi_dung),
    INDEX idx_ma_dat_lai_het_han (het_han),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
