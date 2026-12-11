import express from 'express';
import { truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { dinhDangNgayExcel, maHoaOExcelCsv, taoNoiDungExcel } from '../utils/xuatBaoCao.js';
import { yeuCauDangNhap } from '../middleware/xacThucJwt.js';
import { dongBoThuThachNguoiDung, tinhThongKeVaXuHuong } from '../services/phanTichTaiChinh.js';
import {
  congTruNgayVN,
  demSoNgayTrongKhoang,
  laNgayHopLe,
  layKhoangKyLuongVN,
  layNgayHomNayVN,
} from '../utils/tienIchNgay.js';

const boDinhTuyenThongKeVaThuThach = express.Router();

// ==================== THỐNG KÊ, XU HƯỚNG & XUẤT BÁO CÁO ====================

boDinhTuyenThongKeVaThuThach.get('/analytics/trends', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maVi = req.query.walletId ? Number(req.query.walletId) : null;
    const xemTatCa = req.query.allTime === '1';
    if (xemTatCa && !req.nguoiDung.quyen_han.la_pro) {
      return res.status(403).json({
        error: 'Xem thống kê toàn bộ lịch sử là tính năng Pro.',
        upgrade_required: true,
        feature: 'analytics_all_time',
      });
    }

    const kyMacDinh = req.nguoiDung.quyen_han.la_pro
      ? layKhoangKyLuongVN(req.nguoiDung.ngay_chot_luong)
      : { ngay_bat_dau: congTruNgayVN(-6), ngay_ket_thuc: layNgayHomNayVN() };
    let ngayBatDau = laNgayHopLe(req.query.startDate) ? req.query.startDate : kyMacDinh.ngay_bat_dau;
    let ngayKetThuc = laNgayHopLe(req.query.endDate) ? req.query.endDate : kyMacDinh.ngay_ket_thuc;

    if (xemTatCa) {
      const dieuKienVi = maVi ? ' AND ma_vi = ?' : '';
      const thamSo = maVi ? [req.nguoiDung.id, maVi] : [req.nguoiDung.id];
      const dsNgayDau = await truyVan(
        `SELECT MIN(ngay_giao_dich) AS ngay_dau FROM giao_dich WHERE ma_nguoi_dung = ?${dieuKienVi}`,
        thamSo
      );
      ngayBatDau = dsNgayDau[0].ngay_dau || layNgayHomNayVN();
      ngayKetThuc = layNgayHomNayVN();
    }

    if (ngayKetThuc < ngayBatDau) {
      return res.status(400).json({ error: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.' });
    }

    if (!req.nguoiDung.quyen_han.la_pro && demSoNgayTrongKhoang(ngayBatDau, ngayKetThuc) > 7) {
      return res.status(403).json({
        error: 'Gói thường chỉ xem thống kê theo ngày hoặc 7 ngày gần nhất. Chọn Pro để xem theo tháng, quý hoặc khoảng tùy chỉnh.',
        upgrade_required: true,
        feature: 'analytics_custom_period',
      });
    }

    const duLieu = await tinhThongKeVaXuHuong(req.nguoiDung.id, ngayBatDau, ngayKetThuc, maVi);
    res.json(duLieu);
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenThongKeVaThuThach.get('/analytics/export-csv', yeuCauDangNhap, async (req, res, next) => {
  try {
    if (!req.nguoiDung.quyen_han.la_pro) {
      return res.status(403).json({
        error: 'Xuất báo cáo giao dịch CSV là tính năng Pro. Hãy nâng cấp gói hoặc xem video minh họa để mở khóa 6 giờ (tối đa 3 lượt/ngày).',
        upgrade_required: true,
        feature: 'export_csv',
      });
    }

    const maVi = req.query.walletId ? Number(req.query.walletId) : null;
    const xemTatCa = req.query.allTime === '1';
    const kyMacDinh = layKhoangKyLuongVN(req.nguoiDung.ngay_chot_luong);
    let ngayBatDau = laNgayHopLe(req.query.startDate) ? req.query.startDate : kyMacDinh.ngay_bat_dau;
    let ngayKetThuc = laNgayHopLe(req.query.endDate) ? req.query.endDate : kyMacDinh.ngay_ket_thuc;
    if (xemTatCa) {
      const dieuKienVi = maVi ? ' AND ma_vi = ?' : '';
      const thamSoNgayDau = maVi ? [req.nguoiDung.id, maVi] : [req.nguoiDung.id];
      const dsNgayDau = await truyVan(
        `SELECT MIN(ngay_giao_dich) AS ngay_dau FROM giao_dich WHERE ma_nguoi_dung = ?${dieuKienVi}`,
        thamSoNgayDau
      );
      ngayBatDau = dsNgayDau[0].ngay_dau || layNgayHomNayVN();
      ngayKetThuc = layNgayHomNayVN();
    }

    let sql = `
      SELECT gd.ngay_giao_dich, gd.loai_giao_dich, v.ten_vi, dm.ten_danh_muc, gd.so_tien, gd.ghi_chu
      FROM giao_dich gd
      JOIN vi_tien v ON v.id = gd.ma_vi
      JOIN danh_muc dm ON dm.id = gd.ma_danh_muc
      WHERE gd.ma_nguoi_dung = ? AND gd.ngay_giao_dich >= ? AND gd.ngay_giao_dich <= ?
    `;
    const thamSo = [req.nguoiDung.id, ngayBatDau, ngayKetThuc];
    if (maVi && maVi > 0) {
      sql += ` AND gd.ma_vi = ?`;
      thamSo.push(maVi);
    }
    sql += ` ORDER BY gd.ngay_giao_dich DESC, gd.id DESC`;

    const dsDong = await truyVan(sql, thamSo);
    const tieuDe = ['Ngày giao dịch', 'Loại', 'Nguồn tiền', 'Danh mục', 'Số tiền (VNĐ)', 'Ghi chú']
      .map(maHoaOExcelCsv)
      .join(',');

    const cacDongCsv = dsDong.map((r) =>
      [
        maHoaOExcelCsv(dinhDangNgayExcel(r.ngay_giao_dich)),
        maHoaOExcelCsv(r.loai_giao_dich === 'income' ? 'Thu nhập' : 'Chi tiêu'),
        maHoaOExcelCsv(r.ten_vi),
        maHoaOExcelCsv(r.ten_danh_muc),
        String(Number(r.so_tien)),
        maHoaOExcelCsv(r.ghi_chu ?? ''),
      ].join(',')
    );

    // UTF-16LE BOM giúp Excel đọc tiếng Việt trực tiếp; bỏ sep= để Excel không bỏ qua nhận diện BOM.
    const noiDungCsv = Buffer.from(`\uFEFF${[tieuDe, ...cacDongCsv].join('\r\n')}`, 'utf16le');
    res.setHeader('Content-Type', 'text/csv; charset=utf-16le');
    res.setHeader('Content-Disposition', `attachment; filename="bao-cao-giao-dich-${ngayBatDau}-${ngayKetThuc}.csv"`);
    res.send(noiDungCsv);
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenThongKeVaThuThach.get('/analytics/export-xlsx', yeuCauDangNhap, async (req, res, next) => {
  try {
    if (!req.nguoiDung.quyen_han.la_pro) {
      return res.status(403).json({
        error: 'Xuất báo cáo giao dịch là tính năng Pro. Hãy nâng cấp gói hoặc xem video minh họa để mở khóa 6 giờ (tối đa 3 lượt/ngày).',
        upgrade_required: true,
        feature: 'export_csv',
      });
    }

    const maVi = req.query.walletId ? Number(req.query.walletId) : null;
    const xemTatCa = req.query.allTime === '1';
    const kyMacDinh = layKhoangKyLuongVN(req.nguoiDung.ngay_chot_luong);
    let ngayBatDau = laNgayHopLe(req.query.startDate) ? req.query.startDate : kyMacDinh.ngay_bat_dau;
    let ngayKetThuc = laNgayHopLe(req.query.endDate) ? req.query.endDate : kyMacDinh.ngay_ket_thuc;
    if (xemTatCa) {
      const dieuKienVi = maVi ? ' AND ma_vi = ?' : '';
      const thamSoNgayDau = maVi ? [req.nguoiDung.id, maVi] : [req.nguoiDung.id];
      const dsNgayDau = await truyVan(
        `SELECT MIN(ngay_giao_dich) AS ngay_dau FROM giao_dich WHERE ma_nguoi_dung = ?${dieuKienVi}`,
        thamSoNgayDau
      );
      ngayBatDau = dsNgayDau[0].ngay_dau || layNgayHomNayVN();
      ngayKetThuc = layNgayHomNayVN();
    }
    if (ngayKetThuc < ngayBatDau) {
      return res.status(400).json({ error: 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.' });
    }

    let sql = `
      SELECT gd.ngay_giao_dich, gd.loai_giao_dich, v.ten_vi, dm.ten_danh_muc, gd.so_tien, gd.ghi_chu
      FROM giao_dich gd
      JOIN vi_tien v ON v.id = gd.ma_vi
      JOIN danh_muc dm ON dm.id = gd.ma_danh_muc
      WHERE gd.ma_nguoi_dung = ? AND gd.ngay_giao_dich >= ? AND gd.ngay_giao_dich <= ?
    `;
    const thamSo = [req.nguoiDung.id, ngayBatDau, ngayKetThuc];
    if (maVi && maVi > 0) {
      sql += ' AND gd.ma_vi = ?';
      thamSo.push(maVi);
    }
    sql += ' ORDER BY gd.ngay_giao_dich DESC, gd.id DESC';
    const dsDong = await truyVan(sql, thamSo);

    const noiDung = taoNoiDungExcel(dsDong);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="bao-cao-giao-dich-${ngayBatDau}-${ngayKetThuc}.xlsx"`);
    res.send(noiDung);
  } catch (loi) {
    next(loi);
  }
});

// ==================== THỬ THÁCH TIẾT KIỆM & HUY HIỆU ====================

boDinhTuyenThongKeVaThuThach.get('/challenges', yeuCauDangNhap, async (req, res, next) => {
  try {
    await dongBoThuThachNguoiDung(req.nguoiDung.id);

    const dsThuThach = await truyVan(
      `SELECT tt.*, hh.ten_huy_hieu, hh.mo_ta AS mo_ta_huy_hieu, hh.bieu_tuong AS bieu_tuong_huy_hieu
       FROM thu_thach tt
       LEFT JOIN huy_hieu hh ON hh.id = tt.ma_huy_hieu
       ORDER BY tt.id ASC`
    );

    const dsThamGia = await truyVan(
      `SELECT tg.*, tt.ten_thu_thach, tt.mo_ta, tt.loai_quy_tac, tt.gia_tri_muc_tieu, tt.so_ngay_thuc_hien,
              hh.ten_huy_hieu
       FROM tham_gia_thu_thach tg
       JOIN thu_thach tt ON tt.id = tg.ma_thu_thach
       LEFT JOIN huy_hieu hh ON hh.id = tt.ma_huy_hieu
       WHERE tg.ma_nguoi_dung = ?
       ORDER BY tg.id DESC`,
      [req.nguoiDung.id]
    );

    const dsHuyHieu = await truyVan(
      `SELECT hh.*,
              hn.ngay_dat_duoc,
              CASE WHEN hn.id IS NOT NULL THEN 1 ELSE 0 END AS da_mo_khoa
       FROM huy_hieu hh
       LEFT JOIN huy_hieu_nguoi_dung hn ON hn.ma_huy_hieu = hh.id AND hn.ma_nguoi_dung = ?
       ORDER BY da_mo_khoa DESC, hh.id ASC`,
      [req.nguoiDung.id]
    );

    res.json({ ds_thu_thach: dsThuThach, ds_tham_gia: dsThamGia, ds_huy_hieu: dsHuyHieu });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenThongKeVaThuThach.post('/challenges/:id/join', yeuCauDangNhap, async (req, res, next) => {
  try {
    const maThuThach = Number(req.params.id);
    const dsTt = await truyVan(`SELECT * FROM thu_thach WHERE id = ?`, [maThuThach]);
    if (dsTt.length === 0) {
      return res.status(404).json({ error: 'Không tìm thấy thử thách.' });
    }
    const thuThach = dsTt[0];

    const dangThamGia = await truyVan(
      `SELECT id FROM tham_gia_thu_thach WHERE ma_nguoi_dung = ? AND ma_thu_thach = ? AND trang_thai = 'active'`,
      [req.nguoiDung.id, maThuThach]
    );
    if (dangThamGia.length > 0) {
      return res.status(409).json({ error: 'Bạn đang tham gia thử thách này rồi.' });
    }

    const ngayBatDau = layNgayHomNayVN();
    const ngayKetThuc = congTruNgayVN(thuThach.so_ngay_thuc_hien, ngayBatDau);

    await truyVan(
      `INSERT INTO tham_gia_thu_thach (ma_nguoi_dung, ma_thu_thach, ngay_bat_dau, ngay_ket_thuc, tien_do_hien_tai, trang_thai)
       VALUES (?, ?, ?, ?, 0, 'active')`,
      [req.nguoiDung.id, maThuThach, ngayBatDau, ngayKetThuc]
    );

    await dongBoThuThachNguoiDung(req.nguoiDung.id);
    res.status(201).json({ message: 'Đã tham gia thử thách thành công.' });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenThongKeVaThuThach;
