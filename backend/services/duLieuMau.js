import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { maHoaMatKhau } from '../middleware/xacThucJwt.js';
import { congTruNgayVN, layKhoangKyLuongVN, layNgayHomNayVN } from '../utils/tienIchNgay.js';

const EMAIL_DEMO = 'demo@taichinh.vn';
const MAT_KHAU_DEMO = 'Demo@123';
const TEN_DEMO = 'Nguyễn Minh Anh';

// Tài khoản phụ bị khóa sẵn để admin mở khóa ngay trên sân khấu demo.
const EMAIL_PHU = 'nguoidung.khoa@taichinh.vn';
const MAT_KHAU_PHU = 'Demo@123';
const TEN_PHU = 'Trần Văn Bị Khóa';

// Chỉ dùng cho dữ liệu demo ở môi trường phát triển (xem điều kiện seed trong app.js).
const MAT_KHAU_QUAN_TRI = 'Admin@123';
const TEN_QUAN_TRI = 'Quản trị viên Demo';

// Tạo danh sách danh mục thu/chi mặc định cho người dùng mới đăng ký
export async function taoDanhMucMacDinhChoNguoiDung(maNguoiDung, ketNoi = null) {
  const thucThi = ketNoi ? (sql, params) => ketNoi.query(sql, params) : (sql, params) => truyVan(sql, params);

  const danhMucMacDinh = [
    { ten: 'Lương tháng', loai: 'income', bieuTuong: 'briefcase', mau: '#16A34A' },
    { ten: 'Thưởng & Phụ cấp', loai: 'income', bieuTuong: 'gift', mau: '#0D9488' },
    { ten: 'Đầu tư & Lãi suất', loai: 'income', bieuTuong: 'trending-up', mau: '#0284C7' },
    { ten: 'Thu nhập khác', loai: 'income', bieuTuong: 'plus-circle', mau: '#65A30D' },
    { ten: 'Ăn uống', loai: 'expense', bieuTuong: 'utensils', mau: '#EA580C' },
    { ten: 'Di chuyển', loai: 'expense', bieuTuong: 'car', mau: '#2563EB' },
    { ten: 'Hóa đơn & Tiện ích', loai: 'expense', bieuTuong: 'zap', mau: '#D97706' },
    { ten: 'Nhà ở & Sinh hoạt', loai: 'expense', bieuTuong: 'home', mau: '#0F766E' },
    { ten: 'Mua sắm', loai: 'expense', bieuTuong: 'shopping-bag', mau: '#DB2777' },
    { ten: 'Giải trí & Du lịch', loai: 'expense', bieuTuong: 'film', mau: '#7C3AED' },
    { ten: 'Giáo dục & Sách', loai: 'expense', bieuTuong: 'book-open', mau: '#0891B2' },
    { ten: 'Sức khỏe', loai: 'expense', bieuTuong: 'heart', mau: '#DC2626' },
    { ten: 'Quà tặng & Cho đi', loai: 'expense', bieuTuong: 'heart-handshake', mau: '#E11D48' },
  ];

  for (const dm of danhMucMacDinh) {
    await thucThi(
      `INSERT INTO danh_muc (ma_nguoi_dung, ten_danh_muc, loai_danh_muc, bieu_tuong, mau_sac, la_mac_dinh)
       VALUES (?, ?, ?, ?, ?, 1)`,
      [maNguoiDung, dm.ten, dm.loai, dm.bieuTuong, dm.mau]
    );
  }
}

