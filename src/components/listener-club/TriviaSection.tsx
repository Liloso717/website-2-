import type { FlashCardItem, GuessSongChallenge, TriviaQuestion } from '../../types';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import type { ListenerProfile } from '../../types';
import { FLASHCARD_ITEMS, GUESS_SONG_CHALLENGES, TRIVIA_QUESTIONS } from '../../services/community';
import type { Dispatch, SetStateAction } from 'react';

export interface TriviaSectionProps {
  currentFlashcard: FlashCardItem;
  currentGuess: GuessSongChallenge;
  currentQuestion: TriviaQuestion;
  flashcardBusy: boolean;
  flashcardFlipped: boolean;
  flashcardIndex: number;
  guessFeedback: "correct" | "wrong" | null;
  guessIdx: number;
  guessPlaying: boolean;
  guessSelected: string | null;
  handleClaimFlashcard: () => Promise<void>;
  handleNextGuess: () => void;
  handleNextQuestion: () => void;
  handlePlayGuessPreview: () => void;
  handlePrevQuestion: () => void;
  handleSelectGuessOption: (optTitle: string) => Promise<void>;
  handleSelectQuizOption: (optIdx: number) => Promise<void>;
  isCurrentCardStudied: boolean;
  isCurrentGuessMastered: boolean;
  isCurrentQuestionMastered: boolean;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  profile: ListenerProfile | null;
  quizFeedback: "correct" | "wrong" | null;
  quizIndex: number;
  quizPoints: number;
  selectedOptionIdx: number | null;
  setFlashcardFlipped: Dispatch<SetStateAction<boolean>>;
  setFlashcardIndex: Dispatch<SetStateAction<number>>;
  setTriviaMode: Dispatch<SetStateAction<"quiz" | "guess_song" | "flashcards">>;
  triviaMode: "quiz" | "guess_song" | "flashcards";
}

