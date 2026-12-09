import { useMemo, useState } from 'react';
import { FileSpreadsheet, Upload, X } from 'lucide-react';
import { goiApi, dinhDangTienVND } from '../lib/goiApi.js';

const TRUONG = [
  { id: 'ngay', nhan: 'Ngày giao dịch', batBuoc: true, tuKhoa: /date|ngày|ngay|time/i },
  { id: 'so_tien', nhan: 'Số tiền', tuKhoa: /amount|số tiền|so tien|value/i },
  { id: 'ghi_no', nhan: 'Tiền ra / Ghi nợ', tuKhoa: /debit|ghi nợ|ghi no|tiền ra|tien ra/i },
  { id: 'ghi_co', nhan: 'Tiền vào / Ghi có', tuKhoa: /credit|ghi có|ghi co|tiền vào|tien vao/i },
  { id: 'loai', nhan: 'Loại thu/chi', tuKhoa: /type|loại|loai|direction/i },
  { id: 'ghi_chu', nhan: 'Nội dung', tuKhoa: /description|memo|nội dung|noi dung|ghi chú|ghi chu|details/i },
];

function docSoTien(giaTri) {
  if (typeof giaTri === 'number') return giaTri;
  let chuoi = String(giaTri ?? '').trim().replace(/[^\d,.-]/g, '');
  if (!chuoi) return NaN;
  const viTriPhay = chuoi.lastIndexOf(',');
  const viTriCham = chuoi.lastIndexOf('.');
  if (viTriPhay >= 0 && viTriCham >= 0) {
    const thapPhan = Math.max(viTriPhay, viTriCham);
    chuoi = chuoi.slice(0, thapPhan).replace(/[,.]/g, '') + '.' + chuoi.slice(thapPhan + 1).replace(/[,.]/g, '');
  } else if (viTriPhay >= 0) {
    chuoi = chuoi.includes('.') ? chuoi.replace(/,/g, '') : chuoi.replace(',', '.');
  } else if ((chuoi.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(chuoi)) {
    chuoi = chuoi.replace(/\./g, '');
  }
  return Number(chuoi);
}

function docNgay(giaTri, xlsx) {
  if (giaTri instanceof Date && !Number.isNaN(giaTri.valueOf())) {
    return `${giaTri.getFullYear()}-${String(giaTri.getMonth() + 1).padStart(2, '0')}-${String(giaTri.getDate()).padStart(2, '0')}`;
  }
  if (typeof giaTri === 'number') {
    const ngay = xlsx.SSF.parse_date_code(giaTri);
    if (ngay) return `${ngay.y}-${String(ngay.m).padStart(2, '0')}-${String(ngay.d).padStart(2, '0')}`;
  }
  const chuoi = String(giaTri ?? '').trim();
  let khop = chuoi.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (khop) return `${khop[3]}-${khop[2].padStart(2, '0')}-${khop[1].padStart(2, '0')}`;
  khop = chuoi.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return khop ? `${khop[1]}-${khop[2].padStart(2, '0')}-${khop[3].padStart(2, '0')}` : '';
}

function docLoai(giaTri) {
  const chuoi = String(giaTri ?? '').trim().toLocaleLowerCase('vi');
  if (/income|credit|thu nhập|thu nhap|tiền vào|tiền nhận|ghi có|ghi co|\bthu\b/.test(chuoi)) return 'income';
  if (/expense|debit|chi tiêu|chi tieu|tiền ra|ghi nợ|ghi no|\bchi\b/.test(chuoi)) return 'expense';
  return '';
}

export function NhapExcelGiaoDich({ dsVi, dsDanhMuc, khiDong, khiNhapXong }) {
  const [tenTep, setTenTep] = useState('');
  const [cot, setCot] = useState({});
  const [cacCot, setCacCot] = useState([]);
  const [cacDong, setCacDong] = useState([]);
  const [maVi, setMaVi] = useState(dsVi[0]?.id ?? '');
  const [dmThu, setDmThu] = useState(dsDanhMuc.find((dm) => dm.loai_danh_muc === 'income')?.id ?? '');
  const [dmChi, setDmChi] = useState(dsDanhMuc.find((dm) => dm.loai_danh_muc === 'expense')?.id ?? '');
  const [loaiMacDinh, setLoaiMacDinh] = useState('expense');
  const [loi, setLoi] = useState('');
  const [dangNhap, setDangNhap] = useState(false);
  const [thuVienExcel, setThuVienExcel] = useState(null);

  const dsDanhMucThu = dsDanhMuc.filter((dm) => dm.loai_danh_muc === 'income');
  const dsDanhMucChi = dsDanhMuc.filter((dm) => dm.loai_danh_muc === 'expense');
  const dsDaChon = Object.values(cot).filter(Boolean);
  const coCotSoTien = Boolean(cot.so_tien || cot.ghi_no || cot.ghi_co);
  const coDuCotTien = Boolean(cot.so_tien || (cot.ghi_no && cot.ghi_co));

  const dsChuanHoa = useMemo(() => cacDong.map((dong) => {
    const lay = (truong) => cot[truong] ? dong[cot[truong]] : '';
    const giaTriSoTien = cot.so_tien ? docSoTien(lay('so_tien')) : NaN;
    const ghiNo = cot.ghi_no ? Math.abs(docSoTien(lay('ghi_no')) || 0) : 0;
    const ghiCo = cot.ghi_co ? Math.abs(docSoTien(lay('ghi_co')) || 0) : 0;
    let loai = cot.loai ? docLoai(lay('loai')) : '';
    const loaiKhongNhanDien = Boolean(cot.loai && String(lay('loai') ?? '').trim() && !loai);
    let soTien = Number.isFinite(giaTriSoTien) ? Math.abs(giaTriSoTien) : (ghiNo || ghiCo);
    if (!loai) {
      if (ghiNo && !ghiCo) loai = 'expense';
      else if (ghiCo && !ghiNo) loai = 'income';
      else if (Number.isFinite(giaTriSoTien) && giaTriSoTien < 0) loai = 'expense';
      else if (Number.isFinite(giaTriSoTien) && cot.loai) loai = loaiMacDinh;
      else loai = loaiMacDinh;
    }
    const ngay = docNgay(lay('ngay'), thuVienExcel);
    const ghiChu = String(lay('ghi_chu') ?? '').trim();
    const xungDotTien = Boolean(ghiNo && ghiCo);
    const hopLe = Boolean(ngay) && Number.isFinite(soTien) && soTien > 0 && !loaiKhongNhanDien && !xungDotTien &&
      (loai === 'income' ? Boolean(dmThu) : Boolean(dmChi));
    return { ngay_giao_dich: ngay, so_tien: soTien, loai_giao_dich: loai,
      ma_danh_muc: Number(loai === 'income' ? dmThu : dmChi), ma_vi: Number(maVi),
      ghi_chu: ghiChu, hop_le: hopLe };
  }), [cacDong, cot, loaiMacDinh, dmThu, dmChi, maVi, thuVienExcel]);

  async function xuLyChonTep(tep) {
    if (!tep) return;
    setLoi('');
    setTenTep(tep.name);
    try {
      const duLieu = await tep.arrayBuffer();
      const XLSX = await import('xlsx');
      setThuVienExcel(XLSX);
      const workbook = XLSX.read(duLieu, { type: 'array', cellDates: true });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const dong = XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: true });
      if (!dong.length) throw new Error('Sheet đầu tiên không có dòng dữ liệu.');
      const cacCotMoi = Object.keys(dong[0]);
      if (!cacCotMoi.length) throw new Error('Không nhận diện được hàng tiêu đề trong file.');
      const cotMoi = {};
      for (const truong of TRUONG) {
        const khop = cacCotMoi.find((tenCot) => truong.tuKhoa.test(tenCot));
        if (khop) cotMoi[truong.id] = khop;
      }
      setCacCot(cacCotMoi);
      setCacDong(dong);
      setCot(cotMoi);
    } catch (err) {
      setCacDong([]);
      setLoi(err instanceof Error ? err.message : 'Không đọc được file Excel.');
    }
  }

  async function xuLyNhap() {
    setLoi('');
    if (!coDuCotTien) return setLoi('Hãy chọn cột Số tiền, hoặc chọn cả cột Tiền ra và Tiền vào.');
    if (!cot.ngay) return setLoi('Hãy chọn cột ngày giao dịch.');
    if (dsChuanHoa.some((gd) => !gd.hop_le)) return setLoi('Có dòng thiếu ngày, số tiền hoặc danh mục phù hợp. Hãy sửa ghép cột và kiểm tra lại.');
    setDangNhap(true);
    try {
      const kq = await goiApi('/api/transactions/import', {
        method: 'POST',
        body: JSON.stringify({ giao_dich: dsChuanHoa.map(({ hop_le, ...gd }) => gd) }),
      });
      khiNhapXong(kq.message);
      khiDong();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể nhập giao dịch.');
    } finally {
      setDangNhap(false);
    }
  }

  const selectClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100';
  const truongTien = TRUONG.filter((t) => ['so_tien', 'ghi_no', 'ghi_co'].includes(t.id));
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && !dangNhap && khiDong()}>
      <section className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <header className="flex items-start justify-between gap-4">
          <div className="flex gap-3"><FileSpreadsheet className="mt-1 h-6 w-6 text-emerald-600"/><div><h2 className="text-lg font-semibold">Nhập giao dịch từ Excel</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Ghép các cột trong file với thông tin giao dịch, xem trước rồi xác nhận nhập.</p></div></div>
          <button className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={khiDong} aria-label="Đóng"><X className="h-5 w-5"/></button>
        </header>
        {!cacDong.length ? (
          <label className="mt-6 flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-slate-300 px-6 py-12 text-center hover:border-emerald-500 dark:border-slate-700">
            <Upload className="mb-3 h-8 w-8 text-slate-400"/><span className="font-medium">Chọn file .xlsx, .xls hoặc .csv</span><span className="mt-1 text-sm text-slate-500">File được đọc ngay trong trình duyệt</span>
            <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => xuLyChonTep(e.target.files?.[0])}/>
          </label>
        ) : (
          <>
            <p className="mt-5 text-sm text-slate-600 dark:text-slate-300">Tệp: <strong>{tenTep}</strong> · {cacDong.length} dòng</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[TRUONG[0], ...truongTien, TRUONG[4], TRUONG[5]].map((truong) => (
                <label key={truong.id} className="text-xs font-medium text-slate-600 dark:text-slate-300">{truong.nhan}{truong.batBuoc ? ' *' : ''}
                  <select value={cot[truong.id] || ''} onChange={(e) => setCot((truoc) => ({ ...truoc, [truong.id]: e.target.value }))} className={selectClass}>
                    <option value="">— Không chọn —</option>{cacCot.map((ten) => <option key={ten} value={ten} disabled={dsDaChon.includes(ten) && cot[truong.id] !== ten}>{ten}</option>)}
                  </select>
                </label>
              ))}
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Nguồn tiền<select value={maVi} onChange={(e) => setMaVi(e.target.value)} className={selectClass}>{dsVi.map((vi) => <option key={vi.id} value={vi.id}>{vi.ten_vi}</option>)}</select></label>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Danh mục thu mặc định<select value={dmThu} onChange={(e) => setDmThu(e.target.value)} className={selectClass}><option value="">Chưa chọn</option>{dsDanhMucThu.map((dm) => <option key={dm.id} value={dm.id}>{dm.ten_danh_muc}</option>)}</select></label>
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Danh mục chi mặc định<select value={dmChi} onChange={(e) => setDmChi(e.target.value)} className={selectClass}><option value="">Chưa chọn</option>{dsDanhMucChi.map((dm) => <option key={dm.id} value={dm.id}>{dm.ten_danh_muc}</option>)}</select></label>
              {!cot.loai && !(cot.ghi_no || cot.ghi_co) && <label className="text-xs font-medium text-slate-600 dark:text-slate-300">Loại giao dịch mặc định<select value={loaiMacDinh} onChange={(e) => setLoaiMacDinh(e.target.value)} className={selectClass}><option value="expense">Chi tiêu</option><option value="income">Thu nhập</option></select></label>}
            </div>
            <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-xs dark:bg-slate-800"><tr><th className="p-3">#</th><th className="p-3">Ngày</th><th className="p-3">Loại</th><th className="p-3">Số tiền</th><th className="p-3">Nội dung</th><th className="p-3">Kiểm tra</th></tr></thead><tbody>{dsChuanHoa.slice(0, 8).map((gd, i) => <tr key={i} className="border-t border-slate-100 dark:border-slate-800"><td className="p-3">{i + 1}</td><td className="p-3">{gd.ngay_giao_dich || '—'}</td><td className="p-3">{gd.loai_giao_dich === 'income' ? 'Thu' : 'Chi'}</td><td className="p-3">{gd.so_tien > 0 ? dinhDangTienVND(gd.so_tien) : '—'}</td><td className="max-w-xs truncate p-3">{gd.ghi_chu || '—'}</td><td className={gd.hop_le ? 'p-3 text-emerald-600' : 'p-3 text-rose-600'}>{gd.hop_le ? 'Hợp lệ' : 'Thiếu/sai dữ liệu'}</td></tr>)}</tbody></table>{cacDong.length > 8 && <p className="p-3 text-xs text-slate-500">Đang xem trước 8/{cacDong.length} dòng.</p>}</div>
          </>
        )}
        {loi && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{loi}</p>}
        <footer className="mt-5 flex flex-wrap justify-end gap-2"><button type="button" onClick={khiDong} className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700">Hủy</button>{cacDong.length > 0 && <button type="button" onClick={xuLyNhap} disabled={dangNhap || !coCotSoTien || !maVi} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900">{dangNhap ? 'Đang nhập...' : `Nhập ${cacDong.length} giao dịch`}</button>}</footer>
      </section>
    </div>
  );
}
