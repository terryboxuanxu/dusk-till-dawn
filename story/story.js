// Home page presentation. One scroll gesture or key press moves one slide; the globe flies to a new
// view and the charts play as each slide arrives. Every number comes from the same JSON as the
// analysis page, for any of the 283 US airports in the study (PHL by default, ?origin=CODE to share).
// GSAP tweens the globe, text and charts; GSAP Observer turns touch swipes into slide changes.
import {createGlobe} from './globe.js?v=4';

const {gsap, Observer} = window;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const nf = d => new Intl.NumberFormat('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
const n0 = nf(0).format, n1 = nf(1).format;
const V = '20261217', DEFAULT = 'PHL';
const CARRIERS = {AA: 'American', DL: 'Delta', UA: 'United', WN: 'Southwest', AS: 'Alaska', G4: 'Allegiant', B6: 'JetBlue', MX: 'Breeze', XP: 'Avelo', HA: 'Hawaiian', F9: 'Frontier', NK: 'Spirit', SY: 'Sun Country', '3M': 'Silver Airways', LF: 'Contour'};
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const VERDICTS = {
  'daily mainline': 'Enough for a daily nonstop.',
  'daily regional jet': 'Enough for a daily regional jet.',
  'several a week': 'Enough for a nonstop several times a week.',
  'weekly or seasonal': 'Enough for a weekly or seasonal flight.',
  'not yet': 'Not enough for a regular nonstop yet.',
};
// Verdicts that justify pitching a new nonstop, and short labels for the answer table.
const LAUNCH = new Set(['daily mainline', 'daily regional jet', 'several a week']);
const SHORT = {'daily mainline': 'daily nonstop', 'daily regional jet': 'daily regional jet', 'several a week': 'several a week', 'weekly or seasonal': 'weekly or seasonal', 'not yet': 'not enough yet'};
// The lower 48, so national slides frame the whole country.
const US = [[-124.6, 48.4], [-122.4, 37.8], [-117.1, 32.6], [-97.4, 25.9], [-80.2, 25.2], [-81, 31], [-67, 44.8], [-95, 49]].map(([lon, lat]) => ({lon, lat}));
const rad = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const html = document.documentElement;
html.classList.add('js');
if (reduce) html.classList.add('reduce');
const globe = createGlobe($('#globe'), {reduce});
const S = globe.state;
const slides = $$('.slide'), N = slides.length;
const dlg = $('#picker');
let idx, places, D, K = [], cur = -1, busy = false;

/* ---------- Data ---------- */
const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json() });
const files = {};
const airportFile = code => files[code] ||= json(`analysis/data/ap/${code}.json?v=${V}`);
const at = code => { const p = places[code]; return p ? {lon: p[1], lat: p[2]} : null };
const fullName = code => idx.names[code]?.[0] || code;
// "Honolulu, Oahu" -> "Honolulu", "Allentown/Bethlehem" -> "Allentown", for titles and labels.
const city = code => fullName(code).split(/,|\s*\/\s*/)[0].trim();
const carrier = code => CARRIERS[code] || (code === '99' ? '' : code);
const trips = t => t >= 1e6 ? n1(t / 1e6) + 'M' : t >= 1e4 ? n0(t / 1e3) + 'K' : n0(t);

function model(code, ap) {
  const A = idx.assumptions, byP = (a, b) => b.pdew - a.pdew;
  const markets = ap.markets.map(r => Object.fromEntries(ap.columns.map((k, i) => [k, r[i]])));
  const row = idx.airports.find(a => a[0] === code), stat = Object.fromEntries(idx.columns.map((k, i) => [k, row[i]]));
  const served = markets.filter(m => m.status_now !== 'none').sort(byP);
  // Unserved: under one flight a week today, beyond driving distance, and on the map.
  const open = markets.filter(m => m.status_now === 'none' && m.miles >= A.drive_miles && at(m.other)).sort(byP);
  const focus = open[0] || null, sized = open.filter(m => m.pdew >= 3);
  const gaps = sized.slice(0, 10);
  if (focus && !gaps.includes(focus)) gaps.unshift(focus);
  // The answer: markets beyond driving distance with no nonstop today whose travelers could fill a
  // plane several times a week or more, largest first (the analysis page counts the same set).
  // Fewer than three? The next largest markets with no nonstop fill the table, marked as not ready.
  const launch = markets.filter(m => m.status_now === 'none' && m.miles >= A.drive_miles && LAUNCH.has(m.verdict)).sort(byP);
  const picks = [...launch.slice(0, 3), ...sized.filter(m => !LAUNCH.has(m.verdict)).slice(0, Math.max(0, 3 - launch.length))];
  // The rule of thumb, worked through for the largest unserved market (or the largest market if none).
  const subject = focus || served[0] || markets[0];
  let rule = null;
  if (subject) {
    const rj = subject.verdict === 'daily regional jet', seats = rj ? A.rj_seats : subject.miles > A.longhaul_miles ? A.longhaul_seats : A.mainline_seats;
    rule = {m: subject, seats, per: seats * A.load_factor, week: subject.pdew * 7, flights: subject.pdew * 7 / (seats * A.load_factor)};
  }
  // Fares: a served route where one airline sells most tickets and fares run 30% over the US curve;
  // failing that, the route that runs highest over the curve.
  const big = markets.filter(m => m.pdew >= 10 && m.fare && m.fare_index && at(m.other));
  const one = big.filter(m => m.status_now !== 'none' && m.fare_index >= 1.3 && m.top_share >= .8).sort(byP)[0];
  const high = one ? null : big.slice().sort((a, b) => b.fare_index - a.fare_index)[0];
  const premium = one || (high && high.fare_index >= 1.15 ? high : null);
  return {code, city: city(code), markets, stat, served, open, focus, sized, gaps, launch, picks, rule, premium, fareMode: one ? 'one' : premium ? 'high' : 'flat'};
}

