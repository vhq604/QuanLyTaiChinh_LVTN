import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Coins, HandCoins, Plus, Trash2, X } from 'lucide-react';
import { dinhDangNgayVN, dinhDangTienVND, goiApi, layNgayHomNayISO } from '../lib/goiApi.js';

// Màn hình Quản lý Mục tiêu Tiết kiệm & Khoản Vay/Nợ
export function TietKiemVaVayNo({ dangHoatDong, dsVi, khiDuLieuThayDoi }) {
  const [tabMuc, setTabMuc] = useState('savings');
  const [dsMucTieu, setDsMucTieu] = useState([]);
  const [dsVayNo, setDsVayNo] = useState([]);
  const [boLocVayNo, setBoLocVayNo] = useState('all');
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);

  // Hộp thoại tạo mục tiêu tiết kiệm
  const [moHopThoaiMucTieu, setMoHopThoaiMucTieu] = useState(false);
  const [tenMucTieu, setTenMucTieu] = useState('');
  const [soTienMucTieu, setSoTienMucTieu] = useState('');
  const [soTienDaCo, setSoTienDaCo] = useState('0');
  const [hanHoanThanh, setHanHoanThanh] = useState('');
  const [viLienKet, setViLienKet] = useState(dsVi[0] ? String(dsVi[0].id) : '');

  // Hộp thoại nạp tích lũy
  const [mucTieuDangNap, setMucTieuDangNap] = useState(null);
  const [soTienNap, setSoTienNap] = useState('');
  const [truTienVi, setTruTienVi] = useState(true);
  const [viNguonNap, setViNguonNap] = useState(dsVi[0] ? String(dsVi[0].id) : '');

  // Hộp thoại tạo khoản vay/nợ
  const [moHopThoaiVayNo, setMoHopThoaiVayNo] = useState(false);
  const [loaiKhoan, setLoaiKhoan] = useState('lend');
  const [tenDoiTuong, setTenDoiTuong] = useState('');
  const [tongTienVay, setTongTienVay] = useState('');
  const [ngayBatDauVay, setNgayBatDauVay] = useState(layNgayHomNayISO());
  const [hanThanhToan, setHanThanhToan] = useState('');
  const [ghiChuVay, setGhiChuVay] = useState('');

  // Hộp thoại thanh toán khoản vay/nợ
  const [khoanDangTra, setKhoanDangTra] = useState(null);
  const [soTienTra, setSoTienTra] = useState('');
  const [ngayTra, setNgayTra] = useState(layNgayHomNayISO());
  const [capNhatVi, setCapNhatVi] = useState(false);
  const [viThanhToan, setViThanhToan] = useState(dsVi[0] ? String(dsVi[0].id) : '');
  const [ghiChuTra, setGhiChuTra] = useState('');

  async function taiDuLieu() {
    setDangTai(true);
    setLoi(null);
    try {
      const [kqMt, kqVn] = await Promise.all([goiApi('/api/savings-goals'), goiApi('/api/loans')]);
      setDsMucTieu(kqMt.ds_muc_tieu);
      setDsVayNo(kqVn.ds_vay_no);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải dữ liệu tiết kiệm và vay nợ.');
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => {
    if (dangHoatDong) void taiDuLieu();
  }, [dangHoatDong]);

  async function xuLyTaoMucTieu(suKien) {
    suKien.preventDefault();
    setLoi(null);
    try {
      await goiApi('/api/savings-goals', {
        method: 'POST',
        body: JSON.stringify({
          ten_muc_tieu: tenMucTieu,
          so_tien_muc_tieu: Number(soTienMucTieu),
          so_tien_hien_tai: Number(soTienDaCo || 0),
          han_hoan_thanh: hanHoanThanh || null,
          ma_vi: viLienKet ? Number(viLienKet) : null,
        }),
      });
      setMoHopThoaiMucTieu(false);
      setTenMucTieu('');
      setSoTienMucTieu('');
      setSoTienDaCo('0');
      setHanHoanThanh('');
      await taiDuLieu();
      khiDuLieuThayDoi('Đã tạo mục tiêu tiết kiệm mới.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tạo mục tiêu tiết kiệm.');
    }
  }

  async function xuLyNapTichLuy(suKien) {
    suKien.preventDefault();
    if (!mucTieuDangNap) return;
    setLoi(null);
    try {
      const ketQua = await goiApi(`/api/savings-goals/${mucTieuDangNap.id}/contribute`, {
        method: 'POST',
        body: JSON.stringify({
          so_tien: Number(soTienNap),
          ma_vi: viNguonNap ? Number(viNguonNap) : null,
          tru_tien_vi: truTienVi,
        }),
      });
      setMucTieuDangNap(null);
      setSoTienNap('');
      await taiDuLieu();
      const thongBao =
        ketQua.huy_hieu_moi_mo && ketQua.huy_hieu_moi_mo.length > 0
          ? `Chúc mừng! Mở khóa huy hiệu "${ketQua.huy_hieu_moi_mo[0].ten_huy_hieu}".`
          : 'Đã nạp tiền tích lũy vào mục tiêu.';
      khiDuLieuThayDoi(thongBao);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể nạp tiền tích lũy.');
    }
  }

  async function xuLyXoaMucTieu(mucTieu) {
    if (!window.confirm(`Xóa mục tiêu “${mucTieu.ten_muc_tieu}”? Thao tác này có thể xóa cả lịch sử đóng góp liên quan.`)) return;
    try {
      await goiApi(`/api/savings-goals/${mucTieu.id}`, { method: 'DELETE' });
      await taiDuLieu();
      khiDuLieuThayDoi('Đã xóa mục tiêu tiết kiệm.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xóa mục tiêu.');
    }
  }

  async function xuLyTaoKhoanVayNo(suKien) {
    suKien.preventDefault();
    setLoi(null);
    try {
      await goiApi('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          loai_khoan: loaiKhoan,
          ten_doi_tuong: tenDoiTuong,
          tong_tien: Number(tongTienVay),
          ngay_bat_dau: ngayBatDauVay,
          han_thanh_toan: hanThanhToan || null,
          ghi_chu: ghiChuVay,
        }),
      });
      setMoHopThoaiVayNo(false);
      setTenDoiTuong('');
      setTongTienVay('');
      setHanThanhToan('');
      setGhiChuVay('');
      await taiDuLieu();
      khiDuLieuThayDoi('Đã lưu khoản vay nợ mới.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể lưu khoản vay nợ.');
    }
  }

  async function xuLyThanhToanVayNo(suKien) {
    suKien.preventDefault();
    if (!khoanDangTra) return;
    setLoi(null);
    try {
      await goiApi(`/api/loans/${khoanDangTra.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          so_tien: Number(soTienTra),
          ngay_thanh_toan: ngayTra,
          cap_nhat_vi: capNhatVi,
          ma_vi: viThanhToan ? Number(viThanhToan) : null,
          ghi_chu: ghiChuTra,
        }),
      });
      setKhoanDangTra(null);
      setSoTienTra('');
      setGhiChuTra('');
      await taiDuLieu();
      khiDuLieuThayDoi('Đã ghi nhận thanh toán khoản vay nợ.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể ghi nhận thanh toán.');
    }
  }

  async function xuLyXoaKhoanVayNo(khoanVay) {
    if (!window.confirm(`Xóa khoản ${khoanVay.loai_khoan === 'lend' ? 'cho vay' : 'đi vay'} với “${khoanVay.ten_doi_tuong}”? Lịch sử thanh toán liên quan cũng sẽ bị xóa.`)) return;
    try {
      await goiApi(`/api/loans/${khoanVay.id}`, { method: 'DELETE' });
      await taiDuLieu();
      khiDuLieuThayDoi('Đã xóa khoản vay nợ.');
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xóa khoản vay nợ.');
    }
  }

  const dsVayNoLoc = dsVayNo.filter((l) => (boLocVayNo === 'all' ? true : l.loai_khoan === boLocVayNo));
  const tongChoVayConLai = dsVayNo
    .filter((l) => l.loai_khoan === 'lend')
    .reduce((s, l) => s + Math.max(0, l.tong_tien - l.da_thanh_toan), 0);
  const tongDiVayConLai = dsVayNo
    .filter((l) => l.loai_khoan === 'borrow')
    .reduce((s, l) => s + Math.max(0, l.tong_tien - l.da_thanh_toan), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setTabMuc('savings')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tabMuc === 'savings'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Mục tiêu tiết kiệm ({dsMucTieu.length})
          </button>
          <button
            type="button"
            onClick={() => setTabMuc('loans')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tabMuc === 'loans'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Quản lý Vay & Nợ ({dsVayNo.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => (tabMuc === 'savings' ? setMoHopThoaiMucTieu(true) : setMoHopThoaiVayNo(true))}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {tabMuc === 'savings' ? 'Tạo mục tiêu tiết kiệm' : 'Thêm khoản vay / nợ'}
        </button>
      </div>

      {loi && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {loi}
        </div>
      )}

      {dangTai ? (
        <div className="h-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      ) : tabMuc === 'savings' ? (
        dsMucTieu.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">Bạn chưa có mục tiêu tiết kiệm nào.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {dsMucTieu.map((g) => {
              const phanTram = Math.min(100, Number(((g.so_tien_hien_tai / g.so_tien_muc_tieu) * 100).toFixed(1)));
              return (
                <div key={g.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{g.ten_muc_tieu}</h3>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Hạn mục tiêu: {dinhDangNgayVN(g.han_hoan_thanh)}
                        {g.ten_vi ? ` · Ví tiền liên kết: ${g.ten_vi}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => xuLyXoaMucTieu(g)}
                      className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                      title="Xóa mục tiêu"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      {g.trang_thai === 'completed' ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Đã hoàn thành mục tiêu
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          Đang tích lũy
                        </span>
                      )}
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{phanTram}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${g.trang_thai === 'completed' ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-slate-100'}`}
                        style={{ width: `${phanTram}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs">
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                        {dinhDangTienVND(g.so_tien_hien_tai)}
                      </span>{' '}
                      <span className="text-slate-500 dark:text-slate-400 font-mono-num">
                        / {dinhDangTienVND(g.so_tien_muc_tieu)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMucTieuDangNap(g);
                        setSoTienNap('');
                        setViNguonNap(g.ma_vi ? String(g.ma_vi) : dsVi[0] ? String(dsVi[0].id) : '');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      Nạp tích lũy
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng đang cho vay (chưa thu hồi)</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                {dinhDangTienVND(tongChoVayConLai)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng đang đi vay (còn phải trả)</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-rose-700 dark:text-rose-400">
                {dinhDangTienVND(tongDiVayConLai)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-full">
                {[
                  { id: 'all', nhan: 'Tất cả' },
                  { id: 'lend', nhan: 'Cho vay' },
                  { id: 'borrow', nhan: 'Đi vay' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setBoLocVayNo(t.id)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      boLocVayNo === t.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t.nhan}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {dsVayNoLoc.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có khoản vay hoặc cho vay nào.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {dsVayNoLoc.map((l) => {
                const conLai = Math.max(0, l.tong_tien - l.da_thanh_toan);
                const phanTram = Math.min(100, Number(((l.da_thanh_toan / l.tong_tien) * 100).toFixed(1)));
                return (
                  <div key={l.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {l.loai_khoan === 'lend' ? 'Cho vay' : 'Đi vay'} · {dinhDangNgayVN(l.ngay_bat_dau)}
                          {l.han_thanh_toan ? ` · Hạn: ${dinhDangNgayVN(l.han_thanh_toan)}` : ''}
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">{l.ten_doi_tuong}</h3>
                        {l.ghi_chu && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{l.ghi_chu}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => xuLyXoaKhoanVayNo(l)}
                        className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                        title="Xóa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span
                          className={`font-medium ${
                            l.trang_thai === 'paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : l.trang_thai === 'partial'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {l.trang_thai === 'paid'
                            ? 'Đã tất toán'
                            : l.trang_thai === 'partial'
                            ? 'Thanh toán một phần'
                            : 'Chưa thanh toán'}
                        </span>
                        <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{phanTram}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${l.trang_thai === 'paid' ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-slate-100'}`}
                          style={{ width: `${phanTram}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div className="font-mono-num">
                        <span className="text-slate-500 dark:text-slate-400">Còn lại: </span>
                        <strong className="text-slate-900 dark:text-slate-100">{dinhDangTienVND(conLai)}</strong>
                        <span className="text-slate-500 dark:text-slate-500"> / {dinhDangTienVND(l.tong_tien)}</span>
                      </div>
                      {l.trang_thai !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => {
                            setKhoanDangTra(l);
                            setSoTienTra(String(conLai));
                            setNgayTra(layNgayHomNayISO());
                            setGhiChuTra('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <HandCoins className="h-3.5 w-3.5" />
                          {l.loai_khoan === 'lend' ? 'Thu hồi tiền' : 'Thanh toán nợ'}
                        </button>
                      )}
                    </div>

                    {l.lich_su_thanh_toan && l.lich_su_thanh_toan.length > 0 && (
                      <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Lịch sử thanh toán gần đây</div>
                        {l.lich_su_thanh_toan.slice(0, 3).map((p) => (
                          <div key={p.id} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                            <span>
                              {dinhDangNgayVN(p.ngay_thanh_toan)}
                              {p.ghi_chu ? ` · ${p.ghi_chu}` : ''}
                            </span>
                            <span className="font-mono-num font-medium text-slate-900 dark:text-slate-100">
                              {dinhDangTienVND(p.so_tien)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Hộp thoại Tạo mục tiêu tiết kiệm */}
      {moHopThoaiMucTieu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Tạo mục tiêu tiết kiệm</h3>
              <button type="button" onClick={() => setMoHopThoaiMucTieu(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={xuLyTaoMucTieu} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên mục tiêu</label>
                <input
                  type="text"
                  required
                  value={tenMucTieu}
                  onChange={(e) => setTenMucTieu(e.target.value)}
                  placeholder="Ví dụ: Quỹ mua xe máy"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số tiền mục tiêu</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={soTienMucTieu}
                    onChange={(e) => setSoTienMucTieu(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Đã có sẵn</label>
                  <input
                    type="number"
                    min={0}
                    value={soTienDaCo}
                    onChange={(e) => setSoTienDaCo(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Hạn hoàn thành</label>
                  <input
                    type="date"
                    value={hanHoanThanh}
                    onChange={(e) => setHanHoanThanh(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ví tiền liên kết</label>
                  <select
                    value={viLienKet}
                    onChange={(e) => setViLienKet(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    <option value="">Không liên kết</option>
                    {dsVi.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.ten_vi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoHopThoaiMucTieu(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu mục tiêu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hộp thoại Nạp tiền tích lũy */}
      {mucTieuDangNap && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Nạp tích lũy: {mucTieuDangNap.ten_muc_tieu}
              </h3>
              <button type="button" onClick={() => setMucTieuDangNap(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={xuLyNapTichLuy} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số tiền nạp thêm (VNĐ)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={soTienNap}
                  onChange={(e) => setSoTienNap(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={truTienVi}
                  onChange={(e) => setTruTienVi(e.target.checked)}
                />
                Trừ số tiền này từ ví tiền chuyển đi bên dưới
              </label>
              {truTienVi && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ví tiền chuyển đi</label>
                  <select
                    value={viNguonNap}
                    onChange={(e) => setViNguonNap(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {dsVi.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.ten_vi} ({dinhDangTienVND(v.so_du_hien_tai)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMucTieuDangNap(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Xác nhận nạp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hộp thoại Thêm khoản vay / cho vay */}
      {moHopThoaiVayNo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Thêm khoản vay / cho vay</h3>
              <button type="button" onClick={() => setMoHopThoaiVayNo(false)} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={xuLyTaoKhoanVayNo} className="space-y-4">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLoaiKhoan('lend')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    loaiKhoan === 'lend'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Cho vay
                </button>
                <button
                  type="button"
                  onClick={() => setLoaiKhoan('borrow')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    loaiKhoan === 'borrow'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Đi vay
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên đối tượng</label>
                <input
                  type="text"
                  required
                  value={tenDoiTuong}
                  onChange={(e) => setTenDoiTuong(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tổng số tiền (VNĐ)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={tongTienVay}
                  onChange={(e) => setTongTienVay(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày phát sinh</label>
                  <input
                    type="date"
                    required
                    value={ngayBatDauVay}
                    onChange={(e) => setNgayBatDauVay(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Hạn thanh toán</label>
                  <input
                    type="date"
                    value={hanThanhToan}
                    onChange={(e) => setHanThanhToan(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={ghiChuVay}
                  onChange={(e) => setGhiChuVay(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMoHopThoaiVayNo(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu khoản vay nợ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Hộp thoại Thanh toán khoản vay / nợ */}
      {khoanDangTra && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {khoanDangTra.loai_khoan === 'lend' ? 'Thu hồi tiền' : 'Thanh toán nợ'}: {khoanDangTra.ten_doi_tuong}
              </h3>
              <button type="button" onClick={() => setKhoanDangTra(null)} className="text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={xuLyThanhToanVayNo} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Số tiền thanh toán (Còn lại: {dinhDangTienVND(khoanDangTra.tong_tien - khoanDangTra.da_thanh_toan)})
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={khoanDangTra.tong_tien - khoanDangTra.da_thanh_toan}
                  value={soTienTra}
                  onChange={(e) => setSoTienTra(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày thanh toán</label>
                <input
                  type="date"
                  required
                  value={ngayTra}
                  onChange={(e) => setNgayTra(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={capNhatVi}
                  onChange={(e) => setCapNhatVi(e.target.checked)}
                />
                {khoanDangTra.loai_khoan === 'lend'
                  ? 'Cộng tiền thu hồi vào ví tiền bên dưới'
                  : 'Trừ tiền thanh toán từ ví tiền bên dưới'}
              </label>
              {capNhatVi && (
                <div>
                  <select
                    value={viThanhToan}
                    onChange={(e) => setViThanhToan(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {dsVi.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.ten_vi} ({dinhDangTienVND(v.so_du_hien_tai)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú đợt thanh toán</label>
                <input
                  type="text"
                  value={ghiChuTra}
                  onChange={(e) => setGhiChuTra(e.target.value)}
                  placeholder="Ví dụ: Chuyển khoản đợt 2"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setKhoanDangTra(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Xác nhận thanh toán
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
