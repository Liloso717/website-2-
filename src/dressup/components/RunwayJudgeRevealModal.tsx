import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookmarkPlus,
  Check,
  Flame,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { RunwayReportCard } from '../utils/runwayReportCard';
import { soundEngine } from '../utils/sound';

interface RunwayJudgeRevealModalProps {
  report: RunwayReportCard | null;
  onClose: () => void;
  onSaveLook: () => void;
  onShareFit: () => void;
}

/**
 * Standalone Runway Report Card modal.
 * Sequentially flips 3 Judge Score Paddles (Mr. Biggs, Velvet V, DJ 615), then reveals
 * the overall fit grade, 1–5 star rating, fit checklist, and score breakdown.
 */
export const RunwayJudgeRevealModal: React.FC<RunwayJudgeRevealModalProps> = ({
  report,
  onClose,
  onSaveLook,
  onShareFit,
}) => {
  const [revealedCount, setRevealedCount] = useState(0);
  const [showFinal, setShowFinal] = useState(false);

  useEffect(() => {
    if (!report) {
      setRevealedCount(0);
      setShowFinal(false);
      return;
    }

    setRevealedCount(0);
    setShowFinal(false);

    const timers: number[] = [];
    report.judges.forEach((_, idx) => {
      timers.push(
        window.setTimeout(() => {
          setRevealedCount(idx + 1);
          soundEngine.playJudgeReveal(idx);
        }, 220 + idx * 360)
      );
    });

    timers.push(
      window.setTimeout(() => {
        setShowFinal(true);
        soundEngine.playVictoryFanfare(report.isHighScore);
      }, 220 + report.judges.length * 360 + 220)
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [report]);

  if (!report) return null;

  const gradeColors: Record<RunwayReportCard['grade'], string> = {
    'S+': 'bg-gradient-to-br from-[#FFD23F] via-[#FFA93A] to-[#FF6B57] text-[#1B1815]',
    S: 'bg-[#FFD23F] text-[#1B1815]',
    A: 'bg-[#34C786] text-[#1B1815]',
    B: 'bg-[#5EA2FF] text-[#1B1815]',
    C: 'bg-[#E7DEC8] text-[#1B1815]',
  };

  return (
    <AnimatePresence>
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Runway Report Card"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={showFinal ? onClose : undefined}
        className="fixed inset-0 z-[125] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[600px] max-h-[90dvh] rounded-3xl bg-[#FAF3E1] border-2 border-[#1B1815] shadow-[0_28px_72px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden text-[#1B1815]"
        >
          {/* Header */}
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 bg-[#1B1815] text-white flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-[0.16em] text-[#FFD23F]">
                Runway Report Card · 3-Judge Panel
              </div>
              <h2 className="font-display font-black text-base sm:text-xl truncate">
                {report.fitTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close runway report card"
              className="w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 sm:p-5 flex-1 min-h-0 overflow-y-auto sims4-scroll space-y-3.5">
            {/* 3 Judge Score Paddles */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {report.judges.map((judge, idx) => {
                const visible = idx < revealedCount;
                return (
                  <motion.div
                    key={judge.id}
                    initial={{ opacity: 0.25, rotateY: -70, scale: 0.9 }}
                    animate={
                      visible
                        ? { opacity: 1, rotateY: 0, scale: 1 }
                        : { opacity: 0.25, rotateY: -70, scale: 0.9 }
                    }
                    transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                    className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1B1815] p-3 shadow-[2px_3px_0_#1B1815] flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-8 h-8 rounded-xl text-white font-display font-black text-xs flex items-center justify-center shrink-0"
                          style={{ backgroundColor: judge.avatarBg }}
                        >
                          {judge.initials}
                        </span>
                        <div className="min-w-0 leading-tight">
                          <div className="text-xs font-extrabold truncate">{judge.name}</div>
                          <div className="text-[10px] text-[#6D5F4D] truncate">{judge.role}</div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[#1B1815] text-[#FFD23F] font-mono-tabular font-black text-sm shrink-0">
                        {visible ? judge.score.toFixed(1) : '—'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#4B4135] leading-snug">
                      {visible ? `“${judge.comment}”` : 'Scoring your fit…'}
                    </p>
                  </motion.div>
                );
              })}
            </div>

            {/* Final Grade Stamp, Stars & Report Breakdown */}
            <AnimatePresence>
              {showFinal && (
                <motion.div
                  initial={{ opacity: 0, y: 12, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                  className="space-y-3"
                >
                  {/* Big Score Banner */}
                  <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#1B1815] p-3.5 sm:p-4 shadow-[3px_4px_0_#1B1815] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <motion.div
                        initial={{ scale: 0.4, rotate: -14 }}
                        animate={{ scale: 1, rotate: -4 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 18 }}
                        className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 border-[#1B1815] shadow-[2px_3px_0_#1B1815] flex flex-col items-center justify-center shrink-0 ${gradeColors[report.grade]}`}
                      >
                        <span className="font-display font-black text-2xl sm:text-3xl leading-none">
                          {report.grade}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-wider mt-0.5">
                          Grade
                        </span>
                      </motion.div>

                      <div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((starIdx) => {
                            const lit = starIdx <= report.stars;
                            return (
                              <motion.span
                                key={starIdx}
                                initial={{ scale: 0.3, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ delay: starIdx * 0.06, type: 'spring', stiffness: 450, damping: 20 }}
                              >
                                <Star
                                  className={`w-5 h-5 ${
                                    lit
                                      ? 'fill-[#FFD23F] text-[#D97706]'
                                      : 'text-[#D6CCBA]'
                                  }`}
                                />
                              </motion.span>
                            );
                          })}
                        </div>
                        <div className="mt-1 flex items-baseline gap-2">
                          <span className="font-display font-black text-2xl sm:text-3xl tabular-nums text-[#1B1815]">
                            {report.totalScore}
                          </span>
                          <span className="text-xs font-bold text-[#6D5F4D]">/ 100 pts</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              report.isHighScore
                                ? 'bg-[#E6FFF1] text-[#065F46]'
                                : 'bg-[#FAF3E1] text-[#6D5F4D]'
                            }`}
                          >
                            {report.verdictLabel}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Live Drip & Aura Pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-xl bg-[#1B1815] text-[#FFD23F] border border-[#1B1815] font-mono-tabular font-black text-xs inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-[#FF6B57]" />
                        Drip {report.dripScore}
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-[#0D2F8A] text-[#8CF7BE] border border-[#1B1815] font-mono-tabular font-black text-xs inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        Aura {report.auraScore}
                      </span>
                    </div>
                  </div>

                  {/* Detected Set Synergies */}
                  {report.synergies.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {report.synergies.map((syn) => (
                        <span
                          key={syn.id}
                          className="px-2.5 py-1 rounded-full bg-[#FFFDF7] border border-[#1B1815]/25 text-[11px] font-extrabold text-[#1B1815] inline-flex items-center gap-1.5"
                        >
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: syn.accentHex }}
                          />
                          <span>{syn.name}</span>
                          <span className="font-mono-tabular text-[#15803D]">+{syn.bonus}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Fit Checklist & Score Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="rounded-2xl bg-[#FFFDF7] border border-[#1B1815]/15 p-3 space-y-1.5">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#6D5F4D]">
                        Fit Checklist
                      </div>
                      {report.checks.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between gap-2 text-xs font-bold"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                c.met ? 'bg-[#34C786] text-white' : 'bg-[#E7DEC8] text-[#6D5F4D]'
                              }`}
                            >
                              {c.met ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : <X className="w-2.5 h-2.5" />}
                            </span>
                            <span className={c.met ? 'text-[#1B1815]' : 'text-[#6D5F4D]'}>
                              {c.label}
                            </span>
                          </span>
                          <span className="font-mono-tabular text-[11px] font-bold text-[#6D5F4D] shrink-0">
                            {c.detail}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-2xl bg-[#FFFDF7] border border-[#1B1815]/15 p-3 space-y-1.5">
                      <div className="text-[11px] font-black uppercase tracking-wider text-[#6D5F4D]">
                        Score Breakdown
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span>Silhouette &amp; Layers</span>
                        <span className="font-mono-tabular">+{report.breakdown.silhouettePoints}</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span>Drip &amp; Tailoring</span>
                        <span className="font-mono-tabular">+{report.breakdown.dripPoints}</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span>Aura &amp; Accessories</span>
                        <span className="font-mono-tabular">+{report.breakdown.auraPoints}</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold">
                        <span>Stage, Pose &amp; Synergies</span>
                        <span className="font-mono-tabular text-[#0D2F8A]">
                          +{report.breakdown.polishPoints}
                        </span>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Action Footer */}
          <div className="px-4 py-3 bg-[#F4EEE0] border-t border-[#1B1815]/12 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onSaveLook}
                className="h-9 px-3 rounded-full bg-white hover:bg-[#FAF3E1] border border-[#1B1815]/25 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-[#0D2F8A]" />
                <span>Save Look</span>
              </button>
              <button
                type="button"
                onClick={onShareFit}
                className="h-9 px-3 rounded-full bg-white hover:bg-[#FAF3E1] border border-[#1B1815]/25 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#0D2F8A]" />
                <span>Share</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-full bg-[#34C786] hover:bg-[#23B574] text-[#1B1815] border-2 border-[#1B1815] shadow-[2px_2px_0_#1B1815] font-display font-black text-xs inline-flex items-center gap-1.5 cursor-pointer active:translate-y-0.5"
            >
              <span>Keep Styling</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
