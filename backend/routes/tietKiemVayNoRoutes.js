import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { yeuCauDangNhap } from '../middleware/xacThucJwt.js';
import { dongBoThuThachNguoiDung } from '../services/phanTichTaiChinh.js';
import { LoiHttp, laNgayHopLe, layNgayHomNayVN } from '../utils/tienIchNgay.js';

const boDinhTuyenTietKiemVayNo = express.Router();

// ==================== MỤC TIÊU TIẾT KIỆM ====================

boDinhTuyenTietKiemVayNo.get('/savings-goals', yeuCauDangNhap, async (req, res, next) => {
  try {
    const dsMucTieu = await truyVan(
      `SELECT mt.*, v.ten_vi
       FROM muc_tieu_tiet_kiem mt
       LEFT JOIN vi_tien v ON v.id = mt.ma_vi
       WHERE mt.ma_nguoi_dung = ?
       ORDER BY mt.trang_thai ASC, mt.id DESC`,
      [req.nguoiDung.id]
    );
    res.json({ ds_muc_tieu: dsMucTieu });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenTietKiemVayNo.post('/savings-goals', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, ma_vi } = req.body ?? {};
    if (typeof ten_muc_tieu !== 'string' || !ten_muc_tieu.trim()) {
      return res.status(400).json({ error: 'Tên mục tiêu tiết kiệm không được để trống.' });
    }
    const mucTieuSo = Number(so_tien_muc_tieu);
    const hienTaiSo = Number(so_tien_hien_tai ?? 0);
    if (!Number.isFinite(mucTieuSo) || mucTieuSo <= 0) {
      return res.status(400).json({ error: 'Số tiền mục tiêu phải lớn hơn 0.' });
    }
    if (!Number.isFinite(hienTaiSo) || hienTaiSo < 0) {
      return res.status(400).json({ error: 'Số tiền ban đầu không hợp lệ.' });
    }

    const viId = ma_vi ? Number(ma_vi) : null;
    if (viId) {
      const dsVi = await truyVan(`SELECT id FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ?`, [viId, req.nguoiDung.id]);
      if (dsVi.length === 0) {
        return res.status(404).json({ error: 'Nguồn tiền liên kết không tồn tại.' });
      }
    }

    const trangThai = hienTaiSo >= mucTieuSo ? 'completed' : 'in_progress';
    const kq = await truyVan(
      `INSERT INTO muc_tieu_tiet_kiem (ma_nguoi_dung, ma_vi, ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, trang_thai)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.nguoiDung.id,
        viId,
        ten_muc_tieu.trim(),
        mucTieuSo,
        hienTaiSo,
        laNgayHopLe(han_hoan_thanh) ? han_hoan_thanh : null,
        trangThai,
      ]
    );

    const dsMoi = await truyVan(`SELECT * FROM muc_tieu_tiet_kiem WHERE id = ?`, [kq.insertId]);
    res.status(201).json({ muc_tieu: dsMoi[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenTietKiemVayNo.put('/savings-goals/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maMt = Number(req.params.id);
    const tonTai = await truyVan(`SELECT * FROM muc_tieu_tiet_kiem WHERE id = ? AND ma_nguoi_dung = ?`, [
      maMt,
      req.nguoiDung.id,
    ]);
    if (tonTai.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy mục tiêu tiết kiệm.' });
    }

    const { ten_muc_tieu, so_tien_muc_tieu, han_hoan_thanh, ma_vi, trang_thai } = req.body ?? {};
    if (typeof ten_muc_tieu !== 'string' || !ten_muc_tieu.trim()) {
      return res.status(400).json({ error: 'Tên mục tiêu không được để trống.' });
    }
    const mucTieuSo = Number(so_tien_muc_tieu);
    if (!Number.isFinite(mucTieuSo) || mucTieuSo <= 0) {
      return res.status(400).json({ error: 'Số tiền mục tiêu phải lớn hơn 0.' });
    }

    const viId = ma_vi ? Number(ma_vi) : null;
    const trangThaiMoi =
      trang_thai === 'cancelled'
        ? 'cancelled'
        : tonTai[0].so_tien_hien_tai >= mucTieuSo
        ? 'completed'
        : 'in_progress';

    await truyVan(
      `UPDATE muc_tieu_tiet_kiem
       SET ten_muc_tieu = ?, so_tien_muc_tieu = ?, han_hoan_thanh = ?, ma_vi = ?, trang_thai = ?
       WHERE id = ? AND ma_nguoi_dung = ?`,
      [
        ten_muc_tieu.trim(),
        mucTieuSo,
        laNgayHopLe(han_hoan_thanh) ? han_hoan_thanh : null,
        viId,
        trangThaiMoi,
        maMt,
        req.nguoiDung.id,
      ]
    );

    const dsCapNhat = await truyVan(`SELECT * FROM muc_tieu_tiet_kiem WHERE id = ?`, [maMt]);
    res.json({ muc_tieu: dsCapNhat[0] });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenTietKiemVayNo.delete('/savings-goals/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maMt = Number(req.params.id);
    const kq = await truyVan(`DELETE FROM muc_tieu_tiet_kiem WHERE id = ? AND ma_nguoi_dung = ?`, [
      maMt,
      req.nguoiDung.id,
    ]);
    if (kq.affectedRows === 0) {
      return res.status(404).json({ error: 'Không tìm thấy mục tiêu tiết kiệm.' });
    }
    res.json({ message: 'Đã xóa mục tiêu tiết kiệm.' });
  } catch (loi) {
    next(loi);
  }
});

// Nạp tiền tích lũy vào mục tiêu tiết kiệm
boDinhTuyenTietKiemVayNo.post('/savings-goals/:id/contribute', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maMt = Number(req.params.id);
    const { so_tien, ma_vi, tru_tien_vi, ghi_chu } = req.body ?? {};
    const soTienNap = Number(so_tien);

    if (!Number.isFinite(soTienNap) || soTienNap <= 0) {
      return res.status(400).json({ error: 'Số tiền nạp tích lũy phải lớn hơn 0.' });
    }

    const dsMt = await truyVan(`SELECT * FROM muc_tieu_tiet_kiem WHERE id = ? AND ma_nguoi_dung = ?`, [
      maMt,
      req.nguoiDung.id,
    ]);
    if (dsMt.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy mục tiêu tiết kiệm.' });
    }
    const mucTieu = dsMt[0];
    const viChonId = ma_vi ? Number(ma_vi) : mucTieu.ma_vi;
    const homNay = layNgayHomNayVN();

    await thucThiTrongGiaoTac(async (ketNoi) => {
      if (tru_tien_vi && viChonId) {
        const [dsVi] = await ketNoi.query(
          `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
          [viChonId, req.nguoiDung.id]
        );
        if (dsVi.length === 0) {
          throw new LoiHttp(404, 'Không tìm thấy nguồn tiền chuyển đi.');
        }
        if (dsVi[0].so_du_hien_tai < soTienNap) {
          throw new LoiHttp(400, 'Số dư nguồn tiền chuyển đi không đủ để trích tiết kiệm.');
        }
        await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai - ? WHERE id = ?`, [soTienNap, viChonId]);
      }

      const tienMoi = mucTieu.so_tien_hien_tai + soTienNap;
      const trangThaiMoi = tienMoi >= mucTieu.so_tien_muc_tieu ? 'completed' : 'in_progress';

      await ketNoi.query(
        `UPDATE muc_tieu_tiet_kiem SET so_tien_hien_tai = ?, trang_thai = ? WHERE id = ? AND ma_nguoi_dung = ?`,
        [tienMoi, trangThaiMoi, maMt, req.nguoiDung.id]
      );
      await ketNoi.query(
        `INSERT INTO dong_gop_tiet_kiem (ma_nguoi_dung, ma_muc_tieu, ma_vi, so_tien, ngay_dong_gop, ghi_chu)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [req.nguoiDung.id, maMt, viChonId, soTienNap, homNay, typeof ghi_chu === 'string' ? ghi_chu.trim() : null]
      );
    });

    const huyHieuMoiMo = await dongBoThuThachNguoiDung(req.nguoiDung.id);
    const dsCapNhat = await truyVan(`SELECT * FROM muc_tieu_tiet_kiem WHERE id = ?`, [maMt]);
    res.json({ muc_tieu: dsCapNhat[0], huy_hieu_moi_mo: huyHieuMoiMo });
  } catch (loi) {
    next(loi);
  }
});

