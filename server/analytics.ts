import { db, getTodayVN } from './db.ts';

function parseDateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function formatDateUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function daysBetweenInclusive(startStr: string, endStr: string): number {
  const s = parseDateUTC(startStr).getTime();
  const e = parseDateUTC(endStr).getTime();
  if (e < s) return 0;
  return Math.floor((e - s) / 86400000) + 1;
}

export interface BudgetForecastItem {
  id: number;
  category_id: number;
  category_name: string;
  category_color: string;
  limit_amount: number;
  start_date: string;
  end_date: string;
  alert_threshold: number;
  budget_kind: 'variable' | 'fixed';
  spent_amount: number;
  remaining_amount: number;
  usage_percent: number;
  total_days: number;
  days_elapsed: number;
  days_remaining: number;
  daily_average: number;
  projected_total: number;
  recommended_daily: number;
  forecast_status: 'insufficient_data' | 'safe' | 'warning' | 'forecast_exceed' | 'exceeded';
  forecast_label: string;
}

export function computeBudgetForecasts(userId: number, todayOverride?: string): BudgetForecastItem[] {
  const todayStr = todayOverride || getTodayVN();

  const budgets = db
    .prepare(
      `SELECT b.id, b.category_id, c.name as category_name, c.color as category_color,
              b.limit_amount, b.start_date, b.end_date, b.alert_threshold,
              COALESCE(b.budget_kind, 'variable') as budget_kind
       FROM budgets b
       JOIN categories c ON c.id = b.category_id
       WHERE b.user_id = ?
       ORDER BY b.end_date DESC, b.id DESC`
    )
    .all(userId) as Array<{
    id: number;
    category_id: number;
    category_name: string;
    category_color: string;
    limit_amount: number;
    start_date: string;
    end_date: string;
    alert_threshold: number;
    budget_kind: 'variable' | 'fixed';
  }>;

  if (budgets.length === 0) return [];

  // Batch aggregation in a single query across active budget bounds to eliminate N+1 queries
  let minStart = budgets[0].start_date;
  let maxEnd = budgets[0].end_date;
  for (const b of budgets) {
    if (b.start_date < minStart) minStart = b.start_date;
    if (b.end_date > maxEnd) maxEnd = b.end_date;
  }

  const expenseRows = db
    .prepare(
      `SELECT category_id, transaction_date, amount
       FROM transactions
       WHERE user_id = ? AND type = 'expense'
         AND transaction_date >= ? AND transaction_date <= ?`
    )
    .all(userId, minStart, maxEnd) as Array<{ category_id: number; transaction_date: string; amount: number }>;

  return budgets.map((b) => {
    let spent = 0;
    for (const tx of expenseRows) {
      if (tx.category_id === b.category_id && tx.transaction_date >= b.start_date && tx.transaction_date <= b.end_date) {
        spent += tx.amount;
      }
    }

    const totalDays = Math.max(1, daysBetweenInclusive(b.start_date, b.end_date));

    let daysElapsed = 0;
    if (todayStr >= b.start_date) {
      const effectiveEnd = todayStr < b.end_date ? todayStr : b.end_date;
      daysElapsed = daysBetweenInclusive(b.start_date, effectiveEnd);
    }
    const daysRemaining = Math.max(0, totalDays - daysElapsed);
    const remainingAmount = b.limit_amount - spent;
    const usagePercent = b.limit_amount > 0 ? Number(((spent / b.limit_amount) * 100).toFixed(1)) : 0;

    // Fixed expenses (rent, bills, tuition) occur as lump sums and must NOT trigger false linear burn-rate alarms
    if (b.budget_kind === 'fixed') {
      let forecastStatus: BudgetForecastItem['forecast_status'] = 'safe';
      let forecastLabel = 'Chi cố định trong hạn mức';
      if (spent > b.limit_amount) {
        forecastStatus = 'exceeded';
        forecastLabel = 'Đã vượt hạn mức cố định';
      } else if (usagePercent >= b.alert_threshold && spent < b.limit_amount) {
        forecastStatus = 'warning';
        forecastLabel = 'Đã chi gần chạm hạn mức cố định';
      } else if (spent === b.limit_amount) {
        forecastStatus = 'safe';
        forecastLabel = 'Đã hoàn tất chi cố định đúng hạn mức';
      }

      return {
        ...b,
        spent_amount: spent,
        remaining_amount: remainingAmount,
        usage_percent: usagePercent,
        total_days: totalDays,
        days_elapsed: daysElapsed,
        days_remaining: daysRemaining,
        daily_average: 0,
        projected_total: spent,
        recommended_daily: 0,
        forecast_status: forecastStatus,
        forecast_label: forecastLabel,
      };
    }

    // Variable daily expenses (food, transport, shopping) use spend velocity forecasting
    if (daysElapsed === 0 || (daysElapsed <= 1 && spent === 0)) {
      return {
        ...b,
        spent_amount: spent,
        remaining_amount: remainingAmount,
        usage_percent: usagePercent,
        total_days: totalDays,
        days_elapsed: daysElapsed,
        days_remaining: daysRemaining,
        daily_average: 0,
        projected_total: spent,
        recommended_daily: daysRemaining > 0 ? Math.max(0, remainingAmount / daysRemaining) : 0,
        forecast_status: 'insufficient_data',
        forecast_label: 'Chưa đủ dữ liệu để dự báo',
      };
    }

    const dailyAverage = spent / daysElapsed;
    const projectedTotal = spent + dailyAverage * daysRemaining;
    const recommendedDaily = daysRemaining > 0 ? Math.max(0, remainingAmount / daysRemaining) : 0;

    let forecastStatus: BudgetForecastItem['forecast_status'] = 'safe';
    let forecastLabel = 'Trong tầm kiểm soát';

    if (spent > b.limit_amount) {
      forecastStatus = 'exceeded';
      forecastLabel = 'Đã vượt hạn mức';
    } else if (projectedTotal > b.limit_amount) {
      forecastStatus = 'forecast_exceed';
      forecastLabel = 'Nguy cơ vượt ngân sách';
    } else if (usagePercent >= b.alert_threshold) {
      forecastStatus = 'warning';
      forecastLabel = 'Sắp chạm ngưỡng cảnh báo';
    }

    return {
      ...b,
      spent_amount: spent,
      remaining_amount: remainingAmount,
      usage_percent: usagePercent,
      total_days: totalDays,
      days_elapsed: daysElapsed,
      days_remaining: daysRemaining,
      daily_average: Math.round(dailyAverage),
      projected_total: Math.round(projectedTotal),
      recommended_daily: Math.round(recommendedDaily),
      forecast_status: forecastStatus,
      forecast_label: forecastLabel,
    };
  });
}

