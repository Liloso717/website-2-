'use strict';
/* ===================== IRON MERIDIAN · remaster: real surfaces, dressed people, living light =====================
   1 · SURFACE DETAIL. Most big things (walls, decks, containers, pitches, rock) were one flat colour. Every fixed,
       untextured surface now gets its detail from the shader, worked out from its place in the world: blotches of age,
       fine grain, rain streaks and panel seams on walls; blades, clumps and wear on grass; layers and cracks on cliffs.
       It also bends the light a little, so surfaces look rough or seamed. No textures to download, and it fades out
       with distance so it costs little far away. Moving things are left alone (the pattern would slide over them).
   2 · CIVILIANS were a peg with a ball on top. They now have legs, shoes, a jacket, hands, a neck, a face and hair.
   3 · TOWER LIGHTS follow the clock: glass mirrors the sky by day, rooms light up at dusk.
   4 · The sea and the clouds take their colours from the hour and the weather. */

/* ---------- 1 · surface detail ---------- */
{
  const C = T.ShaderChunk;
  C.roughnessmap_pars_fragment += `
#ifdef SURF
#define BURN_N 10
float sfH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float sfN(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(sfH(i),sfH(i+vec2(1.,0.)),f.x),mix(sfH(i+vec2(0.,1.)),sfH(i+vec2(1.,1.)),f.x),f.y); }
float sfBump=0., sfRough=0., sfNear=0., sfSteep=0., sfBurn=0., sfEmber=0.;
uniform vec4 wxS,wxC; uniform sampler2D cloudNT; float sfWet=0., sfPool=0.; /* weather on the ground: wet, snow, clock, cloud shade; and the ring of ground it is falling on */
uniform vec4 burnS[BURN_N]; uniform float burnH[BURN_N]; /* where things blew up: centre and reach, and how hot it still is */
#if SURF != 1
uniform mediump sampler2DArray surfTex;
/* photo surface: rgb = colour relative to its average (1 = leave the paint alone), a = height 0..1. up close one tile, far off a bigger turned one, so the repeat never shows */
vec4 sfT(float l, vec2 q, vec2 gx, vec2 gy, float far){
  vec4 a=textureGrad(surfTex,vec3(q,l),gx,gy); vec2 r=vec2(q.x*.8-q.y*.6,q.x*.6+q.y*.8)*.19+.37; vec4 b=textureGrad(surfTex,vec3(r,l),gx*.19,gy*.19);
  a.rgb*=a.rgb*4.; b.rgb*=b.rgb*4.; vec4 o=vec4(mix(a.rgb*mix(vec3(1.),b.rgb,.45),b.rgb,far),mix(a.a,b.a,far)); o.rgb=mix(vec3(dot(o.rgb,vec3(.3,.59,.11))),o.rgb,.55); return o; }
vec4 sfS(float l, vec2 q, vec2 gx, vec2 gy){ vec4 a=textureGrad(surfTex,vec3(q,l),gx,gy); a.rgb*=a.rgb*4.; a.rgb=mix(vec3(dot(a.rgb,vec3(.3,.59,.11))),a.rgb,.55); return a; }
#endif
#endif`;
  C.color_fragment += `
#ifdef SURF
{
  float sd=length(vViewPosition), mid=1.-smoothstep(140.,380.,sd); sfNear=1.-smoothstep(18.,60.,sd);
  mat3 vr=mat3(viewMatrix); vec3 w=cameraPosition-vViewPosition*vr, gx=cross(dFdx(vViewPosition),dFdy(vViewPosition)); float gln=length(gx); vec3 gn=gln>1e-12?(gx/gln)*vr:vec3(0.,1.,0.), an=abs(gn);
  vec2 p=an.y>.7?w.xz:(an.x>an.z?w.zy:w.xy);
  vec3 dc=diffuseColor.rgb; float mx=max(dc.r,dc.b), green=smoothstep(1.12,1.45,dc.g/max(mx,.002));
  float big=sfN(p*.11)*.6+sfN(p*.37+7.)*.4-.5, far=smoothstep(22.,90.,sd);
  vec3 wx=dFdx(w), wy=dFdy(w); vec2 px=an.y>.7?wx.xz:(an.x>an.z?wx.zy:wx.xy), py=an.y>.7?wy.xz:(an.x>an.z?wy.zy:wy.xy);
  #if SURF == 3
    gn=normalize(vNormal)*vr; an=abs(gn);
    /* the ground: grass where it is green, bare rock where it is steep */
    float st=smoothstep(.8,.62,an.y+(sfN(w.xz*.2)-.5)*.12); sfSteep=st;
    { float gy=smoothstep(.9,1.12,dc.g/max(dc.r,.002)); dc=mix(dc*1.12,vec3(.62,1.,.36)*dot(dc,vec3(.3,.55,.15))*(1.75+big*.5),gy*.8); green=max(green,gy); } /* soil that leans green carries real grass */
    vec3 flat_=dc*(1.+big*.45);
    if(st<.99){
      float hi=max(dc.r,max(dc.g,dc.b)), sat=(hi-min(dc.r,min(dc.g,dc.b)))/max(hi,.002), paved=(1.-smoothstep(.06,.16,sat))*(1.-smoothstep(.45,.6,hi)), beach=smoothstep(5.,2.,w.y)*(1.-paved);
      vec4 so=sfT(paved>.5?9.:(beach>.5?4.:1.),w.xz*.2,wx.xz*.2,wy.xz*.2,far), gr=sfT(0.,w.xz*.31,wx.xz*.31,wy.xz*.31,far);
      float gk=smoothstep(.38,.62,green*(1.-paved)+(gr.a-so.a)*.45); /* blades stand over the soil where the two meet */
      vec3 tx=mix(so.rgb,gr.rgb*vec3(1.,1.12,.8)*(.62+gr.a*.76),gk); flat_*=mix(vec3(1.),tx,.92); sfBump+=(1.-st)*mix(so.a*mix(.075,.02,paved),gr.a*.085,gk)*(1.-far); sfRough=.05;
    }
    if(st>.01){ bool ax=an.x>an.z; vec2 q=ax?w.zy:w.xy, qx=ax?wx.zy:wx.xy, qy=ax?wy.zy:wy.xy; float warp=sfN(q*vec2(.02,.03))*2.4, lay=sfN(vec2(q.x*.012,q.y*.3+warp));
      /* cut strata up close, big weathered faces from afar. Both upright planes are blended, so a corner never flips from one to the other */
      float kx=smoothstep(.38,.62,an.x/max(an.x+an.z,.001)), cf=smoothstep(28.,150.,sd);
      vec4 cl=mix(sfS(2.,vec2(w.x,-w.y)*.085,vec2(wx.x,-wx.y)*.085,vec2(wy.x,-wy.y)*.085),sfS(2.,vec2(w.z,-w.y)*.085,vec2(wx.z,-wx.y)*.085,vec2(wy.z,-wy.y)*.085),kx);
      vec4 rk=mix(sfS(3.,w.yx*.0137,wx.yx*.0137,wy.yx*.0137),sfS(3.,w.yz*.0137+.4,wx.yz*.0137,wy.yz*.0137),kx);
      vec3 rock=mix(vec3(.21,.155,.115),vec3(.44,.34,.25),lay); rock=mix(rock,vec3(.33,.31,.30),smoothstep(.45,.8,sfN(q*.03+20.))*.65);
      rock*=mix(cl.rgb*(.72+cl.a*.5),vec3(1.),cf*.82)*mix(vec3(1.),rk.rgb*(.8+rk.a*.4),.75+cf*.35);
      flat_=mix(flat_,rock,st); sfBump+=st*(cl.a*.55*(1.-cf)+rk.a*1.1)*mid; }
    diffuseColor.rgb=flat_;
  #elif SURF == 2
    if(green>.5&&an.y>.7){ /* turf: mown bands, clumps, blades, worn patches */
      float band=step(.5,fract(w.x/7.))*2.-1.; vec4 gr=sfT(0.,w.xz*.36,wx.xz*.36,wy.xz*.36,far); float blade=gr.a, clump=.5, worn=smoothstep(.66,.84,sfN(w.xz*.21+3.));
      dc*=(1.+band*.09)*(.7+blade*.6)*mix(vec3(1.),gr.rgb,.8)*(1.+big*.3); dc=mix(dc,vec3(.20,.17,.09)*(.7+blade*.6),worn*.45); sfBump+=blade*.05+clump*.04; diffuseColor.rgb=dc;
    } else {
      vec4 co=sfT(5.,p*.3,px*.3,py*.3,far); float grain=co.a, pits=.5; dc*=(1.+big*.3)*mix(vec3(1.),co.rgb,.85);
      if(an.y<.7){ float run=sfN(vec2(p.x*1.5,p.y*.11+3.))*sfN(vec2(p.x*.31,p.y*.05)); dc*=1.-smoothstep(.22,.6,run)*.3*mid; /* rain streaks */ }
      vec2 cell=an.y<.7?vec2(3.6,2.8):vec2(4.2), g=abs(fract(p/cell+.5)-.5)*cell, fw=fwidth(p)*.9+.018; float seam=(1.-min(smoothstep(0.,fw.x,g.x),smoothstep(0.,fw.y,g.y)))*(1.-smoothstep(45.,130.,sd)); if(an.y>.7) seam*=1.-smoothstep(.12,.3,(max(mx,dc.g)-min(dc.r,min(dc.g,dc.b)))/max(max(mx,dc.g),.002)); /* paving has joints, earth does not */
      dc*=(1.-seam*.42)*(.95+.1*sfH(floor(p/cell+.5))); sfBump+=grain*.022*(1.-far)-seam*.03; sfRough=big*.22+(grain-.5)*.15+seam*.2; diffuseColor.rgb=dc;
    }
  #elif SURF == 4
    { vec4 rk=sfT(3.,p*.27,px*.27,py*.27,far*.6); float a=sfN(p*.9), c=rk.a; dc*=(.75+a*.4)*mix(vec3(1.),rk.rgb,1.15)*(.75+c*.5); float moss=smoothstep(.55,.95,gn.y)*smoothstep(.42,.7,sfN(p*.6+9.)); dc=mix(dc,vec3(.13,.19,.07)*(.7+c*.6),moss*.75); diffuseColor.rgb=dc; sfBump+=(a*.14+c*.16)*mid; sfRough=.05; } /* boulders: rough, pitted, mossy on top */
  #elif SURF == 5
    if(green>.4){ float cl=sfN(p*2.7)*.55+sfN(p*6.1+3.)*.45, lf; vec4 le=sfS(6.,p*.42,px*.42,py*.42); lf=le.a; dc*=(.55+cl*.8)*mix(vec3(1.),vec3(dot(le.rgb,vec3(.33)))*(.7+lf*.6),(1.-far*.6)*.8)*(1.+big*.3); dc=mix(dc,dc*vec3(1.35,1.1,.6),smoothstep(.6,.85,sfN(p*.9+11.))*.5); sfBump+=cl*.05*mid+lf*.04*sfNear; diffuseColor.rgb=dc; } /* leaves: clumps of light and dark, a few turning */
    else { vec4 bk=sfS(10.,p*.55,px*.55,py*.55); diffuseColor.rgb=dc*(1.+big*.3)*mix(vec3(1.),bk.rgb,.9)*(.7+bk.a*.6); sfBump+=bk.a*.05*sfNear; sfRough=.1; }
  #elif SURF == 6 || SURF == 7
    { /* roofs: tiles or slates laid down the slope, whichever way it faces */
      vec3 dn=gn*gn.y-vec3(0.,1.,0.); float dl=length(dn); if(dl>.05){ dn/=dl; } else dn=vec3(1.,0.,0.); vec3 ac=cross(dn,gn); vec2 k=vec2(SURF==6?.26:.24);
      vec4 rf=sfS(SURF==6?7.:8.,vec2(dot(w,ac),dot(w,dn))*k,vec2(dot(wx,ac),dot(wx,dn))*k,vec2(dot(wy,ac),dot(wy,dn))*k);
      diffuseColor.rgb=dc*(1.+big*.3)*mix(vec3(1.),rf.rgb,.95)*(.7+rf.a*.6); sfBump+=rf.a*(SURF==6?.09:.04)*(1.-smoothstep(30.,110.,sd)); sfRough=.05; }
  #else
    diffuseColor.rgb*=(1.+big*.3)*(1.+(mix(.5,sfN(p*7.),sfNear)-.5)*.2); sfRough=big*.15;
  #endif
  { float here=smoothstep(wxC.z*1.3,wxC.z*.75,distance(w.xz,wxC.xy)); vec3 un=gn;
#ifndef FLAT_SHADED
    if(length(vNormal)>0.) un=normalize(vNormal)*vr;
#endif
    if(dot(un,cameraPosition-w)<0.) un=-un; float fl=max(gn.y*sign(dot(gn,cameraPosition-w)),un.y);
    #if SURF == 3 || SURF == 2
    if(wxS.w>.01&&an.y>.5){ vec2 cu=(w.xz+vec2(170.,90.))*.00031+vec2(wxS.z*.0017,wxS.z*.0009); diffuseColor.rgb*=1.-wxS.w*.42*smoothstep(.55,.68,textureLod(cloudNT,cu,1.).r); } /* the shadows of the clouds crossing the ground */
    #endif
    float wt=wxS.x*here; if(wt>.01){ float up=smoothstep(.15,.7,fl), so=wt*mix(.55,1.,up); float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=mix(vec3(lum),diffuseColor.rgb,1.+.22*so)*(1.-.42*so); sfWet=so;
      #if SURF == 2 || SURF == 3 || SURF == 1
      if(fl>.94&&sd<170.){ float pn=sfN(w.xz*.19+3.)*.62+sfN(w.xz*.71)*.38; sfPool=smoothstep(.70-.2*wt,.76-.2*wt,pn)*wt*(1.-smoothstep(110.,170.,sd))*(1.-green*.8); diffuseColor.rgb*=1.-.45*sfPool; sfBump*=1.-sfPool; if(sd<16.) sfBump+=sfPool*wxS.x*(1.-sd/16.)*.0011*sin(sfN(w.xz*2.2)*14.+wxS.z*7.); }
      #endif
    }
    float sn=wxS.y*here; if(sn>.01){ float nz=sfN(w.xz*.33)*.5+sfN(w.xz*1.7)*.3+sfN(p*6.)*.2, k=smoothstep(1.-sn*1.25,1.25-sn*1.25,fl*.72+nz*.5-.12)*smoothstep(.12,.45,fl);
      #if SURF == 1
      k*=.55+.4*smoothstep(.35,.6,nz); /* trodden and driven on: the road still shows */
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.95)*(.92+nz*.14),k*.96); sfRough+=k*.3; sfBump=mix(sfBump,nz*.05,k); sfWet*=1.-k; sfPool*=1.-k; } }
  if(sd<420.){ float hs=0.; for(int i=0;i<BURN_N;i++){ vec4 b=burnS[i]; vec3 dv=w-b.xyz; float d2=dot(dv,dv); if(d2<b.w*b.w){ float k=1.-sqrt(d2)/b.w; if(k>sfBurn){ sfBurn=k; hs=burnH[i]; } } }
    if(sfBurn>0.){ float rg=sfN(p*.9)*.5+sfN(p*2.9+5.)*.32+sfN(p*8.)*.18, k=smoothstep(rg*.62,rg*.62+.22,sfBurn), core=smoothstep(rg*.55+.36,rg*.55+.5,sfBurn);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.055,.048,.043),vec3(.012),core)*(.7+rg*.6),k*.94); sfRough+=k*.5; sfEmber=hs*hs*(smoothstep(.055,.0,abs(sfBurn-rg*.55-.37))*(.35+rg)+core*smoothstep(.05,.0,abs(sfN(p*2.3+9.)-.5))*.55*sfNear); sfBurn=k; } } /* soot with a ragged edge, a black heart, and embers round the hole while it is fresh */
}
#endif`;
  C.roughnessmap_fragment += `
#ifdef SURF
roughnessFactor=clamp(roughnessFactor+sfRough,.06,1.); roughnessFactor=mix(mix(roughnessFactor,roughnessFactor*.5,sfWet),.07,sfPool);
#endif`;
  C.emissivemap_fragment += `
#ifdef SURF
totalEmissiveRadiance=totalEmissiveRadiance*(1.-sfBurn)+vec3(2.6,.42,.05)*sfEmber;
#endif`;
  C.normal_fragment_maps += `
#ifdef SURF
{ if(sfSteep>.01) normal=normalize(mix(normal,nonPerturbedNormal,sfSteep)); /* the ground's own bump map is smeared on cliffs */
  vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1)*(gl_FrontFacing?1.:-1.);
  vec3 gd=sign(dt)*(dFdx(sfBump)*r1+dFdy(sfBump)*r2)/max(abs(dt),1e-12); if(abs(dt)>1e-11) normal=normalize(normal-clamp(gd,vec3(-.9),vec3(.9))); }
#endif`;
}
/* the photo surfaces: one texture with twelve layers. Until surfdata.js has arrived it is a single neutral grey, which changes nothing */
const SURFTEX = new T.DataArrayTexture(new Uint8Array(12 * 4).fill(128), 1, 1, 12); SURFTEX.wrapS = SURFTEX.wrapT = T.RepeatWrapping; SURFTEX.magFilter = T.LinearFilter; SURFTEX.minFilter = T.LinearMipmapLinearFilter; SURFTEX.generateMipmaps = true; SURFTEX.needsUpdate = true;
SURFTEX.clone = () => SURFTEX; /* every material shares the one copy */
const WXG = { S: new T.Vector4(0, 0, 0, 0), C: new T.Vector4(0, 0, 200, 0) }; WXG.S.clone = () => WXG.S; WXG.C.clone = () => WXG.C;
const SCAR = { S: Array.from({ length: 10 }, () => new T.Vector4(0, -9999, 0, 0)), H: new Float32Array(10) };
SCAR.H.slice = () => SCAR.H; for (const v of SCAR.S) v.clone = () => v; /* one list, shared by every material */
for (const k of ['standard', 'physical']) { const u = T.ShaderLib[k].uniforms; u.surfTex = { value: SURFTEX }; u.burnS = { value: SCAR.S }; u.burnH = { value: SCAR.H }; u.wxS = { value: WXG.S }; u.wxC = { value: WXG.C }; u.cloudNT = { value: CLOUD_TEX }; }
window.surfDataReady = async function () {
  try {
    const N = 512, out = new Uint8Array(N * N * 4 * 12), cv = document.createElement('canvas'); cv.width = cv.height = N * 2; const c = cv.getContext('2d', { willReadFrequently: true });
    const read = async n => { const im = new Image(); im.src = SURF_JPG[n]; await im.decode(); c.drawImage(im, 0, 0); return c.getImageData(0, 0, N * 2, N * 2).data; };
    for (let s = 0; s < 3; s++) {
      const a = await read('surf' + s), h = await read('surfh' + s);
      for (let q = 0; q < 4; q++) for (let y = 0; y < N; y++) { let i = ((y + (q >> 1) * N) * N * 2 + (q & 1) * N) * 4, o = ((s * 4 + q) * N * N + y * N) * 4; for (let x = 0; x < N; x++, i += 4, o += 4) { out[o] = a[i]; out[o + 1] = a[i + 1]; out[o + 2] = a[i + 2]; out[o + 3] = h[i]; } }
      await new Promise(r => setTimeout(r, 0));
    }
    SURFTEX.dispose(); SURFTEX.image = { data: out, width: N, height: N, depth: 12 }; SURFTEX.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); SURFTEX.needsUpdate = true; REMASTER.photo = true; window.SURF_JPG = null;
  } catch (e) { console.warn('photo surfaces skipped', e); }
};
{ const s = document.createElement('script'); s.src = 'surfdata.js'; s.async = true; document.head.appendChild(s); }
const REMASTER = { n: 0, lit: new Set(), moved: new Set(), v: new Map() };
function remasterMark(inst2) {
  const moving = new Set(), add = o => o.traverse(c => { if (c.material) for (const m of [].concat(c.material)) moving.add(m); });
  for (const e of ENTS) if (e.obj) add(e.obj); for (const c of CIV) add(c.m); for (const t in SQT.cars) if (SQT.cars[t].obj) add(SQT.cars[t].obj);
  const mark = (m, k) => { if (!m.defines) m.defines = {}; if (m.defines.SURF) return; m.defines.SURF = k; m.needsUpdate = true; REMASTER.n++; };
  mark(ARCH_MAT.rtile, 6); mark(ARCH_MAT.rslate, 7); mark(terrain.material, 3); for (const t of SCN.tiles) mark(t.m.material, 5); if (TREE_CROWNS) mark(TREE_CROWNS.material, 5); scene.updateMatrixWorld(true);
  /* instanced things that are rewritten as they move: crowds, robots, cargo, debris. The rest (containers, crates, trees) stand still */
  const INST_MOVING = new Set([WS.cargo, orbDebris, ...CAR_SETS, ...REMASTER.moved]); scene.traverse(o => { if (o.isInstancedMesh && o.count === 0) INST_MOVING.add(o); });
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry) return; const inst = o.isInstancedMesh;
    for (const m of [].concat(o.material)) {
      if (!m || !m.isMeshStandardMaterial) continue;
      if (m.emissiveMap === facadeLit || m.emissiveMap === glassPair.lit) { if (m.userData.dayLit === undefined) { m.userData.dayLit = m.emissiveIntensity; REMASTER.lit.add(m); } m.envMapIntensity = 1.25; m.roughness = Math.min(m.roughness, 0.42); }
      if (moving.has(m) || m.userData.mover || m.transparent || m.fog === false || m.normalMap && m !== terrain.material && !m.map) continue;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.isSkinnedMesh || inst && (!inst2 || INST_MOVING.has(o))) continue;
      let sc = o.matrixWorld.getMaxScaleOnAxis(); if (inst) { let k = 0; for (let i = 0; i < Math.min(o.count, 12); i++) { o.getMatrixAt(i, _m); k = Math.max(k, _m.getMaxScaleOnAxis()); } sc *= k; }
      if (/Dodeca|Icosa/.test(o.geometry.type) && !(m.color.g > m.color.r * 1.08)) mark(m, 4); else if (m.map) mark(m, 1); else if (o.geometry.boundingSphere && o.geometry.boundingSphere.radius * sc > 1.6) mark(m, 2);
    }
  });
}
/* what is instanced and rewritten while the game runs (crowds, robots, debris) moves, so it is left plain: watch the first seconds, then mark */
{ let t = 0, done = false; const _uw = updateWorld;
  updateWorld = function (dt) { _uw(dt); if (done) return; t += dt;
    if (!REMASTER.v.size) scene.traverse(o => { if (o.isInstancedMesh) REMASTER.v.set(o, o.instanceMatrix.version); });
    else if (t > 1.5) { done = true; for (const [o, v] of REMASTER.v) if (o.instanceMatrix.version > v + 1) REMASTER.moved.add(o); remasterMark(true); } }; }
