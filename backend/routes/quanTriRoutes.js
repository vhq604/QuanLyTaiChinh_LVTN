import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { laTaiKhoanQuanTri, yeuCauDangNhap, yeuCauQuanTri } from '../middleware/xacThucJwt.js';
import { chuyenSangDatetimeMySQL, layHanGoiLamMocGiaHan } from '../utils/tienIchNgay.js';

const boDinhTuyenQuanTri = express.Router();
boDinhTuyenQuanTri.use(yeuCauDangNhap, yeuCauQuanTri);

boDinhTuyenQuanTri.get('/summary', async (_req, res, next) => {
  try {
    const [tongQuan] = await truyVan(
      `SELECT COUNT(*) AS tong_tai_khoan,
              COALESCE(SUM(CASE WHEN goi_dich_vu = 'free' OR ngay_het_han_goi <= NOW() THEN 1 ELSE 0 END), 0) AS goi_free,
              COALESCE(SUM(CASE WHEN goi_dich_vu <> 'free' AND ngay_het_han_goi > NOW() THEN 1 ELSE 0 END), 0) AS pro_con_han,
              COALESCE(SUM(CASE WHEN nguon_goi_dich_vu = 'admin' AND goi_dich_vu <> 'free' AND ngay_het_han_goi > NOW() THEN 1 ELSE 0 END), 0) AS pro_cap_thu_cong
       FROM nguoi_dung`
    );
    res.json({ tong_quan: tongQuan });
  } catch (loi) { next(loi); }
});

boDinhTuyenQuanTri.get('/users', async (req, res, next) => {
  try {
    const tuKhoa = String(req.query.q || '').trim().slice(0, 100);
    const locGoi = ['free', 'pro_monthly', 'pro_yearly', 'all'].includes(req.query.plan) ? req.query.plan : 'all';
    const dsNguoiDung = await truyVan(
      `SELECT id, ho_ten, email, bi_khoa, vai_tro, goi_dich_vu, nguon_goi_dich_vu, ngay_het_han_goi, ngay_tao
       FROM nguoi_dung
       WHERE (? = '' OR ho_ten LIKE ? OR email LIKE ? OR CAST(id AS CHAR) = ?)
         AND (? = 'all' OR goi_dich_vu = ?)
       ORDER BY ngay_tao DESC LIMIT 200`,
      [tuKhoa, `%${tuKhoa}%`, `%${tuKhoa}%`, tuKhoa, locGoi, locGoi]
    );
    res.json({ ds_nguoi_dung: dsNguoiDung.map((user) => ({ ...user, la_quan_tri: laTaiKhoanQuanTri(user) })) });
  } catch (loi) { next(loi); }
});

boDinhTuyenQuanTri.patch('/users/:id/status', async (req, res, next) => {
  try {
    const maNguoiDung = Number(req.params.id);
    const biKhoa = req.body?.bi_khoa;
    if (!Number.isSafeInteger(maNguoiDung) || maNguoiDung < 1) {
      return res.status(400).json({ error: 'Mã tài khoản không hợp lệ.' });
    }
    if (typeof biKhoa !== 'boolean') {
      return res.status(400).json({ error: 'Trạng thái khóa tài khoản không hợp lệ.' });
    }
    if (maNguoiDung === req.nguoiDung.id) {
      return res.status(400).json({ error: 'Không thể tự khóa tài khoản quản trị đang đăng nhập.' });
    }

    const dsUser = await truyVan('SELECT id, email, vai_tro FROM nguoi_dung WHERE id = ?', [maNguoiDung]);
    if (!dsUser.length) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    if (laTaiKhoanQuanTri(dsUser[0])) {
      return res.status(400).json({ error: 'Không thể khóa tài khoản quản trị.' });
    }

    await truyVan('UPDATE nguoi_dung SET bi_khoa = ? WHERE id = ?', [biKhoa ? 1 : 0, maNguoiDung]);
    res.json({ message: biKhoa ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.', bi_khoa: biKhoa });
  } catch (loi) { next(loi); }
});

boDinhTuyenQuanTri.patch('/users/:id/plan', async (req, res, next) => {
  try {
    const maNguoiDung = Number(req.params.id);
    const { ma_goi, ly_do } = req.body ?? {};
    if (!Number.isSafeInteger(maNguoiDung) || maNguoiDung < 1) return res.status(400).json({ error: 'Mã tài khoản không hợp lệ.' });
    if (!['free', 'pro_monthly', 'pro_yearly'].includes(ma_goi)) return res.status(400).json({ error: 'Gói dịch vụ không hợp lệ.' });
    if (typeof ly_do !== 'string' || ly_do.trim().length < 3 || ly_do.trim().length > 255) {
      return res.status(400).json({ error: 'Vui lòng nhập lý do điều chỉnh (3–255 ký tự).' });
    }

    const ketQua = await thucThiTrongGiaoTac(async (ketNoi) => {
      const [dsUser] = await ketNoi.query(
        'SELECT id, goi_dich_vu, nguon_goi_dich_vu, ngay_het_han_goi FROM nguoi_dung WHERE id = ? FOR UPDATE',
        [maNguoiDung]
      );
      const user = dsUser[0];
      if (!user) return null;
      let hanMoi = null;
      if (ma_goi !== 'free') {
        const hienTai = Date.now();
        const hanCuMs = layHanGoiLamMocGiaHan(user.ngay_het_han_goi, hienTai);
        const ngayBatDauMs = Math.max(hienTai, hanCuMs);
        const soNgay = ma_goi === 'pro_yearly' ? 365 : 30;
        hanMoi = chuyenSangDatetimeMySQL(new Date(ngayBatDauMs + soNgay * 86400000));
      }
      await ketNoi.query(
        `UPDATE nguoi_dung SET goi_dich_vu = ?, nguon_goi_dich_vu = ?, ngay_het_han_goi = ?, ngay_het_han_quang_cao = NULL WHERE id = ?`,
        [ma_goi, ma_goi === 'free' ? 'paid' : 'admin', hanMoi, maNguoiDung]
      );
      await ketNoi.query(
        `INSERT INTO nhat_ky_quan_tri_goi (ma_quan_tri, ma_nguoi_dung, goi_cu, goi_moi, han_cu, han_moi, ly_do)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [req.nguoiDung.id, maNguoiDung, user.goi_dich_vu, ma_goi, user.ngay_het_han_goi, hanMoi, ly_do.trim()]
      );
      return { ma_goi, ngay_het_han_goi: hanMoi };
    });
    if (!ketQua) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    res.json({ message: 'Đã cập nhật gói dịch vụ.', goi: ketQua });
  } catch (loi) { next(loi); }
});

boDinhTuyenQuanTri.get('/audit', async (_req, res, next) => {
  try {
    const dsNhatKy = await truyVan(
      `SELECT n.id, n.goi_cu, n.goi_moi, n.han_cu, n.han_moi, n.ly_do, n.ngay_tao,
              q.ho_ten AS ten_quan_tri, q.email AS email_quan_tri,
              u.ho_ten AS ten_nguoi_dung, u.email AS email_nguoi_dung
       FROM nhat_ky_quan_tri_goi n
       JOIN nguoi_dung q ON q.id = n.ma_quan_tri
       JOIN nguoi_dung u ON u.id = n.ma_nguoi_dung
       ORDER BY n.id DESC LIMIT 100`
    );
    res.json({ ds_nhat_ky: dsNhatKy });
  } catch (loi) { next(loi); }
});

export default boDinhTuyenQuanTri;
