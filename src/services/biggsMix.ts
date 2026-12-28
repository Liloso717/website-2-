/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MIX_CHANNEL, type Cable99Channel } from './cable99';

interface MixVideo {
  id: string;
  title: string;
  short: boolean;
}

/** His most watched Shorts, to begin on before his newest have been looked up, or if they can't be */
const STARTERS: MixVideo[] = [
  ['5cTlTC1-wsk', 'NBA fan blocks shot'],
  ['rLyvJwM7Vz4', 'At the chiropractor'],
  ['GxD6tp3Ose4', 'Knicks parade'],
  ['IiPWh5ZJ61Q', 'Ambulance driver'],
  ['EbsLwfvDDJk', 'Talk show host'],
  ['zpdADIYhJJs', 'World Cup fans'],
  ['dPu-7k6ERYY', 'NBA fan'],
  ['UbN2gRHMzqs', 'NBA 2K kicks'],
  ['h4PxwsVNdtc', 'Baseball fan'],
  ['yM02TYUlGjE', 'Football intercept'],
].map(([id, title]) => ({ id, title, short: true }));

/** Deals out his videos and Shorts in any order, going through all of them before one comes round again. */
export function createBiggsMix(): { next: () => Cable99Channel; load: () => void } {
  let all = STARTERS;
  let left: MixVideo[] = [];
  let last = '';
  let asked = false;

  const shuffle = () => {
    left = all.slice();
    for (let i = left.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [left[i], left[j]] = [left[j], left[i]];
    }
    // Not the same one twice running
    if (left.length > 1 && left[left.length - 1].id === last) left.unshift(left.pop()!);
  };

  return {
    next: () => {
      if (left.length === 0) shuffle();
      const { id, title, short } = left.pop()!;
      last = id;
      return { ...MIX_CHANNEL, yt: id, srcTitle: title, note: `${short ? 'Short' : 'Video'}: ${title}` };
    },
    load: () => {
      if (asked) return;
      asked = true;
      void fetch('/api/media-feed')
        .then((res) => (res.ok ? res.json() : null))
        .then((body: { youtube?: { videos?: { id?: unknown; title?: unknown; isShort?: unknown }[] } } | null) => {
          const found = (body?.youtube?.videos ?? []).flatMap(({ id, title, isShort }): MixVideo[] => {
            if (typeof id !== 'string' || !/^[\w-]{11}$/.test(id)) return [];
            const name = typeof title === 'string' ? title.replace(/#\S+/g, '').replace(/\s+/g, ' ').trim() : '';
            if (/live with restream|\bwas live\b/i.test(name)) return []; // his streams have their own channel
            return [{ id, title: name || 'Mrbiggs717o', short: isShort === true }];
          });
          if (found.length === 0) return;
          const known = new Set(found.map((video) => video.id));
          all = [...found, ...STARTERS.filter((video) => !known.has(video.id))];
          shuffle();
        })
        .catch(() => {
          asked = false;
        });
    },
  };
}
