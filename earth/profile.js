import {calibrate, brow, glazing, surface, measures} from './frames.js?v=3';
export {measures};
// Side views of each aircraft type, drawn to scale from published dimensions, in a simplified version of the airline's livery.
// Units are metres; x runs from the nose (0) to the tail, y down from the fuselage centreline.
import {LIVERIES, EMBLEMS} from './liveries.js?v=1';

const TYPES = {
  B738: {fam: '737', L: 39.5, D: 4.01, H: 12.5, g: 1.2, eng: {k: 'cfm56', x: 12.3, len: 4.4, d: 2.05, y: 1.75},
    wing: {x: 14.6, cr: 7.6, ct: 1.3, semi: 17.2, le: 28, dih: 6, y: .62}, wl: 'blended',
    stab: {x: 31.4, cr: 4.0, ct: 1.3, semi: 6.6, le: 33, dih: 7}, fin: {cr: 6.6, ct: 2.1, le: 37, te: 1.1},
    gear: {n: 3.9, m: 19.6, rn: .34, rm: .57, mw: 1}, doors: [3.2, 34.9], owe: [16.6, 17.5], win: {p: .508, w: .25, h: .36, f: .42}, door: [.19, .64]},
  B38M: {fam: '737', L: 39.52, D: 4.01, H: 12.3, g: 1.2, eng: {k: 'leap', x: 11.8, len: 4.8, d: 2.2, y: 1.65, chev: 1},
    wing: {x: 14.6, cr: 7.6, ct: 1.3, semi: 17.2, le: 28, dih: 6, y: .62}, wl: 'at',
    stab: {x: 31.4, cr: 4.0, ct: 1.3, semi: 6.6, le: 33, dih: 7}, fin: {cr: 6.6, ct: 2.1, le: 37, te: 1.1},
    gear: {n: 3.9, m: 19.6, rn: .36, rm: .57, mw: 1}, doors: [3.2, 34.9], owe: [16.6, 17.5], win: {p: .508, w: .25, h: .36, f: .42}, door: [.19, .64]},
  A20N: {fam: 'a320', L: 37.57, D: 4.14, H: 11.76, g: 1.85, eng: {k: 'leap', x: 10.9, len: 5.0, d: 2.45, y: 2.12},
    wing: {x: 13.4, cr: 6.3, ct: 1.5, semi: 16.9, le: 27, dih: 5.1, y: .6}, wl: 'sharklet',
    stab: {x: 30.1, cr: 3.9, ct: 1.3, semi: 6.2, le: 32, dih: 6}, fin: {cr: 6.4, ct: 2.3, le: 38, te: 1.2},
    gear: {n: 5.07, m: 17.7, rn: .38, rm: .6, mw: 1}, doors: [3.6, 31.9], owe: [14.4, 15.2], win: {p: .533, w: .24, h: .34, f: .42}, door: [.2, .64]},
  A21N: {fam: 'a320', L: 44.51, D: 4.14, H: 11.76, g: 1.85, eng: {k: 'leap', x: 15.2, len: 5.0, d: 2.45, y: 2.12},
    wing: {x: 17.7, cr: 6.3, ct: 1.5, semi: 16.9, le: 27, dih: 5.1, y: .6}, wl: 'sharklet',
    stab: {x: 37.0, cr: 3.9, ct: 1.3, semi: 6.2, le: 32, dih: 6}, fin: {cr: 6.4, ct: 2.3, le: 38, te: 1.2},
    gear: {n: 5.07, m: 22.0, rn: .38, rm: .6, mw: 1}, doors: [3.6, 13.0, 29.0, 39.9], owe: [], win: {p: .533, w: .24, h: .34, f: .42}, door: [.2, .64]},
  A330: {fam: 'a330', L: 63.67, D: 5.64, H: 16.79, g: 2.55, eng: {k: 'trent7', x: 21.9, len: 5.9, d: 2.95, y: 3.0},
    wing: {x: 25.2, cr: 10.4, ct: 2.0, semi: 29.2, le: 32, dih: 5.5, y: .62}, wl: 'a330',
    stab: {x: 52.2, cr: 6.3, ct: 2.0, semi: 9.7, le: 33, dih: 6}, fin: {cr: 9.2, ct: 3.0, le: 40, te: 1.7},
    gear: {n: 6.2, m: 31.3, rn: .55, rm: .63, mw: 2}, doors: [5.0, 19.8, 42.3, 56.8], owe: [], win: {p: .533, w: .24, h: .36, f: .4}, door: [.27, .62]},
  B788: {fam: '787', L: 56.72, D: 5.97, H: 16.92, g: 2.6, eng: {k: 'genx', x: 18.8, len: 6.1, d: 3.3, y: 3.05, chev: 1},
    wing: {x: 22.3, cr: 11.2, ct: 1.6, semi: 29.0, le: 34, dih: 6.5, y: .6}, wl: 'raked',
    stab: {x: 45.2, cr: 6.2, ct: 1.8, semi: 9.7, le: 35, dih: 7}, fin: {cr: 9.4, ct: 3.0, le: 40, te: 1.8},
    gear: {n: 5.6, m: 28.4, rn: .55, rm: .63, mw: 2}, doors: [5.2, 17.6, 38.0, 51.2], owe: [], win: {p: .66, w: .28, h: .46, f: .4}, door: [.28, .62]},
  B789: {fam: '787', L: 62.81, D: 5.97, H: 17.02, g: 2.6, eng: {k: 'genx', x: 21.7, len: 6.1, d: 3.3, y: 3.05, chev: 1},
    wing: {x: 25.2, cr: 11.2, ct: 1.6, semi: 29.0, le: 34, dih: 6.5, y: .6}, wl: 'raked',
    stab: {x: 50.6, cr: 6.2, ct: 1.8, semi: 9.7, le: 35, dih: 7}, fin: {cr: 9.4, ct: 3.0, le: 40, te: 1.8},
    gear: {n: 5.6, m: 31.4, rn: .55, rm: .63, mw: 2}, doors: [5.2, 18.3, 41.7, 57.0], owe: [], win: {p: .66, w: .28, h: .46, f: .4}, door: [.28, .62]},
  B78X: {fam: '787', L: 68.28, D: 5.97, H: 17.02, g: 2.6, eng: {k: 'genx', x: 24.3, len: 6.1, d: 3.3, y: 3.05, chev: 1},
    wing: {x: 27.9, cr: 11.2, ct: 1.6, semi: 29.0, le: 34, dih: 6.5, y: .6}, wl: 'raked',
    stab: {x: 56.0, cr: 6.2, ct: 1.8, semi: 9.7, le: 35, dih: 7}, fin: {cr: 9.4, ct: 3.0, le: 40, te: 1.8},
    gear: {n: 5.6, m: 35.6, rn: .55, rm: .63, mw: 2}, doors: [5.2, 20.3, 46.4, 62.5], owe: [], win: {p: .66, w: .28, h: .46, f: .4}, door: [.28, .62]},
  A359: {fam: 'a350', L: 66.8, D: 6.09, H: 17.05, g: 2.7, eng: {k: 'xwb', x: 24.2, len: 6.7, d: 3.45, y: 3.2},
    wing: {x: 27.0, cr: 12.3, ct: 1.8, semi: 32.0, le: 33, dih: 5, y: .6}, wl: 'a350',
    stab: {x: 53.8, cr: 6.8, ct: 2.0, semi: 9.8, le: 34, dih: 6}, fin: {cr: 10.4, ct: 3.2, le: 40, te: 1.8},
    gear: {n: 6.0, m: 34.7, rn: .58, rm: .66, mw: 2}, doors: [5.6, 21.8, 45.3, 60.5], owe: [], win: {p: .62, w: .28, h: .4, f: .4}, door: [.28, .62]},
  A35K: {fam: 'a350', L: 73.79, D: 6.09, H: 17.08, g: 2.7, eng: {k: 'xwb', x: 27.7, len: 6.9, d: 3.5, y: 3.2},
    wing: {x: 30.4, cr: 12.6, ct: 1.8, semi: 32.0, le: 33, dih: 5, y: .6}, wl: 'a350',
    stab: {x: 60.6, cr: 6.8, ct: 2.0, semi: 9.8, le: 34, dih: 6}, fin: {cr: 10.4, ct: 3.2, le: 40, te: 1.8},
    gear: {n: 6.0, m: 38.5, rn: .58, rm: .66, mw: 3}, doors: [5.6, 22.6, 51.5, 67.5], owe: [], win: {p: .62, w: .28, h: .4, f: .4}, door: [.28, .62]},
  B77W: {fam: '777', L: 73.86, D: 6.2, H: 18.5, g: 2.9, eng: {k: 'ge90', x: 26.0, len: 7.4, d: 3.95, y: 3.15},
    wing: {x: 30.0, cr: 13.4, ct: 2.1, semi: 32.4, le: 34, dih: 6, y: .6}, wl: 'raked',
    stab: {x: 59.4, cr: 7.4, ct: 2.2, semi: 10.8, le: 35, dih: 7}, fin: {cr: 10.8, ct: 3.3, le: 41, te: 2.0},
    gear: {n: 6.4, m: 37.4, rn: .62, rm: .66, mw: 3}, doors: [5.6, 20.6, 44.0, 57.4, 67.6], owe: [], win: {p: .508, w: .25, h: .38, f: .4}, door: [.28, .62]},
  A388: {fam: 'a380', L: 72.72, D: 8.41, H: 24.09, g: 2.4, eng: {k: 'gp7', x: 28.0, len: 5.9, d: 3.3, y: 4.3, outer: {x: 34.2, y: 3.35}},
    wing: {x: 30.4, cr: 17.6, ct: 3.0, semi: 39.8, le: 35, dih: 5.6, y: .58}, wl: 'fence',
    stab: {x: 57.4, cr: 9.2, ct: 2.5, semi: 15.3, le: 36, dih: 6}, fin: {cr: 14.5, ct: 4.5, le: 42, te: 2.2},
    gear: {n: 7.4, m: 39.0, rn: .62, rm: .7, mw: 'a380'}, doors: [6.4, 21.6, 46.0, 56.4, 66.0], upper: [14.4, 43.0, 59.0], owe: [],
    win: {p: .533, w: .26, h: .36, f: .64, f2: .27}, door: [.5, .79], door2: [.13, .38]}
};
// Nose and tail shapes by family: nose length and tip height, curve exponents, tail cone and upsweep lengths (in fuselage heights).
calibrate(TYPES);
const FAM = {
  '737': {nose: 1.4, tip: .22, k1: .55, c2: .2, k2: .55, c3: .3, cone: 2.4, up: 3.3, ty: -.36, th: .14, fil: [.5, .3], fair: .05, cock: [[.9, .33], [1.32, .17], [2.85, .12], [2.75, .31]], frames: [1.7, 2.3]},
  a320: {nose: 1.3, tip: .18, k1: .62, c2: .3, k2: .6, c3: .35, cone: 2.5, up: 3.4, ty: -.3, th: .16, fil: [.3, .22], fair: .05, cock: [[1.05, .32], [1.45, .17], [3.0, .13], [3.15, .22], [2.85, .31]], frames: [2.0, 2.55]},
  a330: {nose: 1.3, tip: .18, k1: .62, c2: .3, k2: .6, c3: .35, cone: 2.6, up: 3.2, ty: -.32, th: .14, fil: [.28, .2], fair: .06, cock: [[1.4, .32], [1.95, .17], [3.9, .14], [4.1, .22], [3.7, .31]], frames: [2.6, 3.3]},
  '787': {nose: 1.65, tip: .06, k1: .4, c2: .4, k2: .5, c3: .35, cone: 2.9, up: 3.1, ty: -.4, th: .11, fil: [.22, .18], fair: .05, cock: [[1.25, .3], [1.95, .14], [3.9, .12], [3.65, .29]], frames: [2.85]},
  a350: {nose: 1.6, tip: .1, k1: .45, c2: .38, k2: .55, c3: .35, cone: 2.9, up: 3.1, ty: -.38, th: .12, fil: [.35, .25], fair: .055, cock: [[1.0, .35], [1.6, .13], [3.8, .09], [4.7, .2], [3.9, .35]], mask: 1, frames: [2.4, 3.1]},
  '777': {nose: 1.42, tip: .16, k1: .58, c2: .28, k2: .58, c3: .33, cone: 2.7, up: 3.0, ty: -.32, th: .07, fil: [.2, .18], fair: .06, cock: [[1.3, .32], [1.85, .16], [3.7, .13], [3.55, .3]], frames: [2.5, 3.1]},
  a380: {nose: 1.12, tip: .3, k1: .6, c2: .3, k2: .55, c3: .35, cone: 2.0, up: 2.5, ty: -.28, th: .1, fil: [.3, .2], fair: .05, cock: [[1.65, .47], [2.1, .39], [3.9, .37], [3.85, .47]], frames: [2.8, 3.35]}
};

