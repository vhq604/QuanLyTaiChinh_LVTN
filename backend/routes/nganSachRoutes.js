import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { yeuCauDangNhap } from '../middleware/xacThucJwt.js';
import { goiYPhanBoNganSach, tinhDuBaoNganSach } from '../services/phanTichTaiChinh.js';
import { congTruNgayVN, laNgayHopLe, layKhoangKyLuongVN, layNgayHomNayVN } from '../utils/tienIchNgay.js';

const boDinhTuyenNganSach = express.Router();

boDinhTuyenNganSach.get('/', yeuCauDangNhap, async (req, res, next) => {
  try {
    const dsNganSach = await tinhDuBaoNganSach(req.nguoiDung.id);
    res.json({ ds_ngan_sach: dsNganSach });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenNganSach.post('/', yeuCauDangNhap, async (req, res, next) => {
  try {
    if (!req.nguoiDung.quyen_han.la_pro) {
      const kqDem = await truyVan(`SELECT COUNT(*) AS so_luong FROM ngan_sach WHERE ma_nguoi_dung = ?`, [req.nguoiDung.id]);
      const toiDa = req.nguoiDung.quyen_han.toi_da_ngan_sach ?? 6;
      if (kqDem[0].so_luong >= toiDa) {
        return res.status(403).json({
          error: `Gói Cơ bản chỉ hỗ trợ tối đa ${toiDa} ngân sách. Nâng cấp Pro hoặc xem quảng cáo để mở khóa không giới hạn.`,
          upgrade_required: true,
          feature: 'unlimited_budgets',
        });
      }
    }

    const { ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc, nguong_canh_bao, tinh_chat } = req.body ?? {};
    const dmId = Number(ma_danh_muc);
    const hanMucSo = Number(han_muc);
    const nguongSo = Number(nguong_canh_bao ?? 80);
    const tinhChatHopLe = tinh_chat === 'fixed' ? 'fixed' : 'variable';

    if (!Number.isFinite(hanMucSo) || hanMucSo <= 0) {
      return res.status(400).json({ error: 'Hạn mức ngân sách phải lớn hơn 0.' });
    }
    if (!laNgayHopLe(ngay_bat_dau) || !laNgayHopLe(ngay_ket_thuc) || ngay_ket_thuc < ngay_bat_dau) {
      return res.status(400).json({ error: 'Khoảng thời gian ngân sách không hợp lệ.' });
    }

    const dsDm = await truyVan(`SELECT id, loai_danh_muc FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ?`, [
      dmId,
      req.nguoiDung.id,
    ]);
    if (dsDm.length === 0 || dsDm[0].loai_danh_muc !== 'expense') {
      return res.status(400).json({ error: 'Vui lòng chọn một danh mục chi tiêu hợp lệ.' });
    }

    const trungChuKy = await truyVan(
      `SELECT id FROM ngan_sach WHERE ma_nguoi_dung = ? AND ma_danh_muc = ? AND NOT (ngay_ket_thuc < ? OR ngay_bat_dau > ?)`,
      [req.nguoiDung.id, dmId, ngay_bat_dau, ngay_ket_thuc]
    );
    if (trungChuKy.length > 0) {
      return res.status(409).json({ error: 'Danh mục này đã có ngân sách trùng trong khoảng thời gian đã chọn.' });
    }

    await truyVan(
      `INSERT INTO ngan_sach (ma_nguoi_dung, ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc, nguong_canh_bao, tinh_chat)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [req.nguoiDung.id, dmId, hanMucSo, ngay_bat_dau, ngay_ket_thuc, Math.min(100, Math.max(10, Math.round(nguongSo))), tinhChatHopLe]
    );

    const dsNganSach = await tinhDuBaoNganSach(req.nguoiDung.id);
    res.status(201).json({ ds_ngan_sach: dsNganSach });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenNganSach.put('/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maNs = Number(req.params.id);
    const tonTai = await truyVan(`SELECT id FROM ngan_sach WHERE id = ? AND ma_nguoi_dung = ?`, [maNs, req.nguoiDung.id]);
    if (tonTai.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy ngân sách.' });
    }

    const { ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc, nguong_canh_bao, tinh_chat } = req.body ?? {};
    const dmId = Number(ma_danh_muc);
    const hanMucSo = Number(han_muc);
    const nguongSo = Number(nguong_canh_bao ?? 80);
    const tinhChatHopLe = tinh_chat === 'fixed' ? 'fixed' : 'variable';

    if (!Number.isFinite(hanMucSo) || hanMucSo <= 0) {
      return res.status(400).json({ error: 'Hạn mức ngân sách phải lớn hơn 0.' });
    }
    if (!laNgayHopLe(ngay_bat_dau) || !laNgayHopLe(ngay_ket_thuc) || ngay_ket_thuc < ngay_bat_dau) {
      return res.status(400).json({ error: 'Khoảng thời gian ngân sách không hợp lệ.' });
    }

    const trungChuKy = await truyVan(
      `SELECT id FROM ngan_sach WHERE ma_nguoi_dung = ? AND ma_danh_muc = ? AND id != ? AND NOT (ngay_ket_thuc < ? OR ngay_bat_dau > ?)`,
      [req.nguoiDung.id, dmId, maNs, ngay_bat_dau, ngay_ket_thuc]
    );
    if (trungChuKy.length > 0) {
      return res.status(409).json({ error: 'Danh mục này đã có ngân sách trùng trong khoảng thời gian đã chọn.' });
    }

    await truyVan(
      `UPDATE ngan_sach
       SET ma_danh_muc = ?, han_muc = ?, ngay_bat_dau = ?, ngay_ket_thuc = ?, nguong_canh_bao = ?, tinh_chat = ?
       WHERE id = ? AND ma_nguoi_dung = ?`,
      [
        dmId,
        hanMucSo,
        ngay_bat_dau,
        ngay_ket_thuc,
        Math.min(100, Math.max(10, Math.round(nguongSo))),
        tinhChatHopLe,
        maNs,
        req.nguoiDung.id,
      ]
    );

    const dsNganSach = await tinhDuBaoNganSach(req.nguoiDung.id);
    res.json({ ds_ngan_sach: dsNganSach });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenNganSach.delete('/:id', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maNs = Number(req.params.id);
    const kq = await truyVan(`DELETE FROM ngan_sach WHERE id = ? AND ma_nguoi_dung = ?`, [maNs, req.nguoiDung.id]);
    if (kq.affectedRows === 0) {
      return res.status(404).json({ error: 'Không tìm thấy ngân sách.' });
    }
    res.json({ message: 'Đã xóa ngân sách.' });
  } catch (loi) {
    next(loi);
  }
});

// API Tính toán gợi ý phân bổ ngân sách 50/30/20 hoặc 6 chiếc lọ (JARS)
boDinhTuyenNganSach.post('/suggest', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { thu_nhap, phuong_phap } = req.body ?? {};
    const phuongPhapChon = phuong_phap === '6_jars' ? '6_jars' : '50_30_20';

    if (phuongPhapChon === '6_jars' && !req.nguoiDung.quyen_han.la_pro) {
      return res.status(403).json({
        error: 'Phương pháp 6 chiếc lọ (JARS) là tính năng dành cho thành viên Pro. Nâng cấp gói hoặc xem video minh họa để mở khóa 6 giờ (tối đa 3 lượt/ngày).',
        upgrade_required: true,
        feature: '6_jars',
      });
    }

    const kyLuong = layKhoangKyLuongVN(req.nguoiDung.ngay_chot_luong);
    const kqThuThucTe = await truyVan(
      `SELECT COALESCE(SUM(so_tien), 0) AS tong
       FROM giao_dich
       WHERE ma_nguoi_dung = ? AND loai_giao_dich = 'income' AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?`,
      [req.nguoiDung.id, kyLuong.ngay_bat_dau, kyLuong.ngay_ket_thuc]
    );
    const thuThucTe = Number(kqThuThucTe[0].tong);

    const thuNhapCoSo = thu_nhap !== undefined && thu_nhap !== null && thu_nhap !== '' ? Number(thu_nhap) : thuThucTe;
    if (!Number.isFinite(thuNhapCoSo) || thuNhapCoSo <= 0) {
      return res.status(400).json({
        error: 'Vui lòng nhập mức thu nhập dự kiến để tính toán gợi ý.',
        thu_nhap_thuc_te_thang: thuThucTe,
      });
    }

    const dsNhom = goiYPhanBoNganSach(thuNhapCoSo, phuongPhapChon);
    res.json({
      phuong_phap: phuongPhapChon,
      thu_nhap: thuNhapCoSo,
      thu_nhap_thuc_te_thang: thuThucTe,
      ds_nhom: dsNhom,
    });
  } catch (loi) {
    next(loi);
  }
});

// API Áp dụng hàng loạt gợi ý vào Ngân sách chi tiêu & Mục tiêu tiết kiệm
boDinhTuyenNganSach.post('/apply-suggestions', yeuCauDangNhap, async (req, res, next) => {
  try {
    const phuongPhap = req.body?.phuong_phap === '6_jars' ? '6_jars' : '50_30_20';
    if (phuongPhap === '6_jars' && !req.nguoiDung.quyen_han.la_pro) {
      return res.status(403).json({
        error: 'Áp dụng gợi ý theo quy tắc 6 chiếc lọ là tính năng Pro. Nâng cấp gói hoặc xem video minh họa để mở khóa 6 giờ (tối đa 3 lượt/ngày).',
        upgrade_required: true,
        feature: '6_jars',
      });
    }

    const { phan_bo_chi, phan_bo_tiet_kiem, ngay_bat_dau, ngay_ket_thuc } = req.body ?? {};
    const coNganSach = Array.isArray(phan_bo_chi) && phan_bo_chi.length > 0;
    const coTietKiem = Array.isArray(phan_bo_tiet_kiem) && phan_bo_tiet_kiem.length > 0;

    if (!coNganSach && !coTietKiem) {
      return res.status(400).json({ error: 'Vui lòng chọn ít nhất một danh mục chi tiêu hoặc mục tiêu tiết kiệm để áp dụng.' });
    }
    if (!laNgayHopLe(ngay_bat_dau) || !laNgayHopLe(ngay_ket_thuc) || ngay_ket_thuc < ngay_bat_dau) {
      return res.status(400).json({ error: 'Khoảng thời gian áp dụng không hợp lệ.' });
    }

    // Gợi ý 50/30/20 dùng được ở gói Cơ bản, nhưng vẫn tuân theo giới hạn số ngân sách của gói.
    if (phuongPhap === '50_30_20' && !req.nguoiDung.quyen_han.la_pro && Array.isArray(phan_bo_chi)) {
      const dsMaDanhMuc = [...new Set(phan_bo_chi.map((muc) => Number(muc.ma_danh_muc)).filter((id) => id > 0))];
      const [demHienTai] = await truyVan(
        `SELECT COUNT(*) AS so_luong FROM ngan_sach WHERE ma_nguoi_dung = ?`,
        [req.nguoiDung.id]
      );
      const dsTrungChuKy = dsMaDanhMuc.length
        ? await truyVan(
            `SELECT DISTINCT ma_danh_muc FROM ngan_sach
             WHERE ma_nguoi_dung = ? AND ma_danh_muc IN (?)
               AND NOT (ngay_ket_thuc < ? OR ngay_bat_dau > ?)`,
            [req.nguoiDung.id, dsMaDanhMuc, ngay_bat_dau, ngay_ket_thuc]
          )
        : [];
      const dsDaCo = new Set(dsTrungChuKy.map((muc) => Number(muc.ma_danh_muc)));
      const soNganSachMoi = dsMaDanhMuc.filter((id) => !dsDaCo.has(id)).length;
      const toiDa = req.nguoiDung.quyen_han.toi_da_ngan_sach ?? 6;
      if (Number(demHienTai.so_luong) + soNganSachMoi > toiDa) {
        return res.status(403).json({
          error: `Gói Cơ bản chỉ hỗ trợ tối đa ${toiDa} ngân sách. Gợi ý 50/30/20 vẫn miễn phí; hãy giảm số danh mục áp dụng hoặc nâng cấp để mở giới hạn.`,
          upgrade_required: true,
          feature: 'unlimited_budgets',
        });
      }
    }

    let soNganSachApDung = 0;
    let soTietKiemApDung = 0;
    const homNay = layNgayHomNayVN();

    await thucThiTrongGiaoTac(async (ketNoi) => {
      if (Array.isArray(phan_bo_chi)) {
        for (const muc of phan_bo_chi) {
          const dmId = Number(muc.ma_danh_muc);
          const soTien = Number(muc.han_muc);
          if (!dmId || !Number.isFinite(soTien) || soTien <= 0) continue;

          const [dsDm] = await ketNoi.query(
            `SELECT id, ten_danh_muc FROM danh_muc WHERE id = ? AND ma_nguoi_dung = ? AND loai_danh_muc = 'expense'`,
            [dmId, req.nguoiDung.id]
          );
          if (dsDm.length === 0) continue;

          const tinhChatSuyDien =
            muc.tinh_chat === 'fixed' || dsDm[0].ten_danh_muc === 'Nhà ở & Sinh hoạt' || dsDm[0].ten_danh_muc === 'Hóa đơn & Tiện ích'
              ? 'fixed'
              : 'variable';

          const [daCo] = await ketNoi.query(
            `SELECT id FROM ngan_sach WHERE ma_nguoi_dung = ? AND ma_danh_muc = ? AND NOT (ngay_ket_thuc < ? OR ngay_bat_dau > ?) LIMIT 1`,
            [req.nguoiDung.id, dmId, ngay_bat_dau, ngay_ket_thuc]
          );

          if (daCo.length > 0) {
            await ketNoi.query(
              `UPDATE ngan_sach SET han_muc = ?, ngay_bat_dau = ?, ngay_ket_thuc = ?, tinh_chat = ? WHERE id = ?`,
              [soTien, ngay_bat_dau, ngay_ket_thuc, tinhChatSuyDien, daCo[0].id]
            );
          } else {
            await ketNoi.query(
              `INSERT INTO ngan_sach (ma_nguoi_dung, ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc, nguong_canh_bao, tinh_chat)
               VALUES (?, ?, ?, ?, ?, 80, ?)`,
              [req.nguoiDung.id, dmId, soTien, ngay_bat_dau, ngay_ket_thuc, tinhChatSuyDien]
            );
          }
          soNganSachApDung++;
        }
      }

      if (Array.isArray(phan_bo_tiet_kiem)) {
        for (const tk of phan_bo_tiet_kiem) {
          const soTien = Number(tk.so_tien);
          if (!Number.isFinite(soTien) || soTien <= 0) continue;

          let maMucTieu = tk.ma_muc_tieu ? Number(tk.ma_muc_tieu) : 0;
          if (maMucTieu > 0) {
            const [dsMt] = await ketNoi.query(
              `SELECT id, so_tien_muc_tieu, so_tien_hien_tai FROM muc_tieu_tiet_kiem WHERE id = ? AND ma_nguoi_dung = ?`,
              [maMucTieu, req.nguoiDung.id]
            );
            if (dsMt.length === 0) {
              maMucTieu = 0;
            } else {
              const mucTieu = dsMt[0];
              const tienMoi = mucTieu.so_tien_hien_tai + soTien;
              const trangThaiMoi = tienMoi >= mucTieu.so_tien_muc_tieu ? 'completed' : 'in_progress';
              await ketNoi.query(`UPDATE muc_tieu_tiet_kiem SET so_tien_hien_tai = ?, trang_thai = ? WHERE id = ?`, [
                tienMoi,
                trangThaiMoi,
                mucTieu.id,
              ]);
              await ketNoi.query(
                `INSERT INTO dong_gop_tiet_kiem (ma_nguoi_dung, ma_muc_tieu, ma_vi, so_tien, ngay_dong_gop, ghi_chu)
                 VALUES (?, ?, NULL, ?, ?, 'Trích lập từ phân bổ thông minh')`,
                [req.nguoiDung.id, mucTieu.id, soTien, homNay]
              );
              soTietKiemApDung++;
            }
          }

          if (maMucTieu === 0) {
            const tenMt =
              typeof tk.ten_muc_tieu === 'string' && tk.ten_muc_tieu.trim()
                ? tk.ten_muc_tieu.trim().slice(0, 100)
                : 'Quỹ tiết kiệm phân bổ tháng';
            const [kqMt] = await ketNoi.query(
              `INSERT INTO muc_tieu_tiet_kiem (ma_nguoi_dung, ma_vi, ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, trang_thai)
               VALUES (?, NULL, ?, ?, ?, ?, 'in_progress')`,
              [req.nguoiDung.id, tenMt, soTien * 6, soTien, congTruNgayVN(180)]
            );
            await ketNoi.query(
              `INSERT INTO dong_gop_tiet_kiem (ma_nguoi_dung, ma_muc_tieu, ma_vi, so_tien, ngay_dong_gop, ghi_chu)
               VALUES (?, ?, NULL, ?, ?, 'Khởi tạo từ phân bổ thông minh')`,
              [req.nguoiDung.id, kqMt.insertId, soTien, homNay]
            );
            soTietKiemApDung++;
          }
        }
      }
    });

    if (soNganSachApDung === 0 && soTietKiemApDung === 0) {
      return res.status(400).json({ error: 'Không có khoản phân bổ hợp lệ nào được áp dụng.' });
    }

    const dsNganSach = await tinhDuBaoNganSach(req.nguoiDung.id);
    const moTaKq = [];
    if (soNganSachApDung > 0) moTaKq.push(`${soNganSachApDung} ngân sách chi tiêu`);
    if (soTietKiemApDung > 0) moTaKq.push(`${soTietKiemApDung} khoản trích lập tiết kiệm`);
    res.json({ message: `Đã áp dụng ${moTaKq.join(' và ')} từ gợi ý thông minh.`, ds_ngan_sach: dsNganSach });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenNganSach;