remasterMark(false);

/* ---------- 3, 4 · lights, sea and cloud follow the hour ---------- */
{
  const _usm = updateSkyMood, c = new T.Color(); let t = 0;
  updateSkyMood = function (dt) {
    _usm(dt); const n = skyU.night.value;
    let wet = 0; try { wet = /rain|storm|snow/.test(WEATHER.state) ? 0.8 * (WEATHER.k === undefined ? 1 : WEATHER.k) : 0; } catch (e) { /* no weather */ }
    cloudU.dark.value += (Math.min(1, Math.max(NATURE.dark, wet, WX.k * 0.5)) - cloudU.dark.value) * Math.min(1, dt * 0.6);
    waterU.skyCol.value.copy(skyU.horizon.value).lerp(c.copy(skyU.zenith.value), 0.4);
    if ((t -= dt) < 0) { t = 0.5; const k = 0.1 + 0.9 * smooth(0.02, 0.55, n + (1 - smooth(0.1, 0.35, SUN_DIR.y)) * 0.6); for (const m of REMASTER.lit) m.emissiveIntensity = m.userData.dayLit * k; }
  };
}

/* ---------- 5 · a clear middle of the screen on phones ---------- */
{
  const st = document.createElement('style');
  st.textContent = `#status .hpb{position:relative;overflow:hidden} /* the damage trail stays inside the bar */
@media (pointer:coarse){
 #top{display:none!important}
 #pool{top:calc(36px + env(safe-area-inset-top,0px))!important;bottom:auto!important;width:min(300px,42vw)!important}
 #pool .pbar{height:6px!important} #pool .pn{font-size:9px!important;margin-top:2px!important;text-shadow:0 1px 3px #000}
 #pool .pcat{font-size:9px!important;max-width:42vw!important}
 #banner{top:27%!important;padding:6px 0!important} #banner .t{font-size:22px!important}
 #capture{left:calc(142px + env(safe-area-inset-left,0px))!important;right:auto!important;bottom:calc(10px + env(safe-area-inset-bottom,0px))!important;top:auto!important;width:190px!important;transform:none!important;background:rgba(8,10,14,.6)!important;padding:5px 10px!important;box-sizing:border-box}
 #capture b{font-size:12px!important;letter-spacing:.1em!important;white-space:nowrap} #capture .cbar{height:5px!important;margin-top:4px!important}
 #touch:not(.flying) #tDown{display:none!important}
 #touch.flying #tBuild{display:none!important} /* DIVE takes its place in the air */
 #hint{top:calc(76px + env(safe-area-inset-top,0px))!important}
 #status{background:rgba(8,10,14,.62)!important;color:var(--ink)}
}`;
  document.head.appendChild(st);
}

/* ---------- 6 · safety net ----------
   The frame-rate governor (fun.js) lowers resolution first. If a phone is at its lowest resolution and still slow for
   eight seconds running, the surface detail on everything but the ground is switched off for the rest of the session. */
{
  let slow = 0, off = false; const _uw = updateWorld;
  updateWorld = function (dt) {
    _uw(dt); if (off || GAME.state !== 'play' || document.hidden) return;
    slow = PERF.ema > 26 && PERF.pr < 0.76 ? slow + dt : Math.max(0, slow - dt * 2);
    if (slow > 8) { off = true; REMASTER.lite = true; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (m && m.defines && m.defines.SURF && m !== terrain.material) { delete m.defines.SURF; m.needsUpdate = true; } }); }
  };
}
ARCH_MAT.paneLit.userData.dayLit = 0.8; REMASTER.lit.add(ARCH_MAT.paneLit); /* house windows: glass by day, lamplight after dark */
