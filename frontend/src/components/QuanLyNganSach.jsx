import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, BookOpen, ChevronLeft, ChevronRight, Crown, Lock, Pencil, PlayCircle, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { dinhDangNgayVN, dinhDangTienVND, goiApi, laLoiYeuCauNangCap, layKhoangKyLuong } from '../lib/goiApi.js';
import { ChiBaoTrangThaiDuBao } from './TongQuanTrangChu.jsx';
import { SoTienInput } from './SoTienInput.jsx';

const DANH_MUC_CHI_CO_DINH = new Set(['Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích']);

const BUOC_HUONG_DAN_NGAN_SACH = [
  { target: '[data-tour="budget-title"]', title: 'Ngân sách giúp bạn làm gì?', text: 'Đặt giới hạn chi tiêu cho từng danh mục trong một kỳ. Màn hình này theo dõi số đã chi và ước tính liệu bạn có thể vượt giới hạn hay không.' },
  { target: '[data-tour="budget-summary"]', title: 'Đọc các con số tổng quan', text: 'Tổng ví là tiền hiện có; Tổng ngân sách là phần tiền bạn dự định dành cho các danh mục; Đối soát cho biết còn dư chưa chia hay đã phân bổ quá số dư; Đã chi kỳ này là khoản chi đã ghi nhận trong kỳ.' },
  { target: '[data-tour="budget-balance"]', title: 'Cân đối phần tiền chưa chia', text: 'Số dương nghĩa là ví còn tiền chưa đưa vào ngân sách. Số âm nghĩa là tổng hạn mức đang lớn hơn số dư ví. Bạn có thể dùng nút bên cạnh để phân bổ hoặc cân đối lại.' },
  { target: '[data-tour="budget-card"]', title: 'Tiến độ và cảnh báo từng danh mục', text: 'Thanh tiến độ cùng phần trăm cho biết mức đã chi so với kế hoạch. Màu xanh là ổn, vàng là cần chú ý hoặc có nguy cơ vượt, đỏ là đã vượt. Ngân sách hiện tại là phần còn lại; “Đã chi” là số tiền đã dùng.' },
  { target: '[data-tour="budget-forecast"]', title: 'Tốc độ chi và dự báo', text: 'Với chi biến đổi, tốc độ TB/ngày dựa trên số đã chi và số ngày đã qua; Dự kiến ước tính tổng chi đến hết kỳ theo tốc độ đó. Với chi cố định, hệ thống không ngoại suy theo ngày vì khoản như tiền nhà thường phát sinh theo kỳ.' },
  { target: '[data-tour="budget-create"]', title: 'Tạo ngân sách đầu tiên', text: 'Chọn danh mục, kỳ áp dụng, tính chất cố định/biến đổi và hạn mức. Bạn cũng có thể dùng “Gợi ý 50/30/20 & 6 lọ” để bắt đầu nhanh, rồi chỉnh số tiền theo thực tế.' },
];

function docDaXemHuongDanNganSach() {
  try { return localStorage.getItem('budget_tour_seen') === 'true'; } catch { return false; }
}

function suyDienTinhChatMacDinh(maDm, dsDanhMuc) {
  const dm = dsDanhMuc.find((c) => c.id === maDm);
  return dm && DANH_MUC_CHI_CO_DINH.has(dm.ten_danh_muc) ? 'fixed' : 'variable';
}

