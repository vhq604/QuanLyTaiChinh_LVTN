import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

// Đọc thông số kết nối MySQL từ biến môi trường (.env)
const CAU_HINH_MYSQL = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'quan_ly_tai_chinh_ca_nhan',
  // TiDB Cloud yêu cầu TLS trên public endpoint; Node sẽ xác thực chứng chỉ máy chủ.
  ...(process.env.DB_SSL === 'true' ? { ssl: { minVersion: 'TLSv1.2' } } : {}),
  waitForConnections: true,
  // Giữ pool nhỏ để tránh nhân số kết nối theo từng Vercel Function instance.
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 5),
  queueLimit: 0,
  // Bật decimalNumbers để MySQL trả kiểu DECIMAL về số JS thay vì chuỗi
  decimalNumbers: true,
  // Bật dateStrings để cột DATE/DATETIME trả về chuỗi chuẩn (YYYY-MM-DD) không bị lệch múi giờ
  dateStrings: true,
};

// Pool kết nối dùng chung toàn bộ backend
export const beKetNoi = mysql.createPool(CAU_HINH_MYSQL);

// Hàm tiện ích thực thi câu lệnh SQL đơn giản qua Pool
export async function truyVan(sql, thamSo = []) {
  const [cacDong] = await beKetNoi.query(sql, thamSo);
  return cacDong;
}

// Hàm thực thi một chuỗi thao tác trong MySQL Transaction (BEGIN / COMMIT / ROLLBACK)
// Đảm bảo tính nhất quán dữ liệu tài chính: nếu có lỗi ở bất kỳ bước nào, toàn bộ sẽ được hoàn tác.
export async function thucThiTrongGiaoTac(hamXuLy) {
  const ketNoi = await beKetNoi.getConnection();
  try {
    await ketNoi.beginTransaction();
    const ketQua = await hamXuLy(ketNoi);
    await ketNoi.commit();
    return ketQua;
  } catch (loi) {
    await ketNoi.rollback();
    throw loi;
  } finally {
    ketNoi.release();
  }
}

// Hàm khởi tạo cơ sở dữ liệu tự động khi khởi động máy chủ:
// 1. Tạo Database nếu chưa có
// 2. Chạy toàn bộ câu lệnh tạo bảng từ file database/schema.sql
export async function khoiTaoCoSoDuLieu() {
  // Trên Vercel, schema cần được áp dụng trước vào MySQL đã host sẵn; function chỉ kiểm tra kết nối.
  if (process.env.VERCEL || process.env.DB_SKIP_SCHEMA_INIT === 'true') {
    await beKetNoi.query('SELECT 1');
    return;
  }

  const ketNoiTam = await mysql.createConnection({
    host: CAU_HINH_MYSQL.host,
    port: CAU_HINH_MYSQL.port,
    user: CAU_HINH_MYSQL.user,
    password: CAU_HINH_MYSQL.password,
    multipleStatements: true,
  });

  try {
    const duongDanSchema = path.resolve(process.cwd(), 'database', 'schema.sql');
    const noiDungSql = fs.readFileSync(duongDanSchema, 'utf8');
    await ketNoiTam.query(noiDungSql);
    const [cotNguonGoi] = await ketNoiTam.query(
      `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'nguoi_dung' AND COLUMN_NAME = 'nguon_goi_dich_vu'`,
      [CAU_HINH_MYSQL.database]
    );
    if (cotNguonGoi.length === 0) {
      await ketNoiTam.query(
        "ALTER TABLE nguoi_dung ADD COLUMN nguon_goi_dich_vu ENUM('paid', 'admin') NOT NULL DEFAULT 'paid' AFTER goi_dich_vu"
      );
    }
    const [cotBiKhoa] = await ketNoiTam.query(
      `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'nguoi_dung' AND COLUMN_NAME = 'bi_khoa'`,
      [CAU_HINH_MYSQL.database]
    );
    if (cotBiKhoa.length === 0) {
      await ketNoiTam.query('ALTER TABLE nguoi_dung ADD COLUMN bi_khoa TINYINT(1) NOT NULL DEFAULT 0 AFTER mat_khau_ma_hoa');
    }
    const [cotVaiTro] = await ketNoiTam.query(
      `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'nguoi_dung' AND COLUMN_NAME = 'vai_tro'`,
      [CAU_HINH_MYSQL.database]
    );
    if (cotVaiTro.length === 0) {
      await ketNoiTam.query(
        "ALTER TABLE nguoi_dung ADD COLUMN vai_tro ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER bi_khoa"
      );
    }
    const [cotPhiPhatSinh] = await ketNoiTam.query(
      `SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'giao_dich' AND COLUMN_NAME = 'phi_phat_sinh'`,
      [CAU_HINH_MYSQL.database]
    );
    if (cotPhiPhatSinh.length === 0) {
      await ketNoiTam.query(
        'ALTER TABLE giao_dich ADD COLUMN phi_phat_sinh DECIMAL(15,2) NOT NULL DEFAULT 0.00 AFTER so_tien, ADD COLUMN ly_do_phat_sinh VARCHAR(255) DEFAULT NULL AFTER phi_phat_sinh'
      );
    }
    await ketNoiTam.query(`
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
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await ketNoiTam.query(`
      CREATE TABLE IF NOT EXISTS ma_dat_lai_mat_khau (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        ma_nguoi_dung BIGINT UNSIGNED NOT NULL,
        ma_hash CHAR(64) NOT NULL UNIQUE,
        het_han DATETIME NOT NULL,
        ngay_tao TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_ma_dat_lai_nguoi_dung (ma_nguoi_dung),
        INDEX idx_ma_dat_lai_het_han (het_han),
        FOREIGN KEY (ma_nguoi_dung) REFERENCES nguoi_dung(id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    console.log(`[MySQL] Đã kết nối và sẵn sàng cơ sở dữ liệu "${CAU_HINH_MYSQL.database}".`);
  } finally {
    await ketNoiTam.end();
  }
}

// Đóng toàn bộ kết nối MySQL khi tắt server
export async function dongCoSoDuLieu() {
  try {
    await beKetNoi.end();
  } catch {
    // Bỏ qua nếu pool đã đóng
  }
}
