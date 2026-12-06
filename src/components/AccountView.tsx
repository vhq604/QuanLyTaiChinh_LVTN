import { useState, type FormEvent } from 'react';
import { Crown, Moon, PlayCircle, Sun } from 'lucide-react';
import { apiFetch, formatDateVN } from '../lib/api';
import type { User } from '../types';

interface AccountViewProps {
  user: User;
  darkMode: boolean;
  onToggleDarkMode: (nextDark: boolean) => void;
  onOpenUpgrade: () => void;
  onOpenRewardedAd: () => void;
  onUserUpdated: (user: User, msg: string) => void;
}

function formatExpiryVN(isoStr: string | null | undefined): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return formatDateVN(isoStr);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${formatDateVN(d.toISOString().slice(0, 10))} lúc ${hh}:${mm}`;
}

export function AccountView({
  user,
  darkMode,
  onToggleDarkMode,
  onOpenUpgrade,
  onOpenRewardedAd,
  onUserUpdated,
}: AccountViewProps) {
  const [fullName, setFullName] = useState(user.full_name);
  const [paydayDay, setPaydayDay] = useState<number>(user.payday_day || 1);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeExpiry =
    user.entitlement.source === 'paid'
      ? user.entitlement.subscription_expires_at
      : user.entitlement.source === 'ad_pass'
      ? user.entitlement.ad_pass_expires_at
      : null;

  async function handleUpdateProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ full_name: fullName, payday_day: paydayDay }),
      });
      onUserUpdated(res.user, 'Đã cập nhật thông tin cá nhân và chu kỳ lương.');
      setSuccess('Đã cập nhật thông tin tài khoản & ngày bắt đầu kỳ lương thành công.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật thông tin.');
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu mới xác nhận không khớp.');
      return;
    }
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đổi mật khẩu.');
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {success}
        </div>
      )}

      {/* Appearance Settings */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Giao diện hiển thị</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Chuyển đổi giữa chế độ sáng và chế độ tối để bảo vệ mắt khi sử dụng vào ban đêm.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => onToggleDarkMode(false)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              !darkMode
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            Sáng
          </button>
          <button
            type="button"
            onClick={() => onToggleDarkMode(true)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              darkMode
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Moon className="h-3.5 w-3.5 text-slate-500 dark:text-slate-300" />
            Tối
          </button>
        </div>
      </section>

      {/* Subscription & Ad Reward Settings */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Crown className={`h-4 w-4 shrink-0 ${user.entitlement.is_pro ? 'text-amber-500' : 'text-slate-400'}`} />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Gói dịch vụ & Quảng cáo</h2>
          </div>
          <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {user.entitlement.plan_label}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {user.entitlement.is_pro
              ? `Hiệu lực đến ${formatExpiryVN(activeExpiry)} · Không giới hạn ví, ngân sách, 6 chiếc lọ, xuất CSV và tắt quảng cáo.`
              : 'Giới hạn 3 ví tiền, 6 ngân sách. Nâng cấp Pro hoặc xem quảng cáo 10 giây để mở khóa toàn bộ tính năng.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenRewardedAd}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-xs font-medium text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 whitespace-nowrap"
          >
            <PlayCircle className="h-3.5 w-3.5" />
            Xem QC mở Pro 24h
          </button>
          <button
            type="button"
            onClick={onOpenUpgrade}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
          >
            <Crown className="h-3.5 w-3.5" />
            {user.entitlement.is_pro ? 'Quản lý / Gia hạn gói' : 'Nâng cấp gói Pro'}
          </button>
        </div>
      </section>

      {/* Account Profile */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Thông tin tài khoản & Chu kỳ lương</h2>
        <form onSubmit={handleUpdateProfile} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Email đăng nhập</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-500 dark:text-slate-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Họ và tên</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Ngày bắt đầu kỳ lương hàng tháng (1 – 28)
            </label>
            <select
              value={paydayDay}
              onChange={(e) => setPaydayDay(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono-num text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            >
              {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                <option key={day} value={day}>
                  Ngày {day} hàng tháng {day === 1 ? '(Theo tháng dương lịch)' : ''}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Nếu bạn nhận lương ngày 5 hoặc ngày 10, hãy chọn ngày tương ứng để Tổng quan, Ngân sách và Báo cáo tự động gom theo chu kỳ lương thực tế.
            </p>
          </div>
          <button
            type="submit"
            className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white"
          >
            Lưu thay đổi
          </button>
        </form>
      </section>

      {/* Change Password */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Đổi mật khẩu</h2>
        <form onSubmit={handleChangePassword} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Mật khẩu hiện tại</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Mật khẩu mới</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Xác nhận mật khẩu mới
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-slate-900 dark:focus:border-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cập nhật mật khẩu
          </button>
        </form>
      </section>
    </div>
  );
}
