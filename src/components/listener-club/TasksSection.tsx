import { Check, Flame, Zap } from 'lucide-react';
import type { ListenerProfile } from '../../types';
import { LISTENER_TASKS } from '../../services/community';

export interface TasksSectionProps {
  checkedInToday: boolean;
  completedTaskIds: string[];
  onDailyCheckIn: (() => Promise<void>) | undefined;
  onNavigateModal: (modal: "profile" | "media" | "games" | "club" | "analytics" | "calendar" | "Lookbook" | "shop" | "music" | "ad-slots" | "sponsorships" | "brand collabs" | "tour" | "bio" | "Get in touch" | "newsletter" | "member" | "inbox" | "talent") => void;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  profile: ListenerProfile | null;
}

export function TasksSection({
  checkedInToday,
  completedTaskIds,
  onDailyCheckIn,
  onNavigateModal,
  onTriggerHaptic,
  profile,
}: TasksSectionProps) {
  return (
    <section id="games-section-tasks" className="space-y-3.5 animate-fadeIn text-[#0F172A]">
      <div
        className="rounded-[22px] text-white px-4 py-3.5 flex items-center justify-between gap-3"
        style={{
          background: 'linear-gradient(145deg, #3B82F6 0%, #1D4ED8 100%)',
          boxShadow: '0 12px 28px -8px rgba(29, 78, 216, 0.35)',
        }}
      >
        <div>
          <h3 className="text-base font-extrabold leading-tight">Tasks &amp; W&apos;s</h3>
          <p className="text-xs text-white/80 tabular-nums">
            {LISTENER_TASKS.filter((task) => completedTaskIds.includes(task.id)).length +
              (checkedInToday ? 1 : 0)}{' '}
            of {LISTENER_TASKS.length + 1} completed
          </p>
        </div>
      </div>

      <div className="rounded-[24px] bg-white border border-slate-200/80 divide-y divide-slate-100 shadow-[0_8px_24px_rgba(15,23,42,0.05)] overflow-hidden">
        {/* Daily Check-In Task Row */}
        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-emerald-50/45 hover:bg-emerald-50/75 transition-colors">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                checkedInToday
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-emerald-500 text-white shadow-xs'
              }`}
            >
              {checkedInToday ? (
                <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
              ) : (
                <Flame className="w-3.5 h-3.5" strokeWidth={2.4} />
              )}
            </span>
            <div className="min-w-0">
              <div
                className={`text-xs sm:text-sm font-bold truncate ${
                  checkedInToday ? 'text-slate-400 line-through' : 'text-slate-900'
                }`}
              >
                Daily Check-In
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {checkedInToday
                  ? `Checked in today · Day ${Math.max(1, profile?.streakDays || 1)} streak`
                  : '+100 Pts bonus · Build your daily streak'}
              </div>
            </div>
          </div>

          {checkedInToday ? (
            <span className="text-xs font-bold text-emerald-600 shrink-0">Done</span>
          ) : onDailyCheckIn ? (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic(8);
                void onDailyCheckIn();
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors shadow-xs"
            >
              Check In
            </button>
          ) : null}
        </div>

        {LISTENER_TASKS.map((task) => {
          const isDone = completedTaskIds.includes(task.id);
          return (
            <div
              key={task.id}
              className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    isDone
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {isDone ? (
                    <Check className="w-3.5 h-3.5" strokeWidth={2.8} />
                  ) : (
                    <Zap className="w-3.5 h-3.5" strokeWidth={2.2} />
                  )}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs sm:text-sm font-bold truncate ${
                      isDone ? 'text-slate-400 line-through' : 'text-slate-900'
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    +{task.winReward} W · +{task.xpReward} Pts
                  </div>
                </div>
              </div>

              {isDone ? (
                <span className="text-xs font-bold text-emerald-600 shrink-0">Done</span>
              ) : task.actionModal ? (
                <button
                  type="button"
                  onClick={() => {
                    onNavigateModal(task.actionModal!);
                    onTriggerHaptic(8);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors"
                >
                  {task.actionLabel || 'Go'}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