/* ---------- Text ---------- */
// Headings rise word by word from behind a mask. Text nodes split into words; inline elements
// (live numbers, the city button) rise as one piece.
function wrap(el) {
  for (const node of [...el.childNodes]) {
    if (node.nodeType === 3) {
      const parts = node.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
      for (const p of parts) {
        if (!p) continue;
        if (/^\s+$/.test(p)) { frag.append(' '); continue }
        const w = document.createElement('span'), i = document.createElement('span');
        w.className = 'w'; i.textContent = p; w.append(i); frag.append(w);
      }
      node.replaceWith(frag);
    } else if (node.nodeType === 1 && !node.classList.contains('w')) {
      const w = document.createElement('span'), i = document.createElement('span');
      w.className = 'w'; node.replaceWith(w); i.append(node); w.append(i);
    }
  }
}
function set(k, v, count) {
  for (const el of $$(`[data-k="${k}"]`)) {
    el.textContent = v;
    if (el.classList.contains('split')) wrap(el);
    if (count) { el.dataset.count = count[0]; el.dataset.dec = count[1] }
  }
}
const list = names => names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
const cap = s => s[0].toUpperCase() + s.slice(1), num = n => WORDS[n] || n0(n);
// Ticket spend as [value, decimals, unit]: $23M, $4.3M, $640K.
const money = v => v >= 1e9 ? [v / 1e9, 1, 'B'] : v >= 1e7 ? [v / 1e6, 0, 'M'] : v >= 1e6 ? [v / 1e6, 1, 'M'] : [v / 1e3, 0, 'K'];
const READY = 'the travelers for a nonstop several times a week or more';

// The answer table: market, travelers a day each way, ticket spend a year, top seller.
function answer() {
  const box = $('#picks');
  box.hidden = !D.picks.length;
  $('ol', box).innerHTML = D.picks.map(m => {
    const who = carrier(m.top_carrier), p = m.pdew, pd = p < 10 ? 1 : 0, spend = m.fare ? money(m.pdew * 2 * 365 * m.fare) : null;
    return `<li class="anim${LAUNCH.has(m.verdict) ? '' : ' watch'}"><span class="mk"><b>${esc(city(m.other))}<em>${m.other}</em></b><small>${n0(m.miles)} miles · ${SHORT[m.verdict] || esc(m.verdict)}</small></span>` +
      `<span class="num"><span data-count="${p}" data-dec="${pd}">${nf(pd).format(p)}</span><span class="sr"> travelers a day each way</span></span>` +
      `<span class="num">${spend ? `$<span data-count="${spend[0]}" data-dec="${spend[1]}">${nf(spend[1]).format(spend[0])}</span>${spend[2]}<span class="sr"> in tickets a year</span>` : '–'}</span>` +
      `<span class="who">${who ? `<b>${esc(who)}</b> ${n0(m.top_share * 100)}%<span class="sr"> of tickets</span>` : '–'}</span></li>`;
  }).join('');
}

