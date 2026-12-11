import dotenv from 'dotenv';
import { dongCoSoDuLieu, khoiTaoCoSoDuLieu } from '../config/ketNoiCoSoDuLieu.js';
import { napDuLieuDemoTheoEmail, napThuThachVaHuyHieuHeThong } from '../services/duLieuMau.js';

dotenv.config();

function docThamSo(argv) {
  const ketQua = { email: null, datLai: false };
  for (let i = 0; i < argv.length; i++) {
    const thamSo = argv[i];
    if (thamSo === '--reset' || thamSo === '--dat-lai') {
      ketQua.datLai = true;
    } else if (thamSo === '--email') {
      ketQua.email = argv[i + 1] || null;
      i++;
    } else if (!thamSo.startsWith('--')) {
      ketQua.email = thamSo;
    }
  }
  return ketQua;
}

const thamSo = docThamSo(process.argv.slice(2));
const email = thamSo.email || process.env.SEED_DEMO_EMAIL || 'demo@taichinh.vn';

async function chay() {
  await khoiTaoCoSoDuLieu();
  await napThuThachVaHuyHieuHeThong();

  if (thamSo.datLai) {
    console.log(`[seed] Chế độ --reset: xóa dữ liệu demo cũ của ${email} rồi nạp lại.`);
  }
  const ketQua = await napDuLieuDemoTheoEmail(email, { datLai: thamSo.datLai });
  if (ketQua.daNap) {
    console.log(`[seed] Đã nạp dataset demo cho ${ketQua.email}.`);
  } else {
    console.log(`[seed] Bỏ qua ${ketQua.email}: tài khoản đã có dữ liệu (dùng --reset để nạp lại từ đầu).`);
  }
}

chay()
  .catch((loi) => {
    console.error('[seed] Lỗi:', loi.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await dongCoSoDuLieu().catch(() => {});
  });
