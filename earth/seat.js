// Day 05 · Senses: Sight — choose a seat, then look out of its window.
// Aircraft and cabin layouts are generic, typical configurations: no free source says
// which aircraft or airline flies a given flight, so both are suggestions the traveller can change.
import {sunVector, clockParts} from './solar.js';
import {tripState} from './route.js?v=metal1';
import {AIRLINES, HUBS, CITY, airlinesFor, typeFor} from './airlines.js?v=1';

const RAD = Math.PI / 180, R = 6371, CRUISE = 11;

export const AIRCRAFT = {
  B38M: {name: 'Boeing 737 MAX 8', short: '737 MAX 8', body: 'narrow', range: 6500, length: 39.5, span: 35.9, engines: 'CFM LEAP-1B',
    cabins: {J: {rows: [1, 4], layout: '2-2'}, Y: {rows: [7, 32], layout: '3-3'}}, wing: [11, 17]},
  A21N: {name: 'Airbus A321neo', short: 'A321neo', body: 'narrow', range: 7400, length: 44.5, span: 35.8, engines: 'CFM LEAP-1A or PW1100G',
    cabins: {J: {rows: [1, 4], layout: '2-2'}, Y: {rows: [7, 36], layout: '3-3'}}, wing: [14, 21]},
  B789: {name: 'Boeing 787-9', short: '787-9', body: 'wide', range: 14000, length: 62.8, span: 60.1, engines: 'GEnx-1B or Trent 1000',
    cabins: {J: {rows: [1, 8], layout: '1-2-1'}, Y: {rows: [20, 44], layout: '3-3-3'}}, wing: [24, 31]},
  A359: {name: 'Airbus A350-900', short: 'A350-900', body: 'wide', range: 15000, length: 66.8, span: 64.8, engines: 'Trent XWB-84',
    cabins: {J: {rows: [1, 10], layout: '1-2-1'}, Y: {rows: [15, 44], layout: '3-3-3'}}, wing: [22, 30]},
  B77W: {name: 'Boeing 777-300ER', short: '777-300ER', body: 'wide', range: 13650, length: 73.9, span: 64.8, engines: 'GE90-115B',
    cabins: {F: {rows: [1, 2], layout: '1-2-1'}, J: {rows: [5, 12], layout: '1-2-1'}, Y: {rows: [30, 56], layout: '3-4-3'}}, wing: [33, 41]},
  A388: {name: 'Airbus A380-800', short: 'A380', body: 'double', range: 14800, length: 72.7, span: 79.8, engines: 'Trent 900 or GP7200',
    cabins: {F: {rows: [1, 3], layout: '1-2-1'}, J: {rows: [6, 17], layout: '1-2-1', note: 'Upper deck'}, Y: {rows: [40, 72], layout: '3-4-3'}}, wing: [52, 61]}
};
const CABIN = {F: 'First', J: 'Business', Y: 'Economy'};
const LETTERS = {'2-2': ['AC', 'DF'], '3-3': ['ABC', 'DEF'], '1-2-1': ['A', 'EF', 'K'], '3-3-3': ['ABC', 'DEF', 'GHK'], '3-4-3': ['ABC', 'DEFG', 'HJK']};

export function suggestType(trip) {
  const km = Math.max(...trip.legs.map(l => l.km));
  return km < 3500 ? 'A21N' : km < 7500 ? 'B789' : km < 11000 ? 'A359' : 'B77W';
}
const seatsOf = layout => LETTERS[layout];
const windowLetters = layout => { const g = seatsOf(layout); return [g[0][0], g.at(-1).at(-1)]; };
const sideOf = (letter, layout) => { const [l, r] = windowLetters(layout); return letter === l ? 'left' : letter === r ? 'right' : null; };

// ---------- sun & moon in the aircraft's frame ----------
function frame(lon, lat) {
  const cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
  return {up: [cl * co, sl, cl * so], east: [-so, 0, co], north: [-sl * co, cl, -sl * so]};
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function bearing(a, b) {
  const dl = b.lon - a.lon;
  return Math.atan2(Math.sin(dl) * Math.cos(b.lat), Math.cos(a.lat) * Math.sin(b.lat) - Math.sin(a.lat) * Math.cos(b.lat) * Math.cos(dl)) / RAD;
}
// Slower near the airports, so takeoff and landing stay close to the city; faster in the cruise.
const warps = new WeakMap();
function warp(leg, t) {
  let w = warps.get(leg);
  if (!w) {
    const D = leg.minutes, n = 240, acc = [0];
    for (let i = 1; i <= n; i++) {
      const m = (i - .5) / n * D, g = D - m;
      acc.push(acc[i - 1] + Math.max(.04, Math.min(1, .28 + .72 * (m - .5) / 16, .28 + .72 * g / 18)));
    }
    w = acc.map(v => v / acc[n]); warps.set(leg, w);
  }
  const x = Math.max(0, Math.min(1, t)) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(x));
  return w[i] + (w[i + 1] - w[i]) * (x - i);
}
// Height above ground in km: climb about 450 m a minute, descend on a long 3° approach.
function altitude(leg, t) {
  const m = t * leg.minutes, g = (1 - t) * leg.minutes;
  return Math.max(.05, Math.min(CRUISE, .45 * (m - .6), .32 * (g - .3)));
}
export function stateAt(trip, time) {
  const s = tripState(trip, time), leg = trip.legs[s.leg];
  const t = s.t, f0 = warp(leg, t), here = leg.at(f0);
  const heading = bearing(leg.at(Math.max(0, f0 - .004)), leg.at(Math.min(1, f0 + .004)));
  const f = frame(here.lon, here.lat), sv = sunVector(new Date(time));
  const sun = {alt: Math.asin(Math.max(-1, Math.min(1, dot(sv, f.up)))) / RAD, az: Math.atan2(dot(sv, f.east), dot(sv, f.north)) / RAD};
  let moon = null;
  if (globalThis.SunCalc) {
    const m = SunCalc.getMoonPosition(new Date(time), here.lat / RAD, here.lon / RAD);
    const ill = SunCalc.getMoonIllumination(new Date(time));
    moon = {alt: m.altitude / RAD, az: m.azimuth / RAD + 180, phase: ill.phase, fraction: ill.fraction};
  }
  const ground = s.waiting || t <= 0 || t >= 1;
  return {leg: s.leg, t, lon: here.lon, lat: here.lat, heading, sun, moon, ground, waiting: s.waiting, alt: ground ? .05 : altitude(leg, t)};
}
const hav = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin((b.lat - a.lat) / 2) ** 2 + Math.cos(a.lat) * Math.cos(b.lat) * Math.sin((b.lon - a.lon) / 2) ** 2));
// Which side faces the city just after takeoff and just before landing, and when it is best in view.
export function cityViews(trip) {
  const out = [];
  const look = (leg, code, from, to, kind) => {
    const c = CITY[code]; if (!c) return;
    const city = {lon: c[0] * RAD, lat: c[1] * RAD};
    let best = null;
    for (let m = from; m <= to; m += .25) {
      const t = kind === 'takeoff' ? m / leg.minutes : 1 - m / leg.minutes;
      if (t <= 0 || t >= 1) continue;
      const f0 = warp(leg, t), p = leg.at(f0), alt = altitude(leg, t);
      const hd = bearing(leg.at(Math.max(0, f0 - .004)), leg.at(Math.min(1, f0 + .004)));
      const d = Math.max(.3, hav(p, city)), rel = ((bearing(p, city) - hd + 540) % 360) - 180;
      const side = rel >= 0 ? 'right' : 'left', off = Math.abs(Math.abs(rel) - 90), dep = Math.atan2(alt, d) / RAD;
      // in the frame: no more than ~45° fore or aft of the window, and below the horizon but not under the wing
      const score = d * (1 + Math.max(0, off - 40) / 15) * (dep > 45 ? 3 : 1) * (dep < 1.5 ? 2 : 1);
      if (off > 55 || dep < 1) continue;
      if (!best || score < best.score) best = {score, side, d, time: leg.departure + t * (leg.arrival - leg.departure), code, kind};
    }
    if (best && best.d < 45) out.push(best);
  };
  trip.legs.forEach((leg, i) => {
    look(leg, leg.origin, 1.2, 12, 'takeoff');
    look(leg, leg.destination, 1.2, 16, 'landing');
  });
  return out;
}

