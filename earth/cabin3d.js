// Day 05 · the cabin in 3D: walk the aisle, then pick a window to look out of.
// Built from the same typical layouts as the seat map. Cross-sections, window sizes and seat dimensions are close to
// published figures for each family; they are typical cabins, not any one airline's.
import * as THREE from './vendor/three.module.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = i => { const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

// Cross-sections (m): the sidewall lining follows a circle of radius R centred c above the floor.
const BODY = {
  narrow: {R: 1.86, c: .76, binLo: 1.6, binHi: 2.04, binD: .56, depth: .085, pitchW: .51, center: false},
  wide: {R: 2.78, c: .92, binLo: 1.7, binHi: 2.15, binD: .62, depth: .1, pitchW: .53, center: true},
  double: {R: 3.1, c: .98, binLo: 1.72, binHi: 2.17, binD: .64, depth: .1, pitchW: .53, center: true}
};
// Clear window openings: half width a and half height b (m), squareness n of the superellipse, centre height y,
// and the ceiling. Approximate published sizes; the 787's 27 × 47 cm windows are the largest in service.
const FAMILY = {
  b737: {a: .125, b: .18, n: 3.6, y: 1.08, ceil: 'low', top: 2.17},
  a320: {a: .115, b: .165, n: 3.8, y: 1.07, ceil: 'low', top: 2.16},
  a330: {a: .115, b: .165, n: 3.8, y: 1.12, ceil: 'vault', top: 2.3},
  b787: {a: .135, b: .235, n: 3.0, y: 1.2, ceil: 'arch', top: 2.48, ec: true},
  a350: {a: .125, b: .19, n: 3.4, y: 1.15, ceil: 'flat', top: 2.36},
  b777: {a: .125, b: .19, n: 3.4, y: 1.14, ceil: 'vault', top: 2.36},
  a380: {a: .125, b: .185, n: 3.6, y: 1.14, ceil: 'vault', top: 2.34}
};
const TYPE_FAMILY = {B738: 'b737', B38M: 'b737', A20N: 'a320', A21N: 'a320', A330: 'a330', A339: 'a330', B788: 'b787', B789: 'b787', B78X: 'b787',
  A359: 'a350', A35K: 'a350', B77W: 'b777', A388: 'a380'};
const BODY_FAMILY = {narrow: 'b737', wide: 'b777', double: 'a380'};
const SEAT = {Y: {w: .46, pitch: .8}, R: {w: .56, pitch: .97}, J: {w: .78, pitch: 1.6}, F: {w: .96, pitch: 2.1}};
// Cabin lighting through the flight, like the mood lighting on current wide bodies.
const MOODS = {
  boarding: {cove: '#ffe1bd', wash: '#ffe6c9', sky: '#fff2e2', ground: '#9a8f84', fog: '#cfc6b9', hemi: 1.05, down: .95, exp: 1.04, env: .85, path: .25, read: 0, screen: .45, ceilI: .5, washI: .32},
  day: {cove: '#eef3ff', wash: '#f3f6ff', sky: '#f2f5ff', ground: '#8d9098', fog: '#c9ced6', hemi: .72, down: .5, exp: 1, env: .7, path: .18, read: 0, screen: .45, ceilI: .38, washI: .22},
  dawn: {cove: '#ff9a68', wash: '#ffae84', sky: '#ffd6bd', ground: '#7a5c52', fog: '#6e5550', hemi: .6, down: .32, exp: .98, env: .4, path: .55, read: .35, screen: .7, ceilI: .8, washI: .5},
  dim: {cove: '#ffcf9c', wash: '#ffd6ac', sky: '#e6d6c6', ground: '#4a4038', fog: '#2a2521', hemi: .3, down: .1, exp: .94, env: .2, path: .85, read: .65, screen: .9, ceilI: .32, washI: .28},
  night: {cove: '#3d56e6', wash: '#5b6df2', sky: '#55639f', ground: '#262b4a', fog: '#0f1328', hemi: .2, down: .04, exp: .96, env: .1, path: 1, read: 1, screen: 1, ceilI: .7, washI: .55}
};
// Shared with the window view so the frame there has the same opening as the 3D cabin.
export function windowSpec(type, body) { const F = FAMILY[TYPE_FAMILY[type] || BODY_FAMILY[body]] || FAMILY.b777; return {a: F.a, b: F.b, n: F.n, ec: !!F.ec}; }
function pickMood(o) {
  const alt = o.sunAlt, high = (o.alt ?? 11) > 6;
  return o.ground ? 'boarding' : !high ? (alt < -2 ? 'dim' : 'day') : alt <= -8 ? 'night' : alt < 9 ? 'dawn' : 'day';
}
export function cabinMood(o) { const name = pickMood(o); return {name, ...MOODS[name]}; }
const HI = {curve: 5, bevel: 2, th: 48, rings: 5, ring: 7}, LO = {curve: 3, bevel: 1, th: 32, rings: 4, ring: 5};
const QS = {curve: 2, bevel: 1}; // small parts: fewer segments, the rounding still reads

// ---------- geometry helpers ----------
function rrect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
// rounded box centred on the origin
function rbox(w, h, d, r, Q) {
  r = Math.max(.0006, Math.min(r, w / 2 - .002, h / 2 - .002, d / 2 - .002));
  const depth = Math.max(.001, d - 2 * r);
  const g = new THREE.ExtrudeGeometry(rrect(w - 2 * r, h - 2 * r, r * .6), {depth, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: Q.bevel, curveSegments: Q.curve});
  g.translate(0, 0, -depth / 2); return g;
}
// a side profile drawn in (x, y), extruded across the cabin (z) with rounded edges, centred on z = 0
function extrudeXY(draw, width, b, Q) {
  const s = new THREE.Shape(); draw(s);
  const depth = Math.max(.002, width - 2 * b);
  const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: Q.bevel, curveSegments: Q.curve});
  g.translate(0, 0, -depth / 2); return g;
}
function tube(a, b, r, seg = 8) {
  const d = V().subVectors(b, a), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg);
  g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g;
}
// bake a transform and soft ambient occlusion (darker toward the floor) into vertex colours
function part(g, {m, k = 1, ao = true} = {}) {
  if (m) g.applyMatrix4(m);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) col.fill((ao ? .58 + .42 * smooth(.02, .62, p.getY(i)) : 1) * k, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
function merge(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3).fill(1), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    const a = g.attributes, n = a.position.count;
    pos.set(a.position.array, ov * 3);
    if (a.normal) nor.set(a.normal.array, ov * 3);
    if (a.uv) uv.set(a.uv.array, ov * 2);
    if (a.color) col.set(a.color.array, ov * 3);
    if (g.index) { const ix = g.index.array; for (let i = 0; i < ix.length; i++) idx[oi + i] = ix[i] + ov; oi += ix.length; }
    else { for (let i = 0; i < n; i++) idx[oi + i] = ov + i; oi += n; }
    ov += n; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1)); return out;
}
function raw(pos, idx, {nor, uv, col} = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx); return g;
}
// turn every triangle to face the way ref(centre) points (or its own vertex normals when ref is omitted)
function orient(g, ref) {
  const p = g.attributes.position, nr = g.attributes.normal, ix = g.index.array;
  const a = V(), b = V(), c = V(), e1 = V(), e2 = V(), m = V(), r = V(), t = V();
  for (let i = 0; i < ix.length; i += 3) {
    a.fromBufferAttribute(p, ix[i]); b.fromBufferAttribute(p, ix[i + 1]); c.fromBufferAttribute(p, ix[i + 2]);
    e1.subVectors(b, a).cross(e2.subVectors(c, a));
    if (ref) { m.copy(a).add(b).add(c).multiplyScalar(1 / 3); r.copy(ref(m)); }
    else { r.fromBufferAttribute(nr, ix[i]).add(t.fromBufferAttribute(nr, ix[i + 1])).add(t.fromBufferAttribute(nr, ix[i + 2])); }
    if (e1.dot(r) < 0) { const k = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = k; }
  }
  g.index.needsUpdate = true; return g;
}
// superellipse radius at angle th (an airliner window is close to one)
export const superellipse = (a, b, n, th) => Math.pow(Math.pow(Math.abs(Math.cos(th)) / a, n) + Math.pow(Math.abs(Math.sin(th)) / b, n), -1 / n);
const se = (a, b, n, th) => Math.pow(Math.pow(Math.abs(Math.cos(th)) / a, n) + Math.pow(Math.abs(Math.sin(th)) / b, n), -1 / n);
const rectR = (hw, hh, th) => Math.min(hw / Math.max(1e-9, Math.abs(Math.cos(th))), hh / Math.max(1e-9, Math.abs(Math.sin(th))));
function angles(N, hw, hh) {
  const c = Math.atan2(hh, hw), list = [...Array(N)].map((_, i) => i * 2 * Math.PI / N).concat([c, Math.PI - c, Math.PI + c, 2 * Math.PI - c]).sort((a, b) => a - b);
  return list.filter((v, i) => !i || v - list[i - 1] > 1e-4);
}