const r2 = n => Math.round(n * 100) / 100;
const lerp = (a, b, t) => a + (b - a) * t;
const P = pts => pts.map(p => r2(p[0]) + ',' + r2(p[1])).join(' ');
const FONT = {
  sans: "'Helvetica Neue',Helvetica,Arial,sans-serif", serif: "Georgia,'Times New Roman',serif", round: "'Arial Rounded MT Bold','Helvetica Neue',Arial,sans-serif",
  script: "'Segoe Script','Brush Script MT','Snell Roundhand',cursive", cjk: "'STKaiti','KaiTi','Kaiti SC','Songti SC','SimSun',serif",
  cjks: "'PingFang SC','Microsoft YaHei','Noto Sans SC','Heiti SC',sans-serif", ar: "'Geeza Pro','Segoe UI','Arial',sans-serif"
};
const lum = hex => { const n = parseInt(hex.slice(1, 7), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; };
// Catmull-Rom through points → smooth closed path
function smooth(pts, closed = true) {
  const n = pts.length, p = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = p(i - 1), b = p(i), c = p(i + 1), e = p(i + 2);
    d += `C${r2(b[0] + (c[0] - a[0]) / 6)} ${r2(b[1] + (c[1] - a[1]) / 6)} ${r2(c[0] - (e[0] - b[0]) / 6)} ${r2(c[1] - (e[1] - b[1]) / 6)} ${r2(c[0])} ${r2(c[1])}`;
  }
  return d + (closed ? 'Z' : '');
}

