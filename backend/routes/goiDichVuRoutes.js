import crypto from 'crypto';
import express from 'express';
import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { layQuyenHanNguoiDung, yeuCauDangNhap } from '../middleware/xacThucJwt.js';
import { chuyenSangDatetimeMySQL, docThoiGianMySQL, layHanGoiLamMocGiaHan, layNgayHomNayVN, LoiHttp } from '../utils/tienIchNgay.js';

const boDinhTuyenGoiDichVu = express.Router();
const SO_LUOT_QUANG_CAO_TOI_DA_MOI_NGAY = 3;
const SO_GIO_THUONG_MOI_LUOT = 6;

function layKhoangNgayHienTaiVN() {
  const [nam, thang, ngay] = layNgayHomNayVN().split('-').map(Number);
  const batDauMs = Date.UTC(nam, thang - 1, ngay) - 7 * 60 * 60 * 1000;
  return {
    batDauGiay: batDauMs / 1000,
    ketThucGiay: (batDauMs + 24 * 60 * 60 * 1000) / 1000,
  };
}

function layThamSoVnpay(query) {
  const thamSo = {};
  for (const [khoa, giaTri] of Object.entries(query)) {
    if (khoa.startsWith('vnp_') && khoa !== 'vnp_SecureHash' && khoa !== 'vnp_SecureHashType') {
      thamSo[khoa] = String(giaTri);
    }
  }
  return thamSo;
}

function xacThucChuKyVnpay(query) {
  const secret = process.env.VNPAY_HASH_SECRET;
  const chuKyNhan = String(query.vnp_SecureHash || '');
  if (!secret || !chuKyNhan) return false;
  const chuoiKy = Object.keys(layThamSoVnpay(query)).sort().map((khoa) =>
    `${encodeURIComponent(khoa)}=${encodeURIComponent(layThamSoVnpay(query)[khoa]).replace(/%20/g, '+')}`
  ).join('&');
  const chuKyDung = crypto.createHmac('sha512', secret).update(chuoiKy, 'utf8').digest('hex');
  const nhan = Buffer.from(chuKyNhan, 'hex');
  const dung = Buffer.from(chuKyDung, 'hex');
  return nhan.length === dung.length && crypto.timingSafeEqual(nhan, dung);
}

function taoUrlThanhToanVnpay({ donHang, diaChiIp }) {
  const { VNPAY_TMN_CODE, VNPAY_HASH_SECRET, APP_BASE_URL } = process.env;
  if (!VNPAY_TMN_CODE || !VNPAY_HASH_SECRET || !APP_BASE_URL) {
    throw new LoiHttp(503, 'Thanh toán VNPay chưa được cấu hình trên máy chủ.');
  }
  const taoNgay = new Date();
  const dinhDangNgay = (d) => {
    const phan = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(d).reduce((kq, muc) => ({ ...kq, [muc.type]: muc.value }), {});
    return `${phan.year}${phan.month}${phan.day}${phan.hour}${phan.minute}${phan.second}`;
  };
  const thamSo = {
    vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: VNPAY_TMN_CODE,
    vnp_Amount: String(Number(donHang.so_tien) * 100), vnp_CurrCode: 'VND',
    vnp_TxnRef: donHang.ma_don_hang, vnp_OrderInfo: `Thanh toan ${donHang.ma_don_hang}`,
    vnp_OrderType: 'other', vnp_Locale: 'vn',
    vnp_ReturnUrl: `${APP_BASE_URL.replace(/\/$/, '')}/api/subscription/vnpay/return`,
    vnp_IpAddr: diaChiIp, vnp_CreateDate: dinhDangNgay(taoNgay),
    vnp_ExpireDate: dinhDangNgay(new Date(taoNgay.getTime() + 15 * 60 * 1000)),
  };
  const chuoiKy = Object.keys(thamSo).sort().map((khoa) =>
    `${encodeURIComponent(khoa)}=${encodeURIComponent(thamSo[khoa]).replace(/%20/g, '+')}`
  ).join('&');
  thamSo.vnp_SecureHash = crypto.createHmac('sha512', VNPAY_HASH_SECRET).update(chuoiKy, 'utf8').digest('hex');
  const query = Object.keys(thamSo).sort().map((khoa) =>
    `${encodeURIComponent(khoa)}=${encodeURIComponent(thamSo[khoa]).replace(/%20/g, '+')}`
  ).join('&');
  return `${process.env.VNPAY_PAYMENT_URL || 'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html'}?${query}`;
}

