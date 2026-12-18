import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { yeuCauDangNhap } from '../middleware/xacThucJwt.js';
import { goiYPhanBoNganSach, tinhDuBaoNganSach } from '../services/phanTichTaiChinh.js';
import { congTruNgayVN, laNgayHopLe, layKhoangKyLuongVN, layNgayHomNayVN } from '../utils/tienIchNgay.js';

const boDinhTuyenNganSach = express.Router();

async function layTongSoDuVi(maNguoiDung) {
  const [dong] = await truyVan(
    `SELECT COALESCE(SUM(so_du_hien_tai), 0) AS tong_so_du FROM vi_tien WHERE ma_nguoi_dung = ?`,
    [maNguoiDung]
  );
  return Number(dong?.tong_so_du ?? 0);
}

boDinhTuyenNganSach.get('/', yeuCauDangNhap, async (req, res, next) => {
  try {
    const [dsNganSach, tongSoDuVi] = await Promise.all([
      tinhDuBaoNganSach(req.nguoiDung.id),
      layTongSoDuVi(req.nguoiDung.id),
    ]);
    res.json({ ds_ngan_sach: dsNganSach, tong_so_du_vi: tongSoDuVi });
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

    const [dsNganSach, tongSoDuVi] = await Promise.all([
      tinhDuBaoNganSach(req.nguoiDung.id),
      layTongSoDuVi(req.nguoiDung.id),
    ]);
    res.status(201).json({ ds_ngan_sach: dsNganSach, tong_so_du_vi: tongSoDuVi });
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

    const [dsNganSach, tongSoDuVi] = await Promise.all([
      tinhDuBaoNganSach(req.nguoiDung.id),
      layTongSoDuVi(req.nguoiDung.id),
    ]);
    res.json({ ds_ngan_sach: dsNganSach, tong_so_du_vi: tongSoDuVi });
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

    const {
      phan_bo_chi,
      phan_bo_tiet_kiem,
      ngay_bat_dau,
      ngay_ket_thuc,
      che_do_ap_dung,
      cong_don_ky_truoc,
    } = req.body ?? {};
    const cheDoApDung = che_do_ap_dung === 'ghi_de' ? 'ghi_de' : 'cong_don';
    const congDonKyTruoc = cong_don_ky_truoc !== false;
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
            `SELECT id, han_muc FROM ngan_sach WHERE ma_nguoi_dung = ? AND ma_danh_muc = ? AND NOT (ngay_ket_thuc < ? OR ngay_bat_dau > ?) LIMIT 1`,
            [req.nguoiDung.id, dmId, ngay_bat_dau, ngay_ket_thuc]
          );

          if (daCo.length > 0) {
            const hanMucMoi = cheDoApDung === 'cong_don' ? Number(daCo[0].han_muc) + soTien : soTien;
            await ketNoi.query(
              `UPDATE ngan_sach SET han_muc = ?, ngay_bat_dau = ?, ngay_ket_thuc = ?, tinh_chat = ? WHERE id = ?`,
              [hanMucMoi, ngay_bat_dau, ngay_ket_thuc, tinhChatSuyDien, daCo[0].id]
            );
          } else {
            let hanMucKhoiTao = soTien;
            if (congDonKyTruoc) {
              const [kyTruoc] = await ketNoi.query(
                `SELECT id, han_muc, ngay_bat_dau, ngay_ket_thuc
                 FROM ngan_sach
                 WHERE ma_nguoi_dung = ? AND ma_danh_muc = ? AND ngay_ket_thuc < ?
                 ORDER BY ngay_ket_thuc DESC, id DESC
                 LIMIT 1`,
                [req.nguoiDung.id, dmId, ngay_bat_dau]
              );
              if (kyTruoc.length > 0) {
                const [kqChiCu] = await ketNoi.query(
                  `SELECT COALESCE(SUM(so_tien), 0) AS da_chi
                   FROM giao_dich
                   WHERE ma_nguoi_dung = ? AND ma_danh_muc = ? AND loai_giao_dich = 'expense'
                     AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?`,
                  [req.nguoiDung.id, dmId, kyTruoc[0].ngay_bat_dau, kyTruoc[0].ngay_ket_thuc]
                );
                const duKyTruoc = Number(kyTruoc[0].han_muc) - Number(kqChiCu[0].da_chi);
                hanMucKhoiTao = Math.max(0, soTien + duKyTruoc);
              }
            }
            await ketNoi.query(
              `INSERT INTO ngan_sach (ma_nguoi_dung, ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc, nguong_canh_bao, tinh_chat)
               VALUES (?, ?, ?, ?, ?, 80, ?)`,
              [req.nguoiDung.id, dmId, hanMucKhoiTao, ngay_bat_dau, ngay_ket_thuc, tinhChatSuyDien]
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

    const [dsNganSach, tongSoDuVi] = await Promise.all([
      tinhDuBaoNganSach(req.nguoiDung.id),
      layTongSoDuVi(req.nguoiDung.id),
    ]);
    const moTaKq = [];
    if (soNganSachApDung > 0) moTaKq.push(`${soNganSachApDung} ngân sách chi tiêu`);
    if (soTietKiemApDung > 0) moTaKq.push(`${soTietKiemApDung} khoản trích lập tiết kiệm`);
    res.json({
      message: `Đã áp dụng ${moTaKq.join(' và ')} từ gợi ý thông minh.`,
      ds_ngan_sach: dsNganSach,
      tong_so_du_vi: tongSoDuVi,
    });
  } catch (loi) {
    next(loi);
  }
});

// API Cập nhật / Điều chỉnh nhanh số tiền của một ngân sách (cộng thêm, giảm bớt hoặc đặt lại ngân sách hiện tại)
boDinhTuyenNganSach.patch('/:id/adjust', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maNs = Number(req.params.id);
    const { loai_dieu_chinh, so_tien } = req.body ?? {};
    const soTien = Number(so_tien);

    if (!['add', 'subtract', 'set_remaining'].includes(loai_dieu_chinh)) {
      return res.status(400).json({ error: 'Loại điều chỉnh ngân sách không hợp lệ.' });
    }
    if (!Number.isFinite(soTien) || (loai_dieu_chinh !== 'set_remaining' && soTien <= 0)) {
      return res.status(400).json({ error: 'Số tiền điều chỉnh không hợp lệ.' });
    }

    await thucThiTrongGiaoTac(async (ketNoi) => {
      const [dsNs] = await ketNoi.query(
        `SELECT id, ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc
         FROM ngan_sach WHERE id = ? AND ma_nguoi_dung = ? FOR UPDATE`,
        [maNs, req.nguoiDung.id]
      );
      if (dsNs.length === 0) {
        const err = new Error('Không tìm thấy ngân sách.');
        err.statusCode = 404;
        throw err;
      }
      const ns = dsNs[0];
      let hanMucMoi = Number(ns.han_muc);

      if (loai_dieu_chinh === 'add') {
        hanMucMoi += soTien;
      } else if (loai_dieu_chinh === 'subtract') {
        hanMucMoi = Math.max(0, hanMucMoi - soTien);
      } else {
        const [kqChi] = await ketNoi.query(
          `SELECT COALESCE(SUM(so_tien), 0) AS da_chi
           FROM giao_dich
           WHERE ma_nguoi_dung = ? AND ma_danh_muc = ? AND loai_giao_dich = 'expense'
             AND ngay_giao_dich >= ? AND ngay_giao_dich <= ?`,
          [req.nguoiDung.id, ns.ma_danh_muc, ns.ngay_bat_dau, ns.ngay_ket_thuc]
        );
        hanMucMoi = Number(kqChi[0].da_chi) + soTien;
      }

      await ketNoi.query(`UPDATE ngan_sach SET han_muc = ? WHERE id = ? AND ma_nguoi_dung = ?`, [
        hanMucMoi,
        maNs,
        req.nguoiDung.id,
      ]);
    });

    const [dsNganSach, tongSoDuVi] = await Promise.all([
      tinhDuBaoNganSach(req.nguoiDung.id),
      layTongSoDuVi(req.nguoiDung.id),
    ]);
    res.json({ message: 'Đã cập nhật số tiền ngân sách.', ds_ngan_sach: dsNganSach, tong_so_du_vi: tongSoDuVi });
  } catch (loi) {
    next(loi);
  }
});

