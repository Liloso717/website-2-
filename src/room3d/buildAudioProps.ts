import * as THREE from 'three';

export interface VillaAudioPropsHandle {
  radioGroup: THREE.Group;
  ipodShowroomGroup: THREE.Group;
  ipodStudioGroup: THREE.Group;
  setIpodPickedUp: (location: 'showroom' | 'studio' | null) => void;
  pulseRadioKnob: (direction?: number) => void;
  update: (elapsed: number, isPlayingMusic: boolean) => void;
  dispose: () => void;
}

function createRadioDialTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, 160);
    bg.addColorStop(0, '#2a1c0b');
    bg.addColorStop(0.5, '#4b3112');
    bg.addColorStop(1, '#231608');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 160);

    // Subtle warm backlit glow band
    const glow = ctx.createRadialGradient(256, 80, 10, 256, 80, 240);
    glow.addColorStop(0, 'rgba(255, 206, 112, 0.42)');
    glow.addColorStop(1, 'rgba(255, 168, 56, 0.04)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 160);

    // Header label
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FM', 24, 34);

    ctx.fillStyle = '#f4d482';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WCLUB 717 · STEREO RADIO', 256, 33);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('ON AIR', 488, 33);

    // Frequency ruler ticks
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, 86);
    ctx.lineTo(484, 86);
    ctx.stroke();

    const freqs = ['88', '92', '96', '100', '104', '108'];
    for (let i = 0; i <= 25; i++) {
      const x = 32 + (i / 25) * 448;
      const major = i % 5 === 0;
      ctx.beginPath();
      ctx.moveTo(x, major ? 62 : 73);
      ctx.lineTo(x, major ? 102 : 95);
      ctx.strokeStyle = major ? '#fef3c7' : 'rgba(254, 243, 199, 0.5)';
      ctx.lineWidth = major ? 2.5 : 1.5;
      ctx.stroke();

      if (major) {
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(freqs[i / 5] ?? '', x, 134);
      }
    }

    // Glowing red tuning needle
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(222, 48, 5, 68);
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(223.5, 48, 2, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createIpodScreenTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Classic crisp backlit LCD background
    const bg = ctx.createLinearGradient(0, 0, 0, 200);
    bg.addColorStop(0, '#eef5fc');
    bg.addColorStop(1, '#d7e4f2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 200);

    // Top iPod status bar
    const topBar = ctx.createLinearGradient(0, 0, 0, 32);
    topBar.addColorStop(0, '#1e293b');
    topBar.addColorStop(1, '#0f172a');
    ctx.fillStyle = topBar;
    ctx.fillRect(0, 0, 256, 32);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('▶ Now Playing', 12, 21);

    // Battery icon top-right
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(216, 10, 26, 12);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(219, 13, 18, 6);

    // Album cover tile (WCLUB emerald + gold emblem)
    const artGrad = ctx.createLinearGradient(16, 46, 104, 134);
    artGrad.addColorStop(0, '#0c3a3d');
    artGrad.addColorStop(1, '#125c61');
    ctx.fillStyle = artGrad;
    ctx.fillRect(16, 46, 88, 88);
    ctx.strokeStyle = '#d8b15a';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 48, 84, 84);

    ctx.fillStyle = '#f4d482';
    ctx.font = '900 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('W', 60, 95);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('717 CLUB', 60, 118);

    // Track info right side
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WCLUB RADIO', 116, 76);

    ctx.fillStyle = '#334155';
    ctx.font = '600 14px system-ui, -apple-system, sans-serif';
    ctx.fillText('mrbiggs717o', 116, 100);

    ctx.fillStyle = '#059669';
    ctx.font = 'bold 12px system-ui, -apple-system, sans-serif';
    ctx.fillText('TAP TO PLAY', 116, 122);

    // Scrubber bar
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(16, 156, 224, 12);
    const prog = ctx.createLinearGradient(16, 156, 154, 156);
    prog.addColorStop(0, '#10b981');
    prog.addColorStop(1, '#3b82f6');
    ctx.fillStyle = prog;
    ctx.fillRect(16, 156, 138, 12);

    ctx.fillStyle = '#475569';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('1:42', 16, 186);
    ctx.textAlign = 'right';
    ctx.fillText('-1:18', 240, 186);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function buildVillaAudioProps(): VillaAudioPropsHandle {
  const disposableTextures: THREE.Texture[] = [];

  const dialTex = createRadioDialTexture();
  const ipodScreenTex = createIpodScreenTexture();
  disposableTextures.push(dialTex, ipodScreenTex);

  // Shared PBR materials with distinct roughness/metalness contrast
  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e24,
    roughness: 0.62,
    metalness: 0.16,
  });
  const brushedAluminumMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2eb,
    roughness: 0.22,
    metalness: 0.88,
  });
  const brushedGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd8b15a,
    roughness: 0.24,
    metalness: 0.88,
  });
  const speakerMeshMat = new THREE.MeshStandardMaterial({
    color: 0x101317,
    roughness: 0.88,
    metalness: 0.1,
  });
  const wooferGoldMat = new THREE.MeshStandardMaterial({
    color: 0xc89e47,
    roughness: 0.34,
    metalness: 0.72,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    map: dialTex,
    emissive: 0xffb347,
    emissiveMap: dialTex,
    emissiveIntensity: 0.35,
    roughness: 0.18,
    metalness: 0.06,
  });
  const radioLedMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.5,
    roughness: 0.2,
  });
  const eqBarMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.8,
    roughness: 0.25,
  });

  // =========================================================
  // 1. COMPOSITE 3D WCLUB 717 BOOMBOX / STUDIO FM RADIO
  //    Bottom-center pivot at y = 0 for flush tabletop grounding
  // =========================================================
  const radioGroup = new THREE.Group();
  radioGroup.name = 'BiggsInteractiveRadio';

  // Rubber base feet
  [-0.22, 0.22].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.15), speakerMeshMat);
    foot.position.set(fx, 0.009, 0);
    radioGroup.add(foot);
  });

  // Primary matte-onyx cabinet body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.27, 0.19), chassisDarkMat);
  body.position.set(0, 0.15, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  radioGroup.add(body);

  // Brushed-gold horizontal bevel trims (top & bottom faceplate rails)
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.592, 0.022, 0.198), brushedGoldMat);
  topTrim.position.set(0, 0.282, 0);
  const botTrim = new THREE.Mesh(new THREE.BoxGeometry(0.592, 0.02, 0.198), brushedGoldMat);
  botTrim.position.set(0, 0.025, 0);
  radioGroup.add(topTrim, botTrim);

  // Top chrome carry handle (2 side risers + horizontal bar)
  [-0.21, 0.21].forEach((hx) => {
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.068, 10), brushedAluminumMat);
    riser.position.set(hx, 0.324, 0);
    radioGroup.add(riser);
  });
  const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.44, 12), brushedAluminumMat);
  handleBar.rotation.z = Math.PI / 2;
  handleBar.position.set(0, 0.356, 0);
  handleBar.castShadow = true;
  radioGroup.add(handleBar);

  // Dual recessed stereo speaker grilles + animated gold woofer cones
  const wooferMeshes: THREE.Mesh[] = [];
  [-0.185, 0.185].forEach((sx) => {
    // Outer brushed-chrome bezel ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 10, 24), brushedAluminumMat);
    ring.position.set(sx, 0.15, 0.096);
    radioGroup.add(ring);

    // Recessed dark acoustic baffle
    const baffle = new THREE.Mesh(new THREE.CircleGeometry(0.084, 20), speakerMeshMat);
    baffle.position.set(sx, 0.15, 0.097);
    radioGroup.add(baffle);

    // Animated metallic gold woofer cone + dust cap
    const woofer = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.064, 0.022, 18), wooferGoldMat);
    woofer.rotation.x = Math.PI / 2;
    woofer.position.set(sx, 0.15, 0.102);
    radioGroup.add(woofer);
    wooferMeshes.push(woofer);
  });

  // Center illuminated FM tuner dial face
  const dialFrame = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.072, 0.012), brushedAluminumMat);
  dialFrame.position.set(0, 0.205, 0.094);
  const dialFace = new THREE.Mesh(new THREE.PlaneGeometry(0.172, 0.058), dialMat);
  dialFace.position.set(0, 0.205, 0.101);
  radioGroup.add(dialFrame, dialFace);

  // Center deck / live equalizer window below dial
  const deckWindow = new THREE.Mesh(new THREE.BoxGeometry(0.176, 0.078, 0.01), speakerMeshMat);
  deckWindow.position.set(0, 0.105, 0.095);
  radioGroup.add(deckWindow);

  const eqBars: THREE.Mesh[] = [];
  for (let b = 0; b < 5; b++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.044, 0.008), eqBarMat);
    bar.position.set(-0.052 + b * 0.026, 0.085, 0.102);
    radioGroup.add(bar);
    eqBars.push(bar);
  }

  // Tactile chrome & gold tuning/volume rotary knobs on top deck (gold FM knob is rotary-animated!)
  let radioTuningKnobPivot: THREE.Group | null = null;
  [-0.08, 0.08, 0.14].forEach((kx, idx) => {
    const knobPivot = new THREE.Group();
    knobPivot.position.set(kx, 0.302, 0.045);
    const radius = idx === 2 ? 0.019 : 0.014;
    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.026, 14),
      idx === 2 ? brushedGoldMat : brushedAluminumMat
    );
    knobPivot.add(knob);
    // Visible tactile index notch on top of each knob so twisting is unmistakable
    const notch = new THREE.Mesh(
      new THREE.BoxGeometry(0.004, 0.004, radius * 0.85),
      chassisDarkMat
    );
    notch.position.set(0, 0.014, radius * 0.32);
    knobPivot.add(notch);
    radioGroup.add(knobPivot);
    if (idx === 2) {
      radioTuningKnobPivot = knobPivot;
    }
  });

  // Glowing ON AIR LED indicator
  const radioLed = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 10), radioLedMat);
  radioLed.position.set(0.074, 0.252, 0.098);
  radioGroup.add(radioLed);

  // Angled extendable chrome whip antenna
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.38, 8), brushedAluminumMat);
  antenna.position.set(-0.24, 0.45, -0.05);
  antenna.rotation.z = 0.28;
  antenna.rotation.x = -0.14;
  radioGroup.add(antenna);

  // Invisible padded click hitbox so tapping the radio is effortless
  const radioHitbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.48, 0.36),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  radioHitbox.position.set(0, 0.22, 0);
  radioGroup.add(radioHitbox);

  // =========================================================
  // 2. COMPOSITE 3D CLASSIC IPOD ON BRUSHED-GOLD SPEAKER DOCK
  //    Built via reusable factory for both 1F Showroom & 2F Desk
  // =========================================================
  const ipodScreenMat = new THREE.MeshStandardMaterial({
    map: ipodScreenTex,
    emissive: 0x93c5fd,
    emissiveMap: ipodScreenTex,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.05,
  });
  const ipodLedMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  const clickWheelMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.52,
    metalness: 0.04,
  });

  const buildIpodDockInstance = (
    name: string
  ): { group: THREE.Group; ipodPivot: THREE.Group } => {
    const g = new THREE.Group();
    g.name = name;

    // Brushed-gold angled speaker dock base (grounded at y = 0)
    const dockBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.068, 0.19), brushedGoldMat);
    dockBase.position.set(0, 0.034, 0);
    dockBase.castShadow = true;
    dockBase.receiveShadow = true;
    g.add(dockBase);

    // Front acoustic grille bar on the dock
    const dockGrille = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.036, 0.012), speakerMeshMat);
    dockGrille.position.set(0, 0.034, 0.092);
    g.add(dockGrille);

    // Recessed dark 30-pin dock slot visible when Biggs picks up the iPod!
    const dockSlot = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.01, 0.04), speakerMeshMat);
    dockSlot.position.set(0, 0.067, -0.01);
    g.add(dockSlot);

    // Tiny glowing status LED on dock front
    const dockLed = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), ipodLedMat);
    dockLed.position.set(0.118, 0.056, 0.095);
    g.add(dockLed);

    // Tilted Classic iPod body seated snugly inside dock slot
    const ipodPivot = new THREE.Group();
    ipodPivot.position.set(0, 0.064, -0.01);
    ipodPivot.rotation.x = -0.22;

    const ipodBody = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.255, 0.028), brushedAluminumMat);
    ipodBody.position.set(0, 0.128, 0);
    ipodBody.castShadow = true;
    ipodPivot.add(ipodBody);

    // Glossy recessed screen bezel + LCD face
    const screenBezel = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.104, 0.006), chassisDarkMat);
    screenBezel.position.set(0, 0.184, 0.014);
    const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(0.122, 0.094), ipodScreenMat);
    screenFace.position.set(0, 0.184, 0.018);
    ipodPivot.add(screenBezel, screenFace);

    // Iconic circular white Click Wheel + brushed aluminum center select button
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.006, 24), clickWheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0, 0.068, 0.015);
    const centerBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 18), brushedAluminumMat);
    centerBtn.rotation.x = Math.PI / 2;
    centerBtn.position.set(0, 0.068, 0.016);
    ipodPivot.add(wheel, centerBtn);

    g.add(ipodPivot);

    // Invisible padded hitbox for effortless clicking/tapping
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.42, 0.34),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(0, 0.18, 0);
    g.add(hitbox);

    return { group: g, ipodPivot };
  };

  const showroomIpod = buildIpodDockInstance('BiggsShowroomIpod');
  const studioIpod = buildIpodDockInstance('BiggsStudioIpod');
  const ipodShowroomGroup = showroomIpod.group;
  const ipodStudioGroup = studioIpod.group;

  let knobTargetRot = 0;
  let knobCurrentRot = 0;

  const setIpodPickedUp = (location: 'showroom' | 'studio' | null) => {
    showroomIpod.ipodPivot.visible = location !== 'showroom';
    studioIpod.ipodPivot.visible = location !== 'studio';
  };

  const pulseRadioKnob = (direction = 1) => {
    knobTargetRot += (direction >= 0 ? 1 : -1) * 0.72;
  };

  const update = (elapsed: number, isPlayingMusic: boolean) => {
    if (radioTuningKnobPivot) {
      knobCurrentRot = THREE.MathUtils.lerp(knobCurrentRot, knobTargetRot, 0.16);
      radioTuningKnobPivot.rotation.y = knobCurrentRot;
    }

    if (isPlayingMusic) {
      // Rhythmic 118 BPM groove pulse for woofers, EQ bars, and dial glow
      const beat = Math.pow(Math.abs(Math.sin(elapsed * 6.18)), 3);
      wooferMeshes.forEach((w, idx) => {
        const phase = idx === 0 ? beat : Math.pow(Math.abs(Math.sin(elapsed * 6.18 + 0.35)), 3);
        w.position.z = 0.102 + phase * 0.009;
        w.scale.setScalar(1 + phase * 0.06);
      });
      eqBars.forEach((bar, i) => {
        const level = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * (5.2 + i * 1.15) + i * 1.3));
        bar.scale.y = level;
        bar.position.y = 0.072 + level * 0.022;
      });
      dialMat.emissiveIntensity = 0.92 + beat * 0.32;
      radioLedMat.emissive.setHex(0x10b981);
      radioLedMat.emissiveIntensity = 1.85 + beat * 0.65;
      eqBarMat.emissiveIntensity = 1.25;
      ipodScreenMat.emissiveIntensity = 0.88 + Math.sin(elapsed * 3.1) * 0.1;
      ipodLedMat.emissiveIntensity = 1.9;
    } else {
      wooferMeshes.forEach((w) => {
        w.position.z = 0.102;
        w.scale.setScalar(1);
      });
      eqBars.forEach((bar) => {
        bar.scale.y = 0.22;
        bar.position.y = 0.077;
      });
      dialMat.emissiveIntensity = 0.28;
      radioLedMat.emissive.setHex(0xf59e0b);
      radioLedMat.emissiveIntensity = 0.45;
      eqBarMat.emissiveIntensity = 0.22;
      ipodScreenMat.emissiveIntensity = 0.3;
      ipodLedMat.emissiveIntensity = 0.35;
    }
  };

  const dispose = () => {
    disposableTextures.forEach((t) => t.dispose());
  };

  return {
    radioGroup,
    ipodShowroomGroup,
    ipodStudioGroup,
    setIpodPickedUp,
    pulseRadioKnob,
    update,
    dispose,
  };
}
