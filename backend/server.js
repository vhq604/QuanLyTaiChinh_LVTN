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

dotenv.config();

const CONG_CHAY = Number(process.env.PORT || 3000);

async function khoiDongMayChu() {
  // Bước 1: Kết nối MySQL, tạo bảng từ database/schema.sql và nạp dữ liệu mẫu ban đầu
  await khoiTaoCoSoDuLieu();
  await napThuThachVaHuyHieuHeThong();
  await taoTaiKhoanMauNeuTrong();

  const ungDung = express();
  ungDung.use(cors());
  ungDung.use(express.json({ limit: '1mb' }));

  // Bước 2: Đăng ký các nhóm tuyến API RESTful
  ungDung.use('/api/auth', boDinhTuyenXacThuc);
  ungDung.use('/api', boDinhTuyenViVaDanhMuc);
  ungDung.use('/api', boDinhTuyenGiaoDich);
  ungDung.use('/api/budgets', boDinhTuyenNganSach);
  ungDung.use('/api', boDinhTuyenTietKiemVayNo);
  ungDung.use('/api', boDinhTuyenThongKeVaThuThach);
  ungDung.use('/api/subscription', boDinhTuyenGoiDichVu);

  // Kiểm tra sức khỏe hệ thống
  ungDung.get('/api/health', (_req, res) => {
    res.json({ trang_thai: 'ok', co_so_du_lieu: 'MySQL' });
  });

  // Bộ xử lý lỗi tập trung cho toàn bộ API
  ungDung.use((loi, _req, res, _next) => {
    if (loi instanceof LoiHttp) {
      res.status(loi.maTrangThai).json({ error: loi.message });
      return;
    }
    console.error('[Lỗi Backend]:', loi);
    res.status(500).json({ error: 'Đã xảy ra lỗi hệ thống phía máy chủ.' });
  });

  // Bước 3: Phục vụ giao diện React (khi build production trong frontend/dist)
  if (process.env.NODE_ENV === 'production') {
    const thuMucBuild = path.resolve(process.cwd(), 'frontend', 'dist');
    ungDung.use(express.static(thuMucBuild));
    ungDung.get('*', (_req, res) => {
      res.sendFile(path.join(thuMucBuild, 'index.html'));
    });
  }

  const mayChu = ungDung.listen(CONG_CHAY, '0.0.0.0', () => {
    console.log(`[Backend] Máy chủ Express đang chạy tại http://localhost:${CONG_CHAY}`);
  });

  const tatMayChuAnToan = async () => {
    mayChu.close(async () => {
      await dongCoSoDuLieu();
      process.exit(0);
    });
  };

  process.on('SIGINT', tatMayChuAnToan);
  process.on('SIGTERM', tatMayChuAnToan);
}

khoiDongMayChu().catch(async (loi) => {
  console.error('Không thể khởi động máy chủ Backend:', loi.message);
  console.error('Gợi ý: Hãy kiểm tra dịch vụ MySQL đã bật và thông số DB_* trong file .env.');
  await dongCoSoDuLieu();
  process.exit(1);
});