// API Phân bổ / Chuyển ngân sách từ một danh mục sang danh mục khác
boDinhTuyenNganSach.post('/reallocate', yeuCauDangNhap, async (req, res, next) => {
  try {
    const tuId = Number(req.body?.tu_ngan_sach_id);
    const denId = Number(req.body?.den_ngan_sach_id);
    const soTien = Number(req.body?.so_tien);

    if (!tuId || !denId || tuId === denId) {
      return res.status(400).json({ error: 'Vui lòng chọn hai ngân sách khác nhau để phân bổ lại.' });
    }
    if (!Number.isFinite(soTien) || soTien <= 0) {
      return res.status(400).json({ error: 'Số tiền chuyển phân bổ phải lớn hơn 0.' });
    }

    await thucThiTrongGiaoTac(async (ketNoi) => {
      const dsId = [tuId, denId].sort((a, b) => a - b);
      const [dongKhoa] = await ketNoi.query(
        `SELECT id, han_muc FROM ngan_sach WHERE ma_nguoi_dung = ? AND id IN (?, ?) FOR UPDATE`,
        [req.nguoiDung.id, dsId[0], dsId[1]]
      );
      if (dongKhoa.length < 2) {
        const err = new Error('Không tìm thấy ngân sách nguồn hoặc đích.');
        err.statusCode = 404;
        throw err;
      }
      const nsNguon = dongKhoa.find((r) => Number(r.id) === tuId);
      const nsDich = dongKhoa.find((r) => Number(r.id) === denId);

      await ketNoi.query(`UPDATE ngan_sach SET han_muc = ? WHERE id = ? AND ma_nguoi_dung = ?`, [
        Number(nsNguon.han_muc) - soTien,
        tuId,
        req.nguoiDung.id,
      ]);
      await ketNoi.query(`UPDATE ngan_sach SET han_muc = ? WHERE id = ? AND ma_nguoi_dung = ?`, [
        Number(nsDich.han_muc) + soTien,
        denId,
        req.nguoiDung.id,
      ]);
    });

    const [dsNganSach, tongSoDuVi] = await Promise.all([
      tinhDuBaoNganSach(req.nguoiDung.id),
      layTongSoDuVi(req.nguoiDung.id),
    ]);
    res.json({ message: 'Đã phân bổ lại ngân sách giữa hai danh mục.', ds_ngan_sach: dsNganSach, tong_so_du_vi: tongSoDuVi });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenNganSach;
