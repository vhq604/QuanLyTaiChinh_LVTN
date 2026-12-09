import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Scale,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { dinhDangNgayVN, dinhDangTienVND } from '../lib/goiApi.js';
import { BieuDoCotThuChi } from './BieuDo.jsx';

// Nhãn trạng thái dự báo ngân sách (dùng chung cho Tổng quan & màn hình Ngân sách)
export function ChiBaoTrangThaiDuBao({ trangThai, nhan }) {
  if (trangThai === 'exceeded') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {nhan}
      </span>
    );
  }
  if (trangThai === 'forecast_exceed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {nhan}
      </span>
    );
  }
  if (trangThai === 'warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        {nhan}
      </span>
    );
  }
  if (trangThai === 'insufficient_data') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        {nhan}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      {nhan}
    </span>
  );
}

// Màn hình Tổng quan (Dashboard)
export function TongQuanTrangChu({
  dsVi,
  xuHuong,
  giaoDichGanDay,
  dangTai,
  ngayChotLuong,
  hienHuongDanMoi,
  khiAnHuongDanMoi,
  khiMoThemNhanh,
  khiChuyenTrang,
}) {
  const tongSoDuVi = dsVi.reduce((tong, v) => tong + v.so_du_hien_tai, 0);
  const taiSanRong = xuHuong?.tai_san_rong;
  const tongThu = xuHuong?.tong_hop?.tong_thu ?? 0;
  const tongChi = xuHuong?.tong_hop?.tong_chi ?? 0;
  const chenhLech = xuHuong?.tong_hop?.chenh_lech ?? 0;
  const tyLeTietKiem = xuHuong?.tong_hop?.ty_le_tiet_kiem ?? 0;
  const dsDuBao = xuHuong?.du_bao_ngan_sach ?? [];
  const dsCanhBao = dsDuBao.filter(
    (b) => b.trang_thai_du_bao === 'exceeded' || b.trang_thai_du_bao === 'forecast_exceed' || b.trang_thai_du_bao === 'warning'
  );

  const daCoVi = dsVi.some((v) => v.so_du_hien_tai > 0) || dsVi.length > 1;
  const daCoGiaoDich = giaoDichGanDay.length > 0;
  const daCoNganSach = dsDuBao.length > 0;

  const cacBuocKhoiDau = [
    {
      tieuDe: '1. Khai báo nguồn tiền & số dư',
      moTa: 'Thêm nguồn tiền mặt hoặc ngân hàng với số dư ban đầu.',
      hoanThanh: daCoVi,
      nhanNut: 'Mở Nguồn tiền',
      khiNhan: () => khiChuyenTrang('vi-va-danh-muc'),
    },
    {
      tieuDe: '2. Ghi giao dịch đầu tiên',
      moTa: 'Lưu khoản thu nhập hoặc chi tiêu để tự động cập nhật số dư nguồn tiền.',
      hoanThanh: daCoGiaoDich,
      nhanNut: 'Ghi ngay',
      khiNhan: khiMoThemNhanh,
    },
    {
      tieuDe: '3. Gợi ý lập ngân sách',
      moTa: 'Áp dụng phân bổ 50/30/20 hoặc 6 chiếc lọ theo thu nhập.',
      hoanThanh: daCoNganSach,
      nhanNut: 'Thử gợi ý',
      khiNhan: () => khiChuyenTrang('goi-y-thong-minh'),
    },
    {
      tieuDe: '4. Xem xu hướng & thử thách',
      moTa: 'Theo dõi dự báo cuối kỳ và nhận huy hiệu kỷ luật.',
      hoanThanh: daCoGiaoDich && daCoNganSach,
      nhanNut: 'Khám phá',
      khiNhan: () => khiChuyenTrang('thu-thach-huy-hieu'),
    },
  ];

  if (dangTai && !xuHuong) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-pulse" />
          ))}
        </div>
        <div className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Khung hướng dẫn bắt đầu nhanh cho người mới */}
      {hienHuongDanMoi && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Hướng dẫn bắt đầu nhanh cho người mới
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Hoàn thành 4 bước cơ bản dưới đây để hệ thống tự động phân tích xu hướng và dự báo ngân sách cho bạn.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => khiChuyenTrang('huong-dan')}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Xem hướng dẫn chi tiết
              </button>
              <button
                type="button"
                onClick={khiAnHuongDanMoi}
                title="Ẩn hướng dẫn nhanh"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {cacBuocKhoiDau.map((buoc) => (
              <div
                key={buoc.tieuDe}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{buoc.tieuDe}</span>
                    {buoc.hoanThanh ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-400 dark:text-slate-600 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{buoc.moTa}</p>
                </div>

                <button
                  type="button"
                  onClick={buoc.khiNhan}
                  className="text-left text-xs font-semibold text-slate-900 dark:text-slate-100 hover:underline underline-offset-4 whitespace-nowrap"
                >
                  {buoc.hoanThanh ? 'Xem lại →' : `${buoc.nhanNut} →`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4 Thẻ chỉ số tài chính tổng hợp (KPI) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tài sản ròng (Net Worth)</span>
            <Scale className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="font-mono-num mt-2.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {dinhDangTienVND(taiSanRong?.tai_san_rong ?? tongSoDuVi)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            Nguồn tiền {dinhDangTienVND(tongSoDuVi)} · Tiết kiệm {dinhDangTienVND(taiSanRong?.tong_tiet_kiem ?? 0)}
            {taiSanRong && (taiSanRong.tong_cho_vay > 0 || taiSanRong.tong_di_vay > 0)
              ? ` · Nợ ròng ${dinhDangTienVND(taiSanRong.tong_cho_vay - taiSanRong.tong_di_vay)}`
              : ''}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tổng số dư nguồn tiền khả dụng</span>
            <WalletIcon className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="font-mono-num mt-2.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {dinhDangTienVND(tongSoDuVi)}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{dsVi.length} nguồn tiền đang hoạt động</span>
            <button
              type="button"
              onClick={() => khiChuyenTrang('vi-va-danh-muc')}
              className="font-medium text-slate-800 dark:text-slate-200 hover:underline underline-offset-4 whitespace-nowrap"
            >
              Chuyển tiền →
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Thu & Chi kỳ lương</span>
            <div className="flex items-center gap-1">
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <ArrowUpRight className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            </div>
          </div>
          <div className="font-mono-num mt-2 text-lg font-bold text-emerald-700 dark:text-emerald-400">
            +{dinhDangTienVND(tongThu)}
          </div>
          <div className="font-mono-num text-lg font-bold text-rose-700 dark:text-rose-400">
            -{dinhDangTienVND(tongChi)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {ngayChotLuong > 1 ? `Kỳ lương ngày ${ngayChotLuong}` : 'Theo tháng dương lịch'} · Chi kỳ trước{' '}
            <span className="font-mono-num">
              {(xuHuong?.tong_hop?.phan_tram_thay_doi_chi ?? 0) > 0 ? '+' : ''}
              {xuHuong?.tong_hop?.phan_tram_thay_doi_chi ?? 0}%
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Chênh lệch & Tỷ lệ tiết kiệm</span>
          </div>
          <div
            className={`font-mono-num mt-2.5 text-2xl font-bold ${
              chenhLech >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {chenhLech >= 0 ? '+' : ''}
            {dinhDangTienVND(chenhLech)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            Tỷ lệ tiết kiệm:{' '}
            <span
              className={`font-semibold ${
                tyLeTietKiem >= 20
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : tyLeTietKiem > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {tyLeTietKiem}%
            </span>{' '}
            · {xuHuong?.tong_hop?.so_giao_dich ?? 0} giao dịch
          </div>
        </div>
      </div>

      {/* Khu vực Biểu đồ Thu/Chi & Cảnh báo Dự báo Ngân sách */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Biến động thu chi trong kỳ</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {dinhDangNgayVN(xuHuong?.ky_thong_ke?.ngay_bat_dau)} – {dinhDangNgayVN(xuHuong?.ky_thong_ke?.ngay_ket_thuc)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => khiChuyenTrang('thong-ke-xu-huong')}
              className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Xem phân tích chi tiết
            </button>
          </div>
          <BieuDoCotThuChi duLieu={xuHuong?.chuoi_theo_ngay ?? []} />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Dự báo ngân sách cuối kỳ</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Cảnh báo sớm dựa trên tốc độ chi tiêu trung bình ngày
                </p>
              </div>
              <button
                type="button"
                onClick={() => khiChuyenTrang('ngan-sach')}
                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                Quản lý
              </button>
            </div>

            {dsDuBao.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">Bạn chưa thiết lập ngân sách nào.</p>
                <button
                  type="button"
                  onClick={() => khiChuyenTrang('goi-y-thong-minh')}
                  className="mt-3 inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Thử gợi ý lập ngân sách thông minh
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(dsCanhBao.length > 0 ? dsCanhBao : dsDuBao).slice(0, 4).map((b) => (
                  <div key={b.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{b.ten_danh_muc}</span>
                      <ChiBaoTrangThaiDuBao trangThai={b.trang_thai_du_bao} nhan={b.nhan_du_bao} />
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          b.trang_thai_du_bao === 'exceeded'
                            ? 'bg-rose-600'
                            : b.trang_thai_du_bao === 'forecast_exceed' || b.trang_thai_du_bao === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, b.phan_tram_su_dung)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      <span>
                        Đã chi {dinhDangTienVND(b.da_chi)} / {dinhDangTienVND(b.han_muc)}
                      </span>
                      <span>
                        {b.tinh_chat === 'fixed'
                          ? 'Chi cố định'
                          : b.trang_thai_du_bao === 'insufficient_data'
                          ? 'Chờ thêm dữ liệu'
                          : `Dự kiến: ${dinhDangTienVND(b.du_kien_cuoi_ky)}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{dsCanhBao.length} ngân sách cần lưu ý</span>
            <button
              type="button"
              onClick={() => khiChuyenTrang('goi-y-thong-minh')}
              className="font-medium text-slate-800 dark:text-slate-200 hover:underline whitespace-nowrap shrink-0"
            >
              Gợi ý 50/30/20 & 6 chiếc lọ →
            </button>
          </div>
        </div>
      </div>

      {/* Bảng 5 giao dịch gần đây */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Giao dịch gần đây</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">5 bản ghi thu nhập và chi tiêu mới nhất</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => khiChuyenTrang('giao-dich')}
              className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Xem tất cả
            </button>
            <button
              type="button"
              onClick={khiMoThemNhanh}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Ghi nhận nhanh
            </button>
          </div>
        </div>

        {giaoDichGanDay.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có giao dịch nào được ghi nhận.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-800/50">
                <tr>
                  <th className="px-6 py-3">Ngày</th>
                  <th className="px-6 py-3">Danh mục & Ghi chú</th>
                  <th className="px-6 py-3">Nguồn tiền</th>
                  <th className="px-6 py-3 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {giaoDichGanDay.slice(0, 5).map((gd) => (
                  <tr key={gd.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-3 font-mono-num text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {dinhDangNgayVN(gd.ngay_giao_dich)}
                    </td>
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{gd.ten_danh_muc}</div>
                      {gd.ghi_chu && <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">{gd.ghi_chu}</div>}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{gd.ten_vi}</td>
                    <td
                      className={`px-6 py-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                        gd.loai_giao_dich === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {gd.loai_giao_dich === 'income' ? '+' : '-'}
                      {dinhDangTienVND(gd.so_tien)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
