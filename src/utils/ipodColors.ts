/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useSyncExternalStore } from 'react';

export interface IpodColorTheme {
  id: string;
  name: string;
  swatchBg: string;
  shellBg: string;
  shellBorder: string;
  shellTopHighlight: string;
  wheelBg: string;
  wheelBorder: string;
  wheelIconColor: string;
  centerBg: string;
  centerBorder: string;
  accentHex: string;
}

export const IPOD_COLOR_THEMES: IpodColorTheme[] = [
  {
    id: 'silver',
    name: 'Classic Silver',
    swatchBg: 'linear-gradient(145deg, #F3F5F8 0%, #C6CCD4 100%)',
    shellBg: 'linear-gradient(168deg, #F2F4F7 0%, #D9DEE6 48%, #BCC3CE 100%)',
    shellBorder: 'rgba(255, 255, 255, 0.72)',
    shellTopHighlight: 'rgba(255, 255, 255, 0.85)',
    wheelBg: 'linear-gradient(160deg, #FFFFFF 0%, #ECEFF4 100%)',
    wheelBorder: 'rgba(148, 163, 184, 0.55)',
    wheelIconColor: '#475569',
    centerBg: 'linear-gradient(155deg, #E2E6EC 0%, #C4CBD6 100%)',
    centerBorder: 'rgba(148, 163, 184, 0.65)',
    accentHex: '#2563EB',
  },
  {
    id: 'black',
    name: 'Onyx Black',
    swatchBg: 'linear-gradient(145deg, #3F434C 0%, #111216 100%)',
    shellBg: 'linear-gradient(168deg, #32363E 0%, #1C1E24 48%, #101115 100%)',
    shellBorder: 'rgba(255, 255, 255, 0.16)',
    shellTopHighlight: 'rgba(255, 255, 255, 0.22)',
    wheelBg: 'linear-gradient(160deg, #272A31 0%, #17191E 100%)',
    wheelBorder: 'rgba(255, 255, 255, 0.12)',
    wheelIconColor: '#E2E8F0',
    centerBg: 'linear-gradient(155deg, #2D3139 0%, #16181D 100%)',
    centerBorder: 'rgba(255, 255, 255, 0.14)',
    accentHex: '#F59E0B',
  },
  {
    id: 'gold',
    name: 'Club Gold',
    swatchBg: 'linear-gradient(145deg, #F7DF94 0%, #A97D22 100%)',
    shellBg: 'linear-gradient(168deg, #F4DC96 0%, #D4AC4E 50%, #9E741E 100%)',
    shellBorder: 'rgba(255, 244, 204, 0.58)',
    shellTopHighlight: 'rgba(255, 248, 220, 0.72)',
    wheelBg: 'linear-gradient(160deg, #FDF9EE 0%, #EEE3C6 100%)',
    wheelBorder: 'rgba(146, 108, 32, 0.38)',
    wheelIconColor: '#5B400E',
    centerBg: 'linear-gradient(155deg, #E8C76A 0%, #B38728 100%)',
    centerBorder: 'rgba(120, 86, 18, 0.45)',
    accentHex: '#D97706',
  },
  {
    id: 'lime',
    name: 'Lime Green',
    swatchBg: 'linear-gradient(145deg, #A3DF53 0%, #68AD21 100%)',
    shellBg: 'linear-gradient(168deg, #98D748 0%, #7CC12F 52%, #64A420 100%)',
    shellBorder: 'rgba(232, 255, 198, 0.52)',
    shellTopHighlight: 'rgba(244, 255, 224, 0.7)',
    wheelBg: 'linear-gradient(160deg, #FFFFFF 0%, #EDF3E7 100%)',
    wheelBorder: 'rgba(83, 138, 22, 0.32)',
    wheelIconColor: '#3F6A12',
    centerBg: 'linear-gradient(155deg, #8ED03D 0%, #6EB124 100%)',
    centerBorder: 'rgba(83, 138, 22, 0.4)',
    accentHex: '#65A30D',
  },
  {
    id: 'cobalt',
    name: 'Cobalt Blue',
    swatchBg: 'linear-gradient(145deg, #5CA0FF 0%, #1B48A8 100%)',
    shellBg: 'linear-gradient(168deg, #4E90F5 0%, #255EC9 50%, #163B8C 100%)',
    shellBorder: 'rgba(191, 219, 254, 0.48)',
    shellTopHighlight: 'rgba(219, 234, 254, 0.55)',
    wheelBg: 'linear-gradient(160deg, #F8FBFF 0%, #E2ECF9 100%)',
    wheelBorder: 'rgba(30, 64, 175, 0.35)',
    wheelIconColor: '#1E3A8A',
    centerBg: 'linear-gradient(155deg, #3B7BE3 0%, #1C47A6 100%)',
    centerBorder: 'rgba(191, 219, 254, 0.42)',
    accentHex: '#3B82F6',
  },
  {
    id: 'teal',
    name: 'Nashville Teal',
    swatchBg: 'linear-gradient(145deg, #3ED6CE 0%, #0D6B67 100%)',
    shellBg: 'linear-gradient(168deg, #32C5BE 0%, #138F89 50%, #0A5E5B 100%)',
    shellBorder: 'rgba(180, 245, 240, 0.44)',
    shellTopHighlight: 'rgba(204, 251, 247, 0.55)',
    wheelBg: 'linear-gradient(160deg, #F6FCFC 0%, #DFEFEF 100%)',
    wheelBorder: 'rgba(13, 107, 103, 0.35)',
    wheelIconColor: '#0E524F',
    centerBg: 'linear-gradient(155deg, #25B0A9 0%, #0D6C68 100%)',
    centerBorder: 'rgba(180, 245, 240, 0.38)',
    accentHex: '#14B8A6',
  },
  {
    id: 'orange',
    name: 'Sunset Orange',
    swatchBg: 'linear-gradient(145deg, #FF994D 0%, #B9430C 100%)',
    shellBg: 'linear-gradient(168deg, #FA8B3C 0%, #DE5B18 50%, #A63A09 100%)',
    shellBorder: 'rgba(255, 224, 194, 0.45)',
    shellTopHighlight: 'rgba(255, 235, 214, 0.55)',
    wheelBg: 'linear-gradient(160deg, #2A1D17 0%, #18100C 100%)',
    wheelBorder: 'rgba(255, 224, 194, 0.16)',
    wheelIconColor: '#FDE6D2',
    centerBg: 'linear-gradient(155deg, #EC6D24 0%, #B2400B 100%)',
    centerBorder: 'rgba(255, 214, 179, 0.32)',
    accentHex: '#EE6B20',
  },
  {
    id: 'crimson',
    name: 'Studio Red',
    swatchBg: 'linear-gradient(145deg, #F2525A 0%, #8C131A 100%)',
    shellBg: 'linear-gradient(168deg, #E6454D 0%, #BA1E26 50%, #7F1017 100%)',
    shellBorder: 'rgba(254, 202, 202, 0.42)',
    shellTopHighlight: 'rgba(254, 226, 226, 0.52)',
    wheelBg: 'linear-gradient(160deg, #221A1B 0%, #140F10 100%)',
    wheelBorder: 'rgba(255, 255, 255, 0.14)',
    wheelIconColor: '#F8FAFC',
    centerBg: 'linear-gradient(155deg, #CF2B33 0%, #8B1319 100%)',
    centerBorder: 'rgba(254, 202, 202, 0.34)',
    accentHex: '#EF4444',
  },
  {
    id: 'pink',
    name: 'Rose Pink',
    swatchBg: 'linear-gradient(145deg, #F9A2C2 0%, #AE3867 100%)',
    shellBg: 'linear-gradient(168deg, #F493B7 0%, #D9598A 50%, #A3315E 100%)',
    shellBorder: 'rgba(252, 231, 243, 0.5)',
    shellTopHighlight: 'rgba(253, 242, 248, 0.6)',
    wheelBg: 'linear-gradient(160deg, #FFF7FA 0%, #F2DFE8 100%)',
    wheelBorder: 'rgba(157, 23, 77, 0.28)',
    wheelIconColor: '#7A1B45',
    centerBg: 'linear-gradient(155deg, #E46B9A 0%, #AE3766 100%)',
    centerBorder: 'rgba(252, 231, 243, 0.45)',
    accentHex: '#EC4899',
  },
];

