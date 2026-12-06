// A single flight on the Earth globe: airport search, great-circle path, aircraft
// position tied to the Earth clock. Flat projections stay in ../flight/ (Unfold).
import {nonstop} from '../flight/nonstop.js';
import {rankedAirports} from '../flight/airport-catalog.js';
import {airports as legacy, schedules} from '../flight/routes.js';
import {clockParts, sunVector} from './solar.js';

const RAD = Math.PI / 180, R_EARTH = 6371.0088;
export const airports = {...rankedAirports, SYD: [...legacy.SYD, 'Sydney Airport']};
const entries = Object.entries(airports);
const normalize = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export function matches(query) {
  const q = normalize(query);
  return entries.filter(([code, [city, , , , name]]) => normalize([code, city, name].join(' ')).includes(q))
    .sort(([a], [b]) => Number(b.toLowerCase() === q) - Number(a.toLowerCase() === q));
}
export const hasNonstop = (a, b) => !!nonstop[a]?.includes(b);
export function parseFlight(text) {
  const [a, b] = (text || '').toUpperCase().split('-');
  return a && b && a !== b && airports[a] && airports[b] && hasNonstop(a, b) ? [a, b] : null;
}

const vec = (lon, lat) => [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];

export function makeRoute(origin, destination, departure) {
  const [o, d] = [airports[origin], airports[destination]];
  const A = vec(o[1] * RAD, o[2] * RAD), B = vec(d[1] * RAD, d[2] * RAD);
  const angle = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
  const km = angle * R_EARTH;
  const minutes = schedules[origin + '-' + destination] ?? Math.round(km / 850 * 60 + 30);
  const at = t => {
    const s = Math.sin(angle), a = Math.sin((1 - t) * angle) / s, b = Math.sin(t * angle) / s;
    const v = [A[0] * a + B[0] * b, A[1] * a + B[1] * b, A[2] * a + B[2] * b];
    return {lon: Math.atan2(v[2], v[0]), lat: Math.asin(Math.max(-1, Math.min(1, v[1])))};
  };
  const mid = at(0.5);
  return {origin, destination, o, d, km, minutes, at, departure, arrival: departure + minutes * 60000,
    mid: {lon: mid.lon / RAD, lat: mid.lat / RAD}, samples: Array.from({length: 161}, (_, i) => at(i / 160))};
}

export function progressAt(route, instant) {
  return Math.max(0, Math.min(1, (instant - route.departure) / (route.arrival - route.departure)));
}

export function localStamp(instant, zone) {
  const d = new Date(instant);
  const date = new Intl.DateTimeFormat('en-US', {timeZone: zone, month: 'short', day: 'numeric'}).format(d);
  const c = clockParts(d, zone);
  return date + ' · ' + c.time + ' ' + c.abbreviation;
}

function project(v, lon, lat) {
  const sc = Math.sin(v.cy), cc = Math.cos(v.cy), sl = Math.sin(lat), cl = Math.cos(lat);
  const dl = lon - v.cx, cd = Math.cos(dl);
  return {
    x: v.w / 2 + cl * Math.sin(dl) * v.radius,
    y: v.h * (0.5 - 0.012 * v.progress) - (cc * sl - sc * cl * cd) * v.radius,
    depth: sc * sl + cc * cl * cd
  };
}

