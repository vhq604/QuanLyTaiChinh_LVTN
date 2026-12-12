import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Crown, LockKeyhole, RefreshCw, Search, ShieldCheck, UnlockKeyhole, Users } from 'lucide-react';
import { goiApi } from '../lib/goiApi.js';

const CAC_GOI = [
  { ma: 'free', ten: 'Cơ bản (Free)' },
  { ma: 'pro_monthly', ten: 'Pro tháng (30 ngày)' },
  { ma: 'pro_yearly', ten: 'Pro năm (365 ngày)' },
];

function dinhDangNgay(ngay) {
  if (!ngay) return '—';
  const giaTri = new Date(String(ngay).replace(' ', 'T') + (String(ngay).includes('Z') ? '' : 'Z'));
  return Number.isNaN(giaTri.getTime()) ? '—' : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' }).format(giaTri);
}

export function QuanTriTaiKhoan() {
  const [tongQuan, setTongQuan] = useState(null);
  const [dsNguoiDung, setDsNguoiDung] = useState([]);
  const [dsNhatKy, setDsNhatKy] = useState([]);
  const [tuKhoaNhap, setTuKhoaNhap] = useState('');
  const [tuKhoa, setTuKhoa] = useState('');
  const [locGoi, setLocGoi] = useState('all');
  const [goiNhap, setGoiNhap] = useState({});
  const [lyDo, setLyDo] = useState('');
  const [dangTai, setDangTai] = useState(true);
  const [dangCapNhat, setDangCapNhat] = useState(null);
  const [loi, setLoi] = useState('');
  const [thongBao, setThongBao] = useState('');

  const taiDuLieu = useCallback(async () => {
    setDangTai(true);
    setLoi('');
    try {
      const [kqTongQuan, kqNguoiDung, kqNhatKy] = await Promise.all([
        goiApi('/api/admin/summary'),
        goiApi(`/api/admin/users?q=${encodeURIComponent(tuKhoa)}&plan=${locGoi}`),
        goiApi('/api/admin/audit'),
      ]);
      setTongQuan(kqTongQuan.tong_quan);
      setDsNguoiDung(kqNguoiDung.ds_nguoi_dung);
      setDsNhatKy(kqNhatKy.ds_nhat_ky);
      setGoiNhap((cu) => Object.fromEntries(kqNguoiDung.ds_nguoi_dung.map((u) => [u.id, cu[u.id] ?? u.goi_dich_vu])));
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải dữ liệu quản trị.');
    } finally {
      setDangTai(false);
    }
  }, [tuKhoa, locGoi]);

  useEffect(() => { void taiDuLieu(); }, [taiDuLieu]);

  async function capNhatGoi(user) {
    const maGoiMoi = goiNhap[user.id] ?? user.goi_dich_vu;
    if (maGoiMoi === 'free' && user.goi_dich_vu === 'free') {
      setLoi('Tài khoản đang ở gói Free. Chọn một gói Pro để cấp quyền.');
      return;
    }
    if (lyDo.trim().length < 3) {
      setLoi('Hãy nhập lý do điều chỉnh (ít nhất 3 ký tự).');
      return;
    }
    const tenGoi = CAC_GOI.find((g) => g.ma === maGoiMoi)?.ten;
    if (!window.confirm(`Đổi tài khoản ${user.email} sang ${tenGoi}? Thay đổi sẽ được ghi vào nhật ký quản trị.`)) return;
    setDangCapNhat(user.id);
    setLoi('');
    try {
      await goiApi(`/api/admin/users/${user.id}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({ ma_goi: maGoiMoi, ly_do: lyDo.trim() }),
      });
      setThongBao(`Đã cập nhật gói cho ${user.email}.`);
      setLyDo('');
      await taiDuLieu();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể cập nhật gói dịch vụ.');
    } finally {
      setDangCapNhat(null);
    }
  }

  async function capNhatTrangThai(user) {
    const biKhoaMoi = !user.bi_khoa;
    const hanhDong = biKhoaMoi ? 'khóa' : 'mở khóa';
    if (!window.confirm(`Bạn có chắc muốn ${hanhDong} tài khoản ${user.email}?`)) return;

    setDangCapNhat(user.id);
    setLoi('');
    setThongBao('');
    try {
      await goiApi(`/api/admin/users/${user.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ bi_khoa: biKhoaMoi }),
      });
      setThongBao(`Đã ${hanhDong} tài khoản ${user.email}.`);
      await taiDuLieu();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : `Không thể ${hanhDong} tài khoản.`);
    } finally {
      setDangCapNhat(null);
    }
  }

  const theTongQuan = [
    { nhan: 'Tổng tài khoản', giaTri: tongQuan?.tong_tai_khoan ?? '—', icon: Users, mau: 'text-slate-700 dark:text-slate-200' },
    { nhan: 'Đang dùng Free', giaTri: tongQuan?.goi_free ?? '—', icon: BadgeCheck, mau: 'text-slate-700 dark:text-slate-200' },
    { nhan: 'Pro còn hạn', giaTri: tongQuan?.pro_con_han ?? '—', icon: Crown, mau: 'text-amber-700 dark:text-amber-400' },
    { nhan: 'Pro cấp thủ công', giaTri: tongQuan?.pro_cap_thu_cong ?? '—', icon: ShieldCheck, mau: 'text-emerald-700 dark:text-emerald-300' },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Quản trị tài khoản & gói dịch vụ</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Tra cứu tài khoản và điều chỉnh quyền Pro. Không hiển thị giao dịch, số dư hoặc dữ liệu tài chính riêng tư.</p>
          </div>
          <button type="button" onClick={() => void taiDuLieu()} disabled={dangTai} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-emerald-700">
            <RefreshCw className={`h-4 w-4 ${dangTai ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        </div>
      </section>

      <section aria-label="Tổng quan tài khoản" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {theTongQuan.map(({ nhan, giaTri, icon: Icon, mau }) => (
          <div key={nhan} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300"><span>{nhan}</span><Icon className={`h-4 w-4 ${mau}`} /></div>
            <div className={`mt-3 text-2xl font-bold tabular-nums ${mau}`}>{giaTri}</div>
          </div>
        ))}
      </section>

      {loi && <div role="alert" className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{loi}</div>}
      {thongBao && <div role="status" aria-live="polite" className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200">{thongBao}</div>}

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-semibold">Tài khoản</h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Tối đa 200 kết quả mới nhất. Mỗi lần cấp Pro thủ công có hiệu lực 30 hoặc 365 ngày và không tạo giao dịch thanh toán.</p>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); setTuKhoa(tuKhoaNhap.trim()); }} className="flex flex-wrap gap-2">
            <label className="relative">
              <span className="sr-only">Tìm theo tên, email hoặc mã tài khoản</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input value={tuKhoaNhap} onChange={(e) => setTuKhoaNhap(e.target.value)} placeholder="Tên, email hoặc ID" className="w-56 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 py-2 pl-9 pr-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700" />
            </label>
            <label>
              <span className="sr-only">Lọc theo gói</span>
              <select value={locGoi} onChange={(e) => setLocGoi(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700">
                <option value="all">Tất cả gói</option><option value="free">Free</option><option value="pro_monthly">Pro tháng</option><option value="pro_yearly">Pro năm</option>
              </select>
            </label>
            <button type="submit" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800">Tìm kiếm</button>
          </form>
        </div>

        <label className="block max-w-2xl">
          <span className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">Lý do điều chỉnh gói (bắt buộc, lưu trong nhật ký)</span>
          <input value={lyDo} onChange={(e) => setLyDo(e.target.value)} maxLength={255} placeholder="Ví dụ: cấp quyền dùng thử theo chương trình hỗ trợ" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-emerald-700" />
        </label>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full min-w-[920px] text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-600 dark:text-slate-300">
              <tr><th className="px-4 py-3">Tài khoản</th><th className="px-4 py-3">Trạng thái</th><th className="px-4 py-3">Gói hiện tại</th><th className="px-4 py-3">Hết hạn</th><th className="px-4 py-3">Gói cần đặt</th><th className="px-4 py-3">Thao tác</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {dsNguoiDung.map((user) => (
                <tr key={user.id}>
                  <td className="px-4 py-3"><div className="font-medium">{user.ho_ten}</div><div className="text-xs text-slate-600 dark:text-slate-300">{user.email} · ID {user.id}</div></td>
                  <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${user.bi_khoa ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'}`}>{user.bi_khoa ? 'Đã khóa' : 'Đang hoạt động'}</span></td>
                  <td className="px-4 py-3"><div>{CAC_GOI.find((g) => g.ma === user.goi_dich_vu)?.ten ?? user.goi_dich_vu}</div><div className="text-xs text-slate-600 dark:text-slate-300">{user.goi_dich_vu !== 'free' && user.ngay_het_han_goi && new Date(String(user.ngay_het_han_goi).replace(' ', 'T') + 'Z') <= new Date() ? 'Đã hết hạn' : user.nguon_goi_dich_vu === 'admin' ? 'Quyền admin cấp' : user.goi_dich_vu === 'free' ? 'Gói miễn phí' : 'Thanh toán'}</div></td>
                  <td className="px-4 py-3 text-xs">{dinhDangNgay(user.ngay_het_han_goi)}</td>
                  <td className="px-4 py-3"><label className="sr-only" htmlFor={`goi-user-${user.id}`}>Gói mới cho {user.email}</label><select id={`goi-user-${user.id}`} value={goiNhap[user.id] ?? user.goi_dich_vu} onChange={(e) => setGoiNhap((cu) => ({ ...cu, [user.id]: e.target.value }))} className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs">{CAC_GOI.map((goi) => <option key={goi.ma} value={goi.ma}>{goi.ten}</option>)}</select></td>
                  <td className="px-4 py-3"><div className="flex items-center gap-2"><button type="button" disabled={dangCapNhat === user.id || user.la_quan_tri} onClick={() => void capNhatGoi(user)} className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50">{dangCapNhat === user.id ? 'Đang lưu…' : 'Cập nhật'}</button>{!user.la_quan_tri && <button type="button" disabled={dangCapNhat === user.id} onClick={() => void capNhatTrangThai(user)} title={user.bi_khoa ? 'Mở khóa tài khoản' : 'Khóa tài khoản'} className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50 ${user.bi_khoa ? 'border-emerald-300 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-200 dark:hover:bg-emerald-950/50' : 'border-rose-300 text-rose-800 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-200 dark:hover:bg-rose-950/50'}`}>{user.bi_khoa ? <UnlockKeyhole className="h-3.5 w-3.5" /> : <LockKeyhole className="h-3.5 w-3.5" />}{user.bi_khoa ? 'Mở khóa' : 'Khóa'}</button>}</div></td>
                </tr>
              ))}
              {!dangTai && dsNguoiDung.length === 0 && <tr><td colSpan="6" className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-300">Không tìm thấy tài khoản phù hợp.</td></tr>}
              {dangTai && <tr><td colSpan="6" className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-300">Đang tải danh sách…</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="mb-4"><h3 className="font-semibold">Nhật ký điều chỉnh gói</h3><p className="mt-1 text-xs text-slate-600 dark:text-slate-300">100 thay đổi gần nhất, kèm tài khoản quản trị và lý do.</p></div>
        <div className="space-y-3">
          {dsNhatKy.map((dong) => <article key={dong.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-sm"><div><div className="font-medium">{dong.email_nguoi_dung}: {CAC_GOI.find((g) => g.ma === dong.goi_cu)?.ten ?? dong.goi_cu} → {CAC_GOI.find((g) => g.ma === dong.goi_moi)?.ten ?? dong.goi_moi}</div><div className="mt-1 text-xs text-slate-600 dark:text-slate-300">Lý do: {dong.ly_do} · Thực hiện bởi {dong.email_quan_tri}</div><div className="mt-1 text-xs text-slate-600 dark:text-slate-300">{dinhDangNgay(dong.ngay_tao)} · Hạn mới: {dinhDangNgay(dong.han_moi)}</div></div></article>)}
          {!dangTai && dsNhatKy.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">Chưa có điều chỉnh gói nào.</p>}
        </div>
      </section>
    </div>
  );
}
