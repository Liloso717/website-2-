/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useReducedMotion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowUpRight,
  ChevronDown,
  Hand,
  Headphones,
  LogOut,
  Mic,
  MicOff,
  Plus,
  Radio,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CommunityChatMessage,
  ListenerProfile,
  VoiceRoomParticipant,
  VoiceRoomRole,
} from '../types';
import {
  getOrCreateVisitorSessionId,
  inviteVoiceParticipantToStage,
  removeVoiceRoomParticipant,
  subscribeVoiceRoomParticipants,
  upsertVoiceRoomParticipant,
} from '../services/community';
import { ToyTone } from './ToyIconPlate';

interface VoiceChatMorphCardProps {
  listenerProfile: ListenerProfile | null;
  leaderboardProfiles?: ListenerProfile[];
  chatMessages?: CommunityChatMessage[];
  currentTrackTitle?: string;
  onTriggerHaptic: (pattern?: number | number[]) => void;
}

type VoiceUiSound = 'open' | 'close' | 'join' | 'leave' | 'mute' | 'react' | 'hand';

const REACTION_EMOJIS = ['🔥', '👏', '❤️', '💯', '🙌'] as const;
const REACTION_TTL_MS = 4500;
const HEARTBEAT_INTERVAL_MS = 25000;
const LOCAL_STALE_MS = 3 * 60 * 1000;
const TALKING_RMS_THRESHOLD = 0.022;
const TALKING_HOLD_MS = 650;
const REMOTE_SPEAKING_TTL_MS = 4000;
const SPEAKING_SYNC_INTERVAL_MS = 480;

let sharedVoiceAudioCtx: AudioContext | null = null;

function getVoiceAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedVoiceAudioCtx) {
    try {
      sharedVoiceAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (sharedVoiceAudioCtx.state === 'suspended') {
    sharedVoiceAudioCtx.resume().catch(() => {});
  }
  return sharedVoiceAudioCtx;
}

function playVoiceUiSound(_kind: VoiceUiSound): void {
  // UI button press sounds are disabled; real voice audio streams remain unaffected.
}

const TONE_GRADIENTS: Record<ToyTone, string> = {
  orange: 'from-[#FF9650] to-[#D95314]',
  teal: 'from-[#2DD4BF] to-[#0D9488]',
  navy: 'from-[#60A5FA] to-[#1D4ED8]',
  copper: 'from-[#F59E0B] to-[#B45309]',
  tan: 'from-[#E8C89E] to-[#B08350]',
  sand: 'from-[#D6B083] to-[#8C6239]',
  brown: 'from-[#A1623B] to-[#5B3219]',
  black: 'from-[#52525B] to-[#18181B]',
};

/**
 * Only accept genuine user profile images (data:image/ or https://) — never artist photos.
 */
function isValidUserProfilePic(url?: string): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.includes('/assets/aistudio/')) return false;
  return trimmed.startsWith('data:image/') || trimmed.startsWith('https://');
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'W';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