function fill() {
  const {code, stat, focus, rule, premium} = D, place = D.city, A = idx.assumptions;
  document.title = `Where should ${place} fly next? · Dusk Till Dawn`;
  set('code', code); set('city', place); set('airports', n0(idx.airports.length));
  for (const a of $$('[data-k="analysis-link"]')) a.href = code === DEFAULT ? 'analysis.html' : `analysis.html?airport=${code}`;
  const [q1, q2] = idx.demand.quarters, y = q => Math.floor(q / 10), q = v => v % 10;
  set('demand', `${MONTHS[(q(q1) - 1) * 3]} ${y(q1)} to ${MONTHS[q(q2) * 3 - 1]} ${y(q2)}`);
  const [sy, sm] = idx.supply_now.from.split('-').map(Number), [ty, tm] = idx.supply_now.to.split('-').map(Number);
  set('supply', `${MONTHS[sm - 1].slice(0, 3)} ${sy} to ${MONTHS[tm - 1].slice(0, 3)} ${ty}`);

  // The answer, first
  const L = D.launch.length;
  if (L) {
    const shown = Math.min(L, 3), rest = D.picks.length - shown;
    set('ans-title', `${cap(WORDS[shown])} nonstop${shown > 1 ? 's' : ''} ${place} should pitch to airlines.`);
    set('ans-body', L > 3
      ? `${cap(num(L))} markets have ${READY}, and no nonstop today. These are the three largest.`
      : `${L === 1 ? 'One market has' : `${cap(num(L))} markets have`} ${READY}, and no nonstop today.${rest ? ` The next largest ${rest > 1 ? 'are' : 'is'} not there yet.` : ''}`);
  } else if (D.picks.length) {
    set('ans-title', `No market from ${place} is ready for a new nonstop yet.`);
    set('ans-body', 'None of its markets without a nonstop has the travelers for one several times a week. These come closest.');
  } else {
    set('ans-title', `Every market from ${place} with real volume already has a nonstop.`);
    set('ans-body', 'The case to make here is more seats on the routes that already fly. The analysis page ranks the fullest ones.');
  }
  answer();

  // 1 · Demand and 2 · Supply
  const t = stat.od_trips;
  if (t >= 1e6) { set('trips', n1(t / 1e6), [t / 1e6, 1]); set('trips-unit', 'million') }
  else if (t >= 1e4) { set('trips', n0(t / 1e3), [t / 1e3, 0]); set('trips-unit', 'thousand') }
  else { set('trips', n0(t), [t, 0]); set('trips-unit', '') }
  set('markets', n0(stat.markets));
  set('nonstops', n0(stat.nonstops), [stat.nonstops, 0]);

  // 3 · The gap
  if (focus) {
    const fc = city(focus.other), daily = focus.pdew >= 3;
    set('gap-title', daily
      ? `Every day, about ${n0(focus.pdew)} people fly between ${place} and ${fc}.`
      : `Every week, about ${n0(focus.pdew * 7)} people fly between ${place} and ${fc}.`);
    const how = focus.nonstop_share < .1 ? 'Almost all of them change planes somewhere' : focus.nonstop_share < .5 ? 'Most of them change planes somewhere' : 'A nonstop flew in the ticket year, but it no longer runs every week';
    set('gap-body', `There is no regular nonstop. ${how}${focus.fare ? `, and they pay $${n0(focus.fare)} on average` : ''}.`);
  } else {
    set('gap-title', `Every market from ${place} with real volume already has a nonstop.`);
    set('gap-body', 'Beyond driving distance, every destination travelers choose is served at least weekly.');
  }
  const others = D.sized.filter(m => m !== focus).map(m => city(m.other)), k = D.sized.length;
  set('gaps-kicker', focus ? `Not only ${city(focus.other)}` : 'The largest gaps');
  if (k >= 2) {
    set('gaps-title', `The ${k >= 10 ? 'ten' : WORDS[k]} largest markets from ${code} with no nonstop.`);
    // Tie the ten largest back to the answer: how many of them clear the bar for a nonstop.
    const shown = others.slice(0, 5), tie = L && D.launch.every(m => D.gaps.includes(m))
      ? `${L === D.gaps.length ? `All ${num(L)} have` : L === 1 ? 'One of them has' : `${cap(num(L))} of them have`} ${READY}.`
      : 'Each dashed line already has travelers. What it lacks is a flight.';
    set('gaps-body', `${others.length > 5 ? shown.join(', ') + ' and more' : list(shown)}. ${tie}`);
  } else {
    set('gaps-title', focus ? `Beyond ${city(focus.other)}, no market from ${code} has three travelers a day without a nonstop.` : `No market from ${code} has three travelers a day without a nonstop.`);
    set('gaps-body', 'Most of its demand is already served, or too thin for a regular flight.');
  }

  // 4 · Could they fill a plane?
  if (rule) {
    const p = rule.m.pdew, pd = p < 10 ? 1 : 0;
    set('rule-title', `Is ${nf(pd).format(p)} a day enough for a plane?`);
    set('f-pdew', nf(pd).format(p), [p, pd]); set('f-week', n0(rule.week), [rule.week, 0]);
    set('f-seats', n0(rule.seats)); set('f-per', n0(rule.per), [rule.per, 0]);
    set('f-flights', n1(rule.flights), [rule.flights, 1]);
    set('f-verdict', VERDICTS[rule.m.verdict] || VERDICTS['not yet']);
    set('f-route', `${code}–${city(rule.m.other)} · ${n0(rule.m.miles)} miles`);
  }

  // 5 · Fares
  if (premium) {
    const pc = city(premium.other), who = carrier(premium.top_carrier);
    set('fare-kicker', D.fareMode === 'one' ? '5 · When one airline sets the price' : '5 · Where fares run high');
    set('fare-title', `${code}–${pc} costs ${n0((premium.fare_index - 1) * 100)}% more than US routes of similar length.`);
    set('fare-body', `Travelers pay $${n0(premium.fare)} for ${n0(premium.miles)} miles${who ? `, and ${who} sells ${n0(premium.top_share * 100)}% of the tickets` : ''}.`);
  } else {
    set('fare-kicker', '5 · Fares by distance');
    set('fare-title', `Fares from ${code} sit close to the US average.`);
    set('fare-body', `No market with ten or more travelers a day costs over 15% more than US routes of similar length.`);
  }
  set('curve-n', n0(idx.fare_curve.n));
  const bt = Object.fromEntries(idx.backtest.map(([v, n, k]) => [v, k / n]));
  if (bt.daily && bt['not yet']) set('lift', n0(bt.daily / bt['not yet']));
  void A;
}

/* ---------- Charts ---------- */
const tip = $('#tip');
function showTip(markup, x, y) {
  tip.innerHTML = markup; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(innerWidth - w - 10, x + 14) + 'px';
  tip.style.top = (y + h + 20 > innerHeight ? y - h - 12 : y + 14) + 'px';
}
const hideTip = () => { tip.hidden = true };

// The cabin, drawn to scale: 76 seats four across, 160 or 190 six across, filling to 80%.
// Seats sit inside the hull with room for the rounded tail (left) and nose (right).
function seats(el, n) {
  const across = n <= 100 ? 4 : 6, rows = Math.ceil(n / across), s = 9, g = 3, aisle = 8, tail = 30, nose = 40, padY = 9;
  const len = r => tail + r * (s + g) - g + nose, W = len(rows), H = padY * 2 + across * (s + g) - g + aisle, full = len(Math.ceil(190 / 6));
  const r0 = H / 2;
  let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:${(W / full * 100).toFixed(1)}%" aria-hidden="true"><path class="hull" d="M${r0} 1H${W - nose}C${W - 8} 1 ${W - 1} ${H * .3} ${W - 1} ${r0}C${W - 1} ${H * .7} ${W - 8} ${H - 1} ${W - nose} ${H - 1}H${r0}A${r0 - 1} ${r0 - 1} 0 0 1 ${r0} 1Z"/>`;
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / across), c = i % across;
    svg += `<rect class="seat" x="${W - nose - (r + 1) * (s + g) + g}" y="${padY + c * (s + g) + (c >= across / 2 ? aisle : 0)}" width="${s}" height="${s}" rx="2.5"/>`;
  }
  const fillTo = Math.round(n * idx.assumptions.load_factor);
  el.innerHTML = svg + `</svg><p class="seatcount"><b data-seat>0</b> of ${n} seats filled</p>`;
  const rects = $$('.seat', el), out = $('[data-seat]', el);
  el.setAttribute('aria-label', `A ${n}-seat plane with ${fillTo} seats filled, which is 80% full`);
  return p => { const k = Math.round(p * fillTo); rects.forEach((r, i) => r.classList.toggle('on', i < k)); out.textContent = k };
}

