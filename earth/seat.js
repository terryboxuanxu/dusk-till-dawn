// Day 05 · Senses: Sight — choose a seat, then look out of its window.
// Aircraft and cabin layouts are generic, typical configurations: no free source says
// which aircraft flies a given flight, so the type is a suggestion the traveller can change.
import {sunVector, clockParts} from './solar.js';
import {tripState} from './route.js?v=metal1';

const RAD = Math.PI / 180, R = 6371, CRUISE = 11;

export const AIRCRAFT = {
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
export const LIVERIES = {
  titanium: {name: 'Titanium', body: ['#f1f3f5', '#c5cbd2'], line: '#cdb184', tail: ['#2b3039', '#12151b'], mark: '#e6cf9f', text: '#2a2f37'},
  midnight: {name: 'Midnight', body: ['#283044', '#0d1119'], line: '#e6cf9f', tail: ['#efdcb6', '#a8864f'], mark: '#151a24', text: '#e6cf9f'},
  dawn: {name: 'Dawn', body: ['#ffffff', '#d9dee4'], line: '#f08a5d', tail: ['#ffb36b', '#5b4bb7'], mark: '#fff4e2', text: '#3b3550'}
};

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
export function stateAt(trip, time) {
  const s = tripState(trip, time), leg = trip.legs[s.leg];
  const t = s.t, here = leg.at(t), heading = bearing(leg.at(Math.max(0, t - .004)), leg.at(Math.min(1, t + .004)));
  const f = frame(here.lon, here.lat), sv = sunVector(new Date(time));
  const sun = {alt: Math.asin(Math.max(-1, Math.min(1, dot(sv, f.up)))) / RAD, az: Math.atan2(dot(sv, f.east), dot(sv, f.north)) / RAD};
  let moon = null;
  if (globalThis.SunCalc) {
    const m = SunCalc.getMoonPosition(new Date(time), here.lat / RAD, here.lon / RAD);
    const ill = SunCalc.getMoonIllumination(new Date(time));
    moon = {alt: m.altitude / RAD, az: m.azimuth / RAD + 180, phase: ill.phase, fraction: ill.fraction};
  }
  const ground = s.waiting || t <= 0 || t >= 1;
  return {leg: s.leg, t, lon: here.lon, lat: here.lat, heading, sun, moon, ground, waiting: s.waiting};
}

// ---------- textures for the view below ----------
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
export async function paintWindow(canvas, st, side, opts = {}) {
  const img = await loadImagery().catch(() => null);
  const W = 150, H = 200, buf = paintWindow.buf || (paintWindow.buf = document.createElement('canvas'));
  buf.width = W; buf.height = H;
  const bx = buf.getContext('2d'), out = bx.createImageData(W, H), px = out.data;
  const look = st.heading + (side === 'right' ? 90 : -90);
  const hfov = 62, vfov = hfov * H / W, horizonY = H * .46, ppd = W / hfov;
  const dip = Math.acos(R / (R + (st.ground ? .05 : CRUISE))) / RAD;
  const sunRel = ((st.sun.az - look + 540) % 360) - 180;
  const sunUp = st.sun.alt;
  const {zen, hor, night} = skyAt(sunUp, 0);
  const light = smooth(-7, 9, sunUp), lamp = 1 - smooth(-10, 2, sunUp);
  const c1 = [0, 0, 0], c2 = [0, 0, 0], c3 = [0, 0, 0];
  const alt = st.ground ? .05 : CRUISE;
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
        sample(img, img.day, lo, la, c1); sample(img, img.night, lo, la, c2); sample(img, img.air, lo, la, c3);
        // ocean uses the same sea tint as the globe, plus glitter under the sun
        const sea = smooth(115, 242, c3[1]);
        if (sea > 0) { const tint = [7 + c3[2] * .13, 18 + c3[2] * .34, 32 + c3[2] * .53]; c1[0] += (tint[0] * 1.6 - c1[0]) * .72 * sea; c1[1] += (tint[1] * 1.6 - c1[1]) * .72 * sea; c1[2] += (tint[2] * 1.6 - c1[2]) * .72 * sea; }
        const shade = .32 + .68 * light;
        col = [c1[0] * shade * light + c2[0] * lamp, c1[1] * shade * light + c2[1] * lamp, c1[2] * shade * light + c2[2] * lamp];
        if (sea > 0 && sunUp > -1) {
          const glint = Math.exp(-(((az - sunRel) / 3.2) ** 2) - (((-elev) - Math.max(sunUp, .5)) / (8 + sunUp * .5)) ** 2) * sea * smooth(-1, 6, sunUp);
          col = mix3(col, [255, 240, 214], Math.min(1, glint * 1.1));
        }
        // clouds sit between us and the ground
        const cloud = smooth(40, 220, c3[0]) * .85;
        col = mix3(col, mix3([22, 26, 40], [236, 238, 242], light), cloud);
        // haze toward the horizon
        const haze = 1 - Math.exp(-d / 150);
        col = mix3(col, mix3(hor, [205, 220, 236], light * .4), haze * (.55 + .3 * light));
      } else col = hor;
      px[i] = col[0]; px[i + 1] = col[1]; px[i + 2] = col[2]; px[i + 3] = 255;
    }
  }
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
  x.fillStyle = liv?.line || '#cdb184';
  x.beginPath(); x.moveTo(w * .9, h * .605); x.lineTo(w * .97, h * .47); x.lineTo(w * 1.0, h * .48); x.lineTo(w * .99, h * .61); x.closePath(); x.fill();
  // navigation light
  x.fillStyle = side === 'left' ? 'rgba(255,70,70,.9)' : 'rgba(70,255,140,.9)';
  x.shadowColor = x.fillStyle; x.shadowBlur = 8 * (1 - light) + 2;
  x.beginPath(); x.arc(w * .955, h * .5, 2.2, 0, 7); x.fill();
  x.restore();
}

