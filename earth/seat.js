// Day 05 · Senses: Sight — choose a seat, then look out of its window.
// Aircraft and cabin layouts are generic, typical configurations: no free source says
// which aircraft or airline flies a given flight, so both are suggestions the traveller can change.
import {sectionPlan} from './window-plan.js?v=4';
import {sunVector, clockParts} from './solar.js';
import {tripState} from './journey.js?v=3';
import {AIRLINES, CITY} from './airlines.js?v=5';
import {profileSVG, pitchFor, windowStations, doorStations} from './profile.js?v=8';
import {cabin3d, windowSpec, cabinMood} from './cabin3d.js?v=14';
import {windowView, webglOK} from './view3d.js?v=6';

const RAD = Math.PI / 180, R = 6371, CRUISE = 11;

import {AIRCRAFT, CABIN, suggestType, seatsOf, windowLetters, sideOf, bearing, warp, altitude, hav, cityViews} from './layout.js?v=2';
import {chooseSeat, airlinesFor, fleetOptions, evidence, scoreSeat, placement} from './guide.js?v=5';
import {layoutNotes} from './interiors.js?v=1';
import {deckPlan, onUpper, monumentsBetween} from './lopa.js?v=2';
export {AIRCRAFT, suggestType, cityViews};
// ---------- sun & moon in the aircraft's frame ----------
function frame(lon, lat) {
  const cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
  return {up: [cl * co, sl, cl * so], east: [-so, 0, co], north: [-sl * co, cl, -sl * so]};
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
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
  const W = opts.fast ? 150 : coarse ? 210 : 270, H = Math.round(W * (opts.aspect || 4 / 3)), buf = paintWindow.buf || (paintWindow.buf = document.createElement('canvas'));
  buf.width = W; buf.height = H;
  const bx = buf.getContext('2d'), out = bx.createImageData(W, H), px = out.data;
  const alt = st.alt ?? (st.ground ? .05 : CRUISE), low = 1 - smooth(2, 8, alt);
  const look = st.heading + (side === 'right' ? 90 : -90);
  // lower in the climb and approach, the view tilts down toward the ground
  const hfov = opts.hfov||56, horizonY = H * (.46 - .12 * low), ppd = W / hfov, radPx = hfov / W * RAD;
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
  if (!canvas) return buf;
  const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
  if (!cw || !ch) return buf;
  if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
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
  x.fillStyle = liv?.winglet || '#c9ced4';
  x.beginPath(); x.moveTo(w * .9, h * .605); x.lineTo(w * .97, h * .47); x.lineTo(w * 1.0, h * .48); x.lineTo(w * .99, h * .61); x.closePath(); x.fill();
  // navigation light
  x.fillStyle = side === 'left' ? 'rgba(255,70,70,.9)' : 'rgba(70,255,140,.9)';
  x.shadowColor = x.fillStyle; x.shadowBlur = 8 * (1 - light) + 2;
  x.beginPath(); x.arc(w * .955, h * .5, 2.2, 0, 7); x.fill();
  x.restore();
}

// ---------- the page ----------
// ---------- the window: a standard airliner window in layers, with the same opening as the 3D cabin ----------
// Front to back: sidewall and moulded reveal, pull-down shade, inner scratch pane (with its breather hole),
// the rest of the reveal, then the outer pane with the view. Units are millimetres.
function sePath(a, b, n, cx, cy, seg = 72) {
  let d = '';
  for (let i = 0; i < seg; i++) {
    const t = i / seg * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), r = Math.pow(Math.pow(Math.abs(c) / a, n) + Math.pow(Math.abs(s) / b, n), -1 / n);
    d += (i ? 'L' : 'M') + (cx + r * c).toFixed(1) + ' ' + (cy - r * s).toFixed(1);
  }
  return d + 'Z';
}
function windowFrame(spec) {
  const a = spec.a * 1000, b = spec.b * 1000, n = spec.n, D = 100, ah = a + 40, bh = b + 45, mx = 70, my = 85;
  const W = 2 * (ah + mx), H = 2 * (bh + my), cx = W / 2, cy = H / 2;
  const lerp = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  // the opening at depth d (0 = lining, D = outer pane); deeper outlines sit a little higher, as seen from a seat
  const at = d => {
    const e = d <= 7 ? lerp([40, 45], [33, 38], d / 7) : d <= 20 ? lerp([33, 38], [26, 31], (d - 7) / 13) : lerp([26, 31], [0, 0], (d - 20) / (D - 20));
    const o = {a: a + e[0], b: b + e[1], cy: cy - .15 * d}; o.d = sePath(o.a, o.b, n, cx, o.cy); return o;
  };
  const hole = at(0), lip = at(20), shade = at(D * .5), scratch = at(D * .74), pane = at(D), inner = {d: sePath(a * .8, b * .86, n, cx, pane.cy)};
  const pc = v => (v * 100).toFixed(3) + '%';
  const box = (o, k = 1) => `left:${pc((cx - o.a * k) / W)};top:${pc((o.cy - o.b * k) / H)};width:${pc(2 * o.a * k / W)};height:${pc(2 * o.b * k / H)}`;
  const mask = (d, blur) => {
    // double quotes inside the SVG (they get encoded), single quotes around it: this lands in a style="" attribute
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${blur ? `<filter id="f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${blur}"/></filter>` : ''}<path fill-rule="evenodd" d="${d}"${blur ? ' filter="url(#f)"' : ''}/></svg>`;
    const u = `url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}')`;
    return `-webkit-mask-image:${u};mask-image:${u}`;
  };
  const vb = `viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"`, yG = (id, o, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${(o.cy - o.b).toFixed(1)}" x2="0" y2="${(o.cy + o.b).toFixed(1)}">${stops.map(([t, c]) => `<stop offset="${t}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const html = `
    <div class="sp-glass" style="${mask(pane.d)}"><div class="sp-tint"></div><div class="sp-haze" style="${mask(pane.d + inner.d, 7)}"></div></div>
    <svg class="sp-layer" ${vb} aria-hidden="true"><defs>${yG('rvB', shade, [[0, '#5f656c'], [.5, '#a9acae'], [1, '#d8d7d2']])}</defs>
      <path fill-rule="evenodd" d="${shade.d + pane.d}" fill="url(#rvB)"/>
      <path fill-rule="evenodd" d="${shade.d + pane.d}" fill="#fff" class="sp-dayglow"/>
      <path d="${pane.d}" fill="none" stroke="#2e333a" stroke-opacity=".6" stroke-width="2.4"/></svg>
    <div class="sp-scratch" style="${mask(scratch.d)}"><i class="sp-breather" style="left:${pc(cx / W)};top:${pc((scratch.cy + scratch.b * .8) / H)}"></i></div>
    ${spec.ec ? '' : `<div class="sp-shade" style="${mask(shade.d)}"><div class="sp-shade-track" style="${box(shade)}"><div class="sp-shade-panel">
      <span class="sp-grip" role="slider" tabindex="0" aria-label="Window shade" aria-valuemin="0" aria-valuemax="100"></span></div></div></div>`}
    <svg class="sp-layer" ${vb} aria-hidden="true"><defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2f0eb"/><stop offset=".55" stop-color="#e7e5df"/><stop offset="1" stop-color="#d6d3cc"/></linearGradient>
      <radialGradient id="vig" cx=".5" cy=".46" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient>
      <linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wash,#fff)" stop-opacity=".55"/><stop offset=".45" stop-color="var(--wash,#fff)" stop-opacity="0"/></linearGradient>
      ${yG('lip', hole, [[0, '#c3c2bd'], [.45, '#eeede8'], [1, '#ffffff']])}${yG('rvF', lip, [[0, '#7c8288'], [.5, '#bdbfbf'], [1, '#e6e5e0']])}</defs>
      <path fill-rule="evenodd" d="M0 0H${W}V${H}H0Z${hole.d}" fill="url(#wall)"/>
      <path fill-rule="evenodd" d="M0 0H${W}V${H}H0Z${hole.d}" fill="url(#wash)" class="sp-washlayer"/>
      <path fill-rule="evenodd" d="M0 0H${W}V${H}H0Z${hole.d}" fill="url(#vig)"/>
      <path fill-rule="evenodd" d="${hole.d + lip.d}" fill="url(#lip)"/>
      <path fill-rule="evenodd" d="${lip.d + shade.d}" fill="url(#rvF)"/>
      <path d="${hole.d}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/>
      <path d="M${(mx * .32).toFixed(1)} 0V${H}M${(W - mx * .32).toFixed(1)} 0V${H}" stroke="#a9a59d" stroke-opacity=".5" stroke-width="1.6"/><path d="M${(mx * .32 + 1.6).toFixed(1)} 0V${H}M${(W - mx * .32 + 1.6).toFixed(1)} 0V${H}" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/></svg>
    ${spec.ec ? `<div class="sp-ec" role="group" aria-label="Window dimming" style="top:${pc((cy + bh + my * .45) / H)}">
      <button type="button" class="sp-ec-b" data-d="-1" aria-label="Lighter"><svg viewBox="0 0 20 20"><path d="M5 12.5 10 7.5l5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <span class="sp-ec-leds" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
      <button type="button" class="sp-ec-b" data-d="1" aria-label="Darker"><svg viewBox="0 0 20 20"><path d="M5 7.5 10 12.5l5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>` : ''}`;
  return {html, ratio: W / H, aspect: b / a, view: box(pane, 1.015)};
}

