import { useEffect, useState } from 'react';
import { ArrowDownUp, CircleAlert, RefreshCw } from 'lucide-react';

const API_TY_GIA = 'https://api.frankfurter.dev/v2';
const TIEN_TE_MAC_DINH = [
  { iso_code: 'VND', name: 'Vietnamese Đồng', symbol: '₫', type: 'currency' },
  { iso_code: 'USD', name: 'United States Dollar', symbol: '$', type: 'currency' },
  { iso_code: 'EUR', name: 'Euro', symbol: '€', type: 'currency' },
  { iso_code: 'JPY', name: 'Japanese Yen', symbol: '¥', type: 'currency' },
  { iso_code: 'KRW', name: 'South Korean Won', symbol: '₩', type: 'currency' },
  { iso_code: 'CNY', name: 'Chinese Yuan', symbol: '¥', type: 'currency' },
  { iso_code: 'THB', name: 'Thai Baht', symbol: '฿', type: 'currency' },
  { iso_code: 'SGD', name: 'Singapore Dollar', symbol: '$', type: 'currency' },
  { iso_code: 'GBP', name: 'British Pound', symbol: '£', type: 'currency' },
  { iso_code: 'AUD', name: 'Australian Dollar', symbol: '$', type: 'currency' },
  { iso_code: 'CAD', name: 'Canadian Dollar', symbol: '$', type: 'currency' },
];

function dinhDangSo(giaTri, soChuSoLeToiDa = 2) {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: soChuSoLeToiDa }).format(giaTri);
}

function dinhDangNgay(ngay) {
  const khop = String(ngay ?? '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return khop ? `${khop[3]}/${khop[2]}/${khop[1]}` : ngay;
}

export function TraCuuTiGia({ dangHoatDong }) {
  const [dsTienTe, setDsTienTe] = useState(TIEN_TE_MAC_DINH);
  const [maTienNguon, setMaTienNguon] = useState('VND');
  const [maTienDich, setMaTienDich] = useState('USD');
  const [soTien, setSoTien] = useState('1000000');
  const [tyGia, setTyGia] = useState(null);
  const [dangTai, setDangTai] = useState(false);
  const [loi, setLoi] = useState('');
  const [lanCapNhat, setLanCapNhat] = useState(0);

  const soTienHopLe = Number(soTien);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_TY_GIA}/currencies`, { signal: controller.signal })
      .then((phanHoi) => {
        if (!phanHoi.ok) throw new Error('Không tải được danh sách tiền tệ.');
        return phanHoi.json();
      })
      .then((ds) => {
        const dsHopLe = ds.filter((t) => t.type === 'currency' && t.iso_code);
        if (dsHopLe.length) setDsTienTe(dsHopLe.sort((a, b) => a.iso_code.localeCompare(b.iso_code)));
      })
      .catch(() => {
        // Có sẵn một số tiền tệ phổ biến để trang vẫn sử dụng được nếu danh sách API tạm lỗi.
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!dangHoatDong) return undefined;
    const controller = new AbortController();
    setDangTai(true);
    setLoi('');
    setTyGia(null);
    fetch(`${API_TY_GIA}/rate/${encodeURIComponent(maTienNguon)}/${encodeURIComponent(maTienDich)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then(async (phanHoi) => {
        const duLieu = await phanHoi.json().catch(() => ({}));
        if (!phanHoi.ok) throw new Error(duLieu.message || 'Không tra cứu được tỷ giá cho cặp tiền này.');
        return duLieu;
      })
      .then((duLieu) => setTyGia(duLieu))
      .catch((err) => {
        if (err.name !== 'AbortError') setLoi(err instanceof Error ? err.message : 'Không thể tải tỷ giá. Kiểm tra kết nối rồi thử lại.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setDangTai(false);
      });
    return () => controller.abort();
  }, [dangHoatDong, maTienNguon, maTienDich, lanCapNhat]);

  function doiChieuTien() {
    setMaTienNguon(maTienDich);
    setMaTienDich(maTienNguon);
  }

  const ketQua = tyGia && Number.isFinite(soTienHopLe) ? soTienHopLe * tyGia.rate : null;
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">Tra cứu tỷ giá</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Tra cứu tỷ giá tham khảo và quy đổi nhanh giữa các loại tiền tệ.</p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="grid items-end gap-3 md:grid-cols-[1fr_auto_1fr]">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Từ tiền tệ
            <select value={maTienNguon} onChange={(e) => setMaTienNguon(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-400">
              {dsTienTe.map((t) => <option key={t.iso_code} value={t.iso_code}>{t.iso_code} · {t.name}</option>)}
            </select>
          </label>
          <button type="button" onClick={doiChieuTien} aria-label="Đổi chiều quy đổi" title="Đổi chiều quy đổi" className="mx-auto mb-0.5 rounded-full border border-slate-200 p-3 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            <ArrowDownUp className="h-4 w-4" />
          </button>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Sang tiền tệ
            <select value={maTienDich} onChange={(e) => setMaTienDich(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-slate-400">
              {dsTienTe.map((t) => <option key={t.iso_code} value={t.iso_code}>{t.iso_code} · {t.name}</option>)}
            </select>
          </label>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Số tiền cần quy đổi
            <div className="mt-2 flex overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:border-slate-400">
              <input type="number" min="0" step="any" inputMode="decimal" value={soTien} onChange={(e) => setSoTien(e.target.value)} className="min-w-0 flex-1 bg-transparent px-3.5 py-3 text-lg font-semibold text-slate-900 outline-none dark:text-slate-100" placeholder="Nhập số tiền" />
              <span className="flex items-center border-l border-slate-200 px-3 text-sm font-semibold text-slate-500 dark:border-slate-700">{maTienNguon}</span>
            </div>
          </label>
          <button type="button" onClick={() => setLanCapNhat((n) => n + 1)} disabled={dangTai} className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
            <RefreshCw className={`h-4 w-4 ${dangTai ? 'animate-spin' : ''}`} /> Cập nhật tỷ giá
          </button>
        </div>

        {dangTai && <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">Đang tải tỷ giá tham khảo...</p>}
        {loi && <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />{loi}</div>}
        {tyGia && !dangTai && !loi && (
          <div className="mt-5 rounded-2xl bg-slate-50 p-5 dark:bg-slate-950/70 sm:p-6">
            <div className="text-sm text-slate-500 dark:text-slate-400">{dinhDangSo(soTienHopLe || 0)} {maTienNguon} tương đương</div>
            <div className="mt-1 break-words text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
              {ketQua === null ? '—' : dinhDangSo(ketQua, 4)} <span className="text-2xl">{maTienDich}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
              <span>1 {maTienNguon} = {dinhDangSo(tyGia.rate, 8)} {maTienDich}</span>
              {tyGia.rate > 0 && <span>1 {maTienDich} ≈ {dinhDangSo(1 / tyGia.rate, 4)} {maTienNguon}</span>}
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Ngày dữ liệu: {dinhDangNgay(tyGia.date)} · Tỷ giá tham khảo từ Frankfurter, không phải giá mua/bán của ngân hàng.</p>
          </div>
        )}
      </section>

      <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
        Tỷ giá tham khảo được cập nhật theo nguồn dữ liệu ngày làm việc; số tiền quy đổi chỉ để tham khảo. Giao dịch thực tế có thể áp dụng tỷ giá và phí riêng của ngân hàng hoặc đơn vị thanh toán.
      </p>
    </div>
  );
}