// The sidewall profile, floor to the bottom of the bins, as a function of arc length s (left wall, z > 0).
function section(S) {
  const {R, c} = S, wz = y => Math.sqrt(Math.max(0, R * R - (y - c) ** 2));
  const yd = .46, zd = wz(yd), pts = [[zd - .04, 0], [zd - .036, .12], [zd - .02, .32], [zd, yd]];
  for (let y = yd + .04; y < S.binLo - .01; y += .04) pts.push([wz(y), y]);
  pts.push([wz(S.binLo), S.binLo]);
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const nrm = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy); return [-dy / l, dz / l]; });
  const len = s[s.length - 1];
  return {
    wz, len,
    at(v) { // [z, y, nz, ny] with the normal facing into the cabin
      v = Math.max(0, Math.min(len, v));
      let i = 0; while (i < s.length - 2 && s[i + 1] < v) i++;
      const t = (v - s[i]) / (s[i + 1] - s[i] || 1), L = (a, b) => a + (b - a) * t;
      const nz = L(nrm[i][0], nrm[i + 1][0]), ny = L(nrm[i][1], nrm[i + 1][1]), l = Math.hypot(nz, ny);
      return [L(pts[i][0], pts[i + 1][0]), L(pts[i][1], pts[i + 1][1]), nz / l, ny / l];
    },
    sOf(y) {
      for (let i = 1; i < pts.length; i++) if (pts[i][1] >= y) return s[i - 1] + (s[i] - s[i - 1]) * (y - pts[i - 1][1]) / (pts[i][1] - pts[i - 1][1]);
      return len;
    }
  };
}
const wallAO = y => .76 + .24 * smooth(0, .5, y);
// a plain strip of sidewall between arc lengths s0 and s1
function band(sec, binLo, σ, x0, x1, s0, s1) {
  const nv = Math.max(1, Math.ceil((s1 - s0) / .05)), pos = [], nor = [], uv = [], col = [], idx = [];
  for (let j = 0; j <= nv; j++) {
    const [z, y, nz, ny] = sec.at(s0 + (s1 - s0) * j / nv);
    for (const x of [x0, x1]) { pos.push(x, y, σ * z); nor.push(0, ny, σ * nz); uv.push(x, y / binLo); const k = wallAO(y); col.push(k, k, k); }
  }
  for (let j = 0; j < nv; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return orient(raw(pos, idx, {nor, uv, col}));
}
// one window bay of sidewall: a panel with the window opening cut out of it
function windowBay(sec, binLo, σ, F, p, sw, Hh, th, K) {
  const ah = F.a + .04, bh = F.b + .045, n = th.length, pos = [], nor = [], uv = [], col = [], idx = [], hole = [];
  for (let k = 0; k <= K; k++) {
    const t = Math.pow(k / K, 1.5);
    for (const a of th) {
      const rh = se(ah, bh, F.n, a), r = rh + (rectR(p / 2, Hh, a) - rh) * t;
      const x = Math.cos(a) * r, [z, y, nz, ny] = sec.at(sw + Math.sin(a) * r);
      pos.push(x, y, σ * z); nor.push(0, ny, σ * nz); uv.push(x, y / binLo); const g = wallAO(y); col.push(g, g, g);
      if (!k) hole.push(V(x, y, σ * z));
    }
  }
  for (let k = 0; k < K; k++) for (let i = 0; i < n; i++) {
    const a = k * n + i, b = k * n + (i + 1) % n, c = a + n, d = b + n;
    idx.push(a, b, c, b, d, c);
  }
  return {geo: orient(raw(pos, idx, {nor, uv, col})), hole};
}
// the window reveal: a moulded tunnel from the opening in the lining to the pane, with a rounded lip
function reveal(sec, σ, F, sw, D, hole, th, J) {
  const [z, y, nz, ny] = sec.at(sw), Cw = V(0, y, σ * z), n = V(0, ny, σ * nz);
  const [za, ya] = sec.at(sw + .01), [zb, yb] = sec.at(sw - .01), up = V(0, ya - yb, σ * (za - zb)).normalize();
  const Cp = Cw.clone().addScaledVector(n, -D), X = V(1, 0, 0), m = th.length, pos = [], uv = [], col = [], idx = [];
  th.forEach((a, i) => {
    const H = hole[i], d = V().subVectors(Cw, H); d.addScaledVector(n, -d.dot(n)).normalize();
    const r1 = H.clone().addScaledVector(n, -.007).addScaledVector(d, .007), r2 = H.clone().addScaledVector(n, -.02).addScaledVector(d, .014);
    const rp = se(F.a, F.b, F.n, a), P = Cp.clone().addScaledVector(X, rp * Math.cos(a)).addScaledVector(up, rp * Math.sin(a));
    const ring = [H, r1, r2];
    for (let j = 3; j <= J; j++) ring.push(V().lerpVectors(r2, P, (j - 2) / (J - 2)));
    ring.forEach((q, j) => { pos.push(q.x, q.y, q.z); uv.push(i / m, j / J); const k = 1 - .16 * (j / J); col.push(k, k, k); });
  });
  const R = J + 1;
  for (let i = 0; i < m; i++) for (let j = 0; j < J; j++) {
    const a = i * R + j, b = ((i + 1) % m) * R + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = raw(pos, idx, {uv, col});
  orient(g, c => { const ax = Cw.clone().addScaledVector(n, V().subVectors(c, Cw).dot(n)); return ax.sub(c); });
  g.computeVertexNormals();
  return {geo: g, Cw, Cp, n, up};
}
// a flat superellipse at the pane, offset along the window normal; uv crops the 3:4 view without stretching it
function paneGeo(rv, F, σ, grow, off, seg) {
  const c = rv.Cp.clone().addScaledVector(rv.n, off), pos = [c.x, c.y, c.z], uv = [.5, .5], nor = [rv.n.x, rv.n.y, rv.n.z], idx = [];
  const ra = F.a / F.b, su = ra < .75 ? ra / .75 : 1, sv = ra > .75 ? .75 / ra : 1;
  const th = [...Array(seg)].map((_, i) => i * 2 * Math.PI / seg);
  for (const a of th) {
    const r = se(F.a, F.b, F.n, a) * grow, lx = r * Math.cos(a), ly = r * Math.sin(a);
    const q = c.clone().addScaledVector(V(1, 0, 0), lx).addScaledVector(rv.up, ly);
    pos.push(q.x, q.y, q.z); nor.push(rv.n.x, rv.n.y, rv.n.z);
    uv.push(.5 - σ * lx / (2 * F.a * grow) * su, .5 + ly / (2 * F.b * grow) * sv);
  }
  for (let i = 0; i < seg; i++) idx.push(0, 1 + i, 1 + (i + 1) % seg);
  return orient(raw(pos, idx, {nor, uv}));
}

// ---------- textures (made once, procedurally) ----------
function canvasTex(w, h, draw, {repeat, srgb = true} = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function noise(x, w, h, base, amp, n, size) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = Math.random() * amp - amp / 2; x.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; x.fillRect(Math.random() * w, Math.random() * h, size, size); }
}
function textures() {
  return {
    // woven seat fabric: a twill for the bump, a faint mottle for colour
    weave: canvasTex(128, 128, (x, w, h) => {
      x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < w; i += 4) for (let j = 0; j < h; j += 4) { const o = ((i + j) >> 2) & 1; x.fillStyle = o ? '#a4a4a4' : '#5c5c5c'; x.fillRect(i, j, 4, 2); x.fillStyle = o ? '#606060' : '#a0a0a0'; x.fillRect(i, j + 2, 4, 2); }
    }, {repeat: [8, 8], srgb: false}),
    mottle: canvasTex(256, 256, (x, w, h) => noise(x, w, h, '#e6e6e6', .14, 16000, 1.5), {repeat: [3, 3]}),
    grain: canvasTex(256, 256, (x, w, h) => noise(x, w, h, '#808080', .5, 26000, 1.2), {repeat: [5, 5], srgb: false}),
    carpet: canvasTex(512, 512, (x, w, h) => {
      noise(x, w, h, '#3b4252', .2, 30000, 1.4);
      x.fillStyle = 'rgba(160,180,210,.10)';
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const cx = i * 64 + (j % 2) * 32 + 16, cy = j * 64 + 16; x.beginPath(); x.moveTo(cx, cy - 7); x.lineTo(cx + 7, cy); x.lineTo(cx, cy + 7); x.lineTo(cx - 7, cy); x.fill(); }
      x.strokeStyle = 'rgba(255,255,255,.035)'; x.lineWidth = 2;
      for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(0, i * 64 + 48); x.bezierCurveTo(w * .3, i * 64 + 30, w * .7, i * 64 + 66, w, i * 64 + 48); x.stroke(); }
    }, {repeat: [1, 1]}),
    wood: canvasTex(256, 64, (x, w, h) => {
      x.fillStyle = '#6e4f3a'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(${Math.random() < .5 ? '40,24,14' : '150,110,80'},${.08 + Math.random() * .12})`; x.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + Math.random() * 6 - 3, w * .6, y + Math.random() * 6 - 3, w, y + Math.random() * 4 - 2); x.stroke(); }
    }, {repeat: [3, 3]}),
    // a moving-map screensaver for the seatback screens
    screen: canvasTex(256, 160, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d2348'); g.addColorStop(1, '#040912'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(90,140,200,.18)';
      for (const [cx, cy, rx, ry] of [[60, 70, 50, 30], [150, 60, 40, 26], [200, 100, 34, 22], [90, 118, 30, 16]]) { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.fill(); }
      x.strokeStyle = '#8fcbff'; x.lineWidth = 2; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(40, 100); x.quadraticCurveTo(128, 20, 220, 84); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#ffffff'; x.beginPath(); x.arc(132, 52, 4, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, h - 22, w, 22); x.fillStyle = 'rgba(255,255,255,.7)'; x.fillRect(12, h - 13, 70, 4); x.fillRect(w - 60, h - 13, 48, 4);
    }),
    exit: canvasTex(128, 48, (x, w, h) => { x.fillStyle = '#16181b'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff3b30'; x.font = 'bold 30px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EXIT', w / 2, h / 2 + 1); }),
    // light washing up the sidewall from the strip under the bins, and across the ceiling from the coves
    wash: canvasTex(4, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(.18, '#9a9a9a'); g.addColorStop(.5, '#1a1a1a'); g.addColorStop(1, '#000000'); x.fillStyle = g; x.fillRect(0, 0, w, h); }),
    ceil: canvasTex(4, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(.22, '#8a8a8a'); g.addColorStop(.5, '#5a5a5a'); g.addColorStop(.78, '#8a8a8a'); g.addColorStop(1, '#ffffff'); x.fillStyle = g; x.fillRect(0, 0, w, h); }),
    panel: canvasTex(256, 8, (x, w, h) => { x.fillStyle = '#f1f0ec'; x.fillRect(0, 0, w, h); x.fillStyle = '#b8b6b1'; x.fillRect(0, 0, 2, h); x.fillStyle = '#fbfaf7'; x.fillRect(2, 0, 2, h); }, {repeat: [1, 1]}),
    contact: canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.6, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }),
    glow: canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); })
  };
}
// a generated cabin-like room for reflections: lit coves, window rows and a dark floor (no HDRI files)
function cabinEnvironment(renderer) {
  const env = new THREE.Scene(), basic = c => new THREE.MeshBasicMaterial({color: c, side: THREE.DoubleSide});
  const tubeM = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 40, 24, 1, true), new THREE.MeshBasicMaterial({color: '#aaa49b', side: THREE.BackSide}));
  tubeM.rotation.z = Math.PI / 2; env.add(tubeM);
  const box = (c, x, y, z, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), basic(c)); m.position.set(x, y, z); env.add(m); };
  box('#ffffff', 0, 3.3, 1.3, [40, .15, .6]); box('#ffffff', 0, 3.3, -1.3, [40, .15, .6]);
  box('#fff0dc', 0, 1.6, 3.7, [40, .12, .3]); box('#fff0dc', 0, 1.6, -3.7, [40, .12, .3]);
  for (let x = -18; x < 18; x += 1.1) { box('#dfeaff', x, .2, 3.9, [.5, .8, .1]); box('#dfeaff', x, .2, -3.9, [.5, .8, .1]); }
  box('#2c2a28', 0, -2.4, 0, [40, .1, 8]);
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(env, .03).texture;
  pm.dispose(); env.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

// ---------- seats (origin on the floor under the seat centre, facing −x, width along z) ----------
// Economy (and, with lux, the recliners in a narrow-body business cabin)
function recliner(W, Q, lux) {
  const s = lux ? 1.12 : 1, rec = lux ? .3 : .24, out = {fabric: [], cover: [], shell: [], dark: [], screen: []};
  const back = T(.2 * s, .45, 0).multiply(new THREE.Matrix4().makeRotationZ(-rec)).multiply(T(-.2 * s, -.45, 0));
  // seat pan with a rolled front edge, on a dark pan frame
  out.fabric.push(part(extrudeXY(p => { p.moveTo(.22 * s, .385); p.lineTo(-.2 * s, .39); p.quadraticCurveTo(-.262 * s, .392, -.258 * s, .44); p.quadraticCurveTo(-.25 * s, .478, -.2 * s, .474); p.lineTo(.19 * s, .462); p.quadraticCurveTo(.236 * s, .458, .234 * s, .42); p.lineTo(.22 * s, .385); }, W - .05, .016, Q)));
  out.dark.push(part(rbox(.44 * s, .04, W - .04, .01, QS).translate(-.01, .362, 0)));
  // backrest cushion with a lumbar curve, headrest with folding wings and a white cover
  out.fabric.push(part(extrudeXY(p => { p.moveTo(.236 * s, .47); p.lineTo(.168 * s, .47); p.quadraticCurveTo(.136 * s, .6, .152 * s, .73); p.quadraticCurveTo(.168 * s, .87, .176 * s, .99); p.lineTo(.236 * s, .99); p.lineTo(.236 * s, .47); }, W - .07, .022, Q), {m: back}));
  out.fabric.push(part(extrudeXY(p => { p.moveTo(.236 * s, .99); p.lineTo(.176 * s, .99); p.quadraticCurveTo(.154 * s, 1.08, .162 * s, 1.17); p.quadraticCurveTo(.168 * s, 1.2, .19 * s, 1.2); p.lineTo(.236 * s, 1.2); p.lineTo(.236 * s, .99); }, W - .13, .02, Q), {m: back}));
  for (const sd of [-1, 1]) {
    const g = rbox(.075, .18, .04, .016, QS); g.rotateY(-.5 * sd); g.translate(.19 * s, 1.09, sd * ((W - .13) / 2 + .01));
    out.fabric.push(part(g, {m: back}));
  }
  out.cover.push(part(rbox(.006, .1, W - .25, .003, QS).translate(.158 * s, 1.12, 0), {m: back, ao: false}));
  // moulded back shell with the seatback screen, tray table and literature pocket
  out.shell.push(part(extrudeXY(p => { p.moveTo(.234 * s, .43); p.lineTo(.258 * s, .43); p.quadraticCurveTo(.272 * s, .62, .27 * s, .82); p.lineTo(.27 * s, 1.15); p.quadraticCurveTo(.268 * s, 1.222, .222 * s, 1.222); p.lineTo(.205 * s, 1.222); p.quadraticCurveTo(.194 * s, 1.22, .196 * s, 1.203); p.lineTo(.236 * s, 1.2); p.lineTo(.236 * s, .43); }, W - .015, .01, Q), {m: back, k: .9}));
  out.shell.push(part(rbox(.01, .26, .38 * Math.min(1, W / .46), .004, QS).translate(.276 * s, .74, 0), {m: back, k: 1.12}));
  out.shell.push(part(rbox(.014, .13, .36 * Math.min(1, W / .46), .005, QS).translate(.272 * s, .54, 0), {m: back, k: .55}));
  out.dark.push(part(new THREE.BoxGeometry(.012, .02, .05).translate(.282 * s, .885, 0), {m: back}));
  out.dark.push(part(rbox(.014, .17, .27, .006, QS).translate(.276 * s, 1.0, 0), {m: back}));
  const sc = new THREE.PlaneGeometry(.245, .145); sc.rotateY(Math.PI / 2); sc.translate(.2835 * s, 1.0, 0);
  out.screen.push(part(sc, {m: back, ao: false}));
  return out;
}
function armrestGeo(Q, wide) {
  return merge([part(rbox(.4, .045, wide ? .11 : .05, .014, QS).translate(-.02, .64, 0)), part(new THREE.BoxGeometry(.035, .2, .03).translate(.16, .54, 0))]);
}
function legGeo(Q) {
  return merge([part(tube(V(-.17, 0, 0), V(-.13, .35, 0), .016, Q.curve)), part(tube(V(.21, 0, 0), V(.12, .35, 0), .016, Q.curve)),
    part(tube(V(-.13, .2, 0), V(.15, .06, 0), .01, 6)), part(new THREE.BoxGeometry(.44, .025, .035).translate(.02, .012, 0))]);
}
// Wide-body business and first: a pod with a tall privacy wall and side console, a low wall on the aisle side,
// and the screen and footwell in the shell ahead.
function pod(W, P, aisle, Q, first) {
  const out = {leather: [], cover: [], shell: [], wood: [], dark: [], screen: [], metal: []};
  const hb = first ? 1.24 : 1.13, hf = first ? 1.02 : .93, xb = .52, xf = .52 - P * .94, cw = W * .56, rec = .2;
  const back = T(.22, .47, 0).multiply(new THREE.Matrix4().makeRotationZ(-rec)).multiply(T(-.22, -.47, 0));
  out.dark.push(part(rbox(.56, .36, cw * .8, .03, QS).translate(-.04, .2, 0)));
  out.leather.push(part(rbox(.62, .12, cw, .045, Q).translate(-.04, .44, 0)));
  out.leather.push(part(extrudeXY(p => { p.moveTo(.29, .48); p.lineTo(.2, .48); p.quadraticCurveTo(.164, .64, .18, .8); p.quadraticCurveTo(.196, .98, .2, 1.12); p.quadraticCurveTo(.21, 1.18, .25, 1.18); p.lineTo(.29, 1.18); p.lineTo(.29, .48); }, cw, .03, Q), {m: back}));
  for (const sd of [-1, 1]) { const g = rbox(.08, .2, .05, .018, QS); g.rotateY(-.45 * sd); g.translate(.215, 1.07, sd * (cw / 2 - .01)); out.leather.push(part(g, {m: back})); }
  out.shell.push(part(extrudeXY(p => { p.moveTo(.29, .44); p.lineTo(.32, .44); p.quadraticCurveTo(.335, .8, .325, 1.2); p.quadraticCurveTo(.31, 1.24, .27, 1.24); p.lineTo(.27, 1.18); p.lineTo(.29, 1.18); p.lineTo(.29, .44); }, cw + .03, .01, QS), {m: back, k: .9}));
  // privacy wall on the far side, low wall with an armrest on the aisle side
  const wall = (h0, h1, z, t) => extrudeXY(p => { p.moveTo(xb, 0); p.lineTo(xb, h0 - .08); p.quadraticCurveTo(xb, h0, xb - .08, h0); p.lineTo(xf + .14, h1); p.quadraticCurveTo(xf, h1, xf, h1 - .14); p.lineTo(xf, 0); p.lineTo(xb, 0); }, t, .012, Q).translate(0, 0, z);
  out.shell.push(part(wall(hb, hf, -aisle * (W / 2 - .025), .045), {k: .96}));
  out.shell.push(part(wall(first ? .98 : .7, first ? .98 : .66, aisle * (W / 2 - .03), .06), {k: .96}));
  out.wood.push(part(rbox(P * .9, .02, .07, .008, QS).translate((xb + xf) / 2, first ? .99 : .69, aisle * (W / 2 - .03))));
  out.leather.push(part(rbox(.4, .05, .09, .02, QS).translate(0, .62, aisle * (W / 2 - .1))));
  // side console with a wood top and a reading lamp
  const cz = -aisle * (W / 2 - .14);
  out.shell.push(part(rbox(.56, .6, .17, .02, QS).translate(-.12, .3, cz), {k: .92}));
  out.wood.push(part(rbox(.58, .022, .19, .008, QS).translate(-.12, .61, cz)));
  out.metal.push(part(tube(V(.1, .62, cz - aisle * .04), V(.13, .86, cz - aisle * .02), .007, Q.curve)), part(rbox(.06, .025, .05, .01, QS).translate(.11, .87, cz - aisle * .02)));
  // the shell ahead: screen, footwell and a wood cap
  out.shell.push(part(rbox(.05, hf - .02, W - .04, .015, QS).translate(xf + .03, (hf - .02) / 2, 0), {k: .9}));
  out.wood.push(part(rbox(.07, .02, W - .03, .008, QS).translate(xf + .03, hf - .01, 0)));
  out.dark.push(part(rbox(.012, .27, W * .46, .01, QS).translate(xf + .058, .2, 0)));
  const big = first ? 1.25 : 1;
  out.dark.push(part(rbox(.014, .26 * big, .43 * big, .008, QS).translate(xf + .062, .76, 0)));
  const sc = new THREE.PlaneGeometry(.4 * big, .23 * big); sc.rotateY(Math.PI / 2); sc.translate(xf + .07, .76, 0);
  out.screen.push(part(sc, {ao: false}));
  return out;
}

export function cabin3d(canvas, {onWindow, onHover, onStep} = {}) {
  const low = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 600 || devicePixelRatio > 2.5, Q = low ? LO : HI;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = low ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // sunlight only changes with the clock, not when the view turns
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .05, 90);
  scene.environment = cabinEnvironment(renderer);
  scene.fog = new THREE.Fog('#cfc6b9', 10, 40); scene.background = scene.fog.color;
  const hemi = new THREE.HemisphereLight('#fff2e2', '#9a8f84', 1);
  const down = new THREE.DirectionalLight('#fff2e2', .9); down.position.set(.4, 6, .6);
  const sun = new THREE.DirectionalLight('#fff4e2', 0);
  sun.castShadow = true; sun.shadow.mapSize.set(low ? 512 : 1024, low ? 1024 : 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .02;
  const bounce = new THREE.DirectionalLight('#e8ddd0', .4); bounce.position.set(.2, -6, .3);
  scene.add(hemi, down, down.target, bounce, bounce.target, sun, sun.target);
  const TX = textures();

  let group = null, mats = null, cfg = null, panes = [], hi = [], shades = [], viewTex = null, otherTex = null, hovered = null;
  let yaw = 0, pitch = -.05, base = V(), dirty = true, raf = 0, anim = null, openWin = null;
  const winState = {shade: 0, tint: 0}; // the chosen window, as set in the window view
  const mood = {}, moodTo = {};
  let moodName = 'boarding', sunDir = V(0, 1, 0), sunOn = 0;
  for (const [k, v] of Object.entries(MOODS.boarding)) { mood[k] = typeof v === 'string' ? new THREE.Color(v) : v; moodTo[k] = typeof v === 'string' ? new THREE.Color(v) : v; }

  function materials(o) {
    const std = p => new THREE.MeshStandardMaterial(p), basic = p => new THREE.MeshBasicMaterial(p);
    const seat = new THREE.Color(o.seat || '#2e3a52');
    return {
      wall: std({color: '#eeece7', roughness: .6, vertexColors: true, emissive: '#000000', emissiveMap: TX.wash, shadowSide: THREE.DoubleSide}),
      reveal: std({color: '#f4f3ef', roughness: .36, vertexColors: true, shadowSide: THREE.DoubleSide}),
      bin: std({color: '#f6f5f2', roughness: .3, envMapIntensity: .8}),
      ceil: std({color: '#ffffff', map: TX.panel, roughness: .75, emissive: '#000000', emissiveMap: TX.ceil, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide}),
      panel: std({color: '#d6d4cf', roughness: .5}),
      plastic: std({color: '#dedcd7', roughness: .48, vertexColors: true}),
      dark: std({color: '#2b2e34', roughness: .42, metalness: .25, vertexColors: true}),
      metal: std({color: '#c3c7cc', roughness: .26, metalness: .9, vertexColors: true}),
      fabric: std({color: seat, roughness: .92, map: TX.mottle, bumpMap: TX.weave, bumpScale: .8, vertexColors: true}),
      leather: std({color: seat.clone().multiplyScalar(1.12), roughness: .46, bumpMap: TX.grain, bumpScale: .25, vertexColors: true}),
      cover: std({color: '#e2dfd8', roughness: .88, bumpMap: TX.weave, bumpScale: .4, vertexColors: true}),
      shell: std({color: o.cabin === 'Y' ? '#c9c9c8' : '#e6e0d6', roughness: .5, vertexColors: true}),
      arm: std({color: '#55595f', roughness: .5, metalness: .1, vertexColors: true}),
      wood: std({color: '#ffffff', map: TX.wood, roughness: .42, vertexColors: true}),
      screen: std({color: '#020304', roughness: .18, metalness: .1, emissive: '#ffffff', emissiveMap: TX.screen, emissiveIntensity: .5}),
      shade: std({color: '#e9e7e1', roughness: .8, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide}),
      glass: std({color: '#ffffff', transparent: true, opacity: .13, roughness: .04, metalness: .1, envMapIntensity: 2.2, depthWrite: false}),
      pane: [basic({color: '#ffffff', toneMapped: false}), basic({color: '#ffffff', toneMapped: false})],
      hi: basic({color: '#8cc4ff', transparent: true, opacity: .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
      floor: std({map: TX.carpet, roughness: .96}),
      cove: basic({color: '#ffe1bd'}), washStrip: basic({color: '#ffe6c9'}),
      path: basic({color: '#b9c7d8', transparent: true, opacity: .3, depthWrite: false}),
      contact: basic({map: TX.contact, transparent: true, depthWrite: false, opacity: .55}),
      lit: basic({color: '#fff1c9', transparent: true, opacity: 0, toneMapped: false}),
      glow: basic({map: TX.glow, color: '#ffd9a0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}),
      bulk: std({color: '#e4e0d8', roughness: .6}),
      exit: basic({map: TX.exit, toneMapped: false}),
    };
  }
  function inst(geo, mat, list, {cast = true, receive = true} = {}) {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((M, i) => m.setMatrixAt(i, M)); m.count = list.length;
    m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.castShadow = cast; m.receiveShadow = receive; group.add(m); return m;
  }
  function add(geo, mat, {cast = true, receive = true} = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; group.add(m); return m; }

  function build(o) {
    const t0 = performance.now();
    if (group) { scene.remove(group); group.traverse(m => m.geometry?.dispose()); for (const m of Object.values(mats)) [].concat(m).forEach(x => x.dispose()); }
    group = new THREE.Group(); scene.add(group); panes = []; hi = []; shades = []; hovered = null; openWin = null;
    mats = materials(o);
    const S = BODY[o.body] || BODY.wide, F = FAMILY[TYPE_FAMILY[o.type] || BODY_FAMILY[o.body]] || FAMILY.b777, sec = section(S);
    // One longitudinal coordinate system per deck. Never close a class boundary.
    function arrange(o) {
      const podded = o.cabin !== 'Y' && o.body !== 'narrow', K = o.cabin === 'Y' ? SEAT.Y : podded ? SEAT[o.cabin] : SEAT.R;
      const groups = o.letters, nSeats = groups.join('').length, aisle = o.cabin === 'Y' ? .48 : .62, ng = groups.length;
      const w = Math.min(K.w, (2 * sec.wz(.6) - .16 - (ng - 1) * aisle) / nSeats), P = o.stations?.[0]?.pitch || K.pitch;
      const rows = o.rows, nRows = rows[1] - rows[0] + 1;
      const rowXs=o.stations.map(s=>s.x);
      // seat positions across the cabin; A is the left window (+z when facing forward, −x)
      const zs = [], gz = [];
      let z = -(nSeats * w + (ng - 1) * aisle) / 2;
      groups.forEach((g, gi) => {
        if (gi) z += aisle;
        const z0 = z;
        for (const l of g) { zs.push({l, z: -(z + w / 2), gi}); z += w; }
        gz.push({c: -(z0 + z) / 2, w: z - z0, a: -z0, b: -z});
      });
      const aisleZ = gz.slice(1).map((g, i) => (gz[i].b + g.a) / 2);
      return {o, rowXs, rows, nRows, w, P, zs, gz, ng, aisleZ, aisle, podded};
    }
    const sections=o.sections.map(arrange).sort((a,b)=>a.rowXs[0]-b.rowXs[0]);
    const {ng,gz}=sections.at(-1);
    const seats=sections.flatMap(({o,rowXs,rows,aisleZ,P})=>rowXs.map((x,i)=>({x,row:rows[0]+i,cabin:o.cabin,aisleZ,P})));
    const stops=[];
    for(const next of seats){
      const last=stops.at(-1);
      if(last){
        const gap=next.x-last.x, n=Math.ceil(gap/1.65);
        for(let i=1;i<n;i++){
          const f=i/n;
          // Allow lateral movement only where both rows leave room in front of the next seat.
          const x=last.x+gap*f,front=next.cabin==='Y'?.48:next.P*.94-.52;
          const cross=next.aisleZ.length===2&&x-last.x>.85&&next.x-x>front+.30;
          stops.push({x,from:last.cabin,to:next.cabin,cross,
            aisleZ:last.aisleZ.map((z,j)=>z+(next.aisleZ[j]-z)*f)});
        }
      }
      stops.push(next);
    }
    const closest=x=>seats.reduce((a,b)=>Math.abs(x-a.x)<=Math.abs(x-b.x)?a:b);
    const x0=seats[0].x-seats[0].P*.55-1, x1=seats.at(-1).x+seats.at(-1).P*.5+1;
    const L=x1-x0,xm=(x0+x1)/2,zW=sec.wz(S.binLo),zi=zW-S.binD;
    if(ng===3){
      const first=seats[0],last=seats.at(-1);
      stops.unshift({x:x0+.34,aisleZ:first.aisleZ,cross:true,from:first.cabin,to:first.cabin});
      stops.push({x:x1-.39,aisleZ:last.aisleZ,cross:true,from:last.cabin,to:last.cabin});
    }
    cfg={...o,x0,x1,stops};

    // ----- sidewalls with real window openings and moulded reveals -----
    const p = o.pitchW || S.pitchW, sw = sec.sOf(F.y), Hh = Math.min(F.b + .045 + .075, sec.len - sw - .03), th = angles(Q.th, p / 2, Hh);
    const xs=o.windows.filter(x=>x-p/2>x0+.05&&x+p/2<x1-.05);
    if(!xs.length)for (let x = x0 + .75 + p / 2; x + p / 2 < x1 - .35; x += p) xs.push(x);
    const xa = xs[0] - p / 2, xb = xs[xs.length - 1] + p / 2, wallParts = [], ec = !!F.ec;
    const D = S.depth, Wsh = 2 * (F.a + .06), Hsh = 2 * (F.b + .035) + .02;
    const shadeG = new THREE.PlaneGeometry(1, 1); shadeG.translate(0, -.5, 0); shadeG.scale(Wsh, Hsh, 1);
    const barG = merge([part(rbox(Wsh, .016, .012, .005, QS), {ao: false}), part(rbox(.05, .014, .02, .006, QS).translate(0, -.004, .008), {ao: false, k: .8})]);
    for (const σ of [1, -1]) {
      wallParts.push(band(sec, S.binLo, σ, x0, x1, 0, sw - Hh + .0015), band(sec, S.binLo, σ, x0, x1, sw + Hh - .0015, sec.len));
      if (xa > x0) wallParts.push(band(sec, S.binLo, σ, x0, xa + .0015, sw - Hh, sw + Hh));
      if (xb < x1) wallParts.push(band(sec, S.binLo, σ, xb - .0015, x1, sw - Hh, sw + Hh));
      for(let i=1;i<xs.length;i++)if(xs[i]-xs[i-1]>p+.05)
        wallParts.push(band(sec,S.binLo,σ,xs[i-1]+p/2-.0015,xs[i]-p/2+.0015,sw-Hh,sw+Hh));
      const bay = windowBay(sec, S.binLo, σ, F, p, sw, Hh, th, Q.rings), rv = reveal(sec, σ, F, sw, D, bay.hole, th, Q.ring);
      const at = xs.map(x => T(x, 0, 0));
      inst(bay.geo, mats.wall, at); inst(rv.geo, mats.reveal, at);
      const pane = inst(paneGeo(rv, F, σ, 1.012, -.002, Q.th), mats.pane[σ > 0 ? 0 : 1], at, {cast: false, receive: false});
      pane.userData.info = xs.map((x, i) => {const {row,cabin}=closest(x);return {side: σ > 0 ? 'left' : 'right', x, i, row, cabin}});
      pane.userData.tint = xs.map((x, i) => ec ? (hash(i * 3.1 + σ * 17) < .16 ? 4 : hash(i * 5.7 + σ * 3) < .2 ? 2 : 0) : 0);
      panes.push(pane);
      inst(paneGeo(rv, F, σ, 1.1, D * .26, Q.th), mats.glass, at, {cast: false, receive: false});
      const h = new THREE.Mesh(rv.geo, mats.hi); h.matrixAutoUpdate = false; h.visible = false; group.add(h); hi.push(h);
      if (!ec) {
        // pull-down shades in the reveal: some part-way down, like a real cabin
        const X = V().crossVectors(rv.up, rv.n), frame = new THREE.Matrix4().makeBasis(X, rv.up, rv.n).setPosition(rv.Cw.clone().addScaledVector(rv.n, -D * .5).addScaledVector(rv.up, F.b + .035));
        const drop = xs.map((x, i) => { const r = hash(i * 1.7 + σ * 31); return r < .14 ? .5 + r * 3 : r < .26 ? .22 : 0; });
        const sh = new THREE.InstancedMesh(shadeG, mats.shade, xs.length), bar = new THREE.InstancedMesh(barG, mats.plastic, xs.length);
        sh.castShadow = bar.castShadow = true; group.add(sh, bar);
        shades.push({sh, bar, xs, drop, frame, Hsh, side: σ > 0 ? 'left' : 'right'});
      }
    }
    applyShades();
    add(merge(wallParts), mats.wall);

    // ----- overhead bins in 1.06 m segments, with door seams and latches -----
    const segL = 1.06, bx = []; for (let x = x0 + segL / 2; x < x1 + segL / 2; x += segL) bx.push(x);
    const handle = [];
    for (const σ of [1, -1]) {
      const zTop = sec.wz(S.binHi + .05), u = v => σ * v, sh = new THREE.Shape();
      sh.moveTo(u(zW + .01), S.binLo - .004); sh.lineTo(u(zi + .05), S.binLo - .004); sh.quadraticCurveTo(u(zi), S.binLo - .004, u(zi - .005), S.binLo + .05);
      sh.quadraticCurveTo(u(zi - .045), (S.binLo + S.binHi) / 2 + .03, u(zi + .03), S.binHi); sh.lineTo(u(zTop + .02), S.binHi + .05); sh.lineTo(u(zW + .02), S.binLo + .02);
      const g = new THREE.ExtrudeGeometry(sh, {depth: segL - .014, bevelEnabled: true, bevelSize: .005, bevelThickness: .005, bevelSegments: 2, curveSegments: Q.curve + 2});
      g.rotateY(-Math.PI / 2); g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-(bb.min.x + bb.max.x) / 2, 0, 0);
      inst(g, mats.bin, bx.map(x => T(x, 0, 0)));
      for (const x of bx) handle.push(T(x, S.binLo + .046, σ * (zi - .016)));
      add(rbox(L, .012, S.binD - .14, .004, Q).translate(xm, S.binLo - .012, σ * (zi + zW) / 2 + σ * .01), mats.panel);
    }
    let cBot = null, cw = 0;
    if (S.center && ng === 3) {
      cw = Math.min(1.9, gz[1].w * .92); const y0 = S.binHi - .4, y1 = S.binHi - .02, h = cw / 2, sh = new THREE.Shape();
      sh.moveTo(-h + .06, y0); sh.lineTo(h - .06, y0); sh.quadraticCurveTo(h + .01, y0, h + .015, y0 + .06); sh.quadraticCurveTo(h + .05, (y0 + y1) / 2, h - .02, y1);
      sh.lineTo(-h + .02, y1); sh.quadraticCurveTo(-h - .05, (y0 + y1) / 2, -h - .015, y0 + .06); sh.quadraticCurveTo(-h - .01, y0, -h + .06, y0);
      const g = new THREE.ExtrudeGeometry(sh, {depth: segL - .014, bevelEnabled: true, bevelSize: .005, bevelThickness: .005, bevelSegments: 2, curveSegments: Q.curve + 2});
      g.rotateY(-Math.PI / 2); g.computeBoundingBox(); const bb = g.boundingBox; g.translate(-(bb.min.x + bb.max.x) / 2, 0, 0);
      inst(g, mats.bin, bx.map(x => T(x, 0, 0)));
      for (const x of bx) for (const sd of [-1, 1]) handle.push(T(x, y0 + .046, sd * (h + .03)));
      add(rbox(L, .012, cw - .16, .004, Q).translate(xm, y0 - .008, 0), mats.panel);
      cBot = y0;
    }
    inst(part(rbox(.15, .022, .02, .006, QS), {ao: false}), mats.dark, handle, {cast: false});
    // the coloured air vent/cove lights: a strip on top of each bin row, and a wash strip under the bins
    for (const σ of [1, -1]) {
      add(new THREE.BoxGeometry(L, .012, .03).translate(xm, S.binHi + .042, σ * (zi + .05)), mats.cove, {cast: false, receive: false});
      add(new THREE.BoxGeometry(L, .01, .05).translate(xm, S.binLo - .02, σ * (zW - .05)), mats.washStrip, {cast: false, receive: false});
    }

    // ----- ceiling: tall arch on the 787, flat centre on the A350, gentle vault elsewhere -----
    {
      const zc = zi + .03, y0 = S.binHi + .02, e = {arch: 1, vault: .55, flat: .22, low: .7}[F.ceil], n = 28, pos = [], uv = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const φ = Math.PI * i / n, zz = zc * Math.cos(φ), yy = y0 + (F.top - y0) * Math.pow(Math.sin(φ), e);
        pos.push(x0, yy, zz, x1, yy, zz); uv.push(x0 / 1.53, i / n, x1 / 1.53, i / n);
      }
      for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = orient(raw(pos, idx, {uv}), c => V(0, S.binHi - .5 - c.y, -c.z)); g.computeVertexNormals();
      add(g, mats.ceil);
    }

    // ----- floor, carpet, contact shadows and the floor-level path lights along each aisle -----
    const fw = 2 * sec.wz(0) + .2;
    TX.carpet.repeat.set(L / 1.6, fw / 1.6);
    const fl = add(new THREE.PlaneGeometry(L, fw).rotateX(-Math.PI / 2).translate(xm, 0, 0), mats.floor, {cast: false});
    fl.receiveShadow = true;
    const path = [];
    for(let i=0,x=x0+.4;x<x1-.3;x+=.5){
      while(i+1<stops.length&&stops[i+1].x<x)i++;
      const a=stops[i],b=stops[i+1]||a,f=b===a?0:Math.max(0,(x-a.x)/(b.x-a.x));
      a.aisleZ.forEach((z,j)=>{
        const center=z+(b.aisleZ[j]-z)*f;
        for(const side of [-1,1])path.push(T(x,.004,center+side*.21));
      });
    }
    const lateral=[];
    for(const stop of stops)if(stop.cross){
      for(let z=stop.aisleZ[1]+.30;z<stop.aisleZ[0]-.24;z+=.38)lateral.push(T(stop.x,.004,z));
    }
    if(lateral.length)inst(new THREE.BoxGeometry(.014,.006,.09),mats.path,lateral,{cast:false,receive:false});
    inst(new THREE.BoxGeometry(.11, .006, .01), mats.path, path, {cast: false, receive: false});

    // Service cabinets only at the physical ends. Leave all class transitions open.
    const faces=[],trim=[],handles=[];
    for(const [x,dir] of [[x0,1],[x1,-1]]){
      const r=dir*Math.PI/2;
      add(new THREE.PlaneGeometry(2*S.R+.4,F.top+.3).rotateY(r).translate(x,(F.top+.3)/2,0),mats.bulk,{cast:false});
      add(new THREE.PlaneGeometry(.26,.095).rotateY(r).translate(x+dir*.012,1.88,0),mats.exit,{cast:false,receive:false});
      const n=S.center?4:2;
      for(let i=-n;i<n;i++){
        const z=(i+.5)*.57;
        trim.push(T(x+dir*.032,.88,z));
        for(const [y,h] of [[.53,.91],[1.18,.35],[1.56,.36]]){
          faces.push(T(x+dir*.064,y,z).scale(V(1,h,1)));
          handles.push(T(x+dir*.094,y+h*.27,z));
        }
      }
    }
    inst(new THREE.BoxGeometry(.045,1.76,.57),mats.dark,trim,{cast:false});
    inst(new THREE.BoxGeometry(.048,1,.554),mats.panel,faces,{cast:false});
    inst(new THREE.BoxGeometry(.022,.043,.15),mats.metal,handles,{cast:false});

    for(const {o,zs,gz,w,P,ng,nRows,rowXs,podded} of sections){
      // ----- seats -----
      const seatAt = [], contact = [];
      for (let r = 0; r < nRows; r++) for (const s of zs) seatAt.push({x: rowXs[r], z: s.z, s, r});
      const aisleSide = s => s.gi === 0 ? -1 : s.gi === ng - 1 ? 1 : Math.sign(s.z) || 1;
      if (!podded) {
        const lux = o.cabin !== 'Y', kit = recliner(w, Q, lux), M = seatAt.map(a => T(a.x, 0, a.z));
        inst(merge(kit.fabric), lux ? mats.leather : mats.fabric, M); inst(merge(kit.cover), mats.cover, M);
        inst(merge(kit.shell), mats.shell, M); inst(merge(kit.dark), mats.dark, M); inst(merge(kit.screen), mats.screen, M, {cast: false});
        // armrests shared between neighbours, a pair of legs and two cross tubes for each block of seats
        const arms = [], legs = [], beams = [];
        for (let r = 0; r < nRows; r++) for (const g of gz) {
          const n = Math.round(g.w / w);
          for (let k = 0; k <= n; k++) arms.push(T(rowXs[r], 0, g.a - k * w + (k === 0 ? -.03 : k === n ? .03 : 0)));
          for (const sd of [-1, 1]) legs.push(T(rowXs[r], 0, g.c + sd * g.w * .28));
          for (const bxx of [-.12, .12]) beams.push(T(rowXs[r] + bxx, .35, g.c).multiply(new THREE.Matrix4().makeScale(1, 1, g.w - .08)));
          contact.push(T(rowXs[r] + .02, .003, g.c).multiply(new THREE.Matrix4().makeScale(P * .8, 1, g.w + .1)));
        }
        inst(armrestGeo(Q, lux), mats.arm, arms); inst(legGeo(Q), mats.metal, legs);
        inst(part(new THREE.CylinderGeometry(.02, .02, 1, Q.curve + 2).rotateX(Math.PI / 2), {ao: false, k: .8}), mats.metal, beams);
      } else {
        for (const side of [-1, 1]) {
          const mine = seatAt.filter(a => aisleSide(a.s) === side); if (!mine.length) continue;
          const kit = pod(w, P, side, Q, o.cabin === 'F'), M = mine.map(a => T(a.x, 0, a.z));
          for (const [k, m] of [['leather', mats.leather], ['shell', mats.shell], ['wood', mats.wood], ['dark', mats.dark], ['metal', mats.metal]]) inst(merge(kit[k]), m, M);
          inst(merge(kit.screen), mats.screen, M, {cast: false});
        }
        for (const a of seatAt) contact.push(T(a.x - .05, .003, a.z).multiply(new THREE.Matrix4().makeScale(P * .9, 1, w + .12)));
      }
      inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mats.contact, contact, {cast: false, receive: false});

      // ----- passenger service units: reading light, air vent and call button above every seat -----
      const psu = merge([part(new THREE.CylinderGeometry(.022, .022, .012, 10), {ao: false, k: .95}),
        part(new THREE.CylinderGeometry(.017, .017, .02, 8).translate(.06, -.004, 0), {ao: false, k: .7}), part(new THREE.CylinderGeometry(.007, .007, .012, 6).translate(.06, -.018, 0), {ao: false, k: .2}),
        part(new THREE.BoxGeometry(.022, .008, .022).translate(.11, -.002, 0), {ao: false, k: .45})]);
      const units = [], lit = [], pools = [];
      seatAt.forEach((a, i) => {
        const g = a.s.gi, side = g === 0 ? 1 : g === ng - 1 ? -1 : 0;
        let pz, py;
        if (side) {
          const grp = zs.filter(s => s.gi === g).sort((u, v) => Math.abs(v.z) - Math.abs(u.z)), k = grp.indexOf(a.s), n = grp.length;
          const zout = zW - .12, zin = zi + .1; pz = side * (n > 1 ? zout - (zout - zin) * k / (n - 1) : (zout + zin) / 2); py = S.binLo - .022;
        } else if (cBot !== null) { pz = Math.max(-cw / 2 * .8, Math.min(cw / 2 * .8, a.z)); py = cBot - .02; }
        else return;
        const ux = a.x - (podded ? .05 : .28);
        units.push(T(ux, py, pz));
        if (hash(a.r * 17.3 + i * .71) < .24) { lit.push(T(ux, py - .007, pz)); pools.push(T(a.x - .05, podded ? .53 : .5, a.z).multiply(new THREE.Matrix4().makeScale(.42, 1, .36))); }
      });
      inst(psu, mats.plastic, units, {cast: false});
      inst(new THREE.CylinderGeometry(.02, .02, .004, 14), mats.lit, lit, {cast: false, receive: false});
      inst(new THREE.PlaneGeometry(.16, .16).rotateX(Math.PI / 2), mats.glow, lit.map(m => m.clone().multiply(T(0, -.006, 0))), {cast: false, receive: false});
      inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mats.glow, pools, {cast: false, receive: false}).userData.pool = true;

    }
    applyMood(); aimSun(); applyView();
    renderer.shadowMap.needsUpdate = true; dirty = true;
    performance.measure?.('cabin build', {start: t0, end: performance.now()});
  }

  // ---------- windows: shades, electrochromic tint, the view ----------
  function applyShades() {
    const S = new THREE.Matrix4(), M = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const sd of shades) {
      sd.xs.forEach((x, i) => {
        const f = openWin && openWin.side === sd.side && openWin.i === i ? winState.shade : sd.drop[i];
        if (f < .01) { sd.sh.setMatrixAt(i, zero); sd.bar.setMatrixAt(i, zero); return; }
        sd.sh.setMatrixAt(i, M.copy(T(x, 0, 0)).multiply(sd.frame).multiply(S.makeScale(1, f, 1)));
        sd.bar.setMatrixAt(i, M.copy(T(x, 0, 0)).multiply(sd.frame).multiply(T(0, -sd.Hsh * f, .006)));
      });
      sd.sh.instanceMatrix.needsUpdate = sd.bar.instanceMatrix.needsUpdate = true; sd.sh.computeBoundingSphere(); sd.bar.computeBoundingSphere();
    }
    renderer.shadowMap.needsUpdate = true; dirty = true;
  }
  const TINT = ['#ffffff', '#c9d3ea', '#93a4cc', '#5e6f9e', '#36426a'].map(c => new THREE.Color(c)), OTHER = new THREE.Color('#c8cfd8'), tmp = new THREE.Color();
  function applyView() {
    if (!cfg) return;
    for (const p of panes) {
      const mine = p.userData.info[0]?.side === cfg.side;
      p.material.map = mine ? viewTex : otherTex; p.material.needsUpdate = true;
      p.userData.info.forEach((inf, i) => {
        const open = openWin && openWin.side === inf.side && openWin.i === i;
        tmp.copy(TINT[open ? winState.tint : p.userData.tint[i]]); if (!mine) tmp.multiply(OTHER);
        p.setColorAt(i, tmp);
      });
      if (p.instanceColor) p.instanceColor.needsUpdate = true;
    }
    dirty = true;
  }
  function setViewCanvas(view) {
    if (!viewTex || viewTex.image !== view) { viewTex?.dispose(); viewTex = new THREE.CanvasTexture(view); viewTex.colorSpace = THREE.SRGBColorSpace; }
    else viewTex.needsUpdate = true;
    if (!otherTex) otherTex = viewTex;
    applyView();
  }

  // ---------- light: mood lighting by phase of flight, and the sun through the windows ----------
  function applyMood() {
    if (!mats) return;
    mats.cove.color.copy(mood.cove); mats.washStrip.color.copy(mood.wash);
    mats.wall.emissive.copy(mood.wash).multiplyScalar(mood.washI); mats.ceil.emissive.copy(mood.cove).multiplyScalar(mood.ceilI);
    hemi.color.copy(mood.sky); hemi.groundColor.copy(mood.ground); hemi.intensity = mood.hemi;
    down.color.copy(mood.sky); down.intensity = mood.down; bounce.color.copy(mood.ground); bounce.intensity = .06 + .5 * mood.down;
    renderer.toneMappingExposure = mood.exp; scene.environmentIntensity = mood.env; scene.fog.color.copy(mood.fog);
    mats.path.opacity = mood.path; mats.lit.opacity = mood.read; mats.glow.opacity = .6 * mood.read;
    mats.screen.emissiveIntensity = mood.screen;
  }
  function stepMood() {
    let moving = false;
    for (const k of Object.keys(moodTo)) {
      if (moodTo[k].isColor) { const c = mood[k]; const d = Math.abs(c.r - moodTo[k].r) + Math.abs(c.g - moodTo[k].g) + Math.abs(c.b - moodTo[k].b); if (d > .002) { c.lerp(moodTo[k], .07); moving = true; } else c.copy(moodTo[k]); }
      else { const d = moodTo[k] - mood[k]; if (Math.abs(d) > .002) { mood[k] += d * .07; moving = true; } else mood[k] = moodTo[k]; }
    }
    applyMood(); return moving;
  }
  function setMood(name, instant) {
    if (name === moodName && !instant) return;
    moodName = name;
    for (const [k, v] of Object.entries(MOODS[name])) { if (typeof v === 'string') moodTo[k].set(v); else moodTo[k] = v; if (instant) mood[k] = typeof v === 'string' ? mood[k].set(v) : v; }
    applyMood(); dirty = true;
  }
  function aimSun() {
    if (!cfg) return;
    const h = Math.min(16, (cfg.x1 - cfg.x0) / 2 + .5), fx = cfg.focusX ?? (cfg.x0 + cfg.x1) / 2;
    const cx = Math.max(cfg.x0 + h - .5, Math.min(cfg.x1 - h + .5, fx)), c = sun.shadow.camera;
    sun.target.position.set(cx, 1, 0); sun.position.copy(sun.target.position).addScaledVector(sunDir, 14);
    const along = Math.abs(sunDir.x) > .9;
    c.up.set(along ? 0 : 1, along ? 1 : 0, 0);
    c.left = along ? -h : -4.6; c.right = along ? h : 4.6; c.top = along ? 4.6 : h; c.bottom = along ? -4.6 : -h;
    c.near = .5; c.far = 30; c.updateProjectionMatrix(); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true; dirty = true;
  }
  // o: {sunAlt, sunRel (deg, clockwise from the nose), side, ground, alt}; the old (sunAlt, side) form still works
  function setLight(a, b) {
    const o = typeof a === 'number' ? {sunAlt: a, side: b, sunRel: b === 'left' ? -90 : 90, ground: false, alt: 11} : a;
    const alt = o.sunAlt, rel = (o.sunRel ?? 90) * Math.PI / 180, ca = Math.cos(alt * Math.PI / 180);
    const d = V(-Math.cos(rel) * ca, Math.sin(Math.max(1, alt) * Math.PI / 180), -Math.sin(rel) * ca).normalize();
    const on = smooth(-1, 7, alt);
    sun.intensity = 5.5 * on; sun.color.set('#ffb070').lerp(new THREE.Color('#fff4e4'), smooth(2, 25, alt));
    if (d.distanceTo(sunDir) > .01 || Math.abs(on - sunOn) > .01) { sunDir.copy(d); sunOn = on; aimSun(); }
    setMood(pickMood(o));
    dirty = true;
  }

  // look from the aisle next to the chosen row, toward its window, and open that window's shade
  function focus(row, side, smooth = true) {
    if (!cfg) return;
    const index=cfg.stops.findIndex(stop=>stop.row===row);
    if(index<0)return;
    cfg.side=side;cfg.position=index;anim=null;
    const {x,P,aisleZ}=cfg.stops[index];
    const pane = panes.find(p => p.userData.info[0]?.side === side);
    if (pane) { let best = 0; pane.userData.info.forEach((inf, i) => { if (Math.abs(inf.x - x) < Math.abs(pane.userData.info[best].x - x)) best = i; }); openWin = {side, i: best}; }
    applyShades(); applyView();
    cfg.focusX = x; aimSun();
    const az = side === 'left' ? Math.max(...aisleZ) : Math.min(...aisleZ);
    const target = V(Math.min(cfg.x1-.4,x + (P > 1.2 ? .7 : .86)), 1.42, az);
    smooth=smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (smooth && base.lengthSq()) anim = {from: base.clone(), to: target, yaw0: yaw, yaw1: side === 'left' ? Math.PI - .35 : .35, t: 0};
    else { base.copy(target); yaw = side === 'left' ? Math.PI - .35 : .35; }
    pitch = -.16; dirty = true;
  }

  function crossAisle(side){
    const stop=cfg?.stops[cfg.position];
    if(!stop?.cross||side===cfg.side||anim?.cross)return false;
    cfg.side=side;
    // Complete the approach before moving sideways, even on a rapid second tap.
    const az=side==='left'?Math.max(...stop.aisleZ):Math.min(...stop.aisleZ);
    const to=V(stop.x,1.56,az),start=anim?.to||base;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      base.copy(to);anim=null;
    }else{
      const next={from:start.clone(),to,yaw0:anim?.yaw1??yaw,yaw1:anim?.yaw1??yaw,t:0,cross:true};
      if(anim){anim.then=next;anim.cross=true}else anim=next;
    }
    dirty=true;
    return true;
  }
  function walk(step=0,face=0) {
    if (!cfg) return;
    if(anim?.cross)return;
    cfg.position=Math.max(0,Math.min(cfg.stops.length-1,(cfg.position??0)+step));
    const stop=cfg.stops[cfg.position],{x,aisleZ}=stop;
    const az=cfg.side==='left'?Math.max(...aisleZ):Math.min(...aisleZ);
    const to=V(stop.cross?x:x+.18,1.56,az);
    const end=face?face*Math.PI/2:step?Math.sign(-step)*Math.PI/2:yaw;
    const fromYaw=end-Math.atan2(Math.sin(end-yaw),Math.cos(end-yaw));
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      anim=null;base.copy(to);yaw=end;
    }else anim={from:base.clone(),to,yaw0:fromYaw,yaw1:end,t:0};
    cfg.focusX=x;aimSun();pitch=-.10;dirty=true;
    return {...stop,side:cfg.side,atFront:cfg.position===0,atBack:cfg.position===cfg.stops.length-1};
  }
  // ---------- input: drag to look around, hover and click windows ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let drag = null, moved = 0;
  const pick = e => {
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(panes, false)[0];
    return hit ? {...hit.object.userData.info[hit.instanceId], mesh: hit.object} : null;
  };
  function floorStep(e){
    // Ray already goes through this pointer. Reject rays outside the current aisle.
    const r=canvas.getBoundingClientRect();
    ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
    ray.setFromCamera(ndc,camera);
    const {direction,origin}=ray.ray;
    if(!cfg||direction.y>=-.065)return;
    const at=ray.ray.at(-origin.y/direction.y,V());
    if(at.x<cfg.x0||at.x>cfg.x1||Math.abs(at.x-base.x)<.25)return;
    const closest=cfg.stops.reduce((a,b)=>Math.abs(a.x-at.x)<Math.abs(b.x-at.x)?a:b);
    const aisle=cfg.side==='left'?Math.max(...closest.aisleZ):Math.min(...closest.aisleZ);
    if(Math.abs(aisle-at.z)<.32)onStep?.(Math.sign(at.x-base.x));
  }
  const setHover = p => {
    if ((p && hovered && p.mesh === hovered.mesh && p.i === hovered.i) || (!p && !hovered)) return;
    for (const h of hi) h.visible = false;
    hovered = p;
    if (p) { const h = hi[panes.indexOf(p.mesh)]; h.matrix.makeTranslation(p.x, 0, 0); h.visible = true; }
    canvas.style.cursor = p ? 'pointer' : 'grab'; onHover?.(p ? {side: p.side, x: p.x, row: p.row, cabin:p.cabin} : null); dirty = true;
  };
  canvas.addEventListener('pointerdown', e => { if(anim?.cross)return;anim=null;drag = {x: e.clientX, y: e.clientY, yaw, pitch}; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      yaw = drag.yaw + dx * .005; pitch = Math.max(-.7, Math.min(.5, drag.pitch + dy * .004)); dirty = true;
    } else if (e.pointerType === 'mouse') setHover(pick(e));
  });
  canvas.addEventListener('pointerup', e => {
    const was = drag; drag = null;
    if (was && moved < 6) {
      let p = pick(e);
      if(!p&&e.pointerType==='touch')for(const [dx,dy] of [[-9,0],[9,0],[0,-9],[0,9],[-16,0],[16,0]]){
        p=pick({clientX:e.clientX+dx,clientY:e.clientY+dy});if(p)break;
      }
      if (p) onWindow?.({side: p.side, x: p.x, row: p.row, cabin:p.cabin});
      else floorStep(e);
    }
  });
  canvas.addEventListener('pointercancel',()=>{drag=null;setHover(null)});
  canvas.addEventListener('pointerleave', () => setHover(null));

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 520 ? 72 : 62; camera.updateProjectionMatrix(); dirty = true;
  }
  let previous=0;
  const debugStats=new URLSearchParams(location.search).get('debug')==='1';
  function loop(now=performance.now()) {
    const dt=Math.min(64,now-previous);previous=now;
    raf = requestAnimationFrame(loop);
    if (anim) {
      anim.t = Math.min(1, anim.t + dt/(anim.cross&&!anim.then?680:360)); const k = anim.t * anim.t * (3 - 2 * anim.t);
      base.lerpVectors(anim.from, anim.to, k); yaw = anim.yaw0 + (anim.yaw1 - anim.yaw0) * k; dirty = true;
      if (anim.t >= 1) anim = anim.then||null;
    }
    if (stepMood()) dirty = true;
    if (!dirty) return;
    dirty = false;
    camera.position.copy(base);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    renderer.render(scene, camera);
    if (debugStats) {
      canvas.dataset.triangles=renderer.info.render.triangles;
      canvas.dataset.calls=renderer.info.render.calls;
    }
  }
  return {
    build, focus, walk, crossAisle, setViewCanvas, setLight, resize,

    setWindow({shade, tint} = {}) { if (shade !== undefined) winState.shade = shade; if (tint !== undefined) winState.tint = tint; applyShades(); applyView(); },
    redraw() { if (viewTex) viewTex.needsUpdate = true; dirty = true; },
    start() { resize(); cancelAnimationFrame(raf); loop(); },
    stop() { cancelAnimationFrame(raf); },
    dispose() { cancelAnimationFrame(raf); renderer.dispose(); }
  };
}
