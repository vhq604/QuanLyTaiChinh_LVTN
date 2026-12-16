import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, PlayCircle, Sparkles, X } from 'lucide-react';
import { goiApi } from '../lib/goiApi.js';

const QUANG_CAO_TAI_TRO = [
  {
    nhaTaiTro: 'Thương hiệu minh họa A',
    tieuDe: 'Lập kế hoạch tiết kiệm theo mục tiêu cá nhân',
    noiDung: 'Gợi ý chia thu nhập theo mục tiêu, theo dõi tiến độ và chủ động điều chỉnh kế hoạch.',
    nhanNut: 'Nội dung giả lập cho mục đích trình diễn',
  },
  {
    nhaTaiTro: 'Thương hiệu minh họa B',
    tieuDe: 'Theo dõi chi tiêu và ưu đãi trên một giao diện',
    noiDung: 'Một giao diện minh họa cách xem giao dịch và hạn mức chi tiêu trong tháng.',
    nhanNut: 'Nội dung giả lập cho mục đích trình diễn',
  },
  {
    nhaTaiTro: 'Thương hiệu minh họa C',
    tieuDe: 'Bắt đầu xây dựng thói quen tiết kiệm đều đặn',
    noiDung: 'Đặt mục tiêu tiết kiệm và quan sát số tiền tích lũy theo thời gian.',
    nhanNut: 'Nội dung giả lập cho mục đích trình diễn',
  },
];

const THOI_LUONG_QUANG_CAO_GIAY = 10;

// Hộp thoại video quảng cáo minh họa để nhận 6 giờ dùng thử gói Pro
export function HopThoaiQuangCao({ dangMo, khiDong, khiMoKhoaThanhCong }) {
  const [soGiayConLai, setSoGiayConLai] = useState(THOI_LUONG_QUANG_CAO_GIAY);
  const [dangNhanThuong, setDangNhanThuong] = useState(false);
  const [loi, setLoi] = useState(null);
  const [chiSoQuangCao, setChiSoQuangCao] = useState(0);
  const [soLuotConLaiHomNay, setSoLuotConLaiHomNay] = useState(null);

  useEffect(() => {
    if (!dangMo) return;
    setSoGiayConLai(THOI_LUONG_QUANG_CAO_GIAY);
    setDangNhanThuong(false);
    setLoi(null);
    setSoLuotConLaiHomNay(null);
    setChiSoQuangCao((truoc) => (truoc + 1) % QUANG_CAO_TAI_TRO.length);
    void goiApi('/api/subscription/status')
      .then((ketQua) => setSoLuotConLaiHomNay(ketQua.quang_cao_hom_nay?.so_luot_con_lai ?? 0))
      .catch(() => setSoLuotConLaiHomNay(null));
  }, [dangMo]);

  useEffect(() => {
    if (!dangMo || soGiayConLai <= 0) return;
    const boDem = window.setInterval(() => {
      setSoGiayConLai((truoc) => (truoc <= 1 ? 0 : truoc - 1));
    }, 1000);
    return () => window.clearInterval(boDem);
  }, [dangMo, soGiayConLai]);

  if (!dangMo) return null;

  const quangCaoHienTai = QUANG_CAO_TAI_TRO[chiSoQuangCao];
  const hetLuotHomNay = soLuotConLaiHomNay === 0;
  const phanTramTienDo = Math.round(((THOI_LUONG_QUANG_CAO_GIAY - soGiayConLai) / THOI_LUONG_QUANG_CAO_GIAY) * 100);
  const sanSangNhan = soGiayConLai === 0;

  async function xuLyNhanThuong() {
    if (!sanSangNhan || dangNhanThuong) return;
    setDangNhanThuong(true);
    setLoi(null);
    try {
      const ketQua = await goiApi('/api/subscription/ad-reward', {
        method: 'POST',
        body: JSON.stringify({ tieu_de_quang_cao: quangCaoHienTai.tieuDe }),
      });
      khiMoKhoaThanhCong(ketQua.quyen_han, ketQua.message);
      khiDong();
    } catch (err) {
      setLoi(err instanceof Error ? err.message : 'Không thể xác nhận phần thưởng quảng cáo.');
    } finally {
      setDangNhanThuong(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <PlayCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Xem video minh họa nhận 6 giờ Pro
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mở khóa tính năng Pro trong 6 giờ. Tối đa 3 lượt mỗi ngày.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={khiDong}
            className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            <span>Video quảng cáo minh họa · không phải quảng cáo thật</span>
            <span className="font-mono-num">{sanSangNhan ? 'Đã hoàn tất' : `Còn ${soGiayConLai}s`}</span>
          </div>
          <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">{quangCaoHienTai.tieuDe}</h4>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{quangCaoHienTai.noiDung}</p>
          <div className="pt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{quangCaoHienTai.nhanNut}</div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              {sanSangNhan ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>{hetLuotHomNay ? 'Bạn đã hết lượt hôm nay.' : 'Đã hết thời lượng minh họa! Có thể nhận thưởng.'}</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>Vui lòng giữ cửa sổ này trong {soGiayConLai} giây nữa...</span>
                </>
              )}
            </span>
            <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{phanTramTienDo}%</span>
          </div>
          <div className="text-right text-xs text-slate-500 dark:text-slate-400">
            {soLuotConLaiHomNay === null ? 'Đang tải số lượt còn lại...' : `Hôm nay còn ${soLuotConLaiHomNay}/3 lượt xem`}
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${sanSangNhan ? 'bg-emerald-600' : 'bg-amber-500'}`}
              style={{ width: `${phanTramTienDo}%` }}
            />
          </div>
        </div>

        {loi && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            {loi}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={khiDong}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {sanSangNhan ? 'Đóng' : 'Hủy bỏ'}
          </button>
          <button
            type="button"
            disabled={!sanSangNhan || dangNhanThuong || hetLuotHomNay || soLuotConLaiHomNay === null}
            onClick={xuLyNhanThuong}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs sm:text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className="h-4 w-4" />
            {dangNhanThuong
              ? 'Đang kích hoạt...'
              : hetLuotHomNay
              ? 'Đã hết lượt hôm nay'
              : sanSangNhan
              ? 'Nhận 6 giờ Pro'
              : `Chờ ${soGiayConLai}s...`}
          </button>
        </div>
      </div>
    </div>
  );
}