// Flights a week as planes on a week grid: one row is one flight a day.
const PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15.5v-1.8l-8-5V3.6a1.5 1.5 0 0 0-3 0v5.1l-8 5v1.8l8-2.5v5l-2 1.5V21l3.5-1 3.5 1v-1.5l-2-1.5v-5z"/></svg>';
function week(el, flights) {
  const total = Math.min(21, Math.ceil(flights)), rows = Math.max(1, Math.ceil(total / 7));
  let s = '<div class="days">' + ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span>${d}</span>`).join('') + '</div><div class="planes">';
  for (let i = 0; i < rows * 7; i++) s += `<i class="pl" data-i="${i}">${PLANE}</i>`;
  el.innerHTML = s + '</div>';
  const icons = $$('.pl', el);
  icons.forEach((p, i) => p.style.setProperty('--f', clamp(flights - i, 0, 1)));
  return p => icons.forEach((ic, i) => { const on = clamp(p * total - i, 0, 1); ic.style.setProperty('--in', on) });
}

// Fare against distance for every market from the origin, with the US fare curve.
function fares(el) {
  let draw = () => {}, last = 0, width = 0;
  const build = force => {
    const W = Math.round(el.clientWidth) || 560;
    if (!force && Math.abs(W - width) < 24) return;
    width = W; draw = fareChart(el, W); draw(last);
  };
  new ResizeObserver(() => build()).observe(el);
  return {rebuild: () => build(true), set: p => { last = p; draw(p) }};
}
function fareChart(el, W) {
  const pts = D.markets.filter(m => m.fare && m.miles).sort((a, b) => a.miles - b.miles), code = D.code, hot = D.premium?.other;
  const maxMiles = Math.max(1500, ...pts.map(m => m.miles)), xMax = Math.min(6000, Math.ceil(maxMiles / 1000) * 1000);
  // A few very pricey markets would flatten the rest, so the axis stops at the 98th percentile.
  const sorted = pts.map(m => m.fare).sort((a, b) => a - b), p98 = sorted[Math.floor((sorted.length - 1) * .98)] || 300;
  const yMax = clamp(Math.ceil(Math.max(300, p98, D.premium?.fare || 0) / 100) * 100, 300, 1000);
  const H = Math.round(clamp(innerHeight * .3, 200, 290)), L = 46, R = 12, T = 14, B = 30;
  const x = v => L + Math.min(v, xMax) / xMax * (W - L - R), y = v => T + (1 - Math.min(v, yMax) / yMax) * (H - T - B);
  const {alpha, beta} = idx.fare_curve, curve = m => Math.exp(alpha) * m ** beta;
  const step = yMax > 600 ? 200 : 100;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Average fare against distance for every market from ${code}, with the US average fare curve.">`;
  for (let v = 0; v <= yMax; v += step) s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">$${v}</text>`;
  const ticks = xMax / 1000 <= 6 ? Array.from({length: xMax / 1000 + 1}, (_, i) => i * 1000) : [0, xMax / 2, xMax];
  for (const v of ticks) s += `<text class="axis" x="${x(v)}" y="${H - 10}" text-anchor="${v === xMax ? 'end' : 'middle'}">${v ? n0(v) : '0'}${v === xMax ? ' miles' : ''}</text>`;
  let d = '';
  for (let m = 100; m <= xMax; m += 50) d += (d ? 'L' : 'M') + x(m).toFixed(1) + ' ' + y(curve(m)).toFixed(1);
  s += `<path class="curve" d="${d}" pathLength="1"/><text class="axis curve-label" x="${x(xMax * .82)}" y="${y(curve(xMax * .82)) + 22}" text-anchor="middle">US average</text>`;
  pts.forEach((m, i) => {
    const isHot = m.other === hot, one = m.top_share >= .8 && m.fare_index >= 1.3;
    s += `<circle class="pt${isHot ? ' hot' : one ? ' one' : ''}" data-i="${i}" cx="${x(m.miles).toFixed(1)}" cy="${y(m.fare).toFixed(1)}" r="${isHot ? 6 : 3.2}"/>`;
  });
  const p = pts.find(m => m.other === hot);
  if (p) {
    const right = x(p.miles) < W * .6, tx = x(p.miles) + (right ? 34 : -34);
    s += `<g class="callout"><line x1="${x(p.miles)}" y1="${y(p.fare) - 9}" x2="${tx - (right ? 4 : -4)}" y2="${y(p.fare) - 42}"/><text x="${tx}" y="${y(p.fare) - 44}" text-anchor="${right ? 'start' : 'end'}">${esc(city(p.other))} · $${n0(p.fare)}</text></g>`;
  }
  el.innerHTML = s + '</svg>';
  const svg = $('svg', el), dots = $$('.pt', el), path = $('.curve', el), callout = $('.callout', el);
  svg.addEventListener('pointermove', e => {
    const b = svg.getBoundingClientRect(), k = b.width / W, mx = (e.clientX - b.left) / k, my = (e.clientY - b.top) / k;
    let best = null, dist = 16 / k;
    pts.forEach((m, i) => { if (dots[i].style.opacity === '0') return; const dd = Math.hypot(x(m.miles) - mx, y(m.fare) - my); if (dd < dist) { dist = dd; best = m } });
    if (!best) return hideTip();
    const who = carrier(best.top_carrier);
    showTip(`<b>${code}–${best.other} · ${esc(city(best.other))}</b><span>$${n0(best.fare)} average fare · ${n0(best.miles)} miles</span><span>${n0(Math.abs(best.fare_index - 1) * 100)}% ${best.fare_index >= 1 ? 'above' : 'below'} the US average for its distance</span>${who ? `<span>${who} sells ${n0(best.top_share * 100)}% of tickets</span>` : ''}`, e.clientX, e.clientY);
  });
  svg.addEventListener('pointerleave', hideTip);
  return p => {
    const shown = Math.round(Math.min(1, p / .55) * dots.length);
    dots.forEach((c, i) => { c.style.opacity = i < shown ? '' : '0' });
    path.style.strokeDashoffset = 1 - clamp((p - .2) / .5, 0, 1);
    const h = clamp((p - .65) / .25, 0, 1);
    svg.style.setProperty('--hot', h);
    if (callout) callout.style.opacity = h;
  };
}

