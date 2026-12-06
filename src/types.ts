export interface UserEntitlement {
  is_pro: boolean;
  plan_code: 'free' | 'pro_monthly' | 'pro_yearly';
  plan_label: string;
  source: 'free' | 'paid' | 'ad_pass';
  subscription_expires_at: string | null;
  ad_pass_expires_at: string | null;
  ad_watch_count: number;
  max_wallets: number | null;
  max_budgets: number | null;
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  avatar_url: string | null;
  payday_day: number;
  entitlement: UserEntitlement;
}

export interface PlanInfo {
  code: 'free' | 'pro_monthly' | 'pro_yearly';
  name: string;
  audience: string;
  price: number;
  duration_days: number;
  cadence_label: string;
  limits: string[];
}

export interface SubscriptionOrder {
  id: number;
  order_code: string;
  plan_code: 'pro_monthly' | 'pro_yearly';
  amount: number;
  payment_method: 'vnpay' | 'momo' | 'bank_qr';
  duration_days: number;
  status: string;
  created_at: string;
}

export interface AdRewardLog {
  id: number;
  ad_title: string;
  reward_hours: number;
  granted_at: string;
}

export interface SubscriptionStatusResponse {
  entitlement: UserEntitlement;
  orders: SubscriptionOrder[];
  ad_logs: AdRewardLog[];
  plans: PlanInfo[];
  usage: {
    wallet_count: number;
    budget_count: number;
  };
}

export interface Wallet {
  id: number;
  user_id: number;
  name: string;
  wallet_type: 'cash' | 'bank' | 'ewallet' | 'other';
  initial_balance: number;
  current_balance: number;
  description: string | null;
}

export interface WalletTransfer {
  id: number;
  user_id: number;
  from_wallet_id: number;
  to_wallet_id: number;
  from_wallet_name: string;
  to_wallet_name: string;
  amount: number;
  transfer_date: string;
  note: string | null;
  created_at: string;
}

export interface Category {
  id: number;
  user_id: number;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  is_default: number;
}

export interface Transaction {
  id: number;
  user_id: number;
  wallet_id: number;
  category_id: number;
  type: 'income' | 'expense';
  amount: number;
  transaction_date: string;
  note: string | null;
  wallet_name: string;
  category_name: string;
  category_color: string;
  category_icon: string;
}

export interface TransactionsPageResponse {
  transactions: Transaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
  summary: {
    total_income: number;
    total_expense: number;
  };
}

export interface TransactionTemplate {
  id: number;
  user_id: number;
  title: string;
  wallet_id: number;
  category_id: number;
  type: 'income' | 'expense';
  amount: number;
  note: string | null;
  wallet_name: string;
  category_name: string;
  category_color: string;
}

export interface BudgetForecast {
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

export interface SavingsGoal {
  id: number;
  user_id: number;
  wallet_id: number | null;
  wallet_name?: string | null;
  title: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  status: 'in_progress' | 'completed' | 'cancelled';
}

export interface LoanPayment {
  id: number;
  loan_debt_id: number;
  wallet_id: number | null;
  amount: number;
  payment_date: string;
  note: string | null;
}

export interface LoanDebt {
  id: number;
  user_id: number;
  wallet_id: number | null;
  type: 'lend' | 'borrow';
  person_name: string;
  total_amount: number;
  paid_amount: number;
  start_date: string;
  due_date: string | null;
  status: 'unpaid' | 'partial' | 'paid';
  note: string | null;
  payments: LoanPayment[];
}

export interface CategoryBreakdownItem {
  category_id: number;
  category_name: string;
  color: string;
  total: number;
  previous_total: number;
  change_amount: number;
  change_percent: number;
  share_percent: number;
  trend: 'up' | 'down' | 'stable';
}

export interface DailySeriesItem {
  date: string;
  label: string;
  income: number;
  expense: number;
  cumulative_expense: number;
}

export interface NetWorthSummary {
  wallets_balance: number;
  savings_goals_total: number;
  receivables_total: number;
  debts_total: number;
  net_worth: number;
}

export interface TrendsResponse {
  period: {
    start_date: string;
    end_date: string;
    prev_start_date: string;
    prev_end_date: string;
    span_days: number;
  };
  summary: {
    total_income: number;
    total_expense: number;
    net_balance: number;
    savings_rate: number;
    transaction_count: number;
    prev_total_income: number;
    prev_total_expense: number;
    expense_change_percent: number;
  };
  net_worth: NetWorthSummary;
  category_breakdown: CategoryBreakdownItem[];
  daily_series: DailySeriesItem[];
  budget_forecasts: BudgetForecast[];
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

export interface Challenge {
  id: number;
  title: string;
  description: string;
  rule_type: 'saving_amount' | 'no_spend_days' | 'budget_compliance' | 'transaction_streak';
  target_value: number;
  duration_days: number;
  badge_id: number | null;
  badge_name: string | null;
  badge_description: string | null;
}

export interface UserChallenge {
  id: number;
  challenge_id: number;
  title: string;
  description: string;
  rule_type: 'saving_amount' | 'no_spend_days' | 'budget_compliance' | 'transaction_streak';
  target_value: number;
  duration_days: number;
  start_date: string;
  end_date: string;
  current_progress: number;
  status: 'active' | 'completed' | 'failed';
  badge_name: string | null;
}

export interface Badge {
  id: number;
  name: string;
  description: string;
  icon: string;
  criteria_type: string;
  earned_at: string | null;
  unlocked: number;
}
