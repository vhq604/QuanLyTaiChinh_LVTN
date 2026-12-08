// Lớp lỗi HTTP dùng chung cho các route để trả về đúng mã trạng thái (400, 401, 403, 404, 409)
export class LoiHttp extends Error {
  constructor(maTrangThai, thongBao) {
    super(thongBao);
    this.maTrangThai = maTrangThai;
  }
}

// Bộ định dạng ngày chuẩn YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh)
const BO_DINH_DANG_NGAY_VN = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

// Lấy chuỗi ngày hôm nay theo giờ Việt Nam (VD: '2026-12-06')
export function layNgayHomNayVN(ngay = new Date()) {
  return BO_DINH_DANG_NGAY_VN.format(ngay);
}

// Cộng hoặc trừ số ngày từ một ngày gốc (mặc định là hôm nay)
export function congTruNgayVN(soNgayLech, ngayGocStr = layNgayHomNayVN()) {
  const [nam, thang, ngay] = ngayGocStr.split('-').map(Number);
  const dt = new Date(Date.UTC(nam, thang - 1, ngay + soNgayLech));
  return dt.toISOString().slice(0, 10);
}

// Tính khoảng thời gian kỳ lương dựa theo ngày chốt lương (1 - 28 hàng tháng)
export function layKhoangKyLuongVN(ngayChotLuong = 1, ngayThamChieuStr = layNgayHomNayVN()) {
  const ngayAnToan = Math.min(28, Math.max(1, Math.round(ngayChotLuong || 1)));
  const [nam, thang, ngay] = ngayThamChieuStr.split('-').map(Number);

  // Nếu chốt ngày 1 thì kỳ lương trùng với tháng dương lịch
  if (ngayAnToan === 1) {
    const batDau = new Date(Date.UTC(nam, thang - 1, 1));
    const ketThuc = new Date(Date.UTC(nam, thang, 0));
    return {
      ngay_bat_dau: batDau.toISOString().slice(0, 10),
      ngay_ket_thuc: ketThuc.toISOString().slice(0, 10),
    };
  }

  let batDauUtc;
  let ketThucUtc;
  if (ngay >= ngayAnToan) {
    batDauUtc = new Date(Date.UTC(nam, thang - 1, ngayAnToan));
    ketThucUtc = new Date(Date.UTC(nam, thang, ngayAnToan - 1));
  } else {
    batDauUtc = new Date(Date.UTC(nam, thang - 2, ngayAnToan));
    ketThucUtc = new Date(Date.UTC(nam, thang - 1, ngayAnToan - 1));
  }

  return {
    ngay_bat_dau: batDauUtc.toISOString().slice(0, 10),
    ngay_ket_thuc: ketThucUtc.toISOString().slice(0, 10),
  };
}

// Đếm số ngày bao gồm cả ngày bắt đầu và ngày kết thúc
export function demSoNgayTrongKhoang(ngayBatDauStr, ngayKetThucStr) {
  const [y1, m1, d1] = ngayBatDauStr.split('-').map(Number);
  const [y2, m2, d2] = ngayKetThucStr.split('-').map(Number);
  const s = Date.UTC(y1, m1 - 1, d1);
  const e = Date.UTC(y2, m2 - 1, d2);
  if (e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

// Kiểm tra chuỗi có đúng định dạng YYYY-MM-DD hay không
export function laNgayHopLe(giaTri) {
  return typeof giaTri === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(giaTri);
}

// Chuyển đổi Date sang chuỗi DATETIME chuẩn của MySQL ('YYYY-MM-DD HH:mm:ss' theo UTC)
export function chuyenSangDatetimeMySQL(ngay = new Date()) {
  return ngay.toISOString().slice(0, 19).replace('T', ' ');
}

// Đọc chuỗi DATETIME từ MySQL về timestamp (milliseconds) để so sánh thời hạn
export function docThoiGianMySQL(chuoiDatetime) {
  if (!chuoiDatetime) return 0;
  const chuoiChuan = String(chuoiDatetime).includes('T')
    ? String(chuoiDatetime)
    : `${String(chuoiDatetime).replace(' ', 'T')}Z`;
  const ms = Date.parse(chuoiChuan);
  return Number.isFinite(ms) ? ms : 0;
}

// Không dùng hạn gói bất thường ở quá xa trong tương lai làm mốc cộng dồn.
// Tránh một ngày lỗi (ví dụ năm 2100) khiến mọi lần gia hạn tiếp tục đẩy hạn đi xa.
export function layHanGoiLamMocGiaHan(chuoiDatetime, hienTaiMs = Date.now()) {
  const hanMs = docThoiGianMySQL(chuoiDatetime);
  const gioiHanMs = hienTaiMs + 10 * 366 * 24 * 60 * 60 * 1000;
  return hanMs > hienTaiMs && hanMs <= gioiHanMs ? hanMs : 0;
}