// ---------- textures for the view below ----------
// Whole-globe NASA textures for the far ground, NASA 500 m tiles for night lights nearby, and
// Sentinel-2 cloudless (10 m, EOX, CC BY 4.0) for daylight ground near the aircraft.
let imagery = null;
function loadImagery() {
  if (imagery) return imagery;
  const size = matchMedia('(pointer:coarse)').matches ? 1024 : 2048;
  const read = src => new Promise((ok, fail) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'); c.width = size; c.height = size / 2;
      const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, size, size / 2);
      ok(x.getImageData(0, 0, size, size / 2).data);
    }; im.onerror = fail; im.src = src;
  });
  imagery = Promise.all(['./assets/day-globe-medium.jpg', './assets/night-globe.jpg', './assets/atmosphere.webp'].map(read))
    .then(([day, night, air]) => ({day, night, air, w: size, h: size / 2}));
  return imagery;
}
function sample(img, data, lon, lat, out) {
  let x = ((lon / RAD + 180) / 360) % 1; if (x < 0) x += 1;
  const y = Math.min(img.h - 1, Math.max(0, Math.floor((90 - lat / RAD) / 180 * img.h)));
  const i = (y * img.w + Math.floor(x * img.w)) * 4;
  out[0] = data[i]; out[1] = data[i + 1]; out[2] = data[i + 2];
  return out;
}
const tiles = new Map(), queue = new Map();
let loading = 0, onTile = null;
const HD_MAX = matchMedia('(pointer:coarse)').matches ? 160 : 360;
function decode(src, size) {
  return new Promise((ok, fail) => {
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(im, 0, 0, size, size); ok(x.getImageData(0, 0, size, size).data); };
    im.onerror = fail; im.src = src;
  });
}
function pump() {
  while (loading < 6 && queue.size) {
    const [key, job] = [...queue.entries()].sort((a, b) => a[1].p - b[1].p)[0];
    queue.delete(key); loading++;
    tiles.set(key, {data: null, size: job.size, pending: true});
    decode(job.src, job.size).then(d => tiles.set(key, {data: d, size: job.size}), () => tiles.set(key, {data: null, size: job.size, failed: true}))
      .finally(() => {
        loading--;
        let n = 0; for (const k of [...tiles.keys()].reverse()) if (k[0] === 'n' && ++n > 6) tiles.delete(k);
        for (const k of tiles.keys()) { if (tiles.size <= HD_MAX) break; if (k[0] === 'e') tiles.delete(k); }
        onTile?.(); pump();
      });
  }
}
function want(key, src, size, p) {
  if (tiles.has(key)) { const v = tiles.get(key); tiles.delete(key); tiles.set(key, v); return; }
  const q = queue.get(key); if (!q || q.p > p) queue.set(key, {src, size, p});
}
// Sentinel-2 cloudless in Web Mercator tiles
const EOX = (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`;
function sampleHD(lon, lat, z, out, need) {
  const n = 2 ** z, fx = (lon / RAD + 180) / 360, la = Math.max(-1.48, Math.min(1.48, lat));
  const fy = (1 - Math.log(Math.tan(la) + 1 / Math.cos(la)) / Math.PI) / 2;
  for (let zz = z; zz >= z - 4 && zz >= 5; zz--) {
    const m = 2 ** zz, X = ((fx % 1 + 1) % 1) * m, Y = fy * m, tx = Math.floor(X), ty = Math.floor(Y), key = 'e' + zz + '/' + tx + '/' + ty;
    if (zz === z && need) need(key, EOX(zz, tx, ty), 256);
    const v = tiles.get(key);
    if (v?.data) { const i = ((Math.floor((Y - ty) * 256) * 256) + Math.floor((X - tx) * 256)) * 4; out[0] = v.data[i]; out[1] = v.data[i + 1]; out[2] = v.data[i + 2]; return true; }
  }
  return false;
}
// NASA 500 m tiles, 6° squares at 1440 px (the same files as the globe's detail layer)
function sampleLocal(phase, lon, lat, out, need) {
  const L = lon / RAD, B = lat / RAD, col = Math.floor((((L + 180) % 360) + 360) % 360 / 6), row = Math.min(29, Math.floor((90 - B) / 6));
  const key = 'n' + phase + col + '_' + row;
  need?.(key, './assets/satellite/' + phase + '_' + col + '_' + row + '.webp', 1440);
  const v = tiles.get(key); if (!v?.data) return false;
  const u = ((((L + 180) % 360) + 360) % 360) / 6 - col, w = (90 - B) / 6 - row;
  const i = (Math.min(1439, Math.floor(w * 1440)) * 1440 + Math.min(1439, Math.floor(u * 1440))) * 4;
  out[0] = v.data[i]; out[1] = v.data[i + 1]; out[2] = v.data[i + 2]; return true;
}
function destination(lat, lon, brg, ang) {
  const sl = Math.sin(lat), cl = Math.cos(lat), sa = Math.sin(ang), ca = Math.cos(ang);
  const la = Math.asin(sl * ca + cl * sa * Math.cos(brg));
  return [lon + Math.atan2(Math.sin(brg) * sa * cl, ca - sl * Math.sin(la)), la];
}
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

function skyAt(alt, nearSun) {
  // zenith / horizon colours by sun altitude; nearSun warms the horizon toward the sun
  const day = smooth(-2, 10, alt), dusk = Math.exp(-((alt / 6) ** 2)), night = 1 - smooth(-14, -2, alt);
  let zen = mix3([6, 9, 20], [26, 66, 150], day), hor = mix3([16, 22, 40], [168, 198, 228], day);
  zen = mix3(zen, [36, 40, 82], dusk * .5 * (1 - day));
  hor = mix3(hor, [248, 150, 86], dusk * (.35 + .65 * nearSun));
  return {zen, hor, night};
}

// Paint the window view into an offscreen buffer, then the visible canvas.
// opts.fast lowers the resolution while playing; opts.onUpdate is called as sharper tiles arrive.
export async function paintWindow(canvas, st, side, opts = {}) {
  const img = await loadImagery().catch(() => null);
  onTile = opts.onUpdate ? (() => { clearTimeout(paintWindow.t); paintWindow.t = setTimeout(opts.onUpdate, 120); }) : null;
  const coarse = matchMedia('(pointer:coarse)').matches;
  const W = opts.fast ? 150 : coarse ? 210 : 270, H = Math.round(W * 4 / 3), buf = paintWindow.buf || (paintWindow.buf = document.createElement('canvas'));
  buf.width = W; buf.height = H;
  const bx = buf.getContext('2d'), out = bx.createImageData(W, H), px = out.data;
  const alt = st.alt ?? (st.ground ? .05 : CRUISE), low = 1 - smooth(2, 8, alt);
  const look = st.heading + (side === 'right' ? 90 : -90);
  // lower in the climb and approach, the view tilts down toward the ground
  const hfov = 62, horizonY = H * (.46 - .12 * low), ppd = W / hfov, radPx = hfov / W * RAD;
  const dip = Math.acos(R / (R + alt)) / RAD;
  const sunRel = ((st.sun.az - look + 540) % 360) - 180;
  const sunUp = st.sun.alt;
  const {hor, night} = skyAt(sunUp, 0);
  const light = smooth(-7, 9, sunUp), lamp = 1 - smooth(-10, 2, sunUp);
  const c1 = [0, 0, 0], c2 = [0, 0, 0], c3 = [0, 0, 0];
  const cosLat = Math.cos(st.lat), hazeKm = 45 + 105 * smooth(1, 11, alt), cloudy = smooth(1.5, 4, alt);
  const wanted = new Set();
  if (!opts.fast) queue.clear();
  const need = opts.fast ? null : (key, src, size) => { if (!wanted.has(key)) { wanted.add(key); want(key, src, size, wanted.size); } };
  for (let y = 0; y < H; y++) {
    const elev = (horizonY - y) / ppd;
    for (let x = 0; x < W; x++) {
      const az = (x - W / 2) / ppd, i = (y * W + x) * 4;
      let col;
      if (elev > -dip) {
        const e = Math.max(0, elev + dip);
        const dAz = (az - sunRel) * RAD;
        const cosA = Math.sin(e * RAD) * Math.sin(sunUp * RAD) + Math.cos(e * RAD) * Math.cos(sunUp * RAD) * Math.cos(dAz);
        const near = Math.max(0, cosA);
        const {zen: z, hor: h} = skyAt(sunUp, Math.pow(near, 6));
        col = mix3(h, z, Math.pow(Math.min(1, e / 34), .55));
        const glow = Math.pow(near, 90) * 1.2 + Math.pow(near, 12) * .35 * smooth(-8, 4, sunUp);
        col = mix3(col, [255, 236, 200], Math.min(1, glow * smooth(-6, 0, sunUp)));
      } else if (img) {
        const dep = (-elev) * RAD;
        const rr = R + alt, disc = R * R - rr * rr * Math.cos(dep) ** 2;
        const d = rr * Math.sin(dep) - Math.sqrt(Math.max(0, disc));
        const ang = Math.asin(Math.min(1, d * Math.cos(dep) / R));
        const [lo, la] = destination(st.lat, st.lon, (look + az) * RAD, ang);
        sample(img, img.air, lo, la, c3);
        const sea = smooth(115, 242, c3[1]);
        // ground size of one pixel picks the tile zoom
        const pg = d * radPx * 1.4, z = Math.max(6, Math.min(15, Math.ceil(Math.log2(40075 * cosLat / (256 * pg)))));
        let hd = false;
        if ((light > .02 && d < 260) || (lamp > .3 && d < 30)) hd = sampleHD(lo, la, z, c1, need);
        const detail = hd ? (c1[0] + c1[1] + c1[2]) / 765 : -1;
        if (!hd && !(light > .02 && d < 120 && sampleLocal('day', lo, la, c1, need))) {
          sample(img, img.day, lo, la, c1);
          if (sea > 0) { const tint = [7 + c3[2] * .13, 18 + c3[2] * .34, 32 + c3[2] * .53]; c1[0] += (tint[0] * 1.6 - c1[0]) * .72 * sea; c1[1] += (tint[1] * 1.6 - c1[1]) * .72 * sea; c1[2] += (tint[2] * 1.6 - c1[2]) * .72 * sea; }
        }
        if (lamp > .02) { if (!(d < 160 && sampleLocal('night', lo, la, c2, need))) sample(img, img.night, lo, la, c2); } else c2[0] = c2[1] = c2[2] = 0;
        // city lights: soft-clipped, warm, and given street texture from the daytime image when close
        const shade = .32 + .68 * light;
        let lit = Math.pow((c2[0] + c2[1] + c2[2]) / 765, 2.2);
        // close up, the daytime image shapes the glow: built-up ground and roads light up, parks and water stay dark
        if (detail >= 0 && lamp > .3) lit *= .03 + 3 * Math.pow(Math.max(0, Math.min(1, (detail - .17) / .48)), 2.6);
        lit = (1 - Math.exp(-lit * 1.2)) * lamp;
        const wl = lit * lit; // brightest lights read whiter
        col = [c1[0] * shade * light + 255 * lit, c1[1] * shade * light + (170 + 70 * wl) * lit, c1[2] * shade * light + (95 + 120 * wl) * lit];
        if (sea > 0 && sunUp > -1) {
          const glint = Math.exp(-(((az - sunRel) / 3.2) ** 2) - (((-elev) - Math.max(sunUp, .5)) / (8 + sunUp * .5)) ** 2) * sea * smooth(-1, 6, sunUp);
          col = mix3(col, [255, 240, 214], Math.min(1, glint * 1.1));
        }
        // clouds sit between us and the ground (not once we are below them)
        const cloud = smooth(40, 220, c3[0]) * .85 * cloudy;
        if (cloud > 0) col = mix3(col, mix3([22, 26, 40], [236, 238, 242], light), cloud);
        // haze toward the horizon, thicker low down
        const haze = 1 - Math.exp(-d / hazeKm);
        col = mix3(col, mix3(hor, [205, 220, 236], light * .4), haze * (.55 + .3 * light));
      } else col = hor;
      px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255;
    }
  }
  pump();
  bx.putImageData(out, 0, 0);
  const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(cw * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
  const x = canvas.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(buf, 0, 0, cw, ch);
  const sx = cw / W, sy = ch / H, ppx = ppd * sx;
  // stars
  if (night > .05) {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 90; k++) {
      const X = rnd() * cw, Y = rnd() * horizonY * sy * .95, a = night * (.25 + .75 * rnd()) * Math.min(1, (horizonY * sy - Y) / 40);
      x.fillStyle = `rgba(235,240,255,${a})`; x.fillRect(X, Y, rnd() > .9 ? 1.6 : 1, rnd() > .9 ? 1.6 : 1);
    }
  }
  // moon
  if (st.moon && st.moon.alt > -1) {
    const rel = ((st.moon.az - look + 540) % 360) - 180;
    if (Math.abs(rel) < hfov / 2 + 3) {
      const X = cw / 2 + rel * ppx, Y = horizonY * sy - st.moon.alt * ppx, r = 7;
      // lit part only: draw the disc, cut the shadow out, so daytime sky shows through
      const m = paintWindow.moon || (paintWindow.moon = document.createElement('canvas')), S = 40;
      m.width = m.height = S; const mx = m.getContext('2d'), c = S / 2;
      mx.fillStyle = '#f4f1e8'; mx.beginPath(); mx.arc(c, c, r, 0, 7); mx.fill();
      const k = Math.cos(st.moon.phase * 2 * Math.PI);
      mx.globalCompositeOperation = 'destination-out'; mx.beginPath();
      if (st.moon.phase < .5) { mx.arc(c, c, r + .5, Math.PI / 2, -Math.PI / 2); mx.ellipse(c, c, Math.abs(k) * r, r + .5, 0, -Math.PI / 2, Math.PI / 2, k < 0); }
      else { mx.arc(c, c, r + .5, -Math.PI / 2, Math.PI / 2); mx.ellipse(c, c, Math.abs(k) * r, r + .5, 0, Math.PI / 2, -Math.PI / 2, k < 0); }
      mx.fill();
      x.save(); x.globalAlpha = .45 + .55 * night; x.shadowColor = 'rgba(255,250,235,.55)'; x.shadowBlur = 12 * night;
      x.drawImage(m, X - c, Y - c); x.restore();
    }
  }
  // sun disc
  if (Math.abs(sunRel) < hfov / 2 + 2 && sunUp > -1.5) {
    const X = cw / 2 + sunRel * ppx, Y = horizonY * sy - sunUp * ppx;
    const g = x.createRadialGradient(X, Y, 0, X, Y, 46);
    g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(.12, 'rgba(255,236,200,.95)'); g.addColorStop(.35, 'rgba(255,200,140,.25)'); g.addColorStop(1, 'rgba(255,190,120,0)');
    x.fillStyle = g; x.beginPath(); x.arc(X, Y, 46, 0, 7); x.fill();
  }
  // wing
  if (opts.wing) drawWing(x, cw, ch, side, light, opts.livery);
}
function drawWing(x, w, h, side, light, liv) {
  x.save();
  if (side === 'left') { x.translate(w, 0); x.scale(-1, 1); }
  const top = mix3([40, 46, 58], [214, 220, 228], light), bot = mix3([18, 22, 30], [150, 158, 170], light);
  const g = x.createLinearGradient(0, h * .62, 0, h);
  g.addColorStop(0, `rgb(${top.map(Math.round)})`); g.addColorStop(1, `rgb(${bot.map(Math.round)})`);
  x.fillStyle = g;
  x.beginPath(); x.moveTo(-10, h * .78); x.lineTo(w * .92, h * .6); x.lineTo(w * 1.02, h * .615); x.lineTo(w * 1.05, h * .72); x.lineTo(-10, h * 1.05); x.closePath(); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-10, h * .78); x.lineTo(w * .92, h * .6); x.stroke();
  // winglet in livery colour
  x.fillStyle = liv?.cheat?.[0] || liv?.tail?.[0] || '#cdb184';
  x.beginPath(); x.moveTo(w * .9, h * .605); x.lineTo(w * .97, h * .47); x.lineTo(w * 1.0, h * .48); x.lineTo(w * .99, h * .61); x.closePath(); x.fill();
  // navigation light
  x.fillStyle = side === 'left' ? 'rgba(255,70,70,.9)' : 'rgba(70,255,140,.9)';
  x.shadowColor = x.fillStyle; x.shadowBlur = 8 * (1 - light) + 2;
  x.beginPath(); x.arc(w * .955, h * .5, 2.2, 0, 7); x.fill();
  x.restore();
}

// ---------- aircraft profile in a simplified airline livery ----------
const FONTS = {sans: "'Helvetica Neue',Arial,sans-serif", serif: "Georgia,'Times New Roman',serif", condensed: "'Barlow Condensed','Arial Narrow',sans-serif"};
const lum = hex => { const n = parseInt(hex.slice(1), 16); return (.299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255)) / 255; };
function tailMark(m, x, y) {
  if (!m) return '';
  if (m.shape === 'globe') return `<g fill="none" stroke="${m.c}" stroke-width="1.6"><circle cx="${x}" cy="${y}" r="11"/><ellipse cx="${x}" cy="${y}" rx="5" ry="11"/><path d="M${x - 11} ${y}h22M${x - 9} ${y - 5.5}h18M${x - 9} ${y + 5.5}h18"/></g>`;
  if (m.shape === 'ring') return `<circle cx="${x}" cy="${y}" r="10" fill="none" stroke="${m.c}" stroke-width="2.6"/><circle cx="${x}" cy="${y}" r="4" fill="${m.c}" opacity=".85"/>`;
  if (m.shape === 'yinyang') return `<path d="M${x - 11} ${y}a11 11 0 0 1 22 0z" fill="${m.c}"/><path d="M${x - 11} ${y}a11 11 0 0 0 22 0z" fill="${m.c2}"/><circle cx="${x - 5.5}" cy="${y}" r="5.5" fill="${m.c2}"/><circle cx="${x + 5.5}" cy="${y}" r="5.5" fill="${m.c}"/>`;
  if (m.shape === 'sun') return `<g transform="translate(${x} ${y})"><path d="M-11 4 A11 11 0 0 1 11 4Z" fill="${m.c}"/><rect x="-15" y="6" width="30" height="1.8" rx=".9" fill="${m.c}"/><rect x="-11" y="9.4" width="22" height="1.5" rx=".75" fill="${m.c}" opacity=".7"/></g>`;
  return `<circle cx="${x}" cy="${y}" r="10" fill="${m.c}"/>` + (m.c2 ? `<circle cx="${x}" cy="${y}" r="4.2" fill="${m.c2}"/>` : '');
}
export function profileSVG(typeKey, airline) {
  const t = AIRCRAFT[typeKey], L = AIRLINES[airline] || AIRLINES.DTD;
  const narrow = t.body === 'narrow', dbl = t.body === 'double';
  const x0 = 26, x1 = narrow ? Math.round(300 + t.length * 3.8) : 560, top = dbl ? 64 : narrow ? 92 : 84, bot = 128, mid = (top + bot) / 2;
  const fus = `M${x0} ${mid + 6} C${x0} ${top + 8} ${x0 + 30} ${top} ${x0 + 70} ${top} L${x1 - 70} ${top} C${x1 - 30} ${top} ${x1 - 8} ${top + 10} ${x1 + 10} ${mid - 10} L${x1 + 22} ${mid - 6} C${x1 - 10} ${bot} ${x1 - 60} ${bot} ${x1 - 90} ${bot} L${x0 + 50} ${bot} C${x0 + 18} ${bot} ${x0} ${bot - 10} ${x0} ${mid + 6}Z`;
  const fh = dbl ? 58 : 66, fin = `M${x1 - 92} ${top + 1} L${x1 - 30} ${top - fh} L${x1 + 4} ${top - fh} L${x1 + 4} ${top - fh + 6} L${x1 - 14} ${top + 4}Z`;
  const bx = x1 - 92, by = top - fh, bw = 96, bh = fh + 4;
  const bands = (L.bands || []).map(b => `<polygon points="${b.p.map(([u, v]) => (bx + u * bw).toFixed(1) + ',' + (by + v * bh).toFixed(1)).join(' ')}" fill="${b.c}"/>`).join('');
  const winY = top + (narrow ? 13 : 14), wins = [];
  for (let xw = x0 + 86; xw < x1 - 96; xw += narrow ? 9 : 8) wins.push(`<rect x="${xw}" y="${winY}" width="3.4" height="5" rx="1.6"/>`);
  if (dbl) for (let xw = x0 + 96; xw < x1 - 110; xw += 8) wins.push(`<rect x="${xw}" y="${winY + 26}" width="3.4" height="5" rx="1.6"/>`);
  const dark = lum(L.body[0]) < .55;
  const eng = narrow ? [[x0 + Math.round((x1 - x0) * .36), bot + 8]] : [[x0 + 200, bot + 10]];
  const engines = eng.map(([ex, ey]) => `<rect x="${ex}" y="${ey}" width="${narrow ? 46 : 62}" height="${narrow ? 18 : 24}" rx="${narrow ? 9 : 12}" fill="url(#eng)"/><rect x="${ex - 2}" y="${ey + 2}" width="6" height="${narrow ? 14 : 20}" rx="3" fill="#0b0d11"/>`).join('');
  // belly paint and cheatlines sweep up toward the tail
  const bellyY = mid + (bot - mid) * .3;
  const belly = L.belly ? `<path d="M${x0} ${bellyY + 6} L${x1 + 30} ${mid - 6} L${x1 + 30} ${bot + 12} L${x0} ${bot + 12}Z" fill="${L.belly}"/>` : '';
  const cheat = (L.cheat || []).map((c, i) => { const o = (L.belly ? -3.5 : 4) - i * 3.2; return `<path d="M${x0} ${bellyY + 6 + o} L${x1 + 30} ${mid - 6 + o} L${x1 + 30} ${mid - 4 + o} L${x0} ${bellyY + 8.2 + o}Z" fill="${c}"/>`; }).join('');
  const size = narrow ? 11 : 12.5, room = (x1 - x0) * (narrow ? .42 : .48), est = L.text.length * size * (L.font === 'condensed' ? .5 : .66);
  const fit = est > room ? ` textLength="${Math.round(room)}" lengthAdjust="spacingAndGlyphs"` : '';
  const reg = (L.own ? 'DTD' : airline) + '-' + typeKey;
  return `<svg viewBox="0 0 ${x1 + 40} 170" role="img" aria-label="${t.name} in a simplified ${L.name} livery">
  <defs>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.body[0]}"/><stop offset=".62" stop-color="${L.body[0]}"/><stop offset="1" stop-color="${L.body[1]}"/></linearGradient>
    <linearGradient id="tail" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L.tail[0]}"/><stop offset="1" stop-color="${L.tail[1]}"/></linearGradient>
    <linearGradient id="eng" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dee4"/><stop offset="1" stop-color="#8e969f"/></linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="fus"><path d="${fus}"/></clipPath><clipPath id="fin"><path d="${fin}"/></clipPath>
  </defs>
  <ellipse cx="${(x0 + x1) / 2}" cy="160" rx="${(x1 - x0) / 2}" ry="5" fill="#000" opacity=".35"/>
  <path d="${fin}" fill="url(#tail)"/>
  <g clip-path="url(#fin)">${bands}${tailMark(L.mark, bx + bw * .66, by + bh * .4)}</g>
  <path d="${fin}" fill="none" stroke="rgba(0,0,0,.18)" stroke-width=".8"/>
  <path d="${fus}" fill="url(#body)"/>
  <g clip-path="url(#fus)">${belly}${cheat}<rect x="0" y="0" width="${x1 + 40}" height="${mid}" fill="url(#shine)"/></g>
  <g fill="${dark ? '#c9d6e6' : '#1b2330'}" opacity=".85">${wins.join('')}</g>
  <path d="M${x0 + 14} ${top + 12} q8 -6 18 -5 l-2 7 q-9 0 -16 -2z" fill="#151b25" opacity=".9"/>
  <text x="${x0 + (narrow ? 96 : 130)}" y="${winY - 4}" font-family="${FONTS[L.font]}" font-weight="${L.font === 'serif' ? 600 : 700}"${L.italic ? ' font-style="italic"' : ''} font-size="${size}" letter-spacing="${L.font === 'serif' ? .6 : 1.8}" fill="${L.ink}"${fit}>${L.text}</text>
  <path d="M${x0 + Math.round((x1 - x0) * .3)} ${bot - 2} L${x0 + Math.round((x1 - x0) * (narrow ? .56 : .5))} ${bot + 8} L${x0 + Math.round((x1 - x0) * (narrow ? .53 : .47))} ${bot + 2}Z" fill="#7d858f" opacity=".9"/>
  ${engines}
  <text x="${x1 - 120}" y="${bot - 20}" font-family="Arial,sans-serif" font-size="6" fill="${dark ? '#ffffff' : '#2a2f37'}" opacity=".7">${reg}</text>