function backtest(el) {
  const labels = {'daily': 'Daily-sized', 'several a week': 'Several a week', 'weekly or seasonal': 'Weekly or seasonal', 'not yet': 'Not yet'};
  const rows = idx.backtest.map(([v, n, k]) => ({v, n, k, r: k / n})), top = Math.max(...rows.map(d => d.r));
  el.innerHTML = `<div class="bars" role="img" aria-label="${rows.map(d => `${labels[d.v]}: ${n1(d.r * 100)}% got a nonstop`).join('. ')}">` + rows.map((d, i) => `
    <div class="bar" data-i="${i}"><span class="name">${labels[d.v] || d.v}</span><span class="track"><i style="--w:${d.r / top};--c:var(--o${i + 1})"></i></span><span class="val"><b data-to="${d.r * 100}">0.0</b>%</span></div>`).join('') + '</div>';
  const bars = $$('.bar', el);
  bars.forEach((b, i) => {
    const d = rows[i];
    b.addEventListener('pointerenter', e => showTip(`<b>${labels[d.v]}</b><span>${n0(d.n)} markets with no nonstop</span><span>${n0(d.k)} had one in the latest year (${n1(d.r * 100)}%)</span>`, e.clientX, e.clientY));
    b.addEventListener('pointerleave', hideTip);
  });
  return p => bars.forEach((b, i) => {
    const t = clamp((p - i * .12) / .5, 0, 1);
    b.style.setProperty('--p', t);
    const v = $('[data-to]', b); v.textContent = n1(t * v.dataset.to);
  });
}

const charts = {seats: () => {}, week: () => {}, fares: null, backtest: () => {}};
function buildCharts() {
  if (D.rule) { charts.seats = seats($('#seats'), D.rule.seats); charts.week = week($('#week'), D.rule.flights) }
  charts.fares ||= fares($('#fares'));
  charts.fares.rebuild();
}

/* ---------- Globe views ---------- */
const vec = (p, h = 1) => [Math.cos(p.lat * rad) * Math.cos(p.lon * rad) * h, Math.cos(p.lat * rad) * Math.sin(p.lon * rad) * h, Math.sin(p.lat * rad) * h];
// The top of a route's arc, so a long route's bulge stays in the frame.
function apex(a, b) {
  const A = vec(a), B = vec(b), d = Math.acos(clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1)), m = [A[0] + B[0], A[1] + B[1], A[2] + B[2]];
  const len = Math.hypot(...m) || 1, h = 1 + .08 * d + .012;
  return {v: m.map(c => c / len * h)};
}
// Camera that fits points into the open part of the screen (right of the text card).
// R is the Earth's radius as a share of the window's shorter side; cx, cy place its centre.
function fit(points, {x0 = .45, x1 = .96, y0 = .16, y1 = .9, pad = .84, rMin = .42, rMax = 2.6} = {}) {
  const W = innerWidth, H = innerHeight, m = Math.min(W, H);
  const vs = points.filter(Boolean).map(p => p.v || vec(p));
  const c = vs.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]), len = Math.hypot(...c) || 1;
  const lon = Math.atan2(c[1], c[0]), lat = Math.asin(c[2] / len);
  const cl = Math.cos(lon), sl = Math.sin(lon), cp = Math.cos(lat), sp = Math.sin(lat);
  let xa = Infinity, xb = -Infinity, ya = Infinity, yb = -Infinity;
  for (const [X, Y, Z] of vs) {
    const u = X * cl + Y * sl, x = Y * cl - X * sl, y = cp * Z - sp * u, z = sp * Z + cp * u;
    if (z < -.05) continue;
    xa = Math.min(xa, x); xb = Math.max(xb, x); ya = Math.min(ya, y); yb = Math.max(yb, y);
  }
  const w = Math.max(xb - xa, .02), h = Math.max(yb - ya, .02);
  const R = clamp(Math.min((x1 - x0) * W / w, (y1 - y0) * H / h) * pad, rMin * m, rMax * m);
  const bx = (xa + xb) / 2, by = (ya + yb) / 2;
  return {lon: lon / rad, lat: lat / rad, R: R / m, cx: ((x0 + x1) / 2 * W - R * bx) / W, cy: ((y0 + y1) / 2 * H + R * by) / H};
}

