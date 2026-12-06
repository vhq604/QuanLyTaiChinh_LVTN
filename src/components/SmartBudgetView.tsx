import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Crown, Lock, PlayCircle, Sparkles } from 'lucide-react';
import { apiFetch, formatVND, getPaydayRange, isUpgradeRequiredError } from '../lib/api';
import type { Category, SavingsGoal, SuggestionGroup, UserEntitlement } from '../types';
import { DonutBreakdownChart } from './Charts';

interface SmartBudgetViewProps {
  categories: Category[];
  defaultIncome: number;
  paydayDay: number;
  entitlement: UserEntitlement;
  onApplied: (msg: string) => void;
  onOpenUpgrade: () => void;
  onOpenRewardedAd: () => void;
}

const FIXED_CATEGORY_NAMES = new Set(['Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích']);

export function SmartBudgetView({
  categories,
  defaultIncome,
  paydayDay,
  entitlement,
  onApplied,
  onOpenUpgrade,
  onOpenRewardedAd,
}: SmartBudgetViewProps) {
  const [method, setMethod] = useState<'50_30_20' | '6_jars'>('50_30_20');
  const [incomeInput, setIncomeInput] = useState<string>(defaultIncome > 0 ? String(defaultIncome) : '4500000');
  const [groups, setGroups] = useState<SuggestionGroup[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [expenseMappings, setExpenseMappings] = useState<Record<string, number[]>>({});
  const [savingsTargets, setSavingsTargets] = useState<Record<string, string>>({}); // '' = skip, 'new' = create goal, '<id>' = existing goal
  const [editableAmounts, setEditableAmounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<string | null>(null);

  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const loadSavingsGoals = useCallback(async () => {
    try {
      const res = await apiFetch<{ goals: SavingsGoal[] }>('/api/savings-goals');
      setSavingsGoals(res.goals.filter((g) => g.status === 'in_progress'));
    } catch {
      // Optional list; fallback cleanly to creating new goal
    }
  }, []);

  useEffect(() => {
    void loadSavingsGoals();
  }, [loadSavingsGoals]);

  async function calculateSuggestions(targetMethod = method, targetIncome = incomeInput) {
    if (targetMethod === '6_jars' && !entitlement.is_pro) {
      setUpgradePrompt(
        'Phương pháp 6 chiếc lọ (JARS) là tính năng Pro. Xem quảng cáo 10s để mở khóa 24h hoặc nâng cấp gói Pro.'
      );
      return;
    }
    setError(null);
    setUpgradePrompt(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ groups: SuggestionGroup[]; income_amount: number }>('/api/budgets/suggest', {
        method: 'POST',
        body: JSON.stringify({
          method: targetMethod,
          income_amount: targetIncome === '' ? 0 : Number(targetIncome),
        }),
      });
      setGroups(res.groups);

      const nextAmounts: Record<string, number> = {};
      const nextExpenseMappings: Record<string, number[]> = {};
      const nextSavingsTargets: Record<string, string> = {};

      for (const g of res.groups) {
        nextAmounts[g.key] = g.amount;
        if (g.allocation_role === 'savings') {
          nextSavingsTargets[g.key] = 'new';
        } else {
          const matched = expenseCategories.filter((c) => g.recommended_categories.includes(c.name)).map((c) => c.id);
          if (matched.length > 0) {
            nextExpenseMappings[g.key] = matched;
          } else if (expenseCategories[0]) {
            nextExpenseMappings[g.key] = [expenseCategories[0].id];
          } else {
            nextExpenseMappings[g.key] = [];
          }
        }
      }
      setEditableAmounts(nextAmounts);
      setExpenseMappings(nextExpenseMappings);
      setSavingsTargets(nextSavingsTargets);
    } catch (err) {
      if (isUpgradeRequiredError(err)) {
        setUpgradePrompt(err instanceof Error ? err.message : 'Tính năng này yêu cầu gói Pro.');
      } else {
        setError(err instanceof Error ? err.message : 'Không thể tính toán gợi ý ngân sách.');
        setGroups([]);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void calculateSuggestions(method, incomeInput);
  }, [method, entitlement.is_pro]);

  function handleSubmitCalc(e: FormEvent) {
    e.preventDefault();
    void calculateSuggestions(method, incomeInput);
  }

  function toggleCategoryForGroup(groupKey: string, catId: number) {
    setExpenseMappings((prev) => {
      const current = prev[groupKey] ?? [];
      const exists = current.includes(catId);
      return {
        ...prev,
        [groupKey]: exists ? current.filter((id) => id !== catId) : [...current, catId],
      };
    });
  }

  async function handleApplyToBudgets() {
    if (!entitlement.is_pro) {
      setUpgradePrompt(
        'Áp dụng tự động toàn bộ gợi ý vào ngân sách là tính năng Pro. Xem quảng cáo 10s để mở khóa 24h hoặc nâng cấp Pro.'
      );
      return;
    }
    setError(null);
    setUpgradePrompt(null);
    setApplying(true);
    try {
      const cycleRange = getPaydayRange(paydayDay);
      const mergedByCat = new Map<number, { amount: number; kind: 'variable' | 'fixed' }>();
      const savingsAllocations: Array<{ title: string; amount: number; goal_id?: number }> = [];

      for (const g of groups) {
        const amt = Number(editableAmounts[g.key] ?? g.amount);
        if (!Number.isFinite(amt) || amt <= 0) continue;

        if (g.allocation_role === 'savings') {
          const target = savingsTargets[g.key] ?? 'new';
          if (!target) continue;
          if (target === 'new') {
            savingsAllocations.push({ title: g.name, amount: amt });
          } else {
            savingsAllocations.push({ title: g.name, amount: amt, goal_id: Number(target) });
          }
          continue;
        }

        const selectedIds = expenseMappings[g.key] ?? [];
        if (selectedIds.length === 0) continue;

        const baseShare = Math.floor(amt / selectedIds.length);
        const remainder = amt - baseShare * selectedIds.length;
        selectedIds.forEach((catId, idx) => {
          const slice = baseShare + (idx === 0 ? remainder : 0);
          if (slice <= 0) return;
          const catObj = expenseCategories.find((c) => c.id === catId);
          const inferredKind =
            catObj && FIXED_CATEGORY_NAMES.has(catObj.name) ? 'fixed' : g.default_budget_kind || 'variable';
          const prev = mergedByCat.get(catId);
          mergedByCat.set(catId, {
            amount: (prev?.amount ?? 0) + slice,
            kind: prev?.kind === 'fixed' || inferredKind === 'fixed' ? 'fixed' : 'variable',
          });
        });
      }

      const allocations = Array.from(mergedByCat.entries()).map(([category_id, info]) => ({
        category_id,
        limit_amount: info.amount,
        budget_kind: info.kind,
      }));

      const res = await apiFetch<{ message: string }>('/api/budgets/apply-suggestions', {
        method: 'POST',
        body: JSON.stringify({
          allocations,
          savings_allocations: savingsAllocations,
          start_date: cycleRange.startDate,
          end_date: cycleRange.endDate,
        }),
      });
      onApplied(res.message);
    } catch (err) {
      if (isUpgradeRequiredError(err)) {
        setUpgradePrompt(err instanceof Error ? err.message : 'Cần nâng cấp Pro để áp dụng tự động.');
      } else {
        setError(err instanceof Error ? err.message : 'Không thể áp dụng gợi ý vào ngân sách.');
      }
    } finally {
      setApplying(false);
    }
  }

  const chartItems = groups.map((g) => ({
    label: g.name,
    value: Number(editableAmounts[g.key] ?? g.amount),
    color: g.color,
    percent: g.percent,
  }));

  const expenseGroups = groups.filter((g) => g.allocation_role === 'expense');
  const savingsGroups = groups.filter((g) => g.allocation_role === 'savings');
  const totalExpenseAllocated = expenseGroups.reduce((s, g) => s + Number(editableAmounts[g.key] ?? g.amount), 0);
  const totalSavingsAllocated = savingsGroups.reduce((s, g) => s + Number(editableAmounts[g.key] ?? g.amount), 0);
  const totalAllocated = totalExpenseAllocated + totalSavingsAllocated;

  return (
    <div className="space-y-6">
      {/* Configuration Header */}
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
              onClick={() => setMethod('50_30_20')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                method === '50_30_20'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Quy tắc 50/30/20
            </button>
            <button
              type="button"
              onClick={() => {
                if (!entitlement.is_pro) {
                  setUpgradePrompt(
                    'Quy tắc 6 chiếc lọ (JARS) là tính năng Pro. Xem quảng cáo 10s để mở khóa 24h hoặc nâng cấp gói Pro.'
                  );
                  return;
                }
                setUpgradePrompt(null);
                setMethod('6_jars');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                method === '6_jars'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {!entitlement.is_pro && <Lock className="h-3.5 w-3.5 text-amber-500" />}
              Quy tắc 6 chiếc lọ (JARS)
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmitCalc} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-56">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Thu nhập tháng cơ sở (VNĐ)
            </label>
            <input
              type="number"
              min={0}
              step={100000}
              value={incomeInput}
              onChange={(e) => setIncomeInput(e.target.value)}
              placeholder="Nhập mức thu nhập tháng..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          {defaultIncome > 0 && (
            <button
              type="button"
              onClick={() => {
                setIncomeInput(String(defaultIncome));
                void calculateSuggestions(method, String(defaultIncome));
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Dùng thu nhập kỳ này ({formatVND(defaultIncome)})
            </button>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            Tính toán gợi ý
          </button>
        </form>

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
      </div>

      {/* Breakdown & Mapping */}
      {groups.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">Biểu đồ tỷ lệ phân bổ</h3>
            <DonutBreakdownChart
              items={chartItems}
              centerLabel="Tổng phân bổ"
              centerValue={formatVND(totalAllocated)}
            />
            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Hạn mức chi tiêu</div>
                <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                  {formatVND(totalExpenseAllocated)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Trích lập tiết kiệm</div>
                <div className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                  {formatVND(totalSavingsAllocated)}
                </div>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {method === '50_30_20'
                ? 'Phương pháp 50/30/20 chia thu nhập thành 50% Nhu cầu thiết yếu, 30% Mong muốn cá nhân và 20% Tiết kiệm/Trả nợ (được trích lập thành Mục tiêu tiết kiệm riêng).'
                : 'Phương pháp 6 chiếc lọ phân bổ thu nhập vào các quỹ chi tiêu thiết yếu, giáo dục, hưởng thụ, cho đi và 2 quỹ tích lũy/đầu tư dài hạn.'}
            </p>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Điều chỉnh & Áp dụng theo đúng bản chất dòng tiền
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Chọn nhiều danh mục cho mỗi nhóm chi tiêu (hệ thống tự chia đều) hoặc chọn Mục tiêu tiết kiệm cho phần tích lũy.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {groups.map((g) => {
                  const groupAmt = Number(editableAmounts[g.key] ?? g.amount);
                  const selectedIds = expenseMappings[g.key] ?? [];
                  const perCategoryAmt = selectedIds.length > 0 ? Math.round(groupAmt / selectedIds.length) : 0;

                  return (
                    <div key={g.key} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-xs shrink-0" style={{ backgroundColor: g.color }} />
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{g.name}</span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            · {g.allocation_role === 'savings' ? 'Quỹ tích lũy' : 'Ngân sách chi tiêu'}
                          </span>
                        </div>
                        <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                          Đề xuất: {formatVND(g.amount)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{g.description}</p>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 pt-1">
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                            Số tiền áp dụng (VNĐ)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={50000}
                            value={editableAmounts[g.key] ?? g.amount}
                            onChange={(e) =>
                              setEditableAmounts((prev) => ({ ...prev, [g.key]: Number(e.target.value) }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                          />
                        </div>

                        {g.allocation_role === 'savings' ? (
                          <div className="sm:col-span-8">
                            <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              Trích lập vào Mục tiêu Tiết kiệm
                            </label>
                            <select
                              value={savingsTargets[g.key] ?? 'new'}
                              onChange={(e) =>
                                setSavingsTargets((prev) => ({ ...prev, [g.key]: e.target.value }))
                              }
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                            >
                              <option value="new">Tạo mục tiêu tiết kiệm mới ({g.name})</option>
                              {savingsGoals.map((goal) => (
                                <option key={goal.id} value={goal.id}>
                                  Nạp vào: {goal.title} ({formatVND(goal.current_amount)} / {formatVND(goal.target_amount)})
                                </option>
                              ))}
                              <option value="">Bỏ qua (không trích lập tự động)</option>
                            </select>
                          </div>
                        ) : (
                          <div className="sm:col-span-8">
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                              <span>Gắn danh mục chi tiêu (chọn 1 hoặc nhiều)</span>
                              {selectedIds.length > 0 && (
                                <span className="font-mono-num text-slate-700 dark:text-slate-300">
                                  ~{formatVND(perCategoryAmt)} / danh mục
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {expenseCategories.map((c) => {
                                const checked = selectedIds.includes(c.id);
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => toggleCategoryForGroup(g.key, c.id)}
                                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                                      checked
                                        ? 'border-slate-900 dark:border-slate-200 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-medium'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    {c.name}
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
                  {formatVND(totalExpenseAllocated)}
                </strong>
                {' · '}Tiết kiệm:{' '}
                <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
                  {formatVND(totalSavingsAllocated)}
                </strong>
              </div>
              <button
                type="button"
                disabled={applying}
                onClick={handleApplyToBudgets}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {entitlement.is_pro ? <Check className="h-4 w-4" /> : <Lock className="h-4 w-4 text-amber-400" />}
                {applying
                  ? 'Đang áp dụng...'
                  : entitlement.is_pro
                  ? 'Áp dụng ngân sách & tiết kiệm'
                  : 'Áp dụng tạo ngân sách (Pro)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