export function seatPage(root, {fmtDur, onClose}) {
  let trip, sun, seat, legIx = 0, airline = null, carriers = [], type, cabin, chosen, cities = [], time, playing = false, raf = 0;
  let mode = 'aircraft', cab3d = null;
  const $ = s => root.querySelector(s);
  root.innerHTML = `
  <header class="sp-head">
    <button class="round metal sp-back" aria-label="Back to the trip"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div class="sp-headtext"><p class="eyebrow">Choose your window</p><h2 class="sp-title"></h2><p class="sp-sub"></p></div>
    <div class="segmented sp-legs" role="radiogroup" aria-label="Flight"></div>
  </header>
  <div class="sp-recovery" role="status" hidden></div>
  <div class="sp-tip" aria-live="polite">
    <span class="sp-tip-icon" aria-hidden="true"></span>
    <p class="sp-tip-text"><b></b><span></span></p>
    <button type="button" class="primary sp-look">Look out the window<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  </div>
  <section class="sp-stage" aria-label="Aircraft">
    <div class="segmented sp-tabs" role="radiogroup" aria-label="View">
      <button type="button" role="radio" data-mode="aircraft"><span class="n">1</span>Aircraft</button><button type="button" role="radio" data-mode="cabin"><span class="n">2</span>Cabin</button><button type="button" role="radio" data-mode="window"><span class="n">3</span>Window</button>
    </div>
    <div class="sp-profile"></div><p class="sp-credit"></p>
    <button type="button" class="primary sp-enter">Look inside the cabin</button>
    <canvas class="sp-cabin3d" tabindex="0" hidden aria-label="Cabin. Drag to look around; choose a window to look outside."></canvas>
    <p class="sp-hint" hidden>Drag to look around · Choose a window</p>
    <button type="button" class="sp-show-map metal" hidden>Seat map</button>
    <div class="sp-walk" hidden>
      <div class="sp-junction"><button class="metal sp-level" hidden></button><button class="metal sp-cross" hidden></button></div>
      <button class="metal" data-step="-1" aria-label="Walk toward the front">↑ Front</button>
      <button class="metal" data-step="0" aria-label="Return to chosen seat">My seat</button>
      <button class="metal" data-step="1" aria-label="Walk toward the back">Back ↓</button>
    </div>
    <div class="sp-windowview" hidden>
      <button type="button" class="chip metal sp-wclose">Back to the cabin</button>
      <div class="sp-port"><canvas class="sp-view" aria-hidden="true"></canvas></div>
      <div class="sp-winfo">
        <p class="sp-caption" aria-live="polite"></p>
        <div class="sp-moments"></div>
        <div class="sp-zoom segmented" role="group" aria-label="View angle"><button data-angle="56" aria-pressed="true">Wide</button><button data-angle="39" aria-pressed="false">Natural</button><button data-angle="28" aria-pressed="false">Closer</button></div>
        <div class="sp-scrub"><button class="play metal sp-play" aria-label="Play the flight"><svg class="i-play" viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.2v11.6a.6.6 0 0 0 .9.5l9-5.8a.6.6 0 0 0 0-1L7.4 3.7a.6.6 0 0 0-.9.5Z"/></svg><svg class="i-pause" viewBox="0 0 20 20" aria-hidden="true"><rect x="5.5" y="4" width="3" height="12" rx="1"/><rect x="11.5" y="4" width="3" height="12" rx="1"/></svg></button><input type="range" class="sp-time" min="0" max="1000" step="1" aria-label="Time in the flight"><span class="sp-clock"></span></div>
        <p class="note sp-winhint"></p>
      </div>
    </div>
  </section>
  <div class="sp-grid">
    <section class="sp-card glass sp-aircraft" aria-label="Airline and aircraft">
      <div class="sp-row sp-airline-row"><span class="sp-label">Airline</span><div class="sp-airlines options" role="radiogroup" aria-label="Airline"></div></div>
      <div class="sp-row sp-airline-row"><span class="sp-label">Aircraft</span><div class="sp-types options" role="radiogroup" aria-label="Aircraft type"></div></div>
      <dl class="sp-specs"></dl>
      <p class="note sp-typical"></p>
    </section>
    <section class="sp-card glass sp-cabin" aria-label="Seat map">
      <div class="segmented sp-cabins" role="radiogroup" aria-label="Cabin"></div>
      <div class="sp-legend"><span><i class="lg win"></i>Window seat</span><span><i class="lg sun"></i>Sunrise / sunset side</span><span><i class="lg city"></i>City view</span><span><i class="lg wingk"></i>Over the wing</span></div>
      <div class="sp-cityside"></div>
      <details class="sp-plan"></details>
      <div class="sp-compare"></div>
      <details class="layout-notes"></details>
      <div class="sp-map" role="grid" aria-label="Seats. Only window seats can be chosen."></div>
    </section>
  </div>
  <p class="note sp-credits">Sources include BTS T-100 and Wikipedia airport pages (December 2026). Check scheduled flights and actual seat maps with the airline. Aircraft are drawn to scale from published dimensions, in simplified versions of each airline’s livery; names and marks belong to their owners. Cabins are 3D models of typical layouts. Window view: Sentinel-2 cloudless 2016 by EOX (Copernicus data, CC BY 4.0) near the aircraft, NASA Blue Marble and Black Marble farther away; city buildings © OpenStreetMap contributors (ODbL), via the Overpass API. Takeoff and landing follow a straight line; real departures turn, so the city may appear on the other side.</p>`;
  $('.sp-back').onclick = () => onClose();
  const view = $('.sp-view');
  // the WebGL view (falls back to the 2D painting where WebGL 2 is missing)
  const view3 = document.createElement('canvas'); view3.className = 'sp-view'; view3.setAttribute('aria-hidden', 'true');
  let win3d,hfov=56;
  for(const b of root.querySelectorAll('[data-angle]'))b.onclick=()=>{
    hfov=+b.dataset.angle;
    for(const c of root.querySelectorAll('[data-angle]'))c.setAttribute('aria-pressed',String(b===c));
    paint();
  };
  // ---------- the window frame, its shade, and electrochromic dimming on the 787 ----------
  let frameKey = '', frame = null, shadeF = 0, tint = 0, dragging = false;
  const TINTS = [[0, 1], [.3, .93], [.5, .82], [.68, .66], [.86, .48]]; // overlay strength, glass brightness
  function renderPort() {
    const spec = windowSpec(type, AIRCRAFT[type].body), key = JSON.stringify(spec);
    if (key === frameKey) return;
    frameKey = key; frame = windowFrame(spec);
    if (spec.ec) shadeF = 0; else tint = 0;
    const port = $('.sp-port');
    view.remove(); port.innerHTML = frame.html; port.style.aspectRatio = String(frame.ratio);
    port.querySelector('.sp-glass').prepend(view, view3); view.style.cssText = view3.style.cssText = frame.view;
    port.classList.toggle('ec', spec.ec);
    if (spec.ec) port.querySelectorAll('.sp-ec-b').forEach(b => b.onclick = () => setTint(tint + +b.dataset.d));
    else {
      const track = port.querySelector('.sp-shade-track'), grip = port.querySelector('.sp-grip'), panel = port.querySelector('.sp-shade-panel');
      const at = e => { const r = track.getBoundingClientRect(); return ((e.clientY - r.top) / r.height - .07) / .93; };
      let off = 0;
      panel.onpointerdown = e => { e.preventDefault(); dragging = true; off = at(e) - shadeF; panel.setPointerCapture(e.pointerId); port.classList.add('dragging'); };
      panel.onpointermove = e => { if (dragging) setShade(at(e) - off); };
      panel.onpointerup = panel.onpointercancel = () => { dragging = false; port.classList.remove('dragging'); };
      grip.onkeydown = e => {
        const k = {ArrowDown: .1, ArrowUp: -.1, PageDown: .25, PageUp: -.25}[e.key];
        if (k !== undefined) setShade(shadeF + k); else if (e.key === 'Home') setShade(0); else if (e.key === 'End') setShade(1); else return;
        e.preventDefault();
      };
    }
    $('.sp-winhint').textContent = spec.ec ? 'No shade on a 787: the buttons under the window dim the glass in five steps.' : 'Drag the shade by its handle to pull it down.';
    setShade(shadeF, true); setTint(tint, true);
    cab3d?.setWindow({shade: shadeF, tint});
  }
  function setShade(f, quiet) {
    shadeF = Math.max(0, Math.min(1, f));
    const panel = $('.sp-shade-panel');
    if (panel) {
      panel.style.transform = `translateY(${(-(1 - (.07 + .93 * shadeF)) * 100).toFixed(2)}%)`;
      const g = $('.sp-grip'); g.setAttribute('aria-valuenow', Math.round(shadeF * 100));
      g.setAttribute('aria-valuetext', shadeF < .03 ? 'Open' : shadeF > .97 ? 'Closed' : Math.round(shadeF * 100) + '% down');
    }
    if (!quiet) cab3d?.setWindow({shade: shadeF});
  }
  function setTint(k, quiet) {
    tint = Math.max(0, Math.min(4, k));
    const port = $('.sp-port');
    port.style.setProperty('--tint', TINTS[tint][0]); port.style.setProperty('--glassb', TINTS[tint][1]);
    port.querySelectorAll('.sp-ec-leds i').forEach((i, n) => i.classList.toggle('on', n < tint));
    port.querySelectorAll('.sp-ec-b').forEach(b => { b.disabled = +b.dataset.d < 0 ? tint === 0 : tint === 4; });
    const ec = port.querySelector('.sp-ec'); if (ec) ec.title = tint ? 'Dimmed, step ' + tint + ' of 4' : 'Clear';
    if (!quiet) cab3d?.setWindow({tint});
  }
  const leg = () => trip.legs[legIx];
  const cityName = code => { for (const l of trip.legs) { if (l.origin === code) return l.o[0]; if (l.destination === code) return l.d[0]; } return code; };
  const layout = () => AIRCRAFT[type].cabins[cabin].layout;

  // ---------- choices ----------
  let expanded=false, savedSeats=[];
  function recommend() { return chooseSeat(leg(),type,cabin,null,airline); }
  const current=()=>scoreSeat(leg(),type,cabin,chosen.row,chosen.letter,airline);
  function bestSide(){return leg().light.events.find(e=>e.visible)?.side||leg().light.daySide}
  function pickLeg(i) {
    legIx=i; carriers=airlinesFor(leg());
    if(!carriers.includes(airline))airline=carriers[0]||null;
    cities=cityViews({legs:[leg()]});
    leg().light ||= {...seat,events:seat.events.filter(e=>e.leg===legIx),cities};
    pickAirline(airline);
  }
  function fleetFor(a){return fleetOptions(leg(),a)}
  function pickAirline(a) {
    airline=a; expanded=false;
    type=fleetFor(a)[0];
    if(!AIRCRAFT[type].cabins[cabin])cabin='Y';
  }

  // ---------- stage ----------
  let canRender;
  const support3d=()=>canRender??=webglOK();
  const upper=code=>onUpper(type,code,airline);
  const deckButton=$('.sp-level'),hint=$('.sp-hint');
  const crossButton=$('.sp-cross');
  function offerCross(side){
    crossButton.hidden=!side;
    crossButton.dataset.side=side==='left'?'right':'left';
    crossButton.textContent=side==='left'?'Right aisle →':'← Left aisle';
  }
  function cross(side){
    if(crossButton.hidden||!cab3d?.crossAisle(side))return;
    offerCross(side);
    hint.textContent=(side==='left'?'Left':'Right')+' aisle · Tap the floor to walk';
  }
  crossButton.onclick=()=>cross(crossButton.dataset.side);
  let visitingUpper=false;
  function walk(step){
    if(mode!=='cabin'||!cab3d)return;
    if(!step){
      offerCross();buildCabin();
      cab3d.focus(chosen.row,sideOf(chosen.letter,layout()));
      hint.textContent=CABIN[cabin]+' · Seat '+chosen.row+chosen.letter+' · Drag to look around';
    }else{
      const pos=cab3d.walk(step);
      if(!pos)return;
      if(type==='A388'&&pos.label==='Forward stairs'){
        deckButton.textContent=visitingUpper?'↓ Downstairs':'↑ Upstairs';
      }else deckButton.textContent=visitingUpper?'Main deck':'Upper deck';
      offerCross(pos.cross&&pos.side);
      const label=pos.label&&!pos.row?pos.label:pos.row?CABIN[pos.cabin]+' · Row '+pos.row:pos.from===pos.to?CABIN[pos.from]+' · Aisle':'Passage to '+CABIN[step<0?pos.from:pos.to];
      hint.textContent=label+(pos.atFront?' · Front of deck':pos.atBack?' · Back of deck':' · Tap the aisle to walk');
    }
  }
  const seatMapButton=$('.sp-show-map');
  seatMapButton.onclick=()=>$('.sp-cabin').scrollIntoView({block:'start',behavior:'instant'});
  const stage=$('.sp-stage');
  const restoreTools=()=>stage.classList.remove('looking');
  $('.sp-cabin3d').addEventListener('pointerdown',()=>stage.classList.add('looking'));
  for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,restoreTools);
  deckButton.onclick=()=>{
    stopWalk();offerCross();
    if(visitingUpper){
      hint.textContent='Descending to main deck';
      cab3d.stairsView(false,()=>{
        buildCabin('Y');cab3d.landing();
        hint.textContent='Main deck · Forward stairs';
      });
    }else{
      buildCabin('J');
      hint.textContent='Climbing to upper deck';
      cab3d.stairsView(true,()=>{hint.textContent='Upper deck · Forward stairs'});
    }
  };
  // One tap advances a row. Holding a direction keeps the camera moving.
  let repeat,lastKey=0;
  function stopWalk(){clearTimeout(repeat)}
  for(const b of root.querySelectorAll('[data-step]')){
    const step=+b.dataset.step;
    let held=false;
    b.onclick=e=>{if(!held||!e.detail)walk(step);held=false};
    if(!step)continue;
    b.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      stopWalk();held=false;b.setPointerCapture(e.pointerId);
      function advance(){
        if(mode!=='cabin'||root.hidden)return;
        held=true;walk(step);repeat=setTimeout(advance,325);
      }
      repeat=setTimeout(advance,390);
    };
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=stopWalk;
  }
  window.addEventListener('blur',stopWalk);
  root.ownerDocument.addEventListener('keydown',e=>{
    if(root.hidden||mode!=='cabin'||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,textarea,select,[role="slider"]'))return;
    const lateral={a:'left',A:'left',ArrowLeft:'left',d:'right',D:'right',ArrowRight:'right'};
    if(Object.hasOwn(lateral,e.key)&&!crossButton.hidden){e.preventDefault();cross(lateral[e.key]);return}
    const steps={ArrowUp:-1,w:-1,W:-1,ArrowDown:1,s:1,S:1,Home:0};
    if(Object.hasOwn(steps,e.key)){
      e.preventDefault();
      if(e.repeat&&performance.now()-lastKey<290)return;
      lastKey=performance.now();walk(steps[e.key]);
    }
  });
  function setMode(m) {
    stopWalk();offerCross();restoreTools();seatMapButton.hidden=m!=='cabin';
    $('.sp-walk').hidden=m!=='cabin'||!support3d();
    $('.sp-hint').textContent='Drag to look around · Choose a window';
    mode = m;
    const loc=new URL(location.href);
    loc.searchParams.set('view',mode);
    history.replaceState(null,'',loc);

    root.dataset.mode = m;
    for (const b of root.querySelectorAll('.sp-tabs button')) b.setAttribute('aria-checked', String(b.dataset.mode === m));
    $('.sp-profile').hidden = $('.sp-credit').hidden = $('.sp-enter').hidden = m !== 'aircraft';
    $('.sp-cabin3d').hidden = m === 'aircraft'; $('.sp-hint').hidden = m !== 'cabin';
    $('.sp-windowview').hidden = m !== 'window';
    if (m !== 'window') { playing = false; root.classList.remove('playing'); }
    if (m === 'aircraft') { cab3d?.stop(); return; }
    if (m === 'window') { cab3d?.stop();$('.sp-cabin3d').hidden=true;paint();return; }
    if (!cab3d && !support3d()){
      $('.sp-cabin3d').hidden=true;
      if(m==='cabin'){
        $('.sp-hint').textContent='Cabin 3D needs hardware acceleration. Try Window view in 2D.';
        return;
      }
    }
    if (!cab3d && canRender) {
      try {
        cab3d = cabin3d($('.sp-cabin3d'), {onWindow: d => openWindow(d),onStep:walk});
        cab3d.setWindow({shade: shadeF, tint});
      } catch {
        canRender=false;cab3d=null;
        $('.sp-walk').hidden=$('.sp-cabin3d').hidden=true;
        $('.sp-hint').textContent='3D is unavailable. Try Window view in 2D.';
        return;
      }
    }
    buildCabin(); cab3d?.start();
    if (m === 'cabin') cab3d?.focus(chosen.row, sideOf(chosen.letter, layout()));
    paint();
  }
  root.querySelectorAll('.sp-tabs button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
  $('.sp-enter').onclick = () => setMode('cabin');
  $('.sp-look').onclick = () => { showStage(); setMode('window'); };
  function showStage() { const st = $('.sp-stage'), top = st.offsetTop - $('.sp-head').offsetHeight - 12; if (root.scrollTop > top) root.scrollTo({top: Math.max(0, top), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'}); }
  $('.sp-wclose').onclick = () => setMode('cabin');
  let built = '';
  function buildCabin(code=cabin) {
    if (!cab3d) return;
    const t=AIRCRAFT[type],side=sideOf(chosen.letter,layout());
    visitingUpper=upper(code);
    deckButton.hidden=!Object.keys(t.cabins).some(upper);
    deckButton.textContent=visitingUpper?'Main deck':'Upper deck';
    const key=[type,visitingUpper,airline].join('/');
    if(key===built)return;
    const sections=Object.entries(t.cabins).filter(([id])=>upper(id)===visitingUpper)
      .map(([id,c])=>({body:t.body,cabin:id,rows:c.rows,letters:seatsOf(c.layout),stations:placement(type,id,airline)}));
    cab3d.build({type,pitchW:pitchFor(type),windows:windowStations(type,visitingUpper?'J':code),doors:doorStations(type,visitingUpper),plan:deckPlan(type,visitingUpper,airline),upper:visitingUpper,sections,body:t.body,cabin:code,
      seat:airline?AIRLINES[airline].seat:'#2e3a52',side});
    built=key;
    cab3d.focus(code===cabin?chosen.row:t.cabins[code].rows[0],side,false);
  }
  function openWindow(d) {
    cabin=d.cabin;
    const c = AIRCRAFT[type].cabins[cabin], [l, r] = windowLetters(c.layout);
    chosen = {row: d.row, letter: d.side === 'right' ? r : l};
    renderCabin(); setMode('window');
  }
  let drawn = '';
  function renderProfile() {
    const key = airline + '.' + type;
    if (key === drawn) return;
    drawn = key;
    const name = airline ? AIRLINES[airline].name : '', box = $('.sp-profile');
    box.classList.remove('ready'); box.innerHTML = profileSVG(type, airline, name);
    requestAnimationFrame(() => box.classList.add('ready'));
    const cr = $('.sp-credit'), b = document.createElement('b'); cr.replaceChildren(b, document.createTextNode(''));
    b.textContent = airline ? name : AIRCRAFT[type].name;
    cr.lastChild.textContent = airline ? AIRCRAFT[type].name + ' · based on airport planning dimensions · illustrative livery' : 'No mainline jet operator on this route in our list';
    const ref=document.createElement('a');
    ref.textContent='Flight deck ↗';ref.href='./aircraft.html?type='+type;
    ref.target='_blank';ref.rel='noopener';cr.append(ref);
  }

  // ---------- cards ----------
  function option(label, sub, on, click) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'option'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(on));
    b.innerHTML = '<span></span><span></span>'; b.firstChild.textContent = label; b.lastChild.textContent = sub; b.onclick = click; return b;
  }
  function renderAircraft() {
    const t = AIRCRAFT[type];
    const al = $('.sp-airlines'); al.replaceChildren();
    for (const k of carriers) al.append(option(AIRLINES[k].name, leg().flights?.[k] ? 'BTS history' : 'Directory · Dec 2026', k === airline, () => { pickAirline(k); chosen = recommend(); renderAll(); }));
    if (!carriers.length) al.textContent = 'No mainline jet operator in our data for this leg.';
    const types = $('.sp-types'); types.replaceChildren();
    const all=fleetFor(airline);
    const shown=expanded?all:[...new Set([type,...all])].slice(0,2);
    for (const k of shown) {
      const h=leg().flights?.[airline], n=h?.[3].find(x=>x[0]===k)?.[1];
      types.append(option(AIRCRAFT[k].short,n?Math.round(n/h[2]*100)+'% · BTS':'Sample', k===type,()=>{
        type=k; if(!AIRCRAFT[type].cabins[cabin])cabin='Y'; chosen=recommend(); renderAll();
      }));
    }
    if(all.length>2){
      const more=option(expanded?'Show fewer':'More aircraft','Simulation',false,()=>{expanded=!expanded;renderAircraft()});
      more.removeAttribute('role');more.removeAttribute('aria-checked');types.append(more);
    }
    const seats = Object.values(t.cabins).reduce((n, c) => n + (c.rows[1] - c.rows[0] + 1) * seatsOf(c.layout).join('').length, 0);
    $('.sp-specs').innerHTML = [['Type', t.name], ['Length', t.length + ' m'], ['Wingspan', t.span + ' m'], ['Range', '~' + t.range.toLocaleString('en-US') + ' km'], ['Engines', t.engines], ['Seats here', seats + ' in ' + Object.keys(t.cabins).length + ' cabins']]
      .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('.sp-typical').textContent=evidence(leg(),airline,type)+' Typical layout. Confirm the aircraft and seat with the airline.';
    renderProfile(); renderPort();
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
    $('.layout-notes').innerHTML=layoutNotes(type,airline);
    const map = $('.sp-map'); map.replaceChildren(); map.dataset.cabin = cabin;
    const head = document.createElement('div'); head.className = 'sp-seatrow sp-colhead';
    head.innerHTML = '<span class="sp-rn"></span>' + groups.map(g => '<span class="sp-group">' + [...g].map(l => `<span class="sp-col">${l}</span>`).join('') + '</span>').join('<span class="sp-aisle"></span>') + '<span class="sp-rn"></span>';
    map.append(head);
    const cs = $('.sp-cityside'); cs.replaceChildren();
    for (const v of cities) { const s = document.createElement('p'); s.className = 'sp-sunside city ' + v.side; s.textContent = (v.kind === 'takeoff' ? '▲ Takeoff · ' : '▼ Landing · ') + cityName(v.code) + ' on the ' + v.side; cs.append(s); }
    const first=leg().light.events.find(e=>e.visible);
    if (side) { const s = document.createElement('p'); s.className = 'sp-sunside ' + side; s.textContent = (first ? (first.kind === 'sunrise' ? '☀︎ Sunrise' : '☾ Sunset') : '☀︎ Sun') + ' on the ' + side; map.append(s); }
    if (upper(cabin)) { const s = document.createElement('p'); s.className = 'sp-deck'; s.textContent = 'Upper deck'; map.append(s); }
    const positions=placement(type,cabin,airline);
    // galleys, lavatories, bars, stairs and doors between the rows, from the same cabin layout as the 3D cabin
    const NAMES={spa:'Shower Spa',lav:'Lavatory',galley:'Galley',bar:'Bar',stairs:'Stairs',closet:'Closets'};
    const marks=new Map(monumentsBetween(type,cabin,airline).map(m=>[m.after,m]));
    const mark=m=>{
      const d=document.createElement('div');d.className='sp-mon';d.setAttribute('role','presentation');
      if(m.door){const label=document.createElement('small');label.textContent='‹  Door                                      Door  ›';d.append(label)}
      for(const zone of m.zones){
        const band=document.createElement('div');band.className='zone';
        for(const [k,pos,access,facing] of zone){
          const box=document.createElement('span');box.className=k;
          box.style.gridColumn=({L:'1',C:'2',R:'3',ALL:'1 / -1'})[pos];
          box.textContent=(access==='accessible'?'♿ ':'')+NAMES[k];
          if(facing)box.title='Estimated entrance from '+facing;
          band.append(box);
        }
        d.append(band);
      }
      return d;
    };
    if(marks.has(c.rows[0]-1))map.append(mark(marks.get(c.rows[0]-1)));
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
          const ws = l === lw ? 'left' : l === rw ? 'right' : null;
          const id = r + l;
          if (!ws) { const s = document.createElement('span'); s.className = 'sp-seat off ' + cabin; s.textContent = l; s.setAttribute('aria-hidden', 'true'); grp.append(s); continue; }
          const b = document.createElement('button'); b.type = 'button'; b.className = 'sp-seat win ' + cabin; b.setAttribute('role', 'gridcell');
          if (ws === side) b.classList.add('sun');
          if (cities.some(v => v.side === ws)) b.classList.add('city');
          b.textContent = l; b.title = id + ' · ' + ws + ' window' + (wing ? ' · over the wing' : '');
          b.setAttribute('aria-label', 'Seat ' + b.title);
          b.setAttribute('aria-selected', String(chosen.row === r && chosen.letter === l));
          b.onkeydown = ev => {
            const keys={ArrowUp:-2,ArrowDown:2,ArrowLeft:ws==='right'?-1:0,ArrowRight:ws==='left'?1:0};
            if(!(ev.key in keys))return;
            ev.preventDefault();
            const cells=Array.from(map.querySelectorAll('button.win'));
            cells[cells.indexOf(b)+keys[ev.key]]?.focus();
          };
          b.onclick = () => {
            chosen = {row: r, letter: l}; renderCabin(); showStage();
            if (mode === 'aircraft') setMode('cabin');
            else if (mode === 'cabin') {buildCabin();walk(0)}
            paint();
          };
          grp.append(b);
        }
        row.append(grp);
      });
      row.append(rn());
      const pos=positions[r-c.rows[0]];
      row.style.setProperty('--align',Math.max(.18,pos.align));
      row.style.setProperty('--off',Math.round(pos.delta*30)+'px');
      const prev=positions[r-c.rows[0]-1];
      if(prev&&pos.x-prev.x>pos.pitch+.05&&!marks.has(r-1))row.style.marginTop=Math.min(55,Math.round((pos.x-prev.x-pos.pitch)*32))+'px';
      map.append(row);
      if(marks.has(r))map.append(mark(marks.get(r)));
    }
    const sel = map.querySelector('[aria-selected=true]');
    if (sel) { map.style.scrollBehavior = 'auto'; map.scrollTop = Math.max(0, sel.offsetTop - map.clientHeight / 2); map.style.scrollBehavior = ''; }
    renderTip();
  }
  // One clear answer: why this window, in plain words
  function renderTip() {
    const c = AIRCRAFT[type].cabins[cabin], ws = sideOf(chosen.letter, c.layout) || 'left', wing = chosen.row >= AIRCRAFT[type].wing[0] && chosen.row <= AIRCRAFT[type].wing[1];
    $('.sp-plan').innerHTML=sectionPlan(type,cabin,chosen);
    const best=recommend(), pick=current(), label=x=>x.row+x.letter;
    const isBest=label(pick)===label(best);
    $('.sp-tip-icon').textContent='◎';
    $('.sp-tip-text b').textContent=(isBest?'Best seat · ':'Your seat · ')+label(pick)+' · '+ws+' window';
    $('.sp-tip-text span').textContent=[pick.reason==='city view'?cityName(pick.city.code)+' on '+ws:pick.reason,wing?'over wing':'clear of wing',pick.offset+' cm window offset est.',pick.score+'/100'].join(' · ');
    const key=[legIx,airline,type,cabin].join('/');
    savedSeats=savedSeats.filter(x=>x.key===key);
    const box=$('.sp-compare'); box.replaceChildren();
    const action=(txt,fn)=>{const b=document.createElement('button'); b.textContent=txt;b.onclick=fn;box.append(b);return b};
    const go=x=>{chosen=x;renderCabin();if(mode==='cabin')walk(0);paint()};
    if(!isBest)action('Best · '+label(best),()=>go(best));
    const saved=savedSeats.find(x=>label(x)===label(pick));
    const add=action((saved?'Remove ':'Compare ')+label(pick),()=>{
      if(saved)savedSeats.splice(savedSeats.indexOf(saved),1);
      else if(savedSeats.length<3)savedSeats.push({...pick,key});
      renderTip();
    });
    add.disabled=!saved&&savedSeats.length>=3;
    for(const x of savedSeats) action(label(x)+' · '+x.score+' pts · '+x.offset+' cm · '+(x.wing?'wing':x.reason),()=>go(x));
    const how=document.createElement('details');
    how.innerHTML='<summary>Window score · est.</summary>View preference 45, clear of wing 25, estimated window alignment 20 and distance from cabin ends 10. Brighter side marks mean closer alignment. Typical row spacing and window positions vary by operator. Choose up to three seats to compare.';
    box.append(how);
  }

  // ---------- time ----------
  const start = () => leg().departure, end = () => leg().arrival;
  function moments() {
    const box = $('.sp-moments'); box.replaceChildren();
    const L = leg(), span = end() - start(), list = [];
    const tk = cities.find(v => v.kind === 'takeoff'), ld = cities.find(v => v.kind === 'landing');
    list.push([tk ? 'Takeoff · ' + cityName(tk.code) : 'Takeoff', tk ? tk.time : start() + 3 * 60000]);
    for (const ev of seat.events) if (ev.mid > start() && ev.mid < end()) list.push([ev.kind === 'sunrise' ? 'Sunrise' : 'Sunset', ev.mid]);
    list.push(['Mid-flight', start() + span / 2], [ld ? 'Landing · ' + cityName(ld.code) : 'Landing', ld ? ld.time : end() - 4 * 60000]);
    list.sort((a, b) => a[1] - b[1]);
    for (const [label, tm] of list) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip metal'; b.textContent = label;
      b.onclick = () => { playing = false; root.classList.remove('playing'); setTime(tm); };
      box.append(b);
    }
  }
  function setTime(tm) { time = Math.max(start(), Math.min(end(), tm)); $('.sp-time').value = Math.round((time - start()) / (end() - start()) * 1000); paint(); }
  $('.sp-time').oninput = e => { playing = false; root.classList.remove('playing'); time = start() + e.target.value / 1000 * (end() - start()); paint(); };
  $('.sp-play').onclick = () => {
    playing = !playing; root.classList.toggle('playing', playing);
    if (playing && time >= end() - 60000) time = start();
    let last = performance.now();
    const step = now => {
      if (!playing) return;
      time += (now - last) * 1200; last = now; // 20 minutes per second
      if (time >= end()) { time = end(); playing = false; root.classList.remove('playing'); }
      setTime(time); if (playing) raf = requestAnimationFrame(step);
    };
    if (playing) raf = requestAnimationFrame(step);
  };

  if(root.isConnected)document.addEventListener('visibilitychange',()=>{
    if(root.hidden)return;
    if(document.hidden){playing=false;root.classList.remove('playing');cab3d?.stop();cancelAnimationFrame(raf)}
    else if(mode==='cabin'){cab3d?.start();paint()}
    else if(mode==='window')paint();
  });
  let painting = false, again = false;
  async function paint() {
    if (painting) { again = true; return; }
    painting = true;
    const t = AIRCRAFT[type], c = t.cabins[cabin], ws = sideOf(chosen.letter, c.layout) || 'left', wing = chosen.row >= t.wing[0] && chosen.row <= t.wing[1];
    const st = stateAt(trip, time);
    const update = () => { if (!playing && !root.hidden && !document.hidden && mode!=='aircraft') paint(); };
    if (mode === 'window') {
      const md = cabinMood({sunAlt: st.sun.alt, ground: st.ground, alt: st.alt}), port = $('.sp-port');
      port.style.setProperty('--day', smooth(-6, 10, st.sun.alt).toFixed(3)); port.style.setProperty('--wash', md.wash); port.style.setProperty('--cabin', md.hemi.toFixed(2));
      if (win3d === undefined) { try { win3d = support3d() ? windowView(view3) : null; } catch (e) { console.warn(e); win3d = null; } }
      view.hidden = !!win3d; view3.hidden = !win3d;
      if (win3d) try { await win3d.draw(st, ws, {wing, type, airline, hfov, fast: playing, onUpdate: update, cities: cities.filter(v => CITY[v.code]).map(v => ({code: v.code, lon: CITY[v.code][0] * RAD, lat: CITY[v.code][1] * RAD}))}); } catch(e){win3d=null;view.hidden=false;view3.hidden=true;}
      if(!win3d) await paintWindow(view, st, ws, {wing, hfov, fast: playing, onUpdate: update, aspect: frame?.aspect});
    }
    else if (mode === 'cabin') { const buf = await paintWindow(null, st, ws, {fast: true, onUpdate: update}); cab3d?.setViewCanvas(buf); cab3d?.setLight({sunAlt: st.sun.alt, sunRel: ((st.sun.az - st.heading + 540) % 360) - 180, side: ws, ground: st.ground, alt: st.alt}); }
    const clock = clockParts(new Date(time), leg().o[3]).time + ' ' + leg().origin + ' · ' + clockParts(new Date(time), leg().d[3]).time + ' ' + leg().destination;
    $('.sp-clock').textContent = fmtDur(Math.round((time - start()) / 60000));
    const normal = st.heading + (ws === 'right' ? 90 : -90), rel = ((st.sun.az - normal + 540) % 360) - 180;
    const toward = Math.abs(rel) <= 30 ? 'straight out of this window' : Math.abs(rel) >= 120 ? 'on the other side of the aircraft'
      : ((ws === 'right' ? rel < 0 : rel > 0) ? 'ahead' : 'behind') + ' on this side';
    const sunText = st.sun.alt > 6 ? 'Sun ' + Math.round(st.sun.alt) + '° up, ' + toward
      : st.sun.alt > -6 ? (st.sun.alt >= 0 ? 'Sun just above the horizon, ' : 'Sun just below the horizon, ') + toward
      : 'Night' + (st.moon && st.moon.alt > 0 ? ' · moon ' + Math.round(st.moon.fraction * 100) + '% lit' : '');
    const near = cities.map(v => ({v, d: hav({lon: st.lon, lat: st.lat}, {lon: CITY[v.code][0] * RAD, lat: CITY[v.code][1] * RAD})})).filter(o => o.d < 60).sort((a, b) => a.d - b.d)[0];
    const height = st.ground ? '' : (st.alt >= 9 ? 'Cruising at ' + (Math.round(st.alt * 3.281) * 1000).toLocaleString('en-US') + ' ft' : 'About ' + Math.round(st.alt * 1000 / 50) * 50 + ' m up');
    const cityText = near && !st.ground ? cityName(near.v.code) + ' centre ' + Math.round(near.d) + ' km, ' + (((bearing({lon: st.lon, lat: st.lat}, {lon: CITY[near.v.code][0] * RAD, lat: CITY[near.v.code][1] * RAD}) - st.heading + 540) % 360) - 180 >= 0 ? 'right' : 'left') + ' side' : '';
    const where = st.waiting ? 'On the ground at ' + trip.codes[st.leg + 1] : st.t <= 0 ? 'At the gate' : st.t >= 1 ? 'Landed' : null;
    $('.sp-caption').innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'Seat ' + chosen.row + chosen.letter + ' · ' + CABIN[cabin] + ' · ' + ws[0].toUpperCase() + ws.slice(1) + ' window' + (wing ? ' · over the wing' : '');
    const s = document.createElement('span'); s.textContent = [where, height, cityText, clock, sunText].filter(Boolean).join(' · ') + '.';
    $('.sp-caption').append(b, s);
    if(root.hidden){painting=false;return}
    const url = new URL(location.href); url.searchParams.set('leg',legIx); url.searchParams.set('seat', [legIx, airline || '-', type].join('.') + '-' + cabin + '-' + chosen.row + chosen.letter); history.replaceState(null, '', url);
    painting = false;
    if (again) { again = false; paint(); }
  }
  function renderLegs() {
    const box = $('.sp-legs'); box.replaceChildren(); box.hidden = trip.legs.length < 2;
    trip.legs.forEach((l, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === legIx));
      b.textContent = l.origin + ' → ' + l.destination;
      b.onclick = () => { pickLeg(i); chosen = recommend(); built = ''; renderAll(); setTime(start() + (end() - start()) / 2); if (mode !== 'aircraft') setMode(mode === 'window' ? 'cabin' : mode); };
      box.append(b);
    });
    const tt = $('.sp-title'), ar = document.createElement('span'); ar.className = 'arr'; ar.textContent = '→';
    tt.replaceChildren(document.createTextNode(leg().origin), ar, document.createTextNode(leg().destination));
    $('.sp-sub').textContent = fmtDur(leg().minutes) + ' est. · ' + Math.round(leg().km).toLocaleString('en-US') + ' km' + (trip.legs.length > 1 ? ' · flight ' + (legIx + 1) + ' of ' + trip.legs.length : '');
  }
  function renderAll() { renderLegs(); renderAircraft(); renderCabin(); moments(); if (mode === 'cabin') { offerCross();buildCabin(); cab3d?.focus(chosen.row, sideOf(chosen.letter, layout()), false);hint.textContent=CABIN[cabin]+' · Seat '+chosen.row+chosen.letter+' · Choose a window'; } paint(); }

  return {
    open(next, instant, saved) {
      trip = next.trip; savedSeats=[]; root.scrollTop=0; sun = next.sun; seat = next.seat; cabin = 'Y'; type = null; airline = null; built = '';
      const m = /^(\d)\.([A-Z0-9-]{1,3})\.(\w{4})-([FJY])-(\d+)([A-K])$/.exec(saved || '');
      pickLeg(m && trip.legs[+m[1]] ? +m[1] : 0);
      if (m && carriers.includes(m[2])) pickAirline(m[2]);
      if (m && fleetFor(airline).includes(m[3]) && AIRCRAFT[m[3]].cabins[m[4]]) { type = m[3]; cabin = m[4]; }
      chosen = recommend();
      const limits = AIRCRAFT[type].cabins[cabin].rows;
      if (m) {
        chosen.row = Math.min(limits[1], Math.max(limits[0], Number(m[5])));
        if (sideOf(m[6], layout())) chosen.letter = m[6];
      }
      const actual = [legIx, airline || '-', type].join('.') + '-' + cabin + '-' + chosen.row + chosen.letter;
      const notice = $('.sp-recovery');
      notice.hidden = !saved || actual === saved;
      notice.textContent = notice.hidden ? '' : 'That seat is not in this layout. Showing ' + chosen.row + chosen.letter + ' instead.';
      time = instant > start() && instant < end() ? instant : (cities.find(v => v.kind === 'takeoff')?.time ?? start() + (end() - start()) / 2);
      root.hidden = false; root.scrollTop=0; document.body.classList.add('seat-open');
      mode = 'aircraft'; setMode('aircraft');
      renderAll(); setTime(time);
      const back = $('.sp-back');
      const keyboard = document.activeElement !== document.body && document.activeElement?.matches(':focus-visible');
      back.classList.toggle('sp-autofocus', !keyboard);
      back.onblur = back.onkeydown = () => back.classList.remove('sp-autofocus');
      back.focus({preventScroll: true});
    },
    close() { stopWalk(); playing = false; cancelAnimationFrame(raf); cab3d?.stop(); root.hidden = true; document.body.classList.remove('seat-open');
      const url = new URL(location.href); url.searchParams.delete('seat'); history.replaceState(null, '', url); },
    get open_() { return !root.hidden; },
    back() { if (mode === 'window') { setMode('cabin'); return true; } if (mode === 'cabin') { setMode('aircraft'); return true; } return false; },
    resize() { if (!root.hidden) { cab3d?.resize(); paint(); } }
  };
}
