/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Info,
  List,
  Pause,
  Play,
  Search,
  Shuffle,
  Tv,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import posterUrl from '../../assets/images/villa_reel_poster.webp';
import { watchBiggsLive } from '../../services/biggsLive';
import { createBiggsMix } from '../../services/biggsMix';
import {
  BIGGS_CHANNEL,
  MIX_CHANNEL,
  formatBroadcastDuration,
  formatChannelNumber,
  getCable99LiveOffset,
  getCable99ProgramProgress,
  getCable99ThumbUrl,
  type Cable99Channel,
  type ShopTvVisualState,
} from '../../services/cable99';
import { videoStarting } from '../../services/videoTurns';


interface YTPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  loadPlaylist: (
    opts: { list: string; listType: string; index?: number; startSeconds?: number } | string[],
    index?: number,
    startSeconds?: number
  ) => void;
  nextVideo: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo?: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (vol: number) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime?: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number | undefined>;
      events?: {
        onReady?: (ev: { target: YTPlayerInstance }) => void;
        onStateChange?: (ev: { target: YTPlayerInstance; data: number }) => void;
        onError?: (ev: { target: YTPlayerInstance; data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace | null> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace | null>((resolve) => {
    let settled = false;
    const finish = (ns: YTNamespace | null) => {
      if (settled) return;
      settled = true;
      resolve(ns);
    };

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      try {
        prevReady?.();
      } catch {
        // ignore previous callback error
      }
      finish(window.YT && typeof window.YT.Player === 'function' ? window.YT : null);
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => finish(null);
      document.head.appendChild(script);
    }

    let checks = 0;
    const poll = window.setInterval(() => {
      checks += 1;
      if (window.YT && typeof window.YT.Player === 'function') {
        window.clearInterval(poll);
        finish(window.YT);
      } else if (checks > 45) {
        window.clearInterval(poll);
        finish(null);
      }
    }, 150);
  });

  return ytApiPromise;
}

/** Puts a channel on the player: a highlights playlist latest-first, or one video at its broadcast-clock spot */
function loadChannelIntoPlayer(player: YTPlayerInstance, ch: Cable99Channel) {
  if (ch.ytQueue && ch.ytQueue.length > 0) {
    player.loadPlaylist(ch.ytQueue, 0, 0);
  } else if (ch.ytList) {
    player.loadPlaylist({ list: ch.ytList, listType: 'playlist', index: 0, startSeconds: 0 });
  } else {
    player.loadVideoById(ch.live ? { videoId: ch.yt } : { videoId: ch.yt, startSeconds: getCable99LiveOffset(ch) });
  }
}

interface ShopTvRemoteModalProps {
  /** When true, displays the full TV + Tactile Remote console; when false, the show carries on behind the 3D scene, seen through a TV's screen. */
  open: boolean;
  /** Hide the corner quick-remote bar (while keeping episode audio playing live in the background!) when another fullscreen sub-panel or Zen Mode is active. */
  suppressMiniVisual?: boolean;
  /** Biggs is in a car / out in Nashville: no remote anywhere, and the TV itself pauses muted until he's back in the house and taps it */
  awayFromHouse?: boolean;
  /** Ref to the 640×360 persistent screen element, so the scene can line it up behind the TV in view without React re-renders. */
  projectedScreenRef?: React.RefObject<HTMLDivElement | null>;
  tvState: ShopTvVisualState;
  onTvStateChange: (next: ShopTvVisualState) => void;
  /** Whether there's a picture to show on the TVs in the house */
  onPicture: (on: boolean) => void;
  onOpen: () => void;
  onClose: () => void;
  onTriggerHaptic?: (ms?: number) => void;
  /** A button on the big square remote was pressed: his thumb presses it in 3D too */
  onRemotePress?: (index: number) => void;
  /** Man cave TV only: Iron Meridian sits in this guide */
  showIronMeridian?: boolean;
  onPickIronMeridian?: () => void;
  /** Opens the TV ad sheet when tapped from the small link inside the TV surfer/guide */
  onAdvertise?: () => void;
}

const PowerGlyph = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.3"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M12 2v10" />
    <path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
  </svg>
);

/** On his channel while he's streaming */
const LiveTag = () => <span className="shrink-0 px-1.5 rounded bg-[#E11D2E] text-[10px] leading-4 font-extrabold text-white">LIVE</span>;

const OWN_SECTION = "Biggs's channels";

/** One channel in the guide: its number, what's on it and how far through that is */
const GuideRow: React.FC<{ number: string; name: string; note: string; live?: boolean; through?: number; on: boolean; onPick: () => void }> = ({
  number,
  name,
  note,
  live,
  through,
  on,
  onPick,
}) => (
  <button
    type="button"
    aria-current={on || undefined}
    onClick={onPick}
    className={`w-full min-h-[60px] -mx-2 px-2 py-2 flex items-center gap-3 rounded-lg text-left cursor-pointer ${on ? 'bg-[#123D42]' : 'hover:bg-white/8'}`}
    style={{ width: 'calc(100% + 1rem)' }}
  >
    <span className="w-10 shrink-0 text-lg font-extrabold tabular-nums text-[#78FF9B]">{number}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-bold leading-snug truncate">{name}</span>
      <span className="block text-[13px] leading-snug text-[#A8C9CC] truncate">{note}</span>
      {through !== undefined && (
        <span aria-hidden="true" className="block mt-1.5 h-[3px] rounded-full bg-white/15 overflow-hidden">
          <span className="block h-full bg-[#78FF9B]" style={{ width: `${Math.round(Math.max(0, Math.min(1, through)) * 100)}%` }} />
        </span>
      )}
    </span>
    {live && <LiveTag />}
    {on && <span className="shrink-0 text-[13px] font-bold text-[#78FF9B]">On now</span>}
  </button>
);

/**
 * Persistent Live Television + Tactile Remote Control for the 3D House.
 * Keeps a single uninterrupted 640×360 YT.Player / video node mounted at hardware-decodable
 * dimensions across Full TV mode and the house, where it sits behind the 3D scene and shows through
 * the TVs' screens, so whatever's in front of a TV is in front of the picture too.
 */
