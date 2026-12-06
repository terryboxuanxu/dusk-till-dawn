// A single flight on the Earth globe: airport search, great-circle path, aircraft
// position tied to the Earth clock. Flat projections stay in ../flight/ (Unfold).
import {nonstop} from '../flight/nonstop.js';
import {rankedAirports} from '../flight/airport-catalog.js';
import {airports as legacy, schedules} from '../flight/routes.js';
import {clockParts} from './solar.js';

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

export function drawRoute(ctx, v, route, t, plane = true) {
  const pts = route.samples.map(p => project(v, p.lon, p.lat));
  const split = t * (pts.length - 1);
  ctx.lineCap = 'round';
  // Unflown path: thin, cool; flown path: warm light up to the aircraft.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      if (a.depth <= 0 || b.depth <= 0) continue;
      const flown = i <= split;
      if ((pass === 1) !== flown) continue;
      const fade = Math.min(1, Math.min(a.depth, b.depth) * 5);
      ctx.strokeStyle = flown ? `rgba(255,214,150,${0.95 * fade})` : `rgba(200,230,255,${0.45 * fade})`;
      ctx.lineWidth = flown ? 2.6 : 1.4;
      ctx.shadowColor = flown ? 'rgba(255,190,110,.8)' : 'transparent';
      ctx.shadowBlur = flown ? 8 : 0;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.shadowBlur = 0;
  // Endpoint labels
  ctx.font = '600 12px "DM Sans", Arial, sans-serif'; ctx.textBaseline = 'middle';
  for (const [p, code] of [[pts[0], route.origin], [pts[pts.length - 1], route.destination]]) {
    if (p.depth <= 0) continue;
    ctx.fillStyle = '#ffe2b0'; ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, 7); ctx.fill();
    const w = ctx.measureText(code).width;
    ctx.fillStyle = 'rgba(5,10,16,.75)'; ctx.fillRect(p.x + 9, p.y - 10, w + 10, 20);
    ctx.fillStyle = '#ffeacc'; ctx.fillText(code, p.x + 14, p.y);
  }
  if (!plane) return;
  // Aircraft
  const here = route.at(t), ahead = route.at(Math.min(1, t + 0.004)), behind = route.at(Math.max(0, t - 0.004));
  const p = project(v, here.lon, here.lat);
  if (p.depth > 0) {
    const q1 = project(v, ahead.lon, ahead.lat), q0 = project(v, behind.lon, behind.lat);
    const dir = Math.atan2(q1.y - q0.y, q1.x - q0.x);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(dir);
    ctx.fillStyle = 'rgba(3,10,20,.8)';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(9, 0); ctx.lineTo(-3, -2); ctx.lineTo(-5, -8); ctx.lineTo(-7, -8); ctx.lineTo(-6, -2);
    ctx.lineTo(-9, -1.5); ctx.lineTo(-10, -4); ctx.lineTo(-11, -4); ctx.lineTo(-10.5, 0);
    ctx.lineTo(-11, 4); ctx.lineTo(-10, 4); ctx.lineTo(-9, 1.5); ctx.lineTo(-6, 2); ctx.lineTo(-7, 8);
    ctx.lineTo(-5, 8); ctx.lineTo(-3, 2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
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
export function drawTrip(ctx, v, trip, instant) {
  const s = tripState(trip, instant);
  trip.legs.forEach((leg, i) => {
    const t = i < s.leg ? 1 : i > s.leg ? 0 : s.t;
    drawRoute(ctx, v, leg, t, i === s.leg);
  });
}
