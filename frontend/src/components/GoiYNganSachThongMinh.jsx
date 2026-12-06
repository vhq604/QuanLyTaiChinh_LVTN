import { useCallback, useEffect, useState } from 'react';
import { Check, Crown, Lock, PlayCircle, Sparkles, X } from 'lucide-react';
import { dinhDangTienVND, goiApi, laLoiYeuCauNangCap, layKhoangKyLuong } from '../lib/goiApi.js';
import { BieuDoTronCoCau } from './BieuDo.jsx';

const DANH_MUC_CO_DINH = new Set(['Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích']);

// Màn hình Gợi ý phân bổ ngân sách thông minh (50/30/20 & 6 chiếc lọ)
export function GoiYNganSachThongMinh({
  dsDanhMuc,
  thuNhapMacDinh,
  ngayChotLuong,
  quyenHan,
  khiApDungThanhCong,
  khiMoNangCap,
  khiMoQuangCao,
}) {
  const [phuongPhap, setPhuongPhap] = useState('50_30_20');
  const [nhapThuNhap, setNhapThuNhap] = useState(thuNhapMacDinh > 0 ? String(thuNhapMacDinh) : '4500000');
  const [dsNhom, setDsNhom] = useState([]);
  const [dsMucTieu, setDsMucTieu] = useState([]);
  const [anhXaChiTieu, setAnhXaChiTieu] = useState({});
  const [phanBoDanhMuc, setPhanBoDanhMuc] = useState({});
  const [dichTietKiem, setDichTietKiem] = useState({});
  const [soTienTuyChinh, setSoTienTuyChinh] = useState({});
  const [dangTinh, setDangTinh] = useState(false);
  const [dangApDung, setDangApDung] = useState(false);
  const [loi, setLoi] = useState(null);
  const [nhacNangCap, setNhacNangCap] = useState(null);

  const danhMucChi = dsDanhMuc.filter((c) => c.loai_danh_muc === 'expense');

  const taiMucTieuTietKiem = useCallback(async () => {
    try {
      const ketQua = await goiApi('/api/savings-goals');
      setDsMucTieu(ketQua.ds_muc_tieu.filter((g) => g.trang_thai === 'in_progress'));
    } catch {
      // Không bắt buộc; có thể tạo mục tiêu mới
    }
  }, []);

  useEffect(() => {
    void taiMucTieuTietKiem();
  }, [taiMucTieuTietKiem]);

  async function tinhToanGoiY(ppMucTieu = phuongPhap, thuNhapMucTieu = nhapThuNhap) {
    if (ppMucTieu === '6_jars' && !quyenHan.la_pro) {
      setNhacNangCap(
        'Phương pháp 6 chiếc lọ (JARS) là tính năng Pro. Xem quảng cáo 10s để mở khóa 24h hoặc nâng cấp gói Pro.'
      );
      return;
    }
    setLoi(null);
    setNhacNangCap(null);
    setDangTinh(true);
    try {
      const ketQua = await goiApi('/api/budgets/suggest', {
        method: 'POST',
        body: JSON.stringify({
          phuong_phap: ppMucTieu,
          thu_nhap: thuNhapMucTieu === '' ? 0 : Number(thuNhapMucTieu),
        }),
      });
      setDsNhom(ketQua.ds_nhom);

      const tienMoi = {};
      const anhXaMoi = {};
      const tietKiemMoi = {};
      const phanBoDanhMucMoi = {};

      for (const nhom of ketQua.ds_nhom) {
        tienMoi[nhom.ma_nhom] = nhom.so_tien;
        if (nhom.vai_tro_phan_bo === 'savings') {
          tietKiemMoi[nhom.ma_nhom] = 'new';
        } else {
          const khopDanhMuc = danhMucChi.filter((c) => nhom.danh_muc_goi_y.includes(c.ten_danh_muc)).map((c) => c.id);
          if (khopDanhMuc.length > 0) {
            anhXaMoi[nhom.ma_nhom] = khopDanhMuc;
          } else if (danhMucChi[0]) {
            anhXaMoi[nhom.ma_nhom] = [danhMucChi[0].id];
          } else {
            anhXaMoi[nhom.ma_nhom] = [];
          }
          const dsDm = anhXaMoi[nhom.ma_nhom];
          const chiaDeu = dsDm.length > 0 ? Math.floor(nhom.so_tien / dsDm.length) : 0;
          const phanDu = nhom.so_tien - chiaDeu * dsDm.length;
          phanBoDanhMucMoi[nhom.ma_nhom] = dsDm.map((maDanhMuc, index) => ({
            ma_danh_muc: maDanhMuc,
            so_tien: chiaDeu + (index === 0 ? phanDu : 0),
          }));
        }
      }
      setSoTienTuyChinh(tienMoi);
      setAnhXaChiTieu(anhXaMoi);
      setPhanBoDanhMuc(phanBoDanhMucMoi);
      setDichTietKiem(tietKiemMoi);
    } catch (err) {
      if (laLoiYeuCauNangCap(err)) {
        setNhacNangCap(err instanceof Error ? err.message : 'Tính năng này yêu cầu gói Pro.');
      } else {
        setLoi(err instanceof Error ? err.message : 'Không thể tính toán gợi ý ngân sách.');
        setDsNhom([]);
      }
    } finally {
      setDangTinh(false);
    }
  }

  useEffect(() => {
    void tinhToanGoiY(phuongPhap, nhapThuNhap);
  }, [phuongPhap, quyenHan.la_pro]);

  function xuLyTinhToan(suKien) {
    suKien.preventDefault();
    void tinhToanGoiY(phuongPhap, nhapThuNhap);
  }

  function batTatDanhMucChoNhom(maNhom, maDm) {
    setAnhXaChiTieu((truoc) => {
      const hienTai = truoc[maNhom] ?? [];
      const daChon = hienTai.includes(maDm);
      return {
        ...truoc,
        [maNhom]: daChon ? hienTai.filter((id) => id !== maDm) : [...hienTai, maDm],
      };
    });
  }

  async function xuLyApDungVaoNganSach() {
    if (phuongPhap === '6_jars' && !quyenHan.la_pro) {
      setNhacNangCap(
        'Áp dụng gợi ý theo quy tắc 6 chiếc lọ là tính năng Pro. Xem quảng cáo 10s để mở khóa 24h hoặc nâng cấp Pro.'
      );
      return;
    }
    setLoi(null);
    setNhacNangCap(null);
    setDangApDung(true);
    try {
      const kyLuong = layKhoangKyLuong(ngayChotLuong);
      const gopTheoDanhMuc = new Map();
      const phanBoTietKiem = [];

      for (const nhom of dsNhom) {
        const soTien = Number(soTienTuyChinh[nhom.ma_nhom] ?? nhom.so_tien);
        if (!Number.isFinite(soTien) || soTien <= 0) continue;

        if (nhom.vai_tro_phan_bo === 'savings') {
          const dich = dichTietKiem[nhom.ma_nhom] ?? 'new';
          if (!dich) continue;
          if (dich === 'new') {
            phanBoTietKiem.push({ ten_muc_tieu: nhom.ten_nhom, so_tien: soTien });
          } else {
            phanBoTietKiem.push({ ten_muc_tieu: nhom.ten_nhom, so_tien: soTien, ma_muc_tieu: Number(dich) });
          }
          continue;
        }

        if (phuongPhap === '50_30_20') {
          for (const muc of phanBoDanhMuc[nhom.ma_nhom] ?? []) {
            const maDm = Number(muc.ma_danh_muc);
            const hanMuc = Number(muc.so_tien);
            if (!maDm || !Number.isFinite(hanMuc) || hanMuc <= 0) continue;
            const dmObj = danhMucChi.find((c) => c.id === maDm);
            const tinhChat = dmObj && DANH_MUC_CO_DINH.has(dmObj.ten_danh_muc)
              ? 'fixed'
              : nhom.tinh_chat_mac_dinh || 'variable';
            const truoc = gopTheoDanhMuc.get(maDm);
            gopTheoDanhMuc.set(maDm, {
              han_muc: (truoc?.han_muc ?? 0) + hanMuc,
              tinh_chat: truoc?.tinh_chat === 'fixed' || tinhChat === 'fixed' ? 'fixed' : 'variable',
            });
          }
          continue;
        }

        const dsIdChon = anhXaChiTieu[nhom.ma_nhom] ?? [];
        if (dsIdChon.length === 0) continue;

        const chiaDeu = Math.floor(soTien / dsIdChon.length);
        const phanDu = soTien - chiaDeu * dsIdChon.length;
        dsIdChon.forEach((maDm, chiSo) => {
          const phanNho = chiaDeu + (chiSo === 0 ? phanDu : 0);
          if (phanNho <= 0) return;
          const dmObj = danhMucChi.find((c) => c.id === maDm);
          const tinhChatSuyDien =
            dmObj && DANH_MUC_CO_DINH.has(dmObj.ten_danh_muc) ? 'fixed' : nhom.tinh_chat_mac_dinh || 'variable';
          const truoc = gopTheoDanhMuc.get(maDm);
          gopTheoDanhMuc.set(maDm, {
            han_muc: (truoc?.han_muc ?? 0) + phanNho,
            tinh_chat: truoc?.tinh_chat === 'fixed' || tinhChatSuyDien === 'fixed' ? 'fixed' : 'variable',
          });
        });
      }

      const phanBoChi = Array.from(gopTheoDanhMuc.entries()).map(([ma_danh_muc, thongTin]) => ({
        ma_danh_muc,
        han_muc: thongTin.han_muc,
        tinh_chat: thongTin.tinh_chat,
      }));

      const ketQua = await goiApi('/api/budgets/apply-suggestions', {
        method: 'POST',
        body: JSON.stringify({
          phan_bo_chi: phanBoChi,
          phan_bo_tiet_kiem: phanBoTietKiem,
          phuong_phap: phuongPhap,
          ngay_bat_dau: kyLuong.ngay_bat_dau,
          ngay_ket_thuc: kyLuong.ngay_ket_thuc,
        }),
      });
      khiApDungThanhCong(ketQua.message);
    } catch (err) {
      if (laLoiYeuCauNangCap(err)) {
        setNhacNangCap(err instanceof Error ? err.message : 'Cần nâng cấp Pro để áp dụng tự động.');
      } else {
        setLoi(err instanceof Error ? err.message : 'Không thể áp dụng gợi ý vào ngân sách.');
      }
    } finally {
      setDangApDung(false);
    }
  }

  const duLieuBieuDo = dsNhom.map((g) => ({
    nhan: g.ten_nhom,
    gia_tri: Number(soTienTuyChinh[g.ma_nhom] ?? g.so_tien),
    mau_sac: g.mau_sac,
    phan_tram: g.ty_le,
  }));

  const nhomChiTieu = dsNhom.filter((g) => g.vai_tro_phan_bo === 'expense');
  const nhomTietKiem = dsNhom.filter((g) => g.vai_tro_phan_bo === 'savings');
  const tongChiPhanBo = nhomChiTieu.reduce((s, g) => s + Number(soTienTuyChinh[g.ma_nhom] ?? g.so_tien), 0);
  const tongTietKiemPhanBo = nhomTietKiem.reduce((s, g) => s + Number(soTienTuyChinh[g.ma_nhom] ?? g.so_tien), 0);
  const tongPhanBo = tongChiPhanBo + tongTietKiemPhanBo;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Gợi ý phân bổ ngân sách thông minh
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tự động tách bạch nhóm chi tiêu (chia đều nhiều danh mục) và nhóm tích lũy (trích lập Mục tiêu tiết kiệm).
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setPhuongPhap('50_30_20')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                phuongPhap === '50_30_20'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Quy tắc 50/30/20
            </button>
            <button
              type="button"
              onClick={() => {
                if (!quyenHan.la_pro) {
                  setNhacNangCap(
                    'Quy tắc 6 chiếc lọ (JARS) là tính năng Pro. Xem quảng cáo 10s để mở khóa 24h hoặc nâng cấp gói Pro.'
                  );
                  return;
                }
                setNhacNangCap(null);
                setPhuongPhap('6_jars');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                phuongPhap === '6_jars'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {!quyenHan.la_pro && <Lock className="h-3.5 w-3.5 text-amber-500" />}
              Quy tắc 6 chiếc lọ (JARS)
            </button>
          </div>
        </div>

        <form onSubmit={xuLyTinhToan} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-56">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Thu nhập tháng cơ sở (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={100000}
              value={nhapThuNhap}
              onChange={(e) => setNhapThuNhap(e.target.value)}
              placeholder="Nhập mức thu nhập tháng..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          {thuNhapMacDinh > 0 && (
            <button
              type="button"
              onClick={() => {
                setNhapThuNhap(String(thuNhapMacDinh));
                void tinhToanGoiY(phuongPhap, String(thuNhapMacDinh));
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Dùng thu nhập kỳ này ({dinhDangTienVND(thuNhapMacDinh)})
            </button>
          )}
          <button
            type="submit"
            disabled={dangTinh}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            Tính toán gợi ý
          </button>
        </form>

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
                Xem QC mở Pro 24h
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
      </div>

      {dsNhom.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">Biểu đồ tỷ lệ phân bổ</h3>
            <BieuDoTronCoCau
              cacMuc={duLieuBieuDo}
              nhanGiua="Tổng phân bổ"
              giaTriGiua={dinhDangTienVND(tongPhanBo)}
            />
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Hạn mức chi tiêu</div>
                <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {dinhDangTienVND(tongChiPhanBo)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Trích lập tiết kiệm</div>
                <div className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {dinhDangTienVND(tongTietKiemPhanBo)}
                </div>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {phuongPhap === '50_30_20'
                ? '50/30/20 là quy tắc tham khảo: 50% thu nhập dành cho nhu cầu thiết yếu, 30% cho mong muốn cá nhân và 20% cho tiết kiệm hoặc trả nợ. Các tỷ lệ này là điểm bắt đầu để cân đối chi tiêu; bạn có thể chia hai nhóm chi tiêu thành các danh mục con và đặt hạn mức riêng.'
                : '6 chiếc lọ (JARS) phân bổ thu nhập thành sáu mục đích: 55% nhu cầu thiết yếu, 10% tiết kiệm dài hạn, 10% giáo dục, 10% hưởng thụ, 10% tự do tài chính và 5% cho đi. Cách chia giúp dành trước một phần cho tiết kiệm và phát triển bản thân; có thể điều chỉnh theo hoàn cảnh.'}
            </p>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Điều chỉnh & Áp dụng theo đúng bản chất dòng tiền
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {phuongPhap === '50_30_20'
                    ? 'Thêm các danh mục con trong từng nhóm và tùy chỉnh hạn mức riêng cho mỗi danh mục.'
                    : 'Chọn danh mục cho mỗi nhóm chi tiêu hoặc chọn Mục tiêu tiết kiệm cho phần tích lũy.'}
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {dsNhom.map((g) => {
                  const tienNhom = Number(soTienTuyChinh[g.ma_nhom] ?? g.so_tien);
                  const dsIdChon = anhXaChiTieu[g.ma_nhom] ?? [];
                  const tienMoiDanhMuc = dsIdChon.length > 0 ? Math.round(tienNhom / dsIdChon.length) : 0;

                  return (
                    <div key={g.ma_nhom} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: g.mau_sac }} />
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{g.ten_nhom}</span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            · {g.vai_tro_phan_bo === 'savings' ? 'Quỹ tích lũy' : 'Ngân sách chi tiêu'}
                          </span>
                        </div>
                        <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                          Đề xuất: {dinhDangTienVND(g.so_tien)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{g.mo_ta}</p>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 pt-1">
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                            Số tiền áp dụng (VNĐ)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={50000}
                            value={soTienTuyChinh[g.ma_nhom] ?? g.so_tien}
                            onChange={(e) =>
                              setSoTienTuyChinh((truoc) => ({ ...truoc, [g.ma_nhom]: Number(e.target.value) }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                          />
                        </div>

                        {g.vai_tro_phan_bo === 'savings' ? (
                          <div className="sm:col-span-8">
                            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              Trích lập vào Mục tiêu Tiết kiệm
                            </label>
                            <select
                              value={dichTietKiem[g.ma_nhom] ?? 'new'}
                              onChange={(e) =>
                                setDichTietKiem((truoc) => ({ ...truoc, [g.ma_nhom]: e.target.value }))
                              }
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                            >
                              <option value="new">Tạo mục tiêu tiết kiệm mới ({g.ten_nhom})</option>
                              {dsMucTieu.map((mt) => (
                                <option key={mt.id} value={mt.id}>
                                  Nạp vào: {mt.ten_muc_tieu} ({dinhDangTienVND(mt.so_tien_hien_tai)} /{' '}
                                  {dinhDangTienVND(mt.so_tien_muc_tieu)})
                                </option>
                              ))}
                              <option value="">Bỏ qua (không trích lập tự động)</option>
                            </select>
                          </div>
                        ) : phuongPhap === '50_30_20' ? (
                          <div className="sm:col-span-8 space-y-2">
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                              <span>Danh mục con và hạn mức riêng</span>
                              <span className="font-mono-num">
                                Tổng danh mục: {dinhDangTienVND((phanBoDanhMuc[g.ma_nhom] ?? []).reduce((sum, item) => sum + Number(item.so_tien || 0), 0))}
                              </span>
                            </div>
                            {(phanBoDanhMuc[g.ma_nhom] ?? []).map((muc) => {
                              const danhMuc = danhMucChi.find((c) => c.id === muc.ma_danh_muc);
                              return (
                                <div key={muc.ma_danh_muc} className="flex items-center gap-2">
                                  <span className="min-w-0 flex-1 truncate text-xs text-slate-700 dark:text-slate-300">
                                    {danhMuc?.ten_danh_muc ?? 'Danh mục'}
                                  </span>
                                  <input
                                    type="number"
                                    min={0}
                                    step={50000}
                                    aria-label={`Hạn mức ${danhMuc?.ten_danh_muc ?? 'danh mục'}`}
                                    value={muc.so_tien}
                                    onChange={(e) => setPhanBoDanhMuc((prev) => ({
                                      ...prev,
                                      [g.ma_nhom]: (prev[g.ma_nhom] ?? []).map((item) => item.ma_danh_muc === muc.ma_danh_muc
                                        ? { ...item, so_tien: Number(e.target.value) }
                                        : item),
                                    }))}
                                    className="w-36 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-right text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    aria-label={`Xóa ${danhMuc?.ten_danh_muc ?? 'danh mục'}`}
                                    onClick={() => setPhanBoDanhMuc((prev) => ({
                                      ...prev,
                                      [g.ma_nhom]: (prev[g.ma_nhom] ?? []).filter((item) => item.ma_danh_muc !== muc.ma_danh_muc),
                                    }))}
                                    className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              );
                            })}
                            <select
                              value=""
                              aria-label={`Thêm danh mục cho ${g.ten_nhom}`}
                              onChange={(e) => {
                                const maDanhMuc = Number(e.target.value);
                                if (!maDanhMuc) return;
                                const soLuong = (phanBoDanhMuc[g.ma_nhom] ?? []).length;
                                const soTienMacDinh = soLuong === 0 ? tienNhom : 0;
                                setPhanBoDanhMuc((prev) => ({
                                  ...prev,
                                  [g.ma_nhom]: [...(prev[g.ma_nhom] ?? []), { ma_danh_muc: maDanhMuc, so_tien: soTienMacDinh }],
                                }));
                              }}
                              className="w-full rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-600 dark:text-slate-300"
                            >
                              <option value="">＋ Thêm danh mục vào nhóm này</option>
                              {danhMucChi.filter((c) => !(phanBoDanhMuc[g.ma_nhom] ?? []).some((item) => item.ma_danh_muc === c.id)).map((c) => (
                                <option key={c.id} value={c.id}>{c.ten_danh_muc}</option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div className="sm:col-span-8">
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              <span>Gắn danh mục chi tiêu (chọn 1 hoặc nhiều)</span>
                              {dsIdChon.length > 0 && (
                                <span className="font-mono-num text-slate-700 dark:text-slate-300">
                                  ~{dinhDangTienVND(tienMoiDanhMuc)} / danh mục
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {danhMucChi.map((c) => {
                                const daChon = dsIdChon.includes(c.id);
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => batTatDanhMucChoNhom(g.ma_nhom, c.id)}
                                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                                      daChon
                                        ? 'border-slate-900 dark:border-slate-200 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    {c.ten_danh_muc}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                Ngân sách chi:{' '}
                <strong className="font-mono-num text-slate-900 dark:text-slate-100">
                  {dinhDangTienVND(tongChiPhanBo)}
                </strong>
                {' · '}Tiết kiệm:{' '}
                <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
                  {dinhDangTienVND(tongTietKiemPhanBo)}
                </strong>
              </div>
              <button
                type="button"
                disabled={dangApDung}
                onClick={xuLyApDungVaoNganSach}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {phuongPhap === '6_jars' && !quyenHan.la_pro
                  ? <Lock className="h-4 w-4 text-amber-400" />
                  : <Check className="h-4 w-4" />}
                {dangApDung
                  ? 'Đang áp dụng...'
                  : phuongPhap === '6_jars'
                    ? 'Áp dụng ngân sách & tiết kiệm (Pro)'
                    : 'Áp dụng ngân sách & tiết kiệm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
