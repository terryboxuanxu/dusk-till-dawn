// Day 05 · the view from the window, in WebGL. A curved Earth seen from the aircraft's real height and heading:
// ground imagery from coarse to sharp (NASA Blue Marble, NASA 500 m tiles, Sentinel-2 cloudless tiles nearby),
// Black Marble city lights at night, a cloud deck, a scattering sky with the sun, moon and stars,
// aerial perspective toward the horizon, and the wing for over-wing seats. Units are kilometres.
import * as THREE from './vendor/three.module.js';
import {LIVERIES} from './liveries.js?v=1';

const R = 6371, RAD = Math.PI / 180, CLOUD = 2.6;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
function destination(lat, lon, brg, ang) {
  const sl = Math.sin(lat), cl = Math.cos(lat), sa = Math.sin(ang), ca = Math.cos(ang);
  const la = Math.asin(sl * ca + cl * sa * Math.cos(brg));
  return [lon + Math.atan2(Math.sin(brg) * sa * cl, ca - sl * Math.sin(la)), la];
}
const merc = (lon, lat) => { const la = Math.max(-1.484, Math.min(1.484, lat)); return [lon / (2 * Math.PI) + .5, (1 - Math.log(Math.tan(Math.PI / 4 + la / 2)) / Math.PI) / 2]; };
const wrapPi = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
// local east / up / south frame (three's −z is north): azimuth from north, clockwise; altitude above the horizon
const dirAzAlt = (az, alt) => V(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));

export function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

// ---------- tiles: a small shared loader with priorities ----------
const cache = new Map(), queue = [];
let busy = 0;
function getTile(url, prio, cb) {
  let e = cache.get(url);
  if (e) {
    cache.delete(url); cache.set(url, e);
    if (e.ok) return e.img;
    if (!e.fail) { if (cb) e.cbs.add(cb); if (e.queued) e.prio = Math.min(e.prio, prio); }
    return null;
  }
  e = {img: null, ok: false, fail: false, queued: true, prio, cbs: new Set(cb ? [cb] : [])};
  cache.set(url, e); queue.push(url);
  if (cache.size > 420) for (const [k, v] of cache) { if (cache.size <= 360) break; if (v.ok || v.fail) cache.delete(k); }
  pump();
  return null;
}
function pump() {
  while (busy < 6 && queue.length) {
    queue.sort((a, b) => (cache.get(a)?.prio ?? 99) - (cache.get(b)?.prio ?? 99));
    const url = queue.shift(), e = cache.get(url);
    if (!e || !e.queued) continue;
    e.queued = false; busy++;
    const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async';
    const done = ok => { busy--; if (ok) { e.img = im; e.ok = true; } else e.fail = true; for (const f of e.cbs) f(); e.cbs.clear(); pump(); };
    im.onload = () => done(true); im.onerror = () => done(false);
    im.src = url;
  }
}
const debugCity = new URLSearchParams(location.search).get('debug') === '1';
const EOX = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;

// A canvas that tiles are drawn into as they arrive; empty parts stay transparent so coarser layers show through.
class Atlas {
  constructor(px, aniso) {
    this.c = document.createElement('canvas'); this.c.width = this.c.height = px; this.x = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = aniso;
    this.key = ''; this.box = new THREE.Vector4(); this.on = 0;
  }
  set(key, list, prio, changed) {
    if (key === this.key) return;
    this.key = key; this.x.clearRect(0, 0, this.c.width, this.c.height); this.on = 0;
    for (const t of list) {
      const img = getTile(t.url, prio, () => { if (this.key !== key) return; const e = cache.get(t.url); if (e?.ok) { this.x.drawImage(e.img, t.x, t.y, t.w, t.h); this.on = 1; this.tex.needsUpdate = true; changed(); } });
      if (img) { this.x.drawImage(img, t.x, t.y, t.w, t.h); this.on = 1; }
    }
    this.tex.needsUpdate = true;
  }
}

