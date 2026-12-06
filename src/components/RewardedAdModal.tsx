import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, PlayCircle, Sparkles, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { UserEntitlement } from '../types';

interface RewardedAdModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: (entitlement: UserEntitlement, message: string) => void;
}

const SPONSOR_ADS = [
  {
    sponsor: 'Đối tác Tài chính An Tâm',
    title: 'Tiết kiệm tích lũy trực tuyến linh hoạt — Lãi suất 5,8%/năm',
    body: 'Tự động trích 10% thu nhập hàng tháng vào quỹ dự phòng khẩn cấp, rút gốc linh hoạt bất cứ lúc nào không mất lãi.',
    ctaLabel: 'Sản phẩm minh họa tài trợ',
  },
  {
    sponsor: 'Ngân hàng Số Thế Hệ Mới',
    title: 'Hoàn tiền 5% cho chi tiêu Siêu thị & Hóa đơn điện nước',
    body: 'Quản lý mọi giao dịch thẻ và đồng bộ hạn mức chi tiêu theo tháng giúp kiểm soát ngân sách gia đình hiệu quả.',
    ctaLabel: 'Ưu đãi đối tác tài trợ',
  },
  {
    sponsor: 'Quỹ Đầu Tư Chỉ Số VN30',
    title: 'Đầu tư định kỳ chỉ từ 100.000đ mỗi tuần',
    body: 'Xây dựng thói quen tích sản dài hạn song hành cùng quy tắc 6 chiếc lọ (JARS) cho mục tiêu tự do tài chính.',
    ctaLabel: 'Thông tin tài trợ giáo dục tài chính',
  },
];

const AD_DURATION_SECONDS = 10;

export function RewardedAdModal({ open, onClose, onUnlocked }: RewardedAdModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(AD_DURATION_SECONDS);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adIndex, setAdIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    setSecondsLeft(AD_DURATION_SECONDS);
    setClaiming(false);
    setError(null);
    setAdIndex((prev) => (prev + 1) % SPONSOR_ADS.length);
  }, [open]);

  useEffect(() => {
    if (!open || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, secondsLeft]);

  if (!open) return null;

  const currentAd = SPONSOR_ADS[adIndex];
  const progressPercent = Math.round(((AD_DURATION_SECONDS - secondsLeft) / AD_DURATION_SECONDS) * 100);
  const readyToClaim = secondsLeft === 0;

  async function handleClaimReward() {
    if (!readyToClaim || claiming) return;
    setClaiming(true);
    setError(null);
    try {
      const res = await apiFetch<{ entitlement: UserEntitlement; message: string }>('/api/subscription/ad-reward', {
        method: 'POST',
        body: JSON.stringify({ ad_title: currentAd.title }),
      });
      onUnlocked(res.entitlement, res.message);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận phần thưởng quảng cáo.');
    } finally {
      setClaiming(false);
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
                Xem quảng cáo nhận 24 giờ Pro miễn phí
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mở khóa không giới hạn ví, ngân sách, quy tắc 6 chiếc lọ & xuất CSV trong 24 giờ.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sponsored Ad Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 space-y-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wide">
            <span>Nội dung tài trợ · {currentAd.sponsor}</span>
            <span className="font-mono-num">
              {readyToClaim ? 'Đã hoàn tất' : `Còn ${secondsLeft}s`}
            </span>
          </div>
          <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 leading-snug">
            {currentAd.title}
          </h4>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {currentAd.body}
          </p>
          <div className="pt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            {currentAd.ctaLabel}
          </div>
        </div>

        {/* Countdown Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              {readyToClaim ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Đã đủ thời lượng xem! Bạn có thể nhận thưởng ngay.</span>
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <span>Vui lòng giữ cửa sổ này trong {secondsLeft} giây nữa...</span>
                </>
              )}
            </span>
            <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{progressPercent}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                readyToClaim ? 'bg-emerald-600' : 'bg-amber-500'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {readyToClaim ? 'Đóng' : 'Hủy bỏ'}
          </button>
          <button
            type="button"
            disabled={!readyToClaim || claiming}
            onClick={handleClaimReward}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs sm:text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className="h-4 w-4" />
            {claiming
              ? 'Đang kích hoạt...'
              : readyToClaim
              ? 'Nhận 24 giờ dùng thử Pro'
              : `Chờ ${secondsLeft}s...`}
          </button>
        </div>
      </div>
    </div>
  );
}