// ==================== QUẢN LÝ KHOẢN VAY & NỢ ====================

boDinhTuyenTietKiemVayNo.get('/loans', yeuCauDangNhap, async (req, res, next) => {
  try {
    const dsKhoan = await truyVan(
      `SELECT * FROM khoan_vay_no
       WHERE ma_nguoi_dung = ?
       ORDER BY CASE trang_thai WHEN 'paid' THEN 1 ELSE 0 END, id DESC`,
      [req.nguoiDung.id]
    );

    const dsKetQua = [];
    for (const khoan of dsKhoan) {
      const lichSu = await truyVan(
        `SELECT * FROM thanh_toan_vay_no WHERE ma_khoan_vay_no = ? ORDER BY ngay_thanh_toan DESC, id DESC`,
        [khoan.id]
      );
      dsKetQua.push({ ...khoan, lich_su_thanh_toan: lichSu });
    }
    res.json({ ds_vay_no: dsKetQua });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenTietKiemVayNo.post('/loans', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { loai_khoan, ten_doi_tuong, tong_tien, ngay_bat_dau, han_thanh_toan, ma_vi, ghi_chu } = req.body ?? {};
    if (loai_khoan !== 'lend' && loai_khoan !== 'borrow') {
      return res.status(400).json({ error: 'Loại khoản phải là Cho vay hoặc Đi vay.' });
    }
    if (typeof ten_doi_tuong !== 'string' || !ten_doi_tuong.trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập tên đối tượng vay/cho vay.' });
    }
    const tongTienSo = Number(tong_tien);
    if (!Number.isFinite(tongTienSo) || tongTienSo <= 0) {
      return res.status(400).json({ error: 'Tổng số tiền phải lớn hơn 0.' });
    }
    if (!laNgayHopLe(ngay_bat_dau)) {
      return res.status(400).json({ error: 'Ngày phát sinh không hợp lệ.' });
    }
    const viId = ma_vi ? Number(ma_vi) : null;

    const kq = await truyVan(
      `INSERT INTO khoan_vay_no (ma_nguoi_dung, ma_vi, loai_khoan, ten_doi_tuong, tong_tien, da_thanh_toan, ngay_bat_dau, han_thanh_toan, trang_thai, ghi_chu)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'unpaid', ?)`,
      [
        req.nguoiDung.id,
        viId,
        loai_khoan,
        ten_doi_tuong.trim(),
        tongTienSo,
        ngay_bat_dau,
        laNgayHopLe(han_thanh_toan) ? han_thanh_toan : null,
        typeof ghi_chu === 'string' ? ghi_chu.trim() : null,
      ]
    );

    const dsMoi = await truyVan(`SELECT * FROM khoan_vay_no WHERE id = ?`, [kq.insertId]);
    res.status(201).json({ vay_no: { ...dsMoi[0], lich_su_thanh_toan: [] } });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenTietKiemVayNo.delete('/loans/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maKhoan = Number(req.params.id);
    const kq = await truyVan(`DELETE FROM khoan_vay_no WHERE id = ? AND ma_nguoi_dung = ?`, [
      maKhoan,
      req.nguoiDung.id,
    ]);
    if (kq.affectedRows === 0) {
      return res.status(404).json({ error: 'Không tìm thấy khoản vay nợ.' });
    }
    res.json({ message: 'Đã xóa khoản vay nợ.' });
  } catch (loi) {
    next(loi);
  }
});

// Ghi nhận thanh toán từng đợt hoặc tất toán khoản vay/nợ
boDinhTuyenTietKiemVayNo.post('/loans/:id/payments', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maKhoan = Number(req.params.id);
    const { so_tien, ngay_thanh_toan, ma_vi, cap_nhat_vi, ghi_chu } = req.body ?? {};
    const soTienTra = Number(so_tien);

    if (!Number.isFinite(soTienTra) || soTienTra <= 0) {
      return res.status(400).json({ error: 'Số tiền thanh toán phải lớn hơn 0.' });
    }
    const ngayTra = laNgayHopLe(ngay_thanh_toan) ? ngay_thanh_toan : layNgayHomNayVN();

    const dsKhoan = await truyVan(`SELECT * FROM khoan_vay_no WHERE id = ? AND ma_nguoi_dung = ?`, [
      maKhoan,
      req.nguoiDung.id,
    ]);
    if (dsKhoan.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy khoản vay nợ.' });
    }
    const khoan = dsKhoan[0];
    const conLai = khoan.tong_tien - khoan.da_thanh_toan;
    if (soTienTra > conLai) {
      return res.status(400).json({ error: 'Số tiền thanh toán vượt quá dư nợ còn lại.' });
    }

    const viChonId = ma_vi ? Number(ma_vi) : khoan.ma_vi;

    await thucThiTrongGiaoTac(async (ketNoi) => {
      if (cap_nhat_vi && viChonId) {
        const [dsVi] = await ketNoi.query(
          `SELECT id, so_du_hien_tai FROM vi_tien WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
          [viChonId, req.nguoiDung.id]
        );
        if (dsVi.length === 0) {
          throw new LoiHttp(404, 'Không tìm thấy nguồn tiền.');
        }
        if (khoan.loai_khoan === 'borrow' && dsVi[0].so_du_hien_tai < soTienTra) {
          throw new LoiHttp(400, 'Số dư nguồn tiền không đủ để trả nợ.');
        }
        const bienDong = khoan.loai_khoan === 'lend' ? soTienTra : -soTienTra;
        await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [bienDong, viChonId]);
      }

      await ketNoi.query(
        `INSERT INTO thanh_toan_vay_no (ma_khoan_vay_no, ma_vi, so_tien, ngay_thanh_toan, ghi_chu)
         VALUES (?, ?, ?, ?, ?)`,
        [maKhoan, viChonId, soTienTra, ngayTra, typeof ghi_chu === 'string' ? ghi_chu.trim() : null]
      );

      const tongDaTraMoi = khoan.da_thanh_toan + soTienTra;
      const trangThaiMoi = tongDaTraMoi >= khoan.tong_tien ? 'paid' : 'partial';
      await ketNoi.query(`UPDATE khoan_vay_no SET da_thanh_toan = ?, trang_thai = ? WHERE id = ?`, [
        tongDaTraMoi,
        trangThaiMoi,
        maKhoan,
      ]);
    });

    const dsCapNhat = await truyVan(`SELECT * FROM khoan_vay_no WHERE id = ?`, [maKhoan]);
    const lichSu = await truyVan(
      `SELECT * FROM thanh_toan_vay_no WHERE ma_khoan_vay_no = ? ORDER BY ngay_thanh_toan DESC, id DESC`,
      [maKhoan]
    );
    res.json({ vay_no: { ...dsCapNhat[0], lich_su_thanh_toan: lichSu } });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenTietKiemVayNo;
