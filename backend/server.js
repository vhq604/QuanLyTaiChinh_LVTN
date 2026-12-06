import { dongBackend, khoiTaoBackend, default as ungDung } from './app.js';

const CONG_CHAY = Number(process.env.PORT || 3000);

async function khoiDongMayChu() {
  await khoiTaoBackend();

  const mayChu = ungDung.listen(CONG_CHAY, '0.0.0.0', () => {
    console.log(`[Backend] Máy chủ Express đang chạy tại http://localhost:${CONG_CHAY}`);
  });

  const tatMayChuAnToan = () => {
    mayChu.close(async () => {
      await dongBackend();
      process.exit(0);
    });
  };

  process.on('SIGINT', tatMayChuAnToan);
  process.on('SIGTERM', tatMayChuAnToan);
}

khoiDongMayChu().catch(async (loi) => {
  console.error('Không thể khởi động máy chủ Backend:', loi.message);
  console.error('Gợi ý: Hãy kiểm tra dịch vụ MySQL đã bật và thông số DB_* trong file .env.');
  await dongBackend();
  process.exit(1);
});
