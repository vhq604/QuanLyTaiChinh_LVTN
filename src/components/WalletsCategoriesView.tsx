import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Crown,
  Lock,
  Pencil,
  PlayCircle,
  Plus,
  RotateCcw,
  Trash2,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { apiFetch, formatDateVN, formatVND, getTodayISO, isUpgradeRequiredError } from '../lib/api';
import type { Category, UserEntitlement, Wallet, WalletTransfer } from '../types';

interface WalletsCategoriesViewProps {
  wallets: Wallet[];
  categories: Category[];
  entitlement: UserEntitlement;
  onDataChanged: (toastMsg?: string) => void;
  onOpenUpgrade: () => void;
  onOpenRewardedAd: () => void;
}

const WALLET_TYPE_LABELS: Record<Wallet['wallet_type'], string> = {
  cash: 'Tiền mặt',
  bank: 'Tài khoản ngân hàng',
  ewallet: 'Ví điện tử',
  other: 'Nguồn tiền khác',
};

const COLOR_PRESETS = ['#0F766E', '#16A34A', '#2563EB', '#EA580C', '#D97706', '#7C3AED', '#DB2777', '#DC2626'];

export function WalletsCategoriesView({
  wallets,
  categories,
  entitlement,
  onDataChanged,
  onOpenUpgrade,
  onOpenRewardedAd,
}: WalletsCategoriesViewProps) {
  const [error, setError] = useState<string | null>(null);
  const [upgradePrompt, setUpgradePrompt] = useState<string | null>(null);

  // Transfers state
  const [transfers, setTransfers] = useState<WalletTransfer[]>([]);
  const [transfersLoading, setTransfersLoading] = useState(true);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [fromWalletId, setFromWalletId] = useState<number>(0);
  const [toWalletId, setToWalletId] = useState<number>(0);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDate, setTransferDate] = useState(getTodayISO());
  const [transferNote, setTransferNote] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferSubmitting, setTransferSubmitting] = useState(false);

  // Wallet modal
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);
  const [wName, setWName] = useState('');
  const [wType, setWType] = useState<Wallet['wallet_type']>('cash');
  const [wInitBalance, setWInitBalance] = useState('0');
  const [wDesc, setWDesc] = useState('');

  // Category tab & modal
  const [catTab, setCatTab] = useState<'expense' | 'income'>('expense');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<'expense' | 'income'>('expense');
  const [cColor, setCColor] = useState('#0F766E');

  const maxWallets = entitlement.max_wallets;
  const walletLimitReached = !entitlement.is_pro && maxWallets !== null && wallets.length >= maxWallets;

  const loadTransfers = useCallback(async () => {
    setTransfersLoading(true);
    try {
      const res = await apiFetch<{ transfers: WalletTransfer[] }>('/api/wallet-transfers');
      setTransfers(res.transfers);
    } catch {
      // Keep previous state silently if temporary fetch issue
    } finally {
      setTransfersLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTransfers();
  }, [loadTransfers, wallets]);

  function openTransferModal() {
    if (wallets.length < 2) {
      setError('Bạn cần ít nhất 2 ví tiền để thực hiện chuyển tiền nội bộ.');
      return;
    }
    setError(null);
    const defaultFrom = wallets.find((w) => w.current_balance > 0) ?? wallets[0];
    const defaultTo = wallets.find((w) => w.id !== defaultFrom.id) ?? wallets[1];
    setFromWalletId(defaultFrom.id);
    setToWalletId(defaultTo.id);
    setTransferAmount('');
    setTransferDate(getTodayISO());
    setTransferNote('');
    setTransferError(null);
    setTransferModalOpen(true);
  }

  async function handleSubmitTransfer(e: FormEvent) {
    e.preventDefault();
    setTransferError(null);
    const amt = Number(transferAmount);
    if (fromWalletId === toWalletId) {
      setTransferError('Ví nguồn và ví đích phải khác nhau.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setTransferError('Số tiền chuyển khoản phải lớn hơn 0.');
      return;
    }
    const sourceWallet = wallets.find((w) => w.id === fromWalletId);
    if (sourceWallet && amt > sourceWallet.current_balance) {
      setTransferError(`Số dư ví "${sourceWallet.name}" không đủ (${formatVND(sourceWallet.current_balance)}).`);
      return;
    }

    setTransferSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/wallet-transfers', {
        method: 'POST',
        body: JSON.stringify({
          from_wallet_id: fromWalletId,
          to_wallet_id: toWalletId,
          amount: amt,
          transfer_date: transferDate,
          note: transferNote,
        }),
      });
      setTransferModalOpen(false);
      await loadTransfers();
      onDataChanged(res.message);
    } catch (err) {
      setTransferError(err instanceof Error ? err.message : 'Không thể chuyển tiền giữa các ví.');
    } finally {
      setTransferSubmitting(false);
    }
  }

  async function handleUndoTransfer(transferId: number) {
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>(`/api/wallet-transfers/${transferId}`, { method: 'DELETE' });
      await loadTransfers();
      onDataChanged(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể hoàn tác lệnh chuyển tiền.');
    }
  }

  function openCreateWallet() {
    if (walletLimitReached) {
      setUpgradePrompt(
        `Gói Cơ bản giới hạn tối đa ${maxWallets} ví tiền. Nâng cấp Pro hoặc xem quảng cáo 10s để tạo thêm ví không giới hạn.`
      );
      return;
    }
    setUpgradePrompt(null);
    setEditingWallet(null);
    setWName('');
    setWType('cash');
    setWInitBalance('0');
    setWDesc('');
    setError(null);
    setWalletModalOpen(true);
  }

  function openEditWallet(w: Wallet) {
    setEditingWallet(w);
    setWName(w.name);
    setWType(w.wallet_type);
    setWInitBalance(String(w.initial_balance));
    setWDesc(w.description || '');
    setError(null);
    setWalletModalOpen(true);
  }

  async function handleSaveWallet(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingWallet) {
        await apiFetch(`/api/wallets/${editingWallet.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: wName, wallet_type: wType, description: wDesc }),
        });
        setWalletModalOpen(false);
        onDataChanged('Đã cập nhật thông tin ví tiền.');
      } else {
        await apiFetch('/api/wallets', {
          method: 'POST',
          body: JSON.stringify({
            name: wName,
            wallet_type: wType,
            initial_balance: Number(wInitBalance || 0),
            description: wDesc,
          }),
        });
        setWalletModalOpen(false);
        onDataChanged('Đã thêm ví tiền mới.');
      }
    } catch (err) {
      if (isUpgradeRequiredError(err)) {
        setWalletModalOpen(false);
        setUpgradePrompt(err instanceof Error ? err.message : 'Cần nâng cấp Pro để tạo thêm ví.');
      } else {
        setError(err instanceof Error ? err.message : 'Không thể lưu ví tiền.');
      }
    }
  }

  async function handleDeleteWallet(id: number) {
    setError(null);
    try {
      await apiFetch(`/api/wallets/${id}`, { method: 'DELETE' });
      onDataChanged('Đã xóa ví tiền.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa ví tiền.');
    }
  }

  function openCreateCategory() {
    setEditingCat(null);
    setCName('');
    setCType(catTab);
    setCColor('#0F766E');
    setError(null);
    setCatModalOpen(true);
  }

  function openEditCategory(c: Category) {
    setEditingCat(c);
    setCName(c.name);
    setCType(c.type);
    setCColor(c.color || '#0F766E');
    setError(null);
    setCatModalOpen(true);
  }

  async function handleSaveCategory(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (editingCat) {
        await apiFetch(`/api/categories/${editingCat.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: cName, color: cColor, icon: editingCat.icon }),
        });
        setCatModalOpen(false);
        onDataChanged('Đã cập nhật danh mục.');
      } else {
        await apiFetch('/api/categories', {
          method: 'POST',
          body: JSON.stringify({ name: cName, type: cType, color: cColor, icon: 'tag' }),
        });
        setCatModalOpen(false);
        onDataChanged('Đã tạo danh mục mới.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu danh mục.');
    }
  }

  async function handleDeleteCategory(id: number) {
    setError(null);
    try {
      await apiFetch(`/api/categories/${id}`, { method: 'DELETE' });
      onDataChanged('Đã xóa danh mục.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa danh mục.');
    }
  }

  const totalBalance = wallets.reduce((s, w) => s + w.current_balance, 0);
  const displayedCats = categories.filter((c) => c.type === catTab);
  const selectedSourceWallet = wallets.find((w) => w.id === fromWalletId);

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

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

      {/* Wallets Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Danh sách ví tiền</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tổng số dư toàn bộ ví:{' '}
              <strong className="font-mono-num text-slate-900 dark:text-slate-100">{formatVND(totalBalance)}</strong>
              {' · '}
              <span className="font-mono-num">
                {entitlement.is_pro ? `${wallets.length} ví (Không giới hạn Pro)` : `Đang dùng ${wallets.length}/${maxWallets} ví`}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openTransferModal}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Chuyển tiền giữa ví
            </button>
            <button
              type="button"
              onClick={openCreateWallet}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              {walletLimitReached ? <Lock className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              Thêm ví mới
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wallets.map((w) => (
            <div key={w.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      <WalletIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{w.name}</h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{WALLET_TYPE_LABELS[w.wallet_type]}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditWallet(w)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                      title="Sửa ví"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteWallet(w.id)}
                      className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                      title="Xóa ví"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="font-mono-num mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">
                  {formatVND(w.current_balance)}
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 truncate">
                {w.description || `Số dư ban đầu: ${formatVND(w.initial_balance)}`}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Internal Wallet Transfers History */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Lịch sử chuyển tiền nội bộ giữa các ví</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Chuyển tiền giữa các ví chỉ điều chuyển số dư thực tế, không ghi nhận thành Thu nhập hoặc Chi tiêu để tránh sai lệch báo cáo.
            </p>
          </div>
          <button
            type="button"
            onClick={openTransferModal}
            className="text-xs font-medium text-slate-900 dark:text-slate-100 hover:underline whitespace-nowrap shrink-0"
          >
            + Chuyển tiền ngay
          </button>
        </div>

        {transfersLoading ? (
          <div className="p-6 space-y-2.5">
            {[1, 2].map((i) => (
              <div key={i} className="h-10 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : transfers.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Chưa có lệnh chuyển tiền nội bộ nào giữa các ví.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3">Ngày chuyển</th>
                  <th className="px-6 py-3">Luồng chuyển</th>
                  <th className="px-6 py-3">Ghi chú</th>
                  <th className="px-6 py-3 text-right">Số tiền</th>
                  <th className="px-6 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transfers.map((tr) => (
                  <tr key={tr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-6 py-3 font-mono-num text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatDateVN(tr.transfer_date)}
                    </td>
                    <td className="px-6 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      <span>{tr.from_wallet_name}</span>
                      <span className="mx-2 text-slate-400">→</span>
                      <span>{tr.to_wallet_name}</span>
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {tr.note || 'Chuyển khoản nội bộ'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono-num font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatVND(tr.amount)}
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleUndoTransfer(tr.id)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                        title="Hoàn tác lệnh chuyển tiền"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Hoàn tác
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Categories Section */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Danh mục thu chi</h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setCatTab('expense')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  catTab === 'expense'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Chi tiêu
              </button>
              <button
                type="button"
                onClick={() => setCatTab('income')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  catTab === 'income'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Thu nhập
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateCategory}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm danh mục
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {displayedCats.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 px-4 py-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="h-3 w-3 shrink-0 rounded-xs" style={{ backgroundColor: cat.color || '#0F766E' }} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{cat.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {cat.is_default ? 'Danh mục mặc định' : 'Danh mục tự tạo'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditCategory(cat)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                  title="Sửa danh mục"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-400"
                  title="Xóa danh mục"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Internal Wallet Transfer Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Chuyển tiền giữa các ví</h3>
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {transferError && (
              <div className="mb-4 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                {transferError}
              </div>
            )}
            <form onSubmit={handleSubmitTransfer} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Từ ví (Ví nguồn)
                </label>
                <select
                  required
                  value={fromWalletId}
                  onChange={(e) => {
                    const nextFrom = Number(e.target.value);
                    setFromWalletId(nextFrom);
                    if (nextFrom === toWalletId) {
                      const alt = wallets.find((w) => w.id !== nextFrom);
                      if (alt) setToWalletId(alt.id);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatVND(w.current_balance)})
                    </option>
                  ))}
                </select>
                {selectedSourceWallet && (
                  <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                    Số dư khả dụng: {formatVND(selectedSourceWallet.current_balance)}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Đến ví (Ví đích)
                </label>
                <select
                  required
                  value={toWalletId}
                  onChange={(e) => setToWalletId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  {wallets
                    .filter((w) => w.id !== fromWalletId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatVND(w.current_balance)})
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Số tiền chuyển (VNĐ)
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="any"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                    placeholder="VD: 500000"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ngày chuyển</label>
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="VD: Rút tiền mặt chi tiêu tuần, nạp ví MoMo..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>

              <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                Tổng tài sản trong ví của bạn giữ nguyên; giao dịch này không làm tăng tổng chi hay tổng thu.
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTransferModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={transferSubmitting}
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60"
                >
                  {transferSubmitting ? 'Đang chuyển...' : 'Xác nhận chuyển'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Wallet Modal */}
      {walletModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingWallet ? 'Chỉnh sửa ví tiền' : 'Thêm ví tiền mới'}
              </h3>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveWallet} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên ví</label>
                <input
                  type="text"
                  required
                  value={wName}
                  onChange={(e) => setWName(e.target.value)}
                  placeholder="Ví dụ: Tài khoản Techcombank"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Loại ví</label>
                <select
                  value={wType}
                  onChange={(e) => setWType(e.target.value as Wallet['wallet_type'])}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                >
                  <option value="cash">Tiền mặt</option>
                  <option value="bank">Tài khoản ngân hàng</option>
                  <option value="ewallet">Ví điện tử</option>
                  <option value="other">Nguồn tiền khác</option>
                </select>
              </div>
              {!editingWallet && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Số dư ban đầu (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={wInitBalance}
                    onChange={(e) => setWInitBalance(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={wDesc}
                  onChange={(e) => setWDesc(e.target.value)}
                  placeholder="Mục đích sử dụng ví..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu ví
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                {editingCat ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
              </h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="space-y-4">
              {!editingCat && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Loại danh mục</label>
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value as 'expense' | 'income')}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                  >
                    <option value="expense">Chi tiêu</option>
                    <option value="income">Thu nhập</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Tên danh mục</label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Ví dụ: Cà phê & Gặp gỡ"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">Màu sắc nhận diện</label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCColor(hex)}
                      className={`h-7 w-7 rounded-md border-2 transition-transform ${
                        cColor === hex ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
                >
                  Lưu danh mục
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
