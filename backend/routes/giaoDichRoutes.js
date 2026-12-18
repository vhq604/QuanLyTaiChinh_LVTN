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
      return res.status(400).json({ error: 'Ví tiền hoặc danh mục không hợp lệ cho mẫu giao dịch.' });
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
      dieuKienWhere += ` AND (LOWER(COALESCE(gd.ghi_chu, '')) LIKE LOWER(?) OR LOWER(COALESCE(gd.ly_do_phat_sinh, '')) LIKE LOWER(?) OR LOWER(dm.ten_danh_muc) LIKE LOWER(?) OR LOWER(v.ten_vi) LIKE LOWER(?))`;
      const tuKhoa = `%${search.trim()}%`;
      thamSo.push(tuKhoa, tuKhoa, tuKhoa, tuKhoa);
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

    // Number('abc') trả NaN và có thể tạo câu SQL LIMIT/OFFSET không hợp lệ.
    const soGioiHan = Number(limit);
    const soTrang = Number(page);
    const gioiHan = Number.isFinite(soGioiHan) ? Math.min(100, Math.max(1, Math.trunc(soGioiHan))) : 20;
    const trangHienTai = Number.isFinite(soTrang) ? Math.max(1, Math.trunc(soTrang)) : 1;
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
    const { ma_vi, ma_danh_muc, loai_giao_dich, so_tien, phi_phat_sinh, ly_do_phat_sinh, ngay_giao_dich, ghi_chu } = req.body ?? {};
    const viId = Number(ma_vi);
    const dmId = Number(ma_danh_muc);
    const soTienGd = Number(so_tien);
    const phiPhatSinhSo = phi_phat_sinh === undefined || phi_phat_sinh === null || phi_phat_sinh === '' ? 0 : Number(phi_phat_sinh);
    const lyDoPhatSinh =
      phiPhatSinhSo > 0 && typeof ly_do_phat_sinh === 'string' && ly_do_phat_sinh.trim()
        ? ly_do_phat_sinh.trim().slice(0, 255)
        : null;

    if (loai_giao_dich !== 'income' && loai_giao_dich !== 'expense') {
      return res.status(400).json({ error: 'Loại giao dịch không hợp lệ.' });
    }
    if (!Number.isFinite(soTienGd) || soTienGd <= 0) {
      return res.status(400).json({ error: 'Số tiền giao dịch phải lớn hơn 0.' });
    }
    if (!Number.isFinite(phiPhatSinhSo) || phiPhatSinhSo < 0) {
      return res.status(400).json({ error: 'Phí phát sinh không hợp lệ.' });
    }
    if (phiPhatSinhSo > soTienGd) {
      return res.status(400).json({ error: 'Phí phát sinh không được vượt quá tổng số tiền giao dịch.' });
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
        throw new LoiHttp(404, 'Ví tiền không tồn tại.');
      }
      if (loai_giao_dich === 'expense' && dongVi[0].so_du_hien_tai < soTienGd) {
        throw new LoiHttp(400, 'Số dư ví tiền không đủ để thực hiện giao dịch chi tiêu này.');
      }

      const [kq] = await ketNoi.query(
        `INSERT INTO giao_dich (ma_nguoi_dung, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, phi_phat_sinh, ly_do_phat_sinh, ngay_giao_dich, ghi_chu)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.nguoiDung.id,
          viId,
          dmId,
          loai_giao_dich,
          soTienGd,
          phiPhatSinhSo,
          lyDoPhatSinh,
          ngay_giao_dich,
          typeof ghi_chu === 'string' ? ghi_chu.trim() : null,
        ]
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

boDinhTuyenGiaoDich.put('/transactions/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maGd = Number(req.params.id);
    if (!Number.isSafeInteger(maGd) || maGd < 1) {
      return res.status(400).json({ error: 'Mã giao dịch không hợp lệ.' });
    }

    const { ma_vi, ma_danh_muc, loai_giao_dich, so_tien, phi_phat_sinh, ly_do_phat_sinh, ngay_giao_dich, ghi_chu } = req.body ?? {};
    const viMoiId = Number(ma_vi);
    const dmMoiId = Number(ma_danh_muc);
    const soTienMoi = Number(so_tien);
    const phiPhatSinhMoi = phi_phat_sinh === undefined || phi_phat_sinh === null || phi_phat_sinh === '' ? 0 : Number(phi_phat_sinh);
    const lyDoPhatSinhMoi =
      phiPhatSinhMoi > 0 && typeof ly_do_phat_sinh === 'string' && ly_do_phat_sinh.trim()
        ? ly_do_phat_sinh.trim().slice(0, 255)
        : null;

    if (loai_giao_dich !== 'income' && loai_giao_dich !== 'expense') {
      return res.status(400).json({ error: 'Loại giao dịch không hợp lệ.' });
    }
    if (!Number.isSafeInteger(viMoiId) || viMoiId < 1) {
      return res.status(400).json({ error: 'Ví tiền không hợp lệ.' });
    }
    if (!Number.isFinite(soTienMoi) || soTienMoi <= 0) {
      return res.status(400).json({ error: 'Số tiền giao dịch phải lớn hơn 0.' });
    }
    if (!Number.isFinite(phiPhatSinhMoi) || phiPhatSinhMoi < 0) {
      return res.status(400).json({ error: 'Phí phát sinh không hợp lệ.' });
    }
    if (phiPhatSinhMoi > soTienMoi) {
      return res.status(400).json({ error: 'Phí phát sinh không được vượt quá tổng số tiền giao dịch.' });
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

    await thucThiTrongGiaoTac(async (ketNoi) => {
      // Khóa và đọc bản ghi giao dịch NGAY TRONG transaction. Trước đây bản ghi
      // được đọc bên ngoài nên hai request đồng thời có thể cùng hoàn tác một
      // khoản tiền, làm sai số dư ví.
      const [dsCu] = await ketNoi.query(
        `SELECT * FROM giao_dich WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [maGd, req.nguoiDung.id]
      );
      if (dsCu.length === 0) {
        throw new LoiHttp(404, 'Không tìm thấy giao dịch.');
      }
      const gdCu = dsCu[0];

      const hoanTacCu = gdCu.loai_giao_dich === 'income' ? -Number(gdCu.so_tien) : Number(gdCu.so_tien);
      const bienDongMoi = loai_giao_dich === 'income' ? soTienMoi : -soTienMoi;

      // Khóa các ví theo thứ tự id tăng dần để tránh deadlock khi hai request
      // chuyển giao dịch giữa hai ví theo chiều ngược nhau.
      const dsIdVi = [...new Set([Number(gdCu.ma_vi), viMoiId])].sort((a, b) => a - b);
      const banDoVi = new Map();
      for (const idVi of dsIdVi) {
        const [dongVi] = await ketNoi.query(
          `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
          [idVi, req.nguoiDung.id]
        );
        if (dongVi.length === 0) {
          throw new LoiHttp(404, 'Ví tiền không tồn tại.');
        }
        banDoVi.set(idVi, dongVi[0]);
      }

      if (Number(gdCu.ma_vi) === viMoiId) {
        const vi = banDoVi.get(viMoiId);
        if (Number(vi.so_du_hien_tai) + hoanTacCu + bienDongMoi < 0) {
          throw new LoiHttp(400, 'Số dư ví tiền không đủ sau khi chỉnh sửa giao dịch.');
        }
      } else {
        const viCu = banDoVi.get(Number(gdCu.ma_vi));
        const viMoi = banDoVi.get(viMoiId);
        if (Number(viCu.so_du_hien_tai) + hoanTacCu < 0) {
          throw new LoiHttp(400, 'Không thể chuyển giao dịch thu nhập này sang ví tiền khác vì số dư ví tiền ban đầu sẽ bị âm.');
        }
        if (Number(viMoi.so_du_hien_tai) + bienDongMoi < 0) {
          throw new LoiHttp(400, 'Số dư ví tiền nhận không đủ sau khi chỉnh sửa giao dịch.');
        }
      }

      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [hoanTacCu, gdCu.ma_vi]);
      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [bienDongMoi, viMoiId]);
      await ketNoi.query(
        `UPDATE giao_dich
         SET ma_vi = ?, ma_danh_muc = ?, loai_giao_dich = ?, so_tien = ?, phi_phat_sinh = ?, ly_do_phat_sinh = ?, ngay_giao_dich = ?, ghi_chu = ?
         WHERE id = ? AND ma_nguoi_dung = ?`,
        [
          viMoiId,
          dmMoiId,
          loai_giao_dich,
          soTienMoi,
          phiPhatSinhMoi,
          lyDoPhatSinhMoi,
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
    if (!Number.isSafeInteger(maGd) || maGd < 1) {
      return res.status(400).json({ error: 'Mã giao dịch không hợp lệ.' });
    }

    await thucThiTrongGiaoTac(async (ketNoi) => {
      // Đọc và khóa bản ghi trong cùng transaction để tránh hoàn tác hai lần
      // khi hai request xóa/sửa cùng một giao dịch đồng thời.
      const [dsCu] = await ketNoi.query(
        `SELECT * FROM giao_dich WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [maGd, req.nguoiDung.id]
      );
      if (dsCu.length === 0) {
        throw new LoiHttp(404, 'Không tìm thấy giao dịch.');
      }
      const gdCu = dsCu[0];

      const hoanTac = gdCu.loai_giao_dich === 'income' ? -Number(gdCu.so_tien) : Number(gdCu.so_tien);
      const [dongVi] = await ketNoi.query(
        `SELECT so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [gdCu.ma_vi, req.nguoiDung.id]
      );
      if (dongVi.length === 0) {
        throw new LoiHttp(404, 'Không tìm thấy ví tiền liên kết.');
      }
      if (Number(dongVi[0].so_du_hien_tai) + hoanTac < 0) {
        throw new LoiHttp(
          400,
          'Không thể xóa giao dịch thu nhập này vì số dư ví tiền sẽ bị âm. Vui lòng xóa hoặc điều chỉnh các khoản chi liên quan trước.'
        );
      }

      await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [hoanTac, gdCu.ma_vi]);
      await ketNoi.query(`DELETE FROM giao_dich WHERE id = ? AND ma_nguoi_dung = ?`, [maGd, req.nguoiDung.id]);
    });

    await dongBoThuThachNguoiDung(req.nguoiDung.id);
    res.json({ message: 'Đã xóa giao dịch và đồng bộ số dư ví tiền.' });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenGiaoDich;
