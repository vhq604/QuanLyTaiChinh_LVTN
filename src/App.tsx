import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  PlayCircle,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { apiFetch, formatVND, getPaydayRange, getTodayISO, setAuthToken } from './lib/api';
import type { Category, Transaction, TransactionTemplate, TrendsResponse, User, UserEntitlement, Wallet } from './types';
import { AuthView } from './components/AuthView';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { WalletsCategoriesView } from './components/WalletsCategoriesView';
import { BudgetsView } from './components/BudgetsView';
import { SmartBudgetView } from './components/SmartBudgetView';
import { SavingsLoansView } from './components/SavingsLoansView';
import { AnalyticsView } from './components/AnalyticsView';
import { ChallengesView } from './components/ChallengesView';
import { AccountView } from './components/AccountView';
import { UserGuideView } from './components/UserGuideView';
import { UpgradeView } from './components/UpgradeView';
import { RewardedAdModal } from './components/RewardedAdModal';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'transactions', label: 'Giao dịch', icon: ArrowLeftRight },
  { id: 'wallets', label: 'Ví & Danh mục', icon: WalletIcon },
  { id: 'budgets', label: 'Ngân sách', icon: Target },
  { id: 'smart-budget', label: 'Gợi ý thông minh', icon: Sparkles },
  { id: 'savings-loans', label: 'Tiết kiệm & Vay nợ', icon: PiggyBank },
  { id: 'analytics', label: 'Thống kê & Xu hướng', icon: BarChart3 },
  { id: 'challenges', label: 'Thử thách & Huy hiệu', icon: Trophy },
  { id: 'guide', label: 'Hướng dẫn sử dụng', icon: BookOpen },
  { id: 'account', label: 'Cài đặt', icon: Settings },
];

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [darkMode]);

  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [templates, setTemplates] = useState<TransactionTemplate[]>([]);
  const [loadingCore, setLoadingCore] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [rewardedAdOpen, setRewardedAdOpen] = useState(false);

  // Global Quick-Add Transaction Modal
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [qType, setQType] = useState<'expense' | 'income'>('expense');
  const [qWalletId, setQWalletId] = useState<number>(0);
  const [qCategoryId, setQCategoryId] = useState<number>(0);
  const [qAmount, setQAmount] = useState('');
  const [qDate, setQDate] = useState(getTodayISO());
  const [qNote, setQNote] = useState('');
  const [qSaveTemplate, setQSaveTemplate] = useState(false);
  const [qTemplateTitle, setQTemplateTitle] = useState('');
  const [qError, setQError] = useState<string | null>(null);
  const [qSubmitting, setQSubmitting] = useState(false);

  const showToast = useCallback((msg?: string) => {
    if (!msg) return;
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  const refreshCoreData = useCallback(async (overridePaydayDay?: number) => {
    setLoadingCore(true);
    try {
      const cycleRange = getPaydayRange(overridePaydayDay ?? user?.payday_day ?? 1);
      const [wRes, cRes, tRes, txRes, tplRes] = await Promise.all([
        apiFetch<{ wallets: Wallet[] }>('/api/wallets'),
        apiFetch<{ categories: Category[] }>('/api/categories'),
        apiFetch<TrendsResponse>(
          `/api/analytics/trends?startDate=${cycleRange.startDate}&endDate=${cycleRange.endDate}`
        ),
        apiFetch<{ transactions: Transaction[] }>('/api/transactions?page=1&limit=8'),
        apiFetch<{ templates: TransactionTemplate[] }>('/api/transaction-templates'),
      ]);
      setWallets(wRes.wallets);
      setCategories(cRes.categories);
      setTrends(tRes);
      setRecentTransactions(txRes.transactions);
      setTemplates(tplRes.templates);
    } catch {
      // Errors handled gracefully by individual views if needed
    } finally {
      setLoadingCore(false);
    }
  }, [user?.payday_day]);

  useEffect(() => {
    if (user) {
      try {
        setOnboardingDismissed(localStorage.getItem(`onboarding_dismissed_${user.id}`) === 'true');
      } catch {
        setOnboardingDismissed(false);
      }
      void refreshCoreData(user.payday_day);
    }
  }, [user, refreshCoreData]);

  function handleDismissOnboarding() {
    setOnboardingDismissed(true);
    if (user) {
      try {
        localStorage.setItem(`onboarding_dismissed_${user.id}`, 'true');
      } catch {
        // Ignore storage errors
      }
    }
  }

  function handleRestoreOnboarding() {
    setOnboardingDismissed(false);
    if (user) {
      try {
        localStorage.removeItem(`onboarding_dismissed_${user.id}`);
      } catch {
        // Ignore storage errors
      }
    }
    setActiveTab('dashboard');
  }

  function handleDataChanged(msg?: string) {
    void refreshCoreData();
    if (msg) showToast(msg);
  }

  function handleEntitlementUpdated(nextEntitlement: UserEntitlement, msg?: string) {
    setUser((prev) => (prev ? { ...prev, entitlement: nextEntitlement } : prev));
    if (msg) showToast(msg);
  }

  function handleLogout() {
    setAuthToken(null);
    setUser(null);
    setWallets([]);
    setCategories([]);
    setTrends(null);
    setRecentTransactions([]);
    setTemplates([]);
    setActiveTab('dashboard');
  }

  function openQuickAdd() {
    setQType('expense');
    setQWalletId(wallets[0]?.id ?? 0);
    const firstExp = categories.find((c) => c.type === 'expense');
    setQCategoryId(firstExp?.id ?? 0);
    setQAmount('');
    setQDate(getTodayISO());
    setQNote('');
    setQSaveTemplate(false);
    setQTemplateTitle('');
    setQError(null);
    setQuickAddOpen(true);
  }

  function applyQuickTemplate(tpl: TransactionTemplate) {
    setQType(tpl.type);
    setQWalletId(tpl.wallet_id);
    setQCategoryId(tpl.category_id);
    setQAmount(String(tpl.amount));
    setQNote(tpl.note || tpl.title);
    setQError(null);
  }

  async function handleDeleteTemplate(id: number) {
    try {
      await apiFetch(`/api/transaction-templates/${id}`, { method: 'DELETE' });
      setTemplates((prev) => prev.filter((t) => t.id !== id));
    } catch {
      // Ignore silent failure
    }
  }

  async function handleQuickAddSubmit(e: FormEvent) {
    e.preventDefault();
    setQError(null);
    const amt = Number(qAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setQError('Số tiền phải lớn hơn 0.');
      return;
    }
    if (qSaveTemplate && !qTemplateTitle.trim()) {
      setQError('Vui lòng nhập tên gợi nhớ cho mẫu ghi nhanh.');
      return;
    }
    setQSubmitting(true);
    try {
      const res = await apiFetch<{ unlocked_badges?: Array<{ badge_name: string }> }>('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          wallet_id: qWalletId,
          category_id: qCategoryId,
          type: qType,
          amount: amt,
          transaction_date: qDate,
          note: qNote,
        }),
      });
      if (qSaveTemplate && qTemplateTitle.trim()) {
        await apiFetch('/api/transaction-templates', {
          method: 'POST',
          body: JSON.stringify({
            title: qTemplateTitle.trim(),
            wallet_id: qWalletId,
            category_id: qCategoryId,
            type: qType,
            amount: amt,
            note: qNote,
          }),
        });
      }
      setQuickAddOpen(false);
      await refreshCoreData();
      if (res.unlocked_badges && res.unlocked_badges.length > 0) {
        showToast(`Chúc mừng! Bạn đã mở khóa huy hiệu "${res.unlocked_badges[0].badge_name}".`);
      } else {
        showToast(qSaveTemplate ? 'Đã lưu giao dịch và tạo mẫu ghi nhanh.' : 'Đã ghi nhận giao dịch mới.');
      }
    } catch (err) {
      setQError(err instanceof Error ? err.message : 'Không thể lưu giao dịch.');
    } finally {
      setQSubmitting(false);
    }
  }

  if (!user) {
    return (
      <AuthView
        onSuccess={(loggedUser) => setUser(loggedUser)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
      />
    );
  }

  const headerTitle =
    activeTab === 'upgrade'
      ? 'Gói dịch vụ & Nâng cấp Pro'
      : (NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0]).label;
  const qFilteredCats = categories.filter((c) => c.type === qType);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors">
        <div className="flex h-16 items-center px-6 border-b border-slate-200 dark:border-slate-800">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Sổ Tài Chính Cá Nhân
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{user.full_name}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50 dark:bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-64 flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-bold text-slate-900 dark:text-white">Sổ Tài Chính</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="text-slate-500 dark:text-slate-400"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{user.full_name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-30 h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-4 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm text-slate-500 dark:text-slate-400 hidden sm:block whitespace-nowrap">
              Tài chính cá nhân /
            </div>
            <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">{headerTitle}</h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              title={darkMode ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
              className="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('upgrade')}
              aria-label={user.entitlement.is_pro ? `${user.entitlement.plan_label} - Quản lý gói` : 'Gói dịch vụ & Nâng cấp Pro'}
              title={user.entitlement.is_pro ? `${user.entitlement.plan_label} (Quản lý gói)` : 'Gói dịch vụ & Nâng cấp Pro'}
              className={`h-10 w-10 inline-flex items-center justify-center rounded-lg border transition-colors shrink-0 ${
                activeTab === 'upgrade' || user.entitlement.is_pro
                  ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-600 dark:hover:text-amber-400'
              }`}
            >
              <Crown className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={openQuickAdd}
              className="h-10 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 text-xs sm:text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Thêm giao dịch
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Active Viewport */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              wallets={wallets}
              trends={trends}
              recentTransactions={recentTransactions}
              loading={loadingCore}
              paydayDay={user.payday_day}
              showOnboarding={!onboardingDismissed}
              onDismissOnboarding={handleDismissOnboarding}
              onQuickAddTransaction={openQuickAdd}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === 'transactions' && (
            <TransactionsView
              wallets={wallets}
              categories={categories}
              templates={templates}
              paydayDay={user.payday_day}
              onDataChanged={handleDataChanged}
            />
          )}
          {activeTab === 'wallets' && (
            <WalletsCategoriesView
              wallets={wallets}
              categories={categories}
              entitlement={user.entitlement}
              onDataChanged={handleDataChanged}
              onOpenUpgrade={() => setActiveTab('upgrade')}
              onOpenRewardedAd={() => setRewardedAdOpen(true)}
            />
          )}
          {activeTab === 'budgets' && (
            <BudgetsView
              categories={categories}
              entitlement={user.entitlement}
              paydayDay={user.payday_day}
              onDataChanged={handleDataChanged}
              onGoToSmartBudget={() => setActiveTab('smart-budget')}
              onOpenUpgrade={() => setActiveTab('upgrade')}
              onOpenRewardedAd={() => setRewardedAdOpen(true)}
            />
          )}
          {activeTab === 'smart-budget' && (
            <SmartBudgetView
              categories={categories}
              defaultIncome={trends?.summary.total_income ?? 0}
              paydayDay={user.payday_day}
              entitlement={user.entitlement}
              onApplied={(msg) => {
                handleDataChanged(msg);
                setActiveTab('budgets');
              }}
              onOpenUpgrade={() => setActiveTab('upgrade')}
              onOpenRewardedAd={() => setRewardedAdOpen(true)}
            />
          )}
          {activeTab === 'savings-loans' && (
            <SavingsLoansView wallets={wallets} onDataChanged={handleDataChanged} />
          )}
          {activeTab === 'analytics' && (
            <AnalyticsView
              wallets={wallets}
              paydayDay={user.payday_day}
              entitlement={user.entitlement}
              onOpenUpgrade={() => setActiveTab('upgrade')}
              onOpenRewardedAd={() => setRewardedAdOpen(true)}
            />
          )}
          {activeTab === 'challenges' && <ChallengesView onToast={showToast} />}
          {activeTab === 'upgrade' && (
            <UpgradeView
              entitlement={user.entitlement}
              onEntitlementUpdated={handleEntitlementUpdated}
              onOpenRewardedAd={() => setRewardedAdOpen(true)}
            />
          )}
          {activeTab === 'guide' && (
            <UserGuideView
              hasWalletWithBalance={wallets.some((w) => w.current_balance > 0) || wallets.length > 1}
              hasTransactions={recentTransactions.length > 0}
              hasBudgets={(trends?.budget_forecasts.length ?? 0) > 0}
              onboardingDismissed={onboardingDismissed}
              onRestoreOnboarding={handleRestoreOnboarding}
              onNavigate={setActiveTab}
              onQuickAddTransaction={openQuickAdd}
            />
          )}
          {activeTab === 'account' && (
            <AccountView
              user={user}
              darkMode={darkMode}
              onToggleDarkMode={(nextDark) => setDarkMode(nextDark)}
              onOpenUpgrade={() => setActiveTab('upgrade')}
              onOpenRewardedAd={() => setRewardedAdOpen(true)}
              onUserUpdated={(updatedUser, msg) => {
                setUser(updatedUser);
                showToast(msg);
              }}
            />
          )}

          {/* Sponsored Ad Banner for Free Users */}
          {!user.entitlement.is_pro && activeTab !== 'upgrade' && (
            <section className="mt-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  Quảng cáo tài trợ · Tài khoản Cơ bản
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Tiết kiệm tự động 5,8%/năm — Mở khóa Pro 24h miễn phí hoặc nâng cấp để bỏ quảng cáo
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Xem 10 giây quảng cáo đối tác để dùng ngay 6 chiếc lọ, xuất CSV và tạo không giới hạn ví/ngân sách.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setRewardedAdOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 whitespace-nowrap"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  Xem QC mở Pro 24h
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('upgrade')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
                >
                  <Crown className="h-3.5 w-3.5" />
                  Tắt quảng cáo (Nâng cấp Pro)
                </button>
              </div>
            </section>
          )}
        </main>
      </div>

      <RewardedAdModal
        open={rewardedAdOpen}
        onClose={() => setRewardedAdOpen(false)}
        onUnlocked={(nextEntitlement, message) => {
          handleEntitlementUpdated(nextEntitlement, message);
        }}
      />

      {/* Global Quick-Add Transaction Modal */}
      {quickAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Ghi nhận giao dịch nhanh</h3>
              <button
                type="button"
                onClick={() => setQuickAddOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {qError && (
              <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {qError}
              </div>
            )}

            <form onSubmit={handleQuickAddSubmit} className="space-y-4">
              {templates.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Mẫu ghi nhanh 1 chạm
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {templates.slice(0, 6).map((tpl) => (
                      <div
                        key={tpl.id}
                        className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => applyQuickTemplate(tpl)}
                          className="px-2.5 py-1 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white font-medium"
                        >
                          {tpl.title} · <span className="font-mono-num">{formatVND(tpl.amount)}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl.id)}
                          title="Xóa mẫu"
                          className="pr-1.5 pl-0.5 text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setQType('expense');
                    const c = categories.find((item) => item.type === 'expense');
                    setQCategoryId(c?.id ?? 0);
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    qType === 'expense'
                      ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Chi tiêu
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQType('income');
                    const c = categories.find((item) => item.type === 'income');
                    setQCategoryId(c?.id ?? 0);
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    qType === 'income'
                      ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Thu nhập
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số tiền (VNĐ)</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="any"
                  value={qAmount}
                  onChange={(e) => setQAmount(e.target.value)}
                  placeholder="Ví dụ: 120000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ví tiền</label>
                  <select
                    required
                    value={qWalletId}
                    onChange={(e) => setQWalletId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatVND(w.current_balance)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Danh mục</label>
                  <select
                    required
                    value={qCategoryId}
                    onChange={(e) => setQCategoryId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {qFilteredCats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày giao dịch</label>
                <input
                  type="date"
                  required
                  value={qDate}
                  onChange={(e) => setQDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={qNote}
                  onChange={(e) => setQNote(e.target.value)}
                  placeholder="Mô tả ngắn..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={qSaveTemplate}
                    onChange={(e) => setQSaveTemplate(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Lưu thành mẫu ghi nhanh cho lần sau
                </label>
                {qSaveTemplate && (
                  <input
                    type="text"
                    required
                    value={qTemplateTitle}
                    onChange={(e) => setQTemplateTitle(e.target.value)}
                    placeholder="Tên mẫu (VD: Trà sữa chiều, Gửi xe...)"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickAddOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={qSubmitting}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {qSubmitting ? 'Đang lưu...' : 'Lưu giao dịch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
