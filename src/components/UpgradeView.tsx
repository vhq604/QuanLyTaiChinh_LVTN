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
import { apiFetch, formatDateVN, formatVND } from '../lib/api';
import type { PlanInfo, SubscriptionStatusResponse, UserEntitlement } from '../types';

interface UpgradeViewProps {
  entitlement: UserEntitlement;
  onEntitlementUpdated: (entitlement: UserEntitlement, toastMsg?: string) => void;
  onOpenRewardedAd: () => void;
}

const PAYMENT_METHOD_LABELS: Record<'vnpay' | 'momo' | 'bank_qr', string> = {
  vnpay: 'Cổng VNPay QR',
  momo: 'Ví điện tử MoMo',
  bank_qr: 'Chuyển khoản VietQR 24/7',
};

const COMPARISON_ROWS = [
  { feature: 'Số lượng ví tiền quản lý', free: 'Tối đa 3 ví', pro: 'Không giới hạn' },
  { feature: 'Số hạn mức ngân sách', free: 'Tối đa 6 ngân sách', pro: 'Không giới hạn' },
  { feature: 'Gợi ý phân bổ thông minh', free: 'Quy tắc 50/30/20', pro: '50/30/20 + 6 chiếc lọ (JARS) & Áp dụng 1 chạm' },
  { feature: 'Biểu đồ dự báo lũy kế cuối kỳ', free: 'Khóa', pro: 'Mở khóa đầy đủ' },
  { feature: 'Xuất báo cáo giao dịch CSV', free: 'Khóa', pro: 'Tải về không giới hạn' },
  { feature: 'Quảng cáo tài trợ trong ứng dụng', free: 'Có hiển thị banner', pro: 'Không quảng cáo' },
];

