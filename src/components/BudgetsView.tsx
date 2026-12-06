import { useEffect, useState, type FormEvent } from 'react';
import { Crown, Lock, Pencil, PlayCircle, Plus, Trash2, X } from 'lucide-react';
import { apiFetch, formatDateVN, formatVND, getPaydayRange, isUpgradeRequiredError } from '../lib/api';
import type { BudgetForecast, Category, UserEntitlement } from '../types';
import { ForecastStatusIndicator } from './DashboardView';

interface BudgetsViewProps {
  categories: Category[];
  entitlement: UserEntitlement;
  paydayDay: number;
  onDataChanged: (toastMsg?: string) => void;
  onGoToSmartBudget: () => void;
  onOpenUpgrade: () => void;
  onOpenRewardedAd: () => void;
}

const FIXED_CATEGORY_NAMES = new Set(['Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích']);

function inferDefaultKind(categoryId: number, categories: Category[]): 'variable' | 'fixed' {
  const cat = categories.find((c) => c.id === categoryId);
  return cat && FIXED_CATEGORY_NAMES.has(cat.name) ? 'fixed' : 'variable';
}

export function BudgetsView({
  categories,
  entitlement,
  paydayDay,
  onDataChanged,
  onGoToSmartBudget,
  onOpenUpgrade,
  onOpenRewardedAd,
}: BudgetsViewProps) {
  const [budgets, setBudgets] = useState<BudgetForecast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<string | null>(null);

  const cycleRange = getPaydayRange(paydayDay);
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetForecast | null>(null);
  const [categoryId, setCategoryId] = useState<number>(expenseCategories[0]?.id ?? 0);
  const [limitAmount, setLimitAmount] = useState('');
  const [startDate, setStartDate] = useState(cycleRange.startDate);
  const [endDate, setEndDate] = useState(cycleRange.endDate);
  const [alertThreshold, setAlertThreshold] = useState('80');
  const [budgetKind, setBudgetKind] = useState<'variable' | 'fixed'>('variable');
  const [formError, setFormError] = useState<string | null>(null);

  async function loadBudgets() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ budgets: BudgetForecast[] }>('/api/budgets');
      setBudgets(res.budgets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách ngân sách.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadBudgets();
  }, []);

  const maxBudgets = entitlement.max_budgets;
  const budgetLimitReached = !entitlement.is_pro && maxBudgets !== null && budgets.length >= maxBudgets;

  function openCreate() {
    if (budgetLimitReached) {
      setUpgradePrompt(
        `Gói Cơ bản giới hạn tối đa ${maxBudgets} ngân sách. Nâng cấp Pro hoặc xem quảng cáo 10s để mở khóa không giới hạn.`
      );
      return;
    }
    setUpgradePrompt(null);
    setEditingBudget(null);
    const defaultCatId = expenseCategories[0]?.id ?? 0;
    const currentCycle = getPaydayRange(paydayDay);
    setCategoryId(defaultCatId);
    setBudgetKind(inferDefaultKind(defaultCatId, expenseCategories));
    setLimitAmount('');
    setStartDate(currentCycle.startDate);
    setEndDate(currentCycle.endDate);
    setAlertThreshold('80');
    setFormError(null);
    setModalOpen(true);
  }

  function openEdit(b: BudgetForecast) {
    setEditingBudget(b);
    setCategoryId(b.category_id);
    setBudgetKind(b.budget_kind);
    setLimitAmount(String(b.limit_amount));
    setStartDate(b.start_date);
    setEndDate(b.end_date);
    setAlertThreshold(String(b.alert_threshold));
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    try {
      const payload = {
        category_id: categoryId,
        limit_amount: Number(limitAmount),
        start_date: startDate,
        end_date: endDate,
        alert_threshold: Number(alertThreshold),
        budget_kind: budgetKind,
      };
      if (editingBudget) {
        const res = await apiFetch<{ budgets: BudgetForecast[] }>(`/api/budgets/${editingBudget.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setBudgets(res.budgets);
        onDataChanged('Đã cập nhật ngân sách.');
      } else {
        const res = await apiFetch<{ budgets: BudgetForecast[] }>('/api/budgets', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setBudgets(res.budgets);
        onDataChanged('Đã tạo ngân sách mới.');
      }
      setModalOpen(false);
    } catch (err) {
      if (isUpgradeRequiredError(err)) {
        setModalOpen(false);
        setUpgradePrompt(err instanceof Error ? err.message : 'Cần nâng cấp Pro để thêm ngân sách.');
      } else {
        setFormError(err instanceof Error ? err.message : 'Không thể lưu ngân sách.');
      }
    }
  }

  async function handleDelete(id: number) {
    try {
      await apiFetch(`/api/budgets/${id}`, { method: 'DELETE' });
      await loadBudgets();
      onDataChanged('Đã xóa ngân sách.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa ngân sách.');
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
              {entitlement.is_pro
                ? `${budgets.length} ngân sách (Không giới hạn Pro)`
                : `Đang dùng ${budgets.length}/${maxBudgets} ngân sách`}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoToSmartBudget}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Gợi ý 50/30/20 & 6 lọ
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            {budgetLimitReached ? <Lock className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            Thêm ngân sách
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

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
      ) : budgets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có ngân sách nào được thiết lập.</p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Thiết lập ngân sách đầu tiên
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {budgets.map((b) => (
            <div key={b.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-xs shrink-0" style={{ backgroundColor: b.category_color }} />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{b.category_name}</h3>
                  </div>
                  <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {formatDateVN(b.start_date)} – {formatDateVN(b.end_date)} · Đã qua {b.days_elapsed}/{b.total_days} ngày ·{' '}
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {b.budget_kind === 'fixed' ? 'Chi cố định' : 'Chi biến đổi'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(b)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                    title="Chỉnh sửa"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(b.id)}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                    title="Xóa"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <ForecastStatusIndicator status={b.forecast_status} label={b.forecast_label} />
                  <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{b.usage_percent}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      b.forecast_status === 'exceeded'
                        ? 'bg-rose-600'
                        : b.forecast_status === 'forecast_exceed' || b.forecast_status === 'warning'
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.min(100, b.usage_percent)}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Đã chi / Hạn mức</div>
                  <div className="font-mono-num mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                    {formatVND(b.spent_amount)}
                  </div>
                  <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">/ {formatVND(b.limit_amount)}</div>
                </div>
                {b.budget_kind === 'fixed' ? (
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
                          b.spent_amount > b.limit_amount
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {formatVND(Math.max(0, b.remaining_amount))}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {b.spent_amount > b.limit_amount ? 'Đã vượt hạn mức' : 'Đúng định mức'}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Tốc độ TB / ngày</div>
                      <div className="font-mono-num mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
                        {b.forecast_status === 'insufficient_data' ? '—' : formatVND(b.daily_average)}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        Khuyến nghị: {formatVND(b.recommended_daily)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Dự kiến cuối kỳ</div>
                      <div
                        className={`font-mono-num mt-0.5 font-semibold ${
                          b.projected_total > b.limit_amount
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {b.forecast_status === 'insufficient_data' ? 'Chưa đủ dữ liệu' : formatVND(b.projected_total)}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                        Còn lại: {formatVND(Math.max(0, b.remaining_amount))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingBudget ? 'Chỉnh sửa ngân sách' : 'Thêm ngân sách mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {formError && (
              <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Danh mục chi tiêu</label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => {
                    const nextCatId = Number(e.target.value);
                    setCategoryId(nextCatId);
                    if (!editingBudget) {
                      setBudgetKind(inferDefaultKind(nextCatId, expenseCategories));
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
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
                    onClick={() => setBudgetKind('variable')}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      budgetKind === 'variable'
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
                    onClick={() => setBudgetKind('fixed')}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      budgetKind === 'fixed'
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
                  value={limitAmount}
                  onChange={(e) => setLimitAmount(e.target.value)}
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
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày kết thúc</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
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
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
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