// ---------- aircraft profile in our own livery ----------
export function profileSVG(typeKey, liveryKey) {
  const t = AIRCRAFT[typeKey], L = LIVERIES[liveryKey];
  const narrow = t.body === 'narrow', dbl = t.body === 'double';
  const x0 = 26, x1 = narrow ? 470 : 560, top = dbl ? 64 : narrow ? 92 : 84, bot = 128, mid = (top + bot) / 2;
  const fus = `M${x0} ${mid + 6} C${x0} ${top + 8} ${x0 + 30} ${top} ${x0 + 70} ${top} L${x1 - 70} ${top} C${x1 - 30} ${top} ${x1 - 8} ${top + 10} ${x1 + 10} ${mid - 10} L${x1 + 22} ${mid - 6} C${x1 - 10} ${bot} ${x1 - 60} ${bot} ${x1 - 90} ${bot} L${x0 + 50} ${bot} C${x0 + 18} ${bot} ${x0} ${bot - 10} ${x0} ${mid + 6}Z`;
  const fin = `M${x1 - 92} ${top + 1} L${x1 - 30} ${top - (dbl ? 58 : 66)} L${x1 + 4} ${top - (dbl ? 58 : 66)} L${x1 + 4} ${top - (dbl ? 52 : 60)} L${x1 - 14} ${top + 4}Z`;
  const winY = top + (narrow ? 13 : 14), wins = [];
  for (let xw = x0 + 86; xw < x1 - 96; xw += narrow ? 9 : 8) wins.push(`<rect x="${xw}" y="${winY}" width="3.4" height="5" rx="1.6"/>`);
  if (dbl) for (let xw = x0 + 96; xw < x1 - 110; xw += 8) wins.push(`<rect x="${xw}" y="${winY + 26}" width="3.4" height="5" rx="1.6"/>`);
  const eng = narrow ? [[x0 + 170, bot + 8]] : [[x0 + 200, bot + 10]];
  const engines = eng.map(([ex, ey]) => `<rect x="${ex}" y="${ey}" width="${narrow ? 46 : 62}" height="${narrow ? 18 : 24}" rx="${narrow ? 9 : 12}" fill="url(#eng)"/><rect x="${ex - 2}" y="${ey + 2}" width="6" height="${narrow ? 14 : 20}" rx="3" fill="#0b0d11"/>`).join('');
  const markX = x1 - 40, markY = top - (dbl ? 26 : 30);
  return `<svg viewBox="0 0 ${x1 + 40} 170" role="img" aria-label="${t.name} in the ${L.name} livery">
  <defs>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.body[0]}"/><stop offset=".62" stop-color="${L.body[0]}"/><stop offset="1" stop-color="${L.body[1]}"/></linearGradient>
    <linearGradient id="tail" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${L.tail[0]}"/><stop offset="1" stop-color="${L.tail[1]}"/></linearGradient>
    <linearGradient id="eng" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dee4"/><stop offset="1" stop-color="#8e969f"/></linearGradient>
    <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="fus"><path d="${fus}"/></clipPath>
  </defs>
  <ellipse cx="${(x0 + x1) / 2}" cy="160" rx="${(x1 - x0) / 2}" ry="5" fill="#000" opacity=".35"/>
  <path d="${fin}" fill="url(#tail)"/>
  <g transform="translate(${markX} ${markY})"><path d="M-11 4 A11 11 0 0 1 11 4Z" fill="${L.mark}"/><rect x="-15" y="6" width="30" height="1.8" rx=".9" fill="${L.mark}"/><rect x="-11" y="9.4" width="22" height="1.5" rx=".75" fill="${L.mark}" opacity=".7"/></g>
  <path d="${fus}" fill="url(#body)"/>
  <g clip-path="url(#fus)">
    <path d="M${x0} ${bot - 16} L${x1 + 30} ${mid - 2} L${x1 + 30} ${mid + 4} L${x0} ${bot - 10}Z" fill="${L.line}"/>
    <path d="M${x0} ${bot - 7} L${x1 + 30} ${mid + 8} L${x1 + 30} ${mid + 9.5} L${x0} ${bot - 5.5}Z" fill="${L.line}" opacity=".55"/>
    <rect x="0" y="0" width="${x1 + 40}" height="${mid}" fill="url(#shine)"/>
  </g>
  <g fill="${liveryKey === 'midnight' ? '#9fb0c8' : '#1b2330'}" opacity=".85">${wins.join('')}</g>
  <path d="M${x0 + 14} ${top + 12} q8 -6 18 -5 l-2 7 q-9 0 -16 -2z" fill="#151b25" opacity=".9"/>
  <text x="${x0 + (narrow ? 120 : 150)}" y="${winY - 4 + (dbl ? 0 : 0)}" font-family="'Barlow Condensed','Arial Narrow',sans-serif" font-weight="600" font-size="${narrow ? 11 : 12}" letter-spacing="2.6" fill="${L.text}">DUSK TILL DAWN</text>
  <path d="M${x0 + 150} ${bot - 2} L${x0 + (narrow ? 250 : 290)} ${bot + 8} L${x0 + (narrow ? 236 : 270)} ${bot + 2}Z" fill="#7d858f" opacity=".9"/>
  ${engines}
  <text x="${x1 - 120}" y="${bot - 20}" font-family="var(--font),sans-serif" font-size="6" fill="${L.text}" opacity=".7">DTD-${typeKey}</text>
</svg>`;
}