// Tạo các mẫu ghi nhanh giao dịch mặc định (Cà phê sáng, Cơm trưa, Đổ xăng)
export async function taoMauGhiNhanhMacDinh(maNguoiDung, ketNoi = null) {
  const chaySql = async (sql, params) => {
    if (ketNoi) {
      const [rows] = await ketNoi.query(sql, params);
      return rows;
    }
    return truyVan(sql, params);
  };

  const demMau = await chaySql(`SELECT COUNT(*) AS so_luong FROM mau_giao_dich WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  if (demMau[0].so_luong > 0) return;

  const danhSachVi = await chaySql(`SELECT id, loai_vi FROM vi_tien WHERE ma_nguoi_dung = ? ORDER BY id ASC`, [maNguoiDung]);
  if (danhSachVi.length === 0) return;

  const viTienMat = danhSachVi.find((v) => v.loai_vi === 'cash')?.id ?? danhSachVi[0].id;
  const viDienTu = danhSachVi.find((v) => v.loai_vi === 'ewallet')?.id ?? danhSachVi[0].id;

  const danhMucChi = await chaySql(
    `SELECT id, ten_danh_muc FROM danh_muc WHERE ma_nguoi_dung = ? AND loai_danh_muc = 'expense'`,
    [maNguoiDung]
  );
  const banDoDanhMuc = new Map(danhMucChi.map((c) => [c.ten_danh_muc, c.id]));

  const dmAnUong = banDoDanhMuc.get('Ăn uống');
  const dmDiChuyen = banDoDanhMuc.get('Di chuyển');

  if (dmAnUong) {
    await chaySql(
      `INSERT INTO mau_giao_dich (ma_nguoi_dung, ten_mau, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ghi_chu)
       VALUES (?, 'Cà phê sáng', ?, ?, 'expense', 25000, 'Cà phê sáng')`,
      [maNguoiDung, viTienMat, dmAnUong]
    );
    await chaySql(
      `INSERT INTO mau_giao_dich (ma_nguoi_dung, ten_mau, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ghi_chu)
       VALUES (?, 'Cơm trưa văn phòng', ?, ?, 'expense', 40000, 'Cơm trưa')`,
      [maNguoiDung, viTienMat, dmAnUong]
    );
  }
  if (dmDiChuyen) {
    await chaySql(
      `INSERT INTO mau_giao_dich (ma_nguoi_dung, ten_mau, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ghi_chu)
       VALUES (?, 'Đổ xăng xe máy', ?, ?, 'expense', 50000, 'Đổ xăng định kỳ')`,
      [maNguoiDung, viDienTu, dmDiChuyen]
    );
  }
}

// Nạp bộ thử thách tiết kiệm và huy hiệu thành tích hệ thống (chỉ chạy 1 lần khi bảng trống)
export async function napThuThachVaHuyHieuHeThong() {
  const demHuyHieu = await truyVan(`SELECT COUNT(*) AS so_luong FROM huy_hieu`);
  if (demHuyHieu[0].so_luong > 0) return;

  const chenHuyHieu = async (ten, moTa, bieuTuong, tieuChi) => {
    const kq = await truyVan(
      `INSERT INTO huy_hieu (ten_huy_hieu, mo_ta, bieu_tuong, loai_tieu_chi) VALUES (?, ?, ?, ?)`,
      [ten, moTa, bieuTuong, tieuChi]
    );
    return kq.insertId;
  };

  const hh1 = await chenHuyHieu(
    'Người Ghi Chép Kỷ Luật',
    'Ghi nhận giao dịch trong ít nhất 7 ngày khác nhau.',
    'calendar-check',
    'transaction_streak'
  );
  const hh2 = await chenHuyHieu(
    'Chiến Binh Tích Lũy',
    'Tích lũy thành công từ 3.000.000 VNĐ vào mục tiêu tiết kiệm.',
    'piggy-bank',
    'saving_amount'
  );
  const hh3 = await chenHuyHieu(
    'Ngày Không Chi Tiêu',
    'Hoàn thành 5 ngày không phát sinh giao dịch chi tiêu.',
    'shield-check',
    'no_spend_days'
  );
  const hh4 = await chenHuyHieu(
    'Bậc Thầy Ngân Sách',
    'Duy trì mọi ngân sách trong hạn mức suốt 14 ngày.',
    'target',
    'budget_compliance'
  );

  const dsThuThach = [
    [
      'Thử thách 7 ngày ghi chép đều đặn',
      'Ghi nhận ít nhất 1 giao dịch thu hoặc chi trong 7 ngày khác nhau trong vòng 14 ngày.',
      'transaction_streak',
      7,
      14,
      hh1,
    ],
    [
      'Tích lũy 3 triệu trong 30 ngày',
      'Nộp tích lũy tổng cộng từ 3.000.000 VNĐ vào các mục tiêu tiết kiệm trong 30 ngày.',
      'saving_amount',
      3000000,
      30,
      hh2,
    ],
    [
      '5 ngày không chi tiêu',
      'Rèn luyện thói quen tối giản với 5 ngày hoàn toàn không phát sinh khoản chi trong vòng 15 ngày.',
      'no_spend_days',
      5,
      15,
      hh3,
    ],
    [
      '14 ngày giữ vững kỷ luật ngân sách',
      'Không để bất kỳ danh mục ngân sách nào vượt quá 100% hạn mức trong 14 ngày liên tiếp.',
      'budget_compliance',
      14,
      14,
      hh4,
    ],
  ];

  for (const tt of dsThuThach) {
    await truyVan(
      `INSERT INTO thu_thach (ten_thu_thach, mo_ta, loai_quy_tac, gia_tri_muc_tieu, so_ngay_thuc_hien, ma_huy_hieu)
       VALUES (?, ?, ?, ?, ?, ?)`,
      tt
    );
  }
}

function ngayTheoThang(homNay, soThangLui, ngayTrongThang) {
  const [nam, thang, ngayHienTai] = homNay.split('-').map(Number);
  const moc = new Date(Date.UTC(nam, thang - 1 - soThangLui, 1));
  const namMoc = moc.getUTCFullYear();
  const thangMoc = moc.getUTCMonth();
  const soNgayTrongThang = new Date(Date.UTC(namMoc, thangMoc + 1, 0)).getUTCDate();
  const gioiHan = soThangLui === 0 ? Math.max(1, ngayHienTai) : soNgayTrongThang;
  const ngayAnToan = Math.min(Math.max(1, ngayTrongThang), Math.max(1, gioiHan));
  return new Date(Date.UTC(namMoc, thangMoc, ngayAnToan)).toISOString().slice(0, 10);
}

function dinhDangThang(homNay, soThangLui) {
  const [nam, thang] = homNay.split('-').map(Number);
  const moc = new Date(Date.UTC(nam, thang - 1 - soThangLui, 1));
  const mm = String(moc.getUTCMonth() + 1).padStart(2, '0');
  return `${mm}/${moc.getUTCFullYear()}`;
}

async function damBaoDanhMucTuyChinh(maNguoiDung, ten, loai, bieuTuong, mau, ketNoi) {
  const [tonTai] = await ketNoi.query(
    `SELECT id FROM danh_muc WHERE ma_nguoi_dung = ? AND ten_danh_muc = ? AND loai_danh_muc = ? LIMIT 1`,
    [maNguoiDung, ten, loai]
  );
  if (tonTai.length > 0) return tonTai[0].id;
  const [kq] = await ketNoi.query(
    `INSERT INTO danh_muc (ma_nguoi_dung, ten_danh_muc, loai_danh_muc, bieu_tuong, mau_sac, la_mac_dinh)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [maNguoiDung, ten, loai, bieuTuong, mau]
  );
  return kq.insertId;
}

