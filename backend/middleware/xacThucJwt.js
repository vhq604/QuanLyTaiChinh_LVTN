import 'dotenv/config';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { truyVan } from '../config/ketNoiCoSoDuLieu.js';
import { docThoiGianMySQL } from '../utils/tienIchNgay.js';

// Khóa bí mật ký JWT. Chỉ cho phép giá trị mặc định ở môi trường phát triển;
// production thiếu JWT_SECRET sẽ dừng ngay khi nạp module thay vì chạy bằng
// một khóa công khai có sẵn trong mã nguồn.
const KHOA_BI_MAT_JWT =
  process.env.JWT_SECRET ||
  (process.env.NODE_ENV === 'production' ? '' : 'khoa_phat_trien_chi_dung_cho_local');
if (!KHOA_BI_MAT_JWT) {
  throw new Error('Thiếu biến môi trường JWT_SECRET. Không được chạy production với khóa mặc định.');
}
const THOI_HAN_TOKEN = '7d';

// Quyền quản trị đọc từ cột vai_tro trong database, không suy ra từ email.
export function laTaiKhoanQuanTri(nguoiDung) {
  return nguoiDung?.vai_tro === 'admin';
}

// Mã hóa mật khẩu bằng thuật toán bcrypt trước khi lưu vào MySQL
export function maHoaMatKhau(matKhau) {
  const muoi = bcrypt.genSaltSync(10);
  return bcrypt.hashSync(matKhau, muoi);
}

// Kiểm tra mật khẩu người dùng nhập có khớp với mật khẩu đã mã hóa hay không
export function kiemTraMatKhau(matKhauNhap, matKhauDaMaHoa) {
  return bcrypt.compareSync(matKhauNhap, matKhauDaMaHoa);
}

// Tạo JWT Token chứa mã người dùng và email
export function taoMaJwt(maNguoiDung, email) {
  return jwt.sign({ sub: maNguoiDung, email }, KHOA_BI_MAT_JWT, { expiresIn: THOI_HAN_TOKEN });
}

// Giải mã và xác thực JWT Token
export function giaiMaJwt(token) {
  try {
    const duLieu = jwt.verify(token, KHOA_BI_MAT_JWT);
    if (!duLieu || !duLieu.sub) return null;
    return { sub: Number(duLieu.sub), email: duLieu.email || '' };
  } catch {
    return null;
  }
}

function layJwtTuCookie(req) {
  const cookie = req.headers.cookie;
  if (typeof cookie !== 'string') return null;
  const muc = cookie.split(';').map((phan) => phan.trim()).find((phan) => phan.startsWith('sid='));
  return muc ? decodeURIComponent(muc.slice(4)) : null;
}

// Tính toán quyền lợi gói dịch vụ hiện tại của người dùng (Cơ bản / Pro / Vé quảng cáo 6h)
export async function layQuyenHanNguoiDung(maNguoiDung) {
  const cacDong = await truyVan(
    `SELECT goi_dich_vu, nguon_goi_dich_vu, ngay_het_han_goi, ngay_het_han_quang_cao, so_lan_xem_quang_cao
     FROM nguoi_dung WHERE id = ?`,
    [maNguoiDung]
  );
  const dong = cacDong[0];

  if (!dong) {
    return {
      la_pro: false,
      ma_goi: 'free',
      ten_goi: 'Gói Cơ bản (Miễn phí)',
      nguon_quyen: 'free',
      ngay_het_han_goi: null,
      ngay_het_han_quang_cao: null,
      so_lan_xem_quang_cao: 0,
      toi_da_vi: 3,
      toi_da_ngan_sach: 6,
    };
  }

  const hienTaiMs = Date.now();
  const hanGoiMs = docThoiGianMySQL(dong.ngay_het_han_goi);
  const hanQuangCaoMs = docThoiGianMySQL(dong.ngay_het_han_quang_cao);

  const daMuaGoiConHan = dong.goi_dich_vu !== 'free' && hanGoiMs > hienTaiMs;
  const veQuangCaoConHan = hanQuangCaoMs > hienTaiMs;
  const laPro = daMuaGoiConHan || veQuangCaoConHan;

  let tenGoi = 'Gói Cơ bản (Miễn phí)';
  let nguonQuyen = 'free';
  if (daMuaGoiConHan) {
    nguonQuyen = dong.nguon_goi_dich_vu === 'admin' ? 'admin' : 'paid';
    tenGoi = dong.goi_dich_vu === 'pro_yearly' ? 'Gói Pro Năm' : 'Gói Pro Tháng';
  } else if (veQuangCaoConHan) {
    nguonQuyen = 'ad_pass';
    tenGoi = 'Dùng thử Pro 6h (Video minh họa)';
  }

  return {
    la_pro: laPro,
    ma_goi: daMuaGoiConHan ? dong.goi_dich_vu : 'free',
    ten_goi: tenGoi,
    nguon_quyen: nguonQuyen,
    ngay_het_han_goi: daMuaGoiConHan ? dong.ngay_het_han_goi : null,
    ngay_het_han_quang_cao: veQuangCaoConHan ? dong.ngay_het_han_quang_cao : null,
    so_lan_xem_quang_cao: dong.so_lan_xem_quang_cao ?? 0,
    toi_da_vi: laPro ? null : 3,
    toi_da_ngan_sach: laPro ? null : 6,
  };
}

// Middleware bảo vệ API: yêu cầu request phải đính kèm JWT Token hợp lệ
export async function yeuCauDangNhap(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : layJwtTuCookie(req);
    if (!token) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
      return;
    }
    const duLieuToken = giaiMaJwt(token);
    if (!duLieuToken) {
      res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.' });
      return;
    }

    const cacDong = await truyVan(
      `SELECT id, ho_ten, email, bi_khoa, vai_tro, anh_dai_dien, COALESCE(ngay_chot_luong, 1) AS ngay_chot_luong
       FROM nguoi_dung WHERE id = ?`,
      [duLieuToken.sub]
    );
    const nguoiDung = cacDong[0];
    if (!nguoiDung) {
      res.status(401).json({ error: 'Tài khoản không tồn tại.' });
      return;
    }
    if (nguoiDung.bi_khoa) {
      res.status(403).json({ error: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.' });
      return;
    }

    // Gắn thông tin người dùng và quyền hạn gói Pro vào request để các route sử dụng
    req.nguoiDung = {
      ...nguoiDung,
      la_quan_tri: laTaiKhoanQuanTri(nguoiDung),
      quyen_han: await layQuyenHanNguoiDung(nguoiDung.id),
    };
    next();
  } catch (loi) {
    next(loi);
  }
}

export function yeuCauQuanTri(req, res, next) {
  if (!req.nguoiDung?.la_quan_tri) {
    res.status(403).json({ error: 'Bạn không có quyền truy cập khu vực quản trị.' });
    return;
  }
  next();
}
