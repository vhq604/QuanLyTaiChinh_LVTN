import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, Coins, HandCoins, Plus, Trash2, X } from 'lucide-react';
import { apiFetch, formatDateVN, formatVND, getTodayISO } from '../lib/api';
import type { LoanDebt, SavingsGoal, Wallet } from '../types';

interface SavingsLoansViewProps {
  wallets: Wallet[];
  onDataChanged: (toastMsg?: string) => void;
}

export function SavingsLoansView({ wallets, onDataChanged }: SavingsLoansViewProps) {
  const [sectionTab, setSectionTab] = useState<'savings' | 'loans'>('savings');
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loans, setLoans] = useState<LoanDebt[]>([]);
  const [loanFilter, setLoanFilter] = useState<'all' | 'lend' | 'borrow'>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Goal modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [gTitle, setGTitle] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gCurrent, setGCurrent] = useState('0');
  const [gDeadline, setGDeadline] = useState('');
  const [gWalletId, setGWalletId] = useState<string>(wallets[0] ? String(wallets[0].id) : '');

  // Contribute Goal modal
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [contribAmt, setContribAmt] = useState('');
  const [contribDeductWallet, setContribDeductWallet] = useState(true);
  const [contribWalletId, setContribWalletId] = useState<string>(wallets[0] ? String(wallets[0].id) : '');

  // Create Loan modal
  const [loanModalOpen, setLoanModalOpen] = useState(false);
  const [lType, setLType] = useState<'lend' | 'borrow'>('lend');
  const [lPerson, setLPerson] = useState('');
  const [lTotal, setLTotal] = useState('');
  const [lStartDate, setLStartDate] = useState(getTodayISO());
  const [lDueDate, setLDueDate] = useState('');
  const [lNote, setLNote] = useState('');

  // Loan Payment modal
  const [payingLoan, setPayingLoan] = useState<LoanDebt | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(getTodayISO());
  const [payUpdateWallet, setPayUpdateWallet] = useState(false);
  const [payWalletId, setPayWalletId] = useState<string>(wallets[0] ? String(wallets[0].id) : '');
  const [payNote, setPayNote] = useState('');

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [gRes, lRes] = await Promise.all([
        apiFetch<{ goals: SavingsGoal[] }>('/api/savings-goals'),
        apiFetch<{ loans: LoanDebt[] }>('/api/loans'),
      ]);
      setGoals(gRes.goals);
      setLoans(lRes.loans);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tiết kiệm và vay nợ.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function handleCreateGoal(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/savings-goals', {
        method: 'POST',
        body: JSON.stringify({
          title: gTitle,
          target_amount: Number(gTarget),
          current_amount: Number(gCurrent || 0),
          deadline: gDeadline || null,
          wallet_id: gWalletId ? Number(gWalletId) : null,
        }),
      });
      setGoalModalOpen(false);
      setGTitle('');
      setGTarget('');
      setGCurrent('0');
      setGDeadline('');
      await loadData();
      onDataChanged('Đã tạo mục tiêu tiết kiệm mới.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo mục tiêu tiết kiệm.');
    }
  }

  async function handleContribute(e: FormEvent) {
    e.preventDefault();
    if (!contribGoal) return;
    setError(null);
    try {
      const res = await apiFetch<{ unlocked_badges?: Array<{ badge_name: string }> }>(
        `/api/savings-goals/${contribGoal.id}/contribute`,
        {
          method: 'POST',
          body: JSON.stringify({
            amount: Number(contribAmt),
            wallet_id: contribWalletId ? Number(contribWalletId) : null,
            deduct_wallet: contribDeductWallet,
          }),
        }
      );
      setContribGoal(null);
      setContribAmt('');
      await loadData();
      const badgeMsg =
        res.unlocked_badges && res.unlocked_badges.length > 0
          ? `Chúc mừng! Mở khóa huy hiệu "${res.unlocked_badges[0].badge_name}".`
          : 'Đã nạp tiền tích lũy vào mục tiêu.';
      onDataChanged(badgeMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể nạp tiền tích lũy.');
    }
  }

  async function handleDeleteGoal(id: number) {
    try {
      await apiFetch(`/api/savings-goals/${id}`, { method: 'DELETE' });
      await loadData();
      onDataChanged('Đã xóa mục tiêu tiết kiệm.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa mục tiêu.');
    }
  }

  async function handleCreateLoan(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/loans', {
        method: 'POST',
        body: JSON.stringify({
          type: lType,
          person_name: lPerson,
          total_amount: Number(lTotal),
          start_date: lStartDate,
          due_date: lDueDate || null,
          note: lNote,
        }),
      });
      setLoanModalOpen(false);
      setLPerson('');
      setLTotal('');
      setLDueDate('');
      setLNote('');
      await loadData();
      onDataChanged('Đã lưu khoản vay nợ mới.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu khoản vay nợ.');
    }
  }

  async function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    if (!payingLoan) return;
    setError(null);
    try {
      await apiFetch(`/api/loans/${payingLoan.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(payAmount),
          payment_date: payDate,
          update_wallet: payUpdateWallet,
          wallet_id: payWalletId ? Number(payWalletId) : null,
          note: payNote,
        }),
      });
      setPayingLoan(null);
      setPayAmount('');
      setPayNote('');
      await loadData();
      onDataChanged('Đã ghi nhận thanh toán khoản vay nợ.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể ghi nhận thanh toán.');
    }
  }

  async function handleDeleteLoan(id: number) {
    try {
      await apiFetch(`/api/loans/${id}`, { method: 'DELETE' });
      await loadData();
      onDataChanged('Đã xóa khoản vay nợ.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa khoản vay nợ.');
    }
  }

  const filteredLoans = loans.filter((l) => (loanFilter === 'all' ? true : l.type === loanFilter));
  const totalLendRemaining = loans
    .filter((l) => l.type === 'lend')
    .reduce((s, l) => s + Math.max(0, l.total_amount - l.paid_amount), 0);
  const totalBorrowRemaining = loans
    .filter((l) => l.type === 'borrow')
    .reduce((s, l) => s + Math.max(0, l.total_amount - l.paid_amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setSectionTab('savings')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              sectionTab === 'savings'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Mục tiêu tiết kiệm ({goals.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('loans')}
            className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              sectionTab === 'loans'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Quản lý Vay & Nợ ({loans.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => (sectionTab === 'savings' ? setGoalModalOpen(true) : setLoanModalOpen(true))}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          {sectionTab === 'savings' ? 'Tạo mục tiêu tiết kiệm' : 'Thêm khoản vay / nợ'}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      ) : sectionTab === 'savings' ? (
        goals.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">Bạn chưa có mục tiêu tiết kiệm nào.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {goals.map((g) => {
              const pct = Math.min(100, Number(((g.current_amount / g.target_amount) * 100).toFixed(1)));
              return (
                <div key={g.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{g.title}</h3>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Hạn mục tiêu: {formatDateVN(g.deadline)}
                        {g.wallet_name ? ` · Ví liên kết: ${g.wallet_name}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteGoal(g.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                      title="Xóa mục tiêu"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      {g.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Đã hoàn thành mục tiêu
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
                          <Clock className="h-3.5 w-3.5" />
                          Đang tích lũy
                        </span>
                      )}
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${g.status === 'completed' ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-slate-100'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-xs">
                      <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{formatVND(g.current_amount)}</span>{' '}
                      <span className="text-slate-500 dark:text-slate-400 font-mono-num">/ {formatVND(g.target_amount)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setContribGoal(g);
                        setContribAmt('');
                        setContribWalletId(g.wallet_id ? String(g.wallet_id) : wallets[0] ? String(wallets[0].id) : '');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      Nạp tích lũy
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng đang cho vay (chưa thu hồi)</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                {formatVND(totalLendRemaining)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Tổng đang đi vay (còn phải trả)</div>
              <div className="font-mono-num mt-1 text-lg font-bold text-rose-700 dark:text-rose-400">
                {formatVND(totalBorrowRemaining)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-full">
                {(['all', 'lend', 'borrow'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setLoanFilter(t)}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      loanFilter === t
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t === 'all' ? 'Tất cả' : t === 'lend' ? 'Cho vay' : 'Đi vay'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredLoans.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-14 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có khoản vay hoặc cho vay nào.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredLoans.map((l) => {
                const remaining = Math.max(0, l.total_amount - l.paid_amount);
                const pct = Math.min(100, Number(((l.paid_amount / l.total_amount) * 100).toFixed(1)));
                return (
                  <div key={l.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {l.type === 'lend' ? 'Cho vay' : 'Đi vay'} · {formatDateVN(l.start_date)}
                          {l.due_date ? ` · Hạn: ${formatDateVN(l.due_date)}` : ''}
                        </div>
                        <h3 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">{l.person_name}</h3>
                        {l.note && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{l.note}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteLoan(l.id)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                        title="Xóa"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span
                          className={`font-medium ${
                            l.status === 'paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : l.status === 'partial'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {l.status === 'paid'
                            ? 'Đã tất toán'
                            : l.status === 'partial'
                            ? 'Thanh toán một phần'
                            : 'Chưa thanh toán'}
                        </span>
                        <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">{pct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${l.status === 'paid' ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-slate-100'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div className="font-mono-num">
                        <span className="text-slate-500 dark:text-slate-400">Còn lại: </span>
                        <strong className="text-slate-900 dark:text-slate-100">{formatVND(remaining)}</strong>
                        <span className="text-slate-400 dark:text-slate-500"> / {formatVND(l.total_amount)}</span>
                      </div>
                      {l.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayingLoan(l);
                            setPayAmount(String(remaining));
                            setPayDate(getTodayISO());
                            setPayNote('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                        >
                          <HandCoins className="h-3.5 w-3.5" />
                          {l.type === 'lend' ? 'Thu hồi tiền' : 'Thanh toán nợ'}
                        </button>
                      )}
                    </div>

                    {l.payments && l.payments.length > 0 && (
                      <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-1.5">
                        <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Lịch sử thanh toán gần đây</div>
                        {l.payments.slice(0, 3).map((p) => (
                          <div key={p.id} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                            <span>
                              {formatDateVN(p.payment_date)}
                              {p.note ? ` · ${p.note}` : ''}
                            </span>
                            <span className="font-mono-num font-medium text-slate-900 dark:text-slate-100">{formatVND(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Create Goal Modal */}
      {goalModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Tạo mục tiêu tiết kiệm</h3>
              <button type="button" onClick={() => setGoalModalOpen(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên mục tiêu</label>
                <input
                  type="text"
                  required
                  value={gTitle}
                  onChange={(e) => setGTitle(e.target.value)}
                  placeholder="Ví dụ: Quỹ mua xe máy"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số tiền mục tiêu</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={gTarget}
                    onChange={(e) => setGTarget(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Đã có sẵn</label>
                  <input
                    type="number"
                    min={0}
                    value={gCurrent}
                    onChange={(e) => setGCurrent(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Hạn hoàn thành</label>
                  <input
                    type="date"
                    value={gDeadline}
                    onChange={(e) => setGDeadline(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ví liên kết</label>
                  <select
                    value={gWalletId}
                    onChange={(e) => setGWalletId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    <option value="">Không liên kết</option>
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu mục tiêu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Contribute Goal Modal */}
      {contribGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Nạp tích lũy: {contribGoal.title}</h3>
              <button type="button" onClick={() => setContribGoal(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleContribute} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số tiền nạp thêm (VNĐ)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={contribAmt}
                  onChange={(e) => setContribAmt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={contribDeductWallet}
                  onChange={(e) => setContribDeductWallet(e.target.checked)}
                />
                Trừ số tiền này từ ví nguồn bên dưới
              </label>
              {contribDeductWallet && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ví nguồn</label>
                  <select
                    value={contribWalletId}
                    onChange={(e) => setContribWalletId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatVND(w.current_balance)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setContribGoal(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Xác nhận nạp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Loan Modal */}
      {loanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Thêm khoản vay / cho vay</h3>
              <button type="button" onClick={() => setLoanModalOpen(false)} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateLoan} className="space-y-4">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLType('lend')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    lType === 'lend'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Cho vay
                </button>
                <button
                  type="button"
                  onClick={() => setLType('borrow')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md ${
                    lType === 'borrow'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Đi vay
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên đối tượng</label>
                <input
                  type="text"
                  required
                  value={lPerson}
                  onChange={(e) => setLPerson(e.target.value)}
                  placeholder="Ví dụ: Nguyễn Văn A"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tổng số tiền (VNĐ)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={lTotal}
                  onChange={(e) => setLTotal(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày phát sinh</label>
                  <input
                    type="date"
                    required
                    value={lStartDate}
                    onChange={(e) => setLStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Hạn thanh toán</label>
                  <input
                    type="date"
                    value={lDueDate}
                    onChange={(e) => setLDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={lNote}
                  onChange={(e) => setLNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLoanModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu khoản vay nợ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Loan Payment Modal */}
      {payingLoan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {payingLoan.type === 'lend' ? 'Thu hồi tiền' : 'Thanh toán nợ'}: {payingLoan.person_name}
              </h3>
              <button type="button" onClick={() => setPayingLoan(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Số tiền thanh toán (Còn lại: {formatVND(payingLoan.total_amount - payingLoan.paid_amount)})
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={payingLoan.total_amount - payingLoan.paid_amount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày thanh toán</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={payUpdateWallet}
                  onChange={(e) => setPayUpdateWallet(e.target.checked)}
                />
                {payingLoan.type === 'lend' ? 'Cộng tiền thu hồi vào ví bên dưới' : 'Trừ tiền thanh toán từ ví bên dưới'}
              </label>
              {payUpdateWallet && (
                <div>
                  <select
                    value={payWalletId}
                    onChange={(e) => setPayWalletId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatVND(w.current_balance)})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú đợt thanh toán</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Ví dụ: Chuyển khoản đợt 2"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingLoan(null)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Ghi nhận thanh toán
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