const SpacesWaveform: React.FC<{
  active?: boolean;
  compact?: boolean;
  color?: 'white' | 'violet' | 'emerald';
}> = ({ active = true, compact = false, color = 'white' }) => {
  const barColor =
    color === 'emerald'
      ? 'bg-emerald-300'
      : color === 'violet'
        ? 'bg-violet-300'
        : 'bg-white';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-end justify-center ${
        compact ? 'gap-[1.5px] h-2.5 w-2.5' : 'gap-[2px] h-3 w-3.5'
      }`}
    >
      <span
        className={`voice-eq-bar ${active ? 'voice-eq-bar-1' : 'voice-eq-bar-idle'} ${
          compact ? 'w-[2px] h-2.5' : 'w-[2.5px] h-3'
        } rounded-full ${barColor}`}
      />
      <span
        className={`voice-eq-bar ${active ? 'voice-eq-bar-2' : 'voice-eq-bar-idle'} ${
          compact ? 'w-[2px] h-2.5' : 'w-[2.5px] h-3'
        } rounded-full ${barColor}`}
      />
      <span
        className={`voice-eq-bar ${active ? 'voice-eq-bar-3' : 'voice-eq-bar-idle'} ${
          compact ? 'w-[2px] h-2.5' : 'w-[2.5px] h-3'
        } rounded-full ${barColor}`}
      />
    </span>
  );
};

const ParticipantAvatar: React.FC<{
  name: string;
  avatarUrl?: string;
  tone: ToyTone;
  sizeClass: string;
  shapeClass?: string;
  talking?: boolean;
  handRaised?: boolean;
  micEnergy?: number;
  compactGlow?: boolean;
}> = ({
  name,
  avatarUrl,
  tone,
  sizeClass,
  shapeClass = 'rounded-[22px]',
  talking = false,
  handRaised = false,
  micEnergy = 0,
  compactGlow = false,
}) => {
  const [imgErr, setImgErr] = useState(false);

  // Reset error flag if user updates their profile pic
  useEffect(() => {
    setImgErr(false);
  }, [avatarUrl]);

  const grad = TONE_GRADIENTS[tone] || TONE_GRADIENTS.navy;
  const safeAvatar = isValidUserProfilePic(avatarUrl) ? avatarUrl : undefined;
  const clampedEnergy = Math.max(0.2, Math.min(1, micEnergy || 0.35));
  const outerScale = talking ? 1.04 + clampedEnergy * 0.1 : 1;

  return (
    <div className="relative inline-flex items-center justify-center">
      {/* Radiant outer voice halo synced to live audio energy when actively talking */}
      {talking && !compactGlow && (
        <>
          <span
            aria-hidden="true"
            style={{
              transform: `scale(${outerScale})`,
              opacity: 0.55 + clampedEnergy * 0.4,
            }}
            className={`pointer-events-none absolute -inset-[6px] ${shapeClass} border-2 border-emerald-300/80 shadow-[0_0_26px_6px_rgba(16,185,129,0.52)] transition-transform duration-100`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-[2px] ${shapeClass} bg-emerald-400/25 blur-[5px]`}
          />
        </>
      )}

      {/* Profile picture frame with glowing border highlight when talking or warm amber ring when hand raised */}
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${grad} text-white flex items-center justify-center shrink-0 select-none transition-shadow duration-150 ${sizeClass} ${shapeClass} ${
          talking
            ? compactGlow
              ? 'ring-2 ring-emerald-400 shadow-[0_0_12px_2px_rgba(52,211,153,0.7)]'
              : 'ring-[3px] ring-emerald-400 ring-offset-2 ring-offset-[#111218] shadow-[0_0_20px_4px_rgba(52,211,153,0.62)]'
            : handRaised && !compactGlow
              ? 'ring-2 ring-amber-400/90 ring-offset-2 ring-offset-[#111218] shadow-[0_0_14px_2px_rgba(251,191,36,0.34)]'
              : 'ring-1 ring-white/15'
        }`}
      >
        {safeAvatar && !imgErr ? (
          <img
            src={safeAvatar}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="text-xs font-extrabold tracking-tight">
            {getInitials(name)}
          </span>
        )}
      </div>
    </div>
  );
};

export const VoiceChatMorphCard: React.FC<VoiceChatMorphCardProps> = ({
  listenerProfile,
  leaderboardProfiles = [],
  currentTrackTitle,
  onTriggerHaptic,
}) => {
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const [remoteParticipants, setRemoteParticipants] = useState<VoiceRoomParticipant[]>([]);
  const [joined, setJoined] = useState(false);
  const [role, setRole] = useState<VoiceRoomRole>('speaker');
  const [muted, setMuted] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [handRaisedAtMs, setHandRaisedAtMs] = useState<number | undefined>(undefined);
  const [selfReaction, setSelfReaction] = useState<{ emoji: string; atMs: number } | null>(null);
  const [micPermissionState, setMicPermissionState] = useState<'idle' | 'live' | 'denied'>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [isLocalTalking, setIsLocalTalking] = useState(false);
  const [isHoldTalking, setIsHoldTalking] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [createSpaceOpen, setCreateSpaceOpen] = useState(false);
  const [spaceTitleDraft, setSpaceTitleDraft] = useState('');
  const [spaceTopicDraft, setSpaceTopicDraft] = useState('');
  const [customSpaceTitle, setCustomSpaceTitle] = useState<string>(() => {
    try {
      return window.localStorage.getItem('wclub_custom_space_title_v1') || '';
    } catch {
      return '';
    }
  });
  const [customSpaceTopic, setCustomSpaceTopic] = useState<string>(() => {
    try {
      return window.localStorage.getItem('wclub_custom_space_topic_v1') || '';
    } catch {
      return '';
    }
  });

  const pillButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const joinedAtRef = useRef<string>(new Date().toISOString());
  const micStreamRef = useRef<MediaStream | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const micRafRef = useRef<number | null>(null);
  const joinedRef = useRef(false);
  const activePresenceIdRef = useRef<string | null>(null);
  const lastVoiceDetectedMsRef = useRef(0);
  const lastSyncedTalkingRef = useRef(false);
  const lastTalkingSyncAtRef = useRef(0);

  const isCardSurface = phase === 'open' || phase === 'closing';
  const showCardContents = phase === 'open';

  // Effective local speaking status (real Web Audio VAD, or Hold-to-Talk fallback when mic is blocked)
  const selfTalkingNow =
    joined && role === 'speaker' && !muted && (isLocalTalking || isHoldTalking);

  // Stable ID for this visitor / signed-in member
  const selfParticipantId = useMemo(() => {
    if (listenerProfile?.profileId) {
      return `usr_${listenerProfile.profileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)}`;
    }
    return `gst_${getOrCreateVisitorSessionId().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60)}`;
  }, [listenerProfile?.profileId]);

  const selfIdRef = useRef(selfParticipantId);
  useEffect(() => {
    const previousId = activePresenceIdRef.current;
    selfIdRef.current = selfParticipantId;
    if (joinedRef.current && previousId && previousId !== selfParticipantId) {
      void removeVoiceRoomParticipant(previousId);
      activePresenceIdRef.current = selfParticipantId;
    }
  }, [selfParticipantId]);

  useEffect(() => {
    joinedRef.current = joined;
  }, [joined]);

  // Real-time subscription to ONLY people currently inside the Firestore voice room
  useEffect(() => {
    const unsub = subscribeVoiceRoomParticipants((active) => {
      setRemoteParticipants(active);
    });
    return () => unsub();
  }, []);

  // If a speaker on stage invites you up while your hand is raised, smoothly move you onto stage
  useEffect(() => {
    if (!joined || role !== 'listener') return;
    const remoteSelf = remoteParticipants.find((p) => p.participantId === selfParticipantId);
    if (remoteSelf && remoteSelf.role === 'speaker') {
      setRole('speaker');
      setMuted(true);
      setHandRaised(false);
      setHandRaisedAtMs(undefined);
      playVoiceUiSound('join');
      onTriggerHaptic([10, 16]);
    }
  }, [joined, role, remoteParticipants, selfParticipantId, onTriggerHaptic]);

  // Periodic local clock tick so reaction bursts & stale talking highlights expire cleanly
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Build self participant payload from the user's real profile
  const buildSelfPayload = useCallback(
    (overrides?: Partial<VoiceRoomParticipant>): VoiceRoomParticipant => {
      const displayName = listenerProfile?.displayName?.trim() || 'Guest';
      const handle = listenerProfile?.handle?.trim() || '@guest';
      const avatarDataUrl = isValidUserProfilePic(listenerProfile?.avatarDataUrl)
        ? listenerProfile?.avatarDataUrl
        : undefined;
      const avatarTone: ToyTone = listenerProfile?.avatarTone || 'navy';
      const nextRole = overrides?.role ?? role;
      const nextMuted = overrides?.muted ?? muted;
      const nextHandRaised = overrides?.handRaised ?? handRaised;
      const nextHandRaisedAtMs =
        overrides?.handRaisedAtMs !== undefined ? overrides.handRaisedAtMs : handRaisedAtMs;
      const nextSpeaking =
        overrides?.isSpeaking !== undefined
          ? overrides.isSpeaking
          : nextRole === 'speaker' && !nextMuted && (isLocalTalking || isHoldTalking);
      const nextLevel =
        overrides?.speakingLevel !== undefined
          ? overrides.speakingLevel
          : nextSpeaking
            ? Math.max(0.28, isHoldTalking ? 0.72 : micLevel)
            : 0;

      return {
        participantId: selfParticipantId,
        profileId: listenerProfile?.profileId,
        displayName,
        handle,
        avatarDataUrl,
        avatarTone,
        role: nextRole,
        muted: nextMuted,
        isSpeaking: nextSpeaking,
        speakingLevel: nextLevel,
        speakingUpdatedAtMs: Date.now(),
        handRaised: nextHandRaised,
        handRaisedAtMs: nextHandRaised ? nextHandRaisedAtMs || Date.now() : undefined,
        reaction: overrides?.reaction !== undefined ? overrides.reaction : selfReaction?.emoji,
        reactionAtMs:
          overrides?.reactionAtMs !== undefined ? overrides.reactionAtMs : selfReaction?.atMs,
        joinedAt: joinedAtRef.current,
        lastSeenMs: Date.now(),
      };
    },
    [
      listenerProfile?.profileId,
      listenerProfile?.displayName,
      listenerProfile?.handle,
      listenerProfile?.avatarDataUrl,
      listenerProfile?.avatarTone,
      selfParticipantId,
      role,
      muted,
      handRaised,
      handRaisedAtMs,
      isLocalTalking,
      isHoldTalking,
      micLevel,
      selfReaction,
    ]
  );

  const buildSelfPayloadRef = useRef(buildSelfPayload);
  useEffect(() => {
    buildSelfPayloadRef.current = buildSelfPayload;
  }, [buildSelfPayload]);

  // Stop live microphone stream & level monitor
  const stopMicrophoneMonitor = useCallback(() => {
    if (micRafRef.current !== null) {
      window.cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    micAnalyserRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    setMicLevel(0);
    setIsLocalTalking(false);
    setIsHoldTalking(false);
    lastVoiceDetectedMsRef.current = 0;
    setMicPermissionState((prev) => (prev === 'denied' ? 'denied' : 'idle'));
  }, []);

  // Real Web Audio API Voice Activity Detection when unmuted on Stage
  const startMicrophoneMonitor = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionState('denied');
      return;
    }
    if (micStreamRef.current) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!joinedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      micStreamRef.current = stream;
      setMicPermissionState('live');

      const ctx = getVoiceAudioContext();
      if (!ctx) return;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      micAnalyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const sample = () => {
        if (!micAnalyserRef.current) return;
        micAnalyserRef.current.getByteTimeDomainData(data);
        let sumSq = 0;
        for (let i = 0; i < data.length; i += 1) {
          const norm = (data[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / data.length);
        const now = Date.now();
        const energy = rms > TALKING_RMS_THRESHOLD ? Math.min(1, rms * 4.4) : 0;

        if (rms > TALKING_RMS_THRESHOLD) {
          lastVoiceDetectedMsRef.current = now;
        }
        const activeTalking = now - lastVoiceDetectedMsRef.current < TALKING_HOLD_MS;

        setMicLevel(energy);
        setIsLocalTalking((prev) => (prev === activeTalking ? prev : activeTalking));

        // Broadcast voice activity transitions & periodic level updates to Firestore
        const stateChanged = activeTalking !== lastSyncedTalkingRef.current;
        const shouldRefreshWhileTalking =
          activeTalking && now - lastTalkingSyncAtRef.current >= SPEAKING_SYNC_INTERVAL_MS;

        if (joinedRef.current && (stateChanged || shouldRefreshWhileTalking)) {
          lastSyncedTalkingRef.current = activeTalking;
          lastTalkingSyncAtRef.current = now;
          void upsertVoiceRoomParticipant(
            buildSelfPayloadRef.current({
              isSpeaking: activeTalking,
              speakingLevel: activeTalking ? Math.max(0.28, energy) : 0,
              speakingUpdatedAtMs: now,
            })
          );
        }

        micRafRef.current = window.requestAnimationFrame(sample);
      };
      micRafRef.current = window.requestAnimationFrame(sample);
    } catch {
      setMicPermissionState('denied');
    }
  }, []);

  // Sync mic hardware state with role + muted state
  useEffect(() => {
    if (joined && role === 'speaker' && !muted) {
      void startMicrophoneMonitor();
    } else {
      stopMicrophoneMonitor();
      if (joined && lastSyncedTalkingRef.current) {
        lastSyncedTalkingRef.current = false;
        void upsertVoiceRoomParticipant(
          buildSelfPayloadRef.current({
            isSpeaking: false,
            speakingLevel: 0,
            speakingUpdatedAtMs: Date.now(),
          })
        );
      }
    }
  }, [joined, role, muted, startMicrophoneMonitor, stopMicrophoneMonitor]);

  // Sync Hold-to-Talk fallback state to Firestore when mic permission is blocked
  useEffect(() => {
    if (!joined || role !== 'speaker' || muted || micPermissionState !== 'denied') return;
    const now = Date.now();
    void upsertVoiceRoomParticipant(
      buildSelfPayloadRef.current({
        isSpeaking: isHoldTalking,
        speakingLevel: isHoldTalking ? 0.74 : 0,
        speakingUpdatedAtMs: now,
      })
    );
  }, [isHoldTalking, joined, role, muted, micPermissionState]);

  // Heartbeat & profile sync while joined in the Space
  useEffect(() => {
    if (!joined) return;
    activePresenceIdRef.current = selfIdRef.current;
    void upsertVoiceRoomParticipant(buildSelfPayloadRef.current());

    const heartbeat = window.setInterval(() => {
      if (!joinedRef.current) return;
      void upsertVoiceRoomParticipant(buildSelfPayloadRef.current());
    }, HEARTBEAT_INTERVAL_MS);

    return () => window.clearInterval(heartbeat);
  }, [
    joined,
    selfParticipantId,
    listenerProfile?.displayName,
    listenerProfile?.handle,
    listenerProfile?.avatarDataUrl,
    listenerProfile?.avatarTone,
  ]);

  // Cleanup Firestore room membership & mic stream on unmount or tab close
  useEffect(() => {
    const cleanupPresence = () => {
      const ids = Array.from(
        new Set(
          [selfIdRef.current, activePresenceIdRef.current].filter((id): id is string =>
            Boolean(id)
          )
        )
      );
      activePresenceIdRef.current = null;
      ids.forEach((id) => {
        void removeVoiceRoomParticipant(id);
      });
    };

    const handleBeforeUnload = () => {
      if (joinedRef.current) {
        joinedRef.current = false;
        cleanupPresence();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', handleBeforeUnload);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      stopMicrophoneMonitor();
      if (joinedRef.current) {
        joinedRef.current = false;
        cleanupPresence();
      }
    };
  }, [stopMicrophoneMonitor]);

  // Lookup map strictly to keep a real in-room participant's own profile photo up to date
  const profilePhotoLookup = useMemo(() => {
    const byId = new Map<string, string>();
    const byHandle = new Map<string, string>();

    const register = (lp: ListenerProfile | null | undefined) => {
      if (!lp || !isValidUserProfilePic(lp.avatarDataUrl)) return;
      if (lp.profileId) byId.set(lp.profileId, lp.avatarDataUrl);
      if (lp.handle) byHandle.set(lp.handle.toLowerCase(), lp.avatarDataUrl);
    };

    register(listenerProfile);
    for (const lp of leaderboardProfiles) {
      register(lp);
    }
    return { byId, byHandle };
  }, [listenerProfile, leaderboardProfiles]);

  // ONLY real participants currently in the room (plus optimistic self when joined)
  const activeParticipants = useMemo<VoiceRoomParticipant[]>(() => {
    const cutoff = nowMs - LOCAL_STALE_MS;
    const byId = new Map<string, VoiceRoomParticipant>();

    for (const p of remoteParticipants) {
      if (p.participantId === selfParticipantId && !joined) continue;
      if (typeof p.lastSeenMs !== 'number' || p.lastSeenMs < cutoff) continue;

      const freshAvatar =
        (isValidUserProfilePic(p.avatarDataUrl) ? p.avatarDataUrl : undefined) ||
        (p.profileId ? profilePhotoLookup.byId.get(p.profileId) : undefined) ||
        (p.handle ? profilePhotoLookup.byHandle.get(p.handle.toLowerCase()) : undefined);

      byId.set(p.participantId, {
        ...p,
        avatarDataUrl: freshAvatar,
      });
    }

    if (joined) {
      byId.set(selfParticipantId, buildSelfPayload());
    }

    return Array.from(byId.values()).sort((a, b) => {
      if (a.role !== b.role) return a.role === 'speaker' ? -1 : 1;
      if (a.participantId === selfParticipantId) return -1;
      if (b.participantId === selfParticipantId) return 1;
      return (a.joinedAt || '').localeCompare(b.joinedAt || '');
    });
  }, [remoteParticipants, nowMs, selfParticipantId, joined, buildSelfPayload, profilePhotoLookup]);

  // Determine whether a participant is actively talking right now (real audio detection)
  const isParticipantTalking = useCallback(
    (p: VoiceRoomParticipant): boolean => {
      if (p.role !== 'speaker' || p.muted) return false;
      if (p.participantId === selfParticipantId) return selfTalkingNow;
      if (!p.isSpeaking) return false;
      const updatedAt = p.speakingUpdatedAtMs ?? p.lastSeenMs;
      return nowMs - updatedAt <= REMOTE_SPEAKING_TTL_MS;
    },
    [selfParticipantId, selfTalkingNow, nowMs]
  );

  const speakers = useMemo(
    () => activeParticipants.filter((p) => p.role === 'speaker'),
    [activeParticipants]
  );
  const listeners = useMemo(
    () => activeParticipants.filter((p) => p.role === 'listener'),
    [activeParticipants]
  );

  // Raised Hands queue ordered FIFO (oldest raised hand first)
  const raisedHandsQueue = useMemo(
    () =>
      activeParticipants
        .filter((p) => p.handRaised)
        .sort((a, b) => (a.handRaisedAtMs ?? a.lastSeenMs) - (b.handRaisedAtMs ?? b.lastSeenMs)),
    [activeParticipants]
  );

  const talkingParticipants = useMemo(
    () => speakers.filter((s) => isParticipantTalking(s)),
    [speakers, isParticipantTalking]
  );

  const primaryTalker = talkingParticipants[0] ?? null;

  // In the collapsed Spaces bar, prioritize showing whoever is currently talking first
  const pillParticipants = useMemo(() => {
    const ordered = [...activeParticipants].sort((a, b) => {
      const aTalk = isParticipantTalking(a) ? 1 : 0;
      const bTalk = isParticipantTalking(b) ? 1 : 0;
      return bTalk - aTalk;
    });
    return ordered.slice(0, 4);
  }, [activeParticipants, isParticipantTalking]);

  const overflowCount = Math.max(0, activeParticipants.length - 4);
  const hasActiveTalker = talkingParticipants.length > 0;

  const openCard = useCallback(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    playVoiceUiSound('open');
    onTriggerHaptic(8);
    setPhase('open');
  }, [onTriggerHaptic]);

  const requestClose = useCallback(
    (silent = false) => {
      if (phase !== 'open') return;
      if (!silent) {
        playVoiceUiSound('close');
        onTriggerHaptic(6);
      }

      if (reducedMotion) {
        setPhase('closed');
        window.setTimeout(() => {
          pillButtonRef.current?.focus({ preventScroll: true });
        }, 20);
        return;
      }

      setPhase('closing');
      closeTimerRef.current = window.setTimeout(() => {
        setPhase('closed');
        closeTimerRef.current = null;
        window.setTimeout(() => {
          pillButtonRef.current?.focus({ preventScroll: true });
        }, 60);
      }, 150);
    },
    [phase, onTriggerHaptic, reducedMotion]
  );

  // Escape key minimizes dialog (keeps you live in the Space)
  useEffect(() => {
    if (!isCardSurface) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isCardSurface, requestClose]);

  const handleJoinAs = (targetRole: VoiceRoomRole) => {
    joinedAtRef.current = new Date().toISOString();
    const startMuted = targetRole === 'listener';
    joinedRef.current = true;
    activePresenceIdRef.current = selfParticipantId;
    setIsLeaving(false);
    setRole(targetRole);
    setMuted(startMuted);
    setHandRaised(false);
    setHandRaisedAtMs(undefined);
    setJoined(true);
    playVoiceUiSound('join');
    onTriggerHaptic([10, 18]);

    void upsertVoiceRoomParticipant(
      buildSelfPayload({
        role: targetRole,
        muted: startMuted,
        isSpeaking: false,
        speakingLevel: 0,
        handRaised: false,
      })
    );
  };

  const handleStartCustomSpace = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedTitle = spaceTitleDraft.trim().slice(0, 64) || 'Live WClub Space';
    const cleanedTopic = spaceTopicDraft.trim().slice(0, 100);
    setCustomSpaceTitle(cleanedTitle);
    setCustomSpaceTopic(cleanedTopic);
    try {
      window.localStorage.setItem('wclub_custom_space_title_v1', cleanedTitle);
      window.localStorage.setItem('wclub_custom_space_topic_v1', cleanedTopic);
    } catch {
      // Ignore storage errors
    }
    setSpaceTitleDraft('');
    setSpaceTopicDraft('');
    setCreateSpaceOpen(false);
    openCard();
    handleJoinAs('speaker');
  };

  const handleLeaveRoom = async (closeDialogAfter = true) => {
    if (isLeaving) return;
    // Synchronously halt any RAF/heartbeat writes before deleting active presence records
    joinedRef.current = false;
    setIsLeaving(true);

    const idsToRemove = Array.from(
      new Set(
        [selfParticipantId, activePresenceIdRef.current].filter((id): id is string =>
          Boolean(id)
        )
      )
    );
    activePresenceIdRef.current = null;

    playVoiceUiSound('leave');
    onTriggerHaptic(10);
    stopMicrophoneMonitor();
    lastSyncedTalkingRef.current = false;

    setJoined(false);
    setMuted(false);
    setHandRaised(false);
    setHandRaisedAtMs(undefined);
    setSelfReaction(null);
    setRemoteParticipants((prev) => prev.filter((p) => !idsToRemove.includes(p.participantId)));

    try {
      await Promise.all(idsToRemove.map((id) => removeVoiceRoomParticipant(id)));
    } finally {
      setIsLeaving(false);
      if (closeDialogAfter) {
        requestClose(true);
      }
    }
  };

  const handleToggleMute = () => {
    if (!joined || role !== 'speaker') return;
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (nextMuted) {
      setIsLocalTalking(false);
      setIsHoldTalking(false);
    }
    playVoiceUiSound('mute');
    onTriggerHaptic(6);
    void upsertVoiceRoomParticipant(
      buildSelfPayload({
        muted: nextMuted,
        isSpeaking: false,
        speakingLevel: 0,
      })
    );
  };

  const handleStepDown = () => {
    if (!joined) return;
    setRole('listener');
    setMuted(true);
    setHandRaised(false);
    setHandRaisedAtMs(undefined);
    setIsLocalTalking(false);
    setIsHoldTalking(false);
    playVoiceUiSound('mute');
    onTriggerHaptic(8);
    void upsertVoiceRoomParticipant(
      buildSelfPayload({
        role: 'listener',
        muted: true,
        isSpeaking: false,
        speakingLevel: 0,
        handRaised: false,
      })
    );
  };

  const handleTakeMic = () => {
    if (!joined) return;
    setRole('speaker');
    setMuted(false);
    setHandRaised(false);
    setHandRaisedAtMs(undefined);
    playVoiceUiSound('join');
    onTriggerHaptic([8, 14]);
    void upsertVoiceRoomParticipant(
      buildSelfPayload({
        role: 'speaker',
        muted: false,
        isSpeaking: false,
        speakingLevel: 0,
        handRaised: false,
      })
    );
  };

  // Available to ANY joined participant (Listeners request the mic; Speakers signal to speak next)
  const handleToggleHand = () => {
    if (!joined) return;
    const nextHand = !handRaised;
    const raisedAt = nextHand ? Date.now() : undefined;
    setHandRaised(nextHand);
    setHandRaisedAtMs(raisedAt);
    playVoiceUiSound(nextHand ? 'hand' : 'mute');
    onTriggerHaptic(nextHand ? [6, 12] : 5);
    void upsertVoiceRoomParticipant(
      buildSelfPayload({
        handRaised: nextHand,
        handRaisedAtMs: raisedAt,
      })
    );
  };

  const handleInviteToStage = (participantId: string) => {
    playVoiceUiSound('join');
    onTriggerHaptic([8, 12]);
    void inviteVoiceParticipantToStage(participantId);
  };

  const handleRetryMic = () => {
    setMicPermissionState('idle');
    void startMicrophoneMonitor();
  };

  const handleSendReaction = (emoji: string) => {
    if (!joined) return;
    const atMs = Date.now();
    setSelfReaction({ emoji, atMs });
    setNowMs(atMs);
    playVoiceUiSound('react');
    onTriggerHaptic(5);
    void upsertVoiceRoomParticipant(buildSelfPayload({ reaction: emoji, reactionAtMs: atMs }));
  };

  const surfaceSpring = reducedMotion
    ? { duration: 0.01 }
    : { type: 'spring' as const, stiffness: 370, damping: 30, mass: 0.85 };

  const getActiveReaction = (p: VoiceRoomParticipant): string | null => {
    if (!p.reaction || !p.reactionAtMs) return null;
    if (nowMs - p.reactionAtMs > REACTION_TTL_MS) return null;
    return p.reaction;
  };

  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup id="live-voice-chat-morph">
        {/* Click-outside backdrop when Space dialog is open */}
        <AnimatePresence>
          {isCardSurface && (
            <motion.div
              key="voice-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: showCardContents ? 1 : 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onPointerDown={() => requestClose()}
              aria-hidden="true"
              className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-[2px]"
            />
          )}
        </AnimatePresence>

        {/* FIXED STAGE: height never shifts surrounding layout */}
        <div className="relative w-full min-h-[68px] flex flex-col items-center justify-center overflow-visible z-50">
          <div className="w-full flex items-center justify-center pointer-events-none">
            {!isCardSurface ? (
              /* COLLAPSED SPACES BAR + CREATE A SPACE BUTTON */
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
                <motion.button
                  ref={pillButtonRef}
                  type="button"
                  layoutId="voice-chat-surface"
                  onClick={() => {
                    setCreateSpaceOpen(false);
                    openCard();
                  }}
                  transition={surfaceSpring}
                  aria-expanded={false}
                  aria-label={
                    activeParticipants.length > 0
                      ? `Open ${customSpaceTitle || 'TheWclubbiggs Space'} with ${activeParticipants.length} live`
                      : `Open ${customSpaceTitle || 'TheWclubbiggs Live Space'}`
                  }
                  style={{ borderRadius: 9999 }}
                  className={`group inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 min-h-[46px] bg-[#12131A] hover:bg-[#191B26] border shadow-[0_10px_28px_rgba(15,18,32,0.28)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 transition-colors ${
                    hasActiveTalker
                      ? 'border-emerald-400/45 shadow-[0_10px_30px_rgba(16,185,129,0.22)]'
                      : 'border-violet-400/25'
                  }`}
                >
                  {/* Spaces Live Waveform Badge */}
                  <motion.div
                    layoutId="voice-live-badge"
                    transition={surfaceSpring}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${
                      hasActiveTalker
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : activeParticipants.length > 0
                          ? 'bg-violet-500/20 border-violet-400/35 text-violet-200'
                          : 'bg-white/8 border-white/12 text-slate-300'
                    }`}
                  >
                    <SpacesWaveform
                      active={hasActiveTalker}
                      color={hasActiveTalker ? 'emerald' : 'violet'}
                    />
                    <span className="text-[12px] font-extrabold tracking-wide uppercase">
                      {activeParticipants.length > 0 ? 'Live' : 'Space'}
                    </span>
                  </motion.div>

                  {/* Real participants' own profile pics (active talker gets glowing emerald border) */}
                  {pillParticipants.length > 0 && (
                    <div className="flex items-center">
                      <div className="flex items-center -space-x-2">
                        {pillParticipants.map((p) => (
                          <motion.div
                            key={p.participantId}
                            layoutId={`voice-seat-${p.participantId}`}
                            transition={surfaceSpring}
                            className="relative"
                          >
                            <ParticipantAvatar
                              name={p.displayName}
                              avatarUrl={p.avatarDataUrl}
                              tone={p.avatarTone || 'navy'}
                              sizeClass="w-7 h-7"
                              shapeClass="rounded-full"
                              talking={isParticipantTalking(p)}
                              compactGlow
                            />
                          </motion.div>
                        ))}
                      </div>

                      {overflowCount > 0 && (
                        <span className="ml-1.5 px-1.5 h-6 rounded-full bg-white/10 border border-white/15 text-[12px] font-extrabold text-white/90 flex items-center justify-center tabular-nums">
                          +{overflowCount}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-extrabold text-white whitespace-nowrap truncate max-w-[160px]">
                      {primaryTalker
                        ? `${primaryTalker.displayName.split(' ')[0]} talking`
                        : joined
                          ? role === 'speaker'
                            ? muted
                              ? 'In Space · Muted'
                              : 'On Stage'
                            : handRaised
                              ? 'Hand Raised'
                              : 'Listening'
                          : activeParticipants.length > 0
                            ? `${activeParticipants.length} in Space`
                            : customSpaceTitle || 'Live Space'}
                    </span>
                    {raisedHandsQueue.length > 0 && (
                      <span
                        title={`${raisedHandsQueue.length} raised hand${raisedHandsQueue.length === 1 ? '' : 's'}`}
                        className="text-[13px] font-bold text-amber-300 whitespace-nowrap tabular-nums"
                      >
                        ✋ {raisedHandsQueue.length}
                      </span>
                    )}
                    {activeParticipants.length === 0 && (
                      <span className="text-[13px] font-semibold text-violet-300 whitespace-nowrap">
                        · Open
                      </span>
                    )}
                  </div>
                </motion.button>

                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic(8);
                    setCreateSpaceOpen((prev) => !prev);
                  }}
                  aria-expanded={createSpaceOpen}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[46px] rounded-full bg-[#FFD23F] hover:bg-[#FFC61A] text-[#1B1815] border-2 border-[#1E1B18] shadow-[2px_3px_0_#1E1B18] text-xs font-extrabold cursor-pointer whitespace-nowrap active:translate-y-[1px] transition-all"
                >
                  {createSpaceOpen ? (
                    <X className="w-3.5 h-3.5" strokeWidth={2.8} />
                  ) : (
                    <Plus className="w-3.5 h-3.5" strokeWidth={2.8} />
                  )}
                  <span>{createSpaceOpen ? 'Close' : 'Create a Space'}</span>
                </button>
              </div>
            ) : (
              /* EXPANDED CLUBHOUSE / TWITTER SPACES STAGE */
              <motion.div
                role="dialog"
                aria-label="TheWclubbiggs Live Space"
                layoutId="voice-chat-surface"
                transition={surfaceSpring}
                style={{ borderRadius: 28 }}
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto relative w-[min(94vw,404px)] bg-[#111218] border border-white/12 shadow-[0_28px_72px_rgba(2,6,23,0.58)] text-slate-50 overflow-hidden"
              >
                {/* Subtle Spaces Ambient Wash (shifts slightly luminous emerald when someone talks) */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b transition-colors duration-300 ${
                    hasActiveTalker
                      ? 'from-emerald-500/18 via-violet-500/8 to-transparent'
                      : 'from-violet-600/18 via-indigo-500/6 to-transparent'
                  }`}
                />

                {/* Top Header */}
                <div className="relative px-4 pt-4 pb-3 border-b border-white/10 flex items-start justify-between gap-3">
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{
                      opacity: showCardContents ? 1 : 0,
                      y: showCardContents ? 0 : -4,
                    }}
                    transition={{
                      duration: showCardContents ? 0.18 : 0.1,
                      delay: showCardContents ? 0.04 : 0,
                    }}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2">
                      <motion.div
                        layoutId="voice-live-badge"
                        transition={surfaceSpring}
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border shrink-0 ${
                          hasActiveTalker
                            ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                            : activeParticipants.length > 0
                              ? 'bg-violet-500/20 border-violet-400/35 text-violet-200'
                              : 'bg-white/8 border-white/12 text-slate-300'
                        }`}
                      >
                        <SpacesWaveform
                          active={hasActiveTalker}
                          compact
                          color={hasActiveTalker ? 'emerald' : 'violet'}
                        />
                        <span className="text-[12px] font-extrabold tracking-wider uppercase">
                          {activeParticipants.length > 0 ? 'Live' : 'Space'}
                        </span>
                      </motion.div>

                      <span className="text-[13px] font-semibold text-slate-400 truncate tabular-nums">
                        {activeParticipants.length > 0
                          ? `${activeParticipants.length} in room`
                          : 'Open room'}
                        {speakers.length > 0 ? ` · ${speakers.length} on stage` : ''}
                        {raisedHandsQueue.length > 0 ? ` · ✋ ${raisedHandsQueue.length}` : ''}
                      </span>
                    </div>

                    <h3 className="mt-1.5 text-[15px] font-extrabold tracking-tight text-white leading-snug truncate">
                      {customSpaceTitle || 'TheWclubbiggs Space'}
                    </h3>
                    {primaryTalker ? (
                      <div className="mt-0.5 flex items-center gap-1.5 text-[13px] font-semibold text-emerald-300 truncate">
                        <Mic className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {primaryTalker.participantId === selfParticipantId
                            ? 'You are talking'
                            : `${primaryTalker.displayName.split(' ')[0]} is talking`}
                        </span>
                      </div>
                    ) : customSpaceTopic ? (
                      <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-violet-300/90 truncate">
                        <Radio className="w-3 h-3 shrink-0" />
                        <span className="truncate">{customSpaceTopic}</span>
                      </div>
                    ) : currentTrackTitle ? (
                      <div className="mt-0.5 flex items-center gap-1.5 text-[13px] text-violet-300/90 truncate">
                        <Radio className="w-3 h-3 shrink-0" />
                        <span className="truncate">Spinning · {currentTrackTitle}</span>
                      </div>
                    ) : null}
                  </motion.div>

                  <div className="flex items-center gap-2 shrink-0">
                    {joined && (
                      <motion.button
                        type="button"
                        onClick={() => void handleLeaveRoom(true)}
                        disabled={isLeaving}
                        aria-label="Leave Room"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{
                          opacity: showCardContents ? 1 : 0,
                          scale: showCardContents ? 1 : 0.9,
                        }}
                        transition={{ duration: 0.14 }}
                        className="min-h-[40px] px-3.5 rounded-full bg-rose-600 hover:bg-rose-500 disabled:opacity-60 border border-rose-400/45 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-[0_6px_18px_rgba(225,29,72,0.4)] cursor-pointer transition-all active:scale-[0.97] whitespace-nowrap shrink-0"
                      >
                        <LogOut className="w-3.5 h-3.5" strokeWidth={2.5} />
                        <span>{isLeaving ? 'Leaving...' : 'Leave Room'}</span>
                      </motion.button>
                    )}

                    <motion.button
                      type="button"
                      onClick={() => requestClose()}
                      aria-label="Minimize Space"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{
                        opacity: showCardContents ? 1 : 0,
                        scale: showCardContents ? 1 : 0.85,
                      }}
                      transition={{ duration: 0.12 }}
                      className="w-10 h-10 rounded-full bg-white/8 hover:bg-white/14 border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <ChevronDown className="w-4 h-4" strokeWidth={2.5} />
                    </motion.button>
                  </div>
                </div>

                {/* Room Stage, Raised Hands Queue & Audience Scroll Body */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: showCardContents ? 1 : 0 }}
                  transition={{
                    duration: showCardContents ? 0.18 : 0.1,
                    delay: showCardContents ? 0.05 : 0,
                  }}
                  className="relative px-4 py-4 max-h-[54vh] overflow-y-auto"
                >
                  {activeParticipants.length === 0 ? (
                    /* Clean Empty Clubhouse/Spaces Stage — Zero Fake People */
                    <div className="py-6 px-3 text-center flex flex-col items-center">
                      <div className="w-14 h-14 rounded-[20px] bg-violet-500/15 border border-violet-400/25 flex items-center justify-center text-violet-300 mb-3">
                        <Sparkles className="w-6 h-6" strokeWidth={2} />
                      </div>
                      <div className="text-sm font-extrabold text-white">
                        The stage is open
                      </div>
                      <p className="mt-1 text-xs text-slate-400 max-w-[260px] leading-relaxed">
                        Only people live in this Space appear here with their own profile pics. Speak to light up your border or raise your hand to join in.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* ON STAGE (SPEAKERS) */}
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-[13px] font-bold text-slate-400 tabular-nums">
                            On Stage · {speakers.length}
                          </span>
                          {joined && role === 'speaker' && !muted && micPermissionState === 'denied' && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleRetryMic}
                                className="text-[13px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                              >
                                Retry Mic
                              </button>
                              <button
                                type="button"
                                onPointerDown={() => setIsHoldTalking(true)}
                                onPointerUp={() => setIsHoldTalking(false)}
                                onPointerLeave={() => setIsHoldTalking(false)}
                                onPointerCancel={() => setIsHoldTalking(false)}
                                className={`px-2.5 py-1 rounded-full text-[13px] font-bold border cursor-pointer select-none transition-colors ${
                                  isHoldTalking
                                    ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                                    : 'bg-white/8 border-white/15 text-slate-200 hover:bg-white/14'
                                }`}
                              >
                                {isHoldTalking ? 'Talking...' : 'Hold to Talk'}
                              </button>
                            </div>
                          )}
                        </div>

                        {speakers.length === 0 ? (
                          <div className="py-3 px-3 rounded-2xl bg-white/[0.04] border border-white/8 text-center text-xs text-slate-400">
                            No speakers on stage yet — tap Speak or Raise Hand to chime in.
                          </div>
                        ) : (
                          <div className="grid grid-cols-3 gap-x-3 gap-y-4">
                            {speakers.map((person) => {
                              const isSelf = person.participantId === selfParticipantId;
                              const isTalking = isParticipantTalking(person);
                              const energy = isSelf
                                ? isHoldTalking
                                  ? 0.78
                                  : micLevel
                                : (person.speakingLevel ?? 0.45);
                              const reaction = getActiveReaction(person);
                              const firstName =
                                person.displayName.split(' ')[0] || person.displayName;

                              return (
                                <div
                                  key={person.participantId}
                                  className="flex flex-col items-center min-w-0"
                                >
                                  <motion.div
                                    layoutId={`voice-seat-${person.participantId}`}
                                    transition={surfaceSpring}
                                    className="relative"
                                  >
                                    <ParticipantAvatar
                                      name={person.displayName}
                                      avatarUrl={person.avatarDataUrl}
                                      tone={person.avatarTone || 'navy'}
                                      sizeClass="w-[62px] h-[62px]"
                                      shapeClass="rounded-[22px]"
                                      talking={isTalking && showCardContents}
                                      handRaised={person.handRaised}
                                      micEnergy={energy}
                                    />

                                    {/* Bottom-right Voice / Mute Status Badge */}
                                    <span
                                      className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-[#111218] flex items-center justify-center shadow-sm transition-colors ${
                                        isTalking
                                          ? 'bg-emerald-500 text-white shadow-[0_0_12px_rgba(16,185,129,0.75)]'
                                          : person.muted
                                            ? 'bg-[#222533] text-rose-400'
                                            : 'bg-violet-500/90 text-white'
                                      }`}
                                    >
                                      {isTalking ? (
                                        <SpacesWaveform active compact color="white" />
                                      ) : person.muted ? (
                                        <MicOff className="w-3 h-3" strokeWidth={2.5} />
                                      ) : (
                                        <Mic className="w-3 h-3" strokeWidth={2.5} />
                                      )}
                                    </span>

                                    {/* Top-left Raised Hand Badge if Speaker raised hand to chime in next */}
                                    <AnimatePresence>
                                      {person.handRaised && (
                                        <motion.span
                                          key={`hand-${person.participantId}`}
                                          initial={{ opacity: 0, scale: 0.4 }}
                                          animate={{ opacity: 1, scale: 1 }}
                                          exit={{ opacity: 0, scale: 0.5 }}
                                          transition={{ duration: 0.18 }}
                                          title="Hand raised to speak next"
                                          className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-amber-400 text-slate-950 border-2 border-[#111218] flex items-center justify-center text-[13px] shadow-md"
                                        >
                                          ✋
                                        </motion.span>
                                      )}
                                    </AnimatePresence>

                                    {/* Top-right Live Emoji Reaction Pop */}
                                    <AnimatePresence>
                                      {reaction && (
                                        <motion.span
                                          key={`${person.participantId}-${person.reactionAtMs}`}
                                          initial={{ opacity: 0, scale: 0.4, y: 6 }}
                                          animate={{ opacity: 1, scale: 1, y: 0 }}
                                          exit={{ opacity: 0, scale: 0.7, y: -10 }}
                                          transition={{ duration: 0.2 }}
                                          className="pointer-events-none absolute -top-2 -right-2 w-7 h-7 rounded-full bg-[#1C1E2B] border border-white/15 flex items-center justify-center text-sm shadow-md"
                                        >
                                          {reaction}
                                        </motion.span>
                                      )}
                                    </AnimatePresence>
                                  </motion.div>

                                  <div className="mt-2.5 text-center w-full min-w-0">
                                    <div className="text-xs font-bold text-white truncate">
                                      {isSelf ? `${firstName} (You)` : firstName}
                                    </div>
                                    <div
                                      className={`text-[12px] font-semibold truncate mt-0.5 transition-colors ${
                                        isTalking
                                          ? 'text-emerald-300'
                                          : person.handRaised
                                            ? 'text-amber-300'
                                            : person.muted
                                              ? 'text-rose-300/80'
                                              : 'text-slate-400'
                                      }`}
                                    >
                                      {isTalking
                                        ? 'Talking'
                                        : person.handRaised
                                          ? 'Hand raised'
                                          : person.muted
                                            ? 'Muted'
                                            : 'Mic ready'}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* RAISED HANDS QUEUE (Ordered FIFO — Speakers can bring Listeners up to Stage) */}
                      <AnimatePresence initial={false}>
                        {raisedHandsQueue.length > 0 && (
                          <motion.div
                            key="raised-hands-queue"
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18 }}
                            className="pt-4 border-t border-white/10"
                          >
                            <div className="flex items-center justify-between mb-2.5">
                              <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-amber-300 tabular-nums">
                                <Hand className="w-3.5 h-3.5" strokeWidth={2.3} />
                                <span>Raised Hands · {raisedHandsQueue.length}</span>
                              </span>
                              <span className="text-[12px] font-medium text-slate-400">
                                In order
                              </span>
                            </div>

                            <div className="space-y-2">
                              {raisedHandsQueue.map((person, idx) => {
                                const isSelf = person.participantId === selfParticipantId;
                                const canBringUp =
                                  joined &&
                                  role === 'speaker' &&
                                  person.role === 'listener' &&
                                  !isSelf;

                                return (
                                  <div
                                    key={`queue-${person.participantId}`}
                                    className="flex items-center justify-between gap-2.5 py-2 px-2.5 rounded-2xl bg-amber-400/[0.07] border border-amber-400/20"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="text-[12px] font-bold text-amber-300/80 w-4 text-center tabular-nums shrink-0">
                                        {idx + 1}
                                      </span>
                                      <ParticipantAvatar
                                        name={person.displayName}
                                        avatarUrl={person.avatarDataUrl}
                                        tone={person.avatarTone || 'teal'}
                                        sizeClass="w-8 h-8"
                                        shapeClass="rounded-xl"
                                        compactGlow
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-bold text-white truncate">
                                          {isSelf ? `${person.displayName} (You)` : person.displayName}
                                        </div>
                                        <div className="text-[12px] font-medium text-slate-400 truncate">
                                          {person.role === 'listener'
                                            ? 'Requesting the mic'
                                            : 'Wants to speak next'}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {canBringUp && (
                                        <button
                                          type="button"
                                          onClick={() => handleInviteToStage(person.participantId)}
                                          className="min-h-[34px] px-2.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-[13px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                                        >
                                          <ArrowUpRight className="w-3 h-3" strokeWidth={2.5} />
                                          <span>Bring up</span>
                                        </button>
                                      )}
                                      {isSelf && (
                                        <button
                                          type="button"
                                          onClick={handleToggleHand}
                                          className="min-h-[34px] px-2.5 rounded-full bg-white/10 hover:bg-white/16 border border-white/15 text-slate-200 text-[13px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                                        >
                                          Lower
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* AUDIENCE (LISTENERS) */}
                      {listeners.length > 0 && (
                        <div className="pt-4 border-t border-white/10">
                          <div className="text-[13px] font-bold text-slate-400 mb-3 tabular-nums">
                            Listeners · {listeners.length}
                          </div>
                          <div className="grid grid-cols-4 gap-x-2.5 gap-y-3.5">
                            {listeners.map((person) => {
                              const isSelf = person.participantId === selfParticipantId;
                              const reaction = getActiveReaction(person);
                              const firstName =
                                person.displayName.split(' ')[0] || person.displayName;

                              return (
                                <div
                                  key={person.participantId}
                                  className="flex flex-col items-center min-w-0"
                                >
                                  <div className="relative">
                                    <ParticipantAvatar
                                      name={person.displayName}
                                      avatarUrl={person.avatarDataUrl}
                                      tone={person.avatarTone || 'teal'}
                                      sizeClass="w-11 h-11"
                                      shapeClass="rounded-[16px]"
                                      handRaised={person.handRaised}
                                    />

                                    {person.handRaised && (
                                      <span
                                        title="Hand raised to speak"
                                        className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-slate-950 border-2 border-[#111218] flex items-center justify-center text-[11px] shadow-sm"
                                      >
                                        ✋
                                      </span>
                                    )}

                                    <AnimatePresence>
                                      {reaction && (
                                        <motion.span
                                          key={`${person.participantId}-${person.reactionAtMs}`}
                                          initial={{ opacity: 0, scale: 0.4, y: 6 }}
                                          animate={{ opacity: 1, scale: 1, y: 0 }}
                                          exit={{ opacity: 0, scale: 0.7, y: -10 }}
                                          transition={{ duration: 0.2 }}
                                          className="pointer-events-none absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#1C1E2B] border border-white/15 flex items-center justify-center text-xs shadow-md"
                                        >
                                          {reaction}
                                        </motion.span>
                                      )}
                                    </AnimatePresence>
                                  </div>

                                  <span className="mt-1.5 text-[13px] font-semibold text-slate-300 truncate max-w-full">
                                    {isSelf ? 'You' : firstName}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </motion.div>

                {/* Live Emoji Reactions Bar (when inside Space) */}
                {joined && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{
                      opacity: showCardContents ? 1 : 0,
                      y: showCardContents ? 0 : 4,
                    }}
                    transition={{ duration: 0.16 }}
                    className="px-4 py-2 border-t border-white/8 bg-white/[0.02] flex items-center justify-between gap-1.5"
                  >
                    <span className="text-[13px] font-semibold text-slate-400">
                      React
                    </span>
                    <div className="flex items-center gap-1">
                      {REACTION_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleSendReaction(emoji)}
                          aria-label={`React with ${emoji}`}
                          className="w-9 h-9 rounded-full bg-white/6 hover:bg-white/14 active:scale-90 border border-white/8 flex items-center justify-center text-base cursor-pointer transition-all"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Clubhouse / X Spaces Bottom Action Dock */}
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{
                    opacity: showCardContents ? 1 : 0,
                    y: showCardContents ? 0 : 6,
                  }}
                  transition={{
                    duration: showCardContents ? 0.18 : 0.1,
                    delay: showCardContents ? 0.08 : 0,
                  }}
                  className="px-4 py-3.5 border-t border-white/10 bg-[#0D0E13] flex items-center justify-between gap-2"
                >
                  {!joined ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleJoinAs('listener')}
                        className="flex-1 min-h-[44px] px-3.5 rounded-full bg-white/8 hover:bg-white/14 border border-white/12 text-slate-100 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap"
                      >
                        <Headphones className="w-3.5 h-3.5 text-slate-300" strokeWidth={2.3} />
                        <span>Listen</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJoinAs('speaker')}
                        className="flex-[1.35] min-h-[44px] px-4 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-[0_6px_20px_rgba(124,58,237,0.38)] cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap"
                      >
                        <Mic className="w-3.5 h-3.5" strokeWidth={2.5} />
                        <span>Join &amp; Speak</span>
                      </button>
                    </>
                  ) : role === 'speaker' ? (
                    <>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleToggleHand}
                          title={handRaised ? 'Lower hand' : 'Raise hand to speak next'}
                          aria-label={handRaised ? 'Lower hand' : 'Raise hand'}
                          className={`min-h-[44px] px-3.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border cursor-pointer transition-all active:scale-[0.97] whitespace-nowrap ${
                            handRaised
                              ? 'bg-amber-400/20 border-amber-300/50 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.28)]'
                              : 'bg-white/8 border-white/12 text-slate-200 hover:bg-white/14'
                          }`}
                        >
                          <Hand className="w-3.5 h-3.5" strokeWidth={2.3} />
                          <span>{handRaised ? 'Hand Raised' : 'Raise Hand'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleStepDown}
                          title="Move to audience"
                          aria-label="Step down to audience"
                          className="w-11 h-11 rounded-full bg-white/8 hover:bg-white/14 border border-white/12 text-slate-300 flex items-center justify-center cursor-pointer transition-colors shrink-0"
                        >
                          <ArrowDownToLine className="w-4 h-4" strokeWidth={2.3} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleMute}
                        className={`min-h-[44px] px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border cursor-pointer transition-all active:scale-[0.97] whitespace-nowrap shrink-0 ${
                          muted
                            ? 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/16'
                            : selfTalkingNow
                              ? 'bg-emerald-600 border-emerald-400/60 text-white hover:bg-emerald-500 shadow-[0_0_18px_rgba(16,185,129,0.45)]'
                              : 'bg-violet-600 border-violet-400/40 text-white hover:bg-violet-500 shadow-[0_6px_18px_rgba(124,58,237,0.35)]'
                        }`}
                      >
                        {muted ? (
                          <>
                            <MicOff className="w-3.5 h-3.5 text-rose-300" strokeWidth={2.4} />
                            <span>Muted</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-3.5 h-3.5" strokeWidth={2.4} />
                            <span>{selfTalkingNow ? 'Talking' : 'Mic Live'}</span>
                          </>
                        )}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleToggleHand}
                        aria-label={handRaised ? 'Lower hand' : 'Raise hand'}
                        className={`flex-1 min-h-[44px] px-3.5 rounded-full text-xs font-extrabold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition-all active:scale-[0.97] whitespace-nowrap ${
                          handRaised
                            ? 'bg-amber-400/20 border-amber-300/50 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.28)]'
                            : 'bg-white/8 border-white/12 text-slate-200 hover:bg-white/14'
                        }`}
                      >
                        <Hand className="w-3.5 h-3.5" strokeWidth={2.3} />
                        <span>{handRaised ? 'Hand Raised' : 'Raise Hand'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleTakeMic}
                        className="flex-1 min-h-[44px] px-4 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.97] whitespace-nowrap"
                      >
                        <Mic className="w-3.5 h-3.5" strokeWidth={2.4} />
                        <span>Speak</span>
                      </button>
                    </>
                  )}
                </motion.div>
              </motion.div>
            )}
          </div>

          {/* Inline Create a Space Composer */}
          {!isCardSurface && createSpaceOpen && (
            <form
              onSubmit={handleStartCustomSpace}
              className="mt-3 w-full max-w-md rounded-2xl bg-[#FFFDF7] border-2 border-[#1E1B18] shadow-[4px_4px_0_#1E1B18] p-3.5 space-y-2.5 animate-fadeIn"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#1B1815]">
                  <Radio className="w-4 h-4 text-violet-600" />
                  <span>Start a Live Space</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateSpaceOpen(false)}
                  aria-label="Close Create a Space form"
                  className="w-7 h-7 rounded-lg bg-[#FAF3E1] hover:bg-[#FFD23F] border border-[#1E1B18] inline-flex items-center justify-center text-[#1B1815] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                maxLength={64}
                required
                value={spaceTitleDraft}
                onChange={(e) => setSpaceTitleDraft(e.target.value)}
                placeholder="Name your Space (e.g. Late Night Listening Party)"
                className="w-full h-10 px-3 rounded-xl bg-white border-2 border-[#1E1B18]/20 focus:border-[#1E1B18] text-sm text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none"
              />
              <input
                type="text"
                maxLength={100}
                value={spaceTopicDraft}
                onChange={(e) => setSpaceTopicDraft(e.target.value)}
                placeholder="Topic or vibe (optional)"
                className="w-full h-9 px-3 rounded-xl bg-white border-2 border-[#1E1B18]/20 focus:border-[#1E1B18] text-xs text-[#1B1815] placeholder:text-[#7A7062] focus:outline-none"
              />
              <button
                type="submit"
                className="w-full min-h-[40px] rounded-xl bg-[#34C786] hover:bg-[#23B574] text-[#151916] border-2 border-[#1E1B18] shadow-[2px_2px_0_#1E1B18] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer active:translate-y-[1px] transition-all"
              >
                <Mic className="w-3.5 h-3.5" strokeWidth={2.5} />
                <span>Start Space &amp; Go Live</span>
              </button>
            </form>
          )}
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
};