function keys() {
  const o = at(D.code), route = m => { const p = at(m.other); return p ? [p, apex(o, p)] : [] };
  const wide = {x0: .54};
  const demand = fit([o, ...D.markets.slice().sort((a, b) => b.pdew - a.pdew).slice(0, 40).map(m => at(m.other))]);
  const supply = fit([o, ...D.served.slice(0, 30).flatMap(route)]);
  const gapsPts = D.gaps.flatMap(route), net = [o, ...D.served.slice(0, 25).flatMap(route), ...gapsPts];
  const focus = D.focus ? [o, ...route(D.focus)] : [o, ...gapsPts];
  const picks = D.picks.flatMap(route);
  const rule = D.rule ? [o, ...route(D.rule.m)] : focus;
  const premium = D.premium ? [o, ...route(D.premium)] : net;
  const nation = fit([...US, o], wide);
  const final = fit(net);
  final.R *= .88;
  const base = {spin: 0, phl: 1, dem: 1, demA: 0, ns: 1, nsA: .3, smf: 0, gaps: 1, gapsA: 1, ind: 0, pick: 0, dim: 0, minX: .43};
  return [
    {...base, lon: o.lon - 8, lat: -34, R: 1.2, cx: .5, cy: 1.9, phl: 0, dem: 0, ns: 0, gaps: 0, demA: 1, nsA: 1},
    {...base, ...fit(picks.length ? [o, ...picks] : [o], {...wide, x1: .9, rMax: 2.3}), dem: 0, ns: 0, gaps: 0, pick: 1, minX: .52},
    {...base, ...fit([o], {rMax: 1.45}), dem: 0, ns: 0, gaps: 0},
    {...base, ...demand, ns: 0, gaps: 0, demA: 1},
    {...base, ...supply, gaps: 0, demA: .3, nsA: 1},
    {...base, ...fit(focus, {rMax: 2.3}), gaps: 0, demA: .12, smf: 1},
    {...base, ...fit(D.gaps.length ? [o, ...gapsPts] : focus, {rMax: 2.3}), demA: .1, nsA: .28},
    {...base, ...fit(rule, {...wide, rMax: 2.3}), nsA: .18, gapsA: .3, smf: 1, dim: .25, minX: .52},
    {...base, ...fit(premium, {...wide, rMax: 2.3}), nsA: D.premium ? .25 : .5, gapsA: D.premium ? 0 : .3, ind: D.premium ? 1 : 0, dim: .15, minX: .52},
    {...base, ...nation, nsA: .45, gapsA: .7, dim: .3, minX: .52},
    {...base, ...nation, nsA: .2, gapsA: .25, dim: .5, minX: .52},
    {...base, ...final, demA: .25, nsA: .6},
  ];
}

function routes() {
  const premium = D.premium && {code: D.premium.other, label: `${city(D.premium.other)} · $${n0(D.premium.fare)}`};
  const picks = D.picks.map(m => ({code: m.other, label: city(m.other), ready: LAUNCH.has(m.verdict)}));
  globe.routes({origin: D.code, city: D.city, at, markets: D.markets, nonstops: D.served, gaps: D.gaps, focus: D.focus && {code: D.focus.other, label: city(D.focus.other)}, premium, picks});
}

// The star field drifts a little as the camera turns.
const stars = (() => {
  const c = document.createElement('canvas'), s = 1024; c.width = c.height = s;
  const g = c.getContext('2d');
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 620; i++) {
    g.globalAlpha = .12 + rnd() * .5; g.fillStyle = rnd() > .88 ? '#ffe6cc' : '#dce8ff';
    g.beginPath(); g.arc(rnd() * s, rnd() * s, rnd() ** 4 * 1.2 + .3, 0, 7); g.fill();
  }
  const el = document.createElement('div'); el.className = 'stars';
  el.style.backgroundImage = `url(${c.toDataURL()})`;
  $('#globe').prepend(el);
  return el;
})();
function draw() {
  globe.draw();
  stars.style.backgroundPosition = `${(-(S.lon + S.spin) * 6).toFixed(1)}px ${(S.lat * 6 - S.cy * 120).toFixed(1)}px`;
}

const GROW = {dem: 2.4, ns: 2.2, gaps: 2, smf: 1.6, ind: 1.4, pick: 1.8};
const CAMERA = ['lat', 'R', 'cx', 'cy', 'dim', 'phl', 'demA', 'nsA', 'gapsA', 'minX'];
const tweens = {};
function fly(i, {fromBelow = false} = {}) {
  const k = K[i], d = reduce ? 0 : 1;
  globe.auto.on = !reduce && i === 0;
  if (i !== 0 && S.spin) { S.lon += S.spin; S.spin = 0 }
  const lon = k.lon + 360 * Math.round((S.lon - k.lon) / 360);
  tweens.camera?.kill();
  const to = Object.fromEntries(CAMERA.map(p => [p, k[p]]));
  if (fromBelow) S.cy = k.cy + .5;
  tweens.camera = gsap.to(S, {lon, ...to, duration: (fromBelow ? 2.6 : 1.7) * d, ease: fromBelow ? 'power3.out' : 'power3.inOut', onUpdate: draw});
  for (const [p, t] of Object.entries(GROW)) {
    if (k[p] === S[p]) continue;
    const up = k[p] > S[p];
    tweens[p]?.kill();
    tweens[p] = gsap.to(S, {[p]: k[p], duration: (up ? t : .45) * d, delay: up ? .8 * d : 0, ease: up ? 'power2.out' : 'power2.in', onUpdate: draw});
  }
}
function retract() {
  return Promise.all(Object.keys(GROW).map(p => { tweens[p]?.kill(); return (tweens[p] = gsap.to(S, {[p]: 0, duration: reduce ? 0 : .45, ease: 'power2.in', onUpdate: draw})) }));
}

