import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Crown, Lock, Pencil, PlayCircle, Plus, Search, Trash2, X } from 'lucide-react';
import {
  dinhDangNgayVN,
  docSoTienVND,
  dinhDangTienVND,
  goiApi,
  laLoiYeuCauNangCap,
  layKhoangBayNgayGanNhat,
  layKhoangThangHienTai,
  layKhoangQuyHienTai,
  layNgayHomNayISO,
} from '../lib/goiApi.js';
import { SoTienInput } from './SoTienInput.jsx';

// Màn hình Quản lý Giao dịch Thu nhập & Chi tiêu
export function QuanLyGiaoDich({ dangHoatDong, dsVi, dsDanhMuc, dsMau, quyenHan, khiDuLieuThayDoi, khiMoNangCap, khiMoQuangCao }) {
  const khoangBayNgay = layKhoangBayNgayGanNhat();
  const khoangThang = layKhoangThangHienTai();
  const khoangMacDinh = quyenHan.la_pro
    ? khoangThang
    : { ngay_bat_dau: khoangBayNgay.ngay_ket_thuc, ngay_ket_thuc: khoangBayNgay.ngay_ket_thuc };
  const [cheDoKhoang, setCheDoKhoang] = useState(quyenHan.la_pro ? 'month' : 'day');
  const [dsGiaoDich, setDsGiaoDich] = useState([]);
  const [phanTrang, setPhanTrang] = useState({ trang: 1, gioi_han: 20, tong_so: 0, tong_so_trang: 1 });
  const [tongHop, setTongHop] = useState({ tong_thu: 0, tong_chi: 0 });
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);
  const [nhacNangCap, setNhacNangCap] = useState(null);

  // Bộ lọc & Phân trang
  const [tuKhoa, setTuKhoa] = useState('');
  const [locLoai, setLocLoai] = useState('all');
  const [locVi, setLocVi] = useState('');
  const [locDanhMuc, setLocDanhMuc] = useState('');
  const [ngayBatDau, setNgayBatDau] = useState(khoangMacDinh.ngay_bat_dau);
  const [ngayKetThuc, setNgayKetThuc] = useState(khoangMacDinh.ngay_ket_thuc);
  const [trang, setTrang] = useState(1);
  const [gioiHan, setGioiHan] = useState(20);

  // Trạng thái hộp thoại Thêm / Sửa
  const [moHopThoai, setMoHopThoai] = useState(false);
  const [giaoDichDangSua, setGiaoDichDangSua] = useState(null);
  const [loaiGd, setLoaiGd] = useState('expense');
  const [maVi, setMaVi] = useState(dsVi[0]?.id ?? 0);
  const [maDanhMuc, setMaDanhMuc] = useState(0);
  const [soTien, setSoTien] = useState('');
  const [phiPhatSinh, setPhiPhatSinh] = useState('');
  const [lyDoPhatSinh, setLyDoPhatSinh] = useState('');
  const [ngayGd, setNgayGd] = useState(layNgayHomNayISO());
  const [ghiChu, setGhiChu] = useState('');
  const [luuThanhMau, setLuuThanhMau] = useState(false);
  const [tenMau, setTenMau] = useState('');
  const [loiForm, setLoiForm] = useState(null);
  const [dangLuu, setDangLuu] = useState(false);

  const taiDanhSachGiaoDich = useCallback(async () => {
    setDangTai(true);
    setLoi(null);
    try {
      const thamSo = new URLSearchParams();
      if (cheDoKhoang === 'all') thamSo.set('allTime', '1');
      else {
        if (ngayBatDau) thamSo.set('startDate', ngayBatDau);
        if (ngayKetThuc) thamSo.set('endDate', ngayKetThuc);
      }
      if (locLoai !== 'all') thamSo.set('type', locLoai);
      if (locVi) thamSo.set('walletId', locVi);
      if (locDanhMuc) thamSo.set('categoryId', locDanhMuc);
      if (tuKhoa.trim()) thamSo.set('search', tuKhoa.trim());
      thamSo.set('page', String(trang));
      thamSo.set('limit', String(gioiHan));

      const ketQua = await goiApi(`/api/transactions?${thamSo.toString()}`);
      setDsGiaoDich(ketQua.ds_giao_dich);
      setPhanTrang(ketQua.phan_trang);
      setTongHop(ketQua.tong_hop);
    } catch (err) {
      if (laLoiYeuCauNangCap(err)) {
        setNhacNangCap(err instanceof Error ? err.message : 'Khoảng thời gian này yêu cầu gói Pro.');
      } else {
        setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách giao dịch.');
      }
    } finally {
      setDangTai(false);
    }
  }, [ngayBatDau, ngayKetThuc, locLoai, locVi, locDanhMuc, tuKhoa, trang, gioiHan, cheDoKhoang]);

  useEffect(() => {
    if (dangHoatDong) void taiDanhSachGiaoDich();
  }, [taiDanhSachGiaoDich, dangHoatDong]);

  useEffect(() => {
    if (!dangHoatDong) return undefined;
    function xuLyPhimTatTimKiem(suKien) {
      const phanTu = suKien.target;
      const dangNhapLieu =
        phanTu instanceof HTMLElement &&
        (phanTu.matches('input, textarea, select') || phanTu.isContentEditable);
      if (suKien.key === '/' && !dangNhapLieu && !suKien.ctrlKey && !suKien.metaKey && !suKien.altKey) {
        suKien.preventDefault();
        document.getElementById('tim-kiem-giao-dich')?.focus();
      }
    }
    window.addEventListener('keydown', xuLyPhimTatTimKiem);
    return () => window.removeEventListener('keydown', xuLyPhimTatTimKiem);
  }, [dangHoatDong]);

  function moHopThoaiThem() {
    setGiaoDichDangSua(null);
    setLoaiGd('expense');
    setMaVi(dsVi[0]?.id ?? 0);
    const dmDau = dsDanhMuc.find((c) => c.loai_danh_muc === 'expense');
    setMaDanhMuc(dmDau?.id ?? 0);
    setSoTien('');
    setPhiPhatSinh('');
    setLyDoPhatSinh('');
    setNgayGd(layNgayHomNayISO());
    setGhiChu('');
    setLuuThanhMau(false);
    setTenMau('');
    setLoiForm(null);
    setMoHopThoai(true);
  }

  function apDungMauNhanh(mau) {
    setLoaiGd(mau.loai_giao_dich);
    setMaVi(mau.ma_vi);
    setMaDanhMuc(mau.ma_danh_muc);
    setSoTien(String(mau.so_tien));
    setGhiChu(mau.ghi_chu || mau.ten_mau);
    setLoiForm(null);
  }

  function moHopThoaiSua(gd) {
    setGiaoDichDangSua(gd);
    setLoaiGd(gd.loai_giao_dich);
    setMaVi(gd.ma_vi);
    setMaDanhMuc(gd.ma_danh_muc);
    setSoTien(String(gd.so_tien));
    setPhiPhatSinh(Number(gd.phi_phat_sinh) > 0 ? String(gd.phi_phat_sinh) : '');
    setLyDoPhatSinh(gd.ly_do_phat_sinh || '');
    setNgayGd(gd.ngay_giao_dich);
    setGhiChu(gd.ghi_chu || '');
    setLuuThanhMau(false);
    setTenMau('');
    setLoiForm(null);
    setMoHopThoai(true);
  }

  function khiDoiLoaiGd(loaiMoi) {
    setLoaiGd(loaiMoi);
    const dmPhuHop = dsDanhMuc.find((c) => c.loai_danh_muc === loaiMoi);
    setMaDanhMuc(dmPhuHop?.id ?? 0);
  }

  async function xuLyLuuGiaoDich(suKien) {
    suKien.preventDefault();
    setLoiForm(null);
    const soTienSo = docSoTienVND(soTien);
    if (!Number.isFinite(soTienSo) || soTienSo <= 0) {
      setLoiForm('Số tiền phải lớn hơn 0.');
      return;
    }
    const phiPhatSinhSo = phiPhatSinh.trim() === '' ? 0 : docSoTienVND(phiPhatSinh);
    if (!Number.isFinite(phiPhatSinhSo) || phiPhatSinhSo < 0) {
      setLoiForm('Phí phát sinh không hợp lệ.');
      return;
    }
    if (phiPhatSinhSo > soTienSo) {
      setLoiForm('Phí phát sinh không được vượt quá tổng số tiền giao dịch.');
      return;
    }
    if (!giaoDichDangSua && luuThanhMau && !tenMau.trim()) {
      setLoiForm('Vui lòng nhập tên gợi nhớ cho mẫu ghi nhanh.');
      return;
    }

    setDangLuu(true);
    try {
      const duLieuGui = {
        ma_vi: maVi,
        ma_danh_muc: maDanhMuc,
        loai_giao_dich: loaiGd,
        so_tien: soTienSo,
        phi_phat_sinh: phiPhatSinhSo,
        ly_do_phat_sinh: phiPhatSinhSo > 0 ? lyDoPhatSinh.trim() : null,
        ngay_giao_dich: ngayGd,
        ghi_chu: ghiChu,
      };
      if (giaoDichDangSua) {
        await goiApi(`/api/transactions/${giaoDichDangSua.id}`, {
          method: 'PUT',
          body: JSON.stringify(duLieuGui),
        });
        setMoHopThoai(false);
        await taiDanhSachGiaoDich();
        khiDuLieuThayDoi('Đã cập nhật giao dịch và đồng bộ số dư ví tiền.');
      } else {
        const ketQua = await goiApi('/api/transactions', {
          method: 'POST',
          body: JSON.stringify(duLieuGui),
        });
        if (luuThanhMau && tenMau.trim()) {
          await goiApi('/api/transaction-templates', {
            method: 'POST',
            body: JSON.stringify({
              ten_mau: tenMau.trim(),
              ...duLieuGui,
            }),
          });
        }
        setMoHopThoai(false);
        await taiDanhSachGiaoDich();
        const thongBaoHuyHieu =
          ketQua.huy_hieu_moi_mo && ketQua.huy_hieu_moi_mo.length > 0
            ? `Chúc mừng! Bạn đã mở khóa huy hiệu "${ketQua.huy_hieu_moi_mo[0].ten_huy_hieu}".`
            : luuThanhMau
            ? 'Đã ghi nhận giao dịch và lưu mẫu ghi nhanh.'
            : 'Đã ghi nhận giao dịch mới.';
        khiDuLieuThayDoi(thongBaoHuyHieu);
      }
    } catch (err) {
      setLoiForm(err instanceof Error ? err.message : 'Không thể lưu giao dịch.');
    } finally {
      setDangLuu(false);
    }
  }

  async function xuLyXoaGiaoDich(gd) {
    if (!window.confirm(`Xóa giao dịch ${gd.ten_danh_muc || ''} trị giá ${dinhDangTienVND(gd.so_tien)}? Số dư ví tiền sẽ được cập nhật lại.`)) return;
    try {
      await goiApi(`/api/transactions/${gd.id}`, { method: 'DELETE' });
      await taiDanhSachGiaoDich();
      khiDuLieuThayDoi('Đã xóa giao dịch và hoàn trả số dư ví tiền.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xóa giao dịch.');
    }
  }

  const danhMucLoc = dsDanhMuc.filter((c) => c.loai_danh_muc === loaiGd);

  function chonKhoangNhanh(maKhoang) {
    if (!quyenHan.la_pro && ['month', 'quarter', 'custom', 'all'].includes(maKhoang)) {
      setNhacNangCap('Xem giao dịch theo tháng, quý, toàn bộ lịch sử hoặc khoảng ngày tùy chỉnh là tính năng Pro. Gói thường xem được hôm nay và 7 ngày gần nhất.');
      return;
    }
    setNhacNangCap(null);
    setCheDoKhoang(maKhoang);
    setTrang(1);
    const khoang = maKhoang === 'day'
      ? { ngay_bat_dau: khoangBayNgay.ngay_ket_thuc, ngay_ket_thuc: khoangBayNgay.ngay_ket_thuc }
      : maKhoang === 'week'
        ? khoangBayNgay
        : maKhoang === 'month'
          ? khoangThang
          : maKhoang === 'quarter'
            ? layKhoangQuyHienTai()
            : null;
    if (khoang) {
      setNgayBatDau(khoang.ngay_bat_dau);
      setNgayKetThuc(khoang.ngay_ket_thuc);
    }
  }

  return (
    <div className="space-y-6">
      {/* Thanh công cụ lọc giao dịch */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {[
                { id: 'all', nhan: 'Tất cả loại' },
                { id: 'expense', nhan: 'Chi tiêu' },
                { id: 'income', nhan: 'Thu nhập' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setLocLoai(t.id);
                    setTrang(1);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    locLoai === t.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.nhan}
                </button>
              ))}
            </div>

            {[
              ['day', 'Hôm nay'],
              ['week', '7 ngày'],
              ['month', 'Tháng dương lịch'],
              ['quarter', 'Quý này'],
              ['custom', 'Tùy chỉnh'],
              ['all', 'Tất cả'],
            ].map(([maKhoang, nhan]) => {
              const biKhoa = !quyenHan.la_pro && ['month', 'quarter', 'custom', 'all'].includes(maKhoang);
              return (
                <button
                  key={maKhoang}
                  type="button"
                  onClick={() => chonKhoangNhanh(maKhoang)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    cheDoKhoang === maKhoang
                      ? 'border-slate-900 dark:border-slate-200 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {biKhoa && <Lock className="h-3.5 w-3.5 text-amber-500" />}
                  {nhan}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={moHopThoaiThem}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
              Ghi giao dịch
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <input
                id="tim-kiem-giao-dich"
              type="text"
              value={tuKhoa}
              onChange={(e) => {
                setTuKhoa(e.target.value);
                setTrang(1);
              }}
              placeholder="Tìm ghi chú, danh mục..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>

          {quyenHan.la_pro && cheDoKhoang === 'custom' && (
            <>
              <input
                type="date"
                value={ngayBatDau}
                onChange={(e) => {
                  setNgayBatDau(e.target.value);
                  setTrang(1);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
              />
              <input
                type="date"
                value={ngayKetThuc}
                onChange={(e) => {
                  setNgayKetThuc(e.target.value);
                  setTrang(1);
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
              />
            </>
          )}

          <select
            value={locVi}
            onChange={(e) => {
              setLocVi(e.target.value);
              setTrang(1);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          >
            <option value="">Tất cả ví tiền</option>
            {dsVi.map((v) => (
              <option key={v.id} value={v.id}>
                {v.ten_vi}
              </option>
            ))}
          </select>

          <select
            value={locDanhMuc}
            onChange={(e) => {
              setLocDanhMuc(e.target.value);
              setTrang(1);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          >
            <option value="">Tất cả danh mục</option>
            {dsDanhMuc.map((c) => (
              <option key={c.id} value={c.id}>
                {c.ten_danh_muc} ({c.loai_danh_muc === 'income' ? 'Thu' : 'Chi'})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Tổng khớp bộ lọc:{' '}
            <strong className="font-mono-num text-slate-900 dark:text-slate-100">{phanTrang.tong_so}</strong> giao dịch
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tổng thu:{' '}
            <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
              {dinhDangTienVND(tongHop.tong_thu)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tổng chi:{' '}
            <strong className="font-mono-num text-rose-700 dark:text-rose-400">
              {dinhDangTienVND(tongHop.tong_chi)}
            </strong>
          </span>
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

      {/* Bảng danh sách giao dịch */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {dangTai ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : dsGiaoDich.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">Không có giao dịch nào phù hợp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={moHopThoaiThem}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Ghi nhận giao dịch đầu tiên
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-6 py-3">Ngày</th>
                    <th className="px-6 py-3">Danh mục</th>
                    <th className="px-6 py-3">Ví tiền</th>
                    <th className="px-6 py-3">Ghi chú</th>
                    <th className="px-6 py-3 text-right">Số tiền</th>
                    <th className="px-6 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {dsGiaoDich.map((gd) => (
                    <tr key={gd.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-3 font-mono-num text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {dinhDangNgayVN(gd.ngay_giao_dich)}
                      </td>
                      <td className="px-6 py-3 whitespace-nowrap">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{gd.ten_danh_muc}</span>
                        <span className="ml-2 text-xs text-slate-500 dark:text-slate-500">
                          {gd.loai_giao_dich === 'income' ? 'Thu nhập' : 'Chi tiêu'}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{gd.ten_vi}</td>
                      <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs">
                        <div className="truncate">{gd.ghi_chu || '—'}</div>
                        {Number(gd.phi_phat_sinh) > 0 && (
                          <div className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-400 truncate">
                            Phí phát sinh ({dinhDangTienVND(gd.phi_phat_sinh)})
                            {gd.ly_do_phat_sinh ? `, lý do: ${gd.ly_do_phat_sinh}` : ''}
                          </div>
                        )}
                      </td>
                      <td
                        className={`px-6 py-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                          gd.loai_giao_dich === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {gd.loai_giao_dich === 'income' ? '+' : '-'}
                        {dinhDangTienVND(gd.so_tien)}
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moHopThoaiSua(gd)}
                            title="Chỉnh sửa"
                            className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => xuLyXoaGiaoDich(gd)}
                            title="Xóa"
                            className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Thanh phân trang */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 px-6 py-3.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-3">
                <span className="font-mono-num">
                  Trang <strong className="text-slate-900 dark:text-slate-100">{phanTrang.trang}</strong> /{' '}
                  {phanTrang.tong_so_trang} · Tổng {phanTrang.tong_so} giao dịch
                </span>
                <select
                  value={gioiHan}
                  onChange={(e) => {
                    setGioiHan(Number(e.target.value));
                    setTrang(1);
                  }}
                  aria-label="Số dòng mỗi trang"
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value={10}>10 / trang</option>
                  <option value={20}>20 / trang</option>
                  <option value={50}>50 / trang</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={phanTrang.trang <= 1}
                  onClick={() => setTrang((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={phanTrang.trang >= phanTrang.tong_so_trang}
                  onClick={() => setTrang((p) => Math.min(phanTrang.tong_so_trang, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
                >
                  Trang sau
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Hộp thoại Thêm / Sửa giao dịch */}
      {moHopThoai && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {giaoDichDangSua ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch mới'}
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

            <form onSubmit={xuLyLuuGiaoDich} className="space-y-4">
              {!giaoDichDangSua && dsMau.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Mẫu ghi nhanh 1 chạm
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {dsMau.slice(0, 6).map((mau) => (
                      <button
                        key={mau.id}
                        type="button"
                        onClick={() => apDungMauNhanh(mau)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {mau.ten_mau} · <span className="font-mono-num">{dinhDangTienVND(mau.so_tien)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => khiDoiLoaiGd('expense')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                    loaiGd === 'expense'
                      ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Chi tiêu
                </button>
                <button
                  type="button"
                  onClick={() => khiDoiLoaiGd('income')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                    loaiGd === 'income'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Thu nhập
                </button>
              </div>

              <div>
                <label htmlFor="so-tien-giao-dich" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số tiền (VNĐ)</label>
                <SoTienInput
                  id="so-tien-giao-dich"
                  required
                  value={soTien}
                  onChange={setSoTien}
                  placeholder="Ví dụ: 150.000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ví tiền</label>
                  <select
                    required
                    value={maVi}
                    onChange={(e) => setMaVi(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {dsVi.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.ten_vi} ({dinhDangTienVND(v.so_du_hien_tai)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Danh mục</label>
                  <select
                    required
                    value={maDanhMuc}
                    onChange={(e) => setMaDanhMuc(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {danhMucLoc.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ten_danh_muc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày giao dịch</label>
                <input
                  type="date"
                  required
                  value={ngayGd}
                  onChange={(e) => setNgayGd(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={ghiChu}
                  onChange={(e) => setGhiChu(e.target.value)}
                  placeholder="Mô tả ngắn khoản thu chi..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Phí phát sinh (nếu có)
                  </label>
                  <SoTienInput
                    value={phiPhatSinh}
                    onChange={setPhiPhatSinh}
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Lý do phát sinh
                  </label>
                  <input
                    type="text"
                    value={lyDoPhatSinh}
                    onChange={(e) => setLyDoPhatSinh(e.target.value)}
                    placeholder="VD: Vì đang giảm giá / cần chi / phát sinh..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              {!giaoDichDangSua && (
                <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={luuThanhMau}
                      onChange={(e) => setLuuThanhMau(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    Lưu thành mẫu ghi nhanh cho lần sau
                  </label>
                  {luuThanhMau && (
                    <input
                      type="text"
                      required
                      value={tenMau}
                      onChange={(e) => setTenMau(e.target.value)}
                      placeholder="Tên mẫu (VD: Trà sữa chiều, Gửi xe...)"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                    />
                  )}
                </div>
              )}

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
                  disabled={dangLuu}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {dangLuu ? 'Đang lưu...' : 'Lưu giao dịch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