async function chenGiaoDich(ketNoi, maNguoiDung, maVi, maDanhMuc, loai, soTien, ngay, ghiChu) {
  await ketNoi.query(
    `INSERT INTO giao_dich (ma_nguoi_dung, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ngay_giao_dich, ghi_chu)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [maNguoiDung, maVi, maDanhMuc, loai, soTien, ngay, ghiChu]
  );
  const bienDong = loai === 'income' ? soTien : -soTien;
  await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [bienDong, maVi]);
}

async function chenChuyenTien(ketNoi, maNguoiDung, maViNguon, maViDich, soTien, ngay, ghiChu) {
  await ketNoi.query(
    `INSERT INTO chuyen_tien_vi (ma_nguoi_dung, ma_vi_nguon, ma_vi_dich, so_tien, ngay_chuyen, ghi_chu)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [maNguoiDung, maViNguon, maViDich, soTien, ngay, ghiChu]
  );
  await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai - ? WHERE id = ?`, [soTien, maViNguon]);
  await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [soTien, maViDich]);
}

// Chia một tổng tiền thành nhiều phần theo tỷ lệ, phần cuối hấp thụ sai số làm tròn.
function chiaTien(tongTien, tyLe) {
  const tong = Math.round(Number(tongTien) || 0);
  const cacPhan = tyLe.map((tl) => Math.round(tong * tl));
  const chenhLech = tong - cacPhan.reduce((tongPhan, phan) => tongPhan + phan, 0);
  cacPhan[cacPhan.length - 1] += chenhLech;
  return cacPhan;
}

// Cấu hình 5 tháng lịch sử (lui = 5 ... 1). Tháng gần nhất cố ý chi cao để biểu đồ có biến động.
const CAU_HINH_THANG_LICH_SU = [
  { anUong: 920000, diChuyen: 280000, hoaDon: 420000, muaSam: 380000, giaiTri: 180000, sucKhoe: 0, thuCung: 100000, quaTang: 0, thuong: 0, dauTu: 60000 },
  { anUong: 980000, diChuyen: 300000, hoaDon: 440000, muaSam: 450000, giaiTri: 220000, sucKhoe: 150000, thuCung: 120000, quaTang: 100000, thuong: 300000, dauTu: 0 },
  { anUong: 1050000, diChuyen: 320000, hoaDon: 460000, muaSam: 520000, giaiTri: 260000, sucKhoe: 0, thuCung: 120000, quaTang: 0, thuong: 0, dauTu: 0 },
  { anUong: 1120000, diChuyen: 340000, hoaDon: 470000, muaSam: 650000, giaiTri: 300000, sucKhoe: 220000, thuCung: 130000, quaTang: 150000, thuong: 400000, dauTu: 0 },
  { anUong: 1350000, diChuyen: 420000, hoaDon: 520000, muaSam: 1150000, giaiTri: 650000, sucKhoe: 380000, thuCung: 150000, quaTang: 250000, thuong: 0, dauTu: 0 },
];

// Tháng hiện tại được canh để 5 ngân sách lần lượt đạt 80% / 120% / 100% / 40% / 60%.
const CAU_HINH_THANG_HIEN_TAI = {
  anUong: 800000,
  diChuyen: 160000,
  hoaDon: 450000,
  muaSam: 600000,
  giaiTri: 180000,
  sucKhoe: 90000,
  thuCung: 120000,
  quaTang: 0,
  thuong: 500000,
  dauTu: 0,
};

// Sinh danh sách giao dịch của một tháng (15-19 giao dịch) theo cấu hình cho trước.
function taoKeHoachThang(homNay, soThangLui, cauHinh) {
  const nhan = dinhDangThang(homNay, soThangLui);
  const ngay = (ngayTrongThang) => ngayTheoThang(homNay, soThangLui, ngayTrongThang);
  const ds = [];

  const them = (loai, danhMuc, vi, soTien, ngayTrongThang, ghiChu) => {
    const soTienLamTron = Math.round(Number(soTien) || 0);
    if (soTienLamTron <= 0) return;
    ds.push({ loai, danhMuc, vi, soTien: soTienLamTron, ngay: ngay(ngayTrongThang), ghiChu });
  };

  // Thu nhập
  them('income', 'Lương tháng', 'ngan_hang', 4500000, 5, `Lương tháng ${nhan}`);
  them('income', 'Thưởng & Phụ cấp', 'ngan_hang', cauHinh.thuong, 12, `Phụ cấp/thưởng tháng ${nhan}`);
  them('income', 'Đầu tư & Lãi suất', 'ngan_hang', cauHinh.dauTu, 20, `Lãi tiết kiệm tháng ${nhan}`);

  // Chi cố định
  them('expense', 'Nhà ở & Sinh hoạt', 'ngan_hang', 1500000, 6, `Tiền thuê phòng tháng ${nhan}`);
  them('expense', 'Hóa đơn & Tiện ích', 'ngan_hang', cauHinh.hoaDon, 8, `Điện, nước, Internet tháng ${nhan}`);

  // Ăn uống: 5 giao dịch nhỏ để bảng giao dịch trông tự nhiên
  const [an1, an2, an3, an4, an5] = chiaTien(cauHinh.anUong, [0.3, 0.15, 0.1, 0.25, 0.2]);
  them('expense', 'Ăn uống', 'tien_mat', an1, 3, `Đi chợ thực phẩm ${nhan}`);
  them('expense', 'Ăn uống', 'tien_mat', an2, 7, `Cơm trưa văn phòng ${nhan}`);
  them('expense', 'Ăn uống', 'tien_mat', an3, 11, `Cà phê & bánh ${nhan}`);
  them('expense', 'Ăn uống', 'tien_mat', an4, 17, `Ăn tối cuối tuần ${nhan}`);
  them('expense', 'Ăn uống', 'tien_mat', an5, 24, `Siêu thị cuối tháng ${nhan}`);

  // Di chuyển
  const [dc1, dc2] = chiaTien(cauHinh.diChuyen, [0.6, 0.4]);
  them('expense', 'Di chuyển', 'vi_dien_tu', dc1, 10, `Đổ xăng xe máy ${nhan}`);
  them('expense', 'Di chuyển', 'vi_dien_tu', dc2, 18, `Gửi xe & xe công nghệ ${nhan}`);

  // Mua sắm
  const [ms1, ms2] = chiaTien(cauHinh.muaSam, [0.7, 0.3]);
  them('expense', 'Mua sắm', 'ngan_hang', ms1, 14, `Mua sắm cá nhân ${nhan}`);
  them('expense', 'Mua sắm', 'ngan_hang', ms2, 24, `Đồ dùng gia đình ${nhan}`);

  // Giải trí
  const [gt1, gt2] = chiaTien(cauHinh.giaiTri, [0.6, 0.4]);
  them('expense', 'Giải trí & Du lịch', 'vi_dien_tu', gt1, 19, `Xem phim/cà phê cuối tuần ${nhan}`);
  them('expense', 'Giải trí & Du lịch', 'vi_dien_tu', gt2, 26, `Game & giải trí online ${nhan}`);

  // Các khoản không thường xuyên
  them('expense', 'Sức khỏe', 'tien_mat', cauHinh.sucKhoe, 21, `Khám/mua thuốc ${nhan}`);
  them('expense', 'Chăm sóc thú cưng', 'tien_mat', cauHinh.thuCung, 9, `Thức ăn & phụ kiện thú cưng ${nhan}`);
  them('expense', 'Quà tặng & Cho đi', 'tien_mat', cauHinh.quaTang, 28, `Quà tặng sinh nhật ${nhan}`);

  return ds;
}

// Nạp dữ liệu giao dịch, nguồn tiền, ngân sách, tiết kiệm, vay nợ mẫu cho tài khoản demo
async function napDuLieuMauChoTaiKhoan(maNguoiDung, ketNoi) {
  const homNay = layNgayHomNayVN();
  const khoangThang = layKhoangKyLuongVN(1, homNay);

  // Nhân viên văn phòng nhận lương ngày 5 hằng tháng
  await ketNoi.query(`UPDATE nguoi_dung SET ngay_chot_luong = 5 WHERE id = ?`, [maNguoiDung]);

  const [danhMuc] = await ketNoi.query(`SELECT id, ten_danh_muc FROM danh_muc WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  const banDoDanhMuc = new Map(danhMuc.map((c) => [c.ten_danh_muc, c.id]));

  // Danh mục tự tạo (phủ tính năng "danh mục của tôi")
  const maDmThuCung = await damBaoDanhMucTuyChinh(maNguoiDung, 'Chăm sóc thú cưng', 'expense', 'heart', '#F97316', ketNoi);
  banDoDanhMuc.set('Chăm sóc thú cưng', maDmThuCung);

  const dm = (ten) => banDoDanhMuc.get(ten);

  const chenVi = async (ten, loai, soDu, moTa) => {
    const [kq] = await ketNoi.query(
      `INSERT INTO vi_tien (ma_nguoi_dung, ten_vi, loai_vi, so_du_ban_dau, so_du_hien_tai, mo_ta)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [maNguoiDung, ten, loai, soDu, soDu, moTa]
    );
    return kq.insertId;
  };

  const viTienMat = await chenVi('Tiền mặt', 'cash', 2000000, 'Chi tiêu ăn uống và đi lại hằng ngày');
  const viNganHang = await chenVi('Tài khoản Vietcombank', 'bank', 12000000, 'Tài khoản nhận lương và thanh toán hóa đơn');
  const viMoMo = await chenVi('MoMo', 'ewallet', 5000000, 'Thanh toán dịch vụ và mua sắm online');
  const banDoVi = { tien_mat: viTienMat, ngan_hang: viNganHang, vi_dien_tu: viMoMo };

  // 5 tháng lịch sử + tháng hiện tại, tính lùi từ hôm nay để biểu đồ luôn "mới".
  for (let lui = 5; lui >= 1; lui--) {
    const cauHinh = CAU_HINH_THANG_LICH_SU[5 - lui];
    const nhan = dinhDangThang(homNay, lui);
    await chenChuyenTien(
      ketNoi,
      maNguoiDung,
      viNganHang,
      viTienMat,
      1600000,
      ngayTheoThang(homNay, lui, 2),
      `Rút tiền mặt chi tiêu tháng ${nhan}`
    );
    for (const gd of taoKeHoachThang(homNay, lui, cauHinh)) {
      await chenGiaoDich(ketNoi, maNguoiDung, banDoVi[gd.vi], dm(gd.danhMuc), gd.loai, gd.soTien, gd.ngay, gd.ghiChu);
    }
  }

  // Tháng hiện tại: dữ liệu được canh đúng kịch bản cảnh báo/vượt ngân sách.
  const nhanHienTai = dinhDangThang(homNay, 0);
  await chenChuyenTien(
    ketNoi,
    maNguoiDung,
    viNganHang,
    viTienMat,
    1600000,
    ngayTheoThang(homNay, 0, 2),
    `Rút tiền mặt chi tiêu tháng ${nhanHienTai}`
  );
  await chenChuyenTien(ketNoi, maNguoiDung, viNganHang, viTienMat, 500000, congTruNgayVN(-1, homNay), 'Rút ATM 500.000đ dự phòng');
  for (const gd of taoKeHoachThang(homNay, 0, CAU_HINH_THANG_HIEN_TAI)) {
    await chenGiaoDich(ketNoi, maNguoiDung, banDoVi[gd.vi], dm(gd.danhMuc), gd.loai, gd.soTien, gd.ngay, gd.ghiChu);
  }

  await taoMauGhiNhanhMacDinh(maNguoiDung, ketNoi);

  // 5 ngân sách tháng hiện tại: 80% (cảnh báo), 120% (vượt), 100% (cố định), 40%, 60%
  const nganSachMau = [
    ['Nhà ở & Sinh hoạt', 1500000, 80, 'fixed'],
    ['Ăn uống', 1000000, 80, 'variable'],
    ['Mua sắm', 500000, 80, 'variable'],
    ['Di chuyển', 400000, 80, 'variable'],
    ['Giải trí & Du lịch', 300000, 80, 'variable'],
  ];
  for (const [tenDm, hanMuc, nguong, tinhChat] of nganSachMau) {
    const maDm = dm(tenDm);
    if (!maDm) continue;
    await ketNoi.query(
      `INSERT INTO ngan_sach (ma_nguoi_dung, ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc, nguong_canh_bao, tinh_chat)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [maNguoiDung, maDm, hanMuc, khoangThang.ngay_bat_dau, khoangThang.ngay_ket_thuc, nguong, tinhChat]
    );
  }

  // Mục tiêu tiết kiệm: đang thực hiện (có lịch sử đóng góp) + đã hoàn thành + đã hủy
  const [kqMucTieu1] = await ketNoi.query(
    `INSERT INTO muc_tieu_tiet_kiem (ma_nguoi_dung, ma_vi, ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, trang_thai)
     VALUES (?, ?, 'Quỹ dự phòng khẩn cấp', 10000000, 4500000, ?, 'in_progress')`,
    [maNguoiDung, viNganHang, congTruNgayVN(120, homNay)]
  );
  for (const [soTien, soNgay, ghiChu] of [
    [1500000, -65, 'Trích quỹ từ lương tháng đầu tiên'],
    [1000000, -35, 'Trích quỹ tháng trước'],
    [1500000, -20, 'Thưởng dự án chuyển vào quỹ'],
    [500000, -2, 'Trích quỹ lương tháng này'],
  ]) {
    await ketNoi.query(
      `INSERT INTO dong_gop_tiet_kiem (ma_nguoi_dung, ma_muc_tieu, ma_vi, so_tien, ngay_dong_gop, ghi_chu)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [maNguoiDung, kqMucTieu1.insertId, viNganHang, soTien, congTruNgayVN(soNgay, homNay), ghiChu]
    );
  }

  const [kqMucTieu2] = await ketNoi.query(
    `INSERT INTO muc_tieu_tiet_kiem (ma_nguoi_dung, ma_vi, ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, trang_thai)
     VALUES (?, ?, 'Mua laptop làm việc', 12000000, 12000000, ?, 'completed')`,
    [maNguoiDung, viNganHang, congTruNgayVN(-10, homNay)]
  );
  await ketNoi.query(
    `INSERT INTO dong_gop_tiet_kiem (ma_nguoi_dung, ma_muc_tieu, ma_vi, so_tien, ngay_dong_gop, ghi_chu)
     VALUES (?, ?, ?, 12000000, ?, 'Hoàn thành mục tiêu mua laptop')`,
    [maNguoiDung, kqMucTieu2.insertId, viNganHang, congTruNgayVN(-12, homNay)]
  );

  const [kqMucTieu3] = await ketNoi.query(
    `INSERT INTO muc_tieu_tiet_kiem (ma_nguoi_dung, ma_vi, ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, trang_thai)
     VALUES (?, ?, 'Du lịch Đà Nẵng (tạm hoãn)', 8000000, 1200000, ?, 'cancelled')`,
    [maNguoiDung, viNganHang, congTruNgayVN(60, homNay)]
  );
  await ketNoi.query(
    `INSERT INTO dong_gop_tiet_kiem (ma_nguoi_dung, ma_muc_tieu, ma_vi, so_tien, ngay_dong_gop, ghi_chu)
     VALUES (?, ?, ?, 1200000, ?, 'Đã nộp trước khi tạm hoãn kế hoạch')`,
    [maNguoiDung, kqMucTieu3.insertId, viNganHang, congTruNgayVN(-50, homNay)]
  );

  // Vay/nợ: cho vay trả một phần, đi vay sắp đến hạn, đi vay quá hạn, đã trả xong
  const [kqKhoanVay1] = await ketNoi.query(
    `INSERT INTO khoan_vay_no (ma_nguoi_dung, ma_vi, loai_khoan, ten_doi_tuong, tong_tien, da_thanh_toan, ngay_bat_dau, han_thanh_toan, trang_thai, ghi_chu)
     VALUES (?, ?, 'lend', 'Trần Quốc Bảo', 1500000, 500000, ?, ?, 'partial', 'Cho mượn đóng học phí')`,
    [maNguoiDung, viNganHang, congTruNgayVN(-20, homNay), congTruNgayVN(15, homNay)]
  );
  await ketNoi.query(
    `INSERT INTO thanh_toan_vay_no (ma_khoan_vay_no, ma_vi, so_tien, ngay_thanh_toan, ghi_chu)
     VALUES (?, ?, 500000, ?, 'Trả đợt 1 qua chuyển khoản')`,
    [kqKhoanVay1.insertId, viNganHang, congTruNgayVN(-5, homNay)]
  );

  await ketNoi.query(
    `INSERT INTO khoan_vay_no (ma_nguoi_dung, ma_vi, loai_khoan, ten_doi_tuong, tong_tien, da_thanh_toan, ngay_bat_dau, han_thanh_toan, trang_thai, ghi_chu)
     VALUES (?, ?, 'borrow', 'Lê Hoàng Nam', 2000000, 0, ?, ?, 'unpaid', 'Mượn tạm đóng tiền nhà (sắp đến hạn)')`,
    [maNguoiDung, viNganHang, congTruNgayVN(-10, homNay), congTruNgayVN(3, homNay)]
  );

  await ketNoi.query(
    `INSERT INTO khoan_vay_no (ma_nguoi_dung, ma_vi, loai_khoan, ten_doi_tuong, tong_tien, da_thanh_toan, ngay_bat_dau, han_thanh_toan, trang_thai, ghi_chu)
     VALUES (?, ?, 'borrow', 'Nguyễn Thu Trang', 1200000, 0, ?, ?, 'unpaid', 'Mượn mua điện thoại (đã quá hạn)')`,
    [maNguoiDung, viNganHang, congTruNgayVN(-45, homNay), congTruNgayVN(-3, homNay)]
  );

  const [kqKhoanVay4] = await ketNoi.query(
    `INSERT INTO khoan_vay_no (ma_nguoi_dung, ma_vi, loai_khoan, ten_doi_tuong, tong_tien, da_thanh_toan, ngay_bat_dau, han_thanh_toan, trang_thai, ghi_chu)
     VALUES (?, ?, 'borrow', 'Phạm Thu Hà', 800000, 800000, ?, ?, 'paid', 'Đã trả xong tiền mượn mua sách')`,
    [maNguoiDung, viTienMat, congTruNgayVN(-40, homNay), congTruNgayVN(-10, homNay)]
  );
  await ketNoi.query(
    `INSERT INTO thanh_toan_vay_no (ma_khoan_vay_no, ma_vi, so_tien, ngay_thanh_toan, ghi_chu)
     VALUES (?, ?, 800000, ?, 'Trả đủ bằng tiền mặt')`,
    [kqKhoanVay4.insertId, viTienMat, congTruNgayVN(-10, homNay)]
  );

  // Thử thách: 1 đang tham gia (~60%), 1 đã hoàn thành (được huy hiệu), 1 thất bại
  const [dsThuThach] = await ketNoi.query(`SELECT id, so_ngay_thuc_hien, ma_huy_hieu FROM thu_thach ORDER BY id ASC`);
  if (dsThuThach.length > 0) {
    const tt1 = dsThuThach[0];
    await ketNoi.query(
      `INSERT INTO tham_gia_thu_thach (ma_nguoi_dung, ma_thu_thach, ngay_bat_dau, ngay_ket_thuc, tien_do_hien_tai, trang_thai)
       VALUES (?, ?, ?, ?, 4, 'active')`,
      [maNguoiDung, tt1.id, congTruNgayVN(-3, homNay), congTruNgayVN(tt1.so_ngay_thuc_hien - 3, homNay)]
    );
  }
  if (dsThuThach.length > 1) {
    const tt2 = dsThuThach[1];
    await ketNoi.query(
      `INSERT INTO tham_gia_thu_thach (ma_nguoi_dung, ma_thu_thach, ngay_bat_dau, ngay_ket_thuc, tien_do_hien_tai, trang_thai)
       VALUES (?, ?, ?, ?, ?, 'completed')`,
      [maNguoiDung, tt2.id, congTruNgayVN(-30, homNay), congTruNgayVN(-1, homNay), 3000000]
    );
    if (tt2.ma_huy_hieu) {
      await ketNoi.query(`INSERT IGNORE INTO huy_hieu_nguoi_dung (ma_nguoi_dung, ma_huy_hieu) VALUES (?, ?)`, [
        maNguoiDung,
        tt2.ma_huy_hieu,
      ]);
    }
  }
  if (dsThuThach.length > 2) {
    const tt3 = dsThuThach[2];
    await ketNoi.query(
      `INSERT INTO tham_gia_thu_thach (ma_nguoi_dung, ma_thu_thach, ngay_bat_dau, ngay_ket_thuc, tien_do_hien_tai, trang_thai)
       VALUES (?, ?, ?, ?, 2, 'failed')`,
      [maNguoiDung, tt3.id, congTruNgayVN(-20, homNay), congTruNgayVN(-5, homNay)]
    );
  }
}

function layEmailQuanTri() {
  return (
    (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)[0] || null
  );
}

// Tạo tài khoản phụ bị khóa + tài khoản admin + cấp Pro thủ công kèm nhật ký quản trị.
async function napNhatKyQuanTriDemo(maNguoiDungDemo, ketNoi, { datLai = false } = {}) {
  const [tonTaiPhu] = await ketNoi.query(`SELECT id FROM nguoi_dung WHERE email = ? LIMIT 1`, [EMAIL_PHU]);
  if (!tonTaiPhu[0]) {
    await ketNoi.query(`INSERT INTO nguoi_dung (ho_ten, email, mat_khau_ma_hoa, bi_khoa) VALUES (?, ?, ?, 1)`, [
      TEN_PHU,
      EMAIL_PHU,
      maHoaMatKhau(MAT_KHAU_PHU),
    ]);
    console.log(`[seed] Đã tạo tài khoản phụ bị khóa ${EMAIL_PHU} / ${MAT_KHAU_PHU}.`);
  }

  const emailQuanTri = layEmailQuanTri();
  if (!emailQuanTri) {
    console.log('[seed] Chưa cấu hình ADMIN_EMAILS nên bỏ qua nhật ký quản trị demo.');
    return;
  }

  const [tonTaiQuanTri] = await ketNoi.query(`SELECT id FROM nguoi_dung WHERE email = ? LIMIT 1`, [emailQuanTri]);
  let maQuanTri = tonTaiQuanTri[0]?.id;
  if (!maQuanTri) {
    const [kq] = await ketNoi.query(
      `INSERT INTO nguoi_dung (ho_ten, email, mat_khau_ma_hoa, vai_tro) VALUES (?, ?, ?, 'admin')`,
      [TEN_QUAN_TRI, emailQuanTri, maHoaMatKhau(MAT_KHAU_QUAN_TRI)]
    );
    maQuanTri = kq.insertId;
    console.log(`[seed] Đã tạo tài khoản quản trị ${emailQuanTri} / ${MAT_KHAU_QUAN_TRI}.`);
  } else {
    // Đảm bảo tài khoản admin của bộ dữ liệu demo có cột vai_tro đúng.
    await ketNoi.query(`UPDATE nguoi_dung SET vai_tro = 'admin' WHERE id = ?`, [maQuanTri]);
  }

  if (datLai) {
    await ketNoi.query(`DELETE FROM nhat_ky_quan_tri_goi WHERE ma_nguoi_dung = ?`, [maNguoiDungDemo]);
  }

  const [demNhatKy] = await ketNoi.query(`SELECT COUNT(*) AS so_luong FROM nhat_ky_quan_tri_goi WHERE ma_nguoi_dung = ?`, [
    maNguoiDungDemo,
  ]);
  if (demNhatKy[0].so_luong > 0) return;

  const [truocKhiCap] = await ketNoi.query(`SELECT goi_dich_vu, ngay_het_han_goi FROM nguoi_dung WHERE id = ?`, [
    maNguoiDungDemo,
  ]);
  await ketNoi.query(
    `UPDATE nguoi_dung
     SET goi_dich_vu = 'pro_monthly', nguon_goi_dich_vu = 'admin',
         ngay_het_han_goi = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 30 DAY), ngay_het_han_quang_cao = NULL
     WHERE id = ?`,
    [maNguoiDungDemo]
  );
  const [sauKhiCap] = await ketNoi.query(`SELECT ngay_het_han_goi FROM nguoi_dung WHERE id = ?`, [maNguoiDungDemo]);
  await ketNoi.query(
    `INSERT INTO nhat_ky_quan_tri_goi (ma_quan_tri, ma_nguoi_dung, goi_cu, goi_moi, han_cu, han_moi, ly_do)
     VALUES (?, ?, ?, 'pro_monthly', ?, ?, 'Cấp gói Pro demo để trình bày tính năng nâng cấp và quản trị')`,
    [maQuanTri, maNguoiDungDemo, truocKhiCap[0]?.goi_dich_vu ?? 'free', truocKhiCap[0]?.ngay_het_han_goi ?? null, sauKhiCap[0]?.ngay_het_han_goi ?? null]
  );
}

// Xóa dữ liệu demo cũ của một tài khoản (chỉ dùng khi chạy seed với cờ --reset).
async function xoaDuLieuDemoCuaNguoiDung(ketNoi, maNguoiDung) {
  await ketNoi.query(
    `DELETE FROM thanh_toan_vay_no WHERE ma_khoan_vay_no IN (SELECT id FROM khoan_vay_no WHERE ma_nguoi_dung = ?)`,
    [maNguoiDung]
  );
  await ketNoi.query(`DELETE FROM khoan_vay_no WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM dong_gop_tiet_kiem WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM muc_tieu_tiet_kiem WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM huy_hieu_nguoi_dung WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM tham_gia_thu_thach WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM ngan_sach WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM mau_giao_dich WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM chuyen_tien_vi WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM giao_dich WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM vi_tien WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM danh_muc WHERE ma_nguoi_dung = ? AND la_mac_dinh = 0`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM don_hang_goi_pro WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  await ketNoi.query(`DELETE FROM lich_su_quang_cao WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
}

// Nạp dữ liệu demo cho MỘT tài khoản. Mặc định idempotent: chỉ nạp khi tài khoản chưa có dữ liệu.
export async function napDuLieuDemoChoTaiKhoan(ketNoi, nguoiDung, { datLai = false } = {}) {
  const maNguoiDung = nguoiDung.id;
  if (datLai) await xoaDuLieuDemoCuaNguoiDung(ketNoi, maNguoiDung);

  const [demVi] = await ketNoi.query(`SELECT COUNT(*) AS so_luong FROM vi_tien WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  const [demGd] = await ketNoi.query(`SELECT COUNT(*) AS so_luong FROM giao_dich WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  if (!datLai && (demVi[0].so_luong > 0 || demGd[0].so_luong > 0)) {
    return { daNap: false, lyDo: 'tai_khoan_da_co_du_lieu' };
  }

  const [demDm] = await ketNoi.query(`SELECT COUNT(*) AS so_luong FROM danh_muc WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  if (demDm[0].so_luong === 0) {
    await taoDanhMucMacDinhChoNguoiDung(maNguoiDung, ketNoi);
  }
  await napDuLieuMauChoTaiKhoan(maNguoiDung, ketNoi);
  return { daNap: true };
}

// Tạo tài khoản demo (demo@taichinh.vn / Demo@123). An toàn khi DB đã có dữ liệu:
// - Không làm gì nếu tài khoản demo đã tồn tại (chỉ nạp thêm dữ liệu nếu tài khoản demo còn trống).
// - Chỉ tự tạo mới khi CẢ bảng nguoi_dung trống (local/dev lần đầu).
export async function taoTaiKhoanMauNeuTrong() {
  const emailChuan = EMAIL_DEMO.toLowerCase();
  const [tonTai] = await truyVan(`SELECT id FROM nguoi_dung WHERE email = ? LIMIT 1`, [emailChuan]);
  if (tonTai.length > 0) {
    // Tài khoản demo đã có (production hoặc đã tạo trước đó): chỉ nạp dữ liệu nếu còn trống
    const maNguoiDung = tonTai[0].id;
    await thucThiTrongGiaoTac(async (ketNoi) => {
      const ketQua = await napDuLieuDemoChoTaiKhoan(ketNoi, { id: maNguoiDung });
      if (ketQua.daNap) {
        await napNhatKyQuanTriDemo(maNguoiDung, ketNoi);
        console.log(`[seed] Đã nạp dữ liệu demo cho tài khoản ${EMAIL_DEMO} (id=${maNguoiDung}).`);
      }
    });
    return;
  }

  const demNguoiDung = await truyVan(`SELECT COUNT(*) AS so_luong FROM nguoi_dung`);
  if (demNguoiDung[0].so_luong > 0) {
    // DB production đã có tài khoản khác: KHÔNG tự tạo demo để tránh rác dữ liệu.
    console.log('[seed] DB đã có tài khoản, bỏ qua tạo tài khoản demo tự động. Dùng SEED_DEMO_EMAIL để nạp thủ công.');
    return;
  }

  const matKhauMaHoa = maHoaMatKhau(MAT_KHAU_DEMO);
  await thucThiTrongGiaoTac(async (ketNoi) => {
    const [kq] = await ketNoi.query(`INSERT INTO nguoi_dung (ho_ten, email, mat_khau_ma_hoa) VALUES (?, ?, ?)`, [
      TEN_DEMO,
      emailChuan,
      matKhauMaHoa,
    ]);
    const maNguoiDung = kq.insertId;
    await taoDanhMucMacDinhChoNguoiDung(maNguoiDung, ketNoi);
    await napDuLieuMauChoTaiKhoan(maNguoiDung, ketNoi);
    await napNhatKyQuanTriDemo(maNguoiDung, ketNoi);
    console.log(`[seed] Đã tạo tài khoản demo ${EMAIL_DEMO} / ${MAT_KHAU_DEMO} (id=${maNguoiDung}).`);
  });
}

// Nạp dữ liệu demo cho một tài khoản chỉ định (dùng cho script/manual).
// datLai = true sẽ xóa dữ liệu demo cũ của chính tài khoản đó rồi nạp lại (cờ --reset của script).
export async function napDuLieuDemoTheoEmail(email, { datLai = false } = {}) {
  const emailChuan = String(email || '').trim().toLowerCase();
  if (!emailChuan) throw new Error('Thiếu email tài khoản cần nạp dữ liệu demo.');
  let ds = await truyVan(`SELECT id, email FROM nguoi_dung WHERE email = ? LIMIT 1`, [emailChuan]);
  if (ds.length === 0) {
    // Chỉ tự tạo tài khoản demo chuẩn; các email khác phải đăng ký trước.
    if (emailChuan !== EMAIL_DEMO) throw new Error(`Không tìm thấy tài khoản: ${emailChuan}`);
    const kq = await truyVan(`INSERT INTO nguoi_dung (ho_ten, email, mat_khau_ma_hoa) VALUES (?, ?, ?)`, [
      TEN_DEMO,
      emailChuan,
      maHoaMatKhau(MAT_KHAU_DEMO),
    ]);
    ds = [{ id: kq.insertId, email: emailChuan }];
    console.log(`[seed] Đã tạo tài khoản demo ${emailChuan} / ${MAT_KHAU_DEMO}.`);
  }
  let daNap = false;
  await thucThiTrongGiaoTac(async (ketNoi) => {
    if (datLai && emailChuan === EMAIL_DEMO) {
      await ketNoi.query(
        `UPDATE nguoi_dung
         SET goi_dich_vu = 'free', nguon_goi_dich_vu = 'paid', ngay_het_han_goi = NULL, ngay_het_han_quang_cao = NULL
         WHERE id = ?`,
        [ds[0].id]
      );
      await ketNoi.query(`DELETE FROM nhat_ky_quan_tri_goi WHERE ma_nguoi_dung = ? OR ma_quan_tri = ?`, [ds[0].id, ds[0].id]);
    }
    const ketQua = await napDuLieuDemoChoTaiKhoan(ketNoi, ds[0], { datLai });
    daNap = ketQua.daNap;
    if (daNap && emailChuan === EMAIL_DEMO) {
      await napNhatKyQuanTriDemo(ds[0].id, ketNoi, { datLai });
    }
  });
  return { email: emailChuan, daNap, datLai };
}
