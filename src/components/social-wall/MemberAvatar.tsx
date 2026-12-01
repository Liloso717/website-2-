import { AVATAR_GRADIENT_BY_TONE } from './wallData';
import { getInitials } from './wallText';

export function MemberAvatar({
  name,
  avatarDataUrl,
  tone = 'navy',
  size = 'sm',
}: {
  name: string;
  avatarDataUrl?: string;
  tone?: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const dim =
    size === 'xs'
      ? 'w-6 h-6 text-[9px]'
      : size === 'md'
      ? 'w-10 h-10 text-xs'
      : 'w-7 h-7 text-[10px]';
  const grad = AVATAR_GRADIENT_BY_TONE[tone] || 'from-blue-500 to-indigo-600';

  if (avatarDataUrl) {
    return (
      <img
        src={avatarDataUrl}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className={`${dim} rounded-full object-cover ring-2 ring-white shadow-xs shrink-0`}
      />
    );
  }

  return (
    <span
      className={`${dim} rounded-full bg-gradient-to-br ${grad} text-white font-bold inline-flex items-center justify-center ring-2 ring-white shadow-xs shrink-0 select-none`}
    >
      {getInitials(name)}
    </span>
  );
}