</svg>`;
}

// ---------- the page ----------
export function seatPage(root, {fmtDur, onClose}) {
  let trip, sun, seat, type, cabin, chosen, airline = 'DTD', carriers = [], cities = [], time, playing = false, raf = 0;
  const $ = s => root.querySelector(s);
  root.innerHTML = `
  <header class="sp-head">
    <button class="round metal sp-back" aria-label="Back to the trip"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div><p class="eyebrow">Choose your seat</p><h2 class="sp-title"></h2><p class="sp-sub"></p></div>
  </header>
  <div class="sp-grid">
    <section class="sp-card glass sp-aircraft" aria-label="Aircraft">
      <div class="sp-row sp-airline-row"><span class="sp-label">Airline</span><div class="sp-airlines options" role="radiogroup" aria-label="Airline"></div></div>
      <div class="sp-livery"></div>
      <div class="sp-types" role="radiogroup" aria-label="Aircraft type"></div>
      <dl class="sp-specs"></dl>
      <p class="note sp-typical"></p>
    </section>
    <section class="sp-card glass sp-cabin" aria-label="Seat map">
      <div class="segmented sp-cabins" role="radiogroup" aria-label="Cabin"></div>
      <div class="sp-legend"><span><i class="lg win"></i>Window</span><span><i class="lg sun"></i>Sunrise / sunset side</span><span><i class="lg city"></i>City view</span><span><i class="lg wingk"></i>Over the wing</span></div>
      <div class="sp-cityside"></div>
      <div class="sp-map" role="grid" aria-label="Seats"></div>
    </section>
    <section class="sp-card glass sp-window" aria-label="Window view">
      <div class="sp-port"><canvas class="sp-view" aria-hidden="true"></canvas><div class="sp-blind"></div></div>
      <p class="sp-caption" aria-live="polite"></p>
      <div class="sp-moments"></div>
      <div class="sp-scrub"><button class="play metal sp-play" aria-label="Play the flight"><svg class="i-play" viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.2v11.6a.6.6 0 0 0 .9.5l9-5.8a.6.6 0 0 0 0-1L7.4 3.7a.6.6 0 0 0-.9.5Z"/></svg><svg class="i-pause" viewBox="0 0 20 20" aria-hidden="true"><rect x="5.5" y="4" width="3" height="12" rx="1"/><rect x="11.5" y="4" width="3" height="12" rx="1"/></svg></button><input type="range" class="sp-time" min="0" max="1000" step="1" aria-label="Time in the flight"><span class="sp-clock"></span></div>
      <p class="note">Imagery: Sentinel-2 cloudless 2016 by EOX (Copernicus data, CC BY 4.0) near the aircraft; NASA Blue Marble and Black Marble farther away, with clouds from a single snapshot. Takeoff and landing follow a straight line toward the next airport; real departures and approaches turn, so the city may appear on the other side. Liveries are simplified illustrations, not official artwork.</p>
    </section>
  </div>`;
  $('.sp-back').onclick = () => onClose();
  const view = $('.sp-view');

  function preferredSide() {
    let v = 0;
    for (const c of cities) v += c.side === 'right' ? 1 : -1;
    const sunSide = seat.events[0]?.side || seat.daySide;
    if (sunSide) v += sunSide === 'right' ? .5 : -.5;
    return v > 0 ? 'right' : v < 0 ? 'left' : (sunSide || 'left');
  }
  function recommend() {
    const side = preferredSide();
    const c = AIRCRAFT[type].cabins[cabin], [l, r] = windowLetters(c.layout), w = AIRCRAFT[type].wing;
    let row = Math.round((c.rows[0] + c.rows[1]) / 2);
    if (row >= w[0] && row <= w[1]) row = Math.max(c.rows[0], w[0] - 3);
    return {row, letter: side === 'right' ? r : l};
  }
  const cityName = code => { for (const l of trip.legs) { if (l.origin === code) return l.o[0]; if (l.destination === code) return l.d[0]; } return code; };
  function bestSide() { return seat.events[0]?.side || (seat.dayShare > .08 ? seat.daySide : null); }

  function renderAircraft() {
    const t = AIRCRAFT[type], A = AIRLINES[airline];
    const al = $('.sp-airlines'); al.replaceChildren();
    for (const k of carriers) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'option'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(k === airline));
      b.innerHTML = '<span></span><span></span>';
      b.firstChild.textContent = AIRLINES[k].name;
      b.lastChild.textContent = AIRLINES[k].own ? 'Our own livery' : 'Based at ' + trip.codes.filter(c => (HUBS[c] || []).includes(k)).join(' · ');
      b.onclick = () => { airline = k; type = typeFor(k, trip, AIRCRAFT, suggestType(trip)); if (!AIRCRAFT[type].cabins[cabin]) cabin = 'Y'; chosen = recommend(); renderAll(); };
      al.append(b);
    }
    $('.sp-livery').innerHTML = profileSVG(type, airline);
    const types = $('.sp-types'); types.replaceChildren();
    const maxLeg = Math.max(...trip.legs.map(l => l.km)), suggested = typeFor(airline, trip, AIRCRAFT, suggestType(trip));
    for (const k of A.fleet) {
      const a = AIRCRAFT[k];
      const b = document.createElement('button'); b.type = 'button'; b.className = 'option'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(k === type));
      b.innerHTML = '<span></span><span></span>';
      b.firstChild.textContent = a.short; b.lastChild.textContent = k === suggested ? 'Typical' : maxLeg > a.range ? 'Out of range' : Object.keys(a.cabins).join(' · ');
      if (maxLeg > a.range) b.classList.add('warn');
      b.onclick = () => { type = k; if (!AIRCRAFT[type].cabins[cabin]) cabin = 'Y'; chosen = recommend(); renderAll(); };
      types.append(b);
    }
    const seats = Object.values(t.cabins).reduce((n, c) => n + (c.rows[1] - c.rows[0] + 1) * seatsOf(c.layout).join('').length, 0);
    $('.sp-specs').innerHTML = [['Type', t.name], ['Length', t.length + ' m'], ['Wingspan', t.span + ' m'], ['Range', '~' + t.range.toLocaleString('en-US') + ' km'], ['Engines', t.engines], ['Seats here', seats + ' in ' + Object.keys(t.cabins).length + ' cabins']]
      .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('.sp-typical').textContent = (A.own ? '' : 'Airlines based at ' + trip.codes.join(', ') + ' with the range for this trip. Schedules are not checked, so ' + A.name + ' may not fly this route. ')
      + (type === suggested ? 'Typical type for this flight. ' : 'A typical choice here is the ' + AIRCRAFT[suggested].short + '. ')
      + 'Cabin layouts are typical, not ' + (A.own ? 'a real airline’s' : A.name + '’s') + '.'
      + (maxLeg > t.range ? ' This route is longer than this type’s typical range.' : '');
  }

  function renderCabin() {
    const t = AIRCRAFT[type], cabs = $('.sp-cabins'); cabs.replaceChildren();
    for (const k of ['F', 'J', 'Y']) {
      if (!t.cabins[k]) continue;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = CABIN[k]; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === cabin));
      b.onclick = () => { cabin = k; chosen = recommend(); renderAll(); };
      cabs.append(b);
    }
    const c = t.cabins[cabin], groups = seatsOf(c.layout), side = bestSide(), [lw, rw] = windowLetters(c.layout);
    const map = $('.sp-map'); map.replaceChildren(); map.dataset.cabin = cabin;
    const head = document.createElement('div'); head.className = 'sp-seatrow sp-colhead';
    head.innerHTML = '<span class="sp-rn"></span>' + groups.map(g => '<span class="sp-group">' + [...g].map(l => `<span class="sp-col">${l}</span>`).join('') + '</span>').join('<span class="sp-aisle"></span>') + '<span class="sp-rn"></span>';
    map.append(head);
    if (side) { const s = document.createElement('p'); s.className = 'sp-sunside ' + side; s.textContent = (seat.events[0] ? (seat.events[0].kind === 'sunrise' ? '☀︎ Sunrise' : '☾ Sunset') : '☀︎ Sun') + ' on the ' + side; map.append(s); }
    const cs = $('.sp-cityside'); cs.replaceChildren();
    for (const v of cities) { const s = document.createElement('p'); s.className = 'sp-sunside city ' + v.side; s.textContent = (v.kind === 'takeoff' ? '▲ Takeoff · ' : '▼ Landing · ') + cityName(v.code) + ' on the ' + v.side; cs.append(s); }
    if (c.note) { const s = document.createElement('p'); s.className = 'sp-deck'; s.textContent = c.note; map.append(s); }
    for (let r = c.rows[0]; r <= c.rows[1]; r++) {
      const row = document.createElement('div'); row.className = 'sp-seatrow'; row.setAttribute('role', 'row');
      const wing = r >= t.wing[0] && r <= t.wing[1];
      if (wing) row.classList.add('wing');
      const rn = () => { const s = document.createElement('span'); s.className = 'sp-rn'; s.textContent = r; return s; };
      row.append(rn());
      groups.forEach((g, gi) => {
        if (gi) { const a = document.createElement('span'); a.className = 'sp-aisle'; row.append(a); }
        const grp = document.createElement('span'); grp.className = 'sp-group';
        for (const l of g) {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'sp-seat ' + cabin; b.setAttribute('role', 'gridcell');
          const ws = l === lw ? 'left' : l === rw ? 'right' : null;
          if (ws) b.classList.add('win'); if (ws && ws === side) b.classList.add('sun');
          if (ws && cities.some(v => v.side === ws)) b.classList.add('city');
          const id = r + l; b.textContent = l; b.title = id + (ws ? ' · ' + ws + ' window' : '') + (wing ? ' · over the wing' : '');
          b.setAttribute('aria-label', 'Seat ' + b.title);
          b.setAttribute('aria-selected', String(chosen.row === r && chosen.letter === l));
          b.onclick = () => { chosen = {row: r, letter: l}; renderCabin(); paint(); };
          grp.append(b);
        }
        row.append(grp);
      });
      row.append(rn());
      map.append(row);
    }
    map.querySelector('[aria-selected=true]')?.scrollIntoView({block: 'center', inline: 'nearest'});
  }

  function moments() {
    const box = $('.sp-moments'); box.replaceChildren();
    const span = trip.arrival - trip.departure;
    const list = [];
    const tk = cities.find(v => v.kind === 'takeoff' && v.code === trip.origin), ld = cities.find(v => v.kind === 'landing' && v.code === trip.destination);
    list.push([tk ? 'Takeoff · ' + cityName(tk.code) : 'Takeoff', tk ? tk.time : trip.departure + 3 * 60000]);
    for (const ev of seat.events) list.push([ev.kind === 'sunrise' ? 'Sunrise' : 'Sunset', ev.mid]);
    for (const v of cities) if (v !== tk && v !== ld) list.push([(v.kind === 'takeoff' ? 'Leaving ' : 'Arriving ') + cityName(v.code), v.time]);
    list.push(['Mid-flight', trip.departure + span / 2], [ld ? 'Landing · ' + cityName(ld.code) : 'Landing', ld ? ld.time : trip.arrival - 4 * 60000]);
    list.sort((a, b) => a[1] - b[1]);
    for (const [label, tm] of list) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip metal'; b.textContent = label;
      b.onclick = () => { playing = false; setTime(tm); };
      box.append(b);
    }
  }
  function setTime(tm) { time = Math.max(trip.departure, Math.min(trip.arrival, tm)); $('.sp-time').value = Math.round((time - trip.departure) / (trip.arrival - trip.departure) * 1000); paint(); }
  $('.sp-time').oninput = e => { playing = false; root.classList.remove('playing'); time = trip.departure + e.target.value / 1000 * (trip.arrival - trip.departure); paint(); };
  $('.sp-play').onclick = () => {
    playing = !playing; root.classList.toggle('playing', playing);
    if (playing && time >= trip.arrival - 60000) time = trip.departure;
    let last = performance.now();
    const step = now => {
      if (!playing) return;
      time += (now - last) * 1200; last = now; // 20 minutes per second
      if (time >= trip.arrival) { time = trip.arrival; playing = false; root.classList.remove('playing'); }
      setTime(time); if (playing) raf = requestAnimationFrame(step);
    };
    if (playing) raf = requestAnimationFrame(step);
  };

  let painting = false, again = false;
  async function paint() {
    if (painting) { again = true; return; }
    painting = true;
    const c = AIRCRAFT[type].cabins[cabin], ws = sideOf(chosen.letter, c.layout), wing = chosen.row >= AIRCRAFT[type].wing[0] && chosen.row <= AIRCRAFT[type].wing[1];
    // aisle and middle seats look out of the nearer side
    const letters = seatsOf(c.layout).join(''), lookSide = ws || (letters.indexOf(chosen.letter) < letters.length / 2 ? 'left' : 'right');
    const st = stateAt(trip, time);
    root.classList.toggle('aisle', !ws);
    await paintWindow(view, st, lookSide, {wing, livery: AIRLINES[airline], fast: playing, onUpdate: () => { if (!playing && !root.hidden) paint(); }});
    const clock = clockParts(new Date(time), trip.o[3]).time + ' ' + trip.origin + ' · ' + clockParts(new Date(time), trip.d[3]).time + ' ' + trip.destination;
    $('.sp-clock').textContent = fmtDur(Math.round((time - trip.departure) / 60000));
    const normal = st.heading + (lookSide === 'right' ? 90 : -90), rel = ((st.sun.az - normal + 540) % 360) - 180;
    const toward = Math.abs(rel) <= 30 ? 'straight out of this window' : Math.abs(rel) >= 120 ? 'on the other side of the aircraft'
      : ((lookSide === 'right' ? rel < 0 : rel > 0) ? 'ahead' : 'behind') + ' on this side';
    const sunText = st.sun.alt > 6 ? 'Sun ' + Math.round(st.sun.alt) + '° up, ' + toward
      : st.sun.alt > -6 ? (st.sun.alt >= 0 ? 'Sun just above the horizon, ' : 'Sun just below the horizon, ') + toward
      : 'Night' + (st.moon && st.moon.alt > 0 ? ' · moon ' + Math.round(st.moon.fraction * 100) + '% lit' : '');
    const near = cities.map(v => ({v, d: hav({lon: st.lon, lat: st.lat}, {lon: CITY[v.code][0] * RAD, lat: CITY[v.code][1] * RAD})})).filter(o => o.d < 60).sort((a, b) => a.d - b.d)[0];
    const height = st.ground ? '' : (st.alt >= 9 ? 'Cruising at ' + (Math.round(st.alt * 3.281) * 1000).toLocaleString('en-US') + ' ft' : 'About ' + Math.round(st.alt * 1000 / 50) * 50 + ' m up');
    const cityText = near && !st.ground ? cityName(near.v.code) + ' centre ' + Math.round(near.d) + ' km, ' + (((bearing({lon: st.lon, lat: st.lat}, {lon: CITY[near.v.code][0] * RAD, lat: CITY[near.v.code][1] * RAD}) - st.heading + 540) % 360) - 180 >= 0 ? 'right' : 'left') + ' side' : '';
    const where = st.waiting ? 'On the ground at ' + trip.codes[st.leg + 1] : st.t <= 0 ? 'At the gate' : st.t >= 1 ? 'Landed' : null;
    $('.sp-caption').innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'Seat ' + chosen.row + chosen.letter + ' · ' + CABIN[cabin] + ' · ' + (ws ? ws[0].toUpperCase() + ws.slice(1) + ' window' : 'Aisle or middle — view across the row') + (wing ? ' · over the wing' : '');
    const s = document.createElement('span'); s.textContent = [where, height, cityText, clock, sunText].filter(Boolean).join(' · ') + '.';
    $('.sp-caption').append(b, s);
    const url = new URL(location.href); url.searchParams.set('seat', airline + '.' + type + '-' + cabin + '-' + chosen.row + chosen.letter); history.replaceState(null, '', url);
    painting = false;
    if (again) { again = false; paint(); }
  }
  function renderAll() { renderAircraft(); renderCabin(); moments(); paint(); }

  return {
    open(next, instant, saved) {
      trip = next.trip; sun = next.sun; seat = next.seat;
      carriers = airlinesFor(trip, AIRCRAFT); cities = cityViews(trip);
      const m = /^(?:(\w{2,3})\.)?(\w{4})-([FJY])-(\d+)([A-K])$/.exec(saved || '');
      airline = m && carriers.includes(m[1]) ? m[1] : carriers[0];
      type = typeFor(airline, trip, AIRCRAFT, suggestType(trip)); cabin = 'Y';
      if (m && AIRLINES[airline].fleet.includes(m[2]) && AIRCRAFT[m[2]]?.cabins[m[3]]) { type = m[2]; cabin = m[3]; chosen = {row: +m[4], letter: m[5]}; } else chosen = recommend();
      $('.sp-title').textContent = trip.codes.join(' → ');
      $('.sp-sub').textContent = fmtDur(trip.minutes) + ' · ' + Math.round(trip.km).toLocaleString('en-US') + ' km';
      time = instant > trip.departure && instant < trip.arrival ? instant : (seat.events[0]?.mid ?? trip.departure + (trip.arrival - trip.departure) / 2);
      root.hidden = false; document.body.classList.add('seat-open');
      renderAll(); setTime(time);
      $('.sp-back').focus();
    },
    close() { playing = false; cancelAnimationFrame(raf); root.hidden = true; document.body.classList.remove('seat-open');
      const url = new URL(location.href); url.searchParams.delete('seat'); history.replaceState(null, '', url); },
    get open_() { return !root.hidden; },
    resize() { if (!root.hidden) paint(); }
  };
}