function geometry(k) {
  const t = TYPES[k], F = FAM[t.fam], r = t.D / 2, L = t.L, D = t.D;
  const nose = brow(t.fam,r), ln = nose.end, yt = nose.y, xc = L - F.cone * D, xu = L - F.up * D, yT = F.ty * r, hT = F.th * r, lb = ln * .84;
  // curves as cubic Béziers, looked up by x
  const bez = (p0, p1, p2, p3) => { const pts = []; for (let i = 0; i <= 80; i++) { const u = i / 80, v = 1 - u; pts.push([v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]]); } return pts; };
  const at = (pts, x) => { let i = 1; while (i < pts.length - 1 && pts[i][0] < x) i++; const a = pts[i - 1], b = pts[i]; return lerp(a[1], b[1], Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0] || 1)))); };
  const noseT = nose.pts;
  const noseB = bez([0, yt], [0, yt + (r - yt) * F.k2], [lb * F.c3, r], [lb, r]);
  const tailT = bez([xc, -r], [lerp(xc, L, .45), -r], [lerp(xc, L, .8), yT - hT + (r + yT) * .08], [L, yT - hT]);
  const tailB = bez([xu, r], [lerp(xu, L, .3), r], [lerp(xu, L, .7), yT + hT + (r - yT) * .22], [L, yT + hT]);
  const top = x => x <= 0 ? yt : x < ln ? at(noseT, x) : x > xc ? at(tailT, x) : -r;
  const bot = x => x <= 0 ? yt : x < lb ? at(noseB, x) : x > xu ? at(tailB, x) : r;
  const xa = t.wing.x - .2 * t.wing.cr, xb = t.wing.x + 1.3 * t.wing.cr, bf = F.fair * D;
  const botF = x => bot(x) + (x > xa && x < xb ? bf * Math.pow(Math.sin(Math.PI * (x - xa) / (xb - xa)), .55) : 0);
  const xs = [];
  for (let i = 0; i <= 40; i++) xs.push(ln * Math.pow(i / 40, 2));
  for (let x = ln + .4; x < L; x += .4) xs.push(x);
  xs.push(L);
  const outline = 'M' + xs.map(x => r2(x) + ' ' + r2(top(x))).join('L') + 'L' + xs.slice().reverse().map(x => r2(x) + ' ' + r2(botF(x))).join('L') + 'Z';
  const B = (x, f) => { const X = x * L; return [X, top(X) + f * (bot(X) - top(X))]; };
  // liveries are laid out for one deck; on the A380 the upper part goes above the upper-deck windows and the lower part below the main deck's
  const LF = t.fam === 'a380' ? f => f <= .42 ? f * .27 / .42 : f <= .5 ? .27 + (f - .42) / .08 * .43 : .7 + (f - .5) / .5 * .3 : f => f;
  const BL = (x, f) => B(x, LF(f)), Dt = t.fam === 'a380' ? D * .6 : D;
  // a polygon in fuselage coordinates, with long edges split so it follows the fuselage's curves
  const conform = pts => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) * 60));
      for (let j = 0; j < n; j++) out.push(BL(lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)));
    }
    return out;
  };
  const ground = r + t.g, tipY = ground - t.H;
  // fin: root on the tail cone, tip at the overall height
  const fn = t.fin, xTE0 = L - fn.te, xLE0 = t.root;
  const P0 = [xLE0, top(xLE0)], P1 = [xTE0, top(xTE0)];
  const P2 = [t.lead, tipY], P3 = [t.end, tipY];
  const FIN = (u, v) => { const a = [lerp(P2[0], P0[0], v), lerp(P2[1], P0[1], v)], b = [lerp(P3[0], P1[0], v), lerp(P3[1], P1[1], v)]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; };
  const fx = xLE0 - F.fil[0] * fn.cr, Q = [lerp(P0[0], P2[0], F.fil[1]), lerp(P0[1], P2[1], F.fil[1])];
  const fin = `M${r2(fx)} ${r2(top(fx) + .5)}L${r2(fx)} ${r2(top(fx))}Q${r2(P0[0])} ${r2(P0[1])} ${r2(Q[0])} ${r2(Q[1])}L${r2(P2[0] - .15)} ${r2(P2[1] + .35)}Q${r2(P2[0])} ${r2(P2[1])} ${r2(P2[0] + .5)} ${r2(P2[1])}L${r2(P3[0])} ${r2(P3[1])}L${r2(P1[0])} ${r2(P1[1] + .6)}Z`;
  return {t, F, r, L, D, BL, Dt, top, bot, botF, outline, B, conform, ground, tipY, FIN, fin, P0, P1, P2, P3};
}

