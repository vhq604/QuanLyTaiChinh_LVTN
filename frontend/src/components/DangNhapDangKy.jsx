import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, Moon, PieChart, ShieldCheck, Sun, TrendingUp } from 'lucide-react';
import { goiApi } from '../lib/goiApi.js';

// Màn hình Đăng nhập & Đăng ký tài khoản
export function DangNhapDangKy({ khiThanhCong, cheDoToi, khiDoiCheDoToi, cheDoBanDau = 'login', khiDoiCheDo, khiQuayLaiTrangChu }) {
  const [cheDo, setCheDo] = useState(cheDoBanDau);

  // Đồng bộ chế độ hiển thị khi URL thay đổi (ví dụ khi người dùng bấm Lùi/Tiến của trình duyệt)
  useEffect(() => {
    setCheDo(cheDoBanDau);
  }, [cheDoBanDau]);

  const [hoTen, setHoTen] = useState('');
  const [email, setEmail] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [xacNhanMatKhau, setXacNhanMatKhau] = useState('');
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState(() => {
    if (typeof window === 'undefined') return null;
    const thamSo = new URLSearchParams(window.location.search);
    if (thamSo.get('auth_error') !== 'locked') return null;
    window.history.replaceState({}, '', window.location.pathname);
    return 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.';
  });
  const [hienHuongDanNhanh, setHienHuongDanNhanh] = useState(false);

  // Đổi chế độ Đăng nhập/Đăng ký và đồng bộ lên URL để nút Lùi/Tiến hoạt động đúng
  function doiCheDo(cheDoMoi) {
    setCheDo(cheDoMoi);
    setLoi(null);
    khiDoiCheDo?.(cheDoMoi);
  }

  async function xuLyGuiBieuMau(suKien) {
    suKien.preventDefault();
    setLoi(null);

    if (cheDo === 'register') {
      if (!hoTen.trim()) {
        setLoi('Vui lòng nhập họ và tên.');
        return;
      }
      if (matKhau !== xacNhanMatKhau) {
        setLoi('Mật khẩu xác nhận không trùng khớp.');
        return;
      }
    }

    setDangTai(true);
    try {
      const duongDan = cheDo === 'login' ? '/api/auth/login' : '/api/auth/register';
      const duLieuGui =
        cheDo === 'login'
          ? { email, mat_khau: matKhau }
          : { ho_ten: hoTen, email, mat_khau: matKhau };

      const ketQua = await goiApi(duongDan, {
        method: 'POST',
        body: JSON.stringify(duLieuGui),
      });
      khiThanhCong(ketQua.nguoi_dung);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Đã xảy ra lỗi xác thực.');
    } finally {
      setDangTai(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row transition-colors">
      {/* Cột trái: Giới thiệu tổng quan hệ thống */}
      <div className="lg:w-1/2 bg-slate-900 dark:bg-slate-900 text-slate-100 p-8 sm:p-12 lg:p-16 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-800">
        <div>
          <div className="flex items-center justify-between gap-4">
            <button type="button" onClick={khiQuayLaiTrangChu} className="text-left text-lg font-bold tracking-tight text-white">Sổ Tài Chính Cá Nhân</button>
            {khiDoiCheDoToi && (
              <button
                type="button"
                onClick={khiDoiCheDoToi}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                {cheDoToi ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
                {cheDoToi ? 'Sáng' : 'Tối'}
              </button>
            )}
          </div>
          <h1
            className="mt-10 text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight max-w-xl"
            style={{ textWrap: 'balance' }}
          >
            Kiểm soát dòng tiền cá nhân với dự báo chi tiêu và ngân sách thông minh
          </h1>
          <p className="mt-4 text-slate-300 text-base leading-relaxed max-w-lg">
            Ghi nhận thu chi nhiều nguồn tiền, theo dõi xu hướng biến động theo danh mục, nhận cảnh báo nguy cơ vượt hạn mức cuối kỳ và lập kế hoạch theo phương pháp 50/30/20 hoặc 6 chiếc lọ.
          </p>

          <div className="mt-10 space-y-5 border-t border-slate-800 pt-8 max-w-lg">
            <div className="flex items-start gap-3.5">
              <TrendingUp className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-white">Phân tích xu hướng & dự báo vượt ngân sách</div>
                <p className="text-sm text-slate-400 mt-0.5">
                  Tính tốc độ chi tiêu trung bình ngày và ước tính tổng chi cuối kỳ để cảnh báo sớm.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <PieChart className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-white">Gợi ý phân bổ 50/30/20 & 6 chiếc lọ</div>
                <p className="text-sm text-slate-400 mt-0.5">
                  Đề xuất hạn mức chi tiêu theo thu nhập thực tế và áp dụng nhanh vào ngân sách.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-white">Quản lý tiết kiệm, vay nợ và thử thách</div>
                <p className="text-sm text-slate-400 mt-0.5">
                  Theo dõi mục tiêu tích lũy, lịch sử thanh toán công nợ và mở khóa huy hiệu kỷ luật.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 text-xs text-slate-400">
          Hệ thống quản lý tài chính cá nhân · Phiên đăng nhập được bảo vệ an toàn
        </div>
      </div>

      {/* Cột phải: Form Đăng nhập / Đăng ký */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-6">
            <button
              type="button"
              onClick={() => doiCheDo('login')}
              className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                cheDo === 'login'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => doiCheDo('register')}
              className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                cheDo === 'register'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Đăng ký
            </button>
          </div>

          <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            {cheDo === 'login' ? 'Đăng nhập tài khoản' : 'Tạo tài khoản mới'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {cheDo === 'login'
              ? 'Nhập thông tin tài khoản để tiếp tục theo dõi tài chính.'
              : 'Khởi tạo nguồn tiền và danh mục thu chi mặc định hoàn toàn miễn phí.'}
          </p>

          {loi && (
            <div className="mt-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
              {loi}
            </div>
          )}

          <form onSubmit={xuLyGuiBieuMau} className="mt-6 space-y-4">
            {cheDo === 'register' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Họ và tên</label>
                <input
                  type="text"
                  required
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Minh Anh"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Mật khẩu</label>
              <input
                type="password"
                required
                minLength={6}
                value={matKhau}
                onChange={(e) => setMatKhau(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
              />
            </div>

            {cheDo === 'register' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Xác nhận mật khẩu
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={xacNhanMatKhau}
                  onChange={(e) => setXacNhanMatKhau(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={dangTai}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {dangTai ? 'Đang xử lý...' : cheDo === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-4">
            <div className="relative mb-4">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200 dark:border-slate-800" /></div>
              <div className="relative flex justify-center"><span className="bg-white dark:bg-slate-900 px-3 text-xs text-slate-500">hoặc tiếp tục với</span></div>
            </div>
            <a
              href="/api/auth/google"
              className="w-full inline-flex items-center justify-center gap-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" transform="translate(0 4)" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.9c-.58 2.96-2.25 5.48-4.73 7.18l7.64 5.93c4.46-4.12 7.17-10.2 7.17-17.58Z" />
                <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.9 23.9 0 0 0 0 21.56l7.98-6.19Z" transform="translate(0 1)" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.87l-7.64-5.93c-2.13 1.43-4.86 2.28-8.27 2.28-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
              </svg>
              Đăng nhập bằng Google
            </a>
          </div>

          <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-5">
            <div>
              <button
                type="button"
                onClick={() => setHienHuongDanNhanh((prev) => !prev)}
                className="w-full flex items-center justify-between gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 py-1.5"
              >
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  Hướng dẫn sử dụng cho người mới
                </span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${hienHuongDanNhanh ? 'rotate-180' : ''}`} />
              </button>

              {hienHuongDanNhanh && (
                <ol className="mt-2 space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs text-slate-600 dark:text-slate-300">
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">1. Tạo tài khoản:</strong> Đăng ký tài khoản cá nhân để bắt đầu sử dụng ứng dụng.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">2. Thiết lập nguồn tiền & ghi thu chi:</strong> Khai báo số dư nguồn tiền và ghi nhận giao dịch để tự động đồng bộ.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">3. Lập ngân sách thông minh:</strong> Chọn gợi ý 50/30/20 hoặc 6 chiếc lọ để tạo hạn mức nhanh.
                  </li>
                  <li>
                    <strong className="text-slate-900 dark:text-slate-100">4. Theo dõi dự báo:</strong> Xem cảnh báo nguy cơ vượt hạn mức và mở mục Hướng dẫn trong thanh bên bất cứ lúc nào.
                  </li>
                </ol>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
