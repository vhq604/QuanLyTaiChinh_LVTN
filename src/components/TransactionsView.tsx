import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { apiFetch, formatDateVN, formatVND, getMonthRange, getPaydayRange, getTodayISO } from '../lib/api';
import type { Category, Transaction, TransactionTemplate, TransactionsPageResponse, Wallet } from '../types';

interface TransactionsViewProps {
  wallets: Wallet[];
  categories: Category[];
  templates: TransactionTemplate[];
  paydayDay: number;
  onDataChanged: (toastMsg?: string) => void;
}

export function TransactionsView({
  wallets,
  categories,
  templates,
  paydayDay,
  onDataChanged,
}: TransactionsViewProps) {
  const defaultRange = getPaydayRange(paydayDay);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, total_pages: 1 });
  const [summary, setSummary] = useState({ total_income: 0, total_expense: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [walletFilter, setWalletFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState(defaultRange.startDate);
  const [endDate, setEndDate] = useState(defaultRange.endDate);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [formType, setFormType] = useState<'income' | 'expense'>('expense');
  const [formWalletId, setFormWalletId] = useState<number>(wallets[0]?.id ?? 0);
  const [formCategoryId, setFormCategoryId] = useState<number>(0);
  const [formAmount, setFormAmount] = useState('');
  const [formDate, setFormDate] = useState(getTodayISO());
  const [formNote, setFormNote] = useState('');
  const [saveAsTemplate, setSaveAsTemplate] = useState(false);
  const [templateTitle, setTemplateTitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      if (walletFilter) params.set('walletId', walletFilter);
      if (categoryFilter) params.set('categoryId', categoryFilter);
      if (search.trim()) params.set('search', search.trim());
      params.set('page', String(page));
      params.set('limit', String(limit));

      const res = await apiFetch<TransactionsPageResponse>(`/api/transactions?${params.toString()}`);
      setTransactions(res.transactions);
      setPagination(res.pagination);
      setSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách giao dịch.');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, typeFilter, walletFilter, categoryFilter, search, page, limit]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  function openCreateModal() {
    setEditingTx(null);
    const defaultType = 'expense';
    setFormType(defaultType);
    setFormWalletId(wallets[0]?.id ?? 0);
    const firstCat = categories.find((c) => c.type === defaultType);
    setFormCategoryId(firstCat?.id ?? 0);
    setFormAmount('');
    setFormDate(getTodayISO());
    setFormNote('');
    setSaveAsTemplate(false);
    setTemplateTitle('');
    setFormError(null);
    setModalOpen(true);
  }

  function applyTemplate(tpl: TransactionTemplate) {
    setFormType(tpl.type);
    setFormWalletId(tpl.wallet_id);
    setFormCategoryId(tpl.category_id);
    setFormAmount(String(tpl.amount));
    setFormNote(tpl.note || tpl.title);
    setFormError(null);
  }

  function openEditModal(tx: Transaction) {
    setEditingTx(tx);
    setFormType(tx.type);
    setFormWalletId(tx.wallet_id);
    setFormCategoryId(tx.category_id);
    setFormAmount(String(tx.amount));
    setFormDate(tx.transaction_date);
    setFormNote(tx.note || '');
    setSaveAsTemplate(false);
    setTemplateTitle('');
    setFormError(null);
    setModalOpen(true);
  }

  function handleTypeChange(nextType: 'income' | 'expense') {
    setFormType(nextType);
    const matching = categories.find((c) => c.type === nextType);
    setFormCategoryId(matching?.id ?? 0);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const amt = Number(formAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Số tiền phải lớn hơn 0.');
      return;
    }
    if (!editingTx && saveAsTemplate && !templateTitle.trim()) {
      setFormError('Vui lòng nhập tên gợi nhớ cho mẫu ghi nhanh.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        wallet_id: formWalletId,
        category_id: formCategoryId,
        type: formType,
        amount: amt,
        transaction_date: formDate,
        note: formNote,
      };
      if (editingTx) {
        await apiFetch(`/api/transactions/${editingTx.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setModalOpen(false);
        await loadTransactions();
        onDataChanged('Đã cập nhật giao dịch và đồng bộ số dư ví.');
      } else {
        const res = await apiFetch<{ unlocked_badges?: Array<{ badge_name: string }> }>('/api/transactions', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (saveAsTemplate && templateTitle.trim()) {
          await apiFetch('/api/transaction-templates', {
            method: 'POST',
            body: JSON.stringify({
              title: templateTitle.trim(),
              wallet_id: formWalletId,
              category_id: formCategoryId,
              type: formType,
              amount: amt,
              note: formNote,
            }),
          });
        }
        setModalOpen(false);
        await loadTransactions();
        const badgeMsg =
          res.unlocked_badges && res.unlocked_badges.length > 0
            ? `Chúc mừng! Bạn đã mở khóa huy hiệu "${res.unlocked_badges[0].badge_name}".`
            : saveAsTemplate
            ? 'Đã ghi nhận giao dịch và lưu mẫu ghi nhanh.'
            : 'Đã ghi nhận giao dịch mới.';
        onDataChanged(badgeMsg);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể lưu giao dịch.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(txId: number) {
    try {
      await apiFetch(`/api/transactions/${txId}`, { method: 'DELETE' });
      await loadTransactions();
      onDataChanged('Đã xóa giao dịch và hoàn trả số dư ví.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa giao dịch.');
    }
  }

  const filteredCategories = categories.filter((c) => c.type === formType);
  const paydayRange = getPaydayRange(paydayDay);
  const monthRange = getMonthRange();

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['all', 'expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t === 'all' ? 'Tất cả' : t === 'expense' ? 'Chi tiêu' : 'Thu nhập'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setStartDate(paydayRange.startDate);
                setEndDate(paydayRange.endDate);
                setPage(1);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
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
                setPage(1);
              }}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                startDate === monthRange.startDate && endDate === monthRange.endDate && paydayDay !== 1
                  ? 'border-slate-900 dark:border-slate-200 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              Tháng dương lịch
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Thêm giao dịch
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm ghi chú, danh mục..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          />

          <select
            value={walletFilter}
            onChange={(e) => {
              setWalletFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          >
            <option value="">Tất cả ví tiền</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type === 'income' ? 'Thu' : 'Chi'})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-600 dark:text-slate-400">
          <span>
            Tổng khớp bộ lọc:{' '}
            <strong className="font-mono-num text-slate-900 dark:text-slate-100">{pagination.total}</strong> giao dịch
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tổng thu:{' '}
            <strong className="font-mono-num text-emerald-700 dark:text-emerald-400">
              {formatVND(summary.total_income)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tổng chi:{' '}
            <strong className="font-mono-num text-rose-700 dark:text-rose-400">
              {formatVND(summary.total_expense)}
            </strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Transactions Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">Không có giao dịch nào phù hợp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Ghi nhận giao dịch đầu tiên
            </button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-6 py-3">Ngày</th>
                    <th className="px-6 py-3">Danh mục</th>
                    <th className="px-6 py-3">Ví tiền</th>
                    <th className="px-6 py-3">Ghi chú</th>
                    <th className="px-6 py-3 text-right">Số tiền</th>
                    <th className="px-6 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-3 font-mono-num text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatDateVN(tx.transaction_date)}
                      </td>
                      <td className="px-6 py-3 whitespace-nowrap">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{tx.category_name}</span>
                        <span className="ml-2 text-xs text-slate-400 dark:text-slate-500">
                          {tx.type === 'income' ? 'Thu nhập' : 'Chi tiêu'}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{tx.wallet_name}</td>
                      <td className="px-6 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">{tx.note || '—'}</td>
                      <td
                        className={`px-6 py-3 text-right font-mono-num font-semibold whitespace-nowrap ${
                          tx.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatVND(tx.amount)}
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            title="Chỉnh sửa"
                            className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(tx.id)}
                            title="Xóa"
                            className="rounded-md p-1.5 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 px-6 py-3.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-3">
                <span className="font-mono-num">
                  Trang <strong className="text-slate-900 dark:text-slate-100">{pagination.page}</strong> /{' '}
                  {pagination.total_pages} · Tổng {pagination.total} giao dịch
                </span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Số dòng mỗi trang"
                  className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-700 dark:text-slate-200 focus:outline-none"
                >
                  <option value={10}>10 / trang</option>
                  <option value={20}>20 / trang</option>
                  <option value={50}>50 / trang</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.total_pages}
                  onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 disabled:pointer-events-none"
                >
                  Trang sau
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingTx ? 'Chỉnh sửa giao dịch' : 'Thêm giao dịch mới'}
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
              {!editingTx && templates.length > 0 && (
                <div>
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Mẫu ghi nhanh 1 chạm
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {templates.slice(0, 6).map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl)}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {tpl.title} · <span className="font-mono-num">{formatVND(tpl.amount)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleTypeChange('expense')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                    formType === 'expense'
                      ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Chi tiêu
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('income')}
                  className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors ${
                    formType === 'income'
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
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  placeholder="Ví dụ: 150000"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ví tiền</label>
                  <select
                    required
                    value={formWalletId}
                    onChange={(e) => setFormWalletId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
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
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    {filteredCategories.map((c) => (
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
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder="Mô tả ngắn khoản thu chi..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              {!editingTx && (
                <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAsTemplate}
                      onChange={(e) => setSaveAsTemplate(e.target.checked)}
                      className="rounded border-slate-300 dark:border-slate-700"
                    />
                    Lưu thành mẫu ghi nhanh cho lần sau
                  </label>
                  {saveAsTemplate && (
                    <input
                      type="text"
                      required
                      value={templateTitle}
                      onChange={(e) => setTemplateTitle(e.target.value)}
                      placeholder="Tên mẫu (VD: Trà sữa chiều, Gửi xe...)"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                    />
                  )}
                </div>
              )}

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
                  disabled={submitting}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu giao dịch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
