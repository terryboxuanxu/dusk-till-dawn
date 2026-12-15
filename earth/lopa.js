// Cabin layouts (LOPA) for each type: where the galleys, lavatories, closets, bars and stairs stand,
// relative to the passenger doors. Seat rows, the seat map, window alignment and the 3D cabin all read this.
// Typical layouts drawn from airlines' published seat maps (see `src`); not one airline's exact cabin.
// Items: [kind, lateral]. Lateral: L (left wall to the left aisle), C (between the aisles), R, or ALL (wall to wall).
// Door access is resolved per fixture in interiors.js. The last door's aft block is the back of the deck.
import {interior,profileId} from './interiors.js?v=1';
import {AIRCRAFT} from './layout.js?v=2';
import {doorStations, windowStations, wingRoot} from './profile.js?v=8';

const NARROW_FRONT = [['lav', 'L'], ['galley', 'R']];
const WIDE_FRONT = [['lav', 'L'], ['galley', 'R']];
const lav3 = [['lav', 'L'], ['lav', 'C'], ['lav', 'R']];
export const LOPA = {
  B738: {
    src: 'ANA 737-800 seat map (ana.co.jp, Dec 2026): a lavatory ahead of row 1 on the left and one behind the last row; galleys at the front and back. A second aft lavatory on the right is typical of other 737-800 cabins.',
    doors: [{fwd: NARROW_FRONT}, {fwd: [['lav', 'L'], ['lav', 'R']], aft: [['galley', 'ALL']]}]
  },
  B38M: {
    src: 'Typical 737 MAX 8 cabin with the aft lavatories against the rear bulkhead beside the galley, as on the large US fleets; forward lavatory and galley as on the 737-800.',
    doors: [{fwd: NARROW_FRONT}, {aft: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]}]
  },
  A20N: {
    src: 'ANA A320neo seat map (ana.co.jp, Dec 2026): a lavatory ahead of row 1 on the left, aft lavatories at the back of the cabin; galleys at the front and back.',
    doors: [{fwd: NARROW_FRONT}, {aft: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]}]
  },
  A21N: {
    src: 'ANA A321neo seat map (ana.co.jp, Dec 2026): a lavatory ahead of row 1 on the left and lavatories at the back; galleys at the front and back; the two mid-cabin doors are exits only.',
    doors: [{fwd: NARROW_FRONT}, {exit: true}, {exit: true}, {aft: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]}]
  },
  A330: {
    src: 'Garuda A330-300 seat ratings (seatmap.app, Jul 2026) and Cathay Pacific A330 plans: a galley with lavatories at door 2; lavatories at both sides and in the centre ahead of doors 3 and 4.',
    doors: [{fwd: WIDE_FRONT}, {fwd: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]}, {fwd: lav3}, {fwd: lav3, aft: [['galley', 'ALL']]}],
    cabins: {J: {to: 1}, Y: {from: 1}}
  },
  B788: {
    src: 'ANA 787-8 seat map (ana.co.jp, Dec 2026): lavatories at both sides with a bar in the middle of the business cabin at door 2, a galley and lavatories at both sides at door 3, lavatories on the left and in the centre ahead of door 4.',
    doors: [{fwd: WIDE_FRONT}, {fwd: [['lav', 'L'], ['bar', 'C'], ['lav', 'R']]}, {fwd: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]},
      {fwd: [['lav', 'L'], ['lav', 'C']], aft: [['galley', 'ALL']]}],
    cabins: {Y: {from: 1}}
  },
  B789: {
    src: 'ANA 787-9 seat map (ana.co.jp, Dec 2026): centre lavatories behind the last business row and a galley at door 2; lavatories on the left and in the centre (one accessible) with a centre galley at door 3; lavatories at both sides ahead of door 4.',
    doors: [{fwd: WIDE_FRONT}, {fwd: [['lav', 'C']], aft: [['galley', 'C']]}, {fwd: [['lav', 'L'], ['lav', 'C']], aft: [['galley', 'C']]},
      {fwd: [['lav', 'L'], ['lav', 'R']], aft: [['galley', 'ALL']]}],
    cabins: {J: {to: 1}, Y: {from: 1}}
  },
  B78X: {
    src: 'ANA 787-10 seat maps (ana.co.jp, Dec 2026): centre lavatories behind the business cabin and a galley at door 2; a galley and lavatories ahead of door 3 with centre lavatories behind it; lavatories ahead of door 4.',
    doors: [{fwd: WIDE_FRONT}, {fwd: [['lav', 'C']], aft: [['galley', 'C']]}, {fwd: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']], aft: [['lav', 'C']]},
      {fwd: [['lav', 'L'], ['lav', 'R']], aft: [['galley', 'ALL']]}],
    cabins: {J: {to: 1}, Y: {from: 1}}
  },
  A359: {
    src: 'JAL A350-900 seat map (jal.co.jp, Dec 2026) and typical A350-900 cabins: lavatories ahead of door 2 with a centre galley behind it, lavatories at the sides ahead of door 3, lavatories ahead of door 4.',
    doors: [{fwd: WIDE_FRONT}, {fwd: [['lav', 'L'], ['lav', 'R']], aft: [['galley', 'C']]}, {fwd: [['lav', 'L'], ['lav', 'R']]},
      {fwd: lav3, aft: [['galley', 'ALL']]}],
    cabins: {J: {to: 1}, Y: {from: 1}}
  },
  A35K: {
    src: 'JAL A350-1000 seat map (jal.co.jp, Dec 2026): lavatories either side of door 2 and ahead of door 4; door 3 is an exit only.',
    doors: [{fwd: WIDE_FRONT}, {fwd: [['lav', 'L'], ['lav', 'R']], aft: [['galley', 'C']]}, {}, {fwd: lav3, aft: [['galley', 'ALL']]}],
    cabins: {J: {to: 1}, Y: {from: 1}}
  },
  B77W: {
    src: 'ANA 777-300ER seat map (ana.co.jp, Dec 2026): a galley with lavatories at both sides at door 2, a bar ahead of door 3 with lavatories behind it, a galley and lavatories at door 4, lavatories at the sides and centre ahead of door 5.',
    doors: [{fwd: WIDE_FRONT}, {fwd: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]}, {fwd: [['bar', 'C']], aft: [['lav', 'L'], ['lav', 'R']]},
      {fwd: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]}, {fwd: lav3, aft: [['galley', 'ALL']]}],
    cabins: {F: {to: 1}, J: {from: 1, to: 2}, Y: {from: 2}}
  },
  A388: {
    src: 'ANA A380 seat map (ana.co.jp, Dec 2026): the forward stairs behind door 1, galleys and lavatories at doors 2 to 5 on the main deck; on the upper deck, stairs at the front, galleys and lavatories at the upper doors.',
    doors: [{fwd: WIDE_FRONT, aft: [['stairs', 'C'], ['lav', 'L'], ['lav', 'R']]}, {aft: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]},
      {fwd: [['lav', 'L'], ['galley', 'C'], ['lav', 'R']]}, {fwd: lav3}, {fwd: [['lav', 'C']], aft: [['galley', 'ALL']]}],
    cabins: {F: {to: 1}, Y: {from: 1}},
    upper: {cabins: {J: {to: 2}}, front: [['stairs', 'C'], ['lav', 'L'], ['lav', 'R']], doors: [{aft: [['galley', 'C']]}, {fwd: [['lav', 'C']]}, {aft: [['galley', 'ALL']]}]}
  }
};
LOPA.A339={
  src:'A330-900 cabin study based on Airbus interior arrangements, Virgin Atlantic and Delta maps. Aisle access is estimated.',
  doors:[{fwd:WIDE_FRONT},{fwd:[['lav','L'],['galley','C'],['closet','R']]},
    {fwd:[['lav','L'],['lav','C'],['lav','R']]},{fwd:[['lav','L'],['lav','R']],aft:[['galley','ALL']]}],
  cabins:{J:{to:1},Y:{from:1}}
};