/* ---------- Slides ---------- */
const plays = [];
function play(fn, duration, delay, ease = 'power1.inOut') {
  if (reduce) return fn(1);
  fn(0);
  const o = {p: 0};
  plays.push(gsap.to(o, {p: 1, duration, delay, ease, onUpdate: () => fn(o.p)}));
}
const enterHooks = {
  7: () => { play(charts.seats, 1.4, .7); play(charts.week, 1.1, 1.7, 'power2.out') },
  8: () => play(charts.fares.set, 2.4, .55, 'none'),
  9: () => play(charts.backtest, 1.8, .55, 'none'),
};
function counters(slide) {
  for (const el of $$('[data-count]', slide)) {
    const to = +el.dataset.count, f = nf(+el.dataset.dec || 0).format;
    if (reduce || !to) { el.textContent = f(to); continue }
    const o = {v: 0};
    el.textContent = f(0);
    plays.push(gsap.to(o, {v: to, duration: 1.6, delay: .45, ease: 'power2.out', onUpdate: () => { el.textContent = f(o.v) }}));
  }
}

function enter(i, dir) {
  const slide = slides[i], card = $('.card', slide);
  slide.classList.add('on');
  slide.removeAttribute('aria-hidden');
  gsap.set(card, {autoAlpha: 1, y: 0});
  const words = $$('.w > span', card), parts = $$('.anim', card);
  if (reduce) { gsap.set(words, {yPercent: 0}); gsap.set(parts, {autoAlpha: 1, y: 0}) }
  else {
    gsap.fromTo(words, {yPercent: 118 * dir}, {yPercent: 0, duration: 1, ease: 'power4.out', stagger: .032, delay: .05, overwrite: true});
    gsap.fromTo(parts, {autoAlpha: 0, y: 28 * dir}, {autoAlpha: 1, y: 0, duration: .85, ease: 'power3.out', stagger: .075, delay: .28, overwrite: true});
  }
  counters(slide);
  enterHooks[i]?.();
}
function leave(i, dir) {
  const slide = slides[i], card = $('.card', slide);
  hideTip();
  plays.splice(0).forEach(t => t.kill());
  return gsap.to(card, {autoAlpha: 0, y: -40 * dir, duration: reduce ? 0 : .42, ease: 'power2.in', overwrite: true}).then(() => {
    slide.classList.remove('on');
    slide.setAttribute('aria-hidden', 'true');
  });
}

const dots = $('.dots'), counter = $('.counter b'), bar = $('.progress i'), header = $('.top');
function mark(i) {
  html.dataset.slide = i;
  html.classList.toggle('wide', !!$('.card.wide', slides[i]));
  header.classList.toggle('solid', i > 0);
  $$('button', dots).forEach((b, j) => b.toggleAttribute('aria-current', j === i));
  counter.textContent = i + 1;
  bar.style.transform = `scaleX(${i / (N - 1)})`;
  $('[data-act="prev"]').disabled = i === 0; $('[data-act="next"].pager-next').disabled = i === N - 1;
  const u = new URL(location.href);
  u.hash = i ? `slide-${i + 1}` : '';
  history.replaceState(null, '', u.pathname + u.search + u.hash);
}

const wait = s => new Promise(r => setTimeout(r, s * 1000));
async function go(i, {swap, intro} = {}) {
  i = clamp(i, 0, N - 1);
  if (busy || (i === cur && !swap)) return false;
  busy = true;
  const from = cur, dir = from < 0 || i >= from ? 1 : -1;
  try {
    if (swap) {
      await Promise.all([leave(from, dir), retract()]);
      swap();
      fly(i);
    } else if (from >= 0) {
      fly(i);
      await leave(from, dir);
    } else fly(i, {fromBelow: intro});
    cur = i; mark(i);
    enter(i, dir);
    await wait(reduce ? 0 : .5);
  } finally { busy = false }
  return true;
}
const next = () => go(cur + 1), prev = () => go(cur - 1);

/* ---------- Airport picker ---------- */
function picker() {
  const q = $('#q'), box = $('#list');
  const rows = idx.airports.map(r => ({code: r[0], trips: r[1], name: fullName(r[0])}));
  const render = () => {
    const s = q.value.trim().toLowerCase();
    let hits = rows.filter(r => !s || r.code.toLowerCase().startsWith(s) || r.name.toLowerCase().includes(s));
    if (s.length === 3) hits = [...hits.filter(r => r.code.toLowerCase() === s), ...hits.filter(r => r.code.toLowerCase() !== s)];
    box.innerHTML = hits.map(r => `<button type="button" role="option" class="opt" data-code="${r.code}"${r.code === D.code ? ' aria-selected="true"' : ''}><b>${r.code}</b><span>${esc(r.name)}</span><em>${trips(r.trips)} trips</em></button>`).join('') || '<p class="empty">No US airport in the study matches.</p>';
  };
  q.addEventListener('input', render);
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); $('.opt', box)?.focus() }
    if (e.key === 'Enter') { e.preventDefault(); const b = $('.opt', box); if (b) choose(b.dataset.code) }
  });
  box.addEventListener('keydown', e => {
    const b = e.target.closest('.opt'); if (!b) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); (b.nextElementSibling || b).focus() }
    if (e.key === 'ArrowUp') { e.preventDefault(); (b.previousElementSibling || q).focus() }
  });
  box.addEventListener('click', e => { const b = e.target.closest('.opt'); if (b) choose(b.dataset.code) });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close() });
  return () => {
    q.value = ''; render();
    dlg.showModal();
    if (!reduce) gsap.fromTo(dlg, {autoAlpha: 0, y: 18, scale: .97}, {autoAlpha: 1, y: 0, scale: 1, duration: .45, ease: 'power3.out'});
    q.focus();
    $('.opt[aria-selected]', box)?.scrollIntoView({block: 'center'});
  };
}
let openPicker = () => {};
async function choose(code) {
  dlg.close();
  if (!idx.airports.some(a => a[0] === code) || code === D.code) return;
  html.classList.add('loading');
  try {
    const next = model(code, await airportFile(code));
    const u = new URL(location.href);
    code === DEFAULT ? u.searchParams.delete('origin') : u.searchParams.set('origin', code);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    // From the title or the last slide, start the new airport's story from the top.
    await go(cur === N - 1 || cur === 0 ? 0 : cur, {swap: () => { apply(next) }});
  } finally { html.classList.remove('loading') }
}
function apply(model) {
  D = model;
  fill(); routes(); buildCharts();
  K = keys();
  for (const [p] of Object.entries(GROW)) S[p] = 0;
}