// ---------- shaders ----------
const SKY = /* glsl */`
uniform vec3 uSun; uniform float uSunE; uniform float uH;
const vec3 BR = vec3(5.802e-3, 13.558e-3, 33.1e-3);   // Rayleigh scattering at sea level, per km
const float BM = 9.0e-3;                               // Mie (haze) scattering at sea level, per km
const vec3 BO = vec3(0.65e-3, 1.881e-3, 0.085e-3) * 25.0; // ozone absorption through its layer (zenith)
float airmass(float e) {
  float z = 90.0 - degrees(asin(clamp(e, -1.0, 1.0)));
  return 1.0 / (max(e, 0.0) + 0.50572 * pow(max(96.07995 - z, 0.6), -1.6364));
}
float ozMass(float e) { return 1.0 / sqrt(max(e, 0.0) * max(e, 0.0) + 0.0035) * 0.95 + 0.05; } // a thin layer high up
vec3 trans(float e, float h) { return exp(-(BR * 8.0 * exp(-h / 8.0) + BM * 1.2 * exp(-h / 1.2)) * airmass(e) - BO * min(ozMass(e), 17.0)); }
float earthShadow(float e) { return smoothstep(-0.11, 0.015, e); }
// sky radiance seen from height uH toward unit direction v
vec3 skyRad(vec3 v) {
  float e = max(v.y, 0.0), mu = dot(v, uSun);
  float dR = exp(-uH / 8.0), dM = exp(-uH / 1.2), am = airmass(e);
  vec3 bR = BR * dR; float bM = BM * dM;
  vec3 tauV = (BR * 8.0 * dR + BM * 1.2 * dM) * am;
  vec3 sunT = trans(uSun.y, uH) * earthShadow(uSun.y);
  float pR = 0.0596831 * (1.0 + mu * mu), g = 0.78;
  float pM = 0.0795775 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5);
  vec3 col = uSunE * sunT * (bR * pR + bM * pM) / (bR + bM) * (1.0 - exp(-tauV));
  // twilight: light scattered over the horizon keeps a deep blue sky for a while after sunset
  col += uSunE * vec3(0.0018, 0.0034, 0.0085) * smoothstep(-0.30, -0.02, uSun.y) * (1.0 - earthShadow(uSun.y)) * (0.6 + 0.4 * (1.0 - e));
  return col + vec3(0.00012, 0.00016, 0.00028);   // night airglow
}
// aerial perspective along a path of length d (km) from the camera at uH down to height h1
vec3 aerial(vec3 col, vec3 dir, float d, float h1) {
  float h0 = uH, dh = max(abs(h0 - h1), 0.02);
  float dR = 8.0 / dh * abs(exp(-min(h0, h1) / 8.0) - exp(-max(h0, h1) / 8.0));
  float dM = 1.2 / dh * abs(exp(-min(h0, h1) / 1.2) - exp(-max(h0, h1) / 1.2));
  vec3 T = exp(-(BR * dR + BM * dM) * d);
  vec3 hz = skyRad(normalize(vec3(dir.x, 0.015, dir.z))) * mix(1.0, 0.72, smoothstep(0.0, 0.25, -dir.y));
  return col * T + hz * (1.0 - T);
}
`;
const NOISE = /* glsl */`
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;
const GROUND_V = /* glsl */`
attribute vec2 aLL; attribute vec2 aM; attribute vec2 aKm;
varying vec2 vLL; varying vec2 vM; varying vec2 vKm; varying vec3 vN; varying vec3 vP;
void main() {
  vLL = aLL; vM = aM; vKm = aKm; vP = position;
  vN = normalize(position - vec3(0.0, -(6371.0 + uH), 0.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const GROUND_F = /* glsl */`
precision highp float;
varying vec2 vLL; varying vec2 vM; varying vec2 vKm; varying vec3 vN; varying vec3 vP;
uniform sampler2D uDay, uNight, uCloud, uLD, uLN, uE0, uE1, uE2;
uniform vec4 uLBox, uB0, uB1, uB2; uniform vec4 uOn; uniform float uOn2; // local day, local night, then the three Sentinel levels
uniform float uLon0, uCloudOn; uniform vec2 uShadow; uniform vec3 uMoon;
${NOISE}
float edge(vec2 u) { return smoothstep(0.0, 0.05, min(min(u.x, u.y), min(1.0 - u.x, 1.0 - u.y))); }
vec4 eox(sampler2D t, vec4 b) {
  vec2 u = (vM - b.xy) / (b.zw - b.xy);
  vec4 c = texture2D(t, vec2(u.x, 1.0 - u.y)); c.a *= edge(u) * step(0.0, u.x) * step(u.x, 1.0) * step(0.0, u.y) * step(u.y, 1.0); return c;
}
void main() {
  float lon = vLL.x + uLon0, lat = vLL.y;
  vec2 g = vec2(lon / 6.2831853 + 0.5, lat / 3.1415927 + 0.5);
  vec3 alb = texture2D(uDay, g).rgb, lights = texture2D(uNight, g).rgb;
  vec2 lu = vec2((vLL.x - uLBox.x) / (uLBox.z - uLBox.x), (lat - uLBox.y) / (uLBox.w - uLBox.y));
  float lin = edge(lu) * step(0.0, lu.x) * step(lu.x, 1.0) * step(0.0, lu.y) * step(lu.y, 1.0);
  vec4 ld = texture2D(uLD, lu), ln = texture2D(uLN, lu);
  alb = mix(alb, ld.rgb, ld.a * lin * uOn.x);
  lights = mix(lights, ln.rgb, ln.a * lin * uOn.y);
  vec4 e0 = eox(uE0, uB0); alb = mix(alb, e0.rgb, e0.a * uOn.z);
  vec4 e1 = eox(uE1, uB1); alb = mix(alb, e1.rgb, e1.a * uOn.w);
  vec4 e2 = eox(uE2, uB2); alb = mix(alb, e2.rgb, e2.a * uOn2);
  vec3 N = normalize(vN), V = -normalize(vP);
  float ndl = dot(N, uSun), d = length(vP);
  vec3 sunT = trans(ndl, 0.0) * earthShadow(ndl);
  float day = smoothstep(-0.12, 0.2, ndl);
  // cloud shadows, cast toward the sun
  float cs = texture2D(uCloud, g + uShadow).r;
  float shade = 1.0 - 0.5 * smoothstep(0.12, 0.8, cs) * uCloudOn * smoothstep(0.0, 0.25, ndl);
  vec3 E = uSunE * sunT * max(ndl, 0.0) * shade + skyRad(vec3(0.0, 1.0, 0.0)) * 1.3 + uMoon * max(ndl * -1.0 + 0.2, 0.2);
  vec3 col = alb * E / 3.1415927;
  // the sun's glint on water
  float water = smoothstep(0.03, 0.0, max(alb.r, alb.g * 0.7) - alb.b * 0.55) * step(dot(alb, vec3(0.33)), 0.12);
  vec3 H = normalize(uSun + V);
  col += water * uSunE * sunT * pow(max(dot(N, H), 0.0), 900.0) * 40.0 * shade;
  col += water * uSunE * sunT * pow(max(dot(N, H), 0.0), 60.0) * 0.6 * shade;
  // city lights: Black Marble, plus single street lights close by
  float L = dot(pow(lights, vec3(1.0)), vec3(0.33));
  vec3 lamp = vec3(1.0, 0.56, 0.22) * pow(L, 2.6) * 0.07;
  vec2 q = vM * 40075016.7 * cos(lat);
  float mpp = length(fwidth(q));
  float spark = 0.0;
  for (int k = 0; k < 2; k++) {   // two offset lattices so the lights never line up
    vec2 qq = q / (k == 0 ? 64.0 : 47.0) + float(k) * 17.3, id = floor(qq);
    vec2 f = fract(qq) - 0.5 - (vec2(hash(id), hash(id + 3.7)) - 0.5) * 0.85;
    spark += step(hash(id + 9.1 + float(k)), L * 0.75) * smoothstep(0.5, 0.0, length(f) * 56.0 / max(mpp * 1.6, 8.0)) * (0.6 + 0.8 * hash(id + 5.5));
  }
  spark *= smoothstep(60.0, 14.0, mpp);
  lamp += vec3(1.0, 0.72, 0.4) * spark * 1.8 * min(1.0, 14.0 / max(mpp, 1.0));
  col += lamp * (1.0 - day) * 0.3;
  col = aerial(col, -V, d, 0.0);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const CLOUD_F = /* glsl */`
precision highp float;
varying vec2 vLL; varying vec2 vM; varying vec2 vKm; varying vec3 vN; varying vec3 vP;
uniform sampler2D uCloud; uniform float uLon0, uBelow; uniform vec2 uSunXZ; uniform vec3 uMoon;
${NOISE}
void main() {
  vec2 g = vec2((vLL.x + uLon0) / 6.2831853 + 0.5, vLL.y / 3.1415927 + 0.5);
  float cov = smoothstep(0.08, 0.85, texture2D(uCloud, g).r);
  vec2 p = vKm;
  float n = fbm(p / 11.0) * 0.6 + fbm(p / 2.6 + 7.3) * 0.4;
  float dens = cov * 1.3 - (1.0 - n) * 0.78;
  float a = smoothstep(0.0, 0.2, dens);
  if (a < 0.004) discard;
  vec3 N = normalize(vN); float ndl = dot(N, uSun), d = length(vP);
  float lit = clamp(0.7 + (n - (fbm((p - uSunXZ * 3.0) / 11.0) * 0.6 + fbm((p - uSunXZ * 3.0) / 2.6 + 7.3) * 0.4)) * 3.0, 0.35, 1.25);
  vec3 sunT = trans(ndl, ${CLOUD.toFixed(1)}) * earthShadow(ndl + 0.02);
  vec3 col = uSunE * sunT * (0.25 + 0.75 * max(ndl + 0.15, 0.0)) * lit * 0.27 + skyRad(vec3(0.0, 1.0, 0.0)) * 0.75 + uMoon * 0.12;
  col *= mix(1.0, 0.55 + 0.25 * (1.0 - a), uBelow);
  col = aerial(col, -normalize(-vP), d, ${CLOUD.toFixed(1)});
  gl_FragColor = vec4(col, a * smoothstep(0.0, 0.6, 1.0 - d / 900.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SKY_V = /* glsl */`varying vec3 vD; void main() { vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const SKY_F = /* glsl */`
varying vec3 vD;
void main() {
  vec3 v = normalize(vD);
  vec3 col = skyRad(v);
  float mu = dot(v, uSun);
  col += uSunE * trans(uSun.y, uH) * earthShadow(uSun.y + 0.01) * smoothstep(0.99996, 0.999985, mu) * 60.0;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// the same sky in JS, for lighting the wing
const BR = [5.802e-3, 13.558e-3, 33.1e-3], BM = 9.0e-3;
function airmass(e) { const z = 90 - Math.asin(Math.max(-1, Math.min(1, e))) / RAD; return 1 / (Math.max(e, 0) + 0.50572 * Math.pow(Math.max(96.07995 - z, .6), -1.6364)); }
const BO = [0.65e-3 * 25, 1.881e-3 * 25, 0.085e-3 * 25];
function transJS(e, h) { const am = airmass(e), om = Math.min(17, 1 / Math.sqrt(Math.max(e, 0) ** 2 + .0035) * .95 + .05); return BR.map((b, i) => Math.exp(-(b * 8 * Math.exp(-h / 8) + BM * 1.2 * Math.exp(-h / 1.2)) * am - BO[i] * om)); }
function shadowJS(e) { return smooth(-.11, .015, e); }

// ---------- the wing (metres; X forward, Y up, Z outward from the window) ----------
const WINGS = {
  narrow: {S: 16, cr: 6, ct: 1.4, sweep: 25, dih: 6, x0: 2.4, y0: -2.2, z0: 1.5, eng: [.34], er: .95, el: 4.3, tip: 'sharklet', hw: 2.3},
  b787: {S: 27, cr: 10.4, ct: 1.6, sweep: 32, dih: 6.5, x0: 3.4, y0: -2.9, z0: 2, eng: [.31], er: 1.75, el: 6.4, tip: 'raked', hw: 0},
  a350: {S: 28.5, cr: 10.8, ct: 1.8, sweep: 31.9, dih: 5.6, x0: 3.4, y0: -2.9, z0: 2, eng: [.32], er: 1.7, el: 6.2, tip: 'sharklet', hw: 4},
  b777: {S: 28.8, cr: 11, ct: 1.9, sweep: 31.6, dih: 6, x0: 3.4, y0: -3, z0: 2.1, eng: [.3], er: 2.0, el: 7, tip: 'raked', hw: 0},
  a330: {S: 26.5, cr: 10, ct: 1.8, sweep: 30, dih: 5.5, x0: 3.2, y0: -2.8, z0: 2, eng: [.31], er: 1.5, el: 5.6, tip: 'winglet', hw: 2.7},
  a380: {S: 36.8, cr: 15, ct: 2.6, sweep: 33.5, dih: 5.6, x0: 4.4, y0: -3.6, z0: 2.6, eng: [.27, .5], er: 1.7, el: 6.4, tip: 'fence', hw: 1.6}
};
const WING_FAMILY = {B738: 'narrow', B38M: 'narrow', A20N: 'narrow', A21N: 'narrow', A330: 'a330', A339: 'a330', B788: 'b787', B789: 'b787', B78X: 'b787', A359: 'a350', A35K: 'a350', B77W: 'b777', A388: 'a380'};
// NACA-like thickness, a little fuller on top
const yt = (u, t) => 5 * t * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
// loft airfoil sections into one surface: each section {le, c, aft, up, t, u0, u1}
function loft(secs, nc = 14) {
  const us = [...Array(nc + 1)].map((_, i) => (1 - Math.cos(Math.PI * i / nc)) / 2), ring = [];
  for (const s of secs) {
    const pts = [];
    for (let i = nc; i >= 0; i--) pts.push(s.le.clone().addScaledVector(s.aft, (s.u0 + us[i] * (s.u1 - s.u0)) * s.c).addScaledVector(s.up, yt(us[i], s.t) * 1.15 * s.c * (s.u1 - s.u0)));
    for (let i = 1; i <= nc; i++) pts.push(s.le.clone().addScaledVector(s.aft, (s.u0 + us[i] * (s.u1 - s.u0)) * s.c).addScaledVector(s.up, -yt(us[i], s.t) * .8 * s.c * (s.u1 - s.u0)));
    ring.push(pts);
  }
  const m = ring[0].length, pos = [], idx = [], uv = [];
  ring.forEach((r, k) => r.forEach((p, i) => { pos.push(p.x, p.y, p.z); const s = secs[k]; uv.push(s.u0 + Math.abs(i - nc) / nc * (s.u1 - s.u0), (s.v ?? k / (ring.length - 1))); }));
  for (let k = 0; k < ring.length - 1; k++) for (let i = 0; i < m - 1; i++) { const a = k * m + i, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// panel lines, the bare-metal leading edge and the spoilers, drawn in (chord, span)
let wingTex = null;
function wingSkin() {
  if (wingTex) return wingTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), W = 1024, H = 512;
  x.fillStyle = '#e6e9ec'; x.fillRect(0, 0, W, H);
  const g = x.createLinearGradient(0, 0, W * .09, 0); g.addColorStop(0, '#9aa1a9'); g.addColorStop(.8, '#b9bfc6'); g.addColorStop(1, '#e6e9ec'); x.fillStyle = g; x.fillRect(0, 0, W * .09, H);
  x.strokeStyle = 'rgba(70,78,88,.35)'; x.lineWidth = 1.5;
  for (const u of [.09, .24, .42, .58, .745]) { x.beginPath(); x.moveTo(u * W, 0); x.lineTo(u * W, H); x.stroke(); }
  for (let v = 0; v < 1; v += 1 / 14) { x.beginPath(); x.moveTo(W * .09, v * H); x.lineTo(W * .74, v * H); x.stroke(); }
  x.fillStyle = 'rgba(60,66,74,.12)'; for (let v = .1; v < .62; v += .1) x.fillRect(W * .6, v * H + 2, W * .14, H * .1 - 4);
  x.strokeStyle = 'rgba(40,44,50,.45)'; for (let v = .1; v < .62; v += .1) { x.strokeRect(W * .6, v * H + 2, W * .14, H * .1 - 4); }
  x.fillStyle = 'rgba(30,34,40,.5)'; x.font = 'bold 13px Arial'; x.save(); x.translate(W * .3, H * .18); x.fillText('NO STEP', 0, 0); x.restore();
  wingTex = new THREE.CanvasTexture(c); wingTex.colorSpace = THREE.SRGBColorSpace; wingTex.anisotropy = 8; return wingTex;
}
function buildWing(type, code) {
  const W = WINGS[WING_FAMILY[type] || 'b787'], liv = LIVERIES[code] || {};
  const tailBg = liv.tail ? (Array.isArray(liv.tail.bg) ? liv.tail.bg[0] : liv.tail.bg) : null;
  const wl = liv.wl || tailBg || '#cfd4da';
  const grp = new THREE.Group(), tl = Math.tan(W.sweep * RAD), td = Math.tan(W.dih * RAD);
  const paint = new THREE.MeshStandardMaterial({color: liv.wing || '#dfe3e7', map: wingSkin(), roughness: .36, metalness: .28, side: THREE.DoubleSide});
  const flapM = new THREE.MeshStandardMaterial({color: '#b9bec5', roughness: .5, metalness: .3, side: THREE.DoubleSide});
  const sec = (s, u0 = 0, u1 = 1, t = .12 - .03 * s) => {
    const z = s * W.S, c = W.cr + (W.ct - W.cr) * Math.pow(s, .85);
    return {le: V(W.x0 - z * tl, W.y0 + z * td, W.z0 + z), c, aft: V(-1, 0, 0), up: V(0, 1, 0), t, u0, u1, v: s};
  };
  const fs = [.05, .2, .35, .5, .62];
  grp.add(new THREE.Mesh(loft(fs.map(s => sec(s, 0, .74)).concat([]), 14), paint));
  grp.add(new THREE.Mesh(loft([0, .05].map(s => sec(s))), paint));
  // outboard wing and the tip
  const out = [.62, .72, .82, .92, 1].map(s => sec(s));
  const tip = out[out.length - 1];
  if (W.tip === 'raked') {
    for (let k = 1; k <= 4; k++) { const f = k / 4; out.push({le: tip.le.clone().add(V(-f * 3.2 - f * f * 1.2, f * .5 + f * f * .5, f * 3.4)), c: W.ct * (1 - .55 * f), aft: V(-1, 0, 0), up: V(0, 1, 0), t: .08, u0: 0, u1: 1}); }
  } else if (W.hw) {
    const cant = W.tip === 'fence' ? 0 : .25;
    for (let k = 1; k <= 6; k++) {
      const f = k / 6, ph = Math.min(1, f * 1.7) * (Math.PI / 2 - cant), r = W.tip === 'fence' ? 0 : .9;
      const up = V(0, Math.cos(ph), -Math.sin(ph));
      const le = tip.le.clone().add(V(-f * W.hw * .55, r * Math.sin(ph) + Math.max(0, f - .55) * W.hw * Math.cos(cant), r * (1 - Math.cos(ph)) + Math.max(0, f - .55) * W.hw * Math.sin(cant) * .4));
      out.push({le, c: W.ct * (1 - .6 * f), aft: V(-1, 0, 0), up, t: .09, u0: 0, u1: 1});
    }
  }
  grp.add(new THREE.Mesh(loft(out.slice(0, 5)), paint));
  // flaps, hinged on the rear spar
  const flap = new THREE.Mesh(loft(fs.map(s => sec(s, .76, 1, .07))), flapM);
  const h0 = sec(fs[0]), h1 = sec(fs[fs.length - 1]);
  const hinge = [h0.le.clone().addScaledVector(h0.aft, .75 * h0.c), h1.le.clone().addScaledVector(h1.aft, .75 * h1.c)];
  const piv = new THREE.Group(); piv.position.copy(hinge[0]); flap.position.copy(hinge[0]).negate(); piv.add(flap); grp.add(piv);
  const axis = V().subVectors(hinge[1], hinge[0]).normalize();
  for (const s of [.16, .3, .44, .58]) { const q = sec(s), f = new THREE.Mesh(new THREE.CapsuleGeometry(.22, q.c * .42, 4, 10), flapM); f.rotation.z = Math.PI / 2; f.position.copy(q.le).add(V(-q.c * .86, -q.c * .07, 0)); grp.add(f); }
  // engines
  const nac = new THREE.MeshStandardMaterial({color: liv.eng || '#e4e7ea', roughness: .35, metalness: .25});
  const dark = new THREE.MeshStandardMaterial({color: '#1d2026', roughness: .6, metalness: .4});
  for (const e of W.eng) {
    const s = sec(e), r = W.er, L = W.el;
    const lathe = [[r * .86, 0], [r * .98, .12], [r, .5], [r * 1.01, L * .35], [r * .9, L * .78], [r * .62, L]].map(([x, y]) => new THREE.Vector2(x, y));
    const n = new THREE.Mesh(new THREE.LatheGeometry(lathe, 32), nac); n.rotation.z = Math.PI / 2;
    const front = s.le.clone().add(V(L * .55, -W.er - .45 - s.c * .05, 0));
    n.position.copy(front); grp.add(n);
    const inlet = new THREE.Mesh(new THREE.CircleGeometry(r * .86, 32), dark); inlet.rotation.y = Math.PI / 2; inlet.position.copy(front).add(V(-.02, 0, 0)); grp.add(inlet);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * .45, 1.4, 20), dark); cone.rotation.z = Math.PI / 2; cone.position.copy(front).add(V(-L - .5, 0, 0)); grp.add(cone);
    const py = new THREE.Mesh(new THREE.BoxGeometry(L * .7, .5, .3), nac); py.position.copy(front).add(V(-L * .5, r * .95, 0)); grp.add(py);
  }
  // winglet / tip paint and the navigation light
  const tipM = new THREE.MeshStandardMaterial({color: wl, roughness: .45, metalness: .2, side: THREE.DoubleSide});
  if (out.length > 5) grp.add(new THREE.Mesh(loft(out.slice(4)), W.hw ? tipM : paint));
  const navTip = out[out.length - 1].le.clone().add(V(-.3, 0, 0));
  return {grp, piv, axis, navTip};
}

// ---------- city buildings from OpenStreetMap, for takeoff and landing ----------
// Tall buildings (50 m or 15 floors and up) within 20 km of the city centre, fetched once per city from the
// public Overpass API and extruded from their real footprints. Data © OpenStreetMap contributors (ODbL).
const OSM = new Map();
// public Overpass servers, tried in turn; they are often busy, so a city's result is kept in this browser
const MIRRORS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function overpass(q) {
  for (const u of MIRRORS) {
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 45000);
    try { const r = await fetch(u + '?data=' + encodeURIComponent(q), {signal: ac.signal}); const j = JSON.parse(await r.text()); if (Array.isArray(j.elements)) return j.elements; }
    catch { /* busy or unreachable: try the next one */ } finally { clearTimeout(timer); }
  }
  throw new Error('no Overpass server answered');
}
function cityData(code, lon, lat, max, changed) {
  let e = OSM.get(code);
  if (e && !(e.state === 'failed' && Date.now() > e.retry)) return e;
  e = {state: 'loading', lon, lat}; OSM.set(code, e);
  const key = 'dtd:bld:v1:' + code;
  try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c) { e.geo = buildingsGeo(c); e.state = e.geo ? 'ready' : 'empty'; return e; } } catch { /* storage off */ }
  const q = `[out:json][timeout:40];way["building"](if: number(t["height"]) >= 50 || number(t["building:levels"]) >= 15)(around:20000,${(lat / RAD).toFixed(4)},${(lon / RAD).toFixed(4)});out tags geom qt ${max};`;
  overpass(q).then(els => {
    // compact: [top m, base m, x0, y0, x1, y1 ...] in metres east and north of the city centre
    const c0 = Math.cos(lat), list = [];
    for (const w of els) {
      const g = w.geometry; if (!g || g.length < 4) continue;
      const t = w.tags || {}, lv = parseFloat(t['building:levels']), top = Math.round(parseFloat(t.height) || (lv ? lv * 3.3 : 50)), base = Math.round(parseFloat(t.min_height) || 0);
      if (!(top > base) || top > 900) continue;
      const b = [top, base]; for (const p of g.slice(0, -1)) b.push(Math.round((p.lon * RAD - lon) * R * c0 * 1000), Math.round((p.lat * RAD - lat) * R * 1000));
      list.push(b);
    }
    try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* full: keep it for this visit only */ }
    e.geo = buildingsGeo(list); e.state = e.geo ? 'ready' : 'empty'; changed?.();
  }).catch(err => { e.state = 'failed'; e.retry = Date.now() + 120000; console.warn('Buildings unavailable:', err.message); });
  return e;
}
function buildingsGeo(list) {
  const pos = [], nor = [], uv = [], seed = [];
  let n = 0;
  for (const b of list) {
    const top = b[0] / 1000, base = b[1] / 1000, pts = [];
    for (let i = 2; i < b.length; i += 2) pts.push([b[i] / 1000, b[i + 1] / 1000]); // km east, km north
    if (pts.length < 3) continue;
    let A = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length]; A += a[0] * c[1] - c[0] * a[1]; }
    const s = Math.random(), dir = A > 0 ? 1 : -1, H = (top - base) * 1000;
    let run = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], c = pts[(i + 1) % pts.length], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy);
      if (L < 1e-6) continue;
      const nx = dir * dy / L, ny = -dir * dx / L, u0 = run * 1000, u1 = (run + L) * 1000;
      for (const [p, y, u, v] of [[a, base, u0, 0], [c, base, u1, 0], [c, top, u1, H], [a, base, u0, 0], [c, top, u1, H], [a, top, u0, H]]) { pos.push(p[0], y, -p[1]); nor.push(nx, 0, -ny); uv.push(u, v); seed.push(s); }
      run += L;
    }
    const tri = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), []);
    for (const f of tri) for (const k of f) { pos.push(pts[k][0], top, -pts[k][1]); nor.push(0, 1, 0); uv.push(0, -1); seed.push(s); }
    n++;
  }
  if (!n) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  geo.computeBoundingSphere(); geo.userData.count = n;
  return geo;
}
const BUILD_V = /* glsl */`
attribute vec2 aUV; attribute float aSeed;
varying vec3 vN; varying vec3 vP; varying vec2 vUV; varying float vSeed; varying float vY;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUV = aUV; vSeed = aSeed; vY = position.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const BUILD_F = /* glsl */`
precision highp float;
varying vec3 vN; varying vec3 vP; varying vec2 vUV; varying float vSeed; varying float vY;
uniform float uNightK;
${NOISE}
void main() {
  vec3 N = normalize(vN), V = -normalize(vP);
  float ndl = dot(N, uSun), roof = step(vUV.y, -0.5);
  vec3 base = mix(vec3(0.46, 0.45, 0.43), vec3(0.2, 0.25, 0.31), step(0.55, vSeed)) * (0.75 + 0.5 * fract(vSeed * 7.13));
  base = mix(base, vec3(0.34, 0.34, 0.35), roof);
  // windows: 1.8 m bays, 3.3 m floors; fade to their average far away
  vec2 cell = vec2(vUV.x / 1.8, vUV.y / 3.3), id = floor(cell), f = fract(cell);
  float blur = smoothstep(0.25, 0.7, max(length(fwidth(cell)), 0.0));
  float win = mix(step(0.16, f.x) * step(f.x, 0.84) * step(0.22, f.y) * step(f.y, 0.82), 0.45, blur) * (1.0 - roof);
  vec3 sunT = trans(max(ndl, 0.0), vY) * earthShadow(uSun.y);
  vec3 E = uSunE * sunT * max(ndl, 0.0) + skyRad(vec3(0.0, 1.0, 0.0)) * (1.6 + N.y);
  vec3 col = base * (1.0 - 0.45 * win) * E / 3.1415927;
  col += win * skyRad(reflect(-V, N)) * 0.12;
  float on = mix(step(hash(id + vSeed * 91.0), 0.5), 0.5, blur);
  vec3 warm = mix(vec3(1.0, 0.7, 0.38), vec3(0.82, 0.9, 1.0), step(0.82, hash(id + 3.1)));
  col += win * on * uNightK * warm * 0.55;
  col = aerial(col, -V, length(vP), max(vY, 0.0));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const ecef = (lat, lon, r) => V(r * Math.cos(lat) * Math.cos(lon), r * Math.cos(lat) * Math.sin(lon), r * Math.sin(lat));
const enu = (lat, lon) => ({e: V(-Math.sin(lon), Math.cos(lon), 0), n: V(-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)), u: V(Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat))});
// place a city's local frame (km: east, up, south) in the aircraft's frame (east, up, south of the point below it)
function cityMatrix(m, lat, lon, h, clat, clon) {
  const A = enu(lat, lon), C = enu(clat, clon), O = ecef(lat, lon, R + h), d = ecef(clat, clon, R).sub(O);
  const s = v => V(v.dot(A.e), v.dot(A.u), -v.dot(A.n));
  m.makeBasis(s(C.e), s(C.u), s(C.n.clone().negate())).setPosition(s(d));
}