function formatDateTimeVN(isoStr: string | null | undefined): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return formatDateVN(isoStr);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDateVN(d.toISOString().slice(0, 10))} lúc ${hh}:${mm}`;
}

export function UpgradeView({ entitlement, onEntitlementUpdated, onOpenRewardedAd }: UpgradeViewProps) {
  const [statusData, setStatusData] = useState<SubscriptionStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [checkoutPlan, setCheckoutPlan] = useState<PlanInfo | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'vnpay' | 'momo' | 'bank_qr'>('vnpay');
  const [purchasing, setPurchasing] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<SubscriptionStatusResponse>('/api/subscription/status');
      setStatusData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải thông tin gói dịch vụ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus, entitlement.is_pro, entitlement.plan_code, entitlement.ad_watch_count]);

  async function handleConfirmPurchase() {
    if (!checkoutPlan || purchasing) return;
    setPurchasing(true);
    setCheckoutError(null);
    try {
      const res = await apiFetch<{ entitlement: UserEntitlement; message: string }>('/api/subscription/purchase', {
        method: 'POST',
        body: JSON.stringify({
          plan_code: checkoutPlan.code,
          payment_method: paymentMethod,
        }),
      });
      setCheckoutPlan(null);
      onEntitlementUpdated(res.entitlement, res.message);
      await loadStatus();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Thanh toán thất bại. Vui lòng thử lại.');
    } finally {
      setPurchasing(false);
    }
  }

  const plans = statusData?.plans ?? [];
  const activeExpiry =
    entitlement.source === 'paid'
      ? entitlement.subscription_expires_at
      : entitlement.source === 'ad_pass'
      ? entitlement.ad_pass_expires_at
      : null;

  return (
    <div className="space-y-6">
      {/* Current Plan Status */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Crown className={`h-4 w-4 ${entitlement.is_pro ? 'text-amber-500' : 'text-slate-400'}`} />
              <span>Trạng thái gói thành viên hiện tại</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{entitlement.plan_label}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {entitlement.is_pro
                ? `Hiệu lực đến: ${formatDateTimeVN(activeExpiry)} · Đã mở khóa toàn bộ tính năng Pro và tắt quảng cáo.`
                : 'Bạn đang dùng gói miễn phí. Nâng cấp Pro hoặc xem quảng cáo 10 giây để mở khóa toàn bộ tính năng trong 24 giờ.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenRewardedAd}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-4 py-2.5 text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors whitespace-nowrap shrink-0"
          >
            <PlayCircle className="h-4 w-4" />
            Xem quảng cáo 10s (Nhận 24h Pro miễn phí)
          </button>
        </div>

        {statusData && (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 dark:border-slate-800 pt-4 sm:grid-cols-3 text-xs">
            <div>
              <div className="text-slate-500 dark:text-slate-400">Ví tiền đang sử dụng</div>
              <div className="font-mono-num mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {statusData.usage.wallet_count} / {entitlement.max_wallets ?? 'Không giới hạn'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Ngân sách đang thiết lập</div>
              <div className="font-mono-num mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {statusData.usage.budget_count} / {entitlement.max_budgets ?? 'Không giới hạn'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">Số lần nhận thưởng quảng cáo</div>
              <div className="font-mono-num mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                {entitlement.ad_watch_count} lần
              </div>
            </div>
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Pricing Cards */}
      {loading && plans.length === 0 ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrentPaid = entitlement.source === 'paid' && entitlement.plan_code === plan.code;
            const isCurrentFree = !entitlement.is_pro && plan.code === 'free';
            const isHighlighted = plan.code === 'pro_yearly';

            return (
              <div
                key={plan.code}
                className={`rounded-xl border p-6 flex flex-col justify-between transition-colors ${
                  isHighlighted
                    ? 'border-slate-900 dark:border-slate-200 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{plan.audience}</div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{plan.name}</h3>
                      {plan.code === 'pro_yearly' && (
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Tiết kiệm 32%</span>
                      )}
                    </div>
                  </div>

                  <div className="border-y border-slate-100 dark:border-slate-800 py-4">
                    <div className="font-mono-num text-3xl font-bold text-slate-900 dark:text-white">
                      {plan.price === 0 ? '0 đ' : formatVND(plan.price)}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{plan.cadence_label}</div>
                  </div>

                  <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                    {plan.limits.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  {plan.code === 'free' ? (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-4 py-2.5 text-sm font-medium text-slate-500 dark:text-slate-400 cursor-default"
                    >
                      {isCurrentFree ? 'Gói đang áp dụng' : 'Gói mặc định'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckoutError(null);
                        setCheckoutPlan(plan);
                      }}
                      className={`w-full inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors ${
                        isHighlighted
                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                          : 'border border-slate-900 dark:border-slate-200 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
                      {isCurrentPaid ? `Gia hạn thêm ${plan.duration_days} ngày` : `Mua ${plan.name}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Feature Comparison Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">So sánh quyền lợi Cơ bản & Pro</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Bạn có thể mở khóa toàn bộ quyền lợi Pro thông qua đăng ký gói hoặc xem quảng cáo tài trợ 10 giây.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-6 py-3">Tính năng</th>
                <th className="px-6 py-3">Gói Cơ bản (Miễn phí)</th>
                <th className="px-6 py-3">Thành viên Pro / Vé 24h</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{row.feature}</td>
                  <td className="px-6 py-3 text-slate-600 dark:text-slate-400">{row.free}</td>
                  <td className="px-6 py-3 font-medium text-emerald-700 dark:text-emerald-400">{row.pro}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Order & Ad Reward History */}
      {statusData && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Lịch sử mua gói Pro</h3>
            </div>
            {statusData.orders.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Chưa có giao dịch mua gói nào.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {statusData.orders.map((ord) => (
                  <div key={ord.id} className="px-6 py-3.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {ord.plan_code === 'pro_yearly' ? 'Gói Pro Năm (365 ngày)' : 'Gói Pro Tháng (30 ngày)'}
                      </div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5 font-mono-num">
                        {ord.order_code} · {PAYMENT_METHOD_LABELS[ord.payment_method]} · {formatDateTimeVN(ord.created_at)}
                      </div>
                    </div>
                    <div className="font-mono-num font-bold text-slate-900 dark:text-slate-100 shrink-0">
                      {formatVND(ord.amount)}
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
            {statusData.ad_logs.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Bạn chưa xem quảng cáo nhận thưởng lần nào.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {statusData.ad_logs.map((log) => (
                  <div key={log.id} className="px-6 py-3.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate">{log.ad_title}</div>
                      <div className="text-slate-500 dark:text-slate-400 mt-0.5">{formatDateTimeVN(log.granted_at)}</div>
                    </div>
                    <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                      +{log.reward_hours}h Pro
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Checkout Modal */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Xác nhận thanh toán gói Pro</h3>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Gói đăng ký</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">{checkoutPlan.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-slate-400">Thời hạn sử dụng</span>
                <span className="font-mono-num text-slate-900 dark:text-slate-100">{checkoutPlan.duration_days} ngày</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
                <span className="font-medium text-slate-700 dark:text-slate-300">Tổng thanh toán</span>
                <span className="font-mono-num text-lg font-bold text-slate-900 dark:text-white">
                  {formatVND(checkoutPlan.price)}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Chọn phương thức thanh toán
              </label>
              {[
                { id: 'vnpay' as const, label: 'Cổng thanh toán VNPay QR', icon: QrCode },
                { id: 'momo' as const, label: 'Ví điện tử MoMo', icon: Smartphone },
                { id: 'bank_qr' as const, label: 'Chuyển khoản nhanh VietQR 24/7', icon: CreditCard },
              ].map((m) => {
                const Icon = m.icon;
                const selected = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`w-full flex items-center justify-between rounded-lg border px-4 py-3 text-sm transition-colors ${
                      selected
                        ? 'border-slate-900 dark:border-slate-200 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{m.label}</span>
                    </span>
                    {selected && <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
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

            {checkoutError && (
              <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {checkoutError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={purchasing}
                onClick={handleConfirmPurchase}
                className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
              >
                {purchasing ? 'Đang xử lý...' : `Thanh toán ${formatVND(checkoutPlan.price)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
