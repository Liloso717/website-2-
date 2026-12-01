import {
  Check,
  Disc3,
  Link2,
  StickyNote,
} from 'lucide-react';
import type { ListenerProfile, WallNote, WallPinType } from '../../types';
import { TOY_TONE_OPTIONS } from '../../services/community';
import type { ToyTone } from '../ToyIconPlate';
import { NOTE_CARD_ACCENTS } from './wallData';
import { formatRelativeTime, renderTextWithMentions, applyMentionSuggestion } from './wallText';
import { MemberAvatar } from './MemberAvatar';
import type { Dispatch, SetStateAction, FormEvent } from 'react';

export interface NotesSectionProps {
  attachTrackTag: boolean;
  currentTrackTitle: string;
  handlePinNote: (e: FormEvent) => Promise<void>;
  listenerProfile: ListenerProfile | null;
  noteDraft: string;
  noteMediaUrl: string;
  noteMentionSuggestions: string[];
  notePinType: WallPinType;
  noteTone: ToyTone;
  onNavigateModal: (modalName: "media" | "profile" | "games" | "club" | "analytics" | "calendar" | "Lookbook" | "shop" | "music" | "ad-slots" | "sponsorships" | "brand collabs" | "tour" | "bio" | "Get in touch" | "newsletter" | "member" | "inbox" | "talent") => void;
  onTriggerHaptic: (pattern?: number | number[] | undefined) => void;
  resolveAvatarUrl: (profileId?: string | undefined, handle?: string | undefined) => string | undefined;
  sendingNote: boolean;
  setAttachTrackTag: Dispatch<SetStateAction<boolean>>;
  setNoteDraft: Dispatch<SetStateAction<string>>;
  setNoteMediaUrl: Dispatch<SetStateAction<string>>;
  setNotePinType: Dispatch<SetStateAction<WallPinType>>;
  setNoteTone: Dispatch<SetStateAction<ToyTone>>;
  wallNotes: WallNote[];
}