export function windowView(canvas) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  renderer.autoClear = false;
  const coarse = matchMedia('(pointer:coarse)').matches, aniso = renderer.capabilities.getMaxAnisotropy();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, .6, .005, 6000);
  camera.rotation.order = 'YXZ'; scene.add(camera);
  const loader = new THREE.TextureLoader();
  let changedCb = null;
  const changed = () => changedCb?.();
  const globe = f => { const t = loader.load('./assets/' + f, changed); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
  const day = globe('day-globe-medium.jpg'), night = globe('night-globe.jpg');
  const cloudTex = loader.load('./assets/atmosphere.webp', changed); cloudTex.wrapS = THREE.RepeatWrapping;
  // coverage at the aircraft, for flying through cloud
  let covData = null;
  { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = 720; c.height = 360; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, 720, 360); covData = x.getImageData(0, 0, 720, 360).data; }; im.src = './assets/atmosphere.webp'; }
  const cover = (lon, lat) => { if (!covData) return 0; const x = Math.floor(((lon / (2 * Math.PI) + .5) % 1 + 1) % 1 * 720), y = Math.min(359, Math.floor((.5 - lat / Math.PI) * 360)); return smooth(.08, .85, covData[(y * 720 + x) * 4] / 255); };

  const px = coarse ? 1024 : 2048;
  const LD = new Atlas(px, aniso), LN = new Atlas(px, aniso), E = [0, 1, 2].map(() => new Atlas(coarse ? 1024 : 1536, aniso));
  const U = {
    uSun: {value: V(0, 1, 0)}, uSunE: {value: 20}, uH: {value: 11}, uLon0: {value: 0}, uMoon: {value: V()},
    uDay: {value: day}, uNight: {value: night}, uCloud: {value: cloudTex}, uLD: {value: LD.tex}, uLN: {value: LN.tex},
    uE0: {value: E[0].tex}, uE1: {value: E[1].tex}, uE2: {value: E[2].tex},
    uLBox: {value: new THREE.Vector4(0, 0, 1, 1)}, uB0: {value: new THREE.Vector4()}, uB1: {value: new THREE.Vector4()}, uB2: {value: new THREE.Vector4()},
    uOn: {value: new THREE.Vector4()}, uOn2: {value: 0}, uShadow: {value: new THREE.Vector2()}, uCloudOn: {value: 1}, uBelow: {value: 0}, uSunXZ: {value: new THREE.Vector2()}
  };
  const shader = (v, f, extra = {}) => new THREE.ShaderMaterial({uniforms: U, vertexShader: SKY + v, fragmentShader: SKY + f, ...extra});
  // sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), shader(SKY_V, SKY_F, {side: THREE.BackSide, depthWrite: false}));
  sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
  // stars
  let stars;
  {
    const n = 1100, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z), m = Math.pow(rnd(), 3);
      p.set([r * Math.cos(a) * 4800, z * 4800, r * Math.sin(a) * 4800], i * 3);
      const k = .22 + .78 * m, warm = rnd(); c.set([k * (.85 + .15 * warm), k * .9, k * (1 - .15 * warm)], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    stars = new THREE.Points(g, new THREE.PointsMaterial({size: coarse ? 1.6 : 1.9, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false}));
    stars.renderOrder = -1; scene.add(stars);
  }
  // moon and sun glare
  const moonC = document.createElement('canvas'); moonC.width = moonC.height = 64;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(moonC), transparent: true, depthWrite: false, toneMapped: false}));
  moon.scale.set(110, 110, 1); scene.add(moon);
  const glareC = document.createElement('canvas'); glareC.width = glareC.height = 128;
  { const x = glareC.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.08, 'rgba(255,250,235,.9)'); g.addColorStop(.25, 'rgba(255,225,180,.28)'); g.addColorStop(1, 'rgba(255,200,140,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const glare = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(glareC), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false}));
  glare.scale.set(1500, 1500, 1); scene.add(glare);

  // the ground and the cloud deck: grids around the point under the aircraft, rebuilt as it moves
  const NB = coarse ? 64 : 88, NR = coarse ? 72 : 104;
  function grid() {
    const n = NB * NR, g = new THREE.BufferGeometry(), idx = [];
    for (const [k, s] of [['position', 3], ['aLL', 2], ['aM', 2], ['aKm', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage));
    for (let r = 0; r < NR - 1; r++) for (let b = 0; b < NB - 1; b++) { const a = r * NB + b; idx.push(a, a + NB, a + 1, a + 1, a + NB, a + NB + 1); }
    g.setIndex(idx); return g;
  }
  const ground = new THREE.Mesh(grid(), shader(GROUND_V, GROUND_F, {side: THREE.DoubleSide})); ground.frustumCulled = false; scene.add(ground);
  const deck = new THREE.Mesh(grid(), shader(GROUND_V, CLOUD_F, {transparent: true, depthWrite: false, side: THREE.DoubleSide}));
  deck.frustumCulled = false; deck.renderOrder = 1; scene.add(deck);
  function fill(g, lat0, lon0, h, look, radius, aMax) {
    const P = g.attributes.position.array, LL = g.attributes.aLL.array, M = g.attributes.aM.array, K = g.attributes.aKm.array;
    const [mx0, my0] = merc(lon0, lat0), c0 = Math.cos(lat0), sx = Math.floor(lon0 * R * c0 / 4000) * 4000, sy = Math.floor(lat0 * R / 4000) * 4000;
    const d0 = Math.max(.004, h * .06), dMax = aMax * radius, ratio = dMax / d0;
    let i = 0;
    for (let r = 0; r < NR; r++) {
      const a = d0 * Math.pow(ratio, r / (NR - 1)) / radius, sa = Math.sin(a), ca = Math.cos(a);
      for (let b = 0; b < NB; b++) {
        const brg = look + (b / (NB - 1) - .5) * 2.4;
        const [lon, lat] = destination(lat0, lon0, brg, a), [mx, my] = merc(lon, lat);
        P[i * 3] = radius * sa * Math.sin(brg); P[i * 3 + 1] = radius * ca - (R + h); P[i * 3 + 2] = -radius * sa * Math.cos(brg);
        LL[i * 2] = wrapPi(lon - lon0); LL[i * 2 + 1] = lat;
        let dx = mx - mx0; dx -= Math.round(dx); M[i * 2] = dx; M[i * 2 + 1] = my - my0;
        K[i * 2] = (lon0 + wrapPi(lon - lon0)) * R * c0 - sx; K[i * 2 + 1] = lat * R - sy;
        i++;
      }
    }
    for (const k of ['position', 'aLL', 'aM', 'aKm']) g.attributes[k].needsUpdate = true;
  }

  // city buildings near takeoff and landing
  const bMat = new THREE.ShaderMaterial({uniforms: {...U, uNightK: {value: 0}}, vertexShader: SKY + BUILD_V, fragmentShader: SKY + BUILD_F, side: THREE.DoubleSide});
  const city = new THREE.Mesh(new THREE.BufferGeometry(), bMat); city.matrixAutoUpdate = false; city.frustumCulled = false; city.visible = false; scene.add(city);

  // in-cloud whiteout
  const fogM = new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, depthTest: false, depthWrite: false});
  const fog = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fogM); fog.position.z = -.01; fog.scale.set(10, 10, 1); fog.renderOrder = 10; camera.add(fog);

  // the wing, in its own pass
  const wScene = new THREE.Scene(), wCam = new THREE.PerspectiveCamera(50, .6, .2, 400); wCam.rotation.order = 'YXZ';
  const wSun = new THREE.DirectionalLight('#ffffff', 0), wHemi = new THREE.HemisphereLight('#ffffff', '#444444', 0);
  wScene.add(wSun, wSun.target, wHemi);
  const navC = document.createElement('canvas'); navC.width = navC.height = 64;
  { const x = navC.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.2, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const nav = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(navC), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false}));
  let wing = null, wingKey = '', flapNow = 0;

  // ---------- per frame ----------
  let last = null;
  function atlases(lat, lon, h, look) {
    const ahz = Math.acos(R / (R + Math.max(h, .05)));
    const focus = (km) => destination(lat, lon, look, Math.min(ahz * .7, km / R));
    // NASA 500 m: the 2 × 2 block of 6° tiles nearest a point a little way out of the window
    const [fl, fb] = focus(Math.max(20, h * 15));
    const c0 = ((Math.floor((fl / RAD + 180) / 6 - .5) % 60) + 60) % 60, r0 = Math.max(0, Math.min(28, Math.floor((90 - fb / RAD) / 6 - .5)));
    const key = c0 + '/' + r0, half = px / 2, ts = [];
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) ts.push({c: (c0 + i) % 60, r: r0 + j, x: i * half, y: j * half, w: half, h: half});
    const sunAlt = U.uSun.value.y;
    LD.set(key, ts.map(t => ({...t, url: './assets/satellite/day_' + t.c + '_' + t.r + '.webp'})), 1, changed);
    if (sunAlt < .25) LN.set(key, ts.map(t => ({...t, url: './assets/satellite/night_' + t.c + '_' + t.r + '.webp'})), 1, changed);
    const lonW = c0 * 6 - 180, latN = 90 - r0 * 6;
    U.uLBox.value.set(wrapPi(lonW * RAD - lon), (latN - 12) * RAD, wrapPi(lonW * RAD - lon) + 12 * RAD, latN * RAD);
    U.uOn.value.x = LD.on; U.uOn.value.y = LN.key === key ? LN.on : 0;
    // Sentinel-2 cloudless, three levels from wide to sharp, each centred where that level matters most
    const [mx0, my0] = merc(lon, lat), n = coarse ? 4 : 6;
    const zs = h > 6 ? [9, 11, 13] : h > 1.5 ? [10, 12, 14] : [11, 13, 15];
    zs.forEach((z, k) => {
      const m = 2 ** z, span = n * 40075 * Math.cos(lat) / m;
      const [ql, qb] = focus(span * (.32 - k * .04) + h * (2 - k * .5)), [fx, fy] = merc(ql, qb);
      const tx0 = Math.round(fx * m - n / 2), ty0 = Math.max(0, Math.min(m - n, Math.round(fy * m - n / 2)));
      const list = [], tsz = E[k].c.width / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) list.push({url: EOX(z, ((tx0 + i) % m + m) % m, ty0 + j), x: i * tsz, y: j * tsz, w: tsz, h: tsz});
      const lit = sunAlt > -.2;
      E[k].set(z + '/' + tx0 + '/' + ty0 + (lit ? '' : '/dark'), lit ? list : [], 2 + k, changed);
      let dx = tx0 / m - mx0; dx -= Math.round(dx);
      U['uB' + k].value.set(dx, ty0 / m - my0, dx + n / m, (ty0 + n) / m - my0);
    });
    U.uOn.value.z = E[0].on; U.uOn.value.w = E[1].on; U.uOn2.value = E[2].on;
  }

  async function draw(st, side, o = {}) {
    changedCb = o.onUpdate || null;
    const w = canvas.clientWidth, hgt = canvas.clientHeight; if (!w || !hgt) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, o.fast ? 1 : 2));
    renderer.setSize(w, hgt, false);
    const h = Math.max(.03, st.alt ?? 11), lat = st.lat, lon = st.lon, H = st.heading * RAD;
    let look = H + (side === 'right' ? Math.PI / 2 : -Math.PI / 2);
    // near a city on takeoff or landing, lean toward it the way a passenger would
    for (const c of o.cities || []) {
      if (h > 6) break;
      const d = Math.acos(Math.min(1, Math.sin(lat) * Math.sin(c.lat) + Math.cos(lat) * Math.cos(c.lat) * Math.cos(c.lon - lon))) * R;
      const brg = Math.atan2(Math.sin(c.lon - lon) * Math.cos(c.lat), Math.cos(lat) * Math.sin(c.lat) - Math.sin(lat) * Math.cos(c.lat) * Math.cos(c.lon - lon));
      const rel = wrapPi(brg - look);
      if (d < 70 && Math.abs(rel) < 75 * RAD) { look += Math.max(-28 * RAD, Math.min(28 * RAD, rel)) * smooth(70, 30, d); break; }
    }
    // sun and moon in the local frame
    const sun = dirAzAlt(st.sun.az * RAD, st.sun.alt * RAD);
    U.uSun.value.copy(sun); U.uH.value = h; U.uLon0.value = lon;
    const moonUp = st.moon && st.moon.alt > -2 ? smooth(-2, 4, st.moon.alt) * st.moon.fraction : 0;
    U.uMoon.value.setScalar(.06 * moonUp * (1 - smooth(-12, 0, st.sun.alt)));
    // cloud shadows fall away from the sun
    const sAlt = Math.max(.12, Math.asin(Math.max(-1, Math.min(1, sun.y))));
    const off = CLOUD / Math.tan(sAlt) / R, sa = st.sun.az * RAD;
    U.uShadow.value.set(-Math.sin(sa) * off / (2 * Math.PI * Math.cos(lat)), -Math.cos(sa) * off / Math.PI);
    U.uSunXZ.value.set(Math.sin(sa), -Math.cos(sa));
    // camera: out of the window, a little below the horizon
    const dip = Math.acos(R / (R + h));
    const hfov = (o.hfov||56) * RAD, aspect = w / hgt, vfov = 2 * Math.atan(Math.tan(hfov / 2) / aspect);
    camera.fov = vfov / RAD; camera.aspect = aspect;
    const pitch = dip + (h > 6 ? 7.5 : h > 2 ? 10 : 12) * RAD;
    camera.near = Math.max(.003, h * .04); camera.far = 6000; camera.updateProjectionMatrix();
    camera.rotation.set(-pitch, -look, 0);
    // ground and cloud deck
    fill(ground.geometry, lat, lon, h, look, R, dip * 1.03 + .002);
    const below = h < CLOUD, aDeck = below ? Math.acos(R / (R + h)) + Math.acos(R / (R + CLOUD)) : Math.acos((R + CLOUD) / (R + h));
    deck.visible = aDeck > 1e-4;
    if (deck.visible) fill(deck.geometry, lat, lon, h, look, R + CLOUD, aDeck * .999);
    U.uBelow.value = below ? 1 : 0;
    atlases(lat, lon, h, look);
    // sky objects
    const day = smooth(-4, 6, st.sun.alt), dark = 1 - smooth(-14, -4, st.sun.alt);
    stars.material.opacity = dark * (.55 + .45 * smooth(1, 9, h));
    glare.position.copy(sun).multiplyScalar(4000);
    const sunT = transJS(sun.y, h), sv = shadowJS(sun.y);
    glare.material.opacity = sv * (.35 + .65 * sunT[0]) * .9; glare.visible = sv > .01;
    glare.material.color.setRGB(1, .75 + .25 * sunT[1] / sunT[0], .5 + .5 * sunT[2] / sunT[0]);
    if (st.moon && st.moon.alt > -1) {
      moon.visible = true; moon.position.copy(dirAzAlt(st.moon.az * RAD, st.moon.alt * RAD)).multiplyScalar(4000);
      const x = moonC.getContext('2d'), c = 32, r = 26; x.clearRect(0, 0, 64, 64);
      x.fillStyle = '#f4f1e8'; x.beginPath(); x.arc(c, c, r, 0, 7); x.fill();
      const k = Math.cos(st.moon.phase * 2 * Math.PI); x.globalCompositeOperation = 'destination-out'; x.beginPath();
      if (st.moon.phase < .5) { x.arc(c, c, r + 1, Math.PI / 2, -Math.PI / 2); x.ellipse(c, c, Math.abs(k) * r, r + 1, 0, -Math.PI / 2, Math.PI / 2, k < 0); }
      else { x.arc(c, c, r + 1, -Math.PI / 2, Math.PI / 2); x.ellipse(c, c, Math.abs(k) * r, r + 1, 0, Math.PI / 2, -Math.PI / 2, k < 0); }
      x.fill(); x.globalCompositeOperation = 'source-over'; moon.material.map.needsUpdate = true;
      moon.material.opacity = (.35 + .65 * (1 - day)) * smooth(-1, 2, st.moon.alt);
    } else moon.visible = false;
    renderer.toneMappingExposure = .78 + .55 * (1 - day);
    // flying through the cloud deck
    const inC = cover(lon, lat) * (1 - smooth(.12, .55, Math.abs(h - CLOUD))) * (st.ground ? 0 : 1);
    fogM.opacity = Math.min(.96, inC * 1.15); fog.visible = fogM.opacity > .01;
    const amb = .02 + .5 * day; fogM.color.setRGB(amb * (.9 + .1 * sunT[0]), amb * (.92 + .08 * sunT[1]), amb);

    // the nearest city with a takeoff or landing view, if we are low and close
    city.visible = false; if (debugCity) delete canvas.dataset.buildings;
    if (h < 6) for (const c of o.cities || []) {
      const d = Math.acos(Math.min(1, Math.sin(lat) * Math.sin(c.lat) + Math.cos(lat) * Math.cos(c.lat) * Math.cos(c.lon - lon))) * R;
      if (d > 70) continue;
      const e = cityData(c.code, c.lon, c.lat, coarse ? 1500 : 3000, changed);
      if (e.state !== 'ready') break;
      if (city.geometry !== e.geo) city.geometry = e.geo;
      cityMatrix(city.matrix, lat, lon, h, c.lat, c.lon); city.matrixWorldNeedsUpdate = true;
      bMat.uniforms.uNightK.value = 1 - smooth(-6, 4, st.sun.alt); city.visible = true;
      if (debugCity) canvas.dataset.buildings = e.geo.userData.count;
      break;
    }
    renderer.clear(); renderer.render(scene, camera);

    // the wing for over-wing seats
    if (o.wing) {
      const key = o.type + '/' + o.airline + '/' + side;
      if (key !== wingKey) {
        if (wing) { wScene.remove(wing.grp); wing.grp.traverse(m => m.geometry?.dispose()); }
        wing = buildWing(o.type, o.airline); wingKey = key;
        if (side === 'left') wing.grp.scale.x = -1;
        wScene.add(wing.grp); wing.grp.add(nav); nav.position.copy(wing.navTip); nav.scale.set(1.6, 1.6, 1);
        nav.material.color.set(side === 'left' ? '#ff3b30' : '#34ff6a'); flapNow = 0;
      }
      // flaps: out for takeoff and further for landing, in during the climb and at cruise
      const climbing = st.t < .5, want = st.ground && st.t <= 0 ? 0 : climbing ? (h < .6 ? 10 : h < 1.8 ? 5 : 0) : (h < 1 ? 30 : h < 2.6 ? 15 : h < 4 ? 5 : 0);
      if (Math.abs(want - flapNow) > .01) { flapNow = want; wing.piv.quaternion.setFromAxisAngle(wing.axis, flapNow * RAD); }
      wCam.fov = camera.fov; wCam.aspect = aspect; wCam.updateProjectionMatrix();
      wCam.rotation.set(-pitch, Math.PI, 0);
      // light: the sun and the sky, in the aircraft's frame
      const nose = V(Math.sin(H), 0, -Math.cos(H)), stbd = V(Math.cos(H), 0, Math.sin(H));
      const s = side === 'left' ? V(-sun.dot(nose), sun.y, -sun.dot(stbd)) : V(sun.dot(nose), sun.y, sun.dot(stbd));
      wSun.position.copy(s).multiplyScalar(100); wSun.target.position.set(0, 0, 0);
      const E0 = U.uSunE.value;
      wSun.color.setRGB(sunT[0], sunT[1], sunT[2]); wSun.intensity = E0 * sv * .42;
      wHemi.color.setRGB(.5, .58, .72).multiplyScalar(.04 + 1.5 * day); wHemi.groundColor.setRGB(.34, .33, .32).multiplyScalar(.03 + 1.1 * day);
      wHemi.intensity = 1;
      nav.material.opacity = .25 + .75 * (1 - day);
      renderer.clearDepth(); renderer.render(wScene, wCam);
    }
  }
  return {
    draw,
    dispose() { renderer.dispose(); }
  };
}
