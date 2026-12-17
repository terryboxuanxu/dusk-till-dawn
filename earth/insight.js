// Bridges the globe and the route opportunity study (../analysis.html).
// Reads the same JSON the analysis page uses: one file per US airport.
import {airports} from './journey.js?v=3';

const BASE = '../analysis/data/', V = '20261217';
const n0 = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
const n1 = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1});
const CARRIERS = {AA: 'American', DL: 'Delta', UA: 'United', WN: 'Southwest', B6: 'JetBlue', AS: 'Alaska', NK: 'Spirit', F9: 'Frontier',
  G4: 'Allegiant', HA: 'Hawaiian', SY: 'Sun Country', MX: 'Breeze', XP: 'Avelo'};
const PLAN = {
  'daily mainline': 'a daily nonstop on a mainline jet',
  'daily regional jet': 'a daily regional jet',
  'several a week': 'a nonstop several times a week',
  'weekly or seasonal': 'a weekly or seasonal flight',
  'not yet': 'no regular nonstop yet',
  'drive': 'no flight: it is close enough to drive',
};
let index, files = {};
export const analysisIndex = () => index ??= fetch(`${BASE}index.json?v=${V}`).then(r => r.ok ? r.json() : null).catch(() => null);
export const covered = (idx, code) => !!idx?.airports.some(a => a[0] === code);
async function markets(code) {
  const idx = await analysisIndex();
  if (!covered(idx, code)) return null;
  files[code] ??= fetch(`${BASE}ap/${code}.json?v=${V}`).then(r => r.ok ? r.json() : null).catch(() => null);
  const f = await files[code];
  return f && f.markets.map(r => Object.fromEntries(f.columns.map((k, i) => [k, r[i]])));
}
const city = c => (airports[c]?.[0] || index?.names[c]?.[0] || c).split(/[,(/]/)[0].trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

// What the globe draws for one airport: today's nonstops and the biggest markets with none.
export async function gapsFor(code) {
  const ms = await markets(code);
  if (!ms) return null;
  const at = c => airports[c] && {lon: airports[c][1], lat: airports[c][2]};
  const nonstops = ms.filter(m => m.status_now !== 'none' && at(m.other)).sort((a, b) => b.pdew - a.pdew).slice(0, 60)
    .map(m => ({code: m.other, ...at(m.other)}));
  const missing = ms.filter(m => m.status_now === 'none' && m.miles >= 200 && m.pdew >= 10 && at(m.other)).sort((a, b) => b.pdew - a.pdew).slice(0, 10)
    .map(m => ({code: m.other, ...at(m.other), pdew: m.pdew, fare: m.fare, city: city(m.other),
      text: `About ${n0.format(m.pdew)} people a day each way already fly ${code}–${m.other} with a connection, paying $${n0.format(m.fare)} on average. Enough for ${PLAN[m.verdict]}.`}));
  return {origin: code, at: at(code), nonstops, missing};
}

// One plain sentence or two about a searched route, under the route title.
export async function insight(slot, codes) {
  if (!slot) return;
  const a = codes[0], b = codes.at(-1);
  let m = (await markets(a))?.find(x => x.other === b), from = a, to = b;
  if (!m) { m = (await markets(b))?.find(x => x.other === a); [from, to] = [b, a]; }
  if (!m || !slot.isConnected) return;
  const pct = v => n0.format(v * 100) + '%';
  let text;
  if (m.status_now === 'none') {
    text = m.miles < 200
      ? `No regular nonstop: at ${n0.format(m.miles)} miles most people drive. About ${n0.format(m.pdew)} a day each way fly it with a connection.`
      : `<b>No regular nonstop.</b> About ${n0.format(m.pdew)} people a day each way already make this trip with a connection, paying $${n0.format(m.fare)} on average. That is enough for ${PLAN[m.verdict]}.`;
  } else {
    text = `About ${n0.format(m.pdew)} people a day each way travel between ${esc(city(from))} and ${esc(city(to))}, with about ${n1.format(m.weekly_now)} nonstops a week each way.`;
    if (m.fare_index >= 1.3 && m.top_share >= .8)
      text += ` <b>Fares run ${pct(m.fare_index - 1)} above US routes of similar length</b>, and ${CARRIERS[m.top_carrier] || m.top_carrier} sells ${pct(m.top_share)} of tickets.`;
    else if (m.seats_study && m.pdew / m.seats_study >= .8)
      text += ` <b>Local travellers alone would fill ${pct(m.pdew / m.seats_study)} of the nonstop seats</b>, so the route could take more flights.`;
    else text += ` Average fare $${n0.format(m.fare)}.`;
  }
  slot.innerHTML = `<p class="insight-head">Route insight · US ticket and flight data</p><p>${text}</p>
    <a href="../analysis.html?airport=${esc(from)}">Where should ${esc(from)} fly next? →</a>`;
  slot.hidden = false;
}