const IPOD_COLOR_STORAGE_KEY = 'thewclubbiggs_ipod_color_v1';
const find = (id: string | null): IpodColorTheme => IPOD_COLOR_THEMES.find((theme) => theme.id === id) ?? IPOD_COLOR_THEMES[0];

let now: IpodColorTheme | null = null;
const listeners = new Set<() => void>();

/** The iPod's colour, on the site and in Biggs's hand */
export const ipodColor = (): IpodColorTheme => {
  if (now) return now;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(IPOD_COLOR_STORAGE_KEY);
  } catch {
    // Private windows may not keep anything
  }
  now = find(saved);
  return now;
};

export function pickIpodColor(id: string): void {
  if (ipodColor().id === id) return;
  now = find(id);
  try {
    localStorage.setItem(IPOD_COLOR_STORAGE_KEY, now.id);
  } catch {
    // It still changes, for as long as the page is open
  }
  listeners.forEach((listener) => listener());
}

/** On to the next colour */
export function nextIpodColor(): void {
  pickIpodColor(IPOD_COLOR_THEMES[(IPOD_COLOR_THEMES.indexOf(ipodColor()) + 1) % IPOD_COLOR_THEMES.length].id);
}

/** The solid colours in one of those gradients, light end first */
export const gradientColors = (css: string): string[] => css.match(/#[0-9a-f]{6}/gi) ?? ['#D9DEE6'];

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useIpodColor = (): IpodColorTheme => useSyncExternalStore(subscribe, ipodColor, ipodColor);
