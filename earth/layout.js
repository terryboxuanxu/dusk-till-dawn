import {CITY} from './airlines.js?v=5';
import {measures} from './frames.js?v=3';
// Row ranges fit the cabin layouts in lopa.js; the rows over the wing are worked out there from the seat positions.
const RAD = Math.PI/180, R=6371, CRUISE=11;
export const AIRCRAFT = {
  B738: {name: 'Boeing 737-800', short: '737-800', body: 'narrow', range: 5400, length: 39.5, span: 35.8, engines: 'CFM56-7B',
    cabins: {J: {rows: [1, 4], layout: '2-2'}, Y: {rows: [7, 32], layout: '3-3'}}, wing: [11, 17]},
  B38M: {name: 'Boeing 737 MAX 8', short: '737 MAX 8', body: 'narrow', range: 6500, length: 39.5, span: 35.9, engines: 'CFM LEAP-1B',
    cabins: {J: {rows: [1, 4], layout: '2-2'}, Y: {rows: [7, 32], layout: '3-3'}}, wing: [11, 17]},
  A20N: {name: 'Airbus A320neo', short: 'A320neo', body: 'narrow', range: 6300, length: 37.6, span: 35.8, engines: 'CFM LEAP-1A or PW1100G',
    cabins: {J: {rows: [1, 3], layout: '2-2'}, Y: {rows: [5, 30], layout: '3-3'}}, wing: [10, 16]},
  A21N: {name: 'Airbus A321neo', short: 'A321neo', body: 'narrow', range: 7400, length: 44.5, span: 35.8, engines: 'CFM LEAP-1A or PW1100G',
    cabins: {J: {rows: [1, 4], layout: '2-2'}, Y: {rows: [7, 36], layout: '3-3'}}, wing: [14, 21]},
  A330: {name: 'Airbus A330-300', short: 'A330-300', body: 'wide', range: 11750, length: 63.7, span: 60.3, engines: 'Trent 700 or CF6',
    cabins: {J: {rows: [1, 7], layout: '1-2-1'}, Y: {rows: [15, 49], layout: '2-4-2'}}, wing: [22, 29]},
  B788: {name: 'Boeing 787-8', short: '787-8', body: 'wide', range: 13500, length: 56.7, span: 60.1, engines: 'GEnx-1B or Trent 1000',
    cabins: {J: {rows: [1, 6], layout: '1-2-1'}, Y: {rows: [15, 36], layout: '3-3-3'}}, wing: [18, 24]},
  B789: {name: 'Boeing 787-9', short: '787-9', body: 'wide', range: 14000, length: 62.8, span: 60.1, engines: 'GEnx-1B or Trent 1000',
    cabins: {J: {rows: [1, 8], layout: '1-2-1'}, Y: {rows: [20, 47], layout: '3-3-3'}}, wing: [24, 31]},
  B78X: {name: 'Boeing 787-10', short: '787-10', body: 'wide', range: 11700, length: 68.3, span: 60.1, engines: 'GEnx-1B or Trent 1000',
    cabins: {J: {rows: [1, 9], layout: '1-2-1'}, Y: {rows: [20, 50], layout: '3-3-3'}}, wing: [26, 33]},
  A359: {name: 'Airbus A350-900', short: 'A350-900', body: 'wide', range: 15000, length: 66.8, span: 64.8, engines: 'Trent XWB-84',
    cabins: {J: {rows: [1, 8], layout: '1-2-1'}, Y: {rows: [15, 47], layout: '3-3-3'}}, wing: [22, 30]},
  A35K: {name: 'Airbus A350-1000', short: 'A350-1000', body: 'wide', range: 16100, length: 73.8, span: 64.8, engines: 'Trent XWB-97',
    cabins: {J: {rows: [1, 11], layout: '1-2-1'}, Y: {rows: [20, 57], layout: '3-3-3'}}, wing: [28, 36]},
  B77W: {name: 'Boeing 777-300ER', short: '777-300ER', body: 'wide', range: 13650, length: 73.9, span: 64.8, engines: 'GE90-115B',
    cabins: {F: {rows: [1, 2], layout: '1-2-1'}, J: {rows: [5, 12], layout: '1-2-1'}, Y: {rows: [30, 54], layout: '3-4-3'}}, wing: [33, 41]},
  A388: {name: 'Airbus A380-800', short: 'A380', body: 'double', range: 14800, length: 72.7, span: 79.8, engines: 'Trent 900 or GP7200',
    cabins: {F: {rows: [1, 3], layout: '1-2-1'}, J: {rows: [6, 21], layout: '1-2-1', note: 'Upper deck'}, Y: {rows: [40, 72], layout: '3-4-3'}}, wing: [52, 61]}
};
AIRCRAFT.A339={...AIRCRAFT.A330,name:'Airbus A330-900',short:'A330-900',engines:'Trent 7000'};
for (const [k,dims] of Object.entries(measures)) Object.assign(AIRCRAFT[k],dims);
const CABIN = {F: 'First', J: 'Business', Y: 'Economy'};
const LETTERS = {'2-2': ['AC', 'DF'], '3-3': ['ABC', 'DEF'], '1-2-1': ['A', 'EF', 'K'], '3-3-3': ['ABC', 'DEF', 'GHK'], '3-4-3': ['ABC', 'DEFG', 'HJK'], '2-4-2': ['AC', 'DEFG', 'HK']};

export function suggestType(trip) {
  const km = Math.max(...trip.legs.map(l => l.km));
  return km < 5200 ? 'A21N' : km < 8500 ? 'B789' : km < 13650 ? 'A359' : 'A35K';
}
const seatsOf = layout => LETTERS[layout];
const windowLetters = layout => { const g = seatsOf(layout); return [g[0][0], g.at(-1).at(-1)]; };
const sideOf = (letter, layout) => { const [l, r] = windowLetters(layout); return letter === l ? 'left' : letter === r ? 'right' : null; };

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


export {bearing, warp, altitude, hav, CABIN, seatsOf, windowLetters, sideOf};
