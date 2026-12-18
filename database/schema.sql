-- ============================================================================
-- CƠ SỞ DỮ LIỆU: QUẢN LÝ TÀI CHÍNH CÁ NHÂN (MySQL 8.0)
-- Toàn bộ tên bảng và cột sử dụng tiếng Việt không dấu, đồng nhất với Backend
-- ============================================================================

CREATE DATABASE IF NOT EXISTS quan_ly_tai_chinh_ca_nhan
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE quan_ly_tai_chinh_ca_nhan;

-- 1. Bảng lưu trữ thông tin tài khoản người dùng
CREATE TABLE IF NOT EXISTS nguoi_dung (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ho_ten VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    mat_khau_ma_hoa VARCHAR(255) NOT NULL,
    bi_khoa TINYINT(1) NOT NULL DEFAULT 0,
    vai_tro ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    anh_dai_dien VARCHAR(255) DEFAULT NULL,
    ngay_chot_luong TINYINT UNSIGNED NOT NULL DEFAULT 1,
    goi_dich_vu ENUM('free', 'pro_monthly', 'pro_yearly') NOT NULL DEFAULT 'free',
    nguon_goi_dich_vu ENUM('paid', 'admin') NOT NULL DEFAULT 'paid',
    ngay_het_han_goi DATETIME DEFAULT NULL,
    ngay_het_han_quang_cao DATETIME DEFAULT NULL,
    so_lan_xem_quang_cao INT UNSIGNED NOT NULL DEFAULT 0,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tài khoản OAuth gắn với người dùng nội bộ; provider_user_id là ID ổn định từ Google.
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

-- Mã đặt lại mật khẩu chỉ lưu hash; mỗi mã dùng một lần và tự hết hạn.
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

-- 2. Bảng ví tiền của từng người dùng
CREATE TABLE IF NOT EXISTS vi_tien (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ten_vi VARCHAR(100) NOT NULL,
    loai_vi ENUM('cash', 'bank', 'ewallet', 'other') NOT NULL DEFAULT 'cash',
    so_du_ban_dau DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    so_du_hien_tai DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    mo_ta VARCHAR(255) DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_vi_tien_khong_am CHECK (so_du_ban_dau >= 0 AND so_du_hien_tai >= 0),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bảng lịch sử chuyển tiền nội bộ giữa các ví (không tính vào Thu/Chi)
CREATE TABLE IF NOT EXISTS chuyen_tien_vi (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_vi_nguon BIGINT UNSIGNED NOT NULL,
    ma_vi_dich BIGINT UNSIGNED NOT NULL,
    so_tien DECIMAL(15,2) NOT NULL,
    ngay_chuyen DATE NOT NULL,
    ghi_chu VARCHAR(255) DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_chuyen_vi_nguoi_dung_ngay (ma_nguoi_dung, ngay_chuyen),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_vi_nguon) REFERENCES vi_tien(id) ON DELETE RESTRICT,
    FOREIGN KEY (ma_vi_dich) REFERENCES vi_tien(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Bảng danh mục thu nhập và chi tiêu
CREATE TABLE IF NOT EXISTS danh_muc (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED DEFAULT NULL,
    ten_danh_muc VARCHAR(100) NOT NULL,
    loai_danh_muc ENUM('income', 'expense') NOT NULL,
    bieu_tuong VARCHAR(100) DEFAULT 'tag',
    mau_sac VARCHAR(20) DEFAULT '#0F766E',
    la_mac_dinh TINYINT(1) NOT NULL DEFAULT 0,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Bảng giao dịch thu nhập và chi tiêu
CREATE TABLE IF NOT EXISTS giao_dich (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_vi BIGINT UNSIGNED NOT NULL,
    ma_danh_muc BIGINT UNSIGNED NOT NULL,
    loai_giao_dich ENUM('income', 'expense') NOT NULL,
    so_tien DECIMAL(15,2) NOT NULL,
    phi_phat_sinh DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    ly_do_phat_sinh VARCHAR(255) DEFAULT NULL,
    ngay_giao_dich DATE NOT NULL,
    ghi_chu TEXT DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_giao_dich_nguoi_dung_ngay (ma_nguoi_dung, ngay_giao_dich),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_vi) REFERENCES vi_tien(id) ON DELETE RESTRICT,
    FOREIGN KEY (ma_danh_muc) REFERENCES danh_muc(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bảng mẫu giao dịch ghi nhanh 1 chạm
CREATE TABLE IF NOT EXISTS mau_giao_dich (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ten_mau VARCHAR(100) NOT NULL,
    ma_vi BIGINT UNSIGNED NOT NULL,
    ma_danh_muc BIGINT UNSIGNED NOT NULL,
    loai_giao_dich ENUM('income', 'expense') NOT NULL,
    so_tien DECIMAL(15,2) NOT NULL,
    ghi_chu VARCHAR(255) DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_vi) REFERENCES vi_tien(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_danh_muc) REFERENCES danh_muc(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Bảng ngân sách theo danh mục
CREATE TABLE IF NOT EXISTS ngan_sach (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_danh_muc BIGINT UNSIGNED NOT NULL,
    han_muc DECIMAL(15,2) NOT NULL,
    ngay_bat_dau DATE NOT NULL,
    ngay_ket_thuc DATE NOT NULL,
    nguong_canh_bao TINYINT UNSIGNED NOT NULL DEFAULT 80,
    tinh_chat ENUM('variable', 'fixed') NOT NULL DEFAULT 'variable',
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_ngan_sach_nguoi_dung_danh_muc (ma_nguoi_dung, ma_danh_muc),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_danh_muc) REFERENCES danh_muc(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Bảng mục tiêu tiết kiệm
CREATE TABLE IF NOT EXISTS muc_tieu_tiet_kiem (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_vi BIGINT UNSIGNED DEFAULT NULL,
    ten_muc_tieu VARCHAR(150) NOT NULL,
    so_tien_muc_tieu DECIMAL(15,2) NOT NULL,
    so_tien_hien_tai DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    han_hoan_thanh DATE DEFAULT NULL,
    trang_thai ENUM('in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'in_progress',
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_vi) REFERENCES vi_tien(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Bảng lịch sử đóng góp vào mục tiêu tiết kiệm
CREATE TABLE IF NOT EXISTS dong_gop_tiet_kiem (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_muc_tieu BIGINT UNSIGNED NOT NULL,
    ma_vi BIGINT UNSIGNED DEFAULT NULL,
    so_tien DECIMAL(15,2) NOT NULL,
    ngay_dong_gop DATE NOT NULL,
    ghi_chu VARCHAR(255) DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_muc_tieu) REFERENCES muc_tieu_tiet_kiem(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_vi) REFERENCES vi_tien(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Bảng quản lý các khoản cho vay và đi vay
CREATE TABLE IF NOT EXISTS khoan_vay_no (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_vi BIGINT UNSIGNED DEFAULT NULL,
    loai_khoan ENUM('lend', 'borrow') NOT NULL,
    ten_doi_tuong VARCHAR(150) NOT NULL,
    tong_tien DECIMAL(15,2) NOT NULL,
    da_thanh_toan DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    ngay_bat_dau DATE NOT NULL,
    han_thanh_toan DATE DEFAULT NULL,
    trang_thai ENUM('unpaid', 'partial', 'paid') NOT NULL DEFAULT 'unpaid',
    ghi_chu TEXT DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_vi) REFERENCES vi_tien(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Bảng lịch sử thanh toán từng đợt của khoản vay nợ
CREATE TABLE IF NOT EXISTS thanh_toan_vay_no (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_khoan_vay_no BIGINT UNSIGNED NOT NULL,
    ma_vi BIGINT UNSIGNED DEFAULT NULL,
    so_tien DECIMAL(15,2) NOT NULL,
    ngay_thanh_toan DATE NOT NULL,
    ghi_chu VARCHAR(255) DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_khoan_vay_no) REFERENCES khoan_vay_no(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_vi) REFERENCES vi_tien(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Bảng danh mục huy hiệu thành tích
CREATE TABLE IF NOT EXISTS huy_hieu (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_huy_hieu VARCHAR(150) NOT NULL,
    mo_ta TEXT DEFAULT NULL,
    bieu_tuong VARCHAR(255) DEFAULT 'award',
    loai_tieu_chi VARCHAR(100) NOT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Bảng danh sách thử thách tiết kiệm mẫu
CREATE TABLE IF NOT EXISTS thu_thach (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ten_thu_thach VARCHAR(150) NOT NULL,
    mo_ta TEXT DEFAULT NULL,
    loai_quy_tac ENUM('saving_amount', 'no_spend_days', 'budget_compliance', 'transaction_streak') NOT NULL,
    gia_tri_muc_tieu DECIMAL(15,2) NOT NULL,
    so_ngay_thuc_hien INT NOT NULL,
    ma_huy_hieu BIGINT UNSIGNED DEFAULT NULL,
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_huy_hieu) REFERENCES huy_hieu(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Bảng theo dõi tiến độ tham gia thử thách của người dùng
CREATE TABLE IF NOT EXISTS tham_gia_thu_thach (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_thu_thach BIGINT UNSIGNED NOT NULL,
    ngay_bat_dau DATE NOT NULL,
    ngay_ket_thuc DATE NOT NULL,
    tien_do_hien_tai DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    trang_thai ENUM('active', 'completed', 'failed') NOT NULL DEFAULT 'active',
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ngay_cap_nhat TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_tham_gia_thu_thach_trang_thai (ma_nguoi_dung, trang_thai),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_thu_thach) REFERENCES thu_thach(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Bảng lưu huy hiệu người dùng đã mở khóa
CREATE TABLE IF NOT EXISTS huy_hieu_nguoi_dung (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_huy_hieu BIGINT UNSIGNED NOT NULL,
    ngay_dat_duoc TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_nguoi_dung_huy_hieu (ma_nguoi_dung, ma_huy_hieu),
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE,
    FOREIGN KEY (ma_huy_hieu) REFERENCES huy_hieu(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Bảng lưu lịch sử mua gói nâng cấp Pro
CREATE TABLE IF NOT EXISTS don_hang_goi_pro (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    ma_don_hang VARCHAR(100) NOT NULL UNIQUE,
    ma_goi ENUM('pro_monthly', 'pro_yearly') NOT NULL,
    so_tien DECIMAL(15,2) NOT NULL,
    phuong_thuc_thanh_toan ENUM('vnpay', 'momo', 'bank_qr') NOT NULL,
    so_ngay_hieu_luc INT NOT NULL,
    trang_thai VARCHAR(50) NOT NULL DEFAULT 'pending',
    ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Bảng lịch sử xem video minh họa nhận thưởng 6h Pro (tối đa 3 lượt/ngày, giới hạn ở backend)
CREATE TABLE IF NOT EXISTS lich_su_quang_cao (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
    tieu_de_quang_cao VARCHAR(255) NOT NULL,
    so_gio_thuong INT NOT NULL DEFAULT 6,
    ngay_nhan_thuong TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Nhật ký các điều chỉnh gói do quản trị viên thực hiện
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
