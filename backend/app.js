import path from 'path';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import { dongCoSoDuLieu, khoiTaoCoSoDuLieu, truyVan } from './config/ketNoiCoSoDuLieu.js';
import { napThuThachVaHuyHieuHeThong, taoTaiKhoanMauNeuTrong } from './services/duLieuMau.js';
import { gioiHanApi, gioiHanXacThuc } from './middleware/gioiHanYeuCau.js';
import { LoiHttp } from './utils/tienIchNgay.js';

import boDinhTuyenXacThuc from './routes/xacThucRoutes.js';
import boDinhTuyenViVaDanhMuc from './routes/viVaDanhMucRoutes.js';
import boDinhTuyenGiaoDich from './routes/giaoDichRoutes.js';
import boDinhTuyenNganSach from './routes/nganSachRoutes.js';
import boDinhTuyenTietKiemVayNo from './routes/tietKiemVayNoRoutes.js';
import boDinhTuyenThongKeVaThuThach from './routes/thongKeThuThachRoutes.js';
import boDinhTuyenGoiDichVu from './routes/goiDichVuRoutes.js';
import boDinhTuyenQuanTri from './routes/quanTriRoutes.js';

dotenv.config();

const ungDung = express();
let khoiTaoDangChay;

export function khoiTaoBackend() {
  if (!khoiTaoDangChay) {
    khoiTaoDangChay = (async () => {
      const laProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
      if (laProduction && !process.env.JWT_SECRET) {
        throw new Error('Thiếu biến môi trường JWT_SECRET.');
      }
      if (laProduction && (!process.env.DB_HOST || !process.env.DB_NAME)) {
        throw new Error('Thiếu cấu hình kết nối cơ sở dữ liệu (DB_HOST/DB_NAME).');
      }
      await khoiTaoCoSoDuLieu();
      await napThuThachVaHuyHieuHeThong();
      // Chỉ nạp dữ liệu demo ở môi trường phát triển. Trước đây điều kiện chỉ
      // loại trừ Vercel nên một bản production tự host vẫn có thể tạo tài khoản
      // demo với mật khẩu công khai.
      if (!laProduction) await taoTaiKhoanMauNeuTrong();
    })().catch((loi) => {
      // Không giữ lại Promise đã reject: lần request sau sẽ thử khởi tạo lại
      // thay vì trả 503 vĩnh viễn cho tới khi restart tiến trình.
      khoiTaoDangChay = null;
      throw loi;
    });
  }
  return khoiTaoDangChay;
}

// Vercel chạy sau proxy; cần biết IP thật để giới hạn request đúng người.
if (process.env.VERCEL) ungDung.set('trust proxy', 1);

// Chỉ cho phép origin cấu hình qua CORS_ORIGINS; mặc định tắt CORS vì frontend
// và API chạy cùng domain (Vite proxy khi phát triển, Vercel rewrite khi deploy).
const dsNguonChoPhep = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((nguon) => nguon.trim())
  .filter(Boolean);
ungDung.use(cors(dsNguonChoPhep.length ? { origin: dsNguonChoPhep } : { origin: false }));
ungDung.use(express.json({ limit: '1mb' }));

// Giới hạn tần suất trước khi chạm tới database.
ungDung.use('/api/auth', gioiHanXacThuc);
ungDung.use('/api', gioiHanApi);

// Khởi tạo DB một lần cho mỗi tiến trình local hoặc Vercel Function instance.
ungDung.use(async (_req, res, next) => {
  try {
    await khoiTaoBackend();
    next();
  } catch (loi) {
    console.error('Không thể khởi tạo backend:', loi.message);
    res.status(503).json({ error: 'Không thể kết nối cơ sở dữ liệu.' });
  }
});

ungDung.use('/api/auth', boDinhTuyenXacThuc);
ungDung.use('/api', boDinhTuyenViVaDanhMuc);
ungDung.use('/api', boDinhTuyenGiaoDich);
ungDung.use('/api/budgets', boDinhTuyenNganSach);
ungDung.use('/api', boDinhTuyenTietKiemVayNo);
ungDung.use('/api', boDinhTuyenThongKeVaThuThach);
ungDung.use('/api/subscription', boDinhTuyenGoiDichVu);
ungDung.use('/api/admin', boDinhTuyenQuanTri);

ungDung.get('/api/health', async (_req, res) => {
  try {
    await truyVan('SELECT 1');
    res.json({ trang_thai: 'ok', co_so_du_lieu: 'MySQL' });
  } catch (loi) {
    console.error('[Health check] Không truy vấn được database:', loi.message);
    res.status(503).json({ trang_thai: 'error', co_so_du_lieu: 'unavailable' });
  }
});

ungDung.use((loi, _req, res, _next) => {
  if (loi instanceof LoiHttp) {
    res.status(loi.maTrangThai).json({ error: loi.message });
    return;
  }
  // Lỗi do body-parser khi client gửi JSON hỏng hoặc payload quá lớn:
  // phải trả 4xx thay vì gộp chung thành 500.
  if (loi?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Dữ liệu JSON trong yêu cầu không hợp lệ.' });
    return;
  }
  if (loi?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Dữ liệu gửi lên vượt quá giới hạn cho phép.' });
    return;
  }
  console.error('[Lỗi Backend]:', loi);
  res.status(500).json({ error: 'Đã xảy ra lỗi hệ thống phía máy chủ.' });
});

// Vercel phục vụ frontend/dist như static output riêng; Express chỉ phục vụ giao diện khi chạy server local.
if (!process.env.VERCEL && process.env.NODE_ENV === 'production') {
  const thuMucBuild = path.resolve(process.cwd(), 'frontend', 'dist');
  ungDung.use(express.static(thuMucBuild));
  ungDung.get('*', (_req, res) => {
    res.sendFile(path.join(thuMucBuild, 'index.html'));
  });
}

export async function dongBackend() {
  await dongCoSoDuLieu();
}

export default ungDung;
