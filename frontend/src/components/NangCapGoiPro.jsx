import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CreditCard,
  Crown,
  PlayCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { dinhDangNgayVN, dinhDangTienVND, goiApi } from '../lib/goiApi.js';

const NHAN_PHUONG_THUC = {
  vnpay: 'Cổng VNPay QR',
  momo: 'Ví điện tử MoMo',
  bank_qr: 'Chuyển khoản VietQR 24/7',
};

const BANG_SO_SANH = [
  { tinhNang: 'Số lượng ví tiền quản lý', coBan: 'Tối đa 3 ví', pro: 'Không giới hạn' },
  { tinhNang: 'Số hạn mức ngân sách', coBan: 'Tối đa 6 ngân sách', pro: 'Không giới hạn' },
  { tinhNang: 'Gợi ý phân bổ thông minh', coBan: 'Quy tắc 50/30/20', pro: '50/30/20 + 6 chiếc lọ (JARS) & Áp dụng 1 chạm' },
  { tinhNang: 'Biểu đồ dự báo lũy kế cuối kỳ', coBan: 'Khóa', pro: 'Mở khóa đầy đủ' },
  { tinhNang: 'Xuất báo cáo giao dịch CSV', coBan: 'Khóa', pro: 'Tải về không giới hạn' },
  { tinhNang: 'Quảng cáo tài trợ trong ứng dụng', coBan: 'Có hiển thị banner', pro: 'Không quảng cáo' },
];