/* ---------- Input ---------- */
// One wheel gesture moves one slide. A gesture ends after 220 ms with no wheel events, so a
// trackpad's momentum tail cannot turn a second slide; a gesture that starts mid-transition is ignored.
let gesture = 0, used = -1, lastWheel = 0, lastSize = 0, acc = 0;
addEventListener('wheel', e => {
  if (dlg.open || html.classList.contains('failed')) return;
  e.preventDefault();
  const now = e.timeStamp || performance.now(), d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode === 1 ? 30 : 1);
  // A pause starts a new gesture, unless the wheel is still fading out (momentum after a stall).
  const fading = now - lastWheel < 700 && Math.abs(d) <= lastSize * 1.15;
  if (now - lastWheel > 220 && !fading) { gesture++; acc = 0; if (busy) used = gesture }
  lastWheel = now; lastSize = Math.abs(d);
  acc += d;
  if (used === gesture || busy || Math.abs(acc) < 24) return;
  used = gesture;
  acc > 0 ? next() : prev();
}, {passive: false});

addEventListener('keydown', e => {
  if (dlg.open || e.metaKey || e.ctrlKey || e.altKey || !D) return;
  if (e.target.closest?.('input,textarea,select,[contenteditable]')) return;
  const onControl = e.target.closest?.('button,a'), k = e.key;
  if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !onControl && !e.shiftKey)) { e.preventDefault(); next() }
  else if (k === 'ArrowUp' || k === 'ArrowLeft' || k === 'PageUp' || (k === ' ' && !onControl && e.shiftKey)) { e.preventDefault(); prev() }
  else if (k === 'Home') { e.preventDefault(); go(0) }
  else if (k === 'End') { e.preventDefault(); go(N - 1) }
  else if (k === 'f' || k === 'F') fullscreen();
  else if (k === '/') { e.preventDefault(); openPicker() }
});

function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else html.requestFullscreen?.().catch(() => {});
}
document.addEventListener('fullscreenchange', () => html.classList.toggle('presenting', !!document.fullscreenElement));

addEventListener('click', e => {
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'pick') openPicker();
  else if (act === 'next') next();
  else if (act === 'prev') prev();
  else if (act === 'fullscreen') fullscreen();
  else if (act === 'go') go(+a.dataset.i);
});

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (!D) return;
    K = keys();
    tweens.camera?.kill();
    const k = K[cur], lon = k.lon + 360 * Math.round((S.lon + S.spin - k.lon) / 360);
    Object.assign(S, Object.fromEntries(CAMERA.map(p => [p, k[p]])), cur ? {lon} : {});
    draw();
  }, 150);
});

/* ---------- Start ---------- */
async function start() {
  const want = (new URLSearchParams(location.search).get('origin') || DEFAULT).toUpperCase();
  const [index, main, extra] = await Promise.all([
    json(`analysis/data/index.json?v=${V}`),
    json('earth/assets/commercial.json?v=20261213'), json('earth/assets/extra-airports.json?v=20261219').catch(() => ({})),
  ]);
  idx = index; places = {...main, ...extra};
  const code = idx.airports.some(a => a[0] === want) ? want : DEFAULT;
  apply(model(code, await airportFile(code)));
  charts.backtest = backtest($('#backtest'));
  openPicker = picker();

  $$('.split').forEach(wrap);
  slides.forEach((s, i) => {
    if (i) s.setAttribute('aria-hidden', 'true');
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.act = 'go'; b.dataset.i = i; b.dataset.label = s.getAttribute('aria-label');
    b.setAttribute('aria-label', `Slide ${i + 1}: ${s.getAttribute('aria-label')}`);
    dots.append(b);
  });
  $('.counter span').textContent = N;
  Observer?.create({target: window, type: 'touch', tolerance: 40, preventDefault: true, onUp: next, onDown: prev, onLeft: next, onRight: prev});

  const m = /^#slide-(\d+)$/.exec(location.hash), first = m ? clamp(+m[1] - 1, 0, N - 1) : 0;
  html.classList.add('ready');
  if (first) { Object.assign(S, K[first]); S.lon = K[first].lon }
  else Object.assign(S, K[0], {dem: 0, ns: 0, gaps: 0, smf: 0, ind: 0, pick: 0});
  await go(first, {intro: !first});
}

start().catch(err => {
  console.error(err);
  html.classList.add('failed');
});
