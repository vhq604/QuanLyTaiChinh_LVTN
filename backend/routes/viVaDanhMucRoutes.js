import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { yeuCauDangNhap } from '../middleware/xacThucJwt.js';
import { LoiHttp, laNgayHopLe } from '../utils/tienIchNgay.js';

const boDinhTuyenViVaDanhMuc = express.Router();

// ==================== QUẢN LÝ NGUỒN TIỀN ====================

boDinhTuyenViVaDanhMuc.get('/wallets', yeuCauDangNhap, async (req, res, next) => {
  try {
    const dsVi = await truyVan(`SELECT * FROM vi_tien WHERE ma_nguoi_dung = ? ORDER BY id ASC`, [req.nguoiDung.id]);
    res.json({ ds_vi: dsVi });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.post('/wallets', yeuCauDangNhap, async (req, res, next) => {
  try {
    if (!req.nguoiDung.quyen_han.la_pro) {
      const kqDem = await truyVan(`SELECT COUNT(*) AS so_luong FROM vi_tien WHERE ma_nguoi_dung = ?`, [req.nguoiDung.id]);
      const toiDa = req.nguoiDung.quyen_han.toi_da_vi ?? 3;
      if (kqDem[0].so_luong >= toiDa) {
        return res.status(403).json({
          error: `Gói Cơ bản chỉ hỗ trợ tối đa ${toiDa} nguồn tiền. Nâng cấp Pro hoặc xem quảng cáo để mở khóa không giới hạn.`,
          upgrade_required: true,
          feature: 'unlimited_wallets',
        });
      }
    }

    const { ten_vi, loai_vi, so_du_ban_dau, mo_ta } = req.body ?? {};
    if (typeof ten_vi !== 'string' || !ten_vi.trim()) {
      return res.status(400).json({ error: 'Tên nguồn tiền không được để trống.' });
    }
    const cacLoaiHopLe = ['cash', 'bank', 'ewallet', 'other'];
    const loaiHopLe = cacLoaiHopLe.includes(loai_vi) ? loai_vi : 'cash';
    const soDuDau = Number(so_du_ban_dau ?? 0);
    if (!Number.isFinite(soDuDau) || soDuDau < 0) {
      return res.status(400).json({ error: 'Số dư ban đầu phải lớn hơn hoặc bằng 0.' });
    }

    const kq = await truyVan(
      `INSERT INTO vi_tien (ma_nguoi_dung, ten_vi, loai_vi, so_du_ban_dau, so_du_hien_tai, mo_ta)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.nguoiDung.id, ten_vi.trim(), loaiHopLe, soDuDau, soDuDau, typeof mo_ta === 'string' ? mo_ta.trim() : null]
    );

    const dsMoi = await truyVan(`SELECT * FROM vi_tien WHERE id = ?`, [kq.insertId]);
    res.status(201).json({ vi: dsMoi[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.put('/wallets/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maVi = Number(req.params.id);
    const tonTai = await truyVan(`SELECT id FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ?`, [maVi, req.nguoiDung.id]);
    if (tonTai.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy nguồn tiền.' });
    }

    const { ten_vi, loai_vi, mo_ta } = req.body ?? {};
    if (typeof ten_vi !== 'string' || !ten_vi.trim()) {
      return res.status(400).json({ error: 'Tên nguồn tiền không được để trống.' });
    }
    const cacLoaiHopLe = ['cash', 'bank', 'ewallet', 'other'];
    const loaiHopLe = cacLoaiHopLe.includes(loai_vi) ? loai_vi : 'cash';

    await truyVan(`UPDATE vi_tien SET ten_vi = ?, loai_vi = ?, mo_ta = ? WHERE id = ? AND ma_nguoi_dung = ?`, [
      ten_vi.trim(),
      loaiHopLe,
      typeof mo_ta === 'string' ? mo_ta.trim() : null,
      maVi,
      req.nguoiDung.id,
    ]);

    const dsCapNhat = await truyVan(`SELECT * FROM vi_tien WHERE id = ?`, [maVi]);
    res.json({ vi: dsCapNhat[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.delete('/wallets/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maVi = Number(req.params.id);
    const tonTai = await truyVan(`SELECT id FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ?`, [maVi, req.nguoiDung.id]);
    if (tonTai.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy nguồn tiền.' });
    }

    const demGd = await truyVan(`SELECT COUNT(*) AS so_luong FROM giao_dich WHERE ma_vi = ? AND ma_nguoi_dung = ?`, [
      maVi,
      req.nguoiDung.id,
    ]);
    const demChuyen = await truyVan(
      `SELECT COUNT(*) AS so_luong FROM chuyen_tien_vi WHERE ma_nguoi_dung = ? AND (ma_vi_nguon = ? OR ma_vi_dich = ?)`,
      [req.nguoiDung.id, maVi, maVi]
    );
    if (demGd[0].so_luong > 0 || demChuyen[0].so_luong > 0) {
      return res.status(400).json({ error: 'Không thể xóa nguồn tiền đang có giao dịch hoặc chuyển khoản liên kết.' });
    }

    await truyVan(`DELETE FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ?`, [maVi, req.nguoiDung.id]);
    res.json({ message: 'Đã xóa nguồn tiền.' });
  } catch (loi) {
    next(loi);
  }
});

// ==================== ĐIỀU CHUYỂN NỘI BỘ GIỮA CÁC NGUỒN TIỀN ====================

boDinhTuyenViVaDanhMuc.get('/wallet-transfers', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { startDate, endDate, walletId } = req.query;
    let sql = `
      SELECT ct.*, vn.ten_vi AS ten_vi_nguon, vd.ten_vi AS ten_vi_dich
      FROM chuyen_tien_vi ct
      JOIN vi_tien vn ON vn.id = ct.ma_vi_nguon
      JOIN vi_tien vd ON vd.id = ct.ma_vi_dich
      WHERE ct.ma_nguoi_dung = ?
    `;
    const thamSo = [req.nguoiDung.id];

    if (laNgayHopLe(startDate)) {
      sql += ` AND ct.ngay_chuyen >= ?`;
      thamSo.push(startDate);
    }
    if (laNgayHopLe(endDate)) {
      sql += ` AND ct.ngay_chuyen <= ?`;
      thamSo.push(endDate);
    }
    if (walletId && Number(walletId) > 0) {
      const wId = Number(walletId);
      sql += ` AND (ct.ma_vi_nguon = ? OR ct.ma_vi_dich = ?)`;
      thamSo.push(wId, wId);
    }
    sql += ` ORDER BY ct.ngay_chuyen DESC, ct.id DESC LIMIT 100`;

    const dsChuyen = await truyVan(sql, thamSo);
    res.json({ ds_chuyen_vi: dsChuyen });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.post('/wallet-transfers', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { ma_vi_nguon, ma_vi_dich, so_tien, ngay_chuyen, ghi_chu } = req.body ?? {};
    const viNguonId = Number(ma_vi_nguon);
    const viDichId = Number(ma_vi_dich);
    const soTienChuyen = Number(so_tien);

    if (!viNguonId || !viDichId || viNguonId === viDichId) {
      return res.status(400).json({ error: 'Vui lòng chọn hai nguồn tiền khác nhau để chuyển tiền.' });
    }
    if (!Number.isFinite(soTienChuyen) || soTienChuyen <= 0) {
      return res.status(400).json({ error: 'Số tiền chuyển khoản phải lớn hơn 0.' });
    }
    if (!laNgayHopLe(ngay_chuyen)) {
      return res.status(400).json({ error: 'Ngày chuyển tiền không hợp lệ.' });
    }

    const maChuyenMoi = await thucThiTrongGiaoTac(async (ketNoi) => {
      const [dongNguon] = await ketNoi.query(
        `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [viNguonId, req.nguoiDung.id]
      );
      const [dongDich] = await ketNoi.query(
        `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [viDichId, req.nguoiDung.id]
      );

      if (dongNguon.length === 0 || dongDich.length === 0) {
        throw new LoiHttp(404, 'Nguồn tiền chuyển đi hoặc nguồn tiền nhận không tồn tại.');
      }
      if (dongNguon[0].so_du_hien_tai < soTienChuyen) {
        throw new LoiHttp(400, 'Số dư nguồn tiền chuyển đi không đủ để thực hiện chuyển khoản nội bộ.');
      }

      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai - ? WHERE id = ?`, [
        soTienChuyen,
        viNguonId,
      ]);
      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [
        soTienChuyen,
        viDichId,
      ]);
      const [kq] = await ketNoi.query(
        `INSERT INTO chuyen_tien_vi (ma_nguoi_dung, ma_vi_nguon, ma_vi_dich, so_tien, ngay_chuyen, ghi_chu)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          req.nguoiDung.id,
          viNguonId,
          viDichId,
          soTienChuyen,
          ngay_chuyen,
          typeof ghi_chu === 'string' && ghi_chu.trim() ? ghi_chu.trim() : null,
        ]
      );
      return kq.insertId;
    });

    const dsMoi = await truyVan(
      `SELECT ct.*, vn.ten_vi AS ten_vi_nguon, vd.ten_vi AS ten_vi_dich
       FROM chuyen_tien_vi ct
       JOIN vi_tien vn ON vn.id = ct.ma_vi_nguon
       JOIN vi_tien vd ON vd.id = ct.ma_vi_dich
       WHERE ct.id = ?`,
      [maChuyenMoi]
    );

    res.status(201).json({
      chuyen_vi: dsMoi[0],
      message: 'Đã chuyển tiền giữa các nguồn tiền thành công (không tính vào Thu/Chi).',
    });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.delete('/wallet-transfers/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maChuyen = Number(req.params.id);
    const dsTonTai = await truyVan(`SELECT * FROM chuyen_tien_vi WHERE id = ? AND ma_nguoi_dung = ?`, [
      maChuyen,
      req.nguoiDung.id,
    ]);
    if (dsTonTai.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy giao dịch chuyển tiền.' });
    }
    const lenhCu = dsTonTai[0];

    await thucThiTrongGiaoTac(async (ketNoi) => {
      const [dongDich] = await ketNoi.query(
        `SELECT so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [lenhCu.ma_vi_dich, req.nguoiDung.id]
      );
      if (dongDich.length === 0) {
        throw new LoiHttp(404, 'Không tìm thấy nguồn tiền nhận.');
      }
      if (dongDich[0].so_du_hien_tai < lenhCu.so_tien) {
        throw new LoiHttp(400, 'Không thể hoàn tác lệnh điều chuyển vì số dư nguồn tiền nhận không đủ.');
      }

      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [
        lenhCu.so_tien,
        lenhCu.ma_vi_nguon,
      ]);
      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai - ? WHERE id = ?`, [
        lenhCu.so_tien,
        lenhCu.ma_vi_dich,
      ]);
      await ketNoi.query(`DELETE FROM chuyen_tien_vi WHERE id = ? AND ma_nguoi_dung = ?`, [maChuyen, req.nguoiDung.id]);
    });

    res.json({ message: 'Đã hoàn tác lệnh chuyển tiền và đồng bộ số dư hai nguồn tiền.' });
  } catch (loi) {
    next(loi);
  }
});

// ==================== QUẢN LÝ DANH MỤC THU CHI ====================

boDinhTuyenViVaDanhMuc.get('/categories', yeuCauDangNhap, async (req, res, next) => {
  try {
    const dsDanhMuc = await truyVan(
      `SELECT * FROM danh_muc WHERE ma_nguoi_dung = ? ORDER BY loai_danh_muc ASC, la_mac_dinh DESC, ten_danh_muc ASC`,
      [req.nguoiDung.id]
    );
    res.json({ ds_danh_muc: dsDanhMuc });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.post('/categories', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { ten_danh_muc, loai_danh_muc, bieu_tuong, mau_sac } = req.body ?? {};
    if (typeof ten_danh_muc !== 'string' || !ten_danh_muc.trim()) {
      return res.status(400).json({ error: 'Tên danh mục không được để trống.' });
    }
    if (loai_danh_muc !== 'income' && loai_danh_muc !== 'expense') {
      return res.status(400).json({ error: 'Loại danh mục phải là Thu nhập hoặc Chi tiêu.' });
    }

    const trung = await truyVan(
      `SELECT id FROM danh_muc WHERE ma_nguoi_dung = ? AND LOWER(ten_danh_muc) = LOWER(?) AND loai_danh_muc = ?`,
      [req.nguoiDung.id, ten_danh_muc.trim(), loai_danh_muc]
    );
    if (trung.length > 0) {
      return res.status(409).json({ error: 'Danh mục này đã tồn tại trong cùng nhóm.' });
    }

    const kq = await truyVan(
      `INSERT INTO danh_muc (ma_nguoi_dung, ten_danh_muc, loai_danh_muc, bieu_tuong, mau_sac, la_mac_dinh)
       VALUES (?, ?, ?, ?, ?, 0)`,
      [
        req.nguoiDung.id,
        ten_danh_muc.trim(),
        loai_danh_muc,
        typeof bieu_tuong === 'string' && bieu_tuong.trim() ? bieu_tuong.trim() : 'tag',
        typeof mau_sac === 'string' && /^#[0-9a-fA-F]{6}$/.test(mau_sac) ? mau_sac : '#0F766E',
      ]
    );

    const dsMoi = await truyVan(`SELECT * FROM danh_muc WHERE id = ?`, [kq.insertId]);
    res.status(201).json({ danh_muc: dsMoi[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.put('/categories/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maDm = Number(req.params.id);
    const tonTai = await truyVan(`SELECT * FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ?`, [maDm, req.nguoiDung.id]);
    if (tonTai.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy danh mục.' });
    }

    const { ten_danh_muc, bieu_tuong, mau_sac } = req.body ?? {};
    if (typeof ten_danh_muc !== 'string' || !ten_danh_muc.trim()) {
      return res.status(400).json({ error: 'Tên danh mục không được để trống.' });
    }

    const trung = await truyVan(
      `SELECT id FROM danh_muc WHERE ma_nguoi_dung = ? AND LOWER(ten_danh_muc) = LOWER(?) AND loai_danh_muc = ? AND id != ?`,
      [req.nguoiDung.id, ten_danh_muc.trim(), tonTai[0].loai_danh_muc, maDm]
    );
    if (trung.length > 0) {
      return res.status(409).json({ error: 'Tên danh mục đã tồn tại.' });
    }

    await truyVan(
      `UPDATE danh_muc SET ten_danh_muc = ?, bieu_tuong = ?, mau_sac = ? WHERE id = ? AND ma_nguoi_dung = ?`,
      [
        ten_danh_muc.trim(),
        typeof bieu_tuong === 'string' && bieu_tuong.trim() ? bieu_tuong.trim() : 'tag',
        typeof mau_sac === 'string' && /^#[0-9a-fA-F]{6}$/.test(mau_sac) ? mau_sac : '#0F766E',
        maDm,
        req.nguoiDung.id,
      ]
    );

    const dsCapNhat = await truyVan(`SELECT * FROM danh_muc WHERE id = ?`, [maDm]);
    res.json({ danh_muc: dsCapNhat[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenViVaDanhMuc.delete('/categories/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maDm = Number(req.params.id);
    const tonTai = await truyVan(`SELECT id FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ?`, [maDm, req.nguoiDung.id]);
    if (tonTai.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy danh mục.' });
    }

    const demGd = await truyVan(`SELECT COUNT(*) AS so_luong FROM giao_dich WHERE ma_danh_muc = ? AND ma_nguoi_dung = ?`, [
      maDm,
      req.nguoiDung.id,
    ]);
    const demNs = await truyVan(`SELECT COUNT(*) AS so_luong FROM ngan_sach WHERE ma_danh_muc = ? AND ma_nguoi_dung = ?`, [
      maDm,
      req.nguoiDung.id,
    ]);
    if (demGd[0].so_luong > 0 || demNs[0].so_luong > 0) {
      return res.status(400).json({ error: 'Không thể xóa danh mục đang được sử dụng trong giao dịch hoặc ngân sách.' });
    }

    await truyVan(`DELETE FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ?`, [maDm, req.nguoiDung.id]);
    res.json({ message: 'Đã xóa danh mục.' });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenViVaDanhMuc;
