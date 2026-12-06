// Airlines that fly each route nonstop, their fleets, and real photos of their aircraft.
// Route operators come from Wikipedia's airport pages; photos from Wikimedia Commons (credited where shown).
import {AIRLINES, OPERATORS, PHOTOS} from './airline-data.js?v=3';
export {AIRLINES, PHOTOS};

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

export const operatorsFor = (a, b) => OPERATORS[[a, b].sort().join('-')] || [];
// The type most likely on this flight: the suggested one if the fleet has it, else the smallest that has the range.
export function typeFor(fleet, trip, AIRCRAFT, typical) {
  if (fleet.includes(typical)) return typical;
  const far = Math.max(...trip.legs.map(l => l.km));
  const ok = fleet.filter(t => AIRCRAFT[t].range >= far * 1.02).sort((a, b) => AIRCRAFT[a].range - AIRCRAFT[b].range);
  return ok[0] || fleet.slice().sort((a, b) => AIRCRAFT[b].range - AIRCRAFT[a].range)[0] || typical;
}
