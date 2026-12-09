import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { yeuCauDangNhap } from '../middleware/xacThucJwt.js';
import { dongBoThuThachNguoiDung } from '../services/phanTichTaiChinh.js';
import {
  congTruNgayVN,
  demSoNgayTrongKhoang,
  layNgayHomNayVN,
  LoiHttp,
  laNgayHopLe,
} from '../utils/tienIchNgay.js';

const boDinhTuyenGiaoDich = express.Router();

// ==================== MẪU GHI NHANH GIAO DỊCH ====================

boDinhTuyenGiaoDich.get('/transaction-templates', yeuCauDangNhap, async (req, res, next) => {
  try {
    const dsMau = await truyVan(
      `SELECT m.*, v.ten_vi, dm.ten_danh_muc, dm.mau_sac AS mau_danh_muc
       FROM mau_giao_dich m
       JOIN vi_tien v ON v.id = m.ma_vi
       JOIN danh_muc dm ON dm.id = m.ma_danh_muc
       WHERE m.ma_nguoi_dung = ?
       ORDER BY m.id DESC`,
      [req.nguoiDung.id]
    );
    res.json({ ds_mau: dsMau });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenGiaoDich.post('/transaction-templates', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { ten_mau, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ghi_chu } = req.body ?? {};
    if (typeof ten_mau !== 'string' || !ten_mau.trim()) {
      return res.status(400).json({ error: 'Tên mẫu ghi nhanh không được để trống.' });
    }
    const viId = Number(ma_vi);
    const dmId = Number(ma_danh_muc);
    const soTienMau = Number(so_tien);
    if (loai_giao_dich !== 'income' && loai_giao_dich !== 'expense') {
      return res.status(400).json({ error: 'Loại giao dịch mẫu không hợp lệ.' });
    }
    if (!Number.isFinite(soTienMau) || soTienMau <= 0) {
      return res.status(400).json({ error: 'Số tiền mẫu phải lớn hơn 0.' });
    }

    const dsVi = await truyVan(`SELECT id FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ?`, [viId, req.nguoiDung.id]);
    const dsDm = await truyVan(`SELECT id, loai_danh_muc FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ?`, [
      dmId,
      req.nguoiDung.id,
    ]);
    if (dsVi.length === 0 || dsDm.length === 0 || dsDm[0].loai_danh_muc !== loai_giao_dich) {
      return res.status(400).json({ error: 'Nguồn tiền hoặc danh mục không hợp lệ cho mẫu giao dịch.' });
    }

    const kq = await truyVan(
      `INSERT INTO mau_giao_dich (ma_nguoi_dung, ten_mau, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ghi_chu)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.nguoiDung.id,
        ten_mau.trim().slice(0, 60),
        viId,
        dmId,
        loai_giao_dich,
        soTienMau,
        typeof ghi_chu === 'string' && ghi_chu.trim() ? ghi_chu.trim() : null,
      ]
    );

    const dsMoi = await truyVan(
      `SELECT m.*, v.ten_vi, dm.ten_danh_muc, dm.mau_sac AS mau_danh_muc
       FROM mau_giao_dich m
       JOIN vi_tien v ON v.id = m.ma_vi
       JOIN danh_muc dm ON dm.id = m.ma_danh_muc
       WHERE m.id = ?`,
      [kq.insertId]
    );
    res.status(201).json({ mau: dsMoi[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenGiaoDich.delete('/transaction-templates/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maMau = Number(req.params.id);
    const kq = await truyVan(`DELETE FROM mau_giao_dich WHERE id = ? AND ma_nguoi_dung = ?`, [maMau, req.nguoiDung.id]);
    if (kq.affectedRows === 0) {
      return res.status(404).json({ error: 'Không tìm thấy mẫu ghi nhanh.' });
    }
    res.json({ message: 'Đã xóa mẫu ghi nhanh.' });
  } catch (loi) {
    next(loi);
  }
});

// ==================== QUẢN LÝ GIAO DỊCH THU CHI ====================

boDinhTuyenGiaoDich.get('/transactions', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { type, walletId, categoryId, search, page, limit } = req.query;
    const xemTatCa = req.query.allTime === '1';
    if (xemTatCa && !req.nguoiDung.quyen_han.la_pro) {
      return res.status(403).json({
        error: 'Xem toàn bộ lịch sử giao dịch là tính năng Pro.',
        upgrade_required: true,
        feature: 'transactions_all_time',
      });
    }

    let startDate = laNgayHopLe(req.query.startDate) ? req.query.startDate : null;
    let endDate = laNgayHopLe(req.query.endDate) ? req.query.endDate : null;
    if (xemTatCa) {
      startDate = null;
      endDate = null;
    } else if (!req.nguoiDung.quyen_han.la_pro) {
      if (!startDate && !endDate) {
        endDate = layNgayHomNayVN();
        startDate = congTruNgayVN(-6, endDate);
      } else if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Vui lòng cung cấp cả ngày bắt đầu và ngày kết thúc.' });
      }

      if (demSoNgayTrongKhoang(startDate, endDate) > 7) {
        return res.status(403).json({
          error: 'Gói thường chỉ xem giao dịch theo ngày hoặc 7 ngày gần nhất. Chọn Pro để xem theo tháng, quý hoặc khoảng tùy chỉnh.',
          upgrade_required: true,
          feature: 'transactions_custom_period',
        });
      }
    }

    if (startDate && endDate && endDate < startDate) {
      return res.status(400).json({ error: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.' });
    }
    let dieuKienWhere = ` WHERE gd.ma_nguoi_dung = ?`;
    const thamSo = [req.nguoiDung.id];

    if (laNgayHopLe(startDate)) {
      dieuKienWhere += ` AND gd.ngay_giao_dich >= ?`;
      thamSo.push(startDate);
    }
    if (laNgayHopLe(endDate)) {
      dieuKienWhere += ` AND gd.ngay_giao_dich <= ?`;
      thamSo.push(endDate);
    }
    if (type === 'income' || type === 'expense') {
      dieuKienWhere += ` AND gd.loai_giao_dich = ?`;
      thamSo.push(type);
    }
    if (walletId && Number(walletId) > 0) {
      dieuKienWhere += ` AND gd.ma_vi = ?`;
      thamSo.push(Number(walletId));
    }
    if (categoryId && Number(categoryId) > 0) {
      dieuKienWhere += ` AND gd.ma_danh_muc = ?`;
      thamSo.push(Number(categoryId));
    }
    if (typeof search === 'string' && search.trim()) {
      dieuKienWhere += ` AND (LOWER(COALESCE(gd.ghi_chu, '')) LIKE LOWER(?) OR LOWER(dm.ten_danh_muc) LIKE LOWER(?) OR LOWER(v.ten_vi) LIKE LOWER(?))`;
      const tuKhoa = `%${search.trim()}%`;
      thamSo.push(tuKhoa, tuKhoa, tuKhoa);
    }

    const dsTong = await truyVan(
      `SELECT COUNT(*) AS tong_so,
              COALESCE(SUM(CASE WHEN gd.loai_giao_dich = 'income' THEN gd.so_tien ELSE 0 END), 0) AS tong_thu,
              COALESCE(SUM(CASE WHEN gd.loai_giao_dich = 'expense' THEN gd.so_tien ELSE 0 END), 0) AS tong_chi
       FROM giao_dich gd
       JOIN vi_tien v ON v.id = gd.ma_vi
       JOIN danh_muc dm ON dm.id = gd.ma_danh_muc${dieuKienWhere}`,
      thamSo
    );
    const tongHop = dsTong[0];

    const gioiHan = limit ? Math.min(100, Math.max(1, Number(limit))) : 20;
    const trangHienTai = page ? Math.max(1, Number(page)) : 1;
    const tongSoTrang = Math.max(1, Math.ceil(tongHop.tong_so / gioiHan));
    const trangAnToan = Math.min(trangHienTai, tongSoTrang);
    const viTriBatDau = (trangAnToan - 1) * gioiHan;

    const dsGiaoDich = await truyVan(
      `SELECT gd.*, v.ten_vi, dm.ten_danh_muc, dm.mau_sac AS mau_danh_muc, dm.bieu_tuong AS bieu_tuong_danh_muc
       FROM giao_dich gd
       JOIN vi_tien v ON v.id = gd.ma_vi
       JOIN danh_muc dm ON dm.id = gd.ma_danh_muc${dieuKienWhere}
       ORDER BY gd.ngay_giao_dich DESC, gd.id DESC
       LIMIT ? OFFSET ?`,
      [...thamSo, gioiHan, viTriBatDau]
    );

    res.json({
      ds_giao_dich: dsGiaoDich,
      phan_trang: {
        trang: trangAnToan,
        gioi_han: gioiHan,
        tong_so: Number(tongHop.tong_so),
        tong_so_trang: tongSoTrang,
      },
      tong_hop: {
        tong_thu: Number(tongHop.tong_thu),
        tong_chi: Number(tongHop.tong_chi),
      },
    });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenGiaoDich.post('/transactions', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ngay_giao_dich, ghi_chu } = req.body ?? {};
    const viId = Number(ma_vi);
    const dmId = Number(ma_danh_muc);
    const soTienGd = Number(so_tien);

    if (loai_giao_dich !== 'income' && loai_giao_dich !== 'expense') {
      return res.status(400).json({ error: 'Loại giao dịch không hợp lệ.' });
    }
    if (!Number.isFinite(soTienGd) || soTienGd <= 0) {
      return res.status(400).json({ error: 'Số tiền giao dịch phải lớn hơn 0.' });
    }
    if (!laNgayHopLe(ngay_giao_dich)) {
      return res.status(400).json({ error: 'Ngày giao dịch không hợp lệ.' });
    }

    const dsDm = await truyVan(`SELECT id, loai_danh_muc FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ?`, [
      dmId,
      req.nguoiDung.id,
    ]);
    if (dsDm.length === 0 || dsDm[0].loai_danh_muc !== loai_giao_dich) {
      return res.status(400).json({ error: 'Danh mục không hợp lệ với loại giao dịch đã chọn.' });
    }

    const maGdMoi = await thucThiTrongGiaoTac(async (ketNoi) => {
      const [dongVi] = await ketNoi.query(
        `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [viId, req.nguoiDung.id]
      );
      if (dongVi.length === 0) {
        throw new LoiHttp(404, 'Nguồn tiền không tồn tại.');
      }
      if (loai_giao_dich === 'expense' && dongVi[0].so_du_hien_tai < soTienGd) {
        throw new LoiHttp(400, 'Số dư nguồn tiền không đủ để thực hiện giao dịch chi tiêu này.');
      }

      const [kq] = await ketNoi.query(
        `INSERT INTO giao_dich (ma_nguoi_dung, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ngay_giao_dich, ghi_chu)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [req.nguoiDung.id, viId, dmId, loai_giao_dich, soTienGd, ngay_giao_dich, typeof ghi_chu === 'string' ? ghi_chu.trim() : null]
      );

      const bienDong = loai_giao_dich === 'income' ? soTienGd : -soTienGd;
      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [bienDong, viId]);
      return kq.insertId;
    });

    const huyHieuMoiMo = await dongBoThuThachNguoiDung(req.nguoiDung.id);
    const dsMoi = await truyVan(
      `SELECT gd.*, v.ten_vi, dm.ten_danh_muc, dm.mau_sac AS mau_danh_muc, dm.bieu_tuong AS bieu_tuong_danh_muc
       FROM giao_dich gd
       JOIN vi_tien v ON v.id = gd.ma_vi
       JOIN danh_muc dm ON dm.id = gd.ma_danh_muc
       WHERE gd.id = ?`,
      [maGdMoi]
    );

    res.status(201).json({ giao_dich: dsMoi[0], huy_hieu_moi_mo: huyHieuMoiMo });
  } catch (loi) {
    next(loi);
  }
});

// Nhập hàng loạt giao dịch trong một giao dịch DB để tránh lưu dở dang.
boDinhTuyenGiaoDich.post('/transactions/import', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { giao_dich: dsGiaoDich } = req.body ?? {};
    if (!Array.isArray(dsGiaoDich) || dsGiaoDich.length === 0 || dsGiaoDich.length > 5000) {
      return res.status(400).json({ error: 'File phải có từ 1 đến 5.000 giao dịch.' });
    }

    const ketQua = await thucThiTrongGiaoTac(async (ketNoi) => {
      const cacViCanKhoa = [...new Set(dsGiaoDich.map((gd) => Number(gd.ma_vi)))].sort((a, b) => a - b);
      const [dsVi] = await ketNoi.query(
        `SELECT id, so_du_hien_tai FROM vi_tien WHERE ma_nguoi_dung = ? AND id IN (?) ORDER BY id FOR UPDATE`,
        [req.nguoiDung.id, cacViCanKhoa]
      );
      const soDuTheoVi = new Map(dsVi.map((v) => [Number(v.id), Number(v.so_du_hien_tai)]));
      const cacDanhMuc = [...new Set(dsGiaoDich.map((gd) => Number(gd.ma_danh_muc)))];
      const [dsDanhMucHopLe] = await ketNoi.query(
        `SELECT id, loai_danh_muc FROM danh_muc WHERE ma_nguoi_dung = ? AND id IN (?)`,
        [req.nguoiDung.id, cacDanhMuc]
      );
      const loaiDanhMuc = new Map(dsDanhMucHopLe.map((dm) => [Number(dm.id), dm.loai_danh_muc]));

      for (let i = 0; i < dsGiaoDich.length; i += 1) {
        const gd = dsGiaoDich[i];
        const viId = Number(gd.ma_vi);
        const dmId = Number(gd.ma_danh_muc);
        const soTien = Number(gd.so_tien);
        if (!soDuTheoVi.has(viId)) throw new LoiHttp(400, `Dòng ${i + 1}: nguồn tiền không hợp lệ.`);
        if (!['income', 'expense'].includes(gd.loai_giao_dich) || loaiDanhMuc.get(dmId) !== gd.loai_giao_dich) {
          throw new LoiHttp(400, `Dòng ${i + 1}: loại giao dịch hoặc danh mục không hợp lệ.`);
        }
        if (!Number.isFinite(soTien) || soTien <= 0 || !laNgayHopLe(gd.ngay_giao_dich)) {
          throw new LoiHttp(400, `Dòng ${i + 1}: ngày hoặc số tiền không hợp lệ.`);
        }
        const bienDong = gd.loai_giao_dich === 'income' ? soTien : -soTien;
        const soDuMoi = soDuTheoVi.get(viId) + bienDong;
        if (soDuMoi < 0) throw new LoiHttp(400, `Dòng ${i + 1}: số dư nguồn tiền không đủ cho khoản chi.`);
        soDuTheoVi.set(viId, soDuMoi);
      }

      for (const gd of dsGiaoDich) {
        await ketNoi.query(
          `INSERT INTO giao_dich (ma_nguoi_dung, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ngay_giao_dich, ghi_chu)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [req.nguoiDung.id, Number(gd.ma_vi), Number(gd.ma_danh_muc), gd.loai_giao_dich,
            Number(gd.so_tien), gd.ngay_giao_dich, typeof gd.ghi_chu === 'string' ? gd.ghi_chu.trim().slice(0, 500) : null]
        );
      }
      for (const [viId, soDu] of soDuTheoVi) {
        await ketNoi.query('UPDATE vi_tien SET so_du_hien_tai = ? WHERE id = ?', [soDu, viId]);
      }
      return dsGiaoDich.length;
    });

    await dongBoThuThachNguoiDung(req.nguoiDung.id);
    res.status(201).json({ message: `Đã nhập ${ketQua} giao dịch.`, so_luong: ketQua });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenGiaoDich.put('/transactions/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maGd = Number(req.params.id);
    const dsCu = await truyVan(`SELECT * FROM giao_dich WHERE id = ? AND ma_nguoi_dung = ?`, [maGd, req.nguoiDung.id]);
    if (dsCu.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy giao dịch.' });
    }
    const gdCu = dsCu[0];

    const { ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ngay_giao_dich, ghi_chu } = req.body ?? {};
    const viMoiId = Number(ma_vi);
    const dmMoiId = Number(ma_danh_muc);
    const soTienMoi = Number(so_tien);

    if (loai_giao_dich !== 'income' && loai_giao_dich !== 'expense') {
      return res.status(400).json({ error: 'Loại giao dịch không hợp lệ.' });
    }
    if (!Number.isFinite(soTienMoi) || soTienMoi <= 0) {
      return res.status(400).json({ error: 'Số tiền giao dịch phải lớn hơn 0.' });
    }
    if (!laNgayHopLe(ngay_giao_dich)) {
      return res.status(400).json({ error: 'Ngày giao dịch không hợp lệ.' });
    }

    const dsDm = await truyVan(`SELECT id, loai_danh_muc FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ?`, [
      dmMoiId,
      req.nguoiDung.id,
    ]);
    if (dsDm.length === 0 || dsDm[0].loai_danh_muc !== loai_giao_dich) {
      return res.status(400).json({ error: 'Danh mục không hợp lệ với loại giao dịch.' });
    }

    const hoanTacCu = gdCu.loai_giao_dich === 'income' ? -gdCu.so_tien : gdCu.so_tien;
    const bienDongMoi = loai_giao_dich === 'income' ? soTienMoi : -soTienMoi;

    await thucThiTrongGiaoTac(async (ketNoi) => {
      const [dongViCu] = await ketNoi.query(
        `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [gdCu.ma_vi, req.nguoiDung.id]
      );
      const [dongViMoi] = await ketNoi.query(
        `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [viMoiId, req.nguoiDung.id]
      );
      if (dongViCu.length === 0 || dongViMoi.length === 0) {
        throw new LoiHttp(404, 'Nguồn tiền không tồn tại.');
      }

      if (gdCu.ma_vi === viMoiId) {
        if (dongViMoi[0].so_du_hien_tai + hoanTacCu + bienDongMoi < 0) {
          throw new LoiHttp(400, 'Số dư nguồn tiền không đủ sau khi chỉnh sửa giao dịch.');
        }
      } else {
        if (dongViCu[0].so_du_hien_tai + hoanTacCu < 0) {
          throw new LoiHttp(400, 'Không thể chuyển giao dịch thu nhập này sang nguồn tiền khác vì số dư nguồn tiền ban đầu sẽ bị âm.');
        }
        if (dongViMoi[0].so_du_hien_tai + bienDongMoi < 0) {
          throw new LoiHttp(400, 'Số dư nguồn tiền nhận không đủ sau khi chỉnh sửa giao dịch.');
        }
      }

      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [hoanTacCu, gdCu.ma_vi]);
      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [bienDongMoi, viMoiId]);
      await ketNoi.query(
        `UPDATE giao_dich
         SET ma_vi = ?, ma_danh_muc = ?, loai_giao_dich = ?, so_tien = ?, ngay_giao_dich = ?, ghi_chu = ?
         WHERE id = ? AND ma_nguoi_dung = ?`,
        [
          viMoiId,
          dmMoiId,
          loai_giao_dich,
          soTienMoi,
          ngay_giao_dich,
          typeof ghi_chu === 'string' ? ghi_chu.trim() : null,
          maGd,
          req.nguoiDung.id,
        ]
      );
    });

    await dongBoThuThachNguoiDung(req.nguoiDung.id);
    const dsCapNhat = await truyVan(
      `SELECT gd.*, v.ten_vi, dm.ten_danh_muc, dm.mau_sac AS mau_danh_muc, dm.bieu_tuong AS bieu_tuong_danh_muc
       FROM giao_dich gd
       JOIN vi_tien v ON v.id = gd.ma_vi
       JOIN danh_muc dm ON dm.id = gd.ma_danh_muc
       WHERE gd.id = ?`,
      [maGd]
    );
    res.json({ giao_dich: dsCapNhat[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenGiaoDich.delete('/transactions/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maGd = Number(req.params.id);
    const dsCu = await truyVan(`SELECT * FROM giao_dich WHERE id = ? AND ma_nguoi_dung = ?`, [maGd, req.nguoiDung.id]);
    if (dsCu.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy giao dịch.' });
    }
    const gdCu = dsCu[0];

    await thucThiTrongGiaoTac(async (ketNoi) => {
      const hoanTac = gdCu.loai_giao_dich === 'income' ? -gdCu.so_tien : gdCu.so_tien;
      const [dongVi] = await ketNoi.query(
        `SELECT so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [gdCu.ma_vi, req.nguoiDung.id]
      );
      if (dongVi.length === 0) {
        throw new LoiHttp(404, 'Không tìm thấy nguồn tiền liên kết.');
      }
      if (dongVi[0].so_du_hien_tai + hoanTac < 0) {
        throw new LoiHttp(
          400,
          'Không thể xóa giao dịch thu nhập này vì số dư nguồn tiền sẽ bị âm. Vui lòng xóa hoặc điều chỉnh các khoản chi liên quan trước.'
        );
      }

      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [hoanTac, gdCu.ma_vi]);
      await ketNoi.query(`DELETE FROM giao_dich WHERE id = ? AND ma_nguoi_dung = ?`, [maGd, req.nguoiDung.id]);
    });

    await dongBoThuThachNguoiDung(req.nguoiDung.id);
    res.json({ message: 'Đã xóa giao dịch và đồng bộ số dư nguồn tiền.' });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenGiaoDich;