// Màn hình Quản lý Ngân sách & Dự báo vượt hạn mức
export function QuanLyNganSach({
  dangHoatDong,
  dsDanhMuc,
  quyenHan,
  ngayChotLuong,
  khiDuLieuThayDoi,
  khiMoGoiYThongMinh,
  khiMoNangCap,
  khiMoQuangCao,
}) {
  const [dsNganSach, setDsNganSach] = useState([]);
  const [tongSoDuVi, setTongSoDuVi] = useState(0);
  const [dangTai, setDangTai] = useState(true);
  const [buocHuongDan, setBuocHuongDan] = useState(-1);
  const [vungSang, setVungSang] = useState(null);
  const [loi, setLoi] = useState(null);
  const [nhacNangCap, setNhacNangCap] = useState(null);

  const kyLuong = layKhoangKyLuong(ngayChotLuong);
  const danhMucChi = dsDanhMuc.filter((c) => c.loai_danh_muc === 'expense');

  const [moHopThoai, setMoHopThoai] = useState(false);
  const [nganSachDangSua, setNganSachDangSua] = useState(null);
  const [maDanhMuc, setMaDanhMuc] = useState(danhMucChi[0]?.id ?? 0);
  const [hanMuc, setHanMuc] = useState('');
  const [ngayBatDau, setNgayBatDau] = useState(kyLuong.ngay_bat_dau);
  const [ngayKetThuc, setNgayKetThuc] = useState(kyLuong.ngay_ket_thuc);
  const [nguongCanhBao, setNguongCanhBao] = useState('80');
  const [tinhChat, setTinhChat] = useState('variable');
  const [loiForm, setLoiForm] = useState(null);

  // Hộp thoại Cập nhật nhanh số tiền ngân sách (cộng thêm / giảm bớt / đặt lại hiện tại)
  const [nsDieuChinh, setNsDieuChinh] = useState(null);
  const [loaiDieuChinh, setLoaiDieuChinh] = useState('add');
  const [soTienDieuChinh, setSoTienDieuChinh] = useState('');
  const [loiDieuChinh, setLoiDieuChinh] = useState(null);
  const [dangDieuChinh, setDangDieuChinh] = useState(false);

  // Hộp thoại Phân bổ lại giữa 2 ngân sách
  const [nsChuyenNguon, setNsChuyenNguon] = useState(null);
  const [idNganSachDich, setIdNganSachDich] = useState('');
  const [soTienChuyen, setSoTienChuyen] = useState('');
  const [loiChuyen, setLoiChuyen] = useState(null);
  const [dangChuyen, setDangChuyen] = useState(false);

  async function taiDanhSachNganSach() {
    setDangTai(true);
    setLoi(null);
    try {
      const ketQua = await goiApi('/api/budgets');
      setDsNganSach(ketQua.ds_ngan_sach);
      setTongSoDuVi(Number(ketQua.tong_so_du_vi ?? 0));
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách ngân sách.');
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => {
    if (dangHoatDong) void taiDanhSachNganSach();
  }, [dangHoatDong]);

  useEffect(() => {
    if (dangHoatDong && !dangTai && !docDaXemHuongDanNganSach()) setBuocHuongDan(0);
  }, [dangHoatDong, dangTai]);

  useEffect(() => {
    if (buocHuongDan < 0) return undefined;
    const capNhatVungSang = () => {
      const mucTieu = document.querySelector(BUOC_HUONG_DAN_NGAN_SACH[buocHuongDan]?.target);
      if (!mucTieu) { setVungSang(null); return; }
      mucTieu.scrollIntoView({ behavior: 'smooth', block: 'center' });
      window.setTimeout(() => {
        const { top, left, width, height } = mucTieu.getBoundingClientRect();
        setVungSang({ top, left, width, height });
      }, 350);
    };
    const timer = window.setTimeout(capNhatVungSang, 80);
    window.addEventListener('resize', capNhatVungSang);
    return () => { window.clearTimeout(timer); window.removeEventListener('resize', capNhatVungSang); };
  }, [buocHuongDan, dsNganSach.length, dangTai]);

  function dongHuongDan() {
    setBuocHuongDan(-1);
    setVungSang(null);
    try { localStorage.setItem('budget_tour_seen', 'true'); } catch { /* Bỏ qua nếu bộ nhớ bị hạn chế */ }
  }

  const toiDaNganSach = quyenHan.toi_da_ngan_sach;
  const daChamGioiHan = !quyenHan.la_pro && toiDaNganSach !== null && dsNganSach.length >= toiDaNganSach;

  function moHopThoaiTaoMoi() {
    if (daChamGioiHan) {
      setNhacNangCap(
        `Gói Cơ bản giới hạn tối đa ${toiDaNganSach} ngân sách. Nâng cấp Pro hoặc xem video minh họa để mở khóa Pro 6 giờ (tối đa 3 lượt/ngày).`
      );
      return;
    }
    setNhacNangCap(null);
    setNganSachDangSua(null);
    const dmMacDinh = danhMucChi[0]?.id ?? 0;
    const kyHienTai = layKhoangKyLuong(ngayChotLuong);
    setMaDanhMuc(dmMacDinh);
    setTinhChat(suyDienTinhChatMacDinh(dmMacDinh, danhMucChi));
    setHanMuc('');
    setNgayBatDau(kyHienTai.ngay_bat_dau);
    setNgayKetThuc(kyHienTai.ngay_ket_thuc);
    setNguongCanhBao('80');
    setLoiForm(null);
    setMoHopThoai(true);
  }

  function moHopThoaiSua(ns) {
    setNganSachDangSua(ns);
    setMaDanhMuc(ns.ma_danh_muc);
    setTinhChat(ns.tinh_chat);
    setHanMuc(String(ns.han_muc));
    setNgayBatDau(ns.ngay_bat_dau);
    setNgayKetThuc(ns.ngay_ket_thuc);
    setNguongCanhBao(String(ns.nguong_canh_bao));
    setLoiForm(null);
    setMoHopThoai(true);
  }

  async function xuLyLuuNganSach(suKien) {
    suKien.preventDefault();
    setLoiForm(null);
    try {
      const duLieuGui = {
        ma_danh_muc: maDanhMuc,
        han_muc: Number(hanMuc),
        ngay_bat_dau: ngayBatDau,
        ngay_ket_thuc: ngayKetThuc,
        nguong_canh_bao: Number(nguongCanhBao),
        tinh_chat: tinhChat,
      };
      if (nganSachDangSua) {
        const ketQua = await goiApi(`/api/budgets/${nganSachDangSua.id}`, {
          method: 'PUT',
          body: JSON.stringify(duLieuGui),
        });
        setDsNganSach(ketQua.ds_ngan_sach);
        if (ketQua.tong_so_du_vi !== undefined) setTongSoDuVi(Number(ketQua.tong_so_du_vi));
        khiDuLieuThayDoi('Đã cập nhật ngân sách.');
      } else {
        const ketQua = await goiApi('/api/budgets', {
          method: 'POST',
          body: JSON.stringify(duLieuGui),
        });
        setDsNganSach(ketQua.ds_ngan_sach);
        if (ketQua.tong_so_du_vi !== undefined) setTongSoDuVi(Number(ketQua.tong_so_du_vi));
        khiDuLieuThayDoi('Đã tạo ngân sách mới.');
      }
      setMoHopThoai(false);
    } catch (err) {
      if (laLoiYeuCauNangCap(err)) {
        setMoHopThoai(false);
        setNhacNangCap(err instanceof Error ? err.message : 'Cần nâng cấp Pro để thêm ngân sách.');
      } else {
        setLoiForm(err instanceof Error ? err.message : 'Không thể lưu ngân sách.');
      }
    }
  }

  async function xuLyXoaNganSach(nganSach) {
    if (!window.confirm(`Xóa ngân sách “${nganSach.ten_danh_muc}”? Các giao dịch hiện có vẫn được giữ.`)) return;
    try {
      await goiApi(`/api/budgets/${nganSach.id}`, { method: 'DELETE' });
      await taiDanhSachNganSach();
      khiDuLieuThayDoi('Đã xóa ngân sách.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xóa ngân sách.');
    }
  }

  function moHopThoaiDieuChinh(ns) {
    setNsDieuChinh(ns);
    setLoaiDieuChinh('add');
    setSoTienDieuChinh('');
    setLoiDieuChinh(null);
  }

  async function xuLyDieuChinhNganSach(suKien) {
    suKien.preventDefault();
    if (!nsDieuChinh) return;
    setLoiDieuChinh(null);
    const soTienSo = Number(soTienDieuChinh);
    if (!Number.isFinite(soTienSo) || (loaiDieuChinh !== 'set_remaining' && soTienSo <= 0)) {
      setLoiDieuChinh('Vui lòng nhập số tiền hợp lệ.');
      return;
    }
    setDangDieuChinh(true);
    try {
      const ketQua = await goiApi(`/api/budgets/${nsDieuChinh.id}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify({ loai_dieu_chinh: loaiDieuChinh, so_tien: soTienSo }),
      });
      setDsNganSach(ketQua.ds_ngan_sach);
      if (ketQua.tong_so_du_vi !== undefined) setTongSoDuVi(Number(ketQua.tong_so_du_vi));
      setNsDieuChinh(null);
      khiDuLieuThayDoi('Đã cập nhật số tiền ngân sách.');
    } catch (err) {
      setLoiDieuChinh(err instanceof Error ? err.message : 'Không thể cập nhật ngân sách.');
    } finally {
      setDangDieuChinh(false);
    }
  }

  function moHopThoaiChuyen(ns) {
    const dichMacDinh = dsNganSach.find((item) => item.id !== ns.id);
    setNsChuyenNguon(ns);
    setIdNganSachDich(dichMacDinh ? String(dichMacDinh.id) : '');
    setSoTienChuyen('');
    setLoiChuyen(null);
  }

  async function xuLyChuyenNganSach(suKien) {
    suKien.preventDefault();
    if (!nsChuyenNguon) return;
    setLoiChuyen(null);
    const soTienSo = Number(soTienChuyen);
    if (!idNganSachDich || !Number.isFinite(soTienSo) || soTienSo <= 0) {
      setLoiChuyen('Vui lòng chọn danh mục đích và nhập số tiền lớn hơn 0.');
      return;
    }
    setDangChuyen(true);
    try {
      const ketQua = await goiApi('/api/budgets/reallocate', {
        method: 'POST',
        body: JSON.stringify({
          tu_ngan_sach_id: nsChuyenNguon.id,
          den_ngan_sach_id: Number(idNganSachDich),
          so_tien: soTienSo,
        }),
      });
      setDsNganSach(ketQua.ds_ngan_sach);
      if (ketQua.tong_so_du_vi !== undefined) setTongSoDuVi(Number(ketQua.tong_so_du_vi));
      setNsChuyenNguon(null);
      khiDuLieuThayDoi('Đã phân bổ lại ngân sách giữa hai danh mục.');
    } catch (err) {
      setLoiChuyen(err instanceof Error ? err.message : 'Không thể phân bổ lại ngân sách.');
    } finally {
      setDangChuyen(false);
    }
  }

  const tongNganSachHienTai = dsNganSach.reduce((sum, b) => sum + Number(b.con_lai || 0), 0);
  const tongDaChiKyNay = dsNganSach.reduce((sum, b) => sum + Number(b.da_chi || 0), 0);
  const tienChuaPhanBo = tongSoDuVi - tongNganSachHienTai;

  return (
    <div className="space-y-6">
      <div data-tour="budget-title" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Theo dõi hạn mức & Dự báo chi tiêu cuối kỳ
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Phân tách chi biến đổi (dự báo theo tốc độ ngày) và chi cố định (tiền nhà, hóa đơn) ·{' '}
            <span className="font-mono-num">
              {quyenHan.la_pro
                ? `${dsNganSach.length} ngân sách (Không giới hạn Pro)`
                : `Đang dùng ${dsNganSach.length}/${toiDaNganSach} ngân sách`}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setBuocHuongDan(0)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap" aria-label="Xem hướng dẫn ngân sách">
            <BookOpen className="h-4 w-4" /> Hướng dẫn
          </button>
          <button
            type="button"
            onClick={khiMoGoiYThongMinh}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {dsNganSach.length > 0 ? 'Cập nhật & Phân bổ ngân sách' : 'Gợi ý 50/30/20 & 6 lọ'}
          </button>
          <button
            type="button"
            onClick={moHopThoaiTaoMoi}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            {daChamGioiHan ? <Lock className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            Thêm ngân sách
          </button>
        </div>
      </div>

      {nhacNangCap && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 font-medium">{nhacNangCap}</div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={khiMoQuangCao}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-50"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Xem video mở Pro 6h
            </button>
            <button
              type="button"
              onClick={khiMoNangCap}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800"
            >
              <Crown className="h-3.5 w-3.5" />
              Nâng cấp Pro
            </button>
          </div>
        </div>
      )}

      {loi && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {loi}
        </div>
      )}

      {!dangTai && dsNganSach.length > 0 && (
        <div className="space-y-3">
          <div data-tour="budget-summary" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Số tiền đang sở hữu (Tổng ví)</div>
              <div className="mt-1 text-lg font-bold font-mono-num text-slate-900 dark:text-slate-100">
                {dinhDangTienVND(tongSoDuVi)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Tổng số dư hiện có trong các ví</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng ngân sách hiện tại</div>
              <div
                className={`mt-1 text-lg font-bold font-mono-num ${
                  tongNganSachHienTai < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {dinhDangTienVND(tongNganSachHienTai)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{dsNganSach.length} danh mục đang theo dõi</div>
            </div>
            <div data-tour="budget-balance" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Đối soát số dư ví</div>
              <div
                className={`mt-1 text-lg font-bold font-mono-num ${
                  tienChuaPhanBo === 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : tienChuaPhanBo > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {tienChuaPhanBo === 0
                  ? 'Khớp 100%'
                  : `${tienChuaPhanBo > 0 ? '+' : ''}${dinhDangTienVND(tienChuaPhanBo)}`}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {tienChuaPhanBo === 0
                  ? 'Tổng danh mục bằng đúng số dư ví'
                  : tienChuaPhanBo > 0
                  ? 'Tiền trong ví chưa phân bổ vào danh mục'
                  : 'Tổng ngân sách đang vượt số dư ví'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Đã chi kỳ này</div>
              <div className="mt-1 text-lg font-bold font-mono-num text-slate-900 dark:text-slate-100">
                {dinhDangTienVND(tongDaChiKyNay)}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Tổng chi tiêu phát sinh theo danh mục</div>
            </div>
          </div>

          {tienChuaPhanBo !== 0 && (
            <div
              className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                tienChuaPhanBo > 0
                  ? 'border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200'
                  : 'border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
              }`}
            >
              <span>
                {tienChuaPhanBo > 0
                  ? `Bạn còn ${dinhDangTienVND(tienChuaPhanBo)} trong ví chưa phân bổ vào các danh mục để khớp với số tiền đang sở hữu.`
                  : `Tổng ngân sách các danh mục đang cao hơn số tiền hiện có trong ví ${dinhDangTienVND(Math.abs(tienChuaPhanBo))}. Hãy điều chỉnh lại hạn mức cho khớp.`}
              </span>
              <button
                type="button"
                onClick={khiMoGoiYThongMinh}
                className="rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
              >
                {tienChuaPhanBo > 0 ? 'Phân bổ phần chưa chia' : 'Cân đối lại ngân sách'}
              </button>
            </div>
          )}
        </div>
      )}

      {dangTai ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      ) : dsNganSach.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có ngân sách nào được thiết lập.</p>
          <button
            data-tour="budget-create"
            type="button"
            onClick={moHopThoaiTaoMoi}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Thiết lập ngân sách đầu tiên
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {dsNganSach.map((b) => (
            <div key={b.id} data-tour="budget-card" className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-xs shrink-0" style={{ backgroundColor: b.mau_danh_muc }} />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{b.ten_danh_muc}</h3>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {dinhDangNgayVN(b.ngay_bat_dau)} – {dinhDangNgayVN(b.ngay_ket_thuc)} · Đã qua {b.so_ngay_da_qua}/{b.tong_so_ngay} ngày ·{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {b.tinh_chat === 'fixed' ? 'Chi cố định' : 'Chi biến đổi'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => moHopThoaiDieuChinh(b)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Cập nhật / Điều chỉnh ngân sách"
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Cập nhật
                  </button>
                  {dsNganSach.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => moHopThoaiChuyen(b)}
                      className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                      title="Phân bổ lại sang danh mục khác"
                    >
                      <ArrowLeftRight className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => moHopThoaiSua(b)}
                    className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                    title="Chỉnh sửa thông tin"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => xuLyXoaNganSach(b)}
                    className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                    title="Xóa"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <ChiBaoTrangThaiDuBao trangThai={b.trang_thai_du_bao} nhan={b.nhan_du_bao} />
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{b.phan_tram_su_dung}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      b.trang_thai_du_bao === 'exceeded'
                        ? 'bg-rose-600'
                        : b.trang_thai_du_bao === 'forecast_exceed' || b.trang_thai_du_bao === 'warning'
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, b.phan_tram_su_dung)}%` }}
                  />
                </div>
              </div>

              <div data-tour="budget-forecast" className="grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Ngân sách hiện tại</div>
                  <div
                    className={`font-mono-num mt-0.5 font-semibold ${
                      b.con_lai < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {dinhDangTienVND(b.con_lai)}
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                    Kế hoạch: {dinhDangTienVND(b.han_muc)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Đã chi kỳ này</div>
                  <div className="font-mono-num mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                    {dinhDangTienVND(b.da_chi)}
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                    {b.phan_tram_su_dung}% kế hoạch
                  </div>
                </div>
                {b.tinh_chat === 'fixed' ? (
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Tính chất khoản chi</div>
                    <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">Chi cố định</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {b.da_chi > b.han_muc ? 'Đã vượt hạn mức' : 'Thu chi theo kỳ'}
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Tốc độ TB / ngày</div>
                    <div className="font-mono-num mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                      {b.trang_thai_du_bao === 'insufficient_data' ? '—' : dinhDangTienVND(b.trung_binh_ngay)}
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                      Dự kiến: {b.trang_thai_du_bao === 'insufficient_data' ? '—' : dinhDangTienVND(b.du_kien_cuoi_ky)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {nsDieuChinh && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cập nhật ngân sách: {nsDieuChinh.ten_danh_muc}
              </h3>
              <button
                type="button"
                onClick={() => setNsDieuChinh(null)}
                className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Ngân sách hiện tại:</span>
                <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                  {dinhDangTienVND(nsDieuChinh.con_lai)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Đã chi kỳ này:</span>
                <span className="font-mono-num text-slate-700 dark:text-slate-300">
                  {dinhDangTienVND(nsDieuChinh.da_chi)}
                </span>
              </div>
            </div>
            {loiDieuChinh && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                {loiDieuChinh}
              </div>
            )}
            <form onSubmit={xuLyDieuChinhNganSach} className="space-y-4">
              <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {[
                  { id: 'add', nhan: 'Cộng thêm (+)' },
                  { id: 'subtract', nhan: 'Giảm bớt (-)' },
                  { id: 'set_remaining', nhan: 'Đặt lại hiện tại' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLoaiDieuChinh(opt.id)}
                    className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                      loaiDieuChinh === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.nhan}
                  </button>
                ))}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {loaiDieuChinh === 'set_remaining' ? 'Số tiền ngân sách hiện tại mong muốn (VNĐ)' : 'Số tiền điều chỉnh (VNĐ)'}
                </label>
                <SoTienInput
                  required
                  value={soTienDieuChinh}
                  onChange={setSoTienDieuChinh}
                  placeholder="Ví dụ: 2200000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
                {soTienDieuChinh !== '' && Number.isFinite(Number(soTienDieuChinh)) && (
                  <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                    Ngân sách hiện tại sau cập nhật:{' '}
                    <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
                      {dinhDangTienVND(
                        loaiDieuChinh === 'add'
                          ? Number(nsDieuChinh.con_lai) + Number(soTienDieuChinh)
                          : loaiDieuChinh === 'subtract'
                          ? Math.max(0, Number(nsDieuChinh.han_muc) - Number(soTienDieuChinh)) - Number(nsDieuChinh.da_chi)
                          : Number(soTienDieuChinh)
                      )}
                    </strong>
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNsDieuChinh(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={dangDieuChinh}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {dangDieuChinh ? 'Đang lưu...' : 'Áp dụng cập nhật'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {nsChuyenNguon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Phân bổ lại từ: {nsChuyenNguon.ten_danh_muc}
              </h3>
              <button
                type="button"
                onClick={() => setNsChuyenNguon(null)}
                className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {loiChuyen && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300">
                {loiChuyen}
              </div>
            )}
            <form onSubmit={xuLyChuyenNganSach} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Chuyển sang danh mục
                </label>
                <select
                  required
                  value={idNganSachDich}
                  onChange={(e) => setIdNganSachDich(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  {dsNganSach
                    .filter((item) => item.id !== nsChuyenNguon.id)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.ten_danh_muc} (Hiện tại: {dinhDangTienVND(item.con_lai)})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Số tiền chuyển phân bổ (VNĐ)
                </label>
                <SoTienInput
                  required
                  value={soTienChuyen}
                  onChange={setSoTienChuyen}
                  placeholder="Ví dụ: 500000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNsChuyenNguon(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={dangChuyen}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {dangChuyen ? 'Đang chuyển...' : 'Xác nhận phân bổ lại'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {moHopThoai && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {nganSachDangSua ? 'Chỉnh sửa ngân sách' : 'Thêm ngân sách mới'}
              </h3>
              <button
                type="button"
                onClick={() => setMoHopThoai(false)}
                className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {loiForm && (
              <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {loiForm}
              </div>
            )}
            <form onSubmit={xuLyLuuNganSach} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Danh mục chi tiêu</label>
                <select
                  required
                  value={maDanhMuc}
                  onChange={(e) => {
                    const dmMoi = Number(e.target.value);
                    setMaDanhMuc(dmMoi);
                    if (!nganSachDangSua) {
                      setTinhChat(suyDienTinhChatMacDinh(dmMoi, danhMucChi));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  {danhMucChi.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ten_danh_muc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Tính chất ngân sách
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTinhChat('variable')}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      tinhChat === 'variable'
                        ? 'border-slate-900 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div>Chi biến đổi</div>
                    <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                      Ăn uống, mua sắm, đi lại
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTinhChat('fixed')}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      tinhChat === 'fixed'
                        ? 'border-slate-900 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <div>Chi cố định</div>
                    <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                      Tiền nhà, điện nước, học phí
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Hạn mức ngân sách (VNĐ)</label>
                <SoTienInput
                  required
                  value={hanMuc}
                  onChange={setHanMuc}
                  placeholder="Ví dụ: 3000000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày bắt đầu</label>
                  <input
                    type="date"
                    required
                    value={ngayBatDau}
                    onChange={(e) => setNgayBatDau(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày kết thúc</label>
                  <input
                    type="date"
                    required
                    value={ngayKetThuc}
                    onChange={(e) => setNgayKetThuc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngưỡng cảnh báo (%)</label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={nguongCanhBao}
                  onChange={(e) => setNguongCanhBao(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoHopThoai(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu ngân sách
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {buocHuongDan >= 0 && (
        createPortal(<>
          {vungSang ? (
            <>
              <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] bg-slate-950/65" style={{ height: Math.max(0, vungSang.top - 5) }} aria-hidden="true" />
              <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-[60] bg-slate-950/65" style={{ top: Math.min(window.innerHeight, vungSang.top + vungSang.height + 5) }} aria-hidden="true" />
              <div className="pointer-events-none fixed left-0 z-[60] bg-slate-950/65" style={{ top: Math.max(0, vungSang.top - 5), width: Math.max(0, vungSang.left - 5), height: vungSang.height + 10 }} aria-hidden="true" />
              <div className="pointer-events-none fixed right-0 z-[60] bg-slate-950/65" style={{ top: Math.max(0, vungSang.top - 5), left: Math.min(window.innerWidth, vungSang.left + vungSang.width + 5), height: vungSang.height + 10 }} aria-hidden="true" />
            </>
          ) : (
            <div className="pointer-events-none fixed inset-0 z-[60] bg-slate-950/65" aria-hidden="true" />
          )}
          {vungSang && (
            <div
              className="pointer-events-none fixed z-[61] rounded-xl border-2 border-emerald-400 transition-all duration-300"
              style={{ top: vungSang.top - 5, left: vungSang.left - 5, width: vungSang.width + 10, height: vungSang.height + 10 }}
              aria-hidden="true"
            />
          )}
          <section role="dialog" aria-modal="true" aria-labelledby="tieu-de-tour-ngan-sach" className="fixed bottom-5 left-1/2 z-[62] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-2xl sm:bottom-8 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">Hướng dẫn ngân sách · {buocHuongDan + 1}/{BUOC_HUONG_DAN_NGAN_SACH.length}</div>
                <h3 id="tieu-de-tour-ngan-sach" className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">{BUOC_HUONG_DAN_NGAN_SACH[buocHuongDan].title}</h3>
              </div>
              <button type="button" onClick={dongHuongDan} className="rounded-md p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Đóng hướng dẫn"><X className="h-5 w-5" /></button>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{BUOC_HUONG_DAN_NGAN_SACH[buocHuongDan].text}</p>
            <div className="mt-5 flex items-center justify-between">
              <button type="button" onClick={() => setBuocHuongDan((buoc) => Math.max(0, buoc - 1))} disabled={buocHuongDan === 0} className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:invisible dark:text-slate-200 dark:hover:bg-slate-800"><ChevronLeft className="h-4 w-4" /> Trước</button>
              <button type="button" onClick={() => buocHuongDan === BUOC_HUONG_DAN_NGAN_SACH.length - 1 ? dongHuongDan() : setBuocHuongDan((buoc) => buoc + 1)} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white">{buocHuongDan === BUOC_HUONG_DAN_NGAN_SACH.length - 1 ? 'Hoàn tất' : 'Tiếp'}{buocHuongDan < BUOC_HUONG_DAN_NGAN_SACH.length - 1 && <ChevronRight className="h-4 w-4" />}</button>
            </div>
          </section>
        </>, document.body)
      )}
    </div>
  );
}