// Depth of each kind of monument along the cabin (m), narrow and wide bodies.
const DEPTH = {spa:[1.5,2.3],lav: [.95, 1.0], galley: [.9, 1.0], bar: [1.1, 1.1], closet: [.6, .6], stairs: [2.7, 2.7]};
// Pitch: nominal, then the range it may take to fit the type's cabin.
const PITCH = {F: [2.1, 1.8, 2.2], J: [1.6, 1.15, 1.6], R: [.97, .86, 1.0], Y: [.79, .74, .81], YA: [.76, .74, .79]};
const front = P => Math.max(.78, P * .66 + .1), back = P => Math.max(.5, P * .36);
export const rowFootprint = P => ({front: front(P), back: back(P)});
const depthOf = (items, narrow) => items?.length ? Math.max(...items.map(([k]) => DEPTH[k][narrow ? 0 : 1])) : 0;
// The monuments behind the flight deck and at the back of the deck are a little deeper.
const endDepth = narrow => narrow ? 1 : 1.12;
// The deck a cabin is on
export const onUpper = (type, cabin, airline) => type==='A388'&&airline==='EK'&&cabin==='F'|| AIRCRAFT[type].cabins[cabin]?.note === 'Upper deck';

export const plans = new Map();
// The plan of one deck: monuments along the cabin, door areas, and the x of every seat row of every cabin on it.
export function deckPlan(type, upper = false, airline=null) {
  const key = profileId(type,airline) + (upper ? 'U' : 'M');
  if (plans.has(key)) return plans.get(key);
  const t = AIRCRAFT[type], narrow = t.body === 'narrow', L = interior(LOPA[type],type,airline), deck = upper ? L.upper : L;
  const {list, width} = doorStations(type, upper), h = width / 2 + .16;
  const ids = Object.keys(t.cabins).filter(id => onUpper(type, id, airline) === upper).sort((a, b) => 'FJY'.indexOf(a) - 'FJY'.indexOf(b));
  const spec = i => deck.doors[i] || {};
  // exit-only doors on narrow bodies keep a narrower way through
  const doors = list.map((d, i) => { const e = spec(i).exit, w = e ? .3 : h; return {d, i, a: d - w, b: d + w, exit: !!e}; });
  const blocks = [];
  let x0;
  if (!upper) {
    const dep = endDepth(narrow);
    x0 = doors[0].a - dep;
    blocks.push({x0, x1: doors[0].a, items: spec(0).fwd || NARROW_FRONT, face: 1, door: 0, end: 'front'});
  } else {
    const dep = DEPTH.stairs[1];
    x0 = doorStations(type).list[0]+.7;
    blocks.push({x0, x1: x0 + dep, items: deck.front, face: 1, door: -1, end: 'front'});
  }
  doors.forEach((D, i) => {
    const s = spec(i), last = i === doors.length - 1;
    if (i > 0 && s.fwd?.length) { const dep = depthOf(s.fwd, narrow); blocks.push({x0: D.a - dep, x1: D.a, items: s.fwd, face: 1, door: i}); }
    if (s.aft?.length || last) {
      const items = s.aft?.length ? s.aft : [['galley', 'ALL']], dep = last ? endDepth(narrow) : depthOf(items, narrow);
      blocks.push({x0: D.b, x1: D.b + dep, items, face: -1, door: i, end: last ? 'rear' : undefined});
    }
  });
  const x1 = blocks.find(b => b.end === 'rear').x1;
  // What a row of seats keeps clear of: each monument, and the way through at each door.
  const hard = [...blocks.map(b => ({a: b.x0, b: b.x1})), ...doors.map(D => ({a: D.a, b: D.b, exit: D.exit}))].sort((p, q) => p.a - q.a);
  const fr = (o, P) => o.exit ? .62 : front(P), bk = (o, P) => o.exit ? .4 : back(P);
  const hit = (x, P) => hard.filter(o => x + bk(o, P) > o.a + 1e-6 && x - fr(o, P) < o.b - 1e-6);
  const lay = (n, start, P, dir) => {
    const xs = []; let x = start;
    for (let i = 0; i < n; i++) {
      for (let k = 0, o; k < 8 && (o = hit(x, P)).length; k++) x = dir > 0 ? Math.max(...o.map(q => q.b + fr(q, P))) : Math.min(...o.map(q => q.a - bk(q, P)));
      xs.push(x); x += dir * P;
    }
    return dir > 0 ? xs : xs.reverse();
  };
  const aftEdge = i => blocks.find(b => b.door === i && b.face < 0 && !b.end)?.x1 ?? doors[i].b;
  const fwdEdge = i => blocks.find(b => b.door === i && b.face > 0 && !b.end)?.x0 ?? doors[i].a;
  const rows = {}, cab = (upper ? deck.cabins : L.cabins) || {}, fillers = [];
  const kind = id => id === 'Y' ? (type.startsWith('A2') ? 'YA' : 'Y') : id === 'J' && narrow ? 'R' : id;
  const rearFill = ids.includes('Y')?'Y':null;
  // on the upper deck, a landing at the top of the stairs
  let cursor = upper ? blocks[0].x1 + .6 : aftEdge(0);
  for (const id of ids) {
    if (id === rearFill) continue;
    const c = t.cabins[id], n = c.rows[1] - c.rows[0] + 1, [P0, Pmin, Pmax] = PITCH[kind(id)], {from, to} = cab[id] || {};
    const lo = from !== undefined ? Math.max(cursor, aftEdge(from)) : cursor, hi = to !== undefined ? fwdEdge(to) : Infinity;
    const fits = (xs, P) => xs.at(-1) + back(P) <= hi + 1e-6;
    let P = P0, xs = lay(n, lo + front(P), P, 1);
    while (!fits(xs, P) && P > Pmin + 1e-6) { P = Math.max(Pmin, P - .01); xs = lay(n, lo + front(P), P, 1); }
    while (hi < Infinity && P < Pmax - 1e-6) { const q = Math.min(Pmax, P + .01), ys = lay(n, lo + front(q), q, 1); if (!fits(ys, q)) break; P = q; xs = ys; }
    rows[id] = {xs, P, lo, hi};
    const end = xs.at(-1) + back(P);
    if (hi < Infinity && hi - end > .45) fillers.push({x0: Math.max(end + .05, hi - 1.1), x1: hi, face: -1, filler: true});
    cursor = Math.max(end + .1, hi < Infinity ? hi : 0);
  }
  if (rearFill) {
    const c = t.cabins[rearFill], n = c.rows[1] - c.rows[0] + 1, [P0, Pmin, Pmax] = PITCH[kind(rearFill)], {from} = cab[rearFill] || {};
    const lo = from !== undefined ? Math.max(cursor, aftEdge(from)) : cursor, hi = fwdEdge(doors.length - 1);
    const fits = (xs, P) => xs[0] - front(P) >= lo - 1e-6;
    let P = P0, xs = lay(n, hi - back(P), P, -1);
    while (!fits(xs, P) && P > Pmin + 1e-6) { P = Math.max(Pmin, P - .01); xs = lay(n, hi - back(P), P, -1); }
    while (P < Pmax - 1e-6) { const q = Math.min(Pmax, P + .01), ys = lay(n, hi - back(q), q, -1); if (!fits(ys, q)) break; P = q; xs = ys; }
    rows[rearFill] = {xs, P, lo, hi};
    const start = xs[0] - front(P);
    if (start - lo > .45) fillers.push({x0: lo, x1: Math.min(start - .05, lo + 1.1), face: 1, filler: true});
  }
  for (const f of fillers) {
    // closets fill the space left between a cabin and the next monument; a thin class divider when there is little room
    const sec = f.face > 0 ? rows[rearFill] : null;
    blocks.push({...f, items: narrow ? [['closet', 'L'], ['closet', 'R']] : [['closet', 'L'], ['closet', 'C'], ['closet', 'R']], door: -1, beside: sec ? rearFill : null});
  }
  blocks.sort((a, b) => a.x0 - b.x0);
  const plan = {profile:profileId(type,airline),type, upper, narrow, x0, x1, doors, blocks, rows, cabins: ids, src: L.src};
  plans.set(key, plan);
  return plan;
}

