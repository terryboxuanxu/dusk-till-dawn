// Airlines based at each airport, with simplified colour schemes for the seat page.
// No free source lists who operates a given flight, so the choices are the carriers based at
// either end of the trip whose fleet can fly that far. Liveries are simplified illustrations of each
// carrier's colours, not official artwork; names and marks belong to their owners.

// Tail shapes are drawn in a unit box over the fin: u runs root → tip (left → right), v top → bottom.
const P = (...pts) => pts;
export const AIRLINES = {
  UA: {name: 'United Airlines', text: 'UNITED', font: 'sans', fleet: ['B38M', 'A21N', 'B789', 'B77W'],
    body: ['#ffffff', '#e8ecf1'], belly: '#173f8f', ink: '#0d2a66', tail: ['#2456b5', '#0d2a66'], mark: {shape: 'globe', c: '#ffffff'}},
  DL: {name: 'Delta Air Lines', text: 'DELTA', font: 'sans', fleet: ['A21N', 'A359'],
    body: ['#ffffff', '#e7ebf0'], belly: '#0b2a5b', ink: '#0b2a5b', tail: ['#0b2a5b', '#081c3d'],
    bands: [{c: '#d01c36', p: P([.42, .2], [.98, .2], [.62, .62])}, {c: '#8f0f22', p: P([.62, .62], [.98, .2], [.8, .45])}]},
  AA: {name: 'American Airlines', text: 'American', font: 'sans', fleet: ['B38M', 'A21N', 'B789', 'B77W'],
    body: ['#e9ecef', '#b8c0c8'], ink: '#33465a', cheat: ['#c8102e', '#0f3d82'], tail: ['#1a3e7c', '#0c2654'],
    bands: [{c: '#ffffff', p: P([.3, .45], [.7, .0], [.78, .0], [.38, .45])}, {c: '#c8102e', p: P([.4, .55], [.82, .0], [.92, .0], [.5, .55])}, {c: '#ffffff', p: P([.52, .65], [.95, .1], [1, .1], [.6, .65])}]},
  BA: {name: 'British Airways', text: 'BRITISH AIRWAYS', font: 'serif', fleet: ['A21N', 'B789', 'B77W', 'A388'],
    body: ['#ffffff', '#e6eaef'], belly: '#18265e', ink: '#18265e', tail: ['#ffffff', '#eef1f5'],
    bands: [{c: '#18265e', p: P([.1, .9], [.5, .45], [1, .3], [1, .55], [.6, .7], [.25, 1])}, {c: '#c8102e', p: P([.3, .75], [.65, .42], [1, .35], [1, .45], [.68, .55], [.38, .82])}], cheat: ['#c8102e']},
  VS: {name: 'Virgin Atlantic', text: 'virgin atlantic', font: 'serif', italic: true, fleet: ['B789', 'A359'],
    body: ['#f3f3f5', '#cfd3d9'], ink: '#b3001b', tail: ['#e0001f', '#930013']},
  EK: {name: 'Emirates', text: 'Emirates', font: 'serif', fleet: ['A359', 'B77W', 'A388'],
    body: ['#ffffff', '#e6e9ee'], ink: '#c8102e', tail: ['#ffffff', '#f2f2f2'],
    bands: [{c: '#d71a21', p: P([0, .25], [.32, .25], [.32, 1], [0, 1])}, {c: '#00843d', p: P([.32, .25], [1, .1], [1, .38], [.32, .5])}, {c: '#f6f6f6', p: P([.32, .5], [1, .38], [1, .62], [.32, .75])}, {c: '#141414', p: P([.32, .75], [1, .62], [1, .9], [.32, 1])}]},
  QR: {name: 'Qatar Airways', text: 'QATAR', font: 'sans', fleet: ['B789', 'A359', 'B77W', 'A388'],
    body: ['#f5f5f5', '#d6d6d8'], ink: '#5c0632', tail: ['#6e0b3a', '#45061f'], mark: {shape: 'disc', c: '#efe4e8'}, cheat: ['#6e0b3a']},
  TK: {name: 'Turkish Airlines', text: 'TURKISH AIRLINES', font: 'sans', fleet: ['B38M', 'A21N', 'B789', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#1d2742', tail: ['#e30a17', '#a8000f'], mark: {shape: 'ring', c: '#ffffff'}},
  AF: {name: 'Air France', text: 'AIRFRANCE', font: 'sans', fleet: ['B789', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#0b2160', tail: ['#ffffff', '#f2f3f6'],
    bands: [{c: '#0b2160', p: P([.15, .9], [.65, 0], [.72, 0], [.24, .9])}, {c: '#d0021b', p: P([.3, .9], [.78, 0], [.85, 0], [.38, .9])}, {c: '#0b2160', p: P([.44, .9], [.9, 0], [.95, 0], [.5, .9])}]},
  KL: {name: 'KLM', text: 'KLM', font: 'sans', fleet: ['A21N', 'B789', 'B77W'],
    body: ['#04a0dd', '#0182c3'], belly: '#f2f5f8', ink: '#ffffff', tail: ['#04a0dd', '#0273b0'], mark: {shape: 'ring', c: '#ffffff'}},
  LH: {name: 'Lufthansa', text: 'Lufthansa', font: 'serif', fleet: ['A21N', 'B789', 'A359', 'A388'],
    body: ['#ffffff', '#e6e9ee'], ink: '#05164d', tail: ['#05164d', '#020a2c'], mark: {shape: 'ring', c: '#ffffff'}},
  IB: {name: 'Iberia', text: 'IBERIA', font: 'sans', fleet: ['A21N', 'A359'],
    body: ['#ffffff', '#e6e9ee'], ink: '#d7192d', tail: ['#ffffff', '#f3f3f3'],
    bands: [{c: '#d7192d', p: P([.05, .95], [.7, 0], [1, 0], [1, .2], [.3, .95])}, {c: '#ffc72c', p: P([.3, .95], [1, .2], [1, .55], [.6, .95])}]},
  AZ: {name: 'ITA Airways', text: 'ITA', font: 'sans', fleet: ['A21N', 'A359'],
    body: ['#ffffff', '#e6e9ee'], ink: '#0b4ea2', tail: ['#0b4ea2', '#06336f'], mark: {shape: 'disc', c: '#ffffff'}},
  VY: {name: 'Vueling', text: 'vueling', font: 'sans', fleet: ['A21N'],
    body: ['#ffffff', '#e6e9ee'], belly: '#8b9198', ink: '#6b7178', tail: ['#ffcc00', '#eab400']},
  PC: {name: 'Pegasus', text: 'Pegasus', font: 'sans', fleet: ['A21N', 'B38M'],
    body: ['#ffffff', '#e6e9ee'], ink: '#d22630', tail: ['#fdc500', '#f2a400'],
    bands: [{c: '#d22630', p: P([.2, 1], [1, .25], [1, .45], [.45, 1])}]},
  WN: {name: 'Southwest', text: 'Southwest', font: 'sans', fleet: ['B38M'],
    body: ['#3352b8', '#24398c'], belly: '#24398c', ink: '#ffffff', tail: ['#3352b8', '#24398c'],
    bands: [{c: '#e01e37', p: P([0, .78], [1, .62], [1, .72], [0, .88])}, {c: '#ffbf27', p: P([0, .88], [1, .72], [1, .82], [0, .98])}]},
  AS: {name: 'Alaska Airlines', text: 'Alaska', font: 'serif', italic: true, fleet: ['B38M', 'B789'],
    body: ['#ffffff', '#e6e9ee'], ink: '#01426a', tail: ['#01426a', '#002b46'],
    bands: [{c: '#48c2c5', p: P([.1, 1], [1, .35], [1, .48], [.3, 1])}]},
  B6: {name: 'JetBlue', text: 'jetBlue', font: 'sans', fleet: ['A21N'],
    body: ['#ffffff', '#e6e9ee'], belly: '#0b2c74', ink: '#0033a0', tail: ['#0033a0', '#001f66'],
    bands: [{c: '#4a7fd8', p: P([.45, .15], [.65, .15], [.65, .35], [.45, .35])}, {c: '#7fa8ea', p: P([.7, .4], [.85, .4], [.85, .55], [.7, .55])}]},
  AC: {name: 'Air Canada', text: 'AIR CANADA', font: 'sans', fleet: ['B38M', 'B789', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], belly: '#222222', ink: '#111111', tail: ['#1a1a1a', '#000000'], mark: {shape: 'disc', c: '#e0201c'}},
  LA: {name: 'LATAM', text: 'LATAM', font: 'sans', fleet: ['A21N', 'B789'],
    body: ['#ffffff', '#e6e9ee'], ink: '#1b0088', tail: ['#1b0088', '#11005a'],
    bands: [{c: '#e8114b', p: P([.15, 1], [1, .3], [1, .42], [.35, 1])}]},
  JL: {name: 'Japan Airlines', text: 'JAPAN AIRLINES', font: 'sans', fleet: ['B789', 'A359'],
    body: ['#ffffff', '#e6e9ee'], ink: '#1a1a1a', tail: ['#ffffff', '#f2f2f2'], mark: {shape: 'ring', c: '#cc0000'}},
  NH: {name: 'ANA', text: 'ANA', font: 'sans', fleet: ['A21N', 'B789', 'B77W', 'A388'],
    body: ['#ffffff', '#e6e9ee'], ink: '#0a2f7a', cheat: ['#0a2f7a', '#26a6e0'], tail: ['#0a2f7a', '#061d4f']},
  KE: {name: 'Korean Air', text: 'KOREAN AIR', font: 'sans', fleet: ['A21N', 'B789', 'B77W', 'A388'],
    body: ['#a9d6ef', '#8cc2e3'], belly: '#c9ced3', ink: '#0d2c5e', tail: ['#a9d6ef', '#86bfe1'], mark: {shape: 'yinyang', c: '#cd2e3a', c2: '#0047a0'}},
  CA: {name: 'Air China', text: 'AIR CHINA', font: 'sans', fleet: ['A21N', 'B789', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#c8102e', cheat: ['#1f4e9c'], tail: ['#ffffff', '#f2f2f2'], mark: {shape: 'disc', c: '#c8102e'}},
  MU: {name: 'China Eastern', text: 'CHINA EASTERN', font: 'sans', fleet: ['A21N', 'B789', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#1b3a7a', tail: ['#ffffff', '#f2f2f2'],
    bands: [{c: '#c8102e', p: P([.3, .5], [.75, .1], [.95, .15], [.5, .5])}, {c: '#1b3a7a', p: P([.35, .62], [.85, .35], [.9, .45], [.45, .66])}]},
  CZ: {name: 'China Southern', text: 'CHINA SOUTHERN', font: 'sans', fleet: ['A21N', 'B789', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#1765b3', tail: ['#2a82d0', '#155a99'], mark: {shape: 'disc', c: '#e1251b'}},
  ZH: {name: 'Shenzhen Airlines', text: 'SHENZHEN AIRLINES', font: 'sans', fleet: ['B38M', 'A21N'],
    body: ['#ffffff', '#e6e9ee'], ink: '#c8102e', tail: ['#e60012', '#a8000d'], mark: {shape: 'ring', c: '#ffd34d'}},
  '3U': {name: 'Sichuan Airlines', text: 'SICHUAN AIRLINES', font: 'sans', fleet: ['A21N', 'A359'],
    body: ['#ffffff', '#e6e9ee'], ink: '#c8102e', tail: ['#ffffff', '#f2f2f2'],
    bands: [{c: '#c8102e', p: P([0, .3], [1, .15], [1, .35], [0, .5])}, {c: '#d9a336', p: P([0, .55], [1, .4], [1, .55], [0, .7])}, {c: '#c8102e', p: P([0, .75], [1, .6], [1, .75], [0, .9])}]},
  CX: {name: 'Cathay Pacific', text: 'CATHAY PACIFIC', font: 'sans', fleet: ['A21N', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#006564', tail: ['#00706e', '#004846'],
    bands: [{c: '#ffffff', p: P([.3, .55], [.9, .2], [.95, .28], [.4, .6])}]},
  SQ: {name: 'Singapore Airlines', text: 'SINGAPORE AIRLINES', font: 'serif', fleet: ['B38M', 'A359', 'B77W', 'A388'],
    body: ['#ffffff', '#e6e9ee'], ink: '#14295b', cheat: ['#14295b', '#f2a900'], tail: ['#14295b', '#0a1736'], mark: {shape: 'disc', c: '#f2a900'}},
  TG: {name: 'Thai Airways', text: 'THAI', font: 'sans', fleet: ['A21N', 'B789', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#5b2a86', tail: ['#5b2a86', '#3a1758'], mark: {shape: 'disc', c: '#d4a63b', c2: '#c4166c'}},
  MH: {name: 'Malaysia Airlines', text: 'MALAYSIA', font: 'sans', fleet: ['B38M', 'A359'],
    body: ['#ffffff', '#e6e9ee'], ink: '#0f2a5e', tail: ['#ffffff', '#f2f2f2'],
    bands: [{c: '#d71920', p: P([.15, 1], [.75, .05], [.9, .05], [.35, 1])}, {c: '#0f2a5e', p: P([.4, 1], [.95, .15], [1, .3], [.6, 1])}]},
  GA: {name: 'Garuda Indonesia', text: 'Garuda Indonesia', font: 'sans', fleet: ['B38M', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#0b6f7c', tail: ['#00b0b9', '#08707c']},
  PR: {name: 'Philippine Airlines', text: 'Philippine Airlines', font: 'sans', fleet: ['A21N', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#0d3b8c', tail: ['#ffffff', '#f2f2f2'],
    bands: [{c: '#0d3b8c', p: P([0, .5], [1, .15], [1, .4], [0, .75])}, {c: '#d61f26', p: P([0, .75], [1, .4], [1, .55], [0, .9])}, {c: '#ffd200', p: P([.6, .2], [.75, .2], [.75, .3], [.6, .3])}]},
  AI: {name: 'Air India', text: 'AIR INDIA', font: 'sans', fleet: ['A21N', 'B789', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], belly: '#4a1d5e', ink: '#c8102e', tail: ['#d0122f', '#8f0a1e'],
    bands: [{c: '#d9a83b', p: P([.55, .1], [.6, .1], [.6, .9], [.55, .9])}, {c: '#d9a83b', p: P([.75, .05], [.8, .05], [.8, .85], [.75, .85])}]},
  SV: {name: 'Saudia', text: 'SAUDIA', font: 'sans', fleet: ['A21N', 'B789', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], belly: '#c7b28a', ink: '#00477f', tail: ['#00508f', '#00335c'], mark: {shape: 'disc', c: '#3aa66d'}},
  QF: {name: 'Qantas', text: 'QANTAS', font: 'sans', fleet: ['A21N', 'B789', 'A388'],
    body: ['#ffffff', '#e6e9ee'], ink: '#e40000', tail: ['#e40000', '#a30000'], mark: {shape: 'disc', c: '#ffffff'}},
  CI: {name: 'China Airlines', text: 'CHINA AIRLINES', font: 'sans', fleet: ['A21N', 'A359', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], belly: '#21426e', ink: '#21426e', tail: ['#ffffff', '#f2f2f2'], mark: {shape: 'disc', c: '#e0457b', c2: '#ffffff'}},
  BR: {name: 'EVA Air', text: 'EVA AIR', font: 'sans', fleet: ['A21N', 'B789', 'B77W'],
    body: ['#ffffff', '#e6e9ee'], ink: '#00573f', cheat: ['#00573f', '#f39200'], tail: ['#00573f', '#003c2b'], mark: {shape: 'disc', c: '#f39200'}},
  DTD: {name: 'Dusk Till Dawn', text: 'DUSK TILL DAWN', font: 'condensed', own: true, fleet: ['B38M', 'A21N', 'B789', 'A359', 'B77W', 'A388'],
    body: ['#f1f3f5', '#c5cbd2'], ink: '#2a2f37', cheat: ['#cdb184'], tail: ['#2b3039', '#12151b'], mark: {shape: 'sun', c: '#e6cf9f'}}
};

// Carriers based at each airport (main hub carrier first).
export const HUBS = {
  ATL: ['DL'], PVG: ['MU'], HND: ['NH', 'JL'], DXB: ['EK'], DFW: ['AA'], ORD: ['UA', 'AA'], LHR: ['BA', 'VS'], CAN: ['CZ'],
  DEN: ['UA', 'WN'], IST: ['TK'], LAX: ['UA', 'DL', 'AA'], PEK: ['CA'], DEL: ['AI'], ICN: ['KE'], CDG: ['AF'], MAD: ['IB'],
  KUL: ['MH'], AMS: ['KL'], SZX: ['ZH'], SIN: ['SQ'], BKK: ['TG'], MCO: ['WN', 'B6'], HKG: ['CX'], JFK: ['DL', 'AA', 'B6'],
  FRA: ['LH'], BOM: ['AI'], TFU: ['3U'], BCN: ['VY'], LAS: ['WN'], MIA: ['AA'], CGK: ['GA'], SFO: ['UA'], CLT: ['AA'],
  PKX: ['CZ', 'MU'], DOH: ['QR'], FCO: ['AZ'], PHX: ['AA', 'WN'], JED: ['SV'], SEA: ['AS', 'DL'], MNL: ['PR'], CKG: ['CA', '3U'],
  KMG: ['MU'], SHA: ['MU'], XIY: ['MU'], HGH: ['CA'], YYZ: ['AC'], GRU: ['LA'], TPE: ['CI', 'BR'], SAW: ['PC'], IAH: ['UA'], SYD: ['QF']
};

// Approximate city centres, used to say which side of the aircraft faces the city.
export const CITY = {
  ATL: [-84.39, 33.75], PVG: [121.47, 31.23], HND: [139.70, 35.68], DXB: [55.27, 25.20], DFW: [-96.80, 32.78], ORD: [-87.63, 41.88],
  LHR: [-0.12, 51.51], CAN: [113.26, 23.13], DEN: [-104.99, 39.74], IST: [28.98, 41.01], LAX: [-118.25, 34.05], PEK: [116.40, 39.90],
  DEL: [77.21, 28.61], ICN: [126.98, 37.57], CDG: [2.35, 48.86], MAD: [-3.70, 40.42], KUL: [101.69, 3.14], AMS: [4.90, 52.37],
  SZX: [114.06, 22.54], SIN: [103.85, 1.29], BKK: [100.50, 13.75], MCO: [-81.38, 28.54], HKG: [114.17, 22.30], JFK: [-73.98, 40.75],
  FRA: [8.68, 50.11], BOM: [72.83, 18.94], TFU: [104.07, 30.66], BCN: [2.17, 41.39], LAS: [-115.17, 36.11], MIA: [-80.19, 25.77],
  CGK: [106.83, -6.18], SFO: [-122.42, 37.77], CLT: [-80.84, 35.23], PKX: [116.40, 39.90], DOH: [51.53, 25.29], FCO: [12.50, 41.90],
  PHX: [-112.07, 33.45], JED: [39.17, 21.54], SEA: [-122.33, 47.61], MNL: [120.98, 14.60], CKG: [106.55, 29.56], KMG: [102.71, 25.04],
  SHA: [121.47, 31.23], XIY: [108.94, 34.34], HGH: [120.16, 30.27], YYZ: [-79.38, 43.65], GRU: [-46.63, -23.55], TPE: [121.56, 25.04],
  SAW: [29.03, 40.99], IAH: [-95.37, 29.76], SYD: [151.21, -33.87]
};

// Carriers that could plausibly fly this trip: based at one of its airports, with a type that has the range.
export function airlinesFor(trip, AIRCRAFT) {
  const far = Math.max(...trip.legs.map(l => l.km)), seen = new Set(), list = [];
  for (const code of trip.codes) for (const a of HUBS[code] || []) {
    if (seen.has(a)) continue; seen.add(a);
    if (Math.max(...AIRLINES[a].fleet.map(t => AIRCRAFT[t].range)) >= far * .98) list.push(a);
  }
  list.push('DTD');
  return list;
}
// The airline's type that best suits the longest leg.
export function typeFor(airline, trip, AIRCRAFT, typical) {
  const far = Math.max(...trip.legs.map(l => l.km)), fleet = AIRLINES[airline].fleet;
  if (fleet.includes(typical)) return typical;
  const ok = fleet.filter(t => AIRCRAFT[t].range >= far * 1.02).sort((a, b) => AIRCRAFT[a].range - AIRCRAFT[b].range);
  return ok[0] || fleet.slice().sort((a, b) => AIRCRAFT[b].range - AIRCRAFT[a].range)[0];
}
