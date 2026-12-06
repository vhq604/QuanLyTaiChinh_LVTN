import { AlertTriangle, ArrowDownLeft, ArrowUpRight, BookOpen, CheckCircle2, Circle, Clock, Plus, Scale, Wallet as WalletIcon, X } from 'lucide-react';
import { formatDateVN, formatVND } from '../lib/api';
import type { BudgetForecast, Transaction, TrendsResponse, Wallet } from '../types';
import { IncomeExpenseBarChart } from './Charts';

interface DashboardViewProps {
  wallets: Wallet[];
  trends: TrendsResponse | null;
  recentTransactions: Transaction[];
  loading: boolean;
  paydayDay: number;
  showOnboarding: boolean;
  onDismissOnboarding: () => void;
  onQuickAddTransaction: () => void;
  onNavigate: (tab: string) => void;
}

export function ForecastStatusIndicator({ status, label }: { status: BudgetForecast['forecast_status']; label: string }) {
  if (status === 'exceeded') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
    );
  }
  if (status === 'forecast_exceed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
    );
  }
  if (status === 'warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
    );
  }
  if (status === 'insufficient_data') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Clock className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

export function DashboardView({
  wallets,
  trends,
  recentTransactions,
  loading,
  paydayDay,
  showOnboarding,
  onDismissOnboarding,
  onQuickAddTransaction,
  onNavigate,
}: DashboardViewProps) {
  const totalBalance = wallets.reduce((sum, w) => sum + w.current_balance, 0);
  const netWorthInfo = trends?.net_worth;
  const totalIncome = trends?.summary.total_income ?? 0;
  const totalExpense = trends?.summary.total_expense ?? 0;
  const netBalance = trends?.summary.net_balance ?? 0;
  const savingsRate = trends?.summary.savings_rate ?? 0;
  const forecasts = trends?.budget_forecasts ?? [];
  const riskyBudgets = forecasts.filter(
    (b) => b.forecast_status === 'exceeded' || b.forecast_status === 'forecast_exceed' || b.forecast_status === 'warning'
  );

  const hasWalletReady = wallets.some((w) => w.current_balance > 0) || wallets.length > 1;
  const hasTx = recentTransactions.length > 0;
  const hasBudget = forecasts.length > 0;

  const onboardingSteps = [
    {
      title: '1. Khai báo ví & số dư',
      desc: 'Thêm ví tiền mặt hoặc ngân hàng với số dư ban đầu.',
      done: hasWalletReady,
      actionLabel: 'Mở Ví tiền',
      onClick: () => onNavigate('wallets'),
    },
    {
      title: '2. Ghi giao dịch đầu tiên',
      desc: 'Lưu khoản thu nhập hoặc chi tiêu để tự động cập nhật ví.',
      done: hasTx,
      actionLabel: 'Ghi ngay',
      onClick: onQuickAddTransaction,
    },
    {
      title: '3. Gợi ý lập ngân sách',
      desc: 'Áp dụng phân bổ 50/30/20 hoặc 6 chiếc lọ theo thu nhập.',
      done: hasBudget,
      actionLabel: 'Thử gợi ý',
      onClick: () => onNavigate('smart-budget'),
    },
    {
      title: '4. Xem xu hướng & thử thách',
      desc: 'Theo dõi dự báo cuối kỳ và nhận huy hiệu kỷ luật.',
      done: hasTx && hasBudget,
      actionLabel: 'Khám phá',
      onClick: () => onNavigate('challenges'),
    },
  ];

  if (loading && !trends) {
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
      {/* Inline New-User Onboarding Guide */}
      {showOnboarding && (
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
                onClick={() => onNavigate('guide')}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Xem hướng dẫn chi tiết
              </button>
              <button
                type="button"
                onClick={onDismissOnboarding}
                title="Ẩn hướng dẫn nhanh"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {onboardingSteps.map((step) => (
              <div
                key={step.title}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{step.title}</span>
                    {step.done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-400 dark:text-slate-600 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{step.desc}</p>
                </div>

                <button
                  type="button"
                  onClick={step.onClick}
                  className="text-left text-xs font-semibold text-slate-900 dark:text-slate-100 hover:underline underline-offset-4 whitespace-nowrap"
                >
                  {step.done ? 'Xem lại →' : `${step.actionLabel} →`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tài sản ròng (Net Worth)</span>
            <Scale className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="font-mono-num mt-2.5 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatVND(netWorthInfo?.net_worth ?? totalBalance)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            Ví {formatVND(totalBalance)} · Tiết kiệm {formatVND(netWorthInfo?.savings_goals_total ?? 0)}
            {netWorthInfo && (netWorthInfo.receivables_total > 0 || netWorthInfo.debts_total > 0)
              ? ` · Nợ ròng ${formatVND(netWorthInfo.receivables_total - netWorthInfo.debts_total)}`
              : ''}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Tổng số dư ví khả dụng</span>
            <WalletIcon className="h-4 w-4 text-slate-400 dark:text-slate-500" />
          </div>
          <div className="font-mono-num mt-2.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{formatVND(totalBalance)}</div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{wallets.length} ví đang hoạt động</span>
            <button
              type="button"
              onClick={() => onNavigate('wallets')}
              className="font-medium text-slate-800 dark:text-slate-200 hover:underline underline-offset-4 whitespace-nowrap"
            >
              Chuyển ví →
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
            +{formatVND(totalIncome)}
          </div>
          <div className="font-mono-num text-lg font-bold text-rose-700 dark:text-rose-400">
            -{formatVND(totalExpense)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {paydayDay > 1 ? `Kỳ lương ngày ${paydayDay}` : 'Theo tháng dương lịch'} · Chi kỳ trước{' '}
            <span className="font-mono-num">
              {(trends?.summary.expense_change_percent ?? 0) > 0 ? '+' : ''}
              {trends?.summary.expense_change_percent ?? 0}%
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Chênh lệch & Tỷ lệ tiết kiệm</span>
          </div>
          <div
            className={`font-mono-num mt-2.5 text-2xl font-bold ${
              netBalance >= 0 ? 'text-slate-900 dark:text-slate-100' : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {netBalance >= 0 ? '+' : ''}
            {formatVND(netBalance)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
            Tỷ lệ tiết kiệm:{' '}
            <span
              className={`font-semibold ${
                savingsRate >= 20
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : savingsRate > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {savingsRate}%
            </span>{' '}
            · {trends?.summary.transaction_count ?? 0} giao dịch
          </div>
        </div>
      </div>

      {/* Main Split: Income/Expense Chart + Forecast Alerts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Biến động thu chi trong kỳ</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {formatDateVN(trends?.period.start_date)} – {formatDateVN(trends?.period.end_date)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              Xem phân tích chi tiết
            </button>
          </div>
          <IncomeExpenseBarChart data={trends?.daily_series ?? []} />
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
                onClick={() => onNavigate('budgets')}
                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline-offset-4 hover:underline whitespace-nowrap shrink-0"
              >
                Quản lý
              </button>
            </div>

            {forecasts.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">Bạn chưa thiết lập ngân sách nào.</p>
                <button
                  type="button"
                  onClick={() => onNavigate('smart-budget')}
                  className="mt-3 inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  Thử gợi ý lập ngân sách thông minh
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {(riskyBudgets.length > 0 ? riskyBudgets : forecasts).slice(0, 4).map((b) => (
                  <div key={b.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{b.category_name}</span>
                      <ForecastStatusIndicator status={b.forecast_status} label={b.forecast_label} />
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          b.forecast_status === 'exceeded'
                            ? 'bg-rose-600'
                            : b.forecast_status === 'forecast_exceed' || b.forecast_status === 'warning'
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(100, b.usage_percent)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      <span>
                        Đã chi {formatVND(b.spent_amount)} / {formatVND(b.limit_amount)}
                      </span>
                      <span>
                        {b.budget_kind === 'fixed'
                          ? 'Chi cố định'
                          : b.forecast_status === 'insufficient_data'
                          ? 'Chờ thêm dữ liệu'
                          : `Dự kiến: ${formatVND(b.projected_total)}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{riskyBudgets.length} ngân sách cần lưu ý</span>
            <button
              type="button"
              onClick={() => onNavigate('smart-budget')}
              className="font-medium text-slate-800 dark:text-slate-200 hover:underline whitespace-nowrap shrink-0"
            >
              Gợi ý 50/30/20 & 6 chiếc lọ →
            </button>
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Giao dịch gần đây</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">5 bản ghi thu nhập và chi tiêu mới nhất</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              Xem tất cả
            </button>
            <button
              type="button"
              onClick={onQuickAddTransaction}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Ghi nhận nhanh
            </button>
          </div>
        </div>

        {recentTransactions.length === 0 ? (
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
                  <th className="px-6 py-3">Ví tiền</th>
                  <th className="px-6 py-3 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentTransactions.slice(0, 5).map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-3 font-mono-num text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatDateVN(tx.transaction_date)}
                    </td>
                    <td className="px-6 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{tx.category_name}</div>
                      {tx.note && <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">{tx.note}</div>}
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{tx.wallet_name}</td>
                    <td
                      className={`px-6 py-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                        tx.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatVND(tx.amount)}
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
