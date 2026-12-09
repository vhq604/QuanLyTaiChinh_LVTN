import { thucThiTrongGiaoTac, truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { maHoaMatKhau } from '../middleware/xacThucJwt.js';
import { congTruNgayVN, layKhoangKyLuongVN, layNgayHomNayVN } from '../utils/tienIchNgay.js';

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
      'Nạp tích lũy tổng cộng từ 3.000.000 VNĐ vào các mục tiêu tiết kiệm trong 30 ngày.',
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

// Nạp dữ liệu giao dịch, nguồn tiền, ngân sách, tiết kiệm, vay nợ mẫu cho tài khoản demo
async function napDuLieuMauChoTaiKhoan(maNguoiDung, ketNoi) {
  const [danhMuc] = await ketNoi.query(`SELECT id, ten_danh_muc FROM danh_muc WHERE ma_nguoi_dung = ?`, [maNguoiDung]);
  const banDoDanhMuc = new Map(danhMuc.map((c) => [c.ten_danh_muc, c.id]));

  const chenVi = async (ten, loai, soDu, moTa) => {
    const [kq] = await ketNoi.query(
      `INSERT INTO vi_tien (ma_nguoi_dung, ten_vi, loai_vi, so_du_ban_dau, so_du_hien_tai, mo_ta)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [maNguoiDung, ten, loai, soDu, soDu, moTa]
    );
    return kq.insertId;
  };

  const viTienMat = await chenVi('Tiền mặt', 'cash', 2500000, 'Chi tiêu ăn uống và đi lại hàng ngày');
  const viNganHang = await chenVi(
    'Tài khoản Vietcombank',
    'bank',
    3200000,
    'Tài khoản nhận lương 4,5 triệu và thanh toán hóa đơn'
  );
  const viMoMo = await chenVi('MoMo', 'ewallet', 2000000, 'Thanh toán dịch vụ và mua sắm online');

  const homNay = layNgayHomNayVN();
  const [nam, thang, ngayHienTai] = homNay.split('-').map(Number);
  const khoangThang = layKhoangKyLuongVN(1, homNay);
  const ngayThangTruoc = (ngay) => new Date(Date.UTC(nam, thang - 2, ngay)).toISOString().slice(0, 10);
  const ngayTrongThang = (ngay) => {
    const anToan = Math.min(Math.max(1, ngay), ngayHienTai);
    return new Date(Date.UTC(nam, thang - 1, anToan)).toISOString().slice(0, 10);
  };

  const giaoDichMau = [
    // Giao dịch tháng trước
    { vi: viNganHang, dm: 'Lương tháng', loai: 'income', soTien: 4500000, ngay: ngayThangTruoc(5), ghiChu: 'Lương tháng trước' },
    { vi: viNganHang, dm: 'Nhà ở & Sinh hoạt', loai: 'expense', soTien: 1500000, ngay: ngayThangTruoc(6), ghiChu: 'Tiền thuê phòng tháng trước' },
    { vi: viTienMat, dm: 'Ăn uống', loai: 'expense', soTien: 850000, ngay: ngayThangTruoc(15), ghiChu: 'Chi phí ăn uống tháng trước' },
    { vi: viMoMo, dm: 'Di chuyển', loai: 'expense', soTien: 320000, ngay: ngayThangTruoc(18), ghiChu: 'Xăng xe và gửi xe tháng trước' },
    { vi: viNganHang, dm: 'Hóa đơn & Tiện ích', loai: 'expense', soTien: 420000, ngay: ngayThangTruoc(20), ghiChu: 'Điện nước và Internet tháng trước' },
    { vi: viMoMo, dm: 'Mua sắm', loai: 'expense', soTien: 480000, ngay: ngayThangTruoc(24), ghiChu: 'Mua đồ dùng cá nhân' },

    // Giao dịch tháng hiện tại
    { vi: viNganHang, dm: 'Lương tháng', loai: 'income', soTien: 4500000, ngay: ngayTrongThang(1), ghiChu: 'Nhận lương tháng hiện tại' },
    { vi: viNganHang, dm: 'Thưởng & Phụ cấp', loai: 'income', soTien: 500000, ngay: ngayTrongThang(2), ghiChu: 'Phụ cấp chuyên cần & ăn trưa' },
    { vi: viNganHang, dm: 'Nhà ở & Sinh hoạt', loai: 'expense', soTien: 1500000, ngay: ngayTrongThang(2), ghiChu: 'Thanh toán tiền thuê phòng tháng này' },
    { vi: viNganHang, dm: 'Hóa đơn & Tiện ích', loai: 'expense', soTien: 450000, ngay: ngayTrongThang(3), ghiChu: 'Tiền điện, nước và Internet' },
    { vi: viTienMat, dm: 'Ăn uống', loai: 'expense', soTien: 380000, ngay: ngayTrongThang(Math.min(4, ngayHienTai)), ghiChu: 'Đi siêu thị thực phẩm tuần 1' },
    { vi: viMoMo, dm: 'Di chuyển', loai: 'expense', soTien: 220000, ngay: ngayTrongThang(Math.min(5, ngayHienTai)), ghiChu: 'Đổ xăng và phí gửi xe tháng' },
    { vi: viTienMat, dm: 'Ăn uống', loai: 'expense', soTien: 420000, ngay: ngayTrongThang(Math.max(1, ngayHienTai - 2)), ghiChu: 'Ăn trưa & cà phê trong tuần' },
    { vi: viMoMo, dm: 'Mua sắm', loai: 'expense', soTien: 450000, ngay: ngayTrongThang(Math.max(1, ngayHienTai - 1)), ghiChu: 'Mua áo sơ mi và vật dụng' },
    { vi: viTienMat, dm: 'Ăn uống', loai: 'expense', soTien: 290000, ngay: homNay, ghiChu: 'Ăn tối cùng bạn bè' },
    { vi: viMoMo, dm: 'Giải trí & Du lịch', loai: 'expense', soTien: 180000, ngay: homNay, ghiChu: 'Vé xem phim và sách mới' },
  ];

  for (const gd of giaoDichMau) {
    const maDm = banDoDanhMuc.get(gd.dm);
    if (!maDm) continue;
    await ketNoi.query(
      `INSERT INTO giao_dich (ma_nguoi_dung, ma_vi, ma_danh_muc, loai_giao_dich, so_tien, ngay_giao_dich, ghi_chu)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [maNguoiDung, gd.vi, maDm, gd.loai, gd.soTien, gd.ngay, gd.ghiChu]
    );
    const bienDong = gd.loai === 'income' ? gd.soTien : -gd.soTien;
    await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + ? WHERE id = ?`, [bienDong, gd.vi]);
  }

  // Tạo 5 ngân sách mẫu trong tháng hiện tại (trong giới hạn 6 ngân sách của gói Cơ bản)
  const nganSachMau = [
    ['Nhà ở & Sinh hoạt', 1500000, 95, 'fixed'],
    ['Ăn uống', 1200000, 80, 'variable'],
    ['Mua sắm', 500000, 80, 'variable'],
    ['Di chuyển', 400000, 80, 'variable'],
    ['Giải trí & Du lịch', 350000, 80, 'variable'],
  ];
  for (const [tenDm, hanMuc, nguong, tinhChat] of nganSachMau) {
    const maDm = banDoDanhMuc.get(tenDm);
    if (!maDm) continue;
    await ketNoi.query(
      `INSERT INTO ngan_sach (ma_nguoi_dung, ma_danh_muc, han_muc, ngay_bat_dau, ngay_ket_thuc, nguong_canh_bao, tinh_chat)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [maNguoiDung, maDm, hanMuc, khoangThang.ngay_bat_dau, khoangThang.ngay_ket_thuc, nguong, tinhChat]
    );
  }

  // Tạo giao dịch chuyển tiền nội bộ giữa các nguồn tiền
  await ketNoi.query(
    `INSERT INTO chuyen_tien_vi (ma_nguoi_dung, ma_vi_nguon, ma_vi_dich, so_tien, ngay_chuyen, ghi_chu)
     VALUES (?, ?, ?, 500000, ?, 'Rút tiền mặt chi tiêu tuần từ ATM')`,
    [maNguoiDung, viNganHang, viTienMat, congTruNgayVN(-1, homNay)]
  );
  await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai - 500000 WHERE id = ?`, [viNganHang]);
  await ketNoi.query(`UPDATE vi_tien SET so_du_hien_tai = so_du_hien_tai + 500000 WHERE id = ?`, [viTienMat]);

  await taoMauGhiNhanhMacDinh(maNguoiDung, ketNoi);

  // Mục tiêu tiết kiệm mẫu
  const [kqMucTieu1] = await ketNoi.query(
    `INSERT INTO muc_tieu_tiet_kiem (ma_nguoi_dung, ma_vi, ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, trang_thai)
     VALUES (?, ?, 'Quỹ dự phòng khẩn cấp', 10000000, 4500000, ?, 'in_progress')`,
    [maNguoiDung, viNganHang, congTruNgayVN(120, homNay)]
  );
  await ketNoi.query(
    `INSERT INTO muc_tieu_tiet_kiem (ma_nguoi_dung, ma_vi, ten_muc_tieu, so_tien_muc_tieu, so_tien_hien_tai, han_hoan_thanh, trang_thai)
     VALUES (?, ?, 'Nâng cấp Laptop làm việc', 12000000, 3000000, ?, 'in_progress')`,
    [maNguoiDung, viNganHang, congTruNgayVN(90, homNay)]
  );
  await ketNoi.query(
    `INSERT INTO dong_gop_tiet_kiem (ma_nguoi_dung, ma_muc_tieu, ma_vi, so_tien, ngay_dong_gop, ghi_chu)
     VALUES (?, ?, ?, 500000, ?, 'Trích quỹ lương tháng')`,
    [maNguoiDung, kqMucTieu1.insertId, viNganHang, homNay]
  );

  // Khoản vay nợ mẫu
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
     VALUES (?, ?, 'borrow', 'Lê Hoàng Nam', 2000000, 0, ?, ?, 'unpaid', 'Mượn tạm đóng tiền nhà')`,
    [maNguoiDung, viNganHang, congTruNgayVN(-10, homNay), congTruNgayVN(30, homNay)]
  );

  // Tham gia thử thách đầu tiên
  const [dsThuThach] = await ketNoi.query(`SELECT id, so_ngay_thuc_hien FROM thu_thach ORDER BY id ASC LIMIT 1`);
  if (dsThuThach.length > 0) {
    const tt = dsThuThach[0];
    await ketNoi.query(
      `INSERT INTO tham_gia_thu_thach (ma_nguoi_dung, ma_thu_thach, ngay_bat_dau, ngay_ket_thuc, tien_do_hien_tai, trang_thai)
       VALUES (?, ?, ?, ?, 3, 'active')`,
      [maNguoiDung, tt.id, congTruNgayVN(-3, homNay), congTruNgayVN(tt.so_ngay_thuc_hien - 3, homNay)]
    );
  }
}

// Tạo tài khoản mẫu (demo@taichinh.vn / Demo@123) nếu bảng nguoi_dung chưa có dữ liệu
export async function taoTaiKhoanMauNeuTrong() {
  const demNguoiDung = await truyVan(`SELECT COUNT(*) AS so_luong FROM nguoi_dung`);
  if (demNguoiDung[0].so_luong > 0) return;

  const matKhauMaHoa = maHoaMatKhau('Demo@123');
  await thucThiTrongGiaoTac(async (ketNoi) => {
    const [kq] = await ketNoi.query(
      `INSERT INTO nguoi_dung (ho_ten, email, mat_khau_ma_hoa) VALUES (?, ?, ?)`,
      ['Nguyễn Minh Anh', 'demo@taichinh.vn', matKhauMaHoa]
    );
    const maNguoiDung = kq.insertId;
    await taoDanhMucMacDinhChoNguoiDung(maNguoiDung, ketNoi);
    await napDuLieuMauChoTaiKhoan(maNguoiDung, ketNoi);
  });
}