function dinhDangNgayGioVN(chuoiThoiGian) {
  if (!chuoiThoiGian) return '—';
  const chuoiChuan = String(chuoiThoiGian).includes('T')
    ? String(chuoiThoiGian)
    : `${String(chuoiThoiGian).replace(' ', 'T')}Z`;
  const d = new Date(chuoiChuan);
  if (Number.isNaN(d.getTime())) return dinhDangNgayVN(chuoiThoiGian);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${dinhDangNgayVN(d.toISOString().slice(0, 10))} lúc ${hh}:${mm}`;
}

// Màn hình Gói dịch vụ & Nâng cấp Pro
export function NangCapGoiPro({ quyenHan, khiCapNhatQuyenHan, khiMoQuangCao }) {
  const [duLieuTrangThai, setDuLieuTrangThai] = useState(null);
  const [dangTai, setDangTai] = useState(true);
  const [loi, setLoi] = useState(null);

  const [goiThanhToan, setGoiThanhToan] = useState(null);
  const [phuongThuc, setPhuongThuc] = useState('vnpay');
  const [dangThanhToan, setDangThanhToan] = useState(false);
  const [loiThanhToan, setLoiThanhToan] = useState(null);

  const taiTrangThaiGoi = useCallback(async () => {
    setDangTai(true);
    setLoi(null);
    try {
      const ketQua = await goiApi('/api/subscription/status');
      setDuLieuTrangThai(ketQua);
      if (ketQua.quyen_han) khiCapNhatQuyenHan(ketQua.quyen_han);
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải thông tin gói dịch vụ.');
    } finally {
      setDangTai(false);
    }
  }, [khiCapNhatQuyenHan]);

  useEffect(() => {
    void taiTrangThaiGoi();
  }, [taiTrangThaiGoi, quyenHan.la_pro, quyenHan.ma_goi, quyenHan.so_lan_xem_quang_cao]);

  async function xuLyXacNhanThanhToan() {
    if (!goiThanhToan || dangThanhToan) return;
    setDangThanhToan(true);
    setLoiThanhToan(null);
    try {
      const ketQua = await goiApi('/api/subscription/purchase', {
        method: 'POST',
        body: JSON.stringify({
          ma_goi: goiThanhToan.ma_goi,
          phuong_thuc_thanh_toan: phuongThuc,
        }),
      });
      setGoiThanhToan(null);
      khiCapNhatQuyenHan(ketQua.quyen_han, ketQua.message);
      await taiTrangThaiGoi();
    } catch (err) {
      setLoiThanhToan(err instanceof Error ? err.message : 'Thanh toán thất bại. Vui lòng thử lại.');
    } finally {
      setDangThanhToan(false);
    }
  }

  const dsGoi = duLieuTrangThai?.ds_goi ?? [];
  const hanHieuLuc =
    quyenHan.nguon_quyen === 'paid'
      ? quyenHan.ngay_het_han_goi
      : quyenHan.nguon_quyen === 'ad_pass'
      ? quyenHan.ngay_het_han_quang_cao
      : null;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Crown className={`h-4 w-4 ${quyenHan.la_pro ? 'text-amber-500' : 'text-slate-400'}`} />
              <span>Trạng thái gói thành viên hiện tại</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{quyenHan.ten_goi}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {quyenHan.la_pro
                ? `Hiệu lực đến: ${dinhDangNgayGioVN(hanHieuLuc)} · Đã mở khóa toàn bộ tính năng Pro và tắt quảng cáo.`
                : 'Bạn đang dùng gói miễn phí. Nâng cấp Pro hoặc xem video minh họa để mở khóa Pro 6 giờ (tối đa 3 lượt/ngày).'}
            </p>
          </div>

          <button
            type="button"
            onClick={khiMoQuangCao}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-4 py-2.5 text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors whitespace-nowrap shrink-0"
          >
            <PlayCircle className="h-4 w-4" />
            Xem video minh họa (Nhận 6h Pro)
          </button>
        </div>

        {duLieuTrangThai && (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4 sm:grid-cols-3 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Ví tiền đang sử dụng</div>
              <div className="font-mono-num mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {duLieuTrangThai.thong_ke_su_dung.so_vi} / {quyenHan.toi_da_vi ?? 'Không giới hạn'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Ngân sách đang thiết lập</div>
              <div className="font-mono-num mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {duLieuTrangThai.thong_ke_su_dung.so_ngan_sach} / {quyenHan.toi_da_ngan_sach ?? 'Không giới hạn'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Số lần nhận thưởng quảng cáo</div>
              <div className="font-mono-num mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {duLieuTrangThai?.quang_cao_hom_nay?.so_luot_da_dung ?? 0} / 3 lượt hôm nay
              </div>
            </div>
          </div>
        )}
      </section>

      {loi && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {loi}
        </div>
      )}

      {dangTai && dsGoi.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {dsGoi.map((goi) => {
            const laGoiDangTraPhi = quyenHan.nguon_quyen === 'paid' && quyenHan.ma_goi === goi.ma_goi;
            const laGoiMienPhiHienTai = !quyenHan.la_pro && goi.ma_goi === 'free';
            const noiBat = goi.ma_goi === 'pro_yearly';

            return (
              <div
                key={goi.ma_goi}
                className={`rounded-xl border p-6 flex flex-col justify-between transition-colors ${
                  noiBat
                    ? 'border-slate-900 dark:border-slate-200 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{goi.doi_tuong}</div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{goi.ten_goi}</h3>
                      {goi.ma_goi === 'pro_yearly' && (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Tiết kiệm 32%</span>
                      )}
                    </div>
                  </div>

                  <div className="border-y border-slate-100 dark:border-slate-800 py-4">
                    <div className="font-mono-num text-3xl font-bold text-slate-900 dark:text-white">
                      {goi.gia_tien === 0 ? '0 đ' : dinhDangTienVND(goi.gia_tien)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{goi.nhan_chu_ky}</div>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                    {goi.quyen_loi.map((muc) => (
                      <li key={muc} className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{muc}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  {goi.ma_goi === 'free' ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-4 py-2.5 text-sm font-medium text-slate-500 dark:text-slate-400 cursor-default"
                    >
                      {laGoiMienPhiHienTai ? 'Gói đang áp dụng' : 'Gói mặc định'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setLoiThanhToan(null);
                        setGoiThanhToan(goi);
                      }}
                      className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                        noiBat
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                          : 'border border-slate-900 dark:border-slate-200 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                      {laGoiDangTraPhi ? `Gia hạn thêm ${goi.so_ngay_hieu_luc} ngày` : `Mua ${goi.ten_goi}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">So sánh quyền lợi Cơ bản & Pro</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Bạn có thể mở khóa toàn bộ quyền lợi Pro thông qua đăng ký gói hoặc xem video minh họa (6 giờ/lượt, tối đa 3 lượt/ngày).
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-6 py-3">Tính năng</th>
                <th className="px-6 py-3">Gói Cơ bản (Miễn phí)</th>
                <th className="px-6 py-3">Thành viên Pro / Vé 6h</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {BANG_SO_SANH.map((dong) => (
                <tr key={dong.tinhNang} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{dong.tinhNang}</td>
                  <td className="px-6 py-3 text-slate-600 dark:text-slate-400">{dong.coBan}</td>
                  <td className="px-6 py-3 font-medium text-emerald-700 dark:text-emerald-400">{dong.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {duLieuTrangThai && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Lịch sử mua gói Pro</h3>
            </div>
            {duLieuTrangThai.ds_don_hang.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Chưa có giao dịch mua gói nào.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {duLieuTrangThai.ds_don_hang.map((don) => (
                  <div key={don.id} className="px-6 py-3.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {don.ma_goi === 'pro_yearly' ? 'Gói Pro Năm (365 ngày)' : 'Gói Pro Tháng (30 ngày)'}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
                        {don.ma_don_hang} · {NHAN_PHUONG_THUC[don.phuong_thuc_thanh_toan]} · {dinhDangNgayGioVN(don.ngay_tao)}
                      </div>
                    </div>
                    <div className="font-mono-num font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {dinhDangTienVND(don.so_tien)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Lịch sử nhận thưởng quảng cáo</h3>
            </div>
            {duLieuTrangThai.ds_quang_cao.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Bạn chưa xem quảng cáo nhận thưởng lần nào.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {duLieuTrangThai.ds_quang_cao.map((log) => (
                  <div key={log.id} className="px-6 py-3.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{log.tieu_de_quang_cao}</div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">{dinhDangNgayGioVN(log.ngay_nhan_thuong)}</div>
                    </div>
                    <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      +{log.so_gio_thuong}h Pro
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {goiThanhToan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Xác nhận thanh toán gói Pro</h3>
              <button
                type="button"
                onClick={() => setGoiThanhToan(null)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Gói đăng ký</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{goiThanhToan.ten_goi}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Thời hạn sử dụng</span>
                <span className="font-mono-num text-slate-900 dark:text-slate-100">{goiThanhToan.so_ngay_hieu_luc} ngày</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="font-medium text-slate-700 dark:text-slate-300">Tổng thanh toán</span>
                <span className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                  {dinhDangTienVND(goiThanhToan.gia_tien)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Chọn phương thức thanh toán
              </label>
              {[
                { id: 'vnpay', nhan: 'Cổng thanh toán VNPay QR', bieuTuong: QrCode },
                { id: 'momo', nhan: 'Ví điện tử MoMo', bieuTuong: Smartphone },
                { id: 'bank_qr', nhan: 'Chuyển khoản nhanh VietQR 24/7', bieuTuong: CreditCard },
              ].map((m) => {
                const BieuTuong = m.bieuTuong;
                const daChon = phuongThuc === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPhuongThuc(m.id)}
                    className={`w-full flex items-center justify-between rounded-lg border px-4 py-3 text-sm transition-colors ${
                      daChon
                        ? 'border-slate-900 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <BieuTuong className="h-4 w-4" />
                      <span>{m.nhan}</span>
                    </span>
                    {daChon && <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-start gap-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Môi trường mô phỏng thanh toán tức thì: gói Pro sẽ được kích hoạt ngay sau khi bạn xác nhận đơn hàng.
              </span>
            </div>

            {loiThanhToan && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {loiThanhToan}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setGoiThanhToan(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={dangThanhToan}
                onClick={xuLyXacNhanThanhToan}
                className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
              >
                {dangThanhToan ? 'Đang xử lý...' : `Thanh toán ${dinhDangTienVND(goiThanhToan.gia_tien)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