const FONT = '600 11.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI Variable", "Helvetica Neue", sans-serif';
function pill(ctx, x, y, text, warm) {
  ctx.font = FONT; ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 14, h = 20, r = 10;
  ctx.fillStyle = 'rgba(14,17,22,.82)';
  ctx.beginPath(); ctx.roundRect(x, y - h / 2, w, h, r); ctx.fill();
  ctx.strokeStyle = warm ? 'rgba(232,206,160,.55)' : 'rgba(210,218,228,.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = warm ? '#f3e2c4' : '#e9eef3'; ctx.fillText(text, x + 7, y + .5);
}
export function drawRoute(ctx, v, route, t, plane = true, marks = []) {
  const pts = route.samples.map(p => project(v, p.lon, p.lat));
  const n = pts.length - 1, split = t * n;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Ahead of the aircraft: a fine dashed silver line.
  ctx.setLineDash([2, 5]); ctx.lineWidth = 1.3;
  for (let i = Math.max(1, Math.floor(split)); i <= n; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a.depth <= 0 || b.depth <= 0) continue;
    ctx.strokeStyle = `rgba(214,222,232,${0.55 * Math.min(1, Math.min(a.depth, b.depth) * 5)})`;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Behind the aircraft: champagne light with a soft glow.
  for (const [width, color] of [[7, 'rgba(240,200,140,.14)'], [2.4, 'rgba(246,222,182,.98)']]) {
    ctx.lineWidth = width;
    for (let i = 1; i <= Math.min(n, Math.ceil(split)); i++) {
      const a = pts[i - 1], b = pts[i];
      if (a.depth <= 0 || b.depth <= 0) continue;
      ctx.strokeStyle = color; ctx.globalAlpha = Math.min(1, Math.min(a.depth, b.depth) * 5);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // Sunrise / sunset stretches (Day 05)
  for (const [m0, m1] of marks) {
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,170,90,.75)';
    for (let i = Math.max(1, Math.floor(m0 * n)); i <= Math.min(n, Math.ceil(m1 * n)); i++) {
      const a = pts[i - 1], b = pts[i];
      if (a.depth <= 0 || b.depth <= 0) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Endpoints
  for (const [p, code] of [[pts[0], route.origin], [pts[n], route.destination]]) {
    if (p.depth <= 0) continue;
    ctx.fillStyle = 'rgba(14,17,22,.9)'; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#efd9b2'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 7); ctx.stroke();
    ctx.fillStyle = '#fff4df'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, 7); ctx.fill();
    pill(ctx, p.x + 10, p.y, code, true);
  }
  if (!plane) return;
  const here = route.at(t), ahead = route.at(Math.min(1, t + 0.004)), behind = route.at(Math.max(0, t - 0.004));
  const p = project(v, here.lon, here.lat);
  if (p.depth <= 0) return;
  const q1 = project(v, ahead.lon, ahead.lat), q0 = project(v, behind.lon, behind.lat);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(q1.y - q0.y, q1.x - q0.x));
  ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 8;
  const g = ctx.createLinearGradient(0, -9, 0, 9);
  g.addColorStop(0, '#ffffff'); g.addColorStop(.5, '#dfe4ea'); g.addColorStop(1, '#aab3bd');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(11, 0); ctx.quadraticCurveTo(9, -1.6, 4, -1.6); ctx.lineTo(-1, -9); ctx.lineTo(-3.5, -9); ctx.lineTo(-1, -1.6);
  ctx.lineTo(-7, -1.4); ctx.lineTo(-9.5, -4.5); ctx.lineTo(-11, -4.5); ctx.lineTo(-9.5, 0);
  ctx.lineTo(-11, 4.5); ctx.lineTo(-9.5, 4.5); ctx.lineTo(-7, 1.4); ctx.lineTo(-1, 1.6); ctx.lineTo(-3.5, 9);
  ctx.lineTo(-1, 9); ctx.lineTo(4, 1.6); ctx.quadraticCurveTo(9, 1.6, 11, 0); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---- Trips: one or more legs (Network merged in) ---------------------------
export const TRANSFER_MIN = 120;
export function parseTrip(text) {
  const codes = (text || '').toUpperCase().split('-');
  if (codes.length < 2 || codes.length > 3 || new Set(codes).size !== codes.length) return null;
  if (!codes.every(c => airports[c])) return null;
  for (let i = 1; i < codes.length; i++) if (!hasNonstop(codes[i - 1], codes[i])) return null;
  return codes;
}
export function makeTrip(codes, departure) {
  const legs = [];
  let t = departure;
  for (let i = 1; i < codes.length; i++) {
    const leg = makeRoute(codes[i - 1], codes[i], t);
    legs.push(leg);
    t = leg.arrival + TRANSFER_MIN * 60000;
  }
  const first = legs[0], last = legs.at(-1), whole = makeRoute(codes[0], codes.at(-1), departure);
  return {codes, legs, departure, arrival: last.arrival, origin: codes[0], destination: codes.at(-1),
    o: first.o, d: last.d, km: legs.reduce((n, l) => n + l.km, 0),
    minutes: Math.round((last.arrival - departure) / 60000), mid: whole.mid};
}
export function tripOptions(a, b, fares, day) {
  const rows = [];
  if (hasNonstop(a, b)) rows.push({codes: [a, b], minutes: makeRoute(a, b, 0).minutes});
  for (const c of Object.keys(airports)) {
    if (c === a || c === b || !hasNonstop(a, c) || !hasNonstop(c, b)) continue;
    const quote = fares.filter(f => f.from === a && f.to === b && f.via === c && f.date === day
      && Date.now() - Date.parse(f.checkedAt) < 32 * 86400000 && f.price > 0 && f.minutes > 0)
      .sort((x, y) => x.price - y.price)[0];
    rows.push({codes: [a, c, b], quote,
      minutes: quote?.minutes ?? makeRoute(a, c, 0).minutes + makeRoute(c, b, 0).minutes + TRANSFER_MIN});
  }
  rows.sort((x, y) => (x.codes.length - y.codes.length) || x.minutes - y.minutes);
  return rows.slice(0, 7);
}
// Where the traveller is: which leg, how far along it, or waiting at a transfer.
export function tripState(trip, instant) {
  for (let i = 0; i < trip.legs.length; i++) {
    const leg = trip.legs[i];
    if (instant < leg.departure) return {leg: i, t: 0, waiting: i > 0};
    if (instant <= leg.arrival) return {leg: i, t: progressAt(leg, instant), waiting: false};
  }
  return {leg: trip.legs.length - 1, t: 1, waiting: false};
}
export function drawTrip(ctx, v, trip, instant, marks = []) {
  const s = tripState(trip, instant);
  trip.legs.forEach((leg, i) => {
    const t = i < s.leg ? 1 : i > s.leg ? 0 : s.t;
    drawRoute(ctx, v, leg, t, i === s.leg, marks.filter(m => m.leg === i).map(m => [m.t0, m.t1]));
  });
}

// ---- Sun along the trip: daylight strip (Day 25) and window seat (Day 05) ----
function sunAt(instant, lon, lat) {
  const s = sunVector(new Date(instant));
  const cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
  const up = [cl * co, sl, cl * so], east = [-so, 0, co], north = [-sl * co, cl, -sl * so];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return {alt: Math.asin(Math.max(-1, Math.min(1, dot(s, up)))) / RAD, az: Math.atan2(dot(s, east), dot(s, north)) / RAD};
}
function bearing(a, b) {
  const dl = b.lon - a.lon;
  return Math.atan2(Math.sin(dl) * Math.cos(b.lat), Math.cos(a.lat) * Math.sin(b.lat) - Math.sin(a.lat) * Math.cos(b.lat) * Math.cos(dl)) / RAD;
}
// Samples every ~5 minutes in the air; transfer time sampled at the connecting airport.
export function sunSamples(trip) {
  const out = [];
  trip.legs.forEach((leg, li) => {
    const steps = Math.max(12, Math.round(leg.minutes / 5));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, here = leg.at(t), next = leg.at(Math.min(1, t + 0.01)), prev = leg.at(Math.max(0, t - 0.01));
      const time = leg.departure + t * (leg.arrival - leg.departure);
      const sun = sunAt(time, here.lon, here.lat);
      const heading = bearing(prev, next);
      out.push({leg: li, t, time, alt: sun.alt, rel: ((sun.az - heading) % 360 + 540) % 360 - 180, air: true});
    }
    const nextLeg = trip.legs[li + 1];
    if (nextLeg) {
      const at = {lon: leg.d[1] * RAD, lat: leg.d[2] * RAD};
      for (let time = leg.arrival; time < nextLeg.departure; time += 10 * 60000)
        out.push({leg: li, t: 1, time, alt: sunAt(time, at.lon, at.lat).alt, rel: 0, air: false});
    }
  });
  return out;
}
const TWILIGHT = [-4, 6];
export function windowSeat(trip, samples = sunSamples(trip)) {
  const air = samples.filter(s => s.air);
  const events = [], marks = [];
  let run = null;
  const close = () => {
    if (!run) return;
    const first = run.items[0], last = run.items.at(-1);
    const right = run.items.filter(s => s.rel > 0).length, side = right >= run.items.length / 2 ? 'right' : 'left';
    events.push({kind: last.alt > first.alt ? 'sunrise' : 'sunset', side, leg: first.leg,
      after: Math.round((first.time - trip.departure) / 60000), mid: run.items[Math.floor(run.items.length / 2)].time});
    marks.push({leg: first.leg, t0: first.t, t1: last.t});
    run = null;
  };
  for (const s of air) {
    const inBand = s.alt >= TWILIGHT[0] && s.alt <= TWILIGHT[1];
    if (inBand && run && run.leg === s.leg) run.items.push(s);
    else { close(); if (inBand) run = {leg: s.leg, items: [s]}; }
  }
  close();
  const day = air.filter(s => s.alt > TWILIGHT[1]);
  const daySide = day.length ? (day.filter(s => s.rel > 0).length >= day.length / 2 ? 'right' : 'left') : null;
  return {events, marks, dayShare: air.length ? day.length / air.length : 0, daySide};
}

// ---- What if a hub closed? (Day 12) — within this directory only ----------
export function hubImpact(hub, trip) {
  const codes = Object.keys(airports);
  let viaPairs = 0, onlyVia = 0, onePairs = 0;
  for (const a of codes) for (const b of codes) {
    if (a === b || hasNonstop(a, b)) continue;
    const vias = codes.filter(c => c !== a && c !== b && hasNonstop(a, c) && hasNonstop(c, b));
    if (!vias.length) continue;
    onePairs++;
    if (vias.includes(hub)) { viaPairs++; if (vias.length === 1) onlyVia++; }
  }
  const nonstops = (nonstop[hub] || []).filter(c => airports[c]).length;
  let tripNote = null;
  if (trip) {
    const opts = tripOptions(trip.origin, trip.destination, [], '');
    const touched = opts.filter(o => o.codes.includes(hub)).length;
    const left = opts.filter(o => !o.codes.includes(hub)).length;
    if (hub === trip.origin || hub === trip.destination) tripNote = 'This trip starts or ends here, so it could not run.';
    else if (touched) tripNote = touched + ' of this trip’s ' + opts.length + ' options use ' + hub + '; ' + left + ' would remain.';
    else tripNote = 'None of this trip’s options use ' + hub + '.';
  }
  return {nonstops, viaPairs, onlyVia, onePairs, tripNote};
}