export function TriviaSection({
  currentFlashcard,
  currentGuess,
  currentQuestion,
  flashcardBusy,
  flashcardFlipped,
  flashcardIndex,
  guessFeedback,
  guessIdx,
  guessPlaying,
  guessSelected,
  handleClaimFlashcard,
  handleNextGuess,
  handleNextQuestion,
  handlePlayGuessPreview,
  handlePrevQuestion,
  handleSelectGuessOption,
  handleSelectQuizOption,
  isCurrentCardStudied,
  isCurrentGuessMastered,
  isCurrentQuestionMastered,
  onTriggerHaptic,
  profile,
  quizFeedback,
  quizIndex,
  quizPoints,
  selectedOptionIdx,
  setFlashcardFlipped,
  setFlashcardIndex,
  setTriviaMode,
  triviaMode,
}: TriviaSectionProps) {
  return (
    <section id="profile-section-trivia" className="space-y-3.5 animate-fadeIn text-[#0F172A]">
      {/* Compact Top Bar: Mode Segmented Control + Score */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-200/75 border border-slate-200">
          {(
            [
              { id: 'quiz', label: 'Quiz' },
              { id: 'guess_song', label: 'Guess Song' },
              { id: 'flashcards', label: 'Cards' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => {
                setTriviaMode(mode.id);
                onTriggerHaptic(8);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all whitespace-nowrap ${
                triviaMode === mode.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="text-xs font-bold text-slate-600 tabular-nums">
          {quizPoints.toLocaleString()} Trivia Pts
        </div>
      </div>

      {triviaMode === 'guess_song' ? (
        <div className="rounded-[24px] bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 tabular-nums">
              Song {guessIdx + 1} of {GUESS_SONG_CHALLENGES.length} · +{currentGuess.xpValue} Pts
              {isCurrentGuessMastered ? ' · Done' : ''}
            </div>
            {currentGuess.audioPreviewUrl && (
              <button
                type="button"
                onClick={handlePlayGuessPreview}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                  guessPlaying
                    ? 'bg-amber-500 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{guessPlaying ? 'Pause Clip' : 'Play Clip'}</span>
              </button>
            )}
          </div>

          <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
            {currentGuess.clue}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {currentGuess.options.map((optTitle) => {
              const isSelected = guessSelected === optTitle;
              const isCorrect = optTitle === currentGuess.correctTitle;
              let style =
                'bg-slate-50 hover:bg-blue-50/70 border-slate-200 text-slate-900';
              if (guessFeedback !== null) {
                if (isCorrect) style = 'bg-emerald-50 border-emerald-400 text-emerald-900';
                else if (isSelected) style = 'bg-rose-50 border-rose-300 text-rose-900';
                else style = 'bg-slate-50/60 border-slate-100 text-slate-400';
              }
              return (
                <button
                  key={optTitle}
                  type="button"
                  disabled={guessFeedback !== null}
                  onClick={() => handleSelectGuessOption(optTitle)}
                  className={`px-4 py-3 rounded-2xl border text-left text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-between gap-2 transition-colors disabled:cursor-default ${style}`}
                >
                  <span className="truncate">{optTitle}</span>
                  {guessFeedback !== null && isCorrect && (
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={2.6} />
                  )}
                </button>
              );
            })}
          </div>

          {guessFeedback !== null && (
            <div className="rounded-2xl px-3.5 py-2.5 bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800 truncate">
                {guessFeedback === 'correct'
                  ? `Correct · +${currentGuess.xpValue} Pts`
                  : `Answer: ${currentGuess.correctTitle}`}
              </span>
              <button
                type="button"
                onClick={handleNextGuess}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
              >
                <span>Next</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      ) : triviaMode === 'quiz' ? (
        <div className="rounded-[24px] bg-white border border-slate-200/80 p-4 sm:p-5 space-y-4 shadow-[0_8px_24px_rgba(15,23,42,0.05)]">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-500 tabular-nums">
              Question {quizIndex + 1} of {TRIVIA_QUESTIONS.length} · +{currentQuestion.xpValue} Pts
              {isCurrentQuestionMastered ? ' · Done' : ''}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevQuestion}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                aria-label="Previous question"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNextQuestion}
                className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                aria-label="Next question"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <h3
            className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            {currentQuestion.question}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOptionIdx === idx;
              const isCorrectOpt = idx === currentQuestion.correctIndex;
              let style =
                'bg-slate-50 hover:bg-blue-50/70 border-slate-200 text-slate-900';
              if (quizFeedback !== null) {
                if (isCorrectOpt) style = 'bg-emerald-50 border-emerald-400 text-emerald-900';
                else if (isSelected) style = 'bg-rose-50 border-rose-300 text-rose-900';
                else style = 'bg-slate-50/60 border-slate-100 text-slate-400';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={quizFeedback !== null}
                  onClick={() => handleSelectQuizOption(idx)}
                  className={`px-4 py-3 rounded-2xl border text-left text-xs sm:text-sm font-bold cursor-pointer flex items-center justify-between gap-2 transition-colors disabled:cursor-default ${style}`}
                >
                  <span className="leading-snug">{opt}</span>
                  {quizFeedback !== null && isCorrectOpt && (
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={2.6} />
                  )}
                </button>
              );
            })}
          </div>

          {quizFeedback !== null && (
            <div className="rounded-2xl px-3.5 py-2.5 bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs animate-fadeIn">
              <div className="min-w-0">
                <span className="font-bold text-slate-900">
                  {quizFeedback === 'correct'
                    ? `Correct · +${currentQuestion.xpValue} Pts`
                    : `Answer: ${currentQuestion.options[currentQuestion.correctIndex]}`}
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                  {currentQuestion.fact}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNextQuestion}
                className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1 shrink-0"
              >
                <span>Next</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* CLEAN SINGLE FLASHCARD FLIP */
        <div className="space-y-3">
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              setFlashcardFlipped((prev) => !prev);
              onTriggerHaptic(8);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFlashcardFlipped((prev) => !prev);
              }
            }}
            className={`rounded-[24px] border p-5 sm:p-6 min-h-[190px] flex flex-col justify-between gap-4 cursor-pointer transition-all shadow-[0_8px_24px_rgba(15,23,42,0.06)] ${
              flashcardFlipped
                ? 'bg-gradient-to-br from-[#2563EB] to-[#1E3A8A] border-blue-400/50 text-white'
                : 'bg-white border-slate-200/80 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold opacity-75 tabular-nums">
              <span>
                Card {flashcardIndex + 1} / {FLASHCARD_ITEMS.length} · {currentFlashcard.category}
              </span>
              <span className="inline-flex items-center gap-1">
                <RotateCcw className="w-3.5 h-3.5" />
                Tap to flip
              </span>
            </div>

            <div
              className="text-base sm:text-xl font-extrabold leading-snug"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              {flashcardFlipped ? currentFlashcard.backAnswer : currentFlashcard.frontPrompt}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-current/10">
              <span className="text-xs font-semibold opacity-75">
                +{currentFlashcard.xpValue} Trivia Pts
              </span>
              {flashcardFlipped && !isCurrentCardStudied && (
                <button
                  type="button"
                  disabled={!profile || flashcardBusy}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClaimFlashcard();
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {!profile ? 'Set Profile First' : `Claim +${currentFlashcard.xpValue}`}
                </button>
              )}
              {flashcardFlipped && isCurrentCardStudied && (
                <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  Claimed
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setFlashcardFlipped(false);
                setFlashcardIndex(
                  (prev) => (prev - 1 + FLASHCARD_ITEMS.length) % FLASHCARD_ITEMS.length
                );
                onTriggerHaptic(6);
              }}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFlashcardFlipped(false);
                setFlashcardIndex((prev) => (prev + 1) % FLASHCARD_ITEMS.length);
                onTriggerHaptic(6);
              }}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
