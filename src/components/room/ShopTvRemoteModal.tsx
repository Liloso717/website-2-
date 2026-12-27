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
import {
  CABLE99_URL,
  FALLBACK_CABLE99_CHANNELS,
  formatBroadcastDuration,
  formatChannelNumber,
  getCable99LiveOffset,
  getCable99ProgramProgress,
  getCable99ThumbUrl,
  loadCable99Channels,
  type Cable99Channel,
  type ShopTvVisualState,
} from '../../services/cable99';

const REEL_VIDEO_URL = '/assets/aistudio/reveal_video.mp4';

interface YTPlayerInstance {
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setVolume: (vol: number) => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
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

    // Fallback poll in case onYouTubeIframeAPIReady already fired before we hooked it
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

interface ShopTvRemoteModalProps {
  tvState: ShopTvVisualState;
  onTvStateChange: (next: ShopTvVisualState) => void;
  onClose: () => void;
  onTriggerHaptic?: (ms?: number) => void;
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

/**
 * Live 1F Shop Television + Tactile Remote Control.
 * Plays all 100 Cable 99 channels (plus CH 000 W Club TV) continuously on a shared live
 * broadcast clock with zero YouTube player chrome, animated analog CRT static snow during
 * channel zaps, tactile remote click/static audio, instant remote CH/VOL/MUTE/0-9/GUIDE
 * control, and automatic native MP4 / next-channel fallback.
 */
export const ShopTvRemoteModal = React.memo(function ShopTvRemoteModal({
  tvState,
  onTvStateChange,
  onClose,
  onTriggerHaptic,
}: ShopTvRemoteModalProps) {
  const [channels, setChannels] = useState<Cable99Channel[]>(FALLBACK_CABLE99_CHANNELS);
  const [guideOpen, setGuideOpen] = useState(false);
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
  const [prevChannelNum, setPrevChannelNum] = useState<number>(10);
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
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const channelsRef = useRef(channels);
  channelsRef.current = channels;
  const activeChannelRef = useRef<Cable99Channel | null>(null);
  const signalStateRef = useRef(signalState);
  signalStateRef.current = signalState;
  const errorSkipStreakRef = useRef(0);

  const digitTimerRef = useRef<number | null>(null);
  const osdTimerRef = useRef<number | null>(null);
  const infoTimerRef = useRef<number | null>(null);
  const volTimerRef = useRef<number | null>(null);
  const irTimerRef = useRef<number | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);
  const powerFlashTimerRef = useRef<number | null>(null);

  // Load full 100-channel Cable 99 broadcast guide
  useEffect(() => {
    let active = true;
    void loadCable99Channels().then((list) => {
      if (active && list.length > 0) setChannels(list);
    });
    return () => {
      active = false;
    };
  }, []);

  // 1Hz clock tick to keep live broadcast progress bar & time moving
  useEffect(() => {
    if (!tvState.powered) return;
    const id = window.setInterval(() => setClockTick((t) => t + 1), 1000);
    return () => window.clearInterval(id);
  }, [tvState.powered]);

  // Clean up timers & audio context on unmount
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
    if (tvStateRef.current.muted || !tvStateRef.current.powered) return;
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

  const startNativeFallback = useCallback(
    (ch: Cable99Channel) => {
      if (!ch.fallback) return false;
      const v = nativeVideoRef.current;
      if (!v) return false;
      try {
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
        if (tvStateRef.current.channelNumber !== ch.ch || !tvStateRef.current.powered) return;
        setSignalState('native');
        errorSkipStreakRef.current = 0;
        flashChannelOsd('LIVE', true);
      };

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
      setPrevChannelNum(tvStateRef.current.channelNumber);
      setSignalState('tuning');
      stopNativeClip();
      onTvStateChange({
        powered: true,
        mode: 'cable99-channel',
        channelNumber: ch.ch,
        callSign: ch.call,
        title: ch.name,
        category: ch.cat,
        year: ch.year,
        ytId: ch.yt,
        dur: ch.dur,
        muted: tvStateRef.current.muted,
      });
      flashChannelOsd('TUNING...', true);
    },
    [blinkIr, flashChannelOsd, onTriggerHaptic, onTvStateChange, playRemoteSound, stopNativeClip]
  );

  const tuneWClubTv = useCallback(() => {
    onTriggerHaptic?.(7);
    blinkIr();
    playRemoteSound(true);
    errorSkipStreakRef.current = 0;
    setGuideOpen(false);
    setPaused(false);
    setNeedsSoundTap(false);
    setPrevChannelNum(tvStateRef.current.channelNumber);
    stopNativeClip();
    try {
      ytPlayerRef.current?.pauseVideo();
    } catch {
      // ignore
    }
    setSignalState('live');
    onTvStateChange({
      powered: true,
      mode: 'wclub',
      channelNumber: 0,
      callSign: 'WCLB',
      title: 'W Club TV · 360° Reveal',
      category: 'House',
      muted: tvStateRef.current.muted,
    });
    flashChannelOsd('LIVE', true);
  }, [blinkIr, flashChannelOsd, onTriggerHaptic, onTvStateChange, playRemoteSound, stopNativeClip]);

  const handleChannelFailure = useCallback(
    (failedCh: Cable99Channel) => {
      if (
        !tvStateRef.current.powered ||
        tvStateRef.current.mode !== 'cable99-channel' ||
        tvStateRef.current.channelNumber !== failedCh.ch
      ) {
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
    [flashChannelOsd, startNativeFallback, tuneCableChannel]
  );

  // Persistent YouTube IFrame Player API engine (zero-reload channel zapping!)
  useEffect(() => {
    if (!tvState.powered || tvState.mode !== 'cable99-channel' || !activeChannel) {
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          ytPlayerRef.current.pauseVideo();
        } catch {
          // ignore
        }
      }
      stopNativeClip();
      return;
    }

    const ch = activeChannel;
    const startSeconds = getCable99LiveOffset(ch);
    let cancelled = false;

    setSignalState('tuning');
    setOsdFlag('TUNING...');
    stopNativeClip();

    if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = window.setTimeout(() => {
      if (cancelled) return;
      if (signalStateRef.current === 'tuning') {
        handleChannelFailure(ch);
      }
    }, ch.fallback ? 3200 : 5800);

    const applyChannelToPlayer = (player: YTPlayerInstance) => {
      try {
        player.loadVideoById({ videoId: ch.yt, startSeconds });
        if (tvStateRef.current.muted) {
          player.mute();
        } else {
          player.unMute();
          player.setVolume(volumeRef.current);
        }
        player.playVideo();
      } catch {
        handleChannelFailure(ch);
      }
    };

    const bootPlayer = async () => {
      const YT = await loadYouTubeIframeApi();
      if (cancelled) return;
      if (!YT || !ytHostRef.current) {
        handleChannelFailure(ch);
        return;
      }

      if (ytPlayerRef.current) {
        if (ytReadyRef.current) {
          applyChannelToPlayer(ytPlayerRef.current);
        }
        return;
      }

      // Mount a fresh inner host div inside ytHostRef for YT.Player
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
          start: startSeconds,
          origin,
        },
        events: {
          onReady: (ev) => {
            ytReadyRef.current = true;
            if (cancelled || !tvStateRef.current.powered || tvStateRef.current.mode !== 'cable99-channel') {
              try {
                ev.target.pauseVideo();
              } catch {
                // ignore
              }
              return;
            }
            const cur = activeChannelRef.current;
            if (cur && cur.ch !== ch.ch) {
              ev.target.loadVideoById({
                videoId: cur.yt,
                startSeconds: getCable99LiveOffset(cur),
              });
            }
            if (tvStateRef.current.muted) {
              ev.target.mute();
            } else {
              ev.target.unMute();
              ev.target.setVolume(volumeRef.current);
            }
            ev.target.playVideo();

            // If browser autoplay policy blocked unmuted playback, fall back to muted live video + Sound pill
            window.setTimeout(() => {
              const p = ytPlayerRef.current;
              if (!p || !ytReadyRef.current || !tvStateRef.current.powered || tvStateRef.current.mode !== 'cable99-channel') {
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
            if (!tvStateRef.current.powered || tvStateRef.current.mode !== 'cable99-channel') {
              if (ev.data === YT.PlayerState.PLAYING) {
                try {
                  ev.target.pauseVideo();
                } catch {
                  // ignore
                }
              }
              return;
            }
            if (ev.data === YT.PlayerState.PLAYING) {
              if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
              errorSkipStreakRef.current = 0;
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
            } else if (ev.data === YT.PlayerState.ENDED) {
              try {
                ev.target.seekTo(0, true);
                ev.target.playVideo();
              } catch {
                // ignore
              }
            }
          },
          onError: () => {
            if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
            const cur = activeChannelRef.current;
            if (cur) handleChannelFailure(cur);
          },
        },
      });
    };

    void bootPlayer();

    return () => {
      cancelled = true;
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    };
  }, [activeChannel, flashChannelOsd, handleChannelFailure, stopNativeClip, tvState.mode, tvState.powered]);

  // Real animated CRT analog static snow canvas while tuning or on signal loss
  useEffect(() => {
    const showSnow =
      tvState.powered &&
      tvState.mode === 'cable99-channel' &&
      (signalState === 'tuning' || signalState === 'error');
    if (!showSnow) return;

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
  }, [signalState, tvState.mode, tvState.powered]);

  // Sync W Club TV reel video volume & mute
  useEffect(() => {
    const v = reelVideoRef.current;
    if (!v || tvState.mode !== 'wclub') return;
    v.muted = Boolean(tvState.muted);
    v.volume = Math.max(0, Math.min(1, volume / 100));
  }, [tvState.mode, tvState.muted, volume]);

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
      onTvStateChange({ ...tvStateRef.current, powered: true });
      flashChannelOsd('TUNING...', true);
    } else {
      playRemoteSound(false);
      stopNativeClip();
      try {
        ytPlayerRef.current?.pauseVideo();
      } catch {
        // ignore
      }
      onTvStateChange({ ...tvStateRef.current, powered: false });
    }
  }, [blinkIr, flashChannelOsd, onTriggerHaptic, onTvStateChange, playRemoteSound, stopNativeClip]);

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

  const handleUnmuteTap = useCallback(() => {
    onTriggerHaptic?.(6);
    blinkIr();
    const nextVol = volumeRef.current > 0 ? volumeRef.current : 75;
    if (volumeRef.current === 0) setVolume(nextVol);
    onTvStateChange({ ...tvStateRef.current, muted: false });
    applySoundState(false, nextVol);
    showVolOsd();
  }, [applySoundState, blinkIr, onTriggerHaptic, onTvStateChange, showVolOsd]);

  const handleToggleMute = useCallback(() => {
    onTriggerHaptic?.(6);
    blinkIr();
    const nextMuted = needsSoundTap ? false : !tvStateRef.current.muted;
    onTvStateChange({ ...tvStateRef.current, muted: nextMuted });
    applySoundState(nextMuted, volumeRef.current);
    showVolOsd();
  }, [applySoundState, blinkIr, needsSoundTap, onTriggerHaptic, onTvStateChange, showVolOsd]);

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
          if (nextPaused) ytPlayerRef.current.pauseVideo();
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

  // Remote keyboard shortcuts
  useEffect(() => {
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
        setGuideOpen((open) => !open);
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
    return `${formatBroadcastDuration(getCable99LiveOffset(activeChannel))} / ${formatBroadcastDuration(activeChannel.dur)}`;
  }, [activeChannel, clockTick, tvState.mode]);

  const showStaticSnow =
    tvState.powered &&
    tvState.mode === 'cable99-channel' &&
    (signalState === 'tuning' || signalState === 'error');

  return (
    <div
      data-villa-panel="true"
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 lg:p-6"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[#040D0F]/80"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label="Shop TV and Cable 99 Remote Control"
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-5xl max-h-[94dvh] flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden rounded-t-3xl sm:rounded-2xl bg-[#071619] border border-[#D8B15A]/45 text-white shadow-[0_28px_72px_rgba(0,0,0,0.75)] pb-[env(safe-area-inset-bottom,0px)]"
      >
        {/* LEFT: REAL TELEVISION SET CABINET & LIVE SCREEN */}
        <div className="flex-1 min-w-0 flex flex-col bg-[#061316]">
          {/* TV Top Header */}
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
                      ? 'WCLB · Biggs 360° Reveal Broadcast · Synced to 1F Shop TVs'
                      : `${tvState.callSign} · ${activeChannel?.cat ?? 'Cable 99'} · ${tvState.year ?? 2000} · cable99.live Broadcast`
                    : 'Press Power on the remote to turn on the TV'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={CABLE99_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#F4D482] whitespace-nowrap transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>cable99.live</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onTriggerHaptic?.(6);
                  onClose();
                }}
                aria-label="Close Shop TV"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl bg-white/10 hover:bg-white/18 active:scale-95 text-white flex items-center justify-center transition-transform cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 16:9 Live Television Viewport (Real TV Bezel + CRT Glass) */}
          <div className="p-2.5 sm:p-3.5 bg-[#050C0E] flex-1 flex flex-col justify-center">
            <div className="relative w-full aspect-video rounded-xl bg-black overflow-hidden border-[3px] border-[#1D282D] shadow-[inset_0_0_24px_rgba(0,0,0,0.9),0_12px_36px_rgba(0,0,0,0.6)]">
              {/* Persistent YouTube Live TV Engine (hidden chrome, pointer-events-none like a real TV) */}
              <div
                className={`absolute inset-0 transition-opacity duration-200 pointer-events-none ${
                  tvState.powered && tvState.mode === 'cable99-channel' && signalState === 'live'
                    ? 'opacity-100'
                    : 'opacity-0'
                }`}
              >
                <div
                  ref={ytHostRef}
                  className="w-full h-full scale-[1.03]"
                  aria-label="Live Cable 99 Broadcast"
                />
              </div>

              {/* Native MP4 Broadcast Fallback (for Cable 99 channels with clips/*.mp4 if YT is blocked) */}
              <video
                ref={nativeVideoRef}
                playsInline
                loop
                className={`absolute inset-0 w-full h-full object-cover bg-black pointer-events-none transition-opacity duration-200 ${
                  tvState.powered && tvState.mode === 'cable99-channel' && signalState === 'native'
                    ? 'opacity-100'
                    : 'opacity-0'
                }`}
              />

              {/* CH 000 W Club TV Live Broadcast */}
              {tvState.powered && tvState.mode === 'wclub' && (
                <video
                  ref={reelVideoRef}
                  key="wclub-shop-tv-reel"
                  src={REEL_VIDEO_URL}
                  poster={posterUrl}
                  autoPlay
                  loop
                  playsInline
                  muted={Boolean(tvState.muted)}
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
              {!tvState.powered && (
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
              {powerFlash && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 bg-black/90 flex items-center justify-center"
                >
                  <div className="w-full h-[3px] bg-white shadow-[0_0_24px_8px_rgba(255,255,255,0.85)]" />
                </div>
              )}

              {/* Subtle CRT Scanlines + Glass Sheen (authentic TV feel) */}
              {tvState.powered && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-10"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(0deg, rgba(0,0,0,0.14) 0px, rgba(0,0,0,0.14) 1px, transparent 1px, transparent 3px), radial-gradient(ellipse at center, transparent 62%, rgba(0,0,0,0.42) 100%)',
                  }}
                />
              )}

              {/* Signal Error Recovery Action (only if both YT & fallback fail after auto-skips) */}
              {tvState.powered && signalState === 'error' && activeChannel && !guideOpen && (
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

              {/* One-tap Sound Unlock Pill when Browser Autoplay Policy Mutes Initial Stream */}
              {tvState.powered && needsSoundTap && !guideOpen && (
                <button
                  type="button"
                  onClick={handleUnmuteTap}
                  className="absolute top-3.5 left-3.5 z-20 min-h-[38px] px-3.5 rounded-lg bg-[#D8B15A] hover:bg-[#E5C372] text-[#07191C] text-xs font-bold flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95 transition-transform"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Tap for TV Sound</span>
                </button>
              )}

              {/* Retro Phosphor-Green Top-Right TV Channel OSD */}
              {tvState.powered && (osdVisible || digitBuffer || signalState === 'tuning') && !guideOpen && (
                <div className="pointer-events-none absolute top-3.5 right-3.5 z-20 px-3 py-1.5 rounded bg-black/82 border border-[#78FF9B]/45 font-mono text-right shadow-lg">
                  <div className="text-sm font-bold tracking-wider text-[#78FF9B] tabular-nums leading-tight">
                    {digitBuffer
                      ? `CH ${digitBuffer.padEnd(3, '_')}`
                      : `CH ${formatChannelNumber(tvState.channelNumber)} ${tvState.callSign}`}
                  </div>
                  <div className="text-[10px] font-bold tracking-[0.16em] text-[#78FF9B]/80 flex items-center justify-end gap-1.5 mt-0.5">
                    {osdFlag === 'LIVE' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                    )}
                    <span>{osdFlag}</span>
                  </div>
                </div>
              )}

              {/* Lower-Third Cable TV Program Banner (fades out automatically like real TV, toggle with INFO) */}
              {tvState.powered && infoBarVisible && !guideOpen && signalState !== 'error' && (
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
                            <span className="text-white/75">{activeChannel.cat}</span>
                            <span className="text-white/35">·</span>
                            <span className="text-white/75">{activeChannel.year}</span>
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
                  {tvState.mode === 'cable99-channel' && (
                    <div className="mt-2 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full bg-[#78FF9B] transition-all duration-700"
                        style={{ width: `${Math.round(broadcastProgress * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Retro Volume OSD */}
              {tvState.powered && volOsdVisible && !guideOpen && (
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

              {/* In-TV 100-Channel Cable 99 Program Guide Overlay */}
              {guideOpen && tvState.powered && (
                <div className="absolute inset-0 z-30 bg-[#061417]/96 flex flex-col">
                  <div className="shrink-0 px-3.5 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#78FF9B] tracking-wider">
                        CABLE 99 TV GUIDE
                      </span>
                      <span className="text-[11px] text-[#9BC0C3] tabular-nums">
                        {filteredChannels.length} channels
                      </span>
                    </div>
                    <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                      <div className="relative flex-1 sm:w-48">
                        <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={guideSearch}
                          onChange={(e) => setGuideSearch(e.target.value)}
                          placeholder="Search channels..."
                          className="w-full min-h-[34px] pl-8 pr-2.5 rounded-lg bg-white/8 border border-white/12 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#D8B15A]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setGuideOpen(false)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-semibold text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  {/* Category Filter Tabs */}
                  <div className="shrink-0 px-3.5 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setGuideCat(cat)}
                        className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          guideCat === cat
                            ? 'bg-[#D8B15A] text-[#07191C]'
                            : 'bg-white/6 text-white/75 hover:bg-white/12 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Scrollable Channel Grid */}
                  <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 content-start">
                    {guideCat === 'All' && !guideSearch.trim() && (
                      <button
                        type="button"
                        onClick={tuneWClubTv}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          tvState.mode === 'wclub'
                            ? 'bg-[#123D42] border-[#D8B15A] text-white'
                            : 'bg-white/5 border-white/10 text-white/85 hover:bg-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] font-bold text-[#F4D482] tabular-nums">
                            CH 000 · WCLB
                          </div>
                          <div className="text-xs font-semibold truncate">W Club TV · 360° Reveal</div>
                        </div>
                        <span className="text-[11px] text-[#A8C9CC] shrink-0">House</span>
                      </button>
                    )}

                    {filteredChannels.map((ch) => {
                      const isActive =
                        tvState.mode === 'cable99-channel' && tvState.channelNumber === ch.ch;
                      return (
                        <button
                          key={ch.ch}
                          type="button"
                          onClick={() => tuneCableChannel(ch)}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[#123D42] border-[#78FF9B] text-white'
                              : 'bg-white/5 border-white/10 text-white/85 hover:bg-white/10'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[11px] font-bold text-[#78FF9B] tabular-nums">
                              CH {formatChannelNumber(ch.ch)} · {ch.call}
                            </div>
                            <div className="text-xs font-semibold truncate">{ch.name}</div>
                          </div>
                          <span className="text-[11px] text-[#9BC0C3] tabular-nums shrink-0">
                            {ch.year}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* TV Bezel Footer Strip */}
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

            <div className="flex items-center gap-2 shrink-0">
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
                Back to Villa
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT: TACTILE TELEVISION REMOTE CONTROL */}
        <aside
          aria-label="Shop TV Remote Control"
          className="shrink-0 w-full lg:w-[258px] border-t lg:border-t-0 lg:border-l border-white/10 bg-gradient-to-b from-[#11181C] via-[#0D1316] to-[#0A0F12] p-4 flex flex-col justify-between gap-3.5 select-none"
        >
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
                CABLE99 REMOTE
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
            {/* VOL Rocker */}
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

            {/* Center: Zap (Random) + Info */}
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

            {/* CH Rocker */}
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
                setGuideOpen((open) => !open);
              }}
              aria-pressed={guideOpen}
              title="100-Channel Guide (G)"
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
      </section>
    </div>
  );
});