async function xuLyIpnVnpay(query) {
  if (!xacThucChuKyVnpay(query)) return { RspCode: '97', Message: 'Invalid signature' };
  return thucThiTrongGiaoTac(async (ketNoi) => {
    const [dsDon] = await ketNoi.query(
      `SELECT id, ma_nguoi_dung, ma_goi, so_tien, so_ngay_hieu_luc, trang_thai
       FROM don_hang_goi_pro WHERE ma_don_hang = ? FOR UPDATE`, [query.vnp_TxnRef]
    );
    const don = dsDon[0];
    if (!don) return { RspCode: '01', Message: 'Order not found' };
    if (Number(query.vnp_Amount) !== Math.round(Number(don.so_tien) * 100)) {
      return { RspCode: '04', Message: 'Invalid amount' };
    }
    if (don.trang_thai === 'paid') return { RspCode: '00', Message: 'Confirm Success' };
    if (query.vnp_ResponseCode !== '00' || query.vnp_TransactionStatus !== '00') {
      if (don.trang_thai === 'pending') {
        await ketNoi.query(`UPDATE don_hang_goi_pro SET trang_thai = 'payment_failed' WHERE id = ?`, [don.id]);
      }
      return { RspCode: '00', Message: 'Confirm Success' };
    }
    if (don.trang_thai !== 'pending') return { RspCode: '02', Message: 'Order already processed' };

    const [dsUser] = await ketNoi.query(
      `SELECT goi_dich_vu, ngay_het_han_goi, ngay_het_han_quang_cao FROM nguoi_dung WHERE id = ? FOR UPDATE`,
      [don.ma_nguoi_dung]
    );
    if (!dsUser[0]) return { RspCode: '01', Message: 'User not found' };
    const hienTaiMs = Date.now();
    const hanGoiMs = layHanGoiLamMocGiaHan(dsUser[0].ngay_het_han_goi, hienTaiMs);
    const hanQuangCaoMs = docThoiGianMySQL(dsUser[0].ngay_het_han_quang_cao);
    // Dùng thời hạn chuẩn theo mã gói; không để dữ liệu đơn hàng sai số ngày
    // (ví dụ 36500 thay vì 365) tạo hạn Pro cách xa bất thường.
    const soNgayGoi = don.ma_goi === 'pro_yearly' ? 365 : don.ma_goi === 'pro_monthly' ? 30 : 0;
    if (!soNgayGoi) return { RspCode: '04', Message: 'Invalid plan duration' };
    const hanMoi = chuyenSangDatetimeMySQL(new Date(
      Math.max(hanGoiMs, hienTaiMs) + Math.max(0, hanQuangCaoMs - hienTaiMs) + soNgayGoi * 86400000
    ));
    await ketNoi.query(
      `UPDATE nguoi_dung SET goi_dich_vu = ?, nguon_goi_dich_vu = 'paid', ngay_het_han_goi = ?, ngay_het_han_quang_cao = NULL WHERE id = ?`,
      [don.ma_goi, hanMoi, don.ma_nguoi_dung]
    );
    await ketNoi.query(`UPDATE don_hang_goi_pro SET trang_thai = 'paid' WHERE id = ?`, [don.id]);
    return { RspCode: '00', Message: 'Confirm Success' };
  });
}

async function chuyenGioThuongConHanSangGoiTraPhi(maNguoiDung) {
  await thucThiTrongGiaoTac(async (ketNoi) => {
    const [dsUser] = await ketNoi.query(
      `SELECT goi_dich_vu, ngay_het_han_goi, ngay_het_han_quang_cao
       FROM nguoi_dung WHERE id = ? FOR UPDATE`,
      [maNguoiDung]
    );
    if (!dsUser[0]) return;

    const hienTaiMs = Date.now();
    const hanGoiMs = layHanGoiLamMocGiaHan(dsUser[0].ngay_het_han_goi, hienTaiMs);
    const hanQuangCaoMs = docThoiGianMySQL(dsUser[0].ngay_het_han_quang_cao);
    if (dsUser[0].goi_dich_vu === 'free' || hanGoiMs <= hienTaiMs || hanQuangCaoMs <= hienTaiMs) return;

    const hanGoiMoi = chuyenSangDatetimeMySQL(new Date(hanGoiMs + hanQuangCaoMs - hienTaiMs));
    await ketNoi.query(
      `UPDATE nguoi_dung SET ngay_het_han_goi = ?, ngay_het_han_quang_cao = NULL WHERE id = ?`,
      [hanGoiMoi, maNguoiDung]
    );
  });
}

