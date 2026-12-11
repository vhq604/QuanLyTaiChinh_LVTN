import { dongCoSoDuLieu, truyVan } from '../config/ketNoiCoSoDuLieu.js';

// Cấp hoặc thu hồi quyền quản trị cho một tài khoản đã tồn tại.
// Cách dùng:
//   npm run admin:grant -- admin@example.com
//   npm run admin:revoke -- admin@example.com
const thamSo = process.argv.slice(2);
const thuHoi = thamSo.includes('--revoke');
const email = thamSo.find((giaTri) => !giaTri.startsWith('--'));

async function chay() {
  if (!email) {
    console.error('Thiếu email. Ví dụ: npm run admin:grant -- admin@example.com');
    process.exitCode = 1;
    return;
  }

  const emailChuan = email.trim().toLowerCase();
  const dsNguoiDung = await truyVan('SELECT id, email, vai_tro FROM nguoi_dung WHERE email = ? LIMIT 1', [emailChuan]);
  if (dsNguoiDung.length === 0) {
    console.error(`Không tìm thấy tài khoản có email: ${emailChuan}`);
    process.exitCode = 1;
    return;
  }

  const vaiTroMoi = thuHoi ? 'user' : 'admin';
  await truyVan('UPDATE nguoi_dung SET vai_tro = ? WHERE id = ?', [vaiTroMoi, dsNguoiDung[0].id]);
  console.log(`Đã đặt vai_tro='${vaiTroMoi}' cho ${emailChuan} (id=${dsNguoiDung[0].id}).`);
}

chay()
  .catch((loi) => {
    console.error('Không cập nhật được quyền quản trị:', loi.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await dongCoSoDuLieu();
  });