// ---------- the page ----------
export function seatPage(root, {fmtDur, onClose}) {
  let trip, sun, seat, type, cabin, chosen, livery = 'titanium', time, playing = false, raf = 0;
  const $ = s => root.querySelector(s);
  root.innerHTML = `
  <header class="sp-head">
    <button class="round metal sp-back" aria-label="Back to the trip"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <div><p class="eyebrow">Choose your seat</p><h2 class="sp-title"></h2><p class="sp-sub"></p></div>
  </header>
  <div class="sp-grid">
    <section class="sp-card glass sp-aircraft" aria-label="Aircraft">
      <div class="sp-livery"></div>
      <div class="sp-types" role="radiogroup" aria-label="Aircraft type"></div>
      <dl class="sp-specs"></dl>
      <p class="note sp-typical"></p>
      <div class="sp-row"><span class="sp-label">Livery</span><div class="segmented sp-liveries" role="radiogroup" aria-label="Livery"></div></div>
    </section>
    <section class="sp-card glass sp-cabin" aria-label="Seat map">
      <div class="segmented sp-cabins" role="radiogroup" aria-label="Cabin"></div>
      <div class="sp-legend"><span><i class="lg win"></i>Window</span><span><i class="lg sun"></i>Sunrise / sunset side</span><span><i class="lg wingk"></i>Over the wing</span></div>
      <div class="sp-map" role="grid" aria-label="Seats"></div>
    </section>
    <section class="sp-card glass sp-window" aria-label="Window view">
      <div class="sp-port"><canvas class="sp-view" aria-hidden="true"></canvas><div class="sp-blind"></div></div>
      <p class="sp-caption" aria-live="polite"></p>
      <div class="sp-moments"></div>
      <div class="sp-scrub"><button class="play metal sp-play" aria-label="Play the flight"><svg class="i-play" viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.2v11.6a.6.6 0 0 0 .9.5l9-5.8a.6.6 0 0 0 0-1L7.4 3.7a.6.6 0 0 0-.9.5Z"/></svg><svg class="i-pause" viewBox="0 0 20 20" aria-hidden="true"><rect x="5.5" y="4" width="3" height="12" rx="1"/><rect x="11.5" y="4" width="3" height="12" rx="1"/></svg></button><input type="range" class="sp-time" min="0" max="1000" step="1" aria-label="Time in the flight"><span class="sp-clock"></span></div>
      <p class="note">Imagery: NASA Blue Marble and Black Marble, with cloud cover from a single snapshot. The sun and moon are placed for this route and time; real routing, weather and aircraft change what you see. Aircraft and layouts are typical, not the operating airline’s.</p>
    </section>
  </div>`;
  $('.sp-back').onclick = () => onClose();
  const view = $('.sp-view');

  function recommend() {
    const ev = seat.events[0];
    const side = ev?.side || seat.daySide || 'left';
    const c = AIRCRAFT[type].cabins[cabin], [l, r] = windowLetters(c.layout), w = AIRCRAFT[type].wing;
    let row = Math.round((c.rows[0] + c.rows[1]) / 2);
    if (row >= w[0] && row <= w[1]) row = Math.max(c.rows[0], w[0] - 3);
    return {row, letter: side === 'right' ? r : l};
  }
  function bestSide() { return seat.events[0]?.side || (seat.dayShare > .08 ? seat.daySide : null); }

  function renderAircraft() {
    const t = AIRCRAFT[type];
    $('.sp-livery').innerHTML = profileSVG(type, livery);
    const types = $('.sp-types'); types.replaceChildren();
    const maxLeg = Math.max(...trip.legs.map(l => l.km)), suggested = suggestType(trip);
    for (const [k, a] of Object.entries(AIRCRAFT)) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'option'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(k === type));
      b.innerHTML = '<span></span><span></span>';
      b.firstChild.textContent = a.short; b.lastChild.textContent = k === suggested ? 'Typical' : maxLeg > a.range ? 'Out of range' : Object.keys(a.cabins).map(c => c).join(' · ');
      if (maxLeg > a.range) b.classList.add('warn');
      b.onclick = () => { type = k; if (!AIRCRAFT[type].cabins[cabin]) cabin = 'Y'; chosen = recommend(); renderAll(); };
      types.append(b);
    }
    const seats = Object.values(t.cabins).reduce((n, c) => n + (c.rows[1] - c.rows[0] + 1) * seatsOf(c.layout).join('').length, 0);
    $('.sp-specs').innerHTML = [['Type', t.name], ['Length', t.length + ' m'], ['Wingspan', t.span + ' m'], ['Range', '~' + t.range.toLocaleString('en-US') + ' km'], ['Engines', t.engines], ['Seats here', seats + ' in ' + Object.keys(t.cabins).length + ' cabins']]
      .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('.sp-typical').textContent = (type === suggested ? 'Typical for a ' : 'You picked this type. A typical choice for a ') + Math.round(maxLeg).toLocaleString('en-US') + ' km flight is the ' + AIRCRAFT[suggested].short + '. The aircraft that actually operates depends on the airline and day.'
      + (maxLeg > t.range ? ' This route is longer than this type’s typical range.' : '');
    const lv = $('.sp-liveries'); lv.replaceChildren();
    for (const [k, v] of Object.entries(LIVERIES)) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = v.name; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(k === livery));
      b.onclick = () => { livery = k; renderAircraft(); paint(); };
      lv.append(b);
    }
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
    const list = [['Takeoff', trip.departure + Math.min(span * .03, 20 * 60000)]];
    for (const ev of seat.events) list.push([ev.kind === 'sunrise' ? 'Sunrise' : 'Sunset', ev.mid]);
    list.push(['Mid-flight', trip.departure + span / 2], ['Landing', trip.arrival - Math.min(span * .03, 15 * 60000)]);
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
    await paintWindow(view, st, lookSide, {wing, livery: LIVERIES[livery]});
    const clock = clockParts(new Date(time), trip.o[3]).time + ' ' + trip.origin + ' · ' + clockParts(new Date(time), trip.d[3]).time + ' ' + trip.destination;
    $('.sp-clock').textContent = fmtDur(Math.round((time - trip.departure) / 60000));
    const normal = st.heading + (lookSide === 'right' ? 90 : -90), rel = ((st.sun.az - normal + 540) % 360) - 180;
    const toward = Math.abs(rel) <= 30 ? 'straight out of this window' : Math.abs(rel) >= 120 ? 'on the other side of the aircraft'
      : ((lookSide === 'right' ? rel < 0 : rel > 0) ? 'ahead' : 'behind') + ' on this side';
    const sunText = st.sun.alt > 6 ? 'Sun ' + Math.round(st.sun.alt) + '° up, ' + toward
      : st.sun.alt > -6 ? (st.sun.alt >= 0 ? 'Sun just above the horizon, ' : 'Sun just below the horizon, ') + toward
      : 'Night' + (st.moon && st.moon.alt > 0 ? ' · moon ' + Math.round(st.moon.fraction * 100) + '% lit' : '');
    const where = st.waiting ? 'On the ground at ' + trip.codes[st.leg + 1] : st.t <= 0 ? 'At the gate' : st.t >= 1 ? 'Landed' : null;
    $('.sp-caption').innerHTML = '';
    const b = document.createElement('b'); b.textContent = 'Seat ' + chosen.row + chosen.letter + ' · ' + CABIN[cabin] + ' · ' + (ws ? ws[0].toUpperCase() + ws.slice(1) + ' window' : 'Aisle or middle — view across the row') + (wing ? ' · over the wing' : '');
    const s = document.createElement('span'); s.textContent = (where ? where + ' · ' : '') + clock + ' · ' + sunText + '.';
    $('.sp-caption').append(b, s);
    const url = new URL(location.href); url.searchParams.set('seat', type + '-' + cabin + '-' + chosen.row + chosen.letter); history.replaceState(null, '', url);
    painting = false;
    if (again) { again = false; paint(); }
  }
  function renderAll() { renderAircraft(); renderCabin(); moments(); paint(); }

  return {
    open(next, instant, saved) {
      trip = next.trip; sun = next.sun; seat = next.seat;
      type = suggestType(trip); cabin = 'Y';
      const m = /^(\w{4})-([FJY])-(\d+)([A-K])$/.exec(saved || '');
      if (m && AIRCRAFT[m[1]]?.cabins[m[2]]) { type = m[1]; cabin = m[2]; chosen = {row: +m[3], letter: m[4]}; } else chosen = recommend();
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
