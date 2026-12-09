import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Crown, Download, FileSpreadsheet, Lock, Minus, PlayCircle } from 'lucide-react';
import {
  dinhDangNgayVN,
  dinhDangTienVND,
  goiApi,
  laLoiYeuCauNangCap,
  layKhoangBayNgayGanNhat,
  layKhoangThangHienTai,
  layKhoangQuyHienTai,
  taiBaoCaoCsv,
} from '../lib/goiApi.js';
import {
  BieuDoCotThuChi,
  BieuDoDuongDuBao,
  BieuDoTronCoCau,
  chuyenDoiDuLieuBieuDoDanhMuc,
} from './BieuDo.jsx';

// Màn hình Thống kê, Báo cáo & Phân tích xu hướng chi tiêu
export function ThongKeVaXuHuong({ dangHoatDong, dsVi, ngayChotLuong, quyenHan, khiMoNangCap, khiMoQuangCao }) {
  const khoangBayNgay = layKhoangBayNgayGanNhat();
  const khoangThang = layKhoangThangHienTai();
  const khoangMacDinh = quyenHan.la_pro
    ? khoangThang
    : { ngay_bat_dau: khoangBayNgay.ngay_ket_thuc, ngay_ket_thuc: khoangBayNgay.ngay_ket_thuc };
  const [cheDoKhoang, setCheDoKhoang] = useState(quyenHan.la_pro ? 'month' : 'day');
  const [ngayBatDau, setNgayBatDau] = useState(khoangMacDinh.ngay_bat_dau);
  const [ngayKetThuc, setNgayKetThuc] = useState(khoangMacDinh.ngay_ket_thuc);
  const [maVi, setMaVi] = useState('');
  const [duLieu, setDuLieu] = useState(null);
  const [dangTai, setDangTai] = useState(true);
  const [dangXuatCsv, setDangXuatCsv] = useState(false);
  const [loi, setLoi] = useState(null);
  const [nhacNangCap, setNhacNangCap] = useState(null);

  async function taiThongKe() {
    setDangTai(true);
    setLoi(null);
    try {
      const thamSo = new URLSearchParams();
      if (cheDoKhoang === 'all') thamSo.set('allTime', '1');
      else {
        thamSo.set('startDate', ngayBatDau);
        thamSo.set('endDate', ngayKetThuc);
      }
      if (maVi) thamSo.set('walletId', maVi);
      const ketQua = await goiApi(`/api/analytics/trends?${thamSo.toString()}`);
      setDuLieu(ketQua);
    } catch (err) {
      if (laLoiYeuCauNangCap(err)) {
        setNhacNangCap(err instanceof Error ? err.message : 'Khoảng thời gian này yêu cầu gói Pro.');
      } else {
        setLoi(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích.');
      }
    } finally {
      setDangTai(false);
    }
  }

  useEffect(() => {
    if (dangHoatDong) void taiThongKe();
  }, [dangHoatDong, ngayBatDau, ngayKetThuc, maVi, cheDoKhoang]);

  async function xuLyXuatBaoCao(dinhDang) {
    if (!quyenHan.la_pro) {
      setNhacNangCap(
        'Xuất báo cáo CSV và Excel là tính năng Pro. Xem video minh họa để mở khóa 6 giờ (tối đa 3 lượt/ngày) hoặc nâng cấp gói Pro.'
      );
      return;
    }
    setDangXuatCsv(true);
    setLoi(null);
    setNhacNangCap(null);
    try {
      const thamSo = new URLSearchParams();
      if (cheDoKhoang === 'all') thamSo.set('allTime', '1');
      else {
        thamSo.set('startDate', ngayBatDau);
        thamSo.set('endDate', ngayKetThuc);
      }
      if (maVi) thamSo.set('walletId', maVi);
      await taiBaoCaoCsv(
        `/api/analytics/export-${dinhDang}?${thamSo.toString()}`,
        cheDoKhoang === 'all'
          ? `bao-cao-giao-dich-toan-bo.${dinhDang === 'xlsx' ? 'xlsx' : 'csv'}`
          : `bao-cao-giao-dich-${ngayBatDau}-${ngayKetThuc}.${dinhDang === 'xlsx' ? 'xlsx' : 'csv'}`
      );
    } catch (err) {
      if (laLoiYeuCauNangCap(err)) {
        setNhacNangCap(err instanceof Error ? err.message : 'Cần nâng cấp Pro để xuất báo cáo CSV.');
      } else {
        setLoi(err instanceof Error ? err.message : 'Không thể xuất báo cáo.');
      }
    } finally {
      setDangXuatCsv(false);
    }
  }

  const tongHanMuc = (duLieu?.du_bao_ngan_sach ?? []).reduce((s, b) => s + b.han_muc, 0);
  const tongDuKien = (duLieu?.du_bao_ngan_sach ?? []).reduce((s, b) => s + b.du_kien_cuoi_ky, 0);

  function chonKhoangNhanh(maKhoang) {
    if (!quyenHan.la_pro && ['month', 'quarter', 'custom', 'all'].includes(maKhoang)) {
      setNhacNangCap('Xem thống kê theo tháng, quý, toàn bộ lịch sử hoặc khoảng ngày tùy chỉnh là tính năng Pro. Gói thường xem được hôm nay và 7 ngày gần nhất.');
      return;
    }
    setNhacNangCap(null);
    setCheDoKhoang(maKhoang);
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
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Báo cáo thống kê & Phân tích xu hướng
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Đối chiếu kỳ hiện tại (
            {dinhDangNgayVN(duLieu?.ky_thong_ke?.ngay_bat_dau ?? ngayBatDau)} –{' '}
            {dinhDangNgayVN(duLieu?.ky_thong_ke?.ngay_ket_thuc ?? ngayKetThuc)}) với kỳ trước liền kề (
            {dinhDangNgayVN(duLieu?.ky_thong_ke?.ky_truoc_bat_dau)} –{' '}
            {dinhDangNgayVN(duLieu?.ky_thong_ke?.ky_truoc_ket_thuc)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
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
          {quyenHan.la_pro && cheDoKhoang === 'custom' && (
            <>
              <input
                type="date"
                value={ngayBatDau}
                onChange={(e) => setNgayBatDau(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
              />
              <input
                type="date"
                value={ngayKetThuc}
                onChange={(e) => setNgayKetThuc(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
              />
            </>
          )}
          <select
            value={maVi}
            onChange={(e) => setMaVi(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          >
            <option value="">Tất cả nguồn tiền</option>
            {dsVi.map((v) => (
              <option key={v.id} value={v.id}>
                {v.ten_vi}
              </option>
            ))}
          </select>
          <div className="flex shrink-0 gap-2">
            <button type="button" disabled={dangXuatCsv} onClick={() => xuLyXuatBaoCao('xlsx')} title="Tệp Excel có ngày và số tiền ở đúng kiểu ô" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white">
              {quyenHan.la_pro ? <FileSpreadsheet className="h-4 w-4" /> : <Lock className="h-4 w-4 text-amber-400" />}
              {dangXuatCsv ? 'Đang xuất...' : 'Xuất Excel'}
            </button>
            <button type="button" disabled={dangXuatCsv} onClick={() => xuLyXuatBaoCao('csv')} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              {quyenHan.la_pro ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4 text-amber-400" />}
              CSV
            </button>
          </div>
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

      {dangTai && !duLieu ? (
        <div className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      ) : duLieu ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng thu trong kỳ</div>
              <div className="font-mono-num mt-1.5 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {dinhDangTienVND(duLieu.tong_hop.tong_thu)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                Kỳ trước: {dinhDangTienVND(duLieu.tong_hop.tong_thu_ky_truoc)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng chi trong kỳ</div>
              <div className="font-mono-num mt-1.5 text-2xl font-bold text-rose-700 dark:text-rose-400">
                {dinhDangTienVND(duLieu.tong_hop.tong_chi)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                Biến động: {duLieu.tong_hop.phan_tram_thay_doi_chi > 0 ? '+' : ''}
                {duLieu.tong_hop.phan_tram_thay_doi_chi}% so với kỳ trước
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Số dư chênh lệch & Tỷ lệ tiết kiệm</div>
              <div
                className={`font-mono-num mt-1.5 text-2xl font-bold ${
                  duLieu.tong_hop.chenh_lech >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {duLieu.tong_hop.chenh_lech >= 0 ? '+' : ''}
                {dinhDangTienVND(duLieu.tong_hop.chenh_lech)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                Tỷ lệ tiết kiệm: {duLieu.tong_hop.ty_le_tiet_kiem}% · {duLieu.tong_hop.so_giao_dich} giao dịch
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Báo biểu Tổng hợp Thu – Chi theo thời gian
              </h3>
              <BieuDoCotThuChi duLieu={duLieu.chuoi_theo_ngay} />
            </div>

            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Báo biểu Cơ cấu Chi tiêu theo Danh mục
              </h3>
              <BieuDoTronCoCau
                cacMuc={chuyenDoiDuLieuBieuDoDanhMuc(duLieu.co_cau_danh_muc)}
                nhanGiua="Tổng chi tiêu"
                giaTriGiua={dinhDangTienVND(duLieu.tong_hop.tong_chi)}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Báo biểu Phân tích Xu hướng Chi tiêu Lũy kế & Dự báo Ngân sách
              </h3>
              {!quyenHan.la_pro && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                  <Lock className="h-3.5 w-3.5" />
                  Tính năng Pro
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              So sánh đường chi tiêu lũy kế thực tế với tổng hạn mức ngân sách hiện hành và đường dự báo cuối kỳ.
            </p>
            {quyenHan.la_pro ? (
              <BieuDoDuongDuBao
                chuoiTheoNgay={duLieu.chuoi_theo_ngay}
                tongHanMucNganSach={tongHanMuc}
                tongDuKienCuoiKy={tongDuKien > 0 ? tongDuKien : duLieu.tong_hop.tong_chi}
              />
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 p-8 text-center space-y-3">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <Lock className="h-5 w-5" />
                </div>
                <div className="space-y-1 max-w-md mx-auto">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Mở khóa Biểu đồ Dự báo Lũy kế & Xuất báo cáo CSV
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Xem đường dự báo chi tiêu cuối tháng so với hạn mức ngân sách để điều chỉnh thói quen chi tiêu kịp thời.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={khiMoQuangCao}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Xem video minh họa mở Pro 6h
                  </button>
                  <button
                    type="button"
                    onClick={khiMoNangCap}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    Nâng cấp gói Pro
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Biến động chi tiêu theo từng danh mục
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Nhận diện các danh mục tăng chi bất thường so với kỳ trước
              </p>
            </div>
            {duLieu.co_cau_danh_muc.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Chưa có khoản chi nào trong khoảng thời gian này.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-3">Danh mục</th>
                      <th className="px-6 py-3 text-right">Kỳ này</th>
                      <th className="px-6 py-3 text-right">Kỳ trước</th>
                      <th className="px-6 py-3 text-right">Tỷ trọng</th>
                      <th className="px-6 py-3 text-right">Xu hướng biến động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {duLieu.co_cau_danh_muc.map((row) => (
                      <tr key={row.ma_danh_muc} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{row.ten_danh_muc}</td>
                        <td className="px-6 py-3 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                          {dinhDangTienVND(row.tong_tien)}
                        </td>
                        <td className="px-6 py-3 text-right font-mono-num text-slate-500 dark:text-slate-400">
                          {dinhDangTienVND(row.tong_ky_truoc)}
                        </td>
                        <td className="px-6 py-3 text-right font-mono-num text-slate-700 dark:text-slate-300">
                          {row.ty_trong_phan_tram}%
                        </td>
                        <td className="px-6 py-3 text-right font-mono-num">
                          {row.xu_huong === 'up' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                              <ArrowUp className="h-3.5 w-3.5" />
                              Tăng {row.phan_tram_thay_doi}%
                            </span>
                          ) : row.xu_huong === 'down' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              <ArrowDown className="h-3.5 w-3.5" />
                              Giảm {Math.abs(row.phan_tram_thay_doi)}%
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                              <Minus className="h-3.5 w-3.5" />
                              Ổn định
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