export function computeTrendsAndStats(
  userId: number,
  startDate: string,
  endDate: string,
  walletId?: number | null
) {
  const walletFilter = walletId ? ' AND wallet_id = ?' : '';
  const baseParams: Array<string | number> = [userId, startDate, endDate];
  if (walletId) baseParams.push(walletId);

  const summary = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expense,
         COUNT(*) as transaction_count
       FROM transactions
       WHERE user_id = ? AND transaction_date >= ? AND transaction_date <= ?${walletFilter}`
    )
    .get(...baseParams) as { total_income: number; total_expense: number; transaction_count: number };

  // Compute previous equal-length period
  const spanDays = Math.max(1, daysBetweenInclusive(startDate, endDate));
  const prevEndObj = parseDateUTC(startDate);
  prevEndObj.setUTCDate(prevEndObj.getUTCDate() - 1);
  const prevStartObj = new Date(prevEndObj);
  prevStartObj.setUTCDate(prevStartObj.getUTCDate() - (spanDays - 1));
  const prevStart = formatDateUTC(prevStartObj);
  const prevEnd = formatDateUTC(prevEndObj);

  const prevParams: Array<string | number> = [userId, prevStart, prevEnd];
  if (walletId) prevParams.push(walletId);

  const prevSummary = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expense
       FROM transactions
       WHERE user_id = ? AND transaction_date >= ? AND transaction_date <= ?${walletFilter}`
    )
    .get(...prevParams) as { total_income: number; total_expense: number };

  // Expense breakdown by category for current vs previous period
  const curCatRows = db
    .prepare(
      `SELECT c.id as category_id, c.name as category_name, c.color,
              COALESCE(SUM(t.amount), 0) as total
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ? AND t.type = 'expense'
         AND t.transaction_date >= ? AND t.transaction_date <= ?${walletId ? ' AND t.wallet_id = ?' : ''}
       GROUP BY c.id, c.name, c.color
       ORDER BY total DESC`
    )
    .all(...baseParams) as Array<{ category_id: number; category_name: string; color: string; total: number }>;

  const prevCatRows = db
    .prepare(
      `SELECT t.category_id, COALESCE(SUM(t.amount), 0) as total
       FROM transactions t
       WHERE t.user_id = ? AND t.type = 'expense'
         AND t.transaction_date >= ? AND t.transaction_date <= ?${walletId ? ' AND t.wallet_id = ?' : ''}
       GROUP BY t.category_id`
    )
    .all(...prevParams) as Array<{ category_id: number; total: number }>;

  const prevCatMap = new Map<number, number>();
  for (const r of prevCatRows) prevCatMap.set(r.category_id, r.total);

  const categoryBreakdown = curCatRows.map((row) => {
    const prevVal = prevCatMap.get(row.category_id) || 0;
    const changeAmount = row.total - prevVal;
    const changePercent =
      prevVal > 0 ? Number((((row.total - prevVal) / prevVal) * 100).toFixed(1)) : row.total > 0 ? 100 : 0;
    const sharePercent =
      summary.total_expense > 0 ? Number(((row.total / summary.total_expense) * 100).toFixed(1)) : 0;
    return {
      ...row,
      previous_total: prevVal,
      change_amount: changeAmount,
      change_percent: changePercent,
      share_percent: sharePercent,
      trend: changeAmount > 0 ? 'up' : changeAmount < 0 ? 'down' : 'stable',
    };
  });

  // Daily series for grouped bar chart & cumulative spending curve
  const dailyRows = db
    .prepare(
      `SELECT transaction_date as date,
              COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income,
              COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense
       FROM transactions
       WHERE user_id = ? AND transaction_date >= ? AND transaction_date <= ?${walletFilter}
       GROUP BY transaction_date
       ORDER BY transaction_date ASC`
    )
    .all(...baseParams) as Array<{ date: string; income: number; expense: number }>;

  const dailyMap = new Map<string, { income: number; expense: number }>();
  for (const d of dailyRows) {
    dailyMap.set(d.date, { income: d.income, expense: d.expense });
  }

  const dailySeries: Array<{
    date: string;
    label: string;
    income: number;
    expense: number;
    cumulative_expense: number;
  }> = [];

  let cumulativeExpense = 0;
  const cursor = parseDateUTC(startDate);
  const endCursor = parseDateUTC(endDate);
  let safetyCounter = 0;
  while (cursor.getTime() <= endCursor.getTime() && safetyCounter < 370) {
    const ds = formatDateUTC(cursor);
    const val = dailyMap.get(ds) || { income: 0, expense: 0 };
    cumulativeExpense += val.expense;
    dailySeries.push({
      date: ds,
      label: `${ds.slice(8, 10)}/${ds.slice(5, 7)}`,
      income: val.income,
      expense: val.expense,
      cumulative_expense: cumulativeExpense,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    safetyCounter++;
  }

  const expenseDeltaPercent =
    prevSummary.total_expense > 0
      ? Number((((summary.total_expense - prevSummary.total_expense) / prevSummary.total_expense) * 100).toFixed(1))
      : summary.total_expense > 0
      ? 100
      : 0;

  const netBalance = summary.total_income - summary.total_expense;
  const savingsRate =
    summary.total_income > 0 ? Number(((netBalance / summary.total_income) * 100).toFixed(1)) : 0;

  // Compute holistic Net Worth = Wallets + Savings Goals + Receivables - Debts
  const walletsTotalRow = db
    .prepare(`SELECT COALESCE(SUM(current_balance), 0) as total FROM wallets WHERE user_id = ?`)
    .get(userId) as { total: number };
  const savingsTotalRow = db
    .prepare(`SELECT COALESCE(SUM(current_amount), 0) as total FROM savings_goals WHERE user_id = ? AND status != 'cancelled'`)
    .get(userId) as { total: number };
  const loanSummaryRow = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'lend' THEN MAX(0, total_amount - paid_amount) ELSE 0 END), 0) as receivables_total,
         COALESCE(SUM(CASE WHEN type = 'borrow' THEN MAX(0, total_amount - paid_amount) ELSE 0 END), 0) as debts_total
       FROM loans_debts WHERE user_id = ?`
    )
    .get(userId) as { receivables_total: number; debts_total: number };

  const walletsBalance = walletsTotalRow.total;
  const savingsGoalsTotal = savingsTotalRow.total;
  const receivablesTotal = loanSummaryRow.receivables_total;
  const debtsTotal = loanSummaryRow.debts_total;
  const netWorthTotal = walletsBalance + savingsGoalsTotal + receivablesTotal - debtsTotal;

  const forecasts = computeBudgetForecasts(userId);

  return {
    period: { start_date: startDate, end_date: endDate, prev_start_date: prevStart, prev_end_date: prevEnd, span_days: spanDays },
    summary: {
      total_income: summary.total_income,
      total_expense: summary.total_expense,
      net_balance: netBalance,
      savings_rate: savingsRate,
      transaction_count: summary.transaction_count,
      prev_total_income: prevSummary.total_income,
      prev_total_expense: prevSummary.total_expense,
      expense_change_percent: expenseDeltaPercent,
    },
    net_worth: {
      wallets_balance: walletsBalance,
      savings_goals_total: savingsGoalsTotal,
      receivables_total: receivablesTotal,
      debts_total: debtsTotal,
      net_worth: netWorthTotal,
    },
    category_breakdown: categoryBreakdown,
    daily_series: dailySeries,
    budget_forecasts: forecasts,
  };
}

export interface SuggestionGroup {
  key: string;
  name: string;
  percent: number;
  amount: number;
  description: string;
  color: string;
  allocation_role: 'expense' | 'savings';
  default_budget_kind: 'variable' | 'fixed';
  recommended_categories: string[];
}

export function computeBudgetSuggestions(incomeAmount: number, method: '50_30_20' | '6_jars'): SuggestionGroup[] {
  if (method === '50_30_20') {
    return [
      {
        key: 'needs',
        name: 'Nhu cầu thiết yếu (50%)',
        percent: 50,
        amount: Math.round(incomeAmount * 0.5),
        description: 'Chi tiêu bắt buộc hàng tháng: nhà ở, hóa đơn điện nước, ăn uống thiết yếu, di chuyển, sức khỏe.',
        color: '#0F766E',
        allocation_role: 'expense',
        default_budget_kind: 'variable',
        recommended_categories: ['Ăn uống', 'Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích', 'Di chuyển', 'Sức khỏe'],
      },
      {
        key: 'wants',
        name: 'Mong muốn cá nhân (30%)',
        percent: 30,
        amount: Math.round(incomeAmount * 0.3),
        description: 'Nâng cao chất lượng sống: mua sắm, giải trí, du lịch, cà phê gặp gỡ.',
        color: '#2563EB',
        allocation_role: 'expense',
        default_budget_kind: 'variable',
        recommended_categories: ['Mua sắm', 'Giải trí & Du lịch', 'Quà tặng & Cho đi'],
      },
      {
        key: 'savings',
        name: 'Tiết kiệm & Trả nợ (20%)',
        percent: 20,
        amount: Math.round(incomeAmount * 0.2),
        description: 'Trích riêng sang Quỹ dự phòng khẩn cấp, mục tiêu tiết kiệm hoặc trả nợ (không tính là ngân sách tiêu dùng).',
        color: '#16A34A',
        allocation_role: 'savings',
        default_budget_kind: 'fixed',
        recommended_categories: [],
      },
    ];
  }

  return [
    {
      key: 'nec',
      name: 'Chi tiêu thiết yếu - NEC (55%)',
      percent: 55,
      amount: Math.round(incomeAmount * 0.55),
      description: 'Đảm bảo sinh hoạt cơ bản: ăn uống, thuê nhà, hóa đơn điện nước, đi lại.',
      color: '#0F766E',
      allocation_role: 'expense',
      default_budget_kind: 'variable',
      recommended_categories: ['Ăn uống', 'Nhà ở & Sinh hoạt', 'Hóa đơn & Tiện ích', 'Di chuyển'],
    },
    {
      key: 'ltss',
      name: 'Tiết kiệm dài hạn - LTSS (10%)',
      percent: 10,
      amount: Math.round(incomeAmount * 0.1),
      description: 'Trích riêng vào Mục tiêu tiết kiệm lớn như mua xe, học tập hoặc quỹ dự phòng.',
      color: '#16A34A',
      allocation_role: 'savings',
      default_budget_kind: 'fixed',
      recommended_categories: [],
    },
    {
      key: 'edu',
      name: 'Quỹ giáo dục - EDU (10%)',
      percent: 10,
      amount: Math.round(incomeAmount * 0.1),
      description: 'Đầu tư phát triển bản thân, khóa học chuyên môn, sách vở.',
      color: '#0284C7',
      allocation_role: 'expense',
      default_budget_kind: 'variable',
      recommended_categories: ['Giáo dục & Sách'],
    },
    {
      key: 'play',
      name: 'Quỹ hưởng thụ - PLAY (10%)',
      percent: 10,
      amount: Math.round(incomeAmount * 0.1),
      description: 'Tự thưởng cho bản thân: giải trí, du lịch, mua sắm sở thích.',
      color: '#7C3AED',
      allocation_role: 'expense',
      default_budget_kind: 'variable',
      recommended_categories: ['Giải trí & Du lịch', 'Mua sắm'],
    },
    {
      key: 'ffa',
      name: 'Tự do tài chính - FFA (10%)',
      percent: 10,
      amount: Math.round(incomeAmount * 0.1),
      description: 'Trích riêng tích lũy đầu tư sinh lời tạo nguồn thu nhập thụ động dài hạn.',
      color: '#D97706',
      allocation_role: 'savings',
      default_budget_kind: 'fixed',
      recommended_categories: [],
    },
    {
      key: 'give',
      name: 'Quỹ cho đi - GIVE (5%)',
      percent: 5,
      amount: Math.round(incomeAmount * 0.05),
      description: 'Quà tặng gia đình, bạn bè, hỗ trợ cộng đồng và thiện nguyện.',
      color: '#E11D48',
      allocation_role: 'expense',
      default_budget_kind: 'variable',
      recommended_categories: ['Quà tặng & Cho đi'],
    },
  ];
}

export function syncUserChallenges(userId: number): Array<{ badge_name: string }> {
  const todayStr = getTodayVN();
  const activeRows = db
    .prepare(
      `SELECT uc.id, uc.start_date, uc.end_date, uc.current_progress, uc.status,
              c.rule_type, c.target_value, c.badge_id, b.name as badge_name
       FROM user_challenges uc
       JOIN challenges c ON c.id = uc.challenge_id
       LEFT JOIN badges b ON b.id = c.badge_id
       WHERE uc.user_id = ? AND uc.status = 'active'`
    )
    .all(userId) as Array<{
    id: number;
    start_date: string;
    end_date: string;
    current_progress: number;
    status: string;
    rule_type: 'saving_amount' | 'no_spend_days' | 'budget_compliance' | 'transaction_streak';
    target_value: number;
    badge_id: number | null;
    badge_name: string | null;
  }>;

  const newlyUnlocked: Array<{ badge_name: string }> = [];

  for (const ch of activeRows) {
    let progress = ch.current_progress;
    const effectiveEnd = todayStr < ch.end_date ? todayStr : ch.end_date;

    if (ch.rule_type === 'transaction_streak') {
      const row = db
        .prepare(
          `SELECT COUNT(DISTINCT transaction_date) as cnt
           FROM transactions
           WHERE user_id = ? AND transaction_date >= ? AND transaction_date <= ?`
        )
        .get(userId, ch.start_date, effectiveEnd) as { cnt: number };
      progress = row.cnt;
    } else if (ch.rule_type === 'saving_amount') {
      const row = db
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) as total
           FROM savings_contributions
           WHERE user_id = ? AND contribution_date >= ? AND contribution_date <= ?`
        )
        .get(userId, ch.start_date, effectiveEnd) as { total: number };
      progress = row.total;
    } else if (ch.rule_type === 'no_spend_days') {
      const elapsedDays = daysBetweenInclusive(ch.start_date, effectiveEnd);
      const spendDaysRow = db
        .prepare(
          `SELECT COUNT(DISTINCT transaction_date) as cnt
           FROM transactions
           WHERE user_id = ? AND type = 'expense'
             AND transaction_date >= ? AND transaction_date <= ?`
        )
        .get(userId, ch.start_date, effectiveEnd) as { cnt: number };
      progress = Math.max(0, elapsedDays - spendDaysRow.cnt);
    } else if (ch.rule_type === 'budget_compliance') {
      const forecasts = computeBudgetForecasts(userId, effectiveEnd);
      const hasExceeded = forecasts.some((f) => f.forecast_status === 'exceeded');
      progress = hasExceeded ? 0 : daysBetweenInclusive(ch.start_date, effectiveEnd);
    }

    if (progress >= ch.target_value) {
      db.prepare(`UPDATE user_challenges SET current_progress = ?, status = 'completed', updated_at = datetime('now') WHERE id = ?`).run(
        progress,
        ch.id
      );
      if (ch.badge_id) {
        const res = db
          .prepare(`INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)`)
          .run(userId, ch.badge_id);
        if (res.changes > 0 && ch.badge_name) {
          newlyUnlocked.push({ badge_name: ch.badge_name });
        }
      }
    } else if (todayStr > ch.end_date) {
      db.prepare(`UPDATE user_challenges SET current_progress = ?, status = 'failed', updated_at = datetime('now') WHERE id = ?`).run(
        progress,
        ch.id
      );
    } else {
      db.prepare(`UPDATE user_challenges SET current_progress = ?, updated_at = datetime('now') WHERE id = ?`).run(
        progress,
        ch.id
      );
    }
  }

  return newlyUnlocked;
}
