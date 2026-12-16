import { useEffect, useState } from 'react';
import { Crown, Lock, Pencil, PlayCircle, Plus, Trash2, X } from 'lucide-react';
import { dinhDangNgayVN, dinhDangTienVND, goiApi, laLoiYeuCauNangCap, layKhoangKyLuong } from '../lib/goiApi.js';
import { ChiBaoTrangThaiDuBao } from './TongQuanTrangChu.jsx';

const DANH_MUC_CHI_CO_DINH = new Set(['Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích']);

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
  const [dangTai, setDangTai] = useState(true);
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

  async function taiDanhSachNganSach() {
    setDangTai(true);
    setLoi(null);
    try {
      const ketQua = await goiApi('/api/budgets');
      setDsNganSach(ketQua.ds_ngan_sach);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách ngân sách.');
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => {
    if (dangHoatDong) void taiDanhSachNganSach();
  }, [dangHoatDong]);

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
        khiDuLieuThayDoi('Đã cập nhật ngân sách.');
      } else {
        const ketQua = await goiApi('/api/budgets', {
          method: 'POST',
          body: JSON.stringify(duLieuGui),
        });
        setDsNganSach(ketQua.ds_ngan_sach);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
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
          <button
            type="button"
            onClick={khiMoGoiYThongMinh}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Gợi ý 50/30/20 & 6 lọ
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
            <div key={b.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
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
                    onClick={() => moHopThoaiSua(b)}
                    className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                    title="Chỉnh sửa"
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

              <div className="grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Đã chi / Hạn mức</div>
                  <div className="font-mono-num mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                    {dinhDangTienVND(b.da_chi)}
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">/ {dinhDangTienVND(b.han_muc)}</div>
                </div>
                {b.tinh_chat === 'fixed' ? (
                  <>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Tính chất khoản chi</div>
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">Chi cố định</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Thu chi theo kỳ</div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Còn lại trong kỳ</div>
                      <div
                        className={`font-mono-num mt-0.5 font-semibold ${
                          b.da_chi > b.han_muc ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {dinhDangTienVND(Math.max(0, b.con_lai))}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {b.da_chi > b.han_muc ? 'Đã vượt hạn mức' : 'Đúng định mức'}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Tốc độ TB / ngày</div>
                      <div className="font-mono-num mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                        {b.trang_thai_du_bao === 'insufficient_data' ? '—' : dinhDangTienVND(b.trung_binh_ngay)}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        Khuyến nghị: {dinhDangTienVND(b.khuyen_nghi_moi_ngay)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Dự kiến cuối kỳ</div>
                      <div
                        className={`font-mono-num mt-0.5 font-semibold ${
                          b.du_kien_cuoi_ky > b.han_muc
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {b.trang_thai_du_bao === 'insufficient_data' ? 'Chưa đủ dữ liệu' : dinhDangTienVND(b.du_kien_cuoi_ky)}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        Còn lại: {dinhDangTienVND(Math.max(0, b.con_lai))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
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
                <input
                  type="number"
                  required
                  min={1}
                  step="any"
                  value={hanMuc}
                  onChange={(e) => setHanMuc(e.target.value)}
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
    </div>
  );
}