const DANH_SACH_GOI = [
  {
    ma_goi: 'free',
    ten_goi: 'Gói Cơ bản',
    doi_tuong: 'Dành cho người mới làm quen',
    gia_tien: 0,
    so_ngay_hieu_luc: 0,
    nhan_chu_ky: 'Miễn phí trọn đời',
    quyen_loi: [
      'Tối đa 3 nguồn tiền',
      'Tối đa 6 hạn mức ngân sách',
      'Gợi ý phân bổ 50/30/20 cơ bản',
      'Thống kê thu chi cơ bản (kèm quảng cáo)',
    ],
  },
  {
    ma_goi: 'pro_monthly',
    ten_goi: 'Gói Pro Tháng',
    doi_tuong: 'Dành cho quản lý chi tiêu chủ động',
    gia_tien: 49000,
    so_ngay_hieu_luc: 30,
    nhan_chu_ky: '49.000 đ / 30 ngày',
    quyen_loi: [
      'Không giới hạn nguồn tiền & ngân sách',
      'Mở khóa quy tắc 6 chiếc lọ (JARS) & áp dụng 1 chạm',
      'Biểu đồ dự báo lũy kế cuối kỳ & xuất file CSV',
      'Trải nghiệm không quảng cáo tài trợ',
    ],
  },
  {
    ma_goi: 'pro_yearly',
    ten_goi: 'Gói Pro Năm',
    doi_tuong: 'Dành cho kế hoạch tài chính dài hạn',
    gia_tien: 399000,
    so_ngay_hieu_luc: 365,
    nhan_chu_ky: '399.000 đ / 365 ngày (Tiết kiệm 32%)',
    quyen_loi: [
      'Đầy đủ toàn bộ tính năng Pro Tháng trong 12 tháng',
      'Không giới hạn nguồn tiền, ngân sách & xuất báo cáo CSV',
      'Quy tắc 6 chiếc lọ & dự báo dòng tiền chuyên sâu',
      'Loại bỏ hoàn toàn quảng cáo suốt cả năm',
    ],
  },
];

boDinhTuyenGoiDichVu.get('/vnpay/ipn', async (req, res) => {
  try {
    res.json(await xuLyIpnVnpay(req.query));
  } catch (loi) {
    console.error('[VNPay IPN]:', loi);
    res.status(500).json({ RspCode: '99', Message: 'Unknown error' });
  }
});

boDinhTuyenGoiDichVu.get('/vnpay/return', (req, res) => {
  const hopLe = xacThucChuKyVnpay(req.query);
  const thanhCong = hopLe && req.query.vnp_ResponseCode === '00' && req.query.vnp_TransactionStatus === '00';
  const goc = process.env.APP_BASE_URL;
  if (!goc) return res.status(503).send('Thiếu cấu hình APP_BASE_URL.');
  return res.redirect(`${goc.replace(/\/$/, '')}/?payment=${thanhCong ? 'success' : 'failed'}&order=${encodeURIComponent(String(req.query.vnp_TxnRef || ''))}`);
});

