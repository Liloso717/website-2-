/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ProfileSocialLinks,
  TalentMediaType,
  TalentPortfolioItem,
  TalentSocialPlatform,
} from '../types';
import { ToyTone } from '../components/ToyIconPlate';

export const ENDORSED_TALENT_STORAGE_KEY = 'biggs_endorsed_talent_items_v1';

/**
 * Strictly validates and normalizes user-supplied external URLs to http(s) only,
 * blocking javascript:, data:, vbscript:, and malformed schemes.
 */
export function sanitizeExternalHttpUrl(raw: string, maxLen = 300): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return '';
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return '';
    }
    return parsed.toString().slice(0, maxLen);
  } catch {
    return '';
  }
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  return Boolean(sanitizeExternalHttpUrl(url));
}

export function cleanSocialHandleInput(raw: string, maxLen = 48): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      const segments = u.pathname.split('/').filter(Boolean);
      const last = segments[0] || u.hostname;
      const cleaned = last.replace(/^@+/, '').replace(/[^a-zA-Z0-9._\-]/g, '');
      return cleaned ? `@${cleaned}`.slice(0, maxLen) : '';
    } catch {
      return '';
    }
  }
  const stripped = trimmed.replace(/\s+/g, '').replace(/^@+/, '').replace(/[^a-zA-Z0-9._\-]/g, '');
  return stripped ? `@${stripped}`.slice(0, maxLen) : '';
}

export function buildSocialProfileUrl(
  platform: TalentSocialPlatform,
  handleOrUrl: string
): string {
  const raw = (handleOrUrl || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw) || raw.includes('.com/') || raw.includes('.co/') || platform === 'website') {
    return sanitizeExternalHttpUrl(raw, 300);
  }
  const slug = raw.replace(/^@+/, '').replace(/[^a-zA-Z0-9._\-]/g, '').slice(0, 64);
  if (!slug) return '';
  switch (platform) {
    case 'instagram':
      return `https://www.instagram.com/${slug}`;
    case 'tiktok':
      return `https://www.tiktok.com/@${slug}`;
    case 'x':
      return `https://x.com/${slug}`;
    case 'youtube':
      return `https://www.youtube.com/@${slug}`;
    case 'soundcloud':
      return `https://soundcloud.com/${slug}`;
    default:
      return sanitizeExternalHttpUrl(raw, 300);
  }
}

export const SOCIAL_PLATFORM_LABELS: Record<TalentSocialPlatform, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  x: 'X',
  youtube: 'YouTube',
  soundcloud: 'SoundCloud',
  website: 'Portfolio',
};

export interface SocialLinkRow {
  key: TalentSocialPlatform;
  label: string;
  handle: string;
  url: string;
}

