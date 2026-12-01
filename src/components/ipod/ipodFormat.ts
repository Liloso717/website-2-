
export function formatIpodTime(ms?: number): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatIpodPlays(plays?: number): string {
  if (!plays || !Number.isFinite(plays) || plays <= 0) return '0';
  if (plays >= 1_000_000) return `${(plays / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (plays >= 1_000) return `${(plays / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return plays.toLocaleString('en-US');
}
