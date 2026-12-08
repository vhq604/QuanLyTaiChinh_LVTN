import path from 'path';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import { dongCoSoDuLieu, khoiTaoCoSoDuLieu } from './config/ketNoiCoSoDuLieu.js';
import { napThuThachVaHuyHieuHeThong, taoTaiKhoanMauNeuTrong } from './services/duLieuMau.js';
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
      if (process.env.VERCEL && !process.env.JWT_SECRET) {
        throw new Error('Thiếu biến môi trường JWT_SECRET.');
      }
      await khoiTaoCoSoDuLieu();
      await napThuThachVaHuyHieuHeThong();
      if (!process.env.VERCEL) await taoTaiKhoanMauNeuTrong();
    })();
  }
  return khoiTaoDangChay;
}

ungDung.use(cors());
ungDung.use(express.json({ limit: '1mb' }));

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

ungDung.get('/api/health', (_req, res) => {
  res.json({ trang_thai: 'ok', co_so_du_lieu: 'MySQL' });
});

ungDung.use((loi, _req, res, _next) => {
  if (loi instanceof LoiHttp) {
    res.status(loi.maTrangThai).json({ error: loi.message });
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