boDinhTuyenGoiDichVu.get('/status', yeuCauDangNhap, async (req, res, next) => {
  try {
    await chuyenGioThuongConHanSangGoiTraPhi(req.nguoiDung.id);
    const quyenHan = await layQuyenHanNguoiDung(req.nguoiDung.id);
    const dsDonHang = await truyVan(
      `SELECT id, ma_don_hang, ma_goi, so_tien, phuong_thuc_thanh_toan, so_ngay_hieu_luc, trang_thai, ngay_tao
       FROM don_hang_goi_pro WHERE ma_nguoi_dung = ? ORDER BY id DESC LIMIT 20`,
      [req.nguoiDung.id]
    );
    const dsQuangCao = await truyVan(
      `SELECT id, tieu_de_quang_cao, so_gio_thuong, ngay_nhan_thuong
       FROM lich_su_quang_cao WHERE ma_nguoi_dung = ? ORDER BY id DESC LIMIT 20`,
      [req.nguoiDung.id]
    );
    const khoangNgay = layKhoangNgayHienTaiVN();
    const [thongKeQuangCaoHomNay] = await truyVan(
      `SELECT COUNT(*) AS so_luot FROM lich_su_quang_cao
       WHERE ma_nguoi_dung = ? AND UNIX_TIMESTAMP(ngay_nhan_thuong) >= ? AND UNIX_TIMESTAMP(ngay_nhan_thuong) < ?`,
      [req.nguoiDung.id, khoangNgay.batDauGiay, khoangNgay.ketThucGiay]
    );
    const kqVi = await truyVan(`SELECT COUNT(*) AS so_luong FROM vi_tien WHERE ma_nguoi_dung = ?`, [req.nguoiDung.id]);
    const kqNs = await truyVan(`SELECT COUNT(*) AS so_luong FROM ngan_sach WHERE ma_nguoi_dung = ?`, [req.nguoiDung.id]);

    res.json({
      quyen_han: quyenHan,
      ds_don_hang: dsDonHang,
      ds_quang_cao: dsQuangCao,
      quang_cao_hom_nay: {
        so_luot_da_dung: Number(thongKeQuangCaoHomNay.so_luot),
        so_luot_con_lai: Math.max(0, SO_LUOT_QUANG_CAO_TOI_DA_MOI_NGAY - Number(thongKeQuangCaoHomNay.so_luot)),
        gio_thuong_moi_luot: SO_GIO_THUONG_MOI_LUOT,
      },
      ds_goi: DANH_SACH_GOI,
      thong_ke_su_dung: {
        so_vi: Number(kqVi[0].so_luong),
        so_ngan_sach: Number(kqNs[0].so_luong),
      },
    });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenGoiDichVu.post('/purchase', yeuCauDangNhap, async (req, res, next) => {
  try {
    const { ma_goi, phuong_thuc_thanh_toan } = req.body ?? {};
    const goiChon = DANH_SACH_GOI.find((p) => p.ma_goi === ma_goi && p.gia_tien > 0);
    if (!goiChon) {
      return res.status(400).json({ error: 'Gói nâng cấp không hợp lệ.' });
    }

    if (phuong_thuc_thanh_toan !== 'vnpay') {
      return res.status(400).json({ error: 'Hiện chỉ hỗ trợ thanh toán VNPay.' });
    }
    if (!process.env.VNPAY_TMN_CODE || !process.env.VNPAY_HASH_SECRET || !process.env.APP_BASE_URL) {
      return res.status(503).json({ error: 'Thanh toán VNPay chưa được cấu hình trên máy chủ.' });
    }

    const maDonHang = `PRO-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const donHangMoi = await thucThiTrongGiaoTac(async (ketNoi) => {
      const [kq] = await ketNoi.query(
        `INSERT INTO don_hang_goi_pro (ma_nguoi_dung, ma_don_hang, ma_goi, so_tien, phuong_thuc_thanh_toan, so_ngay_hieu_luc, trang_thai)
         VALUES (?, ?, ?, ?, 'vnpay', ?, 'pending')`,
        [req.nguoiDung.id, maDonHang, goiChon.ma_goi, goiChon.gia_tien, goiChon.so_ngay_hieu_luc]
      );
      const [dsDon] = await ketNoi.query(
        `SELECT id, ma_don_hang, ma_goi, so_tien, phuong_thuc_thanh_toan, so_ngay_hieu_luc, trang_thai, ngay_tao
         FROM don_hang_goi_pro WHERE id = ?`,
        [kq.insertId]
      );
      return dsDon[0];
    });
    const paymentUrl = taoUrlThanhToanVnpay({
      donHang: donHangMoi,
      diaChiIp: String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '127.0.0.1').split(',')[0].trim().replace(/^::ffff:/, ''),
    });
    res.status(201).json({
      don_hang: donHangMoi,
      payment_url: paymentUrl,
      message: `Đơn hàng ${goiChon.ten_goi} đã được tạo. Hoàn tất thanh toán tại VNPay để kích hoạt Pro.`,
    });
  } catch (loi) {
    next(loi);
  }
});

boDinhTuyenGoiDichVu.post('/ad-reward', yeuCauDangNhap, async (req, res, next) => {
  try {
    const tieuDeGoc = req.body?.tieu_de_quang_cao;
    const tieuDeQuangCao =
      typeof tieuDeGoc === 'string' && tieuDeGoc.trim()
        ? tieuDeGoc.trim().slice(0, 120)
        : 'Video quảng cáo minh họa';
    const soGioThuong = SO_GIO_THUONG_MOI_LUOT;

    // Nếu tài khoản đang có Pro trả phí, chuyển phần thưởng còn hạn trước khi xét quota.
    await chuyenGioThuongConHanSangGoiTraPhi(req.nguoiDung.id);

    const congDonVaoGoiTraPhi = await thucThiTrongGiaoTac(async (ketNoi) => {
      const [dsUser] = await ketNoi.query(
        `SELECT id, goi_dich_vu, ngay_het_han_goi, ngay_het_han_quang_cao
         FROM nguoi_dung WHERE id = ? FOR UPDATE`,
        [req.nguoiDung.id]
      );
      const khoangNgay = layKhoangNgayHienTaiVN();
      const [thongKeQuangCaoHomNay] = await ketNoi.query(
        `SELECT COUNT(*) AS so_luot FROM lich_su_quang_cao
         WHERE ma_nguoi_dung = ? AND UNIX_TIMESTAMP(ngay_nhan_thuong) >= ? AND UNIX_TIMESTAMP(ngay_nhan_thuong) < ?`,
        [req.nguoiDung.id, khoangNgay.batDauGiay, khoangNgay.ketThucGiay]
      );
      if (Number(thongKeQuangCaoHomNay[0].so_luot) >= SO_LUOT_QUANG_CAO_TOI_DA_MOI_NGAY) {
        throw new LoiHttp(429, 'Bạn đã dùng hết 3 lượt xem video minh họa hôm nay. Hãy quay lại vào ngày mai.');
      }
      const hienTaiMs = Date.now();
      const user = dsUser[0];
      const hanGoiMs = layHanGoiLamMocGiaHan(user.ngay_het_han_goi, hienTaiMs);
      const hanQuangCaoMs = docThoiGianMySQL(user.ngay_het_han_quang_cao);
      const goiTraPhiConHan = user.goi_dich_vu !== 'free' && hanGoiMs > hienTaiMs;

      if (goiTraPhiConHan) {
        // Chuyển số giờ thưởng còn hạn ở mốc quảng cáo cũ sang gói trả phí,
        // sau đó cộng lượt mới để người dùng không mất phần đã nhận trước đó.
        const gioThuongConLaiMs = Math.max(0, hanQuangCaoMs - hienTaiMs);
        const hanGoiMoiMs = hanGoiMs + gioThuongConLaiMs + soGioThuong * 60 * 60 * 1000;
        await ketNoi.query(
          `UPDATE nguoi_dung
           SET ngay_het_han_goi = ?, ngay_het_han_quang_cao = NULL,
               so_lan_xem_quang_cao = COALESCE(so_lan_xem_quang_cao, 0) + 1
           WHERE id = ?`,
          [chuyenSangDatetimeMySQL(new Date(hanGoiMoiMs)), req.nguoiDung.id]
        );
      } else {
        const mocTinhMs = hanQuangCaoMs > hienTaiMs ? hanQuangCaoMs : hienTaiMs;
        const hanQuangCaoMoi = chuyenSangDatetimeMySQL(
          new Date(mocTinhMs + soGioThuong * 60 * 60 * 1000)
        );
        await ketNoi.query(
          `UPDATE nguoi_dung
           SET ngay_het_han_quang_cao = ?, so_lan_xem_quang_cao = COALESCE(so_lan_xem_quang_cao, 0) + 1
           WHERE id = ?`,
          [hanQuangCaoMoi, req.nguoiDung.id]
        );
      }

      await ketNoi.query(
        `INSERT INTO lich_su_quang_cao (ma_nguoi_dung, tieu_de_quang_cao, so_gio_thuong) VALUES (?, ?, ?)`,
        [req.nguoiDung.id, tieuDeQuangCao, soGioThuong]
      );
      return goiTraPhiConHan;
    });

    const quyenHan = await layQuyenHanNguoiDung(req.nguoiDung.id);
    res.status(201).json({
      quyen_han: quyenHan,
      message: congDonVaoGoiTraPhi
        ? 'Cảm ơn bạn đã xem video minh họa! 6 giờ Pro đã được cộng vào thời hạn gói trả phí.'
        : 'Cảm ơn bạn đã xem video minh họa! Bạn đã nhận được 6 giờ sử dụng tính năng Pro.',
    });
  } catch (loi) {
    next(loi);
  }
});

export default boDinhTuyenGoiDichVu;
