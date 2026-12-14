/**
 * Lightweight Web Audio API synthesizer for tactile Y2K Dress-Up Studio SFX.
 * Zero external audio assets required; gracefully no-ops when muted or unavailable.
 */

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Subtle low-end tactile micro-thump that pairs psychoacoustically with a thumb tap */
  private scheduleThump(
    ctx: AudioContext,
    startTime: number,
    startFreq = 148,
    endFreq = 54,
    peakGain = 0.085,
    duration = 0.042
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.006);
  }

  /** Filtered noise burst helper for crisp fabric rustle, zip, and shutter textures */
  private scheduleNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    centerFreq: number,
    endFreq: number,
    q: number,
    peakGain: number
  ) {
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = Math.sin(t * Math.PI) * Math.exp(-t * 1.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, startTime);
    if (endFreq !== centerFreq) {
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(80, endFreq),
        startTime + duration
      );
    }
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(startTime);
  }

  /** Snappy glossy Y2K pop when equipping an item (generic fallback) */
  playEquip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleThump(ctx, now, 155, 58, 0.075, 0.04);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.075);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.115);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.125);
  }

  /** Soft tailored fabric rustle + crisp button snap for shirts, outerwear & bottoms */
  playGarmentEquip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Gentle fabric swoosh
    this.scheduleNoiseBurst(ctx, now, 0.085, 1100, 2600, 1.3, 0.075);
    // Warm body thump
    this.scheduleThump(ctx, now + 0.025, 142, 54, 0.08, 0.045);

    // Crisp tailored snap finish
    const snap = ctx.createOscillator();
    const gain = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(420, now + 0.032);
    snap.frequency.exponentialRampToValueAtTime(760, now + 0.092);
    gain.gain.setValueAtTime(0.075, now + 0.032);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
    snap.connect(gain);
    gain.connect(ctx.destination);
    snap.start(now + 0.032);
    snap.stop(now + 0.13);
  }

  /** Weighted leather sole thud + crisp heel lock for shoes & footwear */
  playShoeEquip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Grounded leather heel thud
    this.scheduleThump(ctx, now, 128, 42, 0.13, 0.068);
    // Secondary crisp lock click
    const click = ctx.createOscillator();
    const gain = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(520, now + 0.038);
    click.frequency.exponentialRampToValueAtTime(290, now + 0.082);
    gain.gain.setValueAtTime(0.065, now + 0.038);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    click.connect(gain);
    gain.connect(ctx.destination);
    click.start(now + 0.038);
    click.stop(now + 0.1);
  }

  /** Snappy magnetic clasp pop for hats, shades, belts, bags & props */
  playAccessorySnap() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.scheduleThump(ctx, now, 175, 68, 0.065, 0.032);
    const notes = [587.33, 880.0]; // D5 -> A5 magnetic snap
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.028;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.075, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.085);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.095);
    });
  }

  /** Shimmering metallic diamond chime for jewelry & bling */
  playBling() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleThump(ctx, now, 165, 66, 0.05, 0.03);
    const freqs = [1174.66, 1567.98, 2093.0, 2637.02]; // D6, G6, C7, E7 VVS sparkle

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const start = now + idx * 0.032;
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.072 - idx * 0.008, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });
  }

  /** Pitch-stepped warm silk harmonic chime when changing suit colorways */
  playColorwaySwitch(index = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 739.99, 783.99];
    const base = scale[Math.abs(index) % scale.length];

    this.scheduleThump(ctx, now, 138, 58, 0.055, 0.03);

    [base, base * 1.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + i * 0.025;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(i === 0 ? 0.075 : 0.045, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  }

  /** Soft studio lighting swell + switch click when changing stage backdrops */
  playBackdropSwitch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.scheduleNoiseBurst(ctx, now, 0.07, 1600, 900, 1.1, 0.055);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(329.63, now);
    osc.frequency.exponentialRampToValueAtTime(493.88, now + 0.11);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Crisp studio camera focus chirp + subtle runway snap when striking a pose */
  playPoseStrike() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Subtle shutter snap
    this.scheduleNoiseBurst(ctx, now, 0.042, 2200, 1400, 1.8, 0.09);
    this.scheduleThump(ctx, now + 0.01, 150, 56, 0.07, 0.038);

    // Quick editorial focus chirp
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now + 0.022); // B5
    osc.frequency.exponentialRampToValueAtTime(1318.51, now + 0.065); // E6
    gain.gain.setValueAtTime(0.05, now + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.022);
    osc.stop(now + 0.105);
  }

  /** Crisp mechanical turntable ratchet detent when rotating 360° */
  playTurntableClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.scheduleThump(ctx, now, 130, 62, 0.05, 0.024);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1040, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.026);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /** Light tactile drawer-tab pop when switching wardrobe categories */
  playCategorySwitch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(740, now + 0.038);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.054);
  }

  /** Sweet upward pop when favoriting a piece, soft gentle drop when unfavoriting */
  playFavorite(added: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = added ? [659.25, 987.77] : [587.33, 440.0];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.036;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(added ? 0.068 : 0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  /** Rich ascending Y2K Maj7 sparkle swell when leveling up Drip / Aura tier or saving a look */
  playTierUp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleThump(ctx, now, 146, 52, 0.085, 0.05);
    const notes = [523.25, 659.25, 783.99, 987.77, 1318.51]; // C5 E5 G5 B5 E6
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.042;
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.072, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /** Crisp luxury boutique checkout chime for IRL purchase / order slip actions */
  playBuyClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleThump(ctx, now, 160, 58, 0.08, 0.04);
    const notes = [783.99, 1046.5, 1567.98]; // G5 -> C6 -> G6 boutique bell
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.04;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.07, start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  }

  /** Soft descending thump when removing/clearing an item */
  playRemove() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Subtle mechanical tick for angle snaps & switches */
  playTick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.028);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /** Playful upward Y2K arpeggio when shuffling a fit */
  playShuffle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.scheduleThump(ctx, now, 148, 56, 0.075, 0.04);
    const notes = [440, 554.37, 659.25, 880]; // A major Y2K synth chord
    notes.forEach((n, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(n, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  /** Dramatic warm Neo-Soul / Y2K R&B Maj9 chord swell on "Present" reveal */
  playPresentFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Smooth Rhodes-like Ebmaj9 chord (Eb4, G4, Bb4, D5, F5)
    const chord = [311.13, 392.0, 466.16, 587.33, 698.46];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      const start = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 1.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.4);
    });
  }

  /** Camera shutter click when exporting poster */
  playShutter() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.06;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.value = 0.18;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /** Crisp rubber-stamp thud when stamping a handwritten order status */
  playStamp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.085);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Mechanical dry-cleaning conveyor motor rev + metallic hanger clink when hanging a completed outfit */
  playRackRoar() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Low mechanical motor rev sweep
    const motor = ctx.createOscillator();
    const motorGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(74, now);
    motor.frequency.exponentialRampToValueAtTime(168, now + 0.24);
    motor.frequency.exponentialRampToValueAtTime(98, now + 0.72);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.linearRampToValueAtTime(720, now + 0.24);
    filter.frequency.linearRampToValueAtTime(260, now + 0.72);

    motorGain.gain.setValueAtTime(0.001, now);
    motorGain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    motorGain.gain.exponentialRampToValueAtTime(0.001, now + 0.76);

    motor.connect(filter);
    filter.connect(motorGain);
    motorGain.connect(ctx.destination);
    motor.start(now);
    motor.stop(now + 0.78);

    // Metallic wire hanger clink overtones
    [1380, 2120].forEach((freq, i) => {
      const clink = ctx.createOscillator();
      const cGain = ctx.createGain();
      clink.type = 'triangle';
      const t = now + 0.05 + i * 0.04;
      clink.frequency.setValueAtTime(freq, t);
      cGain.gain.setValueAtTime(0.06, t);
      cGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
      clink.connect(cGain);
      cGain.connect(ctx.destination);
      clink.start(t);
      clink.stop(t + 0.19);
    });
  }

  /** Crisp thermal receipt printer paper-feed burst */
  playReceiptPrint() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 0.42;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / ctx.sampleRate;
      const pulse = Math.sin(t * Math.PI * 52) > 0 ? 1 : 0.35;
      const env = Math.sin((i / bufferSize) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * 0.45 * pulse * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.value = 0.14;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /** Punchy judge score paddle flip pop for the Runway Report Card */
  playJudgeReveal(index = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [523.25, 659.25, 783.99];
    const freq = freqs[index % freqs.length];
    this.scheduleThump(ctx, now, 165, 58, 0.09, 0.045);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + 0.015);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.12);
    gain.gain.setValueAtTime(0.085, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.015);
    osc.stop(now + 0.25);
  }

  /** Celebratory runway report card grade reveal fanfare */
  playVictoryFanfare(isHighScore: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isHighScore
      ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [440.0, 392.0, 349.23];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * (isHighScore ? 0.065 : 0.09);
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(isHighScore ? 0.085 : 0.06, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + (isHighScore ? 0.45 : 0.26));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + (isHighScore ? 0.48 : 0.28));
    });
  }
}

export const soundEngine = new SoundEngine();
