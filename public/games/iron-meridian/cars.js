'use strict';
/* ===================== IRON MERIDIAN · street cars =====================
   Three real car shapes (saloon, estate, pickup) drawn from their side profile: arches cut round the wheels, a glasshouse
   with pillars, lamps, grille, bumpers, mirrors. One mesh each, vertex-coloured: white parts take the paint colour. Used
   by the parked cars you can throw (powers.js) and the traffic (world.js). */
const CAR_TYPES = ['saloon', 'estate', 'pickup'], CAR_GEO = {};
function carGeo(type) {
  if (CAR_GEO[type]) return CAR_GEO[type];
  const parts = [], cols = [], P = [1, 1, 1], BLK = [0.035, 0.036, 0.04], GLS = [0.05, 0.065, 0.08], TYR = [0.028, 0.028, 0.03], ALU = [0.5, 0.51, 0.53], add = (g, c) => { parts.push(g.index ? g.toNonIndexed() : g); cols.push(c); }, bx = (w, h, d, x, y, z, c, r) => add(xf(r ? rbox(w, h, d, r, 2) : new T.BoxGeometry(w, h, d), [x, y, z]), c);
  const W = 1.78, R = 0.335, AR = 0.41, A = 1.36, y0 = 0.27, belt = type === 'pickup' ? 0.98 : 0.92, tail = -2.24, nose = 2.24;
  /* the lower body: one side profile with the arches cut out, pulled across the width */
  const s = new T.Shape(); s.moveTo(tail + 0.06, y0 + 0.12); s.lineTo(tail + 0.12, y0);
  for (const z of [-A, A]) { s.lineTo(z - AR, y0); s.absarc(z, R + 0.02, AR, Math.PI + 0.2, -0.2, true); s.lineTo(z + AR, y0); }
  s.lineTo(nose - 0.12, y0); s.lineTo(nose, y0 + 0.14); s.quadraticCurveTo(nose + 0.05, 0.62, nose - 0.12, 0.74); s.quadraticCurveTo(1.7, 0.9, 1.0, belt);
  if (type === 'pickup') { s.lineTo(-0.62, belt); s.lineTo(-0.62, belt - 0.02); s.lineTo(tail, belt); } else { s.lineTo(-1.35, belt + 0.02); s.quadraticCurveTo(-2.0, belt + 0.02, tail, belt - 0.05); }
  s.quadraticCurveTo(tail - 0.05, 0.6, tail + 0.06, y0 + 0.12);
  const body = new T.ExtrudeGeometry(s, { depth: W - 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 9 }).translate(0, 0, -(W - 0.16) / 2).rotateY(-Math.PI / 2); add(body, P);
  bx(W - 0.3, 0.3, 4.1, 0, y0 + 0.2, 0, BLK); /* what shows through the arches */
  /* the glasshouse: glass tapering up to a painted roof, painted pillars down its corners */
  const G = type === 'saloon' ? [[1.02, 0.2], [-0.62, -1.62]] : type === 'estate' ? [[1.02, 0.26], [-1.78, -2.12]] : [[1.0, 0.24], [-0.5, -0.6]], top = type === 'estate' ? 1.5 : 1.42, zf0 = G[0][0], zf1 = G[0][1], zr1 = G[1][0], zr0 = G[1][1], b0 = W / 2 - 0.07, b1 = W / 2 - 0.25;
  const quad = (a, b, c, d, col) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); add(g, col); }, y1 = belt - 0.03;
  quad([-b0, y1, zf0], [b0, y1, zf0], [b1, top, zf1], [-b1, top, zf1], GLS); quad([b0, y1, zr0], [-b0, y1, zr0], [-b1, top, zr1], [b1, top, zr1], GLS); quad([b0, y1, zf0], [b0, y1, zr0], [b1, top, zr1], [b1, top, zf1], GLS); quad([-b0, y1, zr0], [-b0, y1, zf0], [-b1, top, zf1], [-b1, top, zr1], GLS);
  { const l = zf1 - zr1 + 0.1; add(xf(rbox(b1 * 2 + 0.08, 0.09, l, 0.04, 2), [0, top + 0.01, (zf1 + zr1) / 2]), P); }
  const bar = (a, b, w) => { const p = new V3(...a), q = new V3(...b), d = q.clone().sub(p), g = new T.BoxGeometry(w, d.length() + 0.05, w); add(xfq(g, p.add(q).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(UP, d.normalize())), P); };
  for (const e of [-1, 1]) { bar([e * b0, y1, zf0], [e * b1, top, zf1], 0.075); bar([e * b0, y1, zr0], [e * b1, top, zr1], 0.1); if (type !== 'pickup') bar([e * (b0 + 0.004), y1, -0.18], [e * (b1 + 0.004), top, -0.18], 0.07); if (type === 'estate') bar([e * (b0 + 0.004), y1, -1.2], [e * (b1 + 0.004), top, -1.2], 0.08);
    bx(0.17, 0.12, 0.1, e * (W / 2 + 0.09), belt + 0.07, 0.72, P, 0.03); bx(0.012, 0.028, 0.16, e * (W / 2 + 0.003), belt - 0.13, 0.02, ALU); if (type !== 'pickup') bx(0.012, 0.028, 0.16, e * (W / 2 + 0.003), belt - 0.13, -0.88, ALU); /* mirrors, handles */
    for (const z of type === 'pickup' ? [0.86, -0.36] : [0.86, -0.2, -1.0]) bx(0.008, belt - y0 - 0.16, 0.014, e * (W / 2 + 0.001), (belt + y0) / 2 + 0.02, z, BLK); /* door gaps */
    bx(0.4, 0.13, 0.12, e * 0.62, 0.665, nose - 0.005, [4.5, 4.4, 4], 0.03); bx(0.34, 0.15, 0.08, e * 0.66, 0.73, tail - 0.03, [2.2, 0.1, 0.08], 0.02); }
  bx(0.8, 0.13, 0.08, 0, 0.65, nose + 0.012, BLK); bx(0.74, 0.012, 0.09, 0, 0.67, nose + 0.014, ALU); bx(0.74, 0.012, 0.09, 0, 0.63, nose + 0.014, ALU); bx(1.45, 0.15, 0.06, 0, 0.42, nose + 0.03, BLK); bx(1.72, 0.16, 0.16, 0, 0.4, nose - 0.07, P, 0.05); bx(1.72, 0.18, 0.16, 0, 0.42, tail + 0.05, P, 0.05); bx(0.5, 0.11, 0.02, 0, 0.6, tail - 0.045, [0.75, 0.74, 0.66]); bx(0.5, 0.1, 0.02, 0, 0.42, nose + 0.05, [0.75, 0.74, 0.66]);
  if (type === 'pickup') { bx(W - 0.26, 0.02, 1.5, 0, belt + 0.022, -1.42, BLK); for (const e of [-1, 1]) bx(0.09, 0.06, 1.6, e * (W / 2 - 0.07), belt + 0.03, -1.43, P); bx(W - 0.1, 0.06, 0.09, 0, belt + 0.03, tail + 0.04, P); bar([-b1, top, zr1 - 0.1], [b1, top, zr1 - 0.1], 0.05); }
  for (const x of [-1, 1]) for (const z of [-A, A]) { const cx = x * (W / 2 - 0.13); add(new T.TorusGeometry(R - 0.085, 0.09, 8, 22).scale(1, 1, 1.25).rotateY(Math.PI / 2).translate(cx, R, z), TYR); add(new T.CylinderGeometry(R - 0.12, R - 0.12, 0.13, 20).rotateZ(Math.PI / 2).translate(cx, R, z), BLK);
    for (let i = 0; i < 5; i++) add(new T.BoxGeometry(0.03, R - 0.12, 0.062).translate(0, (R - 0.12) / 2, 0).rotateX(i * 1.2566).translate(cx + x * 0.066, R, z), ALU); add(new T.CylinderGeometry(0.05, 0.05, 0.04, 10).rotateZ(Math.PI / 2).translate(cx + x * 0.07, R, z), ALU); }
  const g = mergeGeos(parts), C = new Float32Array(g.attributes.position.count * 3); let o = 0; parts.forEach((p, i) => { for (let k = 0; k < p.attributes.position.count; k++, o += 3) { C[o] = cols[i][0]; C[o + 1] = cols[i][1]; C[o + 2] = cols[i][2]; } }); g.setAttribute('color', new T.BufferAttribute(C, 3));
  return (CAR_GEO[type] = g);
}
const CAR_M = std(0x6a6a6a, 0.3, 0.3, { vertexColors: true, side: T.DoubleSide }); CAR_M.userData.mover = true;
