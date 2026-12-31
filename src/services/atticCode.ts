/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Secret attic code gate. The code itself is never written in plain
 * text: entry is checked against a hash, and the VIP hub decodes the
 * obfuscated bytes only for an active VIP member. (Client-side gate —
 * a fun secret for members, not account security.)
 */
const ATTIC_CODE_HASH = 'a368948b';
const ATTIC_CODE_BYTES = [106, 92, 77, 186];
export const ATTIC_UNLOCK_KEY = 'thewclubbiggs_attic_unlocked_v1';

function hashAtticCode(code: string): string {
  let h = 2166136261;
  for (const ch of `wclub-attic:${code}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function verifyAtticCode(code: string): boolean {
  return /^\d{4}$/.test(code) && hashAtticCode(code) === ATTIC_CODE_HASH;
}

/** Only call for an active VIP member (MemberHubModal gates this). */
export function revealAtticCodeForVip(): string {
  return ATTIC_CODE_BYTES.map((b, i) => String.fromCharCode(b ^ (0x5a + i * 17))).join('');
}

export function atticUnlockedThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(ATTIC_UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberAtticUnlock(): void {
  try {
    window.sessionStorage.setItem(ATTIC_UNLOCK_KEY, '1');
  } catch {
    // Private mode: the code pad just asks again next time.
  }
}