/** Turns a profile's social links into display rows (skips empty / invalid ones). */
export function buildSocialLinkRows(
  links: ProfileSocialLinks,
  fallbackInstagram?: string,
  options: { websiteLabel?: string; websiteMaxLen?: number } = {}
): SocialLinkRow[] {
  const rows: SocialLinkRow[] = [];
  const push = (key: TalentSocialPlatform, raw?: string) => {
    const val = (raw || '').trim();
    if (!val) return;
    const url = buildSocialProfileUrl(key, val);
    if (!url) return;
    rows.push({
      key,
      label:
        key === 'website' && options.websiteLabel ? options.websiteLabel : SOCIAL_PLATFORM_LABELS[key],
      handle:
        key === 'website'
          ? val.replace(/^https?:\/\//i, '').slice(0, options.websiteMaxLen ?? 28)
          : val,
      url,
    });
  };
  push('instagram', links.instagram || fallbackInstagram);
  push('tiktok', links.tiktok);
  push('x', links.x);
  push('youtube', links.youtube);
  push('website', links.website);
  return rows;
}

export function sanitizeSocialLinks(raw?: ProfileSocialLinks): ProfileSocialLinks {
  if (!raw || typeof raw !== 'object') return {};
  const out: ProfileSocialLinks = {};
  const ig = (raw.instagram || '').trim().slice(0, 120);
  const tt = (raw.tiktok || '').trim().slice(0, 120);
  const x = (raw.x || '').trim().slice(0, 120);
  const yt = (raw.youtube || '').trim().slice(0, 180);
  const web = sanitizeExternalHttpUrl(raw.website || '', 300);

  if (ig) out.instagram = ig;
  if (tt) out.tiktok = tt;
  if (x) out.x = x;
  if (yt) out.youtube = yt;
  if (web) out.website = web;
  return out;
}

/**
 * Parses a single free-form social handle or portfolio URL input into platform,
 * display handle, safe https URL, and optional proofUrl.
 */
export function parseSingleSocialInput(rawInput: string): {
  platform: TalentSocialPlatform;
  handle: string;
  socialUrl: string;
  proofUrl: string;
} {
  const raw = (rawInput || '').trim();
  if (!raw) {
    return { platform: 'instagram', handle: '', socialUrl: '', proofUrl: '' };
  }
  const lower = raw.toLowerCase();

  let platform: TalentSocialPlatform = 'instagram';
  if (lower.includes('tiktok.com') || lower.startsWith('tiktok:') || lower.startsWith('tt:')) {
    platform = 'tiktok';
  } else if (
    lower.includes('x.com') ||
    lower.includes('twitter.com') ||
    lower.startsWith('x:') ||
    lower.startsWith('twitter:')
  ) {
    platform = 'x';
  } else if (
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.startsWith('yt:') ||
    lower.startsWith('youtube:')
  ) {
    platform = 'youtube';
  } else if (lower.includes('soundcloud.com') || lower.startsWith('sc:')) {
    platform = 'soundcloud';
  } else if (lower.includes('instagram.com') || lower.startsWith('ig:') || lower.startsWith('instagram:')) {
    platform = 'instagram';
  } else if (/^https?:\/\//i.test(raw) || (raw.includes('.') && !raw.startsWith('@'))) {
    platform = 'website';
  }

  const strippedPrefix = raw.replace(/^(instagram|ig|tiktok|tt|twitter|x|youtube|yt|soundcloud|sc)\s*:\s*/i, '').trim();
  const isUrlLike = /^https?:\/\//i.test(strippedPrefix) || (strippedPrefix.includes('.') && !strippedPrefix.startsWith('@'));
  const safeUrl = isUrlLike
    ? sanitizeExternalHttpUrl(strippedPrefix, 300)
    : buildSocialProfileUrl(platform, strippedPrefix);

  const displayHandle =
    platform === 'website'
      ? (safeUrl ? safeUrl.replace(/^https?:\/\//i, '').slice(0, 48) : strippedPrefix.slice(0, 48))
      : cleanSocialHandleInput(strippedPrefix, 48) || strippedPrefix.slice(0, 48);

  return {
    platform,
    handle: displayHandle,
    socialUrl: safeUrl,
    proofUrl: isUrlLike ? safeUrl : '',
  };
}

/**
 * Parses one or more comma-separated handles/links from a single profile input
 * into the ProfileSocialLinks map + primary socialHandle.
 */
export function parseProfileSocialLinksInput(rawInput: string): {
  socialLinks: ProfileSocialLinks;
  socialHandle: string;
} {
  const tokens = (rawInput || '')
    .split(/[,\n]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 5);

  const links: ProfileSocialLinks = {};
  let primaryHandle = '';

  for (const token of tokens) {
    const parsed = parseSingleSocialInput(token);
    if (!parsed.handle && !parsed.socialUrl) continue;
    if (!primaryHandle && parsed.handle.startsWith('@')) {
      primaryHandle = parsed.handle.slice(0, 32);
    }
    if (parsed.platform === 'instagram' && !links.instagram) {
      links.instagram = parsed.handle || parsed.socialUrl;
    } else if (parsed.platform === 'tiktok' && !links.tiktok) {
      links.tiktok = parsed.handle || parsed.socialUrl;
    } else if (parsed.platform === 'x' && !links.x) {
      links.x = parsed.handle || parsed.socialUrl;
    } else if (parsed.platform === 'youtube' && !links.youtube) {
      links.youtube = parsed.handle || parsed.socialUrl;
    } else if (!links.website && parsed.socialUrl) {
      links.website = parsed.socialUrl;
    }
  }

  return {
    socialLinks: sanitizeSocialLinks(links),
    socialHandle: primaryHandle,
  };
}

export function formatProfileSocialLinksInput(
  links?: ProfileSocialLinks,
  fallbackHandle?: string
): string {
  const parts: string[] = [];
  if (links?.instagram) parts.push(links.instagram);
  if (links?.tiktok) parts.push(links.tiktok.startsWith('http') ? links.tiktok : `tiktok:${links.tiktok}`);
  if (links?.x) parts.push(links.x.startsWith('http') ? links.x : `x:${links.x}`);
  if (links?.youtube) parts.push(links.youtube.startsWith('http') ? links.youtube : `yt:${links.youtube}`);
  if (links?.website) parts.push(links.website);
  if (parts.length === 0 && fallbackHandle) parts.push(fallbackHandle);
  return parts.join(', ');
}

export function sanitizeSkillsList(skills?: string[]): string[] {
  if (!Array.isArray(skills)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const s of skills) {
    const val = String(s || '').trim().replace(/\s+/g, ' ').slice(0, 36);
    if (!val) continue;
    const key = val.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(val);
    if (clean.length >= 8) break;
  }
  return clean;
}

export function normalizeTalentCategory(raw?: string): string {
  return String(raw || '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 50);
}

/**
 * Compresses a portfolio work sample photo to <= 560px JPEG (under 105KB)
 * and releases the temporary canvas to prevent mobile WebKit memory spikes.
 */
export function compressPortfolioImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxDim = 560;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || 1) * scale));
        const h = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          canvas.width = 0;
          canvas.height = 0;
          reject(new Error('Canvas unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let quality = 0.78;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 108000 && quality > 0.35) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        // Release GPU backing buffer
        canvas.width = 0;
        canvas.height = 0;
        if (dataUrl.length > 114000) {
          reject(new Error('Image is too large even after compression. Try a smaller photo.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function loadEndorsedTalentIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ENDORSED_TALENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveEndorsedTalentIds(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(ENDORSED_TALENT_STORAGE_KEY, JSON.stringify(ids.slice(0, 200)));
  } catch {}
}

export function subscribeTalentPortfolioItems(
  onData: (items: TalentPortfolioItem[]) => void,
  onError?: (err: unknown) => void
) {
  const q = query(
    collection(db, 'talent_portfolio_items'),
    orderBy('createdAt', 'desc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: TalentPortfolioItem[] = snapshot.docs.map((d) => {
        const data = d.data() as TalentPortfolioItem;
        return {
          ...data,
          itemId: data.itemId || d.id,
          skills: Array.isArray(data.skills) ? data.skills : [],
          endorsements: typeof data.endorsements === 'number' ? data.endorsements : 0,
        };
      });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, 'talent_portfolio_items');
      } catch {}
    }
  );
}

