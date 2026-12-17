// Window openings and cabin light for the window view, by aircraft family.
// Approximate published window sizes; typical cabins, not any one airline's.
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
// Cabin lighting through the flight, like the mood lighting on current wide bodies.
const MOODS = {
  boarding: {cove: '#ffe1bd', wash: '#ffe6c9', sky: '#fff2e2', ground: '#9a8f84', fog: '#cfc6b9', hemi: 1.05, down: .95, exp: 1.04, env: .85, read: 0, screen: .45, ceilI: .5, washI: .32},
  day: {cove: '#eef3ff', wash: '#f3f6ff', sky: '#f2f5ff', ground: '#8d9098', fog: '#c9ced6', hemi: .72, down: .5, exp: 1, env: .7, read: 0, screen: .45, ceilI: .38, washI: .22},
  dawn: {cove: '#ff9a68', wash: '#ffae84', sky: '#ffd6bd', ground: '#7a5c52', fog: '#6e5550', hemi: .6, down: .32, exp: .98, env: .4, read: .35, screen: .7, ceilI: .8, washI: .5},
  dim: {cove: '#ffcf9c', wash: '#ffd6ac', sky: '#e6d6c6', ground: '#4a4038', fog: '#2a2521', hemi: .3, down: .1, exp: .94, env: .2, read: .65, screen: .9, ceilI: .32, washI: .28},
  night: {cove: '#3d56e6', wash: '#5b6df2', sky: '#55639f', ground: '#262b4a', fog: '#0f1328', hemi: .2, down: .04, exp: .96, env: .1, read: 1, screen: 1, ceilI: .7, washI: .55}
};
export function windowSpec(type, body) { const F = FAMILY[TYPE_FAMILY[type] || BODY_FAMILY[body]] || FAMILY.b777; return {a: F.a, b: F.b, n: F.n, ec: !!F.ec}; }
function pickMood(o) {
  const alt = o.sunAlt, high = (o.alt ?? 11) > 6;
  return o.ground ? 'boarding' : !high ? (alt < -2 ? 'dim' : 'day') : alt <= -8 ? 'night' : alt < 9 ? 'dawn' : 'day';
}
export function cabinMood(o) { const name = pickMood(o); return {name, ...MOODS[name]}; }
