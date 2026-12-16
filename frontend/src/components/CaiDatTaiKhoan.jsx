import { useEffect, useState } from 'react';
import { Crown, Moon, PlayCircle, Sun } from 'lucide-react';
import { dinhDangNgayVN, goiApi } from '../lib/goiApi.js';

function dinhDangHanVN(chuoiThoiGian) {
  if (!chuoiThoiGian) return '—';
  const chuoiChuan = String(chuoiThoiGian).includes('T')
    ? String(chuoiThoiGian)
    : `${String(chuoiThoiGian).replace(' ', 'T')}Z`;
  const d = new Date(chuoiChuan);
  if (Number.isNaN(d.getTime())) return dinhDangNgayVN(chuoiThoiGian);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dinhDangNgayVN(d.toISOString().slice(0, 10))} lúc ${hh}:${mm}`;
}

// Màn hình Cài đặt tài khoản, giao diện sáng/tối & chu kỳ lương
export function CaiDatTaiKhoan({
  dangHoatDong,
  nguoiDung,
  cheDoToi,
  khiDoiCheDoToi,
  khiMoNangCap,
  khiMoQuangCao,
  khiCapNhatNguoiDung,
}) {
  const [hoTen, setHoTen] = useState(nguoiDung.ho_ten);
  const [ngayChotLuong, setNgayChotLuong] = useState(nguoiDung.ngay_chot_luong || 1);
  const [matKhauCu, setMatKhauCu] = useState('');
  const [matKhauMoi, setMatKhauMoi] = useState('');
  const [xacNhanMatKhau, setXacNhanMatKhau] = useState('');
  const [loi, setLoi] = useState(null);
  const [thanhCong, setThanhCong] = useState(null);

  useEffect(() => {
    if (!dangHoatDong) {
      setMatKhauCu('');
      setMatKhauMoi('');
      setXacNhanMatKhau('');
    }
  }, [dangHoatDong]);

  const hanHieuLuc =
    ['paid', 'admin'].includes(nguoiDung.quyen_han.nguon_quyen)
      ? nguoiDung.quyen_han.ngay_het_han_goi
      : nguoiDung.quyen_han.nguon_quyen === 'ad_pass'
      ? nguoiDung.quyen_han.ngay_het_han_quang_cao
      : null;

  async function xuLyCapNhatHoSo(suKien) {
    suKien.preventDefault();
    setLoi(null);
    setThanhCong(null);
    try {
      const ketQua = await goiApi('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ ho_ten: hoTen, ngay_chot_luong: ngayChotLuong }),
      });
      khiCapNhatNguoiDung(ketQua.nguoi_dung, 'Đã cập nhật thông tin cá nhân và chu kỳ lương.');
      setThanhCong('Đã cập nhật thông tin tài khoản & ngày bắt đầu kỳ lương thành công.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể cập nhật thông tin.');
    }
  }

  async function xuLyDoiMatKhau(suKien) {
    suKien.preventDefault();
    setLoi(null);
    setThanhCong(null);
    if (matKhauMoi !== xacNhanMatKhau) {
      setLoi('Mật khẩu mới xác nhận không khớp.');
      return;
    }
    try {
      const ketQua = await goiApi('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ mat_khau_hien_tai: matKhauCu, mat_khau_moi: matKhauMoi }),
      });
      setMatKhauCu('');
      setMatKhauMoi('');
      setXacNhanMatKhau('');
      setThanhCong(ketQua.message);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể đổi mật khẩu.');
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {loi && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {loi}
        </div>
      )}
      {thanhCong && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {thanhCong}
        </div>
      )}

      {/* Giao diện Sáng / Tối */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Giao diện hiển thị</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chuyển đổi giữa chế độ sáng và chế độ tối để bảo vệ mắt khi sử dụng vào ban đêm.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => khiDoiCheDoToi(false)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              !cheDoToi
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            Sáng
          </button>
          <button
            type="button"
            onClick={() => khiDoiCheDoToi(true)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              cheDoToi
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Moon className="h-3.5 w-3.5 text-slate-500 dark:text-slate-300" />
            Tối
          </button>
        </div>
      </section>

      {/* Gói dịch vụ & Quảng cáo */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Crown className={`h-4 w-4 shrink-0 ${nguoiDung.quyen_han.la_pro ? 'text-amber-500' : 'text-slate-500 dark:text-slate-400'}`} />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Gói dịch vụ & Quảng cáo</h2>
          </div>
          <div className="text-sm font-medium text-slate-800 dark:text-slate-200">{nguoiDung.quyen_han.ten_goi}</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {nguoiDung.quyen_han.la_pro
              ? `${nguoiDung.quyen_han.nguon_quyen === 'admin' ? 'Quyền Pro do quản trị viên cấp' : 'Hiệu lực đến ' + dinhDangHanVN(hanHieuLuc)} · Không giới hạn ví tiền, ngân sách, 6 chiếc lọ, xuất CSV và tắt quảng cáo.`
              : 'Giới hạn 3 ví tiền, 6 ngân sách. Nâng cấp Pro hoặc xem video minh họa để mở khóa Pro 6 giờ (tối đa 3 lượt/ngày).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={khiMoQuangCao}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 whitespace-nowrap"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            Xem video mở Pro 6h
          </button>
          <button
            type="button"
            onClick={khiMoNangCap}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
          >
            <Crown className="h-3.5 w-3.5" />
            {nguoiDung.quyen_han.la_pro ? 'Quản lý / Gia hạn gói' : 'Nâng cấp gói Pro'}
          </button>
        </div>
      </section>

      {/* Thông tin tài khoản & Chu kỳ lương */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Thông tin tài khoản & Chu kỳ lương</h2>
        <form onSubmit={xuLyCapNhatHoSo} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email đăng nhập</label>
            <input
              type="email"
              disabled
              value={nguoiDung.email}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-500 dark:text-slate-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Họ và tên</label>
            <input
              type="text"
              required
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Ngày bắt đầu kỳ lương hàng tháng (1 – 28)
            </label>
            <select
              value={ngayChotLuong}
              onChange={(e) => setNgayChotLuong(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            >
              {Array.from({ length: 28 }, (_, i) => i + 1).map((ngay) => (
                <option key={ngay} value={ngay}>
                  Ngày {ngay} hàng tháng {ngay === 1 ? '(Theo tháng dương lịch)' : ''}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Nếu bạn nhận lương ngày 5 hoặc ngày 10, hãy chọn ngày tương ứng để Tổng quan, Ngân sách và Báo cáo tự động gom theo chu kỳ lương thực tế.
            </p>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
          >
            Lưu thay đổi
          </button>
        </form>
      </section>

      {/* Đổi mật khẩu */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Đổi mật khẩu</h2>
        <form onSubmit={xuLyDoiMatKhau} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Mật khẩu hiện tại</label>
            <input
              type="password"
              required
              value={matKhauCu}
              onChange={(e) => setMatKhauCu(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Mật khẩu mới</label>
            <input
              type="password"
              required
              minLength={6}
              value={matKhauMoi}
              onChange={(e) => setMatKhauMoi(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Xác nhận mật khẩu mới
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={xacNhanMatKhau}
              onChange={(e) => setXacNhanMatKhau(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cập nhật mật khẩu
          </button>
        </form>
      </section>
    </div>
  );
}