// Rows whose windows look out over the wing: from just ahead of the leading edge to the flap hinge at the root.
function wingRows(type) {
  const {x, cr} = wingRoot(type), t = AIRCRAFT[type], hit = [];
  for (const up of [false, true]) {
    if (up && !Object.keys(t.cabins).some(id => onUpper(type, id))) continue;
    const plan = deckPlan(type, up);
    for (const [id, r] of Object.entries(plan.rows)) if (!up) r.xs.forEach((rx, i) => { if (rx > x - .4 && rx < x + cr * .82) hit.push(t.cabins[id].rows[0] + i); });
  }
  return hit.length ? [Math.min(...hit), Math.max(...hit)] : t.wing;
}
for (const type of Object.keys(AIRCRAFT)) AIRCRAFT[type].wing = wingRows(type);

// Monuments and doors between the rows of one cabin, for the seat map: [{after: row, kinds: ['lav', 'galley'], door: true}]
export function monumentsBetween(type, cabin, airline=null) {
  const plan = deckPlan(type, onUpper(type, cabin, airline),airline), r = plan.rows[cabin], c = AIRCRAFT[type].cabins[cabin], out = [];
  if (!r) return out;
  const between = (a, b) => ({zones:plan.blocks.filter(B=>B.x0>a&&B.x1<b).map(B=>B.items),kinds: [...new Set(plan.blocks.filter(B => B.x0 > a && B.x1 < b).flatMap(B => B.items.map(([k]) => k)))], door: plan.doors.some(D => D.d > a && D.d < b)});
  const all = Object.values(plan.rows).flatMap(q => q.xs).filter(x => x < r.xs[0] - .01);
  out.push({after: c.rows[0] - 1, ...between(all.length ? Math.max(...all) : -1, r.xs[0])});
  for (let i = 0; i + 1 < r.xs.length; i++) {
    const m = between(r.xs[i], r.xs[i + 1]);
    if (m.kinds.length || m.door) out.push({after: c.rows[0] + i, ...m});
  }
  if(r.xs.at(-1)===Math.max(...Object.values(plan.rows).flatMap(q=>q.xs)))
    out.push({after:c.rows[1],...between(r.xs.at(-1),Infinity)});
  return out.filter(m => m.kinds.length || m.door);
}
