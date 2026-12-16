import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Crown,
  Lock,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  Trash2,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import {
  dinhDangNgayVN,
  dinhDangTienVND,
  goiApi,
  laLoiYeuCauNangCap,
  layNgayHomNayISO,
} from '../lib/goiApi.js';

const NHAN_LOAI_VI = {
  cash: 'Tiền mặt',
  bank: 'Tài khoản ngân hàng',
  ewallet: 'Tài khoản thanh toán điện tử',
  other: 'Ví tiền khác',
};

const MAU_SAC_MAC_DINH = ['#0F766E', '#16A34A', '#2563EB', '#EA580C', '#D97706', '#7C3AED', '#DB2777', '#DC2626'];

// Màn hình Quản lý Ví tiền, Chuyển tiền nội bộ & Danh mục Thu/Chi
export function QuanLyViVaDanhMuc({
  dangHoatDong,
  dsVi,
  dsDanhMuc,
  quyenHan,
  khiDuLieuThayDoi,
  khiMoNangCap,
  khiMoQuangCao,
}) {
  const [loi, setLoi] = useState(null);
  const [nhacNangCap, setNhacNangCap] = useState(null);

  // Chuyển tiền nội bộ giữa các ví tiền
  const [dsChuyenVi, setDsChuyenVi] = useState([]);
  const [dangTaiChuyenVi, setDangTaiChuyenVi] = useState(true);
  const [moHopThoaiChuyen, setMoHopThoaiChuyen] = useState(false);
  const [maViNguon, setMaViNguon] = useState(0);
  const [maViDich, setMaViDich] = useState(0);
  const [soTienChuyen, setSoTienChuyen] = useState('');
  const [ngayChuyen, setNgayChuyen] = useState(layNgayHomNayISO());
  const [ghiChuChuyen, setGhiChuChuyen] = useState('');
  const [loiChuyen, setLoiChuyen] = useState(null);
  const [dangGuiChuyen, setDangGuiChuyen] = useState(false);

  // Hộp thoại ví tiền
  const [moHopThoaiVi, setMoHopThoaiVi] = useState(false);
  const [viDangSua, setViDangSua] = useState(null);
  const [tenVi, setTenVi] = useState('');
  const [loaiVi, setLoaiVi] = useState('cash');
  const [soDuBanDau, setSoDuBanDau] = useState('0');
  const [moTaVi, setMoTaVi] = useState('');

  // Tab & Hộp thoại Danh mục
  const [tabDanhMuc, setTabDanhMuc] = useState('expense');
  const [moHopThoaiDanhMuc, setMoHopThoaiDanhMuc] = useState(false);
  const [danhMucDangSua, setDanhMucDangSua] = useState(null);
  const [tenDanhMuc, setTenDanhMuc] = useState('');
  const [loaiDanhMuc, setLoaiDanhMuc] = useState('expense');
  const [mauDanhMuc, setMauDanhMuc] = useState('#0F766E');

  const toiDaVi = quyenHan.toi_da_vi;
  const daChamGioiHanVi = !quyenHan.la_pro && toiDaVi !== null && dsVi.length >= toiDaVi;

  const taiLichSuChuyenVi = useCallback(async () => {
    setDangTaiChuyenVi(true);
    try {
      const ketQua = await goiApi('/api/wallet-transfers');
      setDsChuyenVi(ketQua.ds_chuyen_vi);
    } catch {
      // Bỏ qua lỗi tạm thời khi tải lại
    } finally {
      setDangTaiChuyenVi(false);
    }
  }, []);

  useEffect(() => {
    if (dangHoatDong) void taiLichSuChuyenVi();
  }, [taiLichSuChuyenVi, dsVi, dangHoatDong]);

  function moChuyenTienVi() {
    if (dsVi.length < 2) {
      setLoi('Bạn cần ít nhất 2 ví tiền để thực hiện điều chuyển nội bộ.');
      return;
    }
    setLoi(null);
    const viNguonMacDinh = dsVi.find((w) => w.so_du_hien_tai > 0) ?? dsVi[0];
    const viDichMacDinh = dsVi.find((w) => w.id !== viNguonMacDinh.id) ?? dsVi[1];
    setMaViNguon(viNguonMacDinh.id);
    setMaViDich(viDichMacDinh.id);
    setSoTienChuyen('');
    setNgayChuyen(layNgayHomNayISO());
    setGhiChuChuyen('');
    setLoiChuyen(null);
    setMoHopThoaiChuyen(true);
  }

  async function xuLyChuyenTienVi(suKien) {
    suKien.preventDefault();
    setLoiChuyen(null);
    const soTienSo = Number(soTienChuyen);
    if (maViNguon === maViDich) {
      setLoiChuyen('Ví tiền chuyển đi và ví tiền nhận phải khác nhau.');
      return;
    }
    if (!Number.isFinite(soTienSo) || soTienSo <= 0) {
      setLoiChuyen('Số tiền chuyển khoản phải lớn hơn 0.');
      return;
    }
    const viNguonObj = dsVi.find((w) => w.id === maViNguon);
    if (viNguonObj && soTienSo > viNguonObj.so_du_hien_tai) {
      setLoiChuyen(`Số dư ví tiền "${viNguonObj.ten_vi}" không đủ (${dinhDangTienVND(viNguonObj.so_du_hien_tai)}).`);
      return;
    }

    setDangGuiChuyen(true);
    try {
      const ketQua = await goiApi('/api/wallet-transfers', {
        method: 'POST',
        body: JSON.stringify({
          ma_vi_nguon: maViNguon,
          ma_vi_dich: maViDich,
          so_tien: soTienSo,
          ngay_chuyen: ngayChuyen,
          ghi_chu: ghiChuChuyen,
        }),
      });
      setMoHopThoaiChuyen(false);
      await taiLichSuChuyenVi();
      khiDuLieuThayDoi(ketQua.message);
    } catch (err) {
      setLoiChuyen(err instanceof Error ? err.message : 'Không thể chuyển tiền giữa các ví tiền.');
    } finally {
      setDangGuiChuyen(false);
    }
  }

  async function xuLyHoanTacChuyenVi(maChuyen) {
    setLoi(null);
    try {
      const ketQua = await goiApi(`/api/wallet-transfers/${maChuyen}`, { method: 'DELETE' });
      await taiLichSuChuyenVi();
      khiDuLieuThayDoi(ketQua.message);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể hoàn tác lệnh chuyển tiền.');
    }
  }

  function moTaoViMoi() {
    if (daChamGioiHanVi) {
      setNhacNangCap(
        `Gói Cơ bản giới hạn tối đa ${toiDaVi} ví tiền. Nâng cấp Pro hoặc xem video minh họa để mở khóa Pro 6 giờ (tối đa 3 lượt/ngày).`
      );
      return;
    }
    setNhacNangCap(null);
    setViDangSua(null);
    setTenVi('');
    setLoaiVi('cash');
    setSoDuBanDau('0');
    setMoTaVi('');
    setLoi(null);
    setMoHopThoaiVi(true);
  }

  function moSuaVi(v) {
    setViDangSua(v);
    setTenVi(v.ten_vi);
    setLoaiVi(v.loai_vi);
    setSoDuBanDau(String(v.so_du_ban_dau));
    setMoTaVi(v.mo_ta || '');
    setLoi(null);
    setMoHopThoaiVi(true);
  }

  async function xuLyLuuVi(suKien) {
    suKien.preventDefault();
    setLoi(null);
    try {
      if (viDangSua) {
        await goiApi(`/api/wallets/${viDangSua.id}`, {
          method: 'PUT',
          body: JSON.stringify({ ten_vi: tenVi, loai_vi: loaiVi, mo_ta: moTaVi }),
        });
        setMoHopThoaiVi(false);
        khiDuLieuThayDoi('Đã cập nhật thông tin ví tiền.');
      } else {
        await goiApi('/api/wallets', {
          method: 'POST',
          body: JSON.stringify({
            ten_vi: tenVi,
            loai_vi: loaiVi,
            so_du_ban_dau: Number(soDuBanDau || 0),
            mo_ta: moTaVi,
          }),
        });
        setMoHopThoaiVi(false);
        khiDuLieuThayDoi('Đã thêm ví tiền mới.');
      }
    } catch (err) {
      if (laLoiYeuCauNangCap(err)) {
        setMoHopThoaiVi(false);
        setNhacNangCap(err instanceof Error ? err.message : 'Cần nâng cấp Pro để tạo thêm ví tiền.');
      } else {
        setLoi(err instanceof Error ? err.message : 'Không thể lưu ví tiền.');
      }
    }
  }

  async function xuLyXoaVi(vi) {
    if (!window.confirm(`Xóa ví tiền “${vi.ten_vi}”? Chỉ xóa được ví tiền không có giao dịch hoặc điều chuyển liên kết.`)) return;
    setLoi(null);
    try {
      await goiApi(`/api/wallets/${vi.id}`, { method: 'DELETE' });
      khiDuLieuThayDoi('Đã xóa ví tiền.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xóa ví tiền.');
    }
  }

  function moTaoDanhMucMoi() {
    setDanhMucDangSua(null);
    setTenDanhMuc('');
    setLoaiDanhMuc(tabDanhMuc);
    setMauDanhMuc('#0F766E');
    setLoi(null);
    setMoHopThoaiDanhMuc(true);
  }

  function moSuaDanhMuc(dm) {
    setDanhMucDangSua(dm);
    setTenDanhMuc(dm.ten_danh_muc);
    setLoaiDanhMuc(dm.loai_danh_muc);
    setMauDanhMuc(dm.mau_sac || '#0F766E');
    setLoi(null);
    setMoHopThoaiDanhMuc(true);
  }

  async function xuLyLuuDanhMuc(suKien) {
    suKien.preventDefault();
    setLoi(null);
    try {
      if (danhMucDangSua) {
        await goiApi(`/api/categories/${danhMucDangSua.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            ten_danh_muc: tenDanhMuc,
            mau_sac: mauDanhMuc,
            bieu_tuong: danhMucDangSua.bieu_tuong,
          }),
        });
        setMoHopThoaiDanhMuc(false);
        khiDuLieuThayDoi('Đã cập nhật danh mục.');
      } else {
        await goiApi('/api/categories', {
          method: 'POST',
          body: JSON.stringify({
            ten_danh_muc: tenDanhMuc,
            loai_danh_muc: loaiDanhMuc,
            mau_sac: mauDanhMuc,
            bieu_tuong: 'tag',
          }),
        });
        setMoHopThoaiDanhMuc(false);
        khiDuLieuThayDoi('Đã tạo danh mục mới.');
      }
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể lưu danh mục.');
    }
  }

  async function xuLyXoaDanhMuc(danhMuc) {
    if (!window.confirm(`Xóa danh mục “${danhMuc.ten_danh_muc}”? Nếu đang được giao dịch hoặc ngân sách sử dụng, hệ thống sẽ từ chối.`)) return;
    setLoi(null);
    try {
      await goiApi(`/api/categories/${danhMuc.id}`, { method: 'DELETE' });
      khiDuLieuThayDoi('Đã xóa danh mục.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xóa danh mục.');
    }
  }

  const tongSoDu = dsVi.reduce((s, w) => s + w.so_du_hien_tai, 0);
  const danhMucHienThi = dsDanhMuc.filter((c) => c.loai_danh_muc === tabDanhMuc);
  const viNguonDangChon = dsVi.find((w) => w.id === maViNguon);

  return (
    <div className="space-y-8">
      {loi && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {loi}
        </div>
      )}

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

      {/* Danh sách Ví tiền */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Danh sách ví tiền</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tổng số dư các ví tiền:{' '}
              <strong className="font-mono-num text-slate-900 dark:text-slate-100">{dinhDangTienVND(tongSoDu)}</strong>
              {' · '}
              <span className="font-mono-num">
                {quyenHan.la_pro ? `${dsVi.length} ví tiền (Không giới hạn Pro)` : `Đang dùng ${dsVi.length}/${toiDaVi} ví tiền`}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={moChuyenTienVi}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Chuyển tiền giữa các ví tiền
            </button>
            <button
              type="button"
              onClick={moTaoViMoi}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              {daChamGioiHanVi ? <Lock className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              Thêm ví tiền mới
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {dsVi.map((v) => (
            <div key={v.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      <WalletIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{v.ten_vi}</h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{NHAN_LOAI_VI[v.loai_vi]}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moSuaVi(v)}
                      className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                      title="Sửa ví tiền"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => xuLyXoaVi(v)}
                      className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                      title="Xóa ví tiền"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="font-mono-num mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">
                  {dinhDangTienVND(v.so_du_hien_tai)}
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 truncate">
                {v.mo_ta || `Số dư ban đầu: ${dinhDangTienVND(v.so_du_ban_dau)}`}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Lịch sử chuyển tiền nội bộ giữa các ví tiền */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Lịch sử chuyển tiền nội bộ giữa các ví tiền</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chuyển tiền giữa các ví tiền chỉ điều chuyển số dư thực tế, không ghi nhận thành Thu nhập hoặc Chi tiêu để tránh sai lệch báo cáo.
            </p>
          </div>
          <button
            type="button"
            onClick={moChuyenTienVi}
            className="text-xs font-medium text-slate-900 dark:text-slate-100 hover:underline whitespace-nowrap shrink-0"
          >
            + Chuyển tiền ngay
          </button>
        </div>

        {dangTaiChuyenVi ? (
          <div className="p-6 space-y-2.5">
            {[1, 2].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : dsChuyenVi.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Chưa có lệnh chuyển tiền nội bộ nào giữa các ví tiền.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Ngày chuyển</th>
                  <th className="px-6 py-3">Luồng chuyển</th>
                  <th className="px-6 py-3">Ghi chú</th>
                  <th className="px-6 py-3 text-right">Số tiền</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dsChuyenVi.map((ct) => (
                  <tr key={ct.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-3 font-mono-num text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {dinhDangNgayVN(ct.ngay_chuyen)}
                    </td>
                    <td className="px-6 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      <span>{ct.ten_vi_nguon}</span>
                      <span className="mx-2 text-slate-500 dark:text-slate-400">→</span>
                      <span>{ct.ten_vi_dich}</span>
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {ct.ghi_chu || 'Chuyển khoản nội bộ'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {dinhDangTienVND(ct.so_tien)}
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => xuLyHoanTacChuyenVi(ct.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                        title="Hoàn tác lệnh chuyển tiền"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Hoàn tác
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Danh mục Thu / Chi */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Danh mục thu chi</h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setTabDanhMuc('expense')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tabDanhMuc === 'expense'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Chi tiêu
              </button>
              <button
                type="button"
                onClick={() => setTabDanhMuc('income')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  tabDanhMuc === 'income'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Thu nhập
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={moTaoDanhMucMoi}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm danh mục
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {danhMucHienThi.map((dm) => (
            <div
              key={dm.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 px-4 py-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="h-3 w-3 shrink-0 rounded-xs" style={{ backgroundColor: dm.mau_sac || '#0F766E' }} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{dm.ten_danh_muc}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {dm.la_mac_dinh ? 'Danh mục mặc định' : 'Danh mục tự tạo'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moSuaDanhMuc(dm)}
                  className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                  title="Sửa danh mục"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => xuLyXoaDanhMuc(dm)}
                  className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                  title="Xóa danh mục"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hộp thoại Chuyển tiền giữa các ví tiền */}
      {moHopThoaiChuyen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Chuyển tiền giữa các ví tiền</h3>
              <button
                type="button"
                onClick={() => setMoHopThoaiChuyen(false)}
                className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {loiChuyen && (
              <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {loiChuyen}
              </div>
            )}
            <form onSubmit={xuLyChuyenTienVi} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ví tiền chuyển đi
                </label>
                <select
                  required
                  value={maViNguon}
                  onChange={(e) => {
                    const nguonMoi = Number(e.target.value);
                    setMaViNguon(nguonMoi);
                    if (nguonMoi === maViDich) {
                      const viKhac = dsVi.find((w) => w.id !== nguonMoi);
                      if (viKhac) setMaViDich(viKhac.id);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  {dsVi.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.ten_vi} ({dinhDangTienVND(v.so_du_hien_tai)})
                    </option>
                  ))}
                </select>
                {viNguonDangChon && (
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                    Số dư khả dụng: {dinhDangTienVND(viNguonDangChon.so_du_hien_tai)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Ví tiền nhận
                </label>
                <select
                  required
                  value={maViDich}
                  onChange={(e) => setMaViDich(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  {dsVi
                    .filter((w) => w.id !== maViNguon)
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.ten_vi} ({dinhDangTienVND(v.so_du_hien_tai)})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Số tiền chuyển (VNĐ)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    value={soTienChuyen}
                    onChange={(e) => setSoTienChuyen(e.target.value)}
                    placeholder="VD: 500000"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày chuyển</label>
                  <input
                    type="date"
                    required
                    value={ngayChuyen}
                    onChange={(e) => setNgayChuyen(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={ghiChuChuyen}
                  onChange={(e) => setGhiChuChuyen(e.target.value)}
                  placeholder="VD: Rút tiền mặt chi tiêu tuần, nạp MoMo..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                Tổng tài sản trong các ví tiền của bạn giữ nguyên; giao dịch này không làm tăng tổng chi hay tổng thu.
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMoHopThoaiChuyen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={dangGuiChuyen}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {dangGuiChuyen ? 'Đang chuyển...' : 'Xác nhận chuyển'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hộp thoại Thêm / Sửa ví tiền */}
      {moHopThoaiVi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {viDangSua ? 'Chỉnh sửa ví tiền' : 'Thêm ví tiền mới'}
              </h3>
              <button
                type="button"
                onClick={() => setMoHopThoaiVi(false)}
                className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={xuLyLuuVi} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên ví tiền</label>
                <input
                  type="text"
                  required
                  value={tenVi}
                  onChange={(e) => setTenVi(e.target.value)}
                  placeholder="Ví dụ: Tài khoản Techcombank"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Loại ví tiền</label>
                <select
                  value={loaiVi}
                  onChange={(e) => setLoaiVi(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  <option value="cash">Tiền mặt</option>
                  <option value="bank">Tài khoản ngân hàng</option>
                  <option value="ewallet">Tài khoản thanh toán điện tử</option>
                  <option value="other">Ví tiền khác</option>
                </select>
              </div>
              {!viDangSua && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số dư ban đầu (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={soDuBanDau}
                    onChange={(e) => setSoDuBanDau(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={moTaVi}
                  onChange={(e) => setMoTaVi(e.target.value)}
                  placeholder="Mục đích sử dụng ví tiền..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoHopThoaiVi(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu ví tiền
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hộp thoại Thêm / Sửa Danh mục */}
      {moHopThoaiDanhMuc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {danhMucDangSua ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
              </h3>
              <button
                type="button"
                onClick={() => setMoHopThoaiDanhMuc(false)}
                className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={xuLyLuuDanhMuc} className="space-y-4">
              {!danhMucDangSua && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Loại danh mục</label>
                  <select
                    value={loaiDanhMuc}
                    onChange={(e) => setLoaiDanhMuc(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    <option value="expense">Chi tiêu</option>
                    <option value="income">Thu nhập</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên danh mục</label>
                <input
                  type="text"
                  required
                  value={tenDanhMuc}
                  onChange={(e) => setTenDanhMuc(e.target.value)}
                  placeholder="Ví dụ: Cà phê & Gặp gỡ"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Màu sắc nhận diện</label>
                <div className="flex flex-wrap gap-2">
                  {MAU_SAC_MAC_DINH.map((maMau) => (
                    <button
                      key={maMau}
                      type="button"
                      onClick={() => setMauDanhMuc(maMau)}
                      className={`h-7 w-7 rounded-md border-2 transition-transform ${
                        mauDanhMuc === maMau ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: maMau }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoHopThoaiDanhMuc(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu danh mục
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
