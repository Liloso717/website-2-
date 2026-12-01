import React from 'react';

export function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'WC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function renderTextWithMentions(text: string, onBlueOrDark = false) {
  const parts = text.split(/(@[a-zA-Z0-9._-]+)/g);
  return parts.map((part, idx) => {
    if (/^@[a-zA-Z0-9._-]+$/.test(part)) {
      return (
        <span
          key={idx}
          className={`font-semibold px-1 rounded-md ${
            onBlueOrDark
              ? 'bg-white/22 text-white underline decoration-white/60 underline-offset-2'
              : 'bg-[#007AFF]/12 text-[#0066DD]'
          }`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function getMentionSuggestions(draft: string, allHandles: string[]): string[] {
  const match = draft.match(/@([a-zA-Z0-9._-]{0,20})$/);
  if (!match) return [];
  const q = match[1].toLowerCase();
  const base = Array.from(new Set(['@biggs717o', '@thewclubbiggs', ...allHandles]));
  return base.filter((h) => h.toLowerCase().includes(q)).slice(0, 6);
}

export function applyMentionSuggestion(draft: string, chosenHandle: string): string {
  const normalized = chosenHandle.startsWith('@') ? chosenHandle : `@${chosenHandle}`;
  return draft.replace(/@([a-zA-Z0-9._-]{0,20})$/, `${normalized} `);
}