export function NotesSection({
  attachTrackTag,
  currentTrackTitle,
  handlePinNote,
  listenerProfile,
  noteDraft,
  noteMediaUrl,
  noteMentionSuggestions,
  notePinType,
  noteTone,
  onNavigateModal,
  onTriggerHaptic,
  resolveAvatarUrl,
  sendingNote,
  setAttachTrackTag,
  setNoteDraft,
  setNoteMediaUrl,
  setNotePinType,
  setNoteTone,
  wallNotes,
}: NotesSectionProps) {
  return (
    <div className="space-y-4">
      <form
        onSubmit={handlePinNote}
        className="rounded-[24px] bg-white/92 border border-white p-4 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.14)] space-y-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3
              className="text-base font-bold text-slate-900"
              style={{ fontFamily: 'var(--font-heading)' }}
            >
              Pin a Note to the Wall
            </h3>
            <p className="text-xs text-slate-500">
              Shoutouts, clip drops &amp; track moments · +60 Club Points
            </p>
          </div>

          {/* Bubble Color Swatches */}
          <div className="flex items-center gap-1.5">
            {TOY_TONE_OPTIONS.map((opt) => {
              const accent = NOTE_CARD_ACCENTS[opt.tone];
              return (
                <button
                  key={opt.tone}
                  type="button"
                  title={`${opt.label} bubble`}
                  onClick={() => {
                    setNoteTone(opt.tone);
                    onTriggerHaptic(6);
                  }}
                  className={`w-6 h-6 rounded-full bg-gradient-to-br ${accent.swatch} border border-white shadow-sm cursor-pointer flex items-center justify-center transition-transform ${
                    noteTone === opt.tone
                      ? 'ring-2 ring-[#007AFF] ring-offset-1 scale-110'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  {noteTone === opt.tone && (
                    <Check
                      className={`w-3 h-3 ${
                        opt.tone === 'tan' || opt.tone === 'sand'
                          ? 'text-slate-900'
                          : 'text-white'
                      }`}
                      strokeWidth={2.8}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {listenerProfile ? (
          <>
            {/* Liquid Glass Pin Category Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'note', label: 'Wall Note' },
                  { id: 'clip', label: 'TikTok / YT Clip' },
                  { id: 'battle', label: 'Battle Moment' },
                  { id: 'fan_art', label: 'Fan Art' },
                ] as const
              ).map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => {
                    setNotePinType(pt.id);
                    onTriggerHaptic(6);
                  }}
                  className={`lg-pill px-3.5 py-1.5 min-h-[38px] text-xs font-semibold cursor-pointer whitespace-nowrap ${
                    notePinType === pt.id ? 'lg-sunset' : 'lg-silver'
                  }`}
                >
                  {pt.label}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              maxLength={280}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write a note, shoutout, clip caption, or @handle mention..."
              className="w-full rounded-2xl border border-slate-200 bg-[#F7F9FC] px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF] focus:bg-white resize-none transition-colors"
            />

            {noteMentionSuggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Tag:</span>
                {noteMentionSuggestions.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setNoteDraft((prev) => applyMentionSuggestion(prev, h))}
                    className="lg-pill lg-silver px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    {h}
                  </button>
                ))}
              </div>
            )}

            <input
              type="url"
              maxLength={300}
              value={noteMediaUrl}
              onChange={(e) => setNoteMediaUrl(e.target.value)}
              placeholder="Optional TikTok / YouTube / X link (https://...)"
              className="w-full rounded-full border border-slate-200 bg-[#F7F9FC] px-4 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#007AFF] focus:bg-white transition-colors"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {/* Authentic Liquid Glass Switch from IMG_3664.jpeg */}
              <button
                type="button"
                role="switch"
                aria-checked={attachTrackTag}
                onClick={() => {
                  setAttachTrackTag((prev) => !prev);
                  onTriggerHaptic(6);
                }}
                className="inline-flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer min-h-[36px]"
              >
                <span className="lg-switch-track" data-checked={attachTrackTag ? 'true' : 'false'}>
                  <span className="lg-switch-thumb" />
                </span>
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Disc3 className="w-3.5 h-3.5 text-[#007AFF] shrink-0" />
                  <span className="truncate max-w-[200px]">
                    Tag: {currentTrackTitle}
                  </span>
                </span>
              </button>

              <button
                type="submit"
                disabled={sendingNote || !noteDraft.trim()}
                className="lg-pill lg-obsidian pl-2.5 pr-4 py-2 min-h-[42px] text-xs font-semibold cursor-pointer disabled:opacity-45 gap-2 whitespace-nowrap"
              >
                <span className="lg-icon-lens w-6 h-6">
                  <StickyNote className="w-3.5 h-3.5 text-amber-200" strokeWidth={2.2} />
                </span>
                <span>{sendingNote ? 'Pinning...' : 'Pin to Wall'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="p-3.5 rounded-2xl bg-[#F2F5FB] text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
            <span>Create a User Profile to pin notes on the wall.</span>
            <button
              type="button"
              onClick={() => onNavigateModal('profile')}
              className="px-3 py-1.5 rounded-xl bg-[#2563EB] text-white font-bold cursor-pointer shrink-0"
            >
              Open User Profile
            </button>
          </div>
        )}
      </form>

      {wallNotes.length === 0 ? (
        <div className="rounded-[24px] bg-white/90 border border-white p-8 text-center text-xs text-slate-500">
          No wall notes yet — pin the first one above.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {wallNotes.map((item) => {
            const style = NOTE_CARD_ACCENTS[item.noteTone] || NOTE_CARD_ACCENTS.teal;
            const isDarkBubble = item.noteTone !== 'tan' && item.noteTone !== 'sand';
            return (
              <div
                key={item.id}
                className={`rounded-[22px] rounded-bl-[6px] border p-4 shadow-sm flex flex-col justify-between gap-2.5 text-left ${style.surface}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MemberAvatar
                      name={item.authorName}
                      avatarDataUrl={resolveAvatarUrl(item.profileId, item.authorHandle)}
                      tone="blue"
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className={`text-xs font-bold truncate ${style.ink}`}>
                        {item.authorName}
                      </div>
                      <div className={`text-[10px] truncate ${style.sub}`}>
                        {item.authorHandle} · {formatRelativeTime(item.createdAt)}
                      </div>
                    </div>
                  </div>
                  {item.pinType && item.pinType !== 'note' && (
                    <span
                      className={`text-[10px] font-semibold capitalize shrink-0 ${style.sub}`}
                    >
                      {item.pinType.replace('_', ' ')}
                    </span>
                  )}
                </div>

                <p className={`text-[13px] leading-relaxed font-medium break-words ${style.ink}`}>
                  {renderTextWithMentions(item.note, isDarkBubble)}
                </p>

                {item.mediaUrl && (
                  <a
                    href={item.mediaUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={`text-[11px] underline inline-flex items-center gap-1 truncate ${style.sub} hover:opacity-100`}
                  >
                    <Link2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.mediaUrl}</span>
                  </a>
                )}

                {item.trackTag && (
                  <div className={`text-[11px] inline-flex items-center gap-1.5 truncate ${style.sub}`}>
                    <Disc3 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{item.trackTag}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
