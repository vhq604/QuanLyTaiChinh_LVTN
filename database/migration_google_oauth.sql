-- Chạy một lần trên MySQL production trước khi bật nút đăng nhập Google.
USE quan_ly_tai_chinh_ca_nhan;

CREATE TABLE IF NOT EXISTS tai_khoan_lien_ket (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    nha_cung_cap VARCHAR(30) NOT NULL,
    provider_user_id VARCHAR(191) NOT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_lien_ket_provider_user (nha_cung_cap, provider_user_id),
    UNIQUE KEY uk_lien_ket_nguoi_dung_provider (ma_nguoi_dung, nha_cung_cap),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
