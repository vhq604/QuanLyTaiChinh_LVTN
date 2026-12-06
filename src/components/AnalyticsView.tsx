import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Crown, Download, Lock, Minus, PlayCircle } from 'lucide-react';
import {
  apiFetch,
  downloadAuthorizedCsv,
  formatDateVN,
  formatVND,
  getMonthRange,
  getPaydayRange,
  isUpgradeRequiredError,
} from '../lib/api';
import type { TrendsResponse, UserEntitlement, Wallet } from '../types';
import {
  DonutBreakdownChart,
  ForecastLineChart,
  getCategoryBreakdownChartItems,
  IncomeExpenseBarChart,
} from './Charts';

interface AnalyticsViewProps {
  wallets: Wallet[];
  paydayDay: number;
  entitlement: UserEntitlement;
  onOpenUpgrade: () => void;
  onOpenRewardedAd: () => void;
}

export function AnalyticsView({
  wallets,
  paydayDay,
  entitlement,
  onOpenUpgrade,
  onOpenRewardedAd,
}: AnalyticsViewProps) {
  const defaultRange = getPaydayRange(paydayDay);
  const [startDate, setStartDate] = useState(defaultRange.startDate);
  const [endDate, setEndDate] = useState(defaultRange.endDate);
  const [walletId, setWalletId] = useState('');
  const [data, setData] = useState<TrendsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<string | null>(null);

  async function loadAnalytics() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ startDate, endDate });
      if (walletId) params.set('walletId', walletId);
      const res = await apiFetch<TrendsResponse>(`/api/analytics/trends?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu phân tích.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAnalytics();
  }, [startDate, endDate, walletId]);

  async function handleExportCsv() {
    if (!entitlement.is_pro) {
      setUpgradePrompt(
        'Xuất báo cáo giao dịch CSV là tính năng Pro. Xem quảng cáo 10s để mở khóa 24h hoặc nâng cấp gói Pro.'
      );
      return;
    }
    setExporting(true);
    setError(null);
    setUpgradePrompt(null);
    try {
      const params = new URLSearchParams({ startDate, endDate });
      if (walletId) params.set('walletId', walletId);
      await downloadAuthorizedCsv(
        `/api/analytics/export-csv?${params.toString()}`,
        `bao-cao-giao-dich-${startDate}-${endDate}.csv`
      );
    } catch (err) {
      if (isUpgradeRequiredError(err)) {
        setUpgradePrompt(err instanceof Error ? err.message : 'Cần nâng cấp Pro để xuất báo cáo CSV.');
      } else {
        setError(err instanceof Error ? err.message : 'Không thể xuất file CSV.');
      }
    } finally {
      setExporting(false);
    }
  }

  const totalBudgetLimit = (data?.budget_forecasts ?? []).reduce((s, b) => s + b.limit_amount, 0);
  const totalProjected = (data?.budget_forecasts ?? []).reduce((s, b) => s + b.projected_total, 0);
  const paydayRange = getPaydayRange(paydayDay);
  const monthRange = getMonthRange();

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Báo cáo thống kê & Phân tích xu hướng
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Đối chiếu kỳ hiện tại ({formatDateVN(startDate)} – {formatDateVN(endDate)}) với kỳ trước liền kề (
            {formatDateVN(data?.period.prev_start_date)} – {formatDateVN(data?.period.prev_end_date)})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setStartDate(paydayRange.startDate);
              setEndDate(paydayRange.endDate);
            }}
            className={`rounded-lg border px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              startDate === paydayRange.startDate && endDate === paydayRange.endDate
                ? 'border-slate-900 dark:border-slate-200 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Kỳ lương
          </button>
          <button
            type="button"
            onClick={() => {
              setStartDate(monthRange.startDate);
              setEndDate(monthRange.endDate);
            }}
            className={`rounded-lg border px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
              startDate === monthRange.startDate && endDate === monthRange.endDate && paydayDay !== 1
                ? 'border-slate-900 dark:border-slate-200 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            Tháng dương lịch
          </button>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          />
          <select
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          >
            <option value="">Tất cả ví tiền</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs sm:text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {entitlement.is_pro ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4 text-amber-400" />}
            {exporting ? 'Đang xuất...' : 'Xuất báo cáo CSV'}
          </button>
        </div>
      </div>

      {upgradePrompt && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 font-medium">{upgradePrompt}</div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRewardedAd}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-50"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Xem QC mở Pro 24h
            </button>
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800"
            >
              <Crown className="h-3.5 w-3.5" />
              Nâng cấp Pro
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      ) : data ? (
        <>
          {/* Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng thu trong kỳ</div>
              <div className="font-mono-num mt-1.5 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
                {formatVND(data.summary.total_income)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                Kỳ trước: {formatVND(data.summary.prev_total_income)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng chi trong kỳ</div>
              <div className="font-mono-num mt-1.5 text-2xl font-bold text-rose-700 dark:text-rose-400">
                {formatVND(data.summary.total_expense)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                Biến động: {data.summary.expense_change_percent > 0 ? '+' : ''}
                {data.summary.expense_change_percent}% so với kỳ trước
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Số dư chênh lệch & Tỷ lệ tiết kiệm</div>
              <div
                className={`font-mono-num mt-1.5 text-2xl font-bold ${
                  data.summary.net_balance >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {data.summary.net_balance >= 0 ? '+' : ''}
                {formatVND(data.summary.net_balance)}
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                Tỷ lệ tiết kiệm: {data.summary.savings_rate}% · {data.summary.transaction_count} giao dịch
              </div>
            </div>
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Báo biểu Tổng hợp Thu – Chi theo thời gian
              </h3>
              <IncomeExpenseBarChart data={data.daily_series} />
            </div>

            <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Báo biểu Cơ cấu Chi tiêu theo Danh mục
              </h3>
              <DonutBreakdownChart
                items={getCategoryBreakdownChartItems(data.category_breakdown)}
                centerLabel="Tổng chi tiêu"
                centerValue={formatVND(data.summary.total_expense)}
              />
            </div>
          </div>

          {/* Cumulative Forecast Line Chart (Pro Feature) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Báo biểu Phân tích Xu hướng Chi tiêu Lũy kế & Dự báo Ngân sách
              </h3>
              {!entitlement.is_pro && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                  <Lock className="h-3.5 w-3.5" />
                  Tính năng Pro
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              So sánh đường chi tiêu lũy kế thực tế với tổng hạn mức ngân sách hiện hành và đường dự báo cuối kỳ.
            </p>
            {entitlement.is_pro ? (
              <ForecastLineChart
                dailySeries={data.daily_series}
                totalBudgetLimit={totalBudgetLimit}
                projectedTotal={totalProjected > 0 ? totalProjected : data.summary.total_expense}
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
                    onClick={onOpenRewardedAd}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Xem QC 10s mở Pro 24h
                  </button>
                  <button
                    type="button"
                    onClick={onOpenUpgrade}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                  >
                    <Crown className="h-3.5 w-3.5" />
                    Nâng cấp gói Pro
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Category Trend Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Biến động chi tiêu theo từng danh mục
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Nhận diện các danh mục tăng chi bất thường so với kỳ trước
              </p>
            </div>
            {data.category_breakdown.length === 0 ? (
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
                    {data.category_breakdown.map((row) => (
                      <tr key={row.category_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                        <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">{row.category_name}</td>
                        <td className="px-6 py-3 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                          {formatVND(row.total)}
                        </td>
                        <td className="px-6 py-3 text-right font-mono-num text-slate-500 dark:text-slate-400">
                          {formatVND(row.previous_total)}
                        </td>
                        <td className="px-6 py-3 text-right font-mono-num text-slate-700 dark:text-slate-300">
                          {row.share_percent}%
                        </td>
                        <td className="px-6 py-3 text-right font-mono-num">
                          {row.trend === 'up' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                              <ArrowUp className="h-3.5 w-3.5" />
                              Tăng {row.change_percent}%
                            </span>
                          ) : row.trend === 'down' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                              <ArrowDown className="h-3.5 w-3.5" />
                              Giảm {Math.abs(row.change_percent)}%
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