export async function createTalentPortfolioItem(input: {
  profileId: string;
  creatorName: string;
  creatorHandle: string;
  avatarTone: ToyTone;
  avatarDataUrl?: string;
  city: string;
  talentCategory: string;
  skills?: string[];
  title: string;
  description: string;
  mediaType: TalentMediaType;
  previewImageDataUrl?: string;
  proofUrl?: string;
  socialPlatform: TalentSocialPlatform;
  socialHandle: string;
  socialUrl?: string;
  rateLabel?: string;
  availableForHire: boolean;
}): Promise<TalentPortfolioItem> {
  const itemId = `tp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const cleanTalent = normalizeTalentCategory(input.talentCategory) || 'Creative';
  const cleanSkills = sanitizeSkillsList(input.skills);
  const safeSkills = cleanSkills.length > 0 ? cleanSkills : [cleanTalent.slice(0, 36)];
  const safeProofUrl = sanitizeExternalHttpUrl(input.proofUrl || '', 300);
  const safeSocialHandle =
    input.socialPlatform === 'website'
      ? (input.socialHandle || '').trim().slice(0, 48) || 'Portfolio'
      : cleanSocialHandleInput(input.socialHandle || input.creatorHandle, 48) ||
        input.creatorHandle.slice(0, 48);
  const safeSocialUrl =
    sanitizeExternalHttpUrl(input.socialUrl || '', 300) ||
    buildSocialProfileUrl(input.socialPlatform, input.socialHandle || input.creatorHandle);

  const payload: TalentPortfolioItem = {
    itemId,
    profileId: input.profileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    creatorName: input.creatorName.trim().slice(0, 50) || 'Creator',
    creatorHandle: input.creatorHandle.trim().slice(0, 32) || '@creator',
    avatarTone: input.avatarTone,
    city: input.city.trim().slice(0, 60) || 'Remote',
    talentCategory: cleanTalent,
    skills: safeSkills,
    title: input.title.trim().slice(0, 90),
    description: input.description.trim().slice(0, 400),
    mediaType: input.mediaType,
    socialPlatform: input.socialPlatform,
    socialHandle: safeSocialHandle,
    availableForHire: Boolean(input.availableForHire),
    endorsements: 0,
    createdAt: new Date().toISOString().slice(0, 40),
  };

  if (input.avatarDataUrl && input.avatarDataUrl.length <= 95000) {
    payload.avatarDataUrl = input.avatarDataUrl;
  }
  if (input.previewImageDataUrl && input.previewImageDataUrl.length <= 115000) {
    payload.previewImageDataUrl = input.previewImageDataUrl;
  }
  if (safeProofUrl) {
    payload.proofUrl = safeProofUrl;
  }
  if (safeSocialUrl) {
    payload.socialUrl = safeSocialUrl;
  }
  if (input.rateLabel && input.rateLabel.trim()) {
    payload.rateLabel = input.rateLabel.trim().slice(0, 50);
  }

  try {
    await setDoc(doc(db, 'talent_portfolio_items', itemId), payload);
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `talent_portfolio_items/${itemId}`);
  }
}

export async function endorseTalentPortfolioItem(itemId: string): Promise<void> {
  const cleanId = itemId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return;
  try {
    await updateDoc(doc(db, 'talent_portfolio_items', cleanId), {
      endorsements: increment(1),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `talent_portfolio_items/${cleanId}`);
  }
}

export async function submitTalentBookingInquiry(input: {
  senderName: string;
  senderEmail: string;
  companyOrCity?: string;
  talentName: string;
  talentHandle: string;
  talentCity: string;
  message: string;
}): Promise<string> {
  const inquiryId = `inq_tal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = {
    name: input.senderName.trim().slice(0, 100),
    email: input.senderEmail.trim().slice(0, 150),
    company: (input.companyOrCity || `Talent Market · ${input.talentCity}`).trim().slice(0, 100),
    projectType: `Talent Hire: ${input.talentHandle}`.slice(0, 50),
    message: `[Talent Request for ${input.talentName} (${input.talentHandle}) · ${input.talentCity}] ${input.message.trim()}`.slice(
      0,
      1000
    ),
    createdAt: new Date().toISOString().slice(0, 40),
  };

  try {
    await setDoc(doc(db, 'inquiries', inquiryId), payload);
    return inquiryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inquiries/${inquiryId}`);
  }
}
