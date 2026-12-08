import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import {
  kiemTraMatKhau,
  laTaiKhoanQuanTri,
  layQuyenHanNguoiDung,
  maHoaMatKhau,
  taoMaJwt,
  yeuCauDangNhap,
} from '../middleware/xacThucJwt.js';
import { taoDanhMucMacDinhChoNguoiDung, taoMauGhiNhanhMacDinh } from '../services/duLieuMau.js';

const boDinhTuyenXacThuc = express.Router();
const TEN_COOKIE_PHien = 'sid';
const TUAN_MS = 7 * 24 * 60 * 60 * 1000;

function datCookiePhien(res, token) {
  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL) ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${TEN_COOKIE_PHien}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(TUAN_MS / 1000)}${secure}`);
}

function xoaCookiePhien(res) {
  const secure = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL) ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${TEN_COOKIE_PHien}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

// API Đăng ký tài khoản mới
boDinhTuyenXacThuc.post('/register', async (req, res, next) => {
  try {
    const { ho_ten, email, mat_khau } = req.body ?? {};
    if (typeof ho_ten !== 'string' || !ho_ten.trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập họ và tên.' });
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    }
    if (typeof mat_khau !== 'string' || mat_khau.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
    }

    const emailChuan = email.trim().toLowerCase();
    const tonTai = await truyVan(`SELECT id FROM nguoi_dung WHERE email = ?`, [emailChuan]);
    if (tonTai.length > 0) {
      return res.status(409).json({ error: 'Email này đã được đăng ký trước đó.' });
    }

    const matKhauMaHoa = maHoaMatKhau(mat_khau);
    const maNguoiDungMoi = await thucThiTrongGiaoTac(async (ketNoi) => {
      const [kq] = await ketNoi.query(
        `INSERT INTO nguoi_dung (ho_ten, email, mat_khau_ma_hoa) VALUES (?, ?, ?)`,
        [ho_ten.trim(), emailChuan, matKhauMaHoa]
      );
      const uid = kq.insertId;

      // Khởi tạo danh mục mặc định, 1 ví tiền mặt và mẫu ghi nhanh cho người dùng mới
      await taoDanhMucMacDinhChoNguoiDung(uid, ketNoi);
      await ketNoi.query(
        `INSERT INTO vi_tien (ma_nguoi_dung, ten_vi, loai_vi, so_du_ban_dau, so_du_hien_tai, mo_ta)
         VALUES (?, 'Ví tiền mặt', 'cash', 0, 0, 'Ví mặc định khởi tạo khi đăng ký')`,
        [uid]
      );
      await taoMauGhiNhanhMacDinh(uid, ketNoi);
      return uid;
    });

    const dsNguoiDung = await truyVan(
      `SELECT id, ho_ten, email, anh_dai_dien, COALESCE(ngay_chot_luong, 1) AS ngay_chot_luong
       FROM nguoi_dung WHERE id = ?`,
      [maNguoiDungMoi]
    );
    const nguoiDung = dsNguoiDung[0];
    const token = taoMaJwt(nguoiDung.id, nguoiDung.email);

    datCookiePhien(res, token);
    res.status(201).json({
      nguoi_dung: { ...nguoiDung, la_quan_tri: laTaiKhoanQuanTri(nguoiDung.email), quyen_han: await layQuyenHanNguoiDung(nguoiDung.id) },
    });
  } catch (loi) {
    next(loi);
  }
});

// API Đăng nhập hệ thống
boDinhTuyenXacThuc.post('/login', async (req, res, next) => {
  try {
    const { email, mat_khau } = req.body ?? {};
    if (typeof email !== 'string' || typeof mat_khau !== 'string' || !email.trim() || !mat_khau) {
      return res.status(400).json({ error: 'Vui lòng nhập đầy đủ email và mật khẩu.' });
    }

    const emailChuan = email.trim().toLowerCase();
    const dsNguoiDung = await truyVan(
      `SELECT id, ho_ten, email, mat_khau_ma_hoa, anh_dai_dien, COALESCE(ngay_chot_luong, 1) AS ngay_chot_luong
       FROM nguoi_dung WHERE email = ?`,
      [emailChuan]
    );
    const dong = dsNguoiDung[0];

    if (!dong || !kiemTraMatKhau(mat_khau, dong.mat_khau_ma_hoa)) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
    }

    const token = taoMaJwt(dong.id, dong.email);
    datCookiePhien(res, token);
    res.json({
      nguoi_dung: {
        id: dong.id,
        ho_ten: dong.ho_ten,
        email: dong.email,
        la_quan_tri: laTaiKhoanQuanTri(dong.email),
        anh_dai_dien: dong.anh_dai_dien,
        ngay_chot_luong: dong.ngay_chot_luong,
        quyen_han: await layQuyenHanNguoiDung(dong.id),
      },
    });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenXacThuc.post('/logout', (_req, res) => {
  xoaCookiePhien(res);
  res.json({ message: 'Đã đăng xuất.' });
});

// API Lấy thông tin tài khoản đang đăng nhập
boDinhTuyenXacThuc.get('/me', yeuCauDangNhap, (req, res) => {
  res.json({ nguoi_dung: req.nguoiDung });
});

// API Cập nhật họ tên và ngày chốt kỳ lương
boDinhTuyenXacThuc.put('/profile', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { ho_ten, ngay_chot_luong } = req.body ?? {};
    if (typeof ho_ten !== 'string' || !ho_ten.trim()) {
      return res.status(400).json({ error: 'Họ và tên không được để trống.' });
    }

    let ngayLuongMoi = req.nguoiDung.ngay_chot_luong || 1;
    if (ngay_chot_luong !== undefined) {
      const ngaySo = Number(ngay_chot_luong);
      if (!Number.isInteger(ngaySo) || ngaySo < 1 || ngaySo > 28) {
        return res.status(400).json({ error: 'Ngày bắt đầu kỳ lương phải nằm từ ngày 1 đến ngày 28 hàng tháng.' });
      }
      ngayLuongMoi = ngaySo;
    }

    await truyVan(`UPDATE nguoi_dung SET ho_ten = ?, ngay_chot_luong = ? WHERE id = ?`, [
      ho_ten.trim(),
      ngayLuongMoi,
      req.nguoiDung.id,
    ]);

    const dsCapNhat = await truyVan(
      `SELECT id, ho_ten, email, anh_dai_dien, COALESCE(ngay_chot_luong, 1) AS ngay_chot_luong
       FROM nguoi_dung WHERE id = ?`,
      [req.nguoiDung.id]
    );
    const nguoiDungMoi = dsCapNhat[0];

    res.json({
      nguoi_dung: { ...nguoiDungMoi, quyen_han: await layQuyenHanNguoiDung(nguoiDungMoi.id) },
    });
  } catch (loi) {
    next(loi);
  }
});

// API Đổi mật khẩu
boDinhTuyenXacThuc.put('/password', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { mat_khau_hien_tai, mat_khau_moi } = req.body ?? {};
    if (typeof mat_khau_hien_tai !== 'string' || typeof mat_khau_moi !== 'string') {
      return res.status(400).json({ error: 'Dữ liệu mật khẩu không hợp lệ.' });
    }
    if (mat_khau_moi.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    }

    const dsNguoiDung = await truyVan(`SELECT mat_khau_ma_hoa FROM nguoi_dung WHERE id = ?`, [req.nguoiDung.id]);
    if (!kiemTraMatKhau(mat_khau_hien_tai, dsNguoiDung[0].mat_khau_ma_hoa)) {
      return res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
    }

    const matKhauMaHoaMoi = maHoaMatKhau(mat_khau_moi);
    await truyVan(`UPDATE nguoi_dung SET mat_khau_ma_hoa = ? WHERE id = ?`, [matKhauMaHoaMoi, req.nguoiDung.id]);
    res.json({ message: 'Đổi mật khẩu thành công.' });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenXacThuc;