// ---------- parts ----------
function engine(e, x0, cy, liv, id, n) {
  const {len, d} = e, fe = e.k === 'trent7' ? .86 : .6, flat = e.k === 'cfm56' ? .82 : 1;
  const ux = x0 + .3 * len, ex = x0 + fe * len;
  const cowl = `M${r2(x0)} ${r2(cy - .43 * d)}C${r2(x0 + .05 * len)} ${r2(cy - .5 * d)} ${r2(ux - .1 * len)} ${r2(cy - .5 * d)} ${r2(ux)} ${r2(cy - .5 * d)}`
    + `C${r2(ux + .2 * len)} ${r2(cy - .5 * d)} ${r2(ex - .1 * len)} ${r2(cy - .44 * d)} ${r2(ex)} ${r2(cy - .38 * d)}L${r2(ex)} ${r2(cy + .38 * d * flat)}`
    + `C${r2(ex - .1 * len)} ${r2(cy + .45 * d * flat)} ${r2(ux + .2 * len)} ${r2(cy + .5 * d * flat)} ${r2(ux)} ${r2(cy + .5 * d * flat)}`
    + `C${r2(ux - .1 * len)} ${r2(cy + .5 * d * flat)} ${r2(x0 + .05 * len)} ${r2(cy + .48 * d * flat)} ${r2(x0)} ${r2(cy + .41 * d * flat)}Z`;
  const cx1 = x0 + (e.k === 'trent7' ? .95 : .9) * len;
  const core = `M${r2(ex - .2)} ${r2(cy - .31 * d)}L${r2(cx1)} ${r2(cy - .21 * d)}L${r2(cx1)} ${r2(cy + .21 * d)}L${r2(ex - .2)} ${r2(cy + .31 * d)}Z`;
  const plug = `M${r2(cx1)} ${r2(cy - .13 * d)}L${r2(x0 + 1.08 * len)} ${r2(cy)}L${r2(cx1)} ${r2(cy + .13 * d)}Z`;
  let chev = '';
  if (e.chev) { const pts = []; const k = 9; for (let i = 0; i <= k; i++) { const y = cy - .38 * d + i * .76 * d / k; pts.push([ex + (i % 2 ? .22 : 0), y]); } chev = `<polygon points="${P([[ex - .05, cy - .38 * d], ...pts, [ex - .05, cy + .38 * d]])}" fill="${liv.eng}"/>`; }
  const lip = `M${r2(x0)} ${r2(cy - .43 * d)}C${r2(x0 + .05 * len)} ${r2(cy - .5 * d)} ${r2(x0 + .1 * len)} ${r2(cy - .5 * d)} ${r2(x0 + .12 * len)} ${r2(cy - .5 * d)}L${r2(x0 + .12 * len)} ${r2(cy + .5 * d * flat)}C${r2(x0 + .08 * len)} ${r2(cy + .5 * d * flat)} ${r2(x0 + .04 * len)} ${r2(cy + .48 * d * flat)} ${r2(x0)} ${r2(cy + .41 * d * flat)}Z`;
  const art = (liv.engArt || []).map(a => text({...a, x: x0 + a.x * len, y: cy + (a.f - .5) * d, size: a.s * d}, true)).join('');
  return `<path d="${core}" fill="url(#${id}m)"/><path d="${plug}" fill="#41464b"/>
  <path d="M${ex} ${cy-.29*d} L${cx1} ${cy-.21*d}V${cy+.21*d}L${ex} ${cy+.29*d}Z" fill="url(#${id}steel)"/>
  <path d="${cowl}" fill="${liv.eng}"/>${chev}<clipPath id="${id}c${n}"><path d="${cowl}"/></clipPath><g clip-path="url(#${id}c${n})">${art}<path d="${lip}" fill="url(#${id}m)"/>
  <path d="M${x0+.25*len} ${cy-.5*d}q-.17 ${d*.55} 0 ${d}M${x0+.48*len} ${cy-.5*d}v${d}M${x0} ${cy+.18*d}h${len}" stroke="#263c53" stroke-opacity=".52" stroke-width=".03" fill="none"/>
  <rect x="${r2(x0 - 1)}" y="${r2(cy - .55 * d)}" width="${r2(len + 2)}" height="${r2(1.1 * d)}" fill="url(#${id}cyl)"/>
  <path d="M${x0+.12*len} ${cy-.52*d}V${cy+.49*d}M${x0+.5*len} ${cy-.43*d}l-.15 ${d*.9}" stroke="#3b4349" stroke-width=".035"/>
  <path d="M${x0+.1*len} ${cy-.32*d}h${len*.41}" stroke="#fff" stroke-width=".047" opacity=".63"/>
  <path d="M${r2(x0 + .55 * len)} ${r2(cy - .5 * d)}V${r2(cy + .5 * d)}" stroke="rgba(0,0,0,.18)" stroke-width=".04"/></g>`;
}
function wheel(x, y, rw) {
  const bolts = Array.from({length:8},(_,i)=>`<circle cx=".33" r=".047" transform="rotate(${i*45})" fill="#2d3845"/>`).join('');
  return `<g transform="translate(${x} ${y}) scale(${rw})"><circle r="1" fill="#0c1014"/><circle r=".86" fill="#22272c" stroke="#39424b" stroke-width=".05"/><circle r=".64" fill="#161b23"/><circle r=".5" fill="#626e78" stroke="#b4bac1" stroke-width=".065"/><circle r=".20" fill="#29303a" stroke="#c9cdd3" stroke-width=".06"/>${bolts}</g>`;
}
function text(a, raw) {
  const fam = FONT[a.font || 'sans'], len = a.len ? ` textLength="${r2(a.len)}" lengthAdjust="spacingAndGlyphs"` : '';
  const tr = a.rot ? ` transform="rotate(${a.rot} ${r2(a.x)} ${r2(a.y)})"` : '';
  return `<text x="${r2(a.x)}" y="${r2(a.y)}" font-family="${fam}" font-size="${r2(a.size)}" font-weight="${a.w || 700}"${a.it ? ' font-style="italic"' : ''} letter-spacing="${r2((a.ls || 0) * a.size)}" fill="${a.c}" text-anchor="${a.anchor || 'start'}"${len}${tr}>${a.t}</text>`;
}
function emblem(name, c, x, y, s, c2) {
  const e = EMBLEMS[name]; if (!e) return '';
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(s * 100) / 100})">${e(c, c2)}</g>`;
}

