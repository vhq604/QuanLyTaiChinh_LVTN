import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, Lock, Trophy } from 'lucide-react';
import { apiFetch, formatDateVN, formatVND } from '../lib/api';
import type { Badge, Challenge, UserChallenge } from '../types';

interface ChallengesViewProps {
  onToast: (msg: string) => void;
}

export function ChallengesView({ onToast }: ChallengesViewProps) {
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [userChallenges, setUserChallenges] = useState<UserChallenge[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadChallenges() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{
        challenges: Challenge[];
        user_challenges: UserChallenge[];
        badges: Badge[];
      }>('/api/challenges');
      setChallenges(res.challenges);
      setUserChallenges(res.user_challenges);
      setBadges(res.badges);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách thử thách.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadChallenges();
  }, []);

  async function handleJoin(challengeId: number) {
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>(`/api/challenges/${challengeId}/join`, {
        method: 'POST',
      });
      await loadChallenges();
      onToast(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tham gia thử thách.');
    }
  }

  function formatTargetValue(ruleType: Challenge['rule_type'], val: number) {
    if (ruleType === 'saving_amount') return formatVND(val);
    return `${val} ngày`;
  }

  const activeIds = new Set(userChallenges.filter((u) => u.status === 'active').map((u) => u.challenge_id));

  if (loading) {
    return <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/60 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Active & History User Challenges */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Thử thách bạn đang thực hiện</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tiến độ được tự động cập nhật khi bạn ghi nhận giao dịch hoặc nạp tiền tiết kiệm.
          </p>
        </div>

        {userChallenges.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Bạn chưa tham gia thử thách nào. Hãy chọn một thử thách bên dưới để bắt đầu!
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {userChallenges.map((uc) => {
              const pct = Math.min(100, Number(((uc.current_progress / uc.target_value) * 100).toFixed(1)));
              return (
                <div key={uc.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{uc.title}</h3>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {formatDateVN(uc.start_date)} – {formatDateVN(uc.end_date)}
                        {uc.badge_name ? ` · Phần thưởng: ${uc.badge_name}` : ''}
                      </div>
                    </div>
                    {uc.status === 'completed' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Hoàn thành
                      </span>
                    ) : uc.status === 'failed' ? (
                      <span className="text-xs font-medium text-rose-700 dark:text-rose-400 shrink-0">Hết hạn</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 shrink-0">
                        <Clock className="h-3.5 w-3.5" />
                        Đang thực hiện
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400">{uc.description}</p>

                  <div>
                    <div className="flex justify-between text-xs font-mono-num mb-1.5">
                      <span className="text-slate-600 dark:text-slate-400">
                        Tiến độ: {formatTargetValue(uc.rule_type, uc.current_progress)} /{' '}
                        {formatTargetValue(uc.rule_type, uc.target_value)}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${uc.status === 'completed' ? 'bg-emerald-600' : 'bg-slate-900 dark:bg-slate-100'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Available Challenges */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Danh sách thử thách tiết kiệm</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Lựa chọn thử thách phù hợp để rèn luyện kỷ luật tài chính.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {challenges.map((ch) => {
            const isJoined = activeIds.has(ch.id);
            return (
              <div key={ch.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{ch.title}</h3>
                    <Trophy className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{ch.description}</p>
                  <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Thời hạn: <strong className="text-slate-800 dark:text-slate-200">{ch.duration_days} ngày</strong> · Huy hiệu thưởng:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">{ch.badge_name}</strong>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={isJoined}
                    onClick={() => handleJoin(ch.id)}
                    className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      isJoined
                        ? 'border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                    }`}
                  >
                    {isJoined ? 'Đang tham gia' : 'Tham gia thử thách'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Badges Gallery */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Bộ sưu tập huy hiệu thành tích</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Đã mở khóa {badges.filter((b) => b.unlocked === 1).length} / {badges.length} huy hiệu
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {badges.map((b) => {
            const unlocked = b.unlocked === 1;
            return (
              <div
                key={b.id}
                className={`rounded-xl border p-5 ${
                  unlocked
                    ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                      unlocked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                  </div>
                  <span className={`text-xs font-medium ${unlocked ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}>
                    {unlocked ? 'Đã đạt' : 'Chưa mở khóa'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{b.name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{b.description}</p>
                {unlocked && b.earned_at && (
                  <div className="mt-2.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                    Đạt ngày {formatDateVN(b.earned_at)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