export const ShopTvRemoteModal = React.memo(function ShopTvRemoteModal({
  open,
  suppressMiniVisual = false,
  awayFromHouse = false,
  projectedScreenRef,
  tvState,
  onTvStateChange,
  onPicture,
  onOpen,
  onClose,
  onTriggerHaptic,
  onRemotePress,
  showIronMeridian,
  onPickIronMeridian,
  onAdvertise,
}: ShopTvRemoteModalProps) {
  // His own channel comes first, and goes live when he does
  const [biggsChannel, setBiggsChannel] = useState<Cable99Channel>(BIGGS_CHANNEL);
  // And one that shuffles his videos and Shorts
  const [mix] = useState(createBiggsMix);
  const [mixChannel, setMixChannel] = useState<Cable99Channel>(() => mix.next());
  const channels = useMemo(
    () => [biggsChannel, mixChannel],
    [biggsChannel, mixChannel]
  );
  // A TV left on a removed channel (801-804, 811-813) lands back on his channel
  useEffect(() => {
    const tv = tvStateRef.current;
    if (tv.mode !== 'cable99-channel') return;
    if (channels.some((c) => c.ch === tv.channelNumber)) return;
    onTvStateChange({
      ...tv,
      channelNumber: biggsChannel.ch,
      callSign: biggsChannel.call,
      title: biggsChannel.name,
      category: biggsChannel.cat,
      year: biggsChannel.year,
      ytId: biggsChannel.yt,
      dur: biggsChannel.dur,
      own: true,
      live: biggsChannel.live,
      mix: false,
      note: biggsChannel.note,
    });
  }, [channels, biggsChannel, tvState.channelNumber, tvState.mode, onTvStateChange]);
  /** The site has looked at his YouTube. Until then his channel waits, so it doesn't start on an old stream while he's live */
  const [looked, setLooked] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  // His thumb on the big square remote: glides to whichever button was tapped
  const [thumbAt, setThumbAt] = useState<{ x: number; y: number; n: number } | null>(null);
  const remoteFaceRef = useRef<HTMLElement | null>(null);
  const handleRemoteFacePress = (e: React.PointerEvent) => {
    const btn = (e.target as HTMLElement).closest('button');
    const face = remoteFaceRef.current;
    if (!btn || !face) return;
    const fr = face.getBoundingClientRect();
    const br = btn.getBoundingClientRect();
    const x = br.left + br.width / 2 - fr.left;
    const y = br.top + br.height / 2 - fr.top;
    setThumbAt((prev) => ({ x, y, n: (prev?.n ?? 0) + 1 }));
    const col = Math.min(2, Math.max(0, Math.floor((x / fr.width) * 3)));
    const row = Math.min(4, Math.max(0, Math.floor((y / fr.height) * 5)));
    onRemotePress?.(row * 3 + col);
  };
  const [guideCat, setGuideCat] = useState<string>('All');
  const [guideSearch, setGuideSearch] = useState('');
  const [volume, setVolume] = useState(80);
  const [paused, setPaused] = useState(false);
  const [signalState, setSignalState] = useState<'tuning' | 'live' | 'native' | 'error'>('tuning');
  const [needsSoundTap, setNeedsSoundTap] = useState(false);
  const [irFlash, setIrFlash] = useState(false);
  const [osdFlag, setOsdFlag] = useState<string>('TUNING...');
  const [osdVisible, setOsdVisible] = useState(true);
  const [infoBarVisible, setInfoBarVisible] = useState(true);
  const [volOsdVisible, setVolOsdVisible] = useState(false);
  const [digitBuffer, setDigitBuffer] = useState('');
  const [prevChannelNum, setPrevChannelNum] = useState<number>(MIX_CHANNEL.ch);
  const [powerFlash, setPowerFlash] = useState(false);
  const [clockTick, setClockTick] = useState(0);

  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const nativeVideoRef = useRef<HTMLVideoElement | null>(null);
  const reelVideoRef = useRef<HTMLVideoElement | null>(null);
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const tvStateRef = useRef(tvState);
  tvStateRef.current = tvState;
  const openRef = useRef(open);
  openRef.current = open;
  const awayRef = useRef(awayFromHouse);
  awayRef.current = awayFromHouse;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const channelsRef = useRef(channels);
  channelsRef.current = channels;
  const activeChannelRef = useRef<Cable99Channel | null>(null);
  const signalStateRef = useRef(signalState);
  signalStateRef.current = signalState;
  const activeEngineRef = useRef<'none' | 'yt' | 'native' | 'wclub'>('none');
  const errorSkipStreakRef = useRef(0);

  const digitTimerRef = useRef<number | null>(null);
  const osdTimerRef = useRef<number | null>(null);
  const infoTimerRef = useRef<number | null>(null);
  const volTimerRef = useRef<number | null>(null);
  const irTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const powerFlashTimerRef = useRef<number | null>(null);

  // Whether he's live — only looked up once somebody interacts with a TV.
  // Before that the TVs sit on Advertise Here and nothing YouTube boots, loads or decodes.
  const engaged = Boolean(tvState.engaged) && !awayFromHouse;
  const engagedRef = useRef(engaged);
  engagedRef.current = engaged;
  useEffect(() => {
    if (!engaged) return;
    const ready = () => setLooked(true);
    const giveUp = window.setTimeout(ready, 3500);
    const stop = watchBiggsLive(setBiggsChannel, ready);
    return () => {
      window.clearTimeout(giveUp);
      stop();
    };
  }, [engaged]);

  // Everything there is to shuffle, once somebody's watching it
  useEffect(() => {
    if (engaged && tvState.channelNumber === mixChannel.ch) mix.load();
  }, [engaged, mix, mixChannel.ch, tvState.channelNumber]);

  // On one of his channels already: the TVs change over with it
  useEffect(() => {
    const tv = tvStateRef.current;
    const on = [biggsChannel, mixChannel].find((c) => c.ch === tv.channelNumber);
    if (tv.mode !== 'cable99-channel' || !on) return;
    if (tv.ytId === on.yt && Boolean(tv.live) === Boolean(on.live) && tv.note === on.note) return;
    onTvStateChange({ ...tv, ytId: on.yt, dur: on.dur, live: on.live, note: on.note });
  }, [biggsChannel, mixChannel, onTvStateChange]);

  // Handle opening/closing the full TV console without reloading the active broadcast:
  // - If user opens the TV before the initial 900ms startup deferral finishes, boot immediately.
  // - When expanding to full screen, clear any 3D matrix3d transform.
  useEffect(() => {
    if (!open) {
      setGuideOpen(false);
      return;
    }
    if (projectedScreenRef?.current) {
      projectedScreenRef.current.style.transform = '';
    }
    // Opening the remote is the TV interaction: Advertise Here comes down, player boots
    if (!tvStateRef.current.engaged) {
      onTvStateChange({ ...tvStateRef.current, engaged: true });
    }
  }, [open, onTvStateChange, projectedScreenRef]);

  // 1Hz clock tick only when full TV info bar is visible to keep progress moving with minimal overhead
  useEffect(() => {
    if (!tvState.powered || !open) return;
    const id = window.setInterval(() => setClockTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [open, tvState.powered]);

  // Clean up timers, player, and audio context only when the entire 3D House modal unmounts
  useEffect(() => {
    return () => {
      if (digitTimerRef.current) window.clearTimeout(digitTimerRef.current);
      if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
      if (infoTimerRef.current) window.clearTimeout(infoTimerRef.current);
      if (volTimerRef.current) window.clearTimeout(volTimerRef.current);
      if (irTimerRef.current) window.clearTimeout(irTimerRef.current);
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
      if (powerFlashTimerRef.current) window.clearTimeout(powerFlashTimerRef.current);
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const activeChannel = useMemo<Cable99Channel | null>(() => {
    if (tvState.mode === 'wclub') return null;
    return channels.find((c) => c.ch === tvState.channelNumber) ?? channels[0] ?? null;
  }, [channels, tvState.channelNumber, tvState.mode]);
  activeChannelRef.current = activeChannel;

  // Soft tactile remote click + brief warm analog channel-zap static sound
  const playRemoteSound = useCallback((withStatic: boolean) => {
    if (awayRef.current || tvStateRef.current.muted || !tvStateRef.current.powered) return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(64, now + 0.02);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.03);

      if (withStatic) {
        const dur = 0.095;
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * 0.6;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1950, now);
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.024, now + 0.012);
        env.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(lp).connect(env).connect(ctx.destination);
        src.start(now);
        src.stop(now + dur + 0.01);
      }
    } catch {
      // ignore audio context errors on restricted devices
    }
  }, []);

  const blinkIr = useCallback(() => {
    setIrFlash(true);
    if (irTimerRef.current) window.clearTimeout(irTimerRef.current);
    irTimerRef.current = window.setTimeout(() => setIrFlash(false), 140);
  }, []);

  const flashChannelOsd = useCallback((flag: string, showInfo = true) => {
    setOsdFlag(flag);
    setOsdVisible(true);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => setOsdVisible(false), 2900);
    if (showInfo) {
      setInfoBarVisible(true);
      if (infoTimerRef.current) window.clearTimeout(infoTimerRef.current);
      infoTimerRef.current = window.setTimeout(() => setInfoBarVisible(false), 4000);
    }
  }, []);

  const showVolOsd = useCallback(() => {
    setVolOsdVisible(true);
    if (volTimerRef.current) window.clearTimeout(volTimerRef.current);
    volTimerRef.current = window.setTimeout(() => setVolOsdVisible(false), 2200);
  }, []);

  const stopNativeClip = useCallback(() => {
    const v = nativeVideoRef.current;
    if (!v) return;
    try {
      v.pause();
      v.removeAttribute('src');
      v.load();
    } catch {
      // ignore
    }
  }, []);

  /** First TV interaction: the Advertise Here standby comes down and the player may boot */
  const engage = useCallback(() => {
    if (awayRef.current || tvStateRef.current.engaged) return;
    onTvStateChange({ ...tvStateRef.current, engaged: true });
  }, [onTvStateChange]);

  /** Player fully unloaded — no iframe, no decode — back to Advertise Here */
  const unloadPlayer = useCallback(() => {
    activeEngineRef.current = 'none';
    if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.mute();
        ytPlayerRef.current.stopVideo?.();
        ytPlayerRef.current.destroy();
      } catch {
        // ignore
      }
      ytPlayerRef.current = null;
      ytReadyRef.current = false;
    }
    if (ytHostRef.current) ytHostRef.current.innerHTML = '';
    stopNativeClip();
    if (reelVideoRef.current) {
      reelVideoRef.current.muted = true;
      reelVideoRef.current.pause();
      reelVideoRef.current.removeAttribute('src');
      reelVideoRef.current.load();
    }
    setSignalState('tuning');
    setNeedsSoundTap(false);
  }, [stopNativeClip]);

  const disengage = useCallback(() => {
    unloadPlayer();
    if (tvStateRef.current.engaged) {
      onTvStateChange({ ...tvStateRef.current, engaged: false, muted: true });
    }
  }, [onTvStateChange, unloadPlayer]);

  const startNativeFallback = useCallback(
    (ch: Cable99Channel) => {
      if (awayRef.current || !ch.fallback) return false;
      const v = nativeVideoRef.current;
      if (!v) return false;
      activeEngineRef.current = 'native';
      try {
        ytPlayerRef.current?.mute();
        ytPlayerRef.current?.stopVideo?.();
        ytPlayerRef.current?.pauseVideo();
      } catch {
        // ignore
      }
      v.src = ch.fallback;
      v.muted = Boolean(tvStateRef.current.muted);
      v.volume = Math.max(0, Math.min(1, volumeRef.current / 100));
      v.loop = true;
      v.playsInline = true;
      v.load();

      const onPlaying = () => {
        if (
          activeEngineRef.current !== 'native' ||
          tvStateRef.current.channelNumber !== ch.ch ||
          !tvStateRef.current.powered
        ) {
          return;
        }
        setSignalState('native');
        errorSkipStreakRef.current = 0;
        flashChannelOsd('LIVE', true);
      };

      videoStarting();
      const playPromise = v.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(onPlaying)
          .catch(() => {
            v.muted = true;
            if (!tvStateRef.current.muted) setNeedsSoundTap(true);
            void v
              .play()
              .then(onPlaying)
              .catch(() => setSignalState('error'));
          });
      } else {
        onPlaying();
      }
      return true;
    },
    [flashChannelOsd]
  );

  // Tune a Cable 99 channel on the live television
  const tuneCableChannel = useCallback(
    (ch: Cable99Channel, opts?: { silent?: boolean; keepStreak?: boolean }) => {
      engage();
      if (!opts?.silent) {
        onTriggerHaptic?.(7);
        blinkIr();
        playRemoteSound(true);
      }
      if (!opts?.keepStreak) {
        errorSkipStreakRef.current = 0;
      }
      setGuideOpen(false);
      setPaused(false);
      // Picking the shuffle again while it's on is asking for another one
      if (ch.mix && tvStateRef.current.powered && tvStateRef.current.channelNumber === ch.ch) {
        setMixChannel(mix.next());
        return;
      }
      setPrevChannelNum(tvStateRef.current.channelNumber);
      setSignalState('tuning');
      stopNativeClip();
      onTvStateChange({
        powered: true,
        engaged: true,
        mode: 'cable99-channel',
        channelNumber: ch.ch,
        callSign: ch.call,
        title: ch.name,
        category: ch.cat,
        year: ch.year,
        ytId: ch.yt,
        dur: ch.dur,
        fallbackUrl: ch.fallback,
        muted: tvStateRef.current.muted,
        own: ch.own,
        note: ch.note,
        live: ch.live,
        mix: ch.mix,
      });
      flashChannelOsd('TUNING...', true);
    },
    [blinkIr, engage, flashChannelOsd, mix, onTriggerHaptic, onTvStateChange, playRemoteSound, stopNativeClip]
  );

  const tuneWClubTv = useCallback(() => {
    engage();
    onTriggerHaptic?.(7);
    blinkIr();
    playRemoteSound(true);
    errorSkipStreakRef.current = 0;
    setGuideOpen(false);
    setPaused(false);
    setNeedsSoundTap(false);
    setPrevChannelNum(tvStateRef.current.channelNumber);
    activeEngineRef.current = 'wclub';
    stopNativeClip();
    try {
      ytPlayerRef.current?.mute();
      ytPlayerRef.current?.stopVideo?.();
      ytPlayerRef.current?.pauseVideo();
    } catch {
      // ignore
    }
    setSignalState('live');
    onTvStateChange({
      powered: true,
      engaged: true,
      mode: 'wclub',
      channelNumber: 0,
      callSign: 'WCLB',
      title: 'W Club TV · 360° Reveal',
      category: 'House',
      muted: tvStateRef.current.muted,
    });
    flashChannelOsd('LIVE', true);
  }, [blinkIr, engage, flashChannelOsd, onTriggerHaptic, onTvStateChange, playRemoteSound, stopNativeClip]);

  const handleChannelFailure = useCallback(
    (failedCh: Cable99Channel) => {
      if (
        awayRef.current ||
        !tvStateRef.current.powered ||
        tvStateRef.current.mode !== 'cable99-channel' ||
        tvStateRef.current.channelNumber !== failedCh.ch
      ) {
        return;
      }
      // One of his that can't be shown here: on to another
      if (failedCh.mix && errorSkipStreakRef.current < 6) {
        errorSkipStreakRef.current += 1;
        setMixChannel(mix.next());
        return;
      }
      if (failedCh.fallback && startNativeFallback(failedCh)) {
        return;
      }
      const list = channelsRef.current;
      if (errorSkipStreakRef.current < 4 && list.length > 1) {
        errorSkipStreakRef.current += 1;
        const idx = list.findIndex((c) => c.ch === failedCh.ch);
        const nextCh = list[(idx + 1) % list.length];
        if (nextCh) {
          flashChannelOsd('NEXT SIGNAL...', false);
          window.setTimeout(() => {
            if (
              tvStateRef.current.powered &&
              tvStateRef.current.mode === 'cable99-channel' &&
              tvStateRef.current.channelNumber === failedCh.ch
            ) {
              tuneCableChannel(nextCh, { silent: true, keepStreak: true });
            }
          }, 380);
          return;
        }
      }
      setSignalState('error');
      flashChannelOsd('NO SIGNAL', true);
    },
    [flashChannelOsd, mix, startNativeFallback, tuneCableChannel]
  );

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  /** They want sound, and only a tap on the player itself will do */
  const soundTapRef = useRef(needsSoundTap);
  soundTapRef.current = needsSoundTap;
  const soundTriedAt = useRef(-1e9);
  const lastNudge = useRef(-1e9);
  const nudges = useRef(0);
  /** Turning the sound on from here stopped the show */
  const soundBlocked = useRef(false);

  /**
   * Gets the show going again when it has stopped and nobody paused it. iPhones stop a video that was playing quietly
   * the moment its sound is turned on from outside the player, so it carries on without sound and asks for a tap.
   */
  const keepPlaying = useCallback(() => {
    const player = ytPlayerRef.current;
    if (awayRef.current || !player || !ytReadyRef.current || pausedRef.current || document.hidden) return;
    if (activeEngineRef.current !== 'yt' || !tvStateRef.current.powered || tvStateRef.current.mode !== 'cable99-channel') return;
    const now = performance.now();
    if (now - lastNudge.current < 400) return;
    try {
      const state = player.getPlayerState();
      if (state === 1 || state === 3 || state === 0) return;
      lastNudge.current = now;
      nudges.current += 1;
      // One that hasn't begun yet may only be slow to load
      if (!tvStateRef.current.muted && !player.isMuted() && (state === 2 || nudges.current > 1)) {
        player.mute();
        soundBlocked.current = state === 2;
        setNeedsSoundTap(true);
      } else if (!tvStateRef.current.muted && soundTapRef.current && now - soundTriedAt.current > 2500) {
        // Their tap on the player stopped it. It has a tap to go on now, so the sound can come with it
        soundTriedAt.current = now;
        player.unMute();
        player.setVolume(volumeRef.current);
      }
      videoStarting();
      player.playVideo();
    } catch {
      // ignore
    }
  }, []);

  // Looks in on it every couple of seconds: stopped, stuck, or the sound has come on
  useEffect(() => {
    if (!engaged || awayFromHouse || !tvState.powered || tvState.mode !== 'cable99-channel') return;
    let at = -1;
    let stuckFor = 0;
    const look = () => {
      const player = ytPlayerRef.current;
      if (!player || !ytReadyRef.current || activeEngineRef.current !== 'yt' || pausedRef.current || document.hidden) {
        stuckFor = 0;
        return;
      }
      try {
        if (player.getPlayerState() === 1 && !player.isMuted()) {
          soundBlocked.current = false;
          if (soundTapRef.current) setNeedsSoundTap(false);
        }
        const time = player.getCurrentTime?.() ?? 0;
        stuckFor = Math.abs(time - at) < 0.05 ? stuckFor + 1 : 0;
        at = time;
        const on = activeChannelRef.current;
        if (stuckFor >= 12 && on) {
          // Half a minute on the same picture: fetch it again from there
          stuckFor = 0;
          if (on.ytList || on.ytQueue) player.nextVideo();
          else player.loadVideoById(on.live ? { videoId: on.yt } : { videoId: on.yt, startSeconds: Math.max(0, Math.floor(time)) });
        } else keepPlaying();
      } catch {
        // ignore
      }
    };
    const timer = window.setInterval(look, 2500);
    const back = () => {
      if (!document.hidden) window.setTimeout(look, 300);
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', back);
    };
  }, [awayFromHouse, keepPlaying, tvState.mode, tvState.powered]);

  useEffect(() => {
    onPicture(engaged && !awayFromHouse && tvState.powered && tvState.mode === 'cable99-channel' && !open && (signalState === 'live' || signalState === 'native'));
  }, [awayFromHouse, engaged, onPicture, open, signalState, tvState.mode, tvState.powered]);

  const failRef = useRef(handleChannelFailure);
  failRef.current = handleChannelFailure;
  /** What's on. The channels are looked up again now and then, and the same show shouldn't start over when they are */
  const showing = activeChannel
    ? `${activeChannel.ch}|${activeChannel.yt}|${activeChannel.ytList ?? ''}|${activeChannel.ytQueue?.join(',') ?? ''}|${activeChannel.live ? 'live' : ''}`
    : '';
  const waiting = Boolean(activeChannel?.own && !activeChannel.mix && !looked);

  // YouTube IFrame Player engine. It boots ONLY after a TV interaction (engaged):
  // on house open the TVs show Advertise Here and no player loads or decodes.
  useEffect(() => {
    const activeChannel = activeChannelRef.current;
    if (!engaged) {
      unloadPlayer();
      return;
    }
    if (!tvState.powered || tvState.mode !== 'cable99-channel' || !activeChannel) {
      activeEngineRef.current = tvState.powered && tvState.mode === 'wclub' ? 'wclub' : 'none';
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.mute();
          ytPlayerRef.current.stopVideo?.();
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      stopNativeClip();
      return;
    }

    if (waiting) return;
    const ch = activeChannel;
    const startSeconds = getCable99LiveOffset(ch);
    let cancelled = false;

    activeEngineRef.current = 'yt';
    setSignalState('tuning');
    setOsdFlag('TUNING...');
    stopNativeClip();

    if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    const armFallbackTimeout = () => {
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = window.setTimeout(() => {
        if (cancelled || activeEngineRef.current !== 'yt') return;
        if (signalStateRef.current !== 'tuning') return;
        // If YouTube is actively playing or still buffering cleanly, don't cut away to a mismatched clip
        try {
          const st = ytPlayerRef.current?.getPlayerState?.();
          if (st === 1) {
            setSignalState('live');
            return;
          }
          if (st === 3) {
            // Give buffering one extra grace window before declaring failure
            fallbackTimerRef.current = window.setTimeout(() => {
              if (!cancelled && activeEngineRef.current === 'yt' && signalStateRef.current === 'tuning') {
                failRef.current(ch);
              }
            }, 4500);
            return;
          }
        } catch {
          // ignore
        }
        failRef.current(ch);
      }, 7500);
    };

    const applyChannelToPlayer = (player: YTPlayerInstance) => {
      try {
        loadChannelIntoPlayer(player, ch);
        if (awayRef.current) {
          player.mute();
          player.pauseVideo();
          return;
        }
        if (tvStateRef.current.muted) {
          player.mute();
        } else {
          player.unMute();
          player.setVolume(volumeRef.current);
        }
        videoStarting();
        player.playVideo();
      } catch {
        failRef.current(ch);
      }
    };

    const bootPlayer = async () => {
      if (cancelled || activeEngineRef.current !== 'yt') return;
      armFallbackTimeout();
      const YT = await loadYouTubeIframeApi();
      if (cancelled || activeEngineRef.current !== 'yt') return;
      if (!YT || !ytHostRef.current) {
        failRef.current(ch);
        return;
      }

      if (ytPlayerRef.current) {
        if (ytReadyRef.current) {
          applyChannelToPlayer(ytPlayerRef.current);
        }
        return;
      }

      ytHostRef.current.innerHTML = '';
      const mountDiv = document.createElement('div');
      mountDiv.className = 'w-full h-full';
      ytHostRef.current.appendChild(mountDiv);

      const origin =
        typeof window !== 'undefined' && window.location.origin.startsWith('http')
          ? window.location.origin
          : undefined;

      ytReadyRef.current = false;
      ytPlayerRef.current = new YT.Player(mountDiv, {
        width: '100%',
        height: '100%',
        videoId: ch.yt,
        playerVars: {
          autoplay: 1,
          mute: tvStateRef.current.muted ? 1 : 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          iv_load_policy: 3,
          start: ch.live || ch.ytList || ch.ytQueue ? undefined : startSeconds,
          list: ch.ytList,
          listType: ch.ytList ? 'playlist' : undefined,
          origin,
        },
        events: {
          onReady: (ev) => {
            ytReadyRef.current = true;
            // Whatever's on by now, which may not be what was on when this started loading
            if (
              awayRef.current ||
              activeEngineRef.current !== 'yt' ||
              !tvStateRef.current.powered ||
              tvStateRef.current.mode !== 'cable99-channel'
            ) {
              try {
                ev.target.mute();
                ev.target.stopVideo?.();
                ev.target.pauseVideo();
              } catch {
                // ignore
              }
              return;
            }
            const cur = activeChannelRef.current;
            if (cur && (cur.ch !== ch.ch || cur.yt !== ch.yt || cur.ytList !== ch.ytList || cur.ytQueue !== ch.ytQueue)) {
              loadChannelIntoPlayer(ev.target, cur);
            }
            if (tvStateRef.current.muted) {
              ev.target.mute();
            } else {
              ev.target.unMute();
              ev.target.setVolume(volumeRef.current);
            }
            ev.target.playVideo();

            window.setTimeout(() => {
              const p = ytPlayerRef.current;
              if (
                !p ||
                !ytReadyRef.current ||
                activeEngineRef.current !== 'yt' ||
                !tvStateRef.current.powered ||
                tvStateRef.current.mode !== 'cable99-channel'
              ) {
                return;
              }
              try {
                const st = p.getPlayerState();
                if (st !== YT.PlayerState.PLAYING && st !== YT.PlayerState.BUFFERING) {
                  p.mute();
                  p.playVideo();
                  if (!tvStateRef.current.muted) setNeedsSoundTap(true);
                }
              } catch {
                // ignore
              }
            }, 950);
          },
          onStateChange: (ev) => {
            if (
              awayRef.current ||
              activeEngineRef.current !== 'yt' ||
              !tvStateRef.current.powered ||
              tvStateRef.current.mode !== 'cable99-channel'
            ) {
              if (ev.data === YT.PlayerState.PLAYING || ev.data === YT.PlayerState.BUFFERING) {
                try {
                  ev.target.mute();
                  ev.target.stopVideo?.();
                  ev.target.pauseVideo();
                } catch {
                  // ignore
                }
              }
              return;
            }
            if (ev.data === YT.PlayerState.PLAYING || ev.data === YT.PlayerState.BUFFERING) videoStarting();
            if (ev.data === YT.PlayerState.PLAYING) {
              if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
              stopNativeClip();
              errorSkipStreakRef.current = 0;
              nudges.current = 0;
              setSignalState('live');
              setPaused(false);
              try {
                setNeedsSoundTap(!tvStateRef.current.muted && ev.target.isMuted());
              } catch {
                // ignore
              }
              flashChannelOsd('LIVE', false);
            } else if (ev.data === YT.PlayerState.BUFFERING) {
              setOsdFlag('TUNING...');
            } else if (ev.data === YT.PlayerState.PAUSED) {
              // Give it a moment, in case it's them on the remote or it's only skipping
              window.setTimeout(keepPlaying, 350);
            } else if (ev.data === YT.PlayerState.ENDED) {
              const cur = activeChannelRef.current;
              const next = cur?.mix ? mix.next() : null;
              if (next && next.yt !== cur?.yt) {
                setMixChannel(next);
                return;
              }
              try {
                // A highlights playlist runs itself video to video; at the end, start it over from the latest
                if (cur?.ytList || cur?.ytQueue) loadChannelIntoPlayer(ev.target, cur);
                else ev.target.seekTo(0, true);
                ev.target.playVideo();
              } catch {
                // ignore
              }
            }
          },
          onError: () => {
            if (activeEngineRef.current !== 'yt') return;
            const cur = activeChannelRef.current;
            // A league blocked this one video from playing here: skip to the next highlight, stay on the channel
            if ((cur?.ytList || cur?.ytQueue) && errorSkipStreakRef.current < 12) {
              errorSkipStreakRef.current += 1;
              try {
                ytPlayerRef.current?.nextVideo();
                return;
              } catch {
                // fall through to the channel failure path
              }
            }
            if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
            if (cur) failRef.current(cur);
          },
        },
      });
    };

    // Interaction already happened (engaged), so boot straight away
    void bootPlayer();

    return () => {
      cancelled = true;
        if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    };
  }, [engaged, flashChannelOsd, keepPlaying, mix, showing, stopNativeClip, tvState.mode, tvState.powered, unloadPlayer, waiting]);

  // Real animated CRT analog static snow canvas while tuning (only when full TV screen is open)
  const showStaticSnow =
    open &&
    tvState.powered &&
    tvState.mode === 'cable99-channel' &&
    (signalState === 'tuning' || signalState === 'error');

  useEffect(() => {
    if (!showStaticSnow) return;

    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const imgBuf = ctx.createImageData(w, h);
    const px32 = new Uint32Array(imgBuf.data.buffer);
    let rafId = 0;
    let lastTs = 0;

    const tick = (ts: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (ts - lastTs < 48) return;
      lastTs = ts;
      const rollY = (((ts * 0.05) % (h + 24)) - 12) | 0;
      for (let y = 0; y < h; y += 1) {
        const row = y * w;
        const inRoll = Math.abs(y - rollY) < 6;
        const scan = y & 1 ? 0.84 : 1;
        for (let x = 0; x < w; x += 1) {
          const v = (Math.random() * 124 + (inRoll ? 42 : 0)) * scan;
          const r = Math.min(255, (v * 0.94 + 8) | 0);
          const g = Math.min(255, (v * 0.98 + 12) | 0);
          const b = Math.min(255, (v * 1.04 + 16) | 0);
          px32[row + x] = (255 << 24) | (b << 16) | (g << 8) | r;
        }
      }
      ctx.putImageData(imgBuf, 0, 0);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [showStaticSnow]);

  // Sync W Club TV reel video volume & mute
  useEffect(() => {
    const v = reelVideoRef.current;
    if (!v || tvState.mode !== 'wclub') return;
    v.muted = Boolean(tvState.muted || awayFromHouse);
    v.volume = Math.max(0, Math.min(1, volume / 100));
    if (awayFromHouse) v.pause();
  }, [awayFromHouse, tvState.mode, tvState.muted, volume]);

  const categories = useMemo(() => {
    const seen = new Set<string>();
    channels.forEach((c) => seen.add(c.cat));
    return ['All', ...Array.from(seen)];
  }, [channels]);

  const filteredChannels = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    return channels.filter((c) => {
      if (guideCat !== 'All' && c.cat !== guideCat) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.call.toLowerCase().includes(q) ||
        c.cat.toLowerCase().includes(q) ||
        String(c.ch).includes(q) ||
        String(c.year).includes(q)
      );
    });
  }, [channels, guideCat, guideSearch]);

  /** His own channels first, then each kind together */
  const guideSections = useMemo(() => {
    const own = filteredChannels.filter((c) => c.own);
    const kinds = new Map<string, Cable99Channel[]>();
    filteredChannels.filter((c) => !c.own).forEach((c) => kinds.set(c.cat, [...(kinds.get(c.cat) ?? []), c]));
    const rest = [...kinds].map(([title, list]) => ({ title, list }));
    return own.length > 0 || (guideCat === 'All' && !guideSearch.trim()) ? [{ title: OWN_SECTION, list: own }, ...rest] : rest;
  }, [filteredChannels, guideCat, guideSearch]);
  const guideListRef = useRef<HTMLDivElement>(null);
  const openGuide = () => {
    engage();
    setGuideCat('All');
    setGuideSearch('');
    setGuideOpen(true);
  };
  // Opens at what's on, and keeps the times right while it's up
  useEffect(() => {
    if (!guideOpen) return;
    const list = guideListRef.current;
    const on = list?.querySelector<HTMLElement>('[aria-current="true"]')?.closest('li');
    // Unless that's in sight already
    if (list && on && on.offsetTop + on.offsetHeight > list.clientHeight) list.scrollTop = on.offsetTop - 60;
    const timer = window.setInterval(() => setClockTick((t) => t + 1), 20000);
    return () => window.clearInterval(timer);
  }, [guideOpen]);

  const handleTogglePower = useCallback(() => {
    onTriggerHaptic?.(10);
    blinkIr();
    setGuideOpen(false);
    setPowerFlash(true);
    if (powerFlashTimerRef.current) window.clearTimeout(powerFlashTimerRef.current);
    powerFlashTimerRef.current = window.setTimeout(() => setPowerFlash(false), 260);

    const nextPowered = !tvStateRef.current.powered;
    if (nextPowered) {
      playRemoteSound(true);
      onTvStateChange({ ...tvStateRef.current, powered: true, engaged: true });
      flashChannelOsd('TUNING...', true);
    } else {
      playRemoteSound(false);
      unloadPlayer();
      onTvStateChange({ ...tvStateRef.current, powered: false, engaged: false, muted: true });
    }
  }, [blinkIr, flashChannelOsd, onTriggerHaptic, onTvStateChange, playRemoteSound, unloadPlayer]);

  const handleStepChannel = useCallback(
    (delta: -1 | 1) => {
      const list = channelsRef.current;
      if (list.length === 0) return;
      if (!tvStateRef.current.powered) {
        const current = list.find((c) => c.ch === tvStateRef.current.channelNumber) ?? list[0];
        if (current) tuneCableChannel(current);
        return;
      }
      if (tvStateRef.current.mode === 'wclub') {
        const target = delta > 0 ? list[0] : list[list.length - 1];
        if (target) tuneCableChannel(target);
        return;
      }
      const idx = list.findIndex((c) => c.ch === tvStateRef.current.channelNumber);
      if (idx < 0) {
        tuneCableChannel(list[0]);
        return;
      }
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= list.length) {
        tuneWClubTv();
        return;
      }
      tuneCableChannel(list[nextIdx]);
    },
    [tuneCableChannel, tuneWClubTv]
  );

  const handleShuffle = useCallback(() => {
    const list = channelsRef.current;
    if (list.length === 0) return;
    const pool = list.filter((c) => c.ch !== tvStateRef.current.channelNumber);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? list[0];
    if (pick) tuneCableChannel(pick);
  }, [tuneCableChannel]);

  const handleLastChannel = useCallback(() => {
    if (prevChannelNum === 0) {
      tuneWClubTv();
      return;
    }
    const found = channelsRef.current.find((c) => c.ch === prevChannelNum);
    if (found) tuneCableChannel(found);
  }, [prevChannelNum, tuneCableChannel, tuneWClubTv]);

  const commitChannelDigits = useCallback(
    (digits: string) => {
      const parsed = Number.parseInt(digits, 10);
      setDigitBuffer('');
      if (Number.isNaN(parsed)) return;
      if (parsed === 0) {
        tuneWClubTv();
        return;
      }
      const list = channelsRef.current;
      const exact = list.find((c) => c.ch === parsed);
      if (exact) {
        tuneCableChannel(exact);
        return;
      }
      const nearest = list.reduce(
        (best, cur) => (Math.abs(cur.ch - parsed) < Math.abs(best.ch - parsed) ? cur : best),
        list[0]
      );
      if (nearest) tuneCableChannel(nearest);
    },
    [tuneCableChannel, tuneWClubTv]
  );

  const handleDigitPress = useCallback(
    (digit: string) => {
      onTriggerHaptic?.(5);
      blinkIr();
      playRemoteSound(false);
      if (digitTimerRef.current) window.clearTimeout(digitTimerRef.current);
      const next = (digitBuffer + digit).slice(-3);
      setDigitBuffer(next);
      setOsdVisible(true);
      setOsdFlag('TUNING');
      if (next.length >= 3) {
        commitChannelDigits(next);
      } else {
        digitTimerRef.current = window.setTimeout(() => {
          commitChannelDigits(next);
        }, 850);
      }
    },
    [blinkIr, commitChannelDigits, digitBuffer, onTriggerHaptic, playRemoteSound]
  );

  const applySoundState = useCallback((nextMuted: boolean, nextVol: number) => {
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        if (nextMuted) ytPlayerRef.current.mute();
        else {
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(nextVol);
        }
      } catch {
        // ignore
      }
    }
    if (nativeVideoRef.current) {
      nativeVideoRef.current.muted = nextMuted;
      nativeVideoRef.current.volume = nextVol / 100;
    }
    if (reelVideoRef.current) {
      reelVideoRef.current.muted = nextMuted;
      reelVideoRef.current.volume = nextVol / 100;
    }
    if (!nextMuted) setNeedsSoundTap(false);
  }, []);

  /** Back in the house and he tapped for it: the show carries on from here */
  const resumeTv = useCallback(() => {
    if (awayRef.current || !tvStateRef.current.powered) return;
    setPaused(false);
    if (tvStateRef.current.mode === 'wclub') {
      void reelVideoRef.current?.play().catch(() => {});
    } else if (signalStateRef.current === 'native' && nativeVideoRef.current?.getAttribute('src')) {
      void nativeVideoRef.current.play().catch(() => {});
    } else if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        const on = activeChannelRef.current;
        if (on?.live) ytPlayerRef.current.loadVideoById({ videoId: on.yt });
        else ytPlayerRef.current.playVideo();
      } catch {
        // ignore
      }
    }
  }, []);

  // In the car / out in Nashville the house TV stays home: remote and guide
  // gone, player unloaded, TVs back on Advertise Here. Coming back does not
  // restart it — it waits on standby until he interacts with a TV again.
  useEffect(() => {
    if (!awayFromHouse) return;
    setGuideOpen(false);
    setPaused(true);
    setNeedsSoundTap(false);
    disengage();
  }, [awayFromHouse, disengage]);

  const handleUnmuteTap = useCallback(() => {
    onTriggerHaptic?.(6);
    blinkIr();
    const nextVol = volumeRef.current > 0 ? volumeRef.current : 75;
    if (volumeRef.current === 0) setVolume(nextVol);
    onTvStateChange({ ...tvStateRef.current, muted: false });
    applySoundState(false, nextVol);
    resumeTv();
    showVolOsd();
  }, [applySoundState, blinkIr, onTriggerHaptic, onTvStateChange, resumeTv, showVolOsd]);

  // Opening the TV starts the show muted — sound only when Mike turns it on himself.
  // Closing the remote leaves the show going on the TVs in the house.
  // If the sound never came on, it goes back to quiet instead of asking for a tap that can't be made from there
  useEffect(() => {
    if (open && !awayFromHouse) {
      resumeTv();
    } else if (!open && soundTapRef.current && !tvStateRef.current.muted) {
      onTvStateChange({ ...tvStateRef.current, muted: true });
      applySoundState(true, volumeRef.current);
      setNeedsSoundTap(false);
    }
  }, [open, awayFromHouse, applySoundState, onTvStateChange, resumeTv]);

  // Turned quiet from outside, when his music comes on
  useEffect(() => {
    if (!tvState.muted) return;
    applySoundState(true, volumeRef.current);
    setNeedsSoundTap(false);
  }, [applySoundState, tvState.muted]);

  const handleToggleMute = useCallback(() => {
    onTriggerHaptic?.(6);
    blinkIr();
    const nextMuted = needsSoundTap ? false : !tvStateRef.current.muted;
    onTvStateChange({ ...tvStateRef.current, muted: nextMuted });
    applySoundState(nextMuted, volumeRef.current);
    if (!nextMuted) resumeTv();
    showVolOsd();
  }, [applySoundState, blinkIr, needsSoundTap, onTriggerHaptic, onTvStateChange, resumeTv, showVolOsd]);

  const handleVolumeStep = useCallback(
    (delta: number) => {
      onTriggerHaptic?.(5);
      blinkIr();
      playRemoteSound(false);
      const nextVol = Math.max(0, Math.min(100, volumeRef.current + delta));
      setVolume(nextVol);
      const shouldMute = nextVol === 0;
      if (tvStateRef.current.muted !== shouldMute) {
        onTvStateChange({ ...tvStateRef.current, muted: shouldMute });
      }
      applySoundState(shouldMute, nextVol);
      showVolOsd();
    },
    [applySoundState, blinkIr, onTriggerHaptic, onTvStateChange, playRemoteSound, showVolOsd]
  );

  const handleTogglePause = useCallback(() => {
    onTriggerHaptic?.(6);
    blinkIr();
    playRemoteSound(false);
    if (!tvStateRef.current.powered) return;
    const nextPaused = !paused;
    setPaused(nextPaused);
    if (tvStateRef.current.mode === 'cable99-channel') {
      if (signalStateRef.current === 'native' && nativeVideoRef.current) {
        if (nextPaused) nativeVideoRef.current.pause();
        else void nativeVideoRef.current.play().catch(() => {});
      } else if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          const on = activeChannelRef.current;
          if (nextPaused) ytPlayerRef.current.pauseVideo();
          else if (on?.live) ytPlayerRef.current.loadVideoById({ videoId: on.yt }); // back to what's happening now
          else ytPlayerRef.current.playVideo();
        } catch {
          // ignore
        }
      }
    } else if (reelVideoRef.current) {
      if (nextPaused) reelVideoRef.current.pause();
      else void reelVideoRef.current.play().catch(() => {});
    }
    flashChannelOsd(nextPaused ? 'PAUSED' : 'LIVE', false);
  }, [blinkIr, flashChannelOsd, onTriggerHaptic, paused, playRemoteSound]);

  const handleToggleInfo = useCallback(() => {
    onTriggerHaptic?.(5);
    blinkIr();
    playRemoteSound(false);
    if (!tvStateRef.current.powered) return;
    setInfoBarVisible((v) => {
      const next = !v;
      if (infoTimerRef.current) window.clearTimeout(infoTimerRef.current);
      if (next) {
        infoTimerRef.current = window.setTimeout(() => setInfoBarVisible(false), 4500);
      }
      return next;
    });
    setOsdVisible(true);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => setOsdVisible(false), 3000);
  }, [blinkIr, onTriggerHaptic, playRemoteSound]);

  // Remote keyboard shortcuts ONLY attach while the full TV Remote console is open
  // so WASD / Arrow / Escape keys in the 3D House & other POVs stay 100% unobstructed.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setGuideOpen(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (guideOpen) setGuideOpen(false);
        else onClose();
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepChannel(1);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepChannel(-1);
      } else if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigitPress(e.key);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        handleToggleMute();
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleShuffle();
      } else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setGuideOpen((isOpen) => !isOpen);
      } else if (e.key.toLowerCase() === 'i') {
        e.preventDefault();
        handleToggleInfo();
      } else if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handleTogglePower();
      } else if (e.key === ' ') {
        e.preventDefault();
        handleTogglePause();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [
    guideOpen,
    handleDigitPress,
    handleShuffle,
    handleStepChannel,
    handleToggleInfo,
    handleToggleMute,
    handleTogglePause,
    handleTogglePower,
    onClose,
    open,
  ]);

  const volBars = Math.round((tvState.muted || needsSoundTap ? 0 : volume) / 10);
  const broadcastProgress = useMemo(() => {
    void clockTick;
    if (!activeChannel || tvState.mode !== 'cable99-channel') return 0;
    return getCable99ProgramProgress(activeChannel);
  }, [activeChannel, clockTick, tvState.mode]);
  const liveElapsedText = useMemo(() => {
    void clockTick;
    if (!activeChannel || tvState.mode !== 'cable99-channel') return '';
    if (activeChannel.live || activeChannel.mix) return '';
    return `${formatBroadcastDuration(getCable99LiveOffset(activeChannel))} / ${formatBroadcastDuration(activeChannel.dur)}`;
  }, [activeChannel, clockTick, tvState.mode]);

  const showQuickBar = !open && !suppressMiniVisual && !awayFromHouse;

  return (
    <>
      <div
        data-villa-panel={open ? 'true' : undefined}
        className={
          open
            ? 'fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 lg:p-6'
            : 'pointer-events-none fixed inset-0 z-0 overflow-hidden'
        }
      >
        {/* Dim backdrop ONLY when Full TV Remote console is open */}
        {open && (
          <div
            aria-hidden="true"
            onClick={onClose}
            className="absolute inset-0 bg-[#040D0F]/80"
          />
        )}

        {/* UNIFIED PERSISTENT TV CONTAINER — keeps YT.Player & video nodes mounted at real 640×360 dimensions with ZERO freeze-frame */}
        <section
          role={open ? 'dialog' : 'region'}
          aria-modal={open ? 'true' : undefined}
          aria-label="House TV Remote Control"
          onPointerDown={(e) => {
            if (open) e.stopPropagation();
          }}
          onWheel={(e) => {
            if (open) e.stopPropagation();
          }}
          className={
            open
              ? 'relative z-10 w-full max-w-5xl max-h-[94dvh] flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[#071619] border border-[#D8B15A]/45 text-white shadow-[0_28px_72px_rgba(0,0,0,0.75)] pb-[env(safe-area-inset-bottom,0px)]'
              : 'pointer-events-none fixed inset-0'
          }
        >
          {/* LEFT / PRIMARY TELEVISION COLUMN */}
          <div className={open ? 'flex-1 min-w-0 flex flex-col bg-[#061316]' : 'pointer-events-none fixed inset-0'}>
            {/* FULL MODAL HEADER */}
            {open && (
              <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-[#0A2024]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-[#113A3F] border border-[#D8B15A]/45 text-[#F4D482] flex items-center justify-center shrink-0">
                    <Tv className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold tracking-tight text-white truncate">
                      {tvState.powered
                        ? tvState.mode === 'wclub'
                          ? 'CH 000 · W Club TV'
                          : `CH ${formatChannelNumber(tvState.channelNumber)} · ${tvState.title}`
                        : 'Shop TV · Standby'}
                    </h2>
                    <p className="text-[11px] text-[#A8C9CC] truncate tabular-nums">
                      {tvState.powered
                        ? tvState.mode === 'wclub'
                          ? 'WCLB · Plays continuously in background across all POVs'
                          : tvState.own
                          ? tvState.note
                          : `${tvState.callSign} · ${activeChannel?.cat ?? 'House TV'} · ${tvState.year ?? 2000} · Keeps playing live on the 3D TVs & across all POVs`
                        : 'Press Power on the remote to turn on the TV'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic?.(6);
                      onClose();
                    }}
                    aria-label="Minimize TV to background and return to 3D House"
                    title="Keep playing in background"
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl bg-white/10 hover:bg-white/18 active:scale-95 text-white flex items-center justify-center transition-transform cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* PERSISTENT 16:9 LIVE TELEVISION SCREEN (NEVER UNMOUNTS — PROJECTS AT 640×360 ONTO 3D SHOP TV OR WAITS BEHIND THE SCENE, NEVER OFF THE PAGE, WHERE PHONES STOP IT) */}
            <div
              className={
                open
                  ? 'p-2.5 sm:p-3.5 bg-[#050C0E] flex-1 flex flex-col justify-center'
                  : 'pointer-events-none fixed inset-0 overflow-hidden'
              }
            >
              <div
                ref={projectedScreenRef}
                style={
                  open
                    ? undefined
                    : {
                        transformOrigin: '0 0',
                        transform: 'scale(0.3)',
                      }
                }
                className={
                  open
                    ? 'relative w-full aspect-video rounded-xl bg-black overflow-hidden border-[3px] border-[#1D282D] shadow-[inset_0_0_24px_rgba(0,0,0,0.9),0_12px_36px_rgba(0,0,0,0.6)]'
                    : 'fixed top-0 left-0 w-[640px] h-[360px] overflow-hidden pointer-events-none bg-black'
                }
              >
                {/* Persistent YouTube Live TV Engine (always opacity-100 while active/tuning so hardware video decoder never freezes!) */}
                <div
                  className={`absolute inset-0 ${open && needsSoundTap ? 'pointer-events-auto' : 'pointer-events-none'} ${
                    tvState.powered &&
                    tvState.mode === 'cable99-channel' &&
                    signalState !== 'native' &&
                    signalState !== 'error'
                      ? 'opacity-100'
                      : 'opacity-0'
                  }`}
                >
                  <div
                    ref={ytHostRef}
                    className="w-full h-full scale-[1.03]"
                    aria-label="Live House TV Broadcast"
                  />
                </div>

                {/* Native MP4 Broadcast Fallback (only when YouTube fails & native takes exclusive mutex) */}
                <video
                  ref={nativeVideoRef}
                  playsInline
                  loop
                  className={`absolute inset-0 w-full h-full object-cover bg-black pointer-events-none ${
                    tvState.powered && tvState.mode === 'cable99-channel' && signalState === 'native'
                      ? 'opacity-100'
                      : 'opacity-0'
                  }`}
                />

                {/* CH 000 W Club TV Live Broadcast */}
                {engaged && tvState.powered && tvState.mode === 'wclub' && (
                  <img
                    src={posterUrl}
                    alt="W Club TV"
                    className="absolute inset-0 w-full h-full object-cover bg-black pointer-events-none"
                  />
                )}

              {/* Ghost channel frame behind analog static snow during tune-in */}
              {showStaticSnow && activeChannel && (
                <img
                  src={getCable99ThumbUrl(activeChannel.yt)}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-35 blur-[2px] pointer-events-none"
                />
              )}

              {/* Live Animated Analog CRT Static Snow Canvas */}
              {showStaticSnow && (
                <canvas
                  ref={staticCanvasRef}
                  width={220}
                  height={124}
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none"
                />
              )}

              {/* Powered-Off Dark CRT Tube Screen */}
              {open && !tvState.powered && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-[#0E1418] via-[#05080A] to-[#0E1519] px-6 text-center">
                  <PowerGlyph className="w-9 h-9 text-white/25" />
                  <p className="text-sm font-semibold text-white/65">TV Powered Off</p>
                  <button
                    type="button"
                    onClick={handleTogglePower}
                    className="min-h-[44px] px-4 rounded-lg bg-[#D8B15A] hover:bg-[#E5C372] text-[#07191C] text-xs font-bold cursor-pointer transition-colors"
                  >
                    Power On TV
                  </button>
                </div>
              )}

              {/* CRT Power On/Off Horizontal Phosphor Collapse Flash */}
              {open && powerFlash && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 bg-black/90 flex items-center justify-center"
                >
                  <div className="w-full h-[3px] bg-white shadow-[0_0_24px_8px_rgba(255,255,255,0.85)]" />
                </div>
              )}

              {/* Subtle CRT Scanlines + Glass Sheen */}
              {open && tvState.powered && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(0deg, rgba(0,0,0,0.14) 0px, rgba(0,0,0,0.14) 1px, transparent 1px, transparent 3px), radial-gradient(ellipse at center, transparent 62%, rgba(0,0,0,0.38) 100%)',
                  }}
                />
              )}

              {/* Signal Error Recovery Action (Full TV View) */}
              {open && tvState.powered && signalState === 'error' && activeChannel && !guideOpen && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-black/55 px-6 text-center">
                  <p className="font-mono text-xs font-bold tracking-wider text-[#78FF9B]">
                    CH {formatChannelNumber(activeChannel.ch)} · SIGNAL BLOCKED
                  </p>
                  <p className="text-xs text-white/80 max-w-xs">
                    Use CH+/CH- on the remote to flip channels or open this broadcast directly.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleStepChannel(1)}
                      className="min-h-[40px] px-3.5 rounded-lg bg-[#D8B15A] hover:bg-[#E5C372] text-[#07191C] text-xs font-bold cursor-pointer"
                    >
                      Next Channel
                    </button>
                    <a
                      href={`https://www.youtube.com/watch?v=${encodeURIComponent(activeChannel.yt)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 rounded-lg bg-white/12 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Watch on YouTube</span>
                    </a>
                  </div>
                </div>
              )}

              {/* The tap itself has to land on the player, which is the only way an iPhone turns its sound on */}
              {open && tvState.powered && needsSoundTap && !guideOpen && (
                <p className="pointer-events-none absolute top-3.5 left-3.5 z-20 min-h-[38px] px-3.5 rounded-lg bg-[#D8B15A] text-[#07191C] text-[13px] font-bold flex items-center gap-1.5 shadow-lg">
                  <Volume2 className="w-4 h-4" />
                  <span>Tap the picture for sound</span>
                </p>
              )}

              {/* Retro Phosphor-Green Top-Right TV Channel OSD (Full TV View) */}
              {open && tvState.powered && (osdVisible || digitBuffer || signalState === 'tuning') && !guideOpen && (
                <div className="pointer-events-none absolute top-3.5 right-3.5 z-20 px-3 py-1.5 rounded bg-black/82 border border-[#78FF9B]/45 font-mono text-right shadow-lg">
                  <div className="text-sm font-bold tracking-wider text-[#78FF9B] tabular-nums leading-tight">
                    {digitBuffer
                      ? `CH ${digitBuffer.padEnd(3, '_')}`
                      : `CH ${formatChannelNumber(tvState.channelNumber)} ${tvState.callSign}`}
                  </div>
                  <div className="text-[10px] font-bold tracking-[0.16em] text-[#78FF9B]/80 flex items-center justify-end gap-1.5 mt-0.5">
                    {osdFlag === 'LIVE' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    )}
                    <span>{osdFlag}</span>
                  </div>
                </div>
              )}

              {/* Lower-Third Cable TV Program Banner (Full TV View) */}
              {open && tvState.powered && infoBarVisible && !guideOpen && signalState !== 'error' && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/92 via-black/70 to-transparent px-4 pt-8 pb-3">
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#F4D482] tabular-nums">
                        <span>CH {formatChannelNumber(tvState.channelNumber)}</span>
                        <span className="text-white/35">·</span>
                        <span className="text-[#78FF9B]">{tvState.callSign}</span>
                        {tvState.mode === 'cable99-channel' && activeChannel && (
                          <>
                            <span className="text-white/35">·</span>
                            <span className="text-white/75">{activeChannel.own ? activeChannel.note : activeChannel.cat}</span>
                            {!activeChannel.own && (
                              <>
                                <span className="text-white/35">·</span>
                                <span className="text-white/75">{activeChannel.year}</span>
                              </>
                            )}
                          </>
                        )}
                      </div>
                      <p className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                        {tvState.title}
                      </p>
                    </div>
                    {liveElapsedText && (
                      <span className="font-mono text-[11px] text-white/70 tabular-nums shrink-0">
                        {liveElapsedText}
                      </span>
                    )}
                  </div>
                  {tvState.mode === 'cable99-channel' && !tvState.mix && (
                    <div className="mt-2 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-[#78FF9B] transition-all duration-700"
                        style={{ width: `${Math.round(broadcastProgress * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Retro Volume OSD (Full TV View) */}
              {open && tvState.powered && volOsdVisible && !guideOpen && (
                <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded bg-black/88 border border-[#78FF9B]/45 font-mono text-xs text-[#78FF9B] flex items-center gap-2.5 tabular-nums shadow-lg">
                  <span>{tvState.muted || needsSoundTap ? 'MUTE' : `VOL ${volume}`}</span>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 10 }, (_, idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 h-3.5 rounded-[1px] ${
                          idx < volBars ? 'bg-[#78FF9B]' : 'bg-white/15'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* QUICK PRESET CHANNEL STRIP (House TV lineup) */}
          {open && channels.length > 0 && (
            <div className="shrink-0 px-3 py-2 border-t border-white/10 bg-[#07191C] flex flex-wrap items-center gap-1.5 overflow-x-hidden">
              {channels.map((ch) => {
                const isActive =
                  tvState.powered &&
                  tvState.mode === 'cable99-channel' &&
                  tvState.channelNumber === ch.ch;
                return (
                  <button
                    key={ch.ch}
                    type="button"
                    onClick={() => tuneCableChannel(ch)}
                    title={`CH ${formatChannelNumber(ch.ch)} · ${ch.name}`}
                    className={`shrink-0 h-8 px-2.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#123D42] border-[#78FF9B] text-white'
                        : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    <span className="font-mono font-bold text-[#78FF9B] tabular-nums">
                      {ch.ch}
                    </span>
                    <span className="max-w-[116px] truncate">{ch.name}</span>
                    {ch.live && <LiveTag />}
                  </button>
                );
              })}
            </div>
          )}

          {/* FULL MODAL FOOTER STRIP */}
          {open && (
            <div className="shrink-0 px-4 py-2.5 border-t border-white/10 bg-[#0A2024] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-[#B7D6D8] min-w-0">
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    tvState.powered ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-500'
                  }`}
                />
                <span className="truncate font-mono text-[11px]">
                  {tvState.powered
                    ? tvState.mode === 'wclub'
                      ? 'CH 000 · WCLB · LIVE'
                      : `CH ${formatChannelNumber(tvState.channelNumber)} · ${tvState.callSign} · ${signalState === 'tuning' ? 'TUNING' : 'ON AIR'}`
                    : 'STANDBY'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {onAdvertise && (
                  <button
                    type="button"
                    onClick={() => {
                      onTriggerHaptic?.(6);
                      setGuideOpen(false);
                      onAdvertise();
                    }}
                    className="text-[11px] font-medium text-[#D8B15A]/85 hover:text-[#F4D482] underline underline-offset-2 whitespace-nowrap cursor-pointer"
                  >
                    Advertise here
                  </button>
                )}
                <span className="hidden md:inline text-[11px] text-white/50">
                  Keys: ↑↓ channel · 0–9 direct · R zap · G guide · I info · M mute
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onTriggerHaptic?.(6);
                    onClose();
                  }}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#D8B15A] hover:bg-[#E5C372] active:scale-95 text-[#07191C] text-xs font-bold whitespace-nowrap transition-transform cursor-pointer"
                >
                  Keep Playing in House
                </button>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: TACTILE TELEVISION REMOTE CONTROL (Visible when Full TV Remote is open) */}
        {open && !awayFromHouse && (
          <aside
            ref={remoteFaceRef}
            onPointerDownCapture={handleRemoteFacePress}
            aria-label="Biggs' big square TV remote"
            className="relative shrink-0 w-full lg:w-[300px] m-2 lg:m-3 rounded-[30px] border-4 border-[#2A343B] bg-gradient-to-b from-[#161E24] via-[#0D1316] to-[#090E11] p-4 flex flex-col justify-between gap-3.5 select-none shadow-[0_18px_44px_rgba(0,0,0,0.55)] overflow-x-hidden [&_button]:active:translate-y-[2px] [&_button]:active:brightness-125"
          >
            {thumbAt && (
              <div
                key={thumbAt.n}
                aria-hidden="true"
                className="pointer-events-none absolute z-20 w-11 h-14 rounded-full bg-gradient-to-b from-[#8A5A3B] to-[#6E452B] border-2 border-[#5A3822] shadow-[0_6px_14px_rgba(0,0,0,0.5)] transition-all duration-200 ease-out"
                style={{ left: thumbAt.x - 22, top: thumbAt.y - 10, transform: 'rotate(-18deg)' }}
              >
                <div className="mx-auto mt-1.5 w-5 h-6 rounded-full bg-[#C89B7B]/80" />
              </div>
            )}
            {/* Remote Header: Power + IR Emitter LED + Mute */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTogglePower}
                aria-label={tvState.powered ? 'Turn TV off' : 'Turn TV on'}
                title="Power (P)"
                className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
                  tvState.powered
                    ? 'bg-rose-600 hover:bg-rose-500 border-rose-400/60 text-white shadow-[0_0_16px_rgba(225,29,72,0.4)]'
                    : 'bg-white/8 hover:bg-white/15 border-white/15 text-rose-400'
                }`}
              >
                <PowerGlyph className="w-4 h-4" />
              </button>

              <div className="flex flex-col items-center gap-1">
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full transition-opacity duration-100 ${
                    irFlash
                      ? 'bg-rose-500 opacity-100 shadow-[0_0_10px_#f43f5e]'
                      : 'bg-white/15 opacity-60'
                  }`}
                />
                <span className="font-mono text-[10px] tracking-[0.18em] text-[#D8B15A] font-semibold">
                  HOUSE TV REMOTE
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-pressed={Boolean(tvState.muted || needsSoundTap)}
                aria-label={tvState.muted || needsSoundTap ? 'Unmute TV' : 'Mute TV'}
                title="Mute (M)"
                className={`min-h-[44px] min-w-[44px] rounded-full border flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
                  tvState.muted || needsSoundTap
                    ? 'bg-[#D8B15A] border-[#F4D482] text-[#07191C]'
                    : 'bg-white/8 hover:bg-white/15 border-white/15 text-white/85'
                }`}
              >
                {tvState.muted || needsSoundTap ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Primary Twin Rockers: VOL +/- | Center Zap & Info | CH +/- */}
            <div className="grid grid-cols-3 gap-2 items-stretch">
              <div className="rounded-xl bg-[#151E24] border border-white/12 flex flex-col overflow-hidden shadow-inner">
                <button
                  type="button"
                  onClick={() => handleVolumeStep(10)}
                  aria-label="Volume up"
                  className="flex-1 min-h-[44px] hover:bg-white/10 active:bg-white/18 flex items-center justify-center text-white cursor-pointer transition-colors"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <div className="py-0.5 text-center font-mono text-[10px] font-bold text-white/60 tracking-wider">
                  VOL
                </div>
                <button
                  type="button"
                  onClick={() => handleVolumeStep(-10)}
                  aria-label="Volume down"
                  className="flex-1 min-h-[44px] hover:bg-white/10 active:bg-white/18 flex items-center justify-center text-white cursor-pointer transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={handleShuffle}
                  title="Random channel (R)"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#162026] hover:bg-[#202E36] active:translate-y-px border border-[#78FF9B]/25 text-[11px] font-bold text-[#78FF9B] flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-all"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Zap</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleInfo}
                  title="Show / hide channel info (I)"
                  className={`flex-1 min-h-[44px] rounded-xl border text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 active:translate-y-px cursor-pointer transition-all ${
                    infoBarVisible
                      ? 'bg-[#123D42] border-[#D8B15A]/70 text-[#F4D482]'
                      : 'bg-[#162026] hover:bg-[#202E36] border-white/10 text-white/85'
                  }`}
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>Info</span>
                </button>
              </div>

              <div className="rounded-xl bg-[#151E24] border border-[#D8B15A]/45 flex flex-col overflow-hidden shadow-inner">
                <button
                  type="button"
                  onClick={() => handleStepChannel(1)}
                  aria-label="Channel up"
                  title="Next channel (Up arrow)"
                  className="flex-1 min-h-[44px] hover:bg-[#D8B15A]/15 active:bg-[#D8B15A]/28 flex items-center justify-center text-[#F4D482] cursor-pointer transition-colors"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <div className="py-0.5 text-center font-mono text-[10px] font-bold text-[#F4D482] tracking-wider">
                  CH
                </div>
                <button
                  type="button"
                  onClick={() => handleStepChannel(-1)}
                  aria-label="Channel down"
                  title="Previous channel (Down arrow)"
                  className="flex-1 min-h-[44px] hover:bg-[#D8B15A]/15 active:bg-[#D8B15A]/28 flex items-center justify-center text-[#F4D482] cursor-pointer transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Classic 0–9 Direct Channel Keypad */}
            <div className="grid grid-cols-3 gap-1.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigitPress(digit)}
                  className="min-h-[40px] rounded-lg bg-[#161F24] hover:bg-[#223038] active:translate-y-px border border-white/10 font-mono text-sm font-bold text-white tabular-nums transition-all cursor-pointer"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={handleLastChannel}
                title="Previous channel"
                className="min-h-[40px] rounded-lg bg-[#161F24] hover:bg-[#223038] active:translate-y-px border border-white/10 text-[11px] font-bold text-white/80 flex items-center justify-center gap-1 transition-all cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                <span>Last</span>
              </button>
              <button
                type="button"
                onClick={() => handleDigitPress('0')}
                className="min-h-[40px] rounded-lg bg-[#161F24] hover:bg-[#223038] active:translate-y-px border border-white/10 font-mono text-sm font-bold text-white tabular-nums transition-all cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  blinkIr();
                  playRemoteSound(false);
                  setGuideOpen((isOpen) => !isOpen);
                }}
                aria-pressed={guideOpen}
                title="Channel Guide (G)"
                className={`min-h-[40px] rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 active:translate-y-px transition-all cursor-pointer ${
                  guideOpen
                    ? 'bg-[#D8B15A] border-[#F4D482] text-[#07191C]'
                    : 'bg-[#161F24] hover:bg-[#223038] border-white/10 text-[#F4D482]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Guide</span>
              </button>
            </div>

            {/* Utility Row: W Club TV (CH 000) + Pause/Play */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={tuneWClubTv}
                className={`min-h-[40px] px-2 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:translate-y-px transition-all cursor-pointer ${
                  tvState.powered && tvState.mode === 'wclub'
                    ? 'bg-[#123D42] border-[#D8B15A] text-[#F4D482]'
                    : 'bg-[#161F24] border-white/10 text-white/80 hover:bg-[#1E2A30]'
                }`}
              >
                <Tv className="w-3.5 h-3.5 shrink-0" />
                <span>W Club TV</span>
              </button>
              <button
                type="button"
                onClick={handleTogglePause}
                title={paused ? 'Resume broadcast (Space)' : 'Pause broadcast (Space)'}
                className="min-h-[40px] px-2 rounded-lg bg-[#161F24] hover:bg-[#1E2A30] active:translate-y-px border border-white/10 text-[11px] font-bold text-white/85 flex items-center justify-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{paused ? 'Play' : 'Pause'}</span>
              </button>
            </div>

            {/* Remote LCD Channel Readout */}
            <div className="rounded-lg bg-[#080D0F] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
              <span className="text-[#78FF9B] font-bold">
                {!tvState.powered
                  ? 'OFF'
                  : digitBuffer
                  ? `CH ${digitBuffer.padEnd(3, '_')}`
                  : `CH ${formatChannelNumber(tvState.channelNumber)}`}
              </span>
              <span className="text-white/65 truncate">
                {tvState.powered ? tvState.callSign : 'Standby'}
              </span>
            </div>
          </aside>
        )}
      </section>
    </div>

    {/* COMPACT BACKGROUND TV REMOTE BAR AT z-20 (Tucked cleanly below the Nashville clock/weather, clear of Lv1) */}
    {showQuickBar && (
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="pointer-events-auto fixed top-[calc(env(safe-area-inset-top,0px)+100px)] sm:top-[calc(env(safe-area-inset-top,0px)+106px)] right-2.5 sm:right-3.5 z-20 rounded-full bg-[#071619]/88 border border-[#D8B15A]/45 text-white shadow-[0_8px_22px_rgba(0,0,0,0.38)]"
      >
        <div className={`flex items-center gap-0.5 sm:gap-1 ${engaged ? 'pl-2 sm:pl-2.5 pr-1 py-0.5 sm:py-1' : 'p-1'}`}>
          {engaged && (
            <button
              type="button"
              onClick={() => {
                onTriggerHaptic?.(6);
                if (!tvState.powered) handleTogglePower();
                else openGuide();
              }}
              aria-haspopup="dialog"
              className="h-7 sm:h-8 flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold cursor-pointer pr-0.5 sm:pr-1"
              title={tvState.powered ? 'Open the TV guide' : 'Turn TV On'}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  tvState.powered ? 'bg-emerald-400' : 'bg-rose-500'
                }`}
              />
              <span className="font-mono text-[#78FF9B] tabular-nums">
                {tvState.powered ? (
                  <>
                    <span className="hidden sm:inline">CH </span>
                    {formatChannelNumber(tvState.channelNumber)}
                  </>
                ) : (
                  'TV OFF'
                )}
              </span>
              {tvState.powered && tvState.live && <LiveTag />}
              {tvState.powered && (
                <span className="hidden sm:inline text-white/80 max-w-[92px] truncate font-sans font-semibold">
                  {tvState.callSign}
                </span>
              )}
              {tvState.powered && (
                <span className="hidden sm:inline-flex h-7 px-2.5 rounded-full bg-[#D8B15A] text-[#07191C] items-center gap-1.5 font-sans">
                  <List aria-hidden="true" className="w-3.5 h-3.5" />
                  Guide
                </span>
              )}
            </button>
          )}

          {engaged && tvState.powered && (
            <button
              type="button"
              onClick={needsSoundTap && soundBlocked.current ? onOpen : needsSoundTap ? handleUnmuteTap : handleToggleMute}
              aria-label={tvState.muted || needsSoundTap ? 'Unmute TV' : 'Mute TV'}
              title={needsSoundTap ? 'Tap for TV Sound' : tvState.muted ? 'Unmute' : 'Mute'}
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center cursor-pointer ${
                needsSoundTap
                  ? 'bg-[#D8B15A] text-[#07191C]'
                  : tvState.muted
                  ? 'bg-white/15 text-[#F4D482]'
                  : 'hover:bg-white/12 text-white/85'
              }`}
            >
              {tvState.muted || needsSoundTap ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onTriggerHaptic?.(6);
              onOpen();
            }}
            aria-label="Open Shop TV Remote"
            title="Watch TV & surf channels"
            className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-full bg-white/12 hover:bg-white/20 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Tv className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{engaged ? 'Remote' : 'TV'}</span>
          </button>
        </div>
      </div>
    )}

    {/* THE TV GUIDE — every channel and what's on it now, from the bar in the house or Guide on the remote. The show stays in sight over it */}
    {guideOpen && tvState.powered && !awayFromHouse && (
      <div
        className={`fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4 ${open ? '' : 'lg:items-stretch lg:justify-end lg:pt-[124px]'}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" onClick={() => setGuideOpen(false)} className={`absolute inset-0 ${open ? 'bg-black/60' : ''}`} />
        <section
          role="dialog"
          aria-modal="true"
          aria-label="TV guide"
          className={`relative w-full max-w-2xl sm:h-[80dvh] flex flex-col rounded-t-2xl sm:rounded-2xl overflow-hidden bg-[#071A1E] text-white border border-[#D8B15A]/45 shadow-[0_-14px_44px_rgba(0,0,0,0.5)] ${open ? 'h-[84dvh]' : 'h-[62dvh] lg:h-auto lg:max-w-[400px]'}`}
        >
          <div className="shrink-0 pl-4 pr-2 pt-2 flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">TV guide</h2>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              aria-label="Close the guide"
              className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/16 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="shrink-0 px-4 pt-1 relative">
            <Search className="w-4 h-4 text-white/60 absolute left-7 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={guideSearch}
              onChange={(e) => setGuideSearch(e.target.value)}
              placeholder="Search channels"
              aria-label="Search channels"
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-white/8 border border-white/12 text-base text-white placeholder:text-white/60 focus:outline-none focus:border-[#D8B15A]"
            />
          </div>
          <div className="shrink-0 px-4 py-2.5 flex flex-wrap items-center gap-1.5 overflow-x-hidden">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={guideCat === cat}
                onClick={() => setGuideCat(cat)}
                className={`min-h-[44px] px-3.5 rounded-full text-[13px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  guideCat === cat ? 'bg-[#D8B15A] text-[#07191C]' : 'bg-white/8 text-white/85 hover:bg-white/14'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div ref={guideListRef} className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {guideSections.map(({ title, list }) => (
              <div key={title}>
                <h3 className="sticky top-0 z-10 -mx-4 px-4 py-1.5 bg-[#071A1E] text-[13px] font-bold text-[#F4D482]">{title}</h3>
                <ul className="divide-y divide-white/10">
                  {title === OWN_SECTION && guideCat === 'All' && !guideSearch.trim() && (
                    <li>
                      <GuideRow number="0" name="W Club TV" note="W Club TV" on={tvState.mode === 'wclub'} onPick={tuneWClubTv} />
                    </li>
                  )}
                  {title === OWN_SECTION && showIronMeridian && guideCat === 'All' && !guideSearch.trim() && (
                    <li>
                      <GuideRow number="IM" name="Iron Meridian" note="Man cave TV · tap to play" on={false} onPick={() => { setGuideOpen(false); onPickIronMeridian?.(); }} />
                    </li>
                  )}
                  {list.map((ch) => {
                    const timed = !ch.live && !ch.mix && !ch.own && !ch.ytList && !ch.ytQueue;
                    const left = timed ? Math.max(1, Math.ceil((ch.dur - getCable99LiveOffset(ch)) / 60)) : 0;
                    return (
                      <li key={ch.ch}>
                        <GuideRow
                          number={String(ch.ch)}
                          name={ch.name}
                          note={ch.note ?? `${ch.call}, ${left} min left`}
                          live={ch.live}
                          through={timed ? getCable99ProgramProgress(ch) : undefined}
                          on={tvState.mode === 'cable99-channel' && tvState.channelNumber === ch.ch}
                          onPick={() => tuneCableChannel(ch)}
                        />
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {filteredChannels.length === 0 && <p className="py-8 text-center text-sm text-[#A8C9CC]">No channel matches that. Try another word.</p>}
          </div>
          {onAdvertise && (
            <div className="shrink-0 px-4 py-2 border-t border-white/10 bg-[#051316] flex items-center justify-end pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  setGuideOpen(false);
                  onAdvertise();
                }}
                className="text-[11px] font-medium text-[#D8B15A]/80 hover:text-[#F4D482] underline underline-offset-2 cursor-pointer"
              >
                Advertise here
              </button>
            </div>
          )}
        </section>
      </div>
    )}
    </>
  );
});