let serial=0;
export function pitchFor(k){return TYPES[k].win.p}
// The wing root: leading edge station and chord (m), for which rows look out over the wing.
export function wingRoot(k){const w=TYPES[k].wing;return {x:w.x,cr:w.cr}}
// Passenger door stations (m from the nose) on the main deck, or the upper deck of the A380, and the door width.
export function doorStations(k,upper=false){const t=TYPES[k];return {list:[...((upper&&t.upper)||t.doors)],width:t.D<5?.86:1.07}}
export function windowStations(k,cabin='Y') {
  const t=TYPES[k], a=[], upper=cabin==='J'&&t.upper;
  const doors=upper||t.doors;
  for(let x=doors[0]+(upper?-10:1.25); x<=doors.at(-1)+(upper?4.5:-1); x+=t.win.p)
    if(!doors.some(d=>Math.abs(d-x)<(t.D<5?.86:1.07)/2+.32)) a.push(r2(x));
  return a;
}
export function profileSVG(k, code, name) {
  const G = geometry(k), {t, F, r, L, D, B, ground, tipY, FIN} = G;
  const liv = {body: '#f4f5f7', eng: '#e3e6ea', wing: '#c9ced4', ...(LIVERIES[code] || {titles: [{t: (name || '').toUpperCase(), c: '#2c3440', s: .2, len: .3}], tail: {bg: '#5b6470'}})};
  const id = 'pf' + k + (code || '') + (++serial);
  const dark = lum(liv.body) < .45;
  // fuselage paint
  const fus = [];
  if (liv.belly) { const [c, f0, f1 = f0] = liv.belly; const pts = []; for (let x = 0; x <= 1.0001; x += .02) pts.push([x, x < .55 ? f0 : lerp(f0, f1, (x - .55) / .45)]); pts.push([1, 1.4], [0, 1.4]); fus.push(`<polygon points="${P(G.conform(pts))}" fill="${c}"/>`); }
  for (const b of liv.bands || []) {
    const [c, fa, fb, x0 = 0, x1 = 1, rise = 0] = b, pts = [], low = [];
    for (let x = x0; x <= x1 + 1e-4; x += .02) { const k = x > .55 ? (x - .55) / .45 * rise : 0; pts.push([x, fa - k]); low.push([x, fb - k]); }
    fus.push(`<polygon points="${P(G.conform([...pts, ...low.reverse()]))}" fill="${c}"/>`);
  }
  for (const p of liv.paint || []) {
    const [kind, c, a, b] = p;
    if (kind === 'p') fus.push(b ? `<path d="${smooth(a.map(([x, f]) => G.BL(x, f)))}" fill="${c}"/>` : `<polygon points="${P(G.conform(a))}" fill="${c}"/>`);
    if (kind === 'e') fus.push(emblem(a, c, ...G.BL(b[0], b[1]), b[2] * G.Dt, b[3]));
    if (kind === 'vs') { const [x0, x1, n] = a; for (let i = 0; i < n; i += 2) { const xa = lerp(x0, x1, i / n), xb = lerp(x0, x1, (i + 1) / n); fus.push(`<polygon points="${P(G.conform([[xa, -.1], [xb, -.1], [xb, 1.2], [xa, 1.2]]))}" fill="${c}"/>`); } }
    if (kind === 'zig') { const [x0, x1, n] = a, pts = [[1.1, -.1], [x0, -.1]]; for (let i = 1; i <= n; i++) pts.push([x0 + (i % 2 ? .012 : 0) + (x1 - x0) * i / n, i / n * b]); pts.push([1.1, b]); fus.push(`<polygon points="${P(G.conform(pts))}" fill="${c}"/>`); }
  }
  // windows, doors, cockpit
  const w = t.win, wins = [], doorsSVG = [], line = dark ? 'rgba(255,255,255,.32)' : 'rgba(20,26,36,.28)';
  const doorW = D < 5 ? .86 : 1.07;
  const doorAt = (x, [fa, fb]) => { const a = B(x / L, fa), b = B(x / L, fb); doorsSVG.push(`<rect x="${r2(x - doorW / 2)}" y="${r2(a[1])}" width="${doorW}" height="${r2(b[1] - a[1])}" rx=".18" fill="none" stroke="${line}" stroke-width=".045"/>`); };
  const row = (f, doors, x0, x1) => {
    for (let x = x0; x <= x1; x += w.p) {
      if (doors.some(d => Math.abs(d - x) < doorW / 2 + .32)) continue;
      const y = B(x / L, f)[1];
      wins.push(`<rect x="${r2(x - w.w / 2)}" y="${r2(y - w.h / 2)}" width="${w.w}" height="${w.h}" rx="${r2(w.w * .45)}" stroke="#7f8b95" stroke-width=".05"/>`);
    }
  };
  row(w.f, t.doors, t.doors[0] + 1.25, t.doors.at(-1) - 1.0);
  t.doors.forEach(x => doorAt(x, t.door));
  for (const x of t.doors) { const y = B(x / L, w.f)[1]; wins.push(`<rect x="${r2(x - w.w / 2)}" y="${r2(y - w.h / 2 - .08)}" width="${w.w}" height="${r2(w.h * .8)}" rx="${r2(w.w * .45)}" stroke="#7f8b95" stroke-width=".05"/>`); }
  for (const x of t.owe) { const y = B(x / L, w.f)[1]; doorsSVG.push(`<rect x="${r2(x - .3)}" y="${r2(y - .55)}" width=".6" height="1.0" rx=".12" fill="none" stroke="${line}" stroke-width=".04"/>`); }
  if (t.upper) { row(w.f2, t.upper, t.upper[0] - 10, t.upper.at(-1) + 4.5); t.upper.forEach(x => doorAt(x, t.door2)); }
  const cockpit = glazing(t,G.top,id);
  const metal = surface(t,id,ground,G.top,G.bot);
  // panel seams and titles
  const seams = [t.doors[0] + 2.4, t.wing.x - .5, t.wing.x + t.wing.cr + .4, L * .78].map(x => { const a = B(x / L, 0), b = B(x / L, 1); return `<path d="M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}" stroke="rgba(0,0,0,.06)" stroke-width=".03"/>`; }).join('');
  const titles = (liv.titles || []).map(a => { const [x, y] = G.BL(a.x ?? .2, a.f ?? .3); return text({...a, x, y, size: (a.s || .2) * G.Dt, len: a.len ? a.len * L : 0}); }).join('');
  // fin art
  const fh = G.P0[1] - tipY, tail = liv.tail || {bg: '#5b6470'};
  const tailArt = (tail.art || []).map(a => {
    const [kind, c] = a;
    if (kind === 'p') return a[3] ? `<path d="${smooth(a[2].map(([u, v]) => FIN(u, v)))}" fill="${c}"/>` : `<polygon points="${P(a[2].map(([u, v]) => FIN(u, v)))}" fill="${c}"/>`;
    if (kind === 'e') { const [x, y] = FIN(a[3], a[4]); return emblem(a[2], c, x, y, a[5] * fh, a[6]); }
    if (kind === 't') { const [x, y] = FIN(a[3], a[4]); return text({t: a[2], c, x, y, size: a[5] * fh, font: a[6], w: a[7], rot: a[8], anchor: 'middle', it: a[9]}); }
    if (kind === 'vs') { const [, , u0, u1, n] = a; let s = ''; for (let i = 0; i < n; i += 2) s += `<polygon points="${P([FIN(lerp(u0, u1, i / n), -.2), FIN(lerp(u0, u1, (i + 1) / n), -.2), FIN(lerp(u0, u1, (i + 1) / n), 1.3), FIN(lerp(u0, u1, i / n), 1.3)])}" fill="${c}"/>`; return s; }
    return '';
  }).join('');
  const tailFill = Array.isArray(tail.bg) ? `url(#${id}tg)` : tail.bg;
  const tailMain = Array.isArray(tail.bg) ? tail.bg[0] : tail.bg;
  // wing, stabiliser, winglets
  const wg = t.wing, rad = Math.PI / 180, wr = wg.y * r, rise = wg.semi * Math.tan(wg.dih * rad) * .7, tipX = t.tip, th = .1 * D * .5;
  const wing = [[wg.x, wr - th], [tipX, wr - rise - th * .3], [tipX + wg.ct, wr - rise + .05], [wg.x + wg.cr, wr + th * .4]];
  const flaps = [.22, .45, .68].map(s => { const x = lerp(wg.x + wg.cr, tipX + wg.ct, s), y = lerp(wr + th * .4, wr - rise + .05, s), k = D / 5; return `<path d="M${r2(x - 1.6 * k)} ${r2(y - .05)}Q${r2(x)} ${r2(y + .55 * k)} ${r2(x + 1.9 * k)} ${r2(y - .1)}Z" fill="url(#${id}steel)"/>`; }).join('');
  const wlc = liv.wl || (tailMain && lum(tailMain) < .85 ? tailMain : '#cfd4da');
  const tx = tipX, ty = wr - rise;
  const WL = {
    blended: `<path d="M${r2(tx - .2)} ${r2(ty)}Q${r2(tx + .3)} ${r2(ty - .6)} ${r2(tx + 1.1)} ${r2(ty - 2.4)}L${r2(tx + 1.75)} ${r2(ty - 2.45)}Q${r2(tx + 1.5)} ${r2(ty - 1)} ${r2(tx + wg.ct)} ${r2(ty)}Z" fill="${wlc}"/>`,
    at: `<path d="M${r2(tx - .2)} ${r2(ty)}Q${r2(tx + .3)} ${r2(ty - .5)} ${r2(tx + 1.0)} ${r2(ty - 2.0)}L${r2(tx + 1.6)} ${r2(ty - 2.05)}Q${r2(tx + 1.4)} ${r2(ty - .9)} ${r2(tx + wg.ct)} ${r2(ty)}Z M${r2(tx + .1)} ${r2(ty + .05)}L${r2(tx + .8)} ${r2(ty + .8)}L${r2(tx + 1.15)} ${r2(ty + .78)}L${r2(tx + wg.ct - .1)} ${r2(ty + .05)}Z" fill="${wlc}"/>`,
    sharklet: `<path d="M${r2(tx - .4)} ${r2(ty)}Q${r2(tx + .4)} ${r2(ty - .3)} ${r2(tx + 1.2)} ${r2(ty - 2.4)}L${r2(tx + 1.9)} ${r2(ty - 2.45)}Q${r2(tx + 1.7)} ${r2(ty - .8)} ${r2(tx + wg.ct + .1)} ${r2(ty)}Z" fill="${wlc}"/>`,
    a330: `<path d="M${r2(tx - .3)} ${r2(ty)}L${r2(tx + 1.4)} ${r2(ty - 2.7)}L${r2(tx + 2.3)} ${r2(ty - 2.75)}L${r2(tx + wg.ct)} ${r2(ty)}Z" fill="${wlc}"/>`,
    a350: `<path d="M${r2(tx - .6)} ${r2(ty)}Q${r2(tx + .9)} ${r2(ty - .3)} ${r2(tx + 2.0)} ${r2(ty - 3.0)}L${r2(tx + 2.7)} ${r2(ty - 3.05)}Q${r2(tx + 2.3)} ${r2(ty - .9)} ${r2(tx + wg.ct + .2)} ${r2(ty)}Z" fill="${wlc}"/>`,
    raked: `<path d="M${r2(tx - .3)} ${r2(ty)}Q${r2(tx + 1.8)} ${r2(ty - .55)} ${r2(tx + 3.2)} ${r2(ty - .75)}L${r2(tx + wg.ct)} ${r2(ty + .05)}Z" fill="${liv.wing}"/>`,
    fence: `<path d="M${r2(tx)} ${r2(ty - .1)}L${r2(tx + 1.0)} ${r2(ty - 1.5)}L${r2(tx + 2.1)} ${r2(ty - 1.5)}L${r2(tx + wg.ct)} ${r2(ty)}L${r2(tx + 1.4)} ${r2(ty + 1.0)}L${r2(tx + .8)} ${r2(ty + 1.0)}Z" fill="${wlc}"/>`
  }[t.wl] || '';
  const sb = t.stab, sy = (G.top(sb.x) + G.bot(sb.x)) / 2 + .03 * D, srise = sb.semi * Math.tan(sb.dih * rad), stx = sb.x + sb.semi * Math.tan(sb.le * rad), sth = .03 * D;
  const stab = [[sb.x, sy - sth], [stx, sy - srise - sth * .4], [stx + sb.ct, sy - srise], [sb.x + sb.cr, sy + sth * .4]];
  // gear
  const gr = t.gear, ns = [];
  const strut = (x, y0, y1, wdt) => `<rect x="${r2(x - wdt / 2)}" y="${r2(y0)}" width="${r2(wdt)}" height="${r2(y1 - y0)}" fill="url(#${id}steel)"/><rect x="${r2(x - wdt / 2)}" y="${r2(y0)}" width="${r2(wdt * .35)}" height="${r2(y1 - y0)}" fill="#cad4db"/>`;
  ns.push(strut(gr.n, G.bot(gr.n) - .1, ground - gr.rn, .18 * D / 4), wheel(gr.n, ground - gr.rn, gr.rn));
  const main = (xc, nw, sp) => { let s = strut(xc, wr, ground - gr.rm, .32 * D / 5); if (nw > 1) s += `<rect x="${r2(xc - sp * (nw - 1) / 2)}" y="${r2(ground - gr.rm - .12)}" width="${r2(sp * (nw - 1))}" height=".24" rx=".1" fill="#5d636a"/>`; for (let i = 0; i < nw; i++) s += wheel(xc + (i - (nw - 1) / 2) * sp, ground - gr.rm, gr.rm); return s; };
  const gearMain = gr.mw === 'a380' ? main(gr.m - 3.2, 2, 1.6) + main(gr.m + 1.2, 3, 1.5) : main(gr.m, gr.mw, gr.mw === 3 ? 1.45 : 1.5);
  // engines
  const e = t.eng, wingAt = x => lerp(wr - th, wr - rise - th * .3, Math.max(0, Math.min(1, (x - wg.x) / (tipX - wg.x))));
  const pylon = (x0, cy) => { const yA = cy - .44 * e.d; return `<polygon points="${P([[x0 + .2 * e.len, yA + .15], [x0 + .25 * e.len, wingAt(x0 + .25 * e.len) + .3], [x0 + 1.15 * e.len, wingAt(x0 + 1.15 * e.len) + .5], [x0 + .9 * e.len, yA + .2]])}" fill="#d5d9de"/>`; };
  let engines = '';
  engines += pylon(e.x, e.y) + engine(e, e.x, e.y, liv, id, 0);
  if (e.outer) engines += pylon(e.outer.x, e.outer.y) + engine(e, e.outer.x, e.outer.y, liv, id, 1);

  const x0 = -.03 * t.length, vw = 1.06 * t.length, vTop = tipY - .1 * t.H, vH = ground - vTop + .22 * t.H;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r2(x0)} ${r2(vTop)} ${r2(vw)} ${r2(vH)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${(name || 'Unbranded')} ${k} side view, simplified livery">
<defs>
  ${metal.defs}
  <linearGradient id="${id}sh" gradientUnits="userSpaceOnUse" x1="0" y1="${r2(-r)}" x2="0" y2="${r2(r)}">
    <stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".07" stop-color="#fff" stop-opacity=".1"/><stop offset=".14" stop-color="#fff" stop-opacity=".7"/><stop offset=".24" stop-color="#fff" stop-opacity=".18"/>
    <stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".1"/><stop offset=".88" stop-color="#000" stop-opacity=".3"/><stop offset=".97" stop-color="#000" stop-opacity=".42"/><stop offset="1" stop-color="#000" stop-opacity=".3"/>
  </linearGradient>
  <linearGradient id="${id}len" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${r2(L)}" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".12"/><stop offset=".06" stop-color="#000" stop-opacity="0"/><stop offset=".9" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".14"/></linearGradient>
  <linearGradient id="${id}fin" gradientUnits="userSpaceOnUse" x1="${r2(G.P0[0])}" y1="0" x2="${r2(G.P3[0])}" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>
  ${Array.isArray(tail.bg) ? `<linearGradient id="${id}tg" gradientUnits="userSpaceOnUse" x1="${r2(G.P0[0])}" y1="${r2(G.P0[1])}" x2="${r2(G.P3[0])}" y2="${r2(G.P3[1])}"><stop offset="0" stop-color="${tail.bg[0]}"/><stop offset="1" stop-color="${tail.bg[1]}"/></linearGradient>` : ''}
  <linearGradient id="${id}cyl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".1"/><stop offset=".18" stop-color="#fff" stop-opacity=".45"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
  <linearGradient id="${id}m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef0f2"/><stop offset=".45" stop-color="#a7aeb6"/><stop offset="1" stop-color="#5f666e"/></linearGradient>
  <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3c9d0"/><stop offset="1" stop-color="#7f8892"/></linearGradient>
  <linearGradient id="${id}win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#46525f"/><stop offset=".5" stop-color="#1d242d"/><stop offset="1" stop-color="#11161c"/></linearGradient>
  <linearGradient id="${id}fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <mask id="${id}mk" maskContentUnits="userSpaceOnUse"><rect x="${r2(x0)}" y="${r2(ground)}" width="${r2(vw)}" height="${r2(t.H * .6)}" fill="url(#${id}fade)"/></mask>
  <filter id="${id}blur" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="${r2(D * .12)}"/></filter>
  <clipPath id="${id}fc"><path d="${G.outline}"/></clipPath><clipPath id="${id}tc"><path d="${G.fin}"/></clipPath>
</defs>
<ellipse cx="${r2(L * .5)}" cy="${r2(ground + .05)}" rx="${r2(L * .46)}" ry="${r2(D * .16)}" fill="#000" opacity=".28" filter="url(#${id}blur)"/>
<g id="${id}pl">
  <path data-layer="livery-tail" d="${G.fin}" fill="${tailFill}"/><g clip-path="url(#${id}tc)">${tailArt}<path d="${G.fin}" fill="url(#${id}fin)"/>
    <path d="M${P([FIN(.7, 1.05)])}L${P([FIN(.68, .03)])}" stroke="rgba(0,0,0,.18)" stroke-width=".04"/></g>
  <g data-layer="gear">${gearMain}${metal.gear}</g>
  ${metal.antenna}
  <path data-layer="hull" d="${G.outline}" fill="${liv.body}"/>
  <g clip-path="url(#${id}fc)"><g data-layer="livery-body">${fus.join('')}</g><g data-layer="details">${seams}${metal.seams}${titles}<g fill="url(#${id}win)">${wins.join('')}</g>${doorsSVG.join('')}${metal.ports}${cockpit}</g>
    <rect x="${r2(x0)}" y="${r2(-r * 1.05)}" width="${r2(vw)}" height="${r2(2.13 * r)}" data-layer="shade" fill="url(#${id}gloss)"/><rect data-layer="highlights" x="0" y="${r2(-r * 1.2)}" width="${r2(L)}" height="${r2(2.6 * r)}" fill="url(#${id}len)"/></g>
  <polygon points="${P(stab)}" fill="url(#${id}w)"/>
  <rect x="${gr.n-.8}" y="${G.bot(gr.n)-.11}" width="1.1" height=".41" rx=".07" fill="url(#${id}steel)"/>
  ${ns.join('')}
  ${metal.fair}
  <path d="M${wg.x-1} ${wr+.25}q2 -.8 5 -.67l5 .12q2 .11 3 .92l-2 .29h-8Z" fill="url(#${id}steel)" opacity=".45"/>
  <g data-layer="wing-near"><path d="M${P([wing[0]])} Q${wg.x+4} ${wr-.2} ${P([wing[1]])}L${P([wing[2]])} Q${tipX-3} ${wr-.45} ${P([wing[3]])}Z" fill="url(#${id}steel)" stroke="#364754" stroke-width=".028"/>${flaps}<path d="M${P([wing[0]])}L${P([wing[1]])}" stroke="#f3f5f7" stroke-width="${r2(D * .013)}" stroke-linecap="round"/>
  </g><g data-layer="engine">${engines}</g>
  ${WL}
</g>
<use href="#${id}pl" transform="translate(0 ${r2(2 * ground)}) scale(1 -1)" opacity=".07" mask="url(#${id}mk)"/>
</svg>`;
}
