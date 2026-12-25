// Route opportunity study: renders the charts, the planner game and the table
// from analysis/data (built by analysis/build.py from the SQL in analysis/sql).
const V = '20261217';
const $ = q => document.querySelector(q);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const n0 = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
const n1 = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1});
const usd = v => v == null ? '–' : '$' + n0.format(v);
const pct = v => v == null ? '–' : n0.format(v * 100) + '%';
const big = v => v >= 1e6 ? n1.format(v / 1e6) + 'M' : v >= 1e3 ? n0.format(v / 1e3) + 'K' : n0.format(v);

const CARRIERS = {AA: 'American', DL: 'Delta', UA: 'United', WN: 'Southwest', B6: 'JetBlue', AS: 'Alaska', NK: 'Spirit', F9: 'Frontier',
  G4: 'Allegiant', HA: 'Hawaiian', SY: 'Sun Country', MX: 'Breeze', XP: 'Avelo', '3M': 'Silver', '9K': 'Cape Air', OO: 'SkyWest'};
const VERDICT = {
  'daily mainline': {label: 'Daily narrowbody', color: 'var(--o1)', plan: 'a daily narrowbody nonstop'},
  'daily regional jet': {label: 'Daily regional jet', color: 'var(--o2)', plan: 'a daily regional jet'},
  'several a week': {label: 'Several a week', color: 'var(--o3)', plan: 'three or more narrowbody round trips a week'},
  'weekly or seasonal': {label: 'Weekly or seasonal', color: 'var(--o4)', plan: 'a weekly or seasonal flight at most'},
  'not yet': {label: 'Not yet', color: '#4a5563', plan: 'no regular nonstop yet'},
  'drive': {label: 'Drive or rail market', color: '#4a5563', plan: 'no flight: it is close enough to drive'},
};
const LAUNCH = new Set(['daily mainline', 'daily regional jet', 'several a week']);

let D, A, M = [], code = 'PHL';
const name = c => (D.names[c]?.[0] || c);
const place = c => `${name(c)} ${c}`;
const carrier = c => CARRIERS[c] || c;
const months = ym => new Date(ym + '-01T00:00:00').toLocaleString('en-US', {month: 'short', year: 'numeric'});

/* ---------- tooltip ---------- */
const tip = $('#tip');
function showTip(e, html) {
  tip.innerHTML = html; tip.style.opacity = 1;
  const r = tip.getBoundingClientRect(), x = e.clientX + 16, y = e.clientY + 16;
  tip.style.left = Math.min(x, innerWidth - r.width - 12) + 'px';
  tip.style.top = (y + r.height > innerHeight - 8 ? e.clientY - r.height - 12 : y) + 'px';
}
const hideTip = () => { tip.style.opacity = 0 };
const row = (k, v) => `<div class="row"><span>${k}</span><span>${v}</span></div>`;
function marketTip(m) {
  const v = VERDICT[m.verdict];
  return `<b>${esc(code)} – ${esc(place(m.other))}</b>` +
    row('Passengers a day each way', n0.format(m.pdew)) + row('Average fare', usd(m.fare)) + row('Distance', n0.format(m.miles) + ' mi') +
    row('Flew nonstop', pct(m.nonstop_share)) +
    row('Top seller', m.top_carrier ? `${esc(carrier(m.top_carrier))} ${pct(m.top_share)}` : '–') +
    row('Nonstops a week, study year', n1.format(m.weekly_study)) + row('Nonstops a week, latest year', n1.format(m.weekly_now)) +
    row('Rule of thumb', v.label);
}
function bindTips(el, list, html) {
  el.querySelectorAll('[data-i]').forEach(node => {
    const m = list[+node.dataset.i];
    node.addEventListener('pointermove', e => { showTip(e, html(m)); el.querySelector('svg').classList.add('dim'); el.querySelectorAll(`[data-i="${node.dataset.i}"]`).forEach(x => x.classList.add('on')) });
    node.addEventListener('pointerleave', () => { hideTip(); el.querySelector('svg').classList.remove('dim'); el.querySelectorAll('.on').forEach(x => x.classList.remove('on')) });
  });
}

/* ---------- shapes ---------- */
// horizontal bar with a 4px rounded data end, square at the baseline
function hbar(x, y, w, h, fill, cls = 'mark', extra = '') {
  if (w <= 0) return '';
  const r = Math.min(4, w, h / 2);
  return `<path class="${cls}" ${extra} fill="${fill}" d="M${x},${y}h${w - r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${w - r}z"/>`;
}
const width = el => Math.max(300, el.clientWidth);
// round axis ticks: 0, step, 2*step ... with step 1, 2, 2.5 or 5 x 10^k
function ticks(max, count = 4) {
  const raw = max / count, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw);
  const out = []; for (let v = 0; v <= max + 1e-9; v += step) out.push(v);
  return out;
}
const short = (c, n = 18) => { const t = name(c); return (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t) + ' ' + c };
const small = () => innerWidth < 600;

/* ---------- Finding 1: unserved demand ---------- */
function unserved() {
  return M.filter(m => m.status_study === 'none' && m.miles >= 200).sort((a, b) => b.pdew - a.pdew);
}
// No nonstop today and enough travelers for one several times a week or more: the same set the
// presentation's answer slide ranks.
const ready = () => M.filter(m => m.status_now === 'none' && m.miles >= 200 && LAUNCH.has(m.verdict));
function chart1() {
  const el = $('#c1'), list = unserved().slice(0, small() ? 8 : 10);
  $('#l1').innerHTML = ['daily mainline', 'daily regional jet', 'several a week', 'weekly or seasonal', 'not yet']
    .map(k => `<span><i style="background:${VERDICT[k].color}"></i>${VERDICT[k].label}</span>`).join('') + '<span><i class="rule"></i>Daily flight, 80% full</span>';
  if (!list.length) { el.innerHTML = '<p class="empty">Every market here had a nonstop.</p>'; $('#t1').innerHTML = ''; return }
  const W = width(el), L = small() ? 112 : 200, R = small() ? 64 : 130, rh = 34, top = 34, H = top + list.length * rh + 26;
  const max = Math.max(list[0].pdew, 140) * 1.08, x = v => L + v / max * (W - L - R);
  const refs = [[61, small() ? 'RJ' : 'Daily RJ (≤1,200 mi)'], [128, small() ? 'Narrowbody' : 'Daily narrowbody']];
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Largest markets with no nonstop from ${code}">`;
  const tk = ticks(max);
  s += `<g class="grid">${tk.map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="${top - 6}" y2="${H - 24}"/>`).join('')}</g>`;
  s += `<g class="axis">${tk.map(t => `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${n0.format(t)}</text>`).join('')}</g>`;
  list.forEach((m, i) => {
    const y = top + i * rh, v = VERDICT[m.verdict], launched = m.status_now !== 'none';
    s += `<text class="label" x="${L - 12}" y="${y + 16}" text-anchor="end">${esc(small() ? m.other : short(m.other))}</text>`;
    s += hbar(L, y + 6, x(m.pdew) - L, 14, v.color, 'mark', `data-i="${i}"`);
    s += `<text class="val" x="${x(m.pdew) + 8}" y="${y + 17}">${n0.format(m.pdew)}${launched ? `<tspan class="tag" dx="8">✓ ${small() ? 'Now' : 'Nonstop now'}</tspan>` : ''}</text>`;
    s += `<rect class="hit" data-i="${i}" x="0" y="${y}" width="${W}" height="${rh}"/>`;
  });
  s += `<g class="ref">${refs.map(([v, t]) => x(v) < W - R ? `<line x1="${x(v)}" x2="${x(v)}" y1="${top - 8}" y2="${H - 24}"/><text x="${x(v)}" y="${top - 14}" text-anchor="middle">${t}</text>` : '').join('')}</g>`;
  el.innerHTML = s + '</svg>';
  bindTips(el, list, marketTip);
  const t = list[0], launched = unserved().filter(m => m.status_now !== 'none' && LAUNCH.has(m.verdict) || m.status_now !== 'none' && m.pdew >= 20).slice(0, 4);
  $('#t1').innerHTML = `<b>${esc(place(t.other))}</b> is the largest market from ${code} with no nonstop: ${n0.format(t.pdew)} passengers a day each way, paying ${usd(t.fare)} on average. The rule of thumb says that supports ${VERDICT[t.verdict].plan}.` +
    (launched.length ? ` Since the study year, airlines started nonstops to <b>${launched.map(m => esc(place(m.other))).join(', ')}</b>, markets this chart already flagged.` : '');
}

/* ---------- Finding 2: thin schedules ---------- */
function thin() {
  return M.filter(m => m.status_study !== 'none' && m.miles >= 200 && m.pdew >= 20 && m.seats_study > 0)
    .map(m => ({...m, fill: m.pdew / m.seats_study})).sort((a, b) => b.fill - a.fill);
}
function chart2() {
  const el = $('#c2'), list = thin().filter(m => m.fill >= .6).slice(0, small() ? 6 : 8);
  if (!list.length) { el.innerHTML = '<p class="empty">No existing nonstop where local demand alone comes close to filling the seats.</p>'; $('#t2').innerHTML = ''; return }
  const W = width(el), L = small() ? 70 : 200, R = small() ? 92 : 230, rh = 44, top = 8, H = top + list.length * rh + 26;
  const max = Math.max(...list.map(m => Math.max(m.pdew, m.seats_study))) * 1.05, x = v => L + v / max * (W - L - R);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Existing nonstops from ${code} where local demand is high next to seats">`;
  const tk = ticks(max);
  s += `<g class="grid">${tk.map(t => `<line x1="${x(t)}" x2="${x(t)}" y1="${top}" y2="${H - 24}"/>`).join('')}</g>`;
  s += `<g class="axis">${tk.map(t => `<text x="${x(t)}" y="${H - 6}" text-anchor="middle">${n0.format(t)}</text>`).join('')}</g>`;
  list.forEach((m, i) => {
    const y = top + i * rh, grew = m.weekly_now > m.weekly_study * 1.25 && m.weekly_now - m.weekly_study >= 1;
    s += `<text class="label" x="${L - 12}" y="${y + 21}" text-anchor="end">${esc(small() ? m.other : short(m.other))}</text>`;
    const w = Math.max(x(m.seats_study) - L, 1);
    s += `<rect class="mark" data-i="${i}" x="${L + .75}" y="${y + 6.75}" width="${Math.max(w - 1.5, 0)}" height="10.5" rx="3" fill="none" stroke="#c9d3df" stroke-width="1.5"/>`;
    s += hbar(L, y + 20, x(m.pdew) - L, 11, 'var(--s1)', 'mark', `data-i="${i}"`);
    s += `<text class="val" x="${Math.max(x(m.pdew), x(m.seats_study)) + 10}" y="${y + 20}">${pct(m.fill)}${small() ? '' : ' of seats'}</text>`;
    if (grew) s += `<text class="tag" x="${Math.max(x(m.pdew), x(m.seats_study)) + 10}" y="${y + 36}">↑ ${n1.format(m.weekly_study)} → ${n1.format(m.weekly_now)}${small() ? '/wk' : ' flights a week'}</text>`;
    s += `<rect class="hit" data-i="${i}" x="0" y="${y}" width="${W}" height="${rh}"/>`;
  });
  el.innerHTML = s + '</svg>';
  bindTips(el, list, m => marketTip(m) + row('Seats a day each way', n0.format(m.seats_study)) + row('Local demand / seats', pct(m.fill)));
  const t = list[0], grew = list.filter(m => m.weekly_now > m.weekly_study * 1.25 && m.weekly_now - m.weekly_study >= 1);
  $('#t2').innerHTML = `On <b>${esc(place(t.other))}</b>, local travelers alone came to ${pct(t.fill)} of the nonstop seats (${n0.format(t.pdew)} a day each way against ${n0.format(t.seats_study)} seats), before counting anyone connecting.` +
    (grew.length ? ` Airlines have since added flights to <b>${grew.slice(0, 3).map(m => esc(place(m.other))).join(', ')}</b> (the ↑ tags).` : ' None of these has seen a big schedule increase yet, so they are open pitches.');
}

/* ---------- Finding 3: fares ---------- */
function chart3() {
  const el = $('#c3'), list = M.filter(m => m.pdew >= 10 && m.miles >= 200 && m.fare);
  if (list.length < 3) { el.innerHTML = '<p class="empty">Too few markets with fare data.</p>'; $('#t3').innerHTML = ''; return }
  const W = width(el), H = small() ? 300 : 380, L = 50, R = 20, T = 14, B = 34;
  const mx = Math.max(...list.map(m => m.miles)), lo = Math.log(180), hi = Math.log(Math.max(3000, mx * 1.1));
  const fy = Math.ceil(Math.max(...list.map(m => m.fare)) / 100) * 100;
  const x = v => L + (Math.log(v) - lo) / (hi - lo) * (W - L - R), y = v => T + (1 - v / fy) * (H - T - B);
  const {alpha, beta} = D.fare_curve, curve = m => Math.exp(alpha + beta * Math.log(m));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Fare against distance for markets from ${code}">`;
  const yt = []; for (let v = 0; v <= fy; v += fy > 600 ? 200 : 100) yt.push(v);
  const xt = [250, 500, 1000, 2000, 4000].filter(v => Math.log(v) <= hi);
  s += `<g class="grid">${yt.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`).join('')}</g>`;
  s += `<g class="axis">${yt.map(v => `<text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">$${v}</text>`).join('')}${xt.map(v => `<text x="${x(v)}" y="${H - 12}" text-anchor="middle">${n0.format(v)} mi</text>`).join('')}</g>`;
  const pts = []; for (let i = 0; i <= 40; i++) { const m = Math.exp(lo + (hi - lo) * i / 40); pts.push(`${x(m).toFixed(1)},${y(curve(m)).toFixed(1)}`) }
  s += `<polyline points="${pts.join(' ')}" fill="none" stroke="#c9d3df" stroke-width="2" stroke-dasharray="6 5"/>`;
  const order = list.map((m, i) => [m, i]).sort((a, b) => b[0].pdew - a[0].pdew);
  for (const [m, i] of order) {
    const r = Math.min(16, 4 + Math.sqrt(m.pdew) / 2.2), c = m.top_share >= .8 ? 'var(--s2)' : 'var(--s1)';
    s += `<circle class="mark" data-i="${i}" cx="${x(m.miles)}" cy="${y(m.fare)}" r="${r}" fill="${c}" fill-opacity=".85" stroke="var(--surface)" stroke-width="2"/>`;
  }
  const top = list.filter(m => m.pdew >= 20 && m.fare_index).sort((a, b) => b.fare_index - a.fare_index).slice(0, small() ? 3 : 5);
  const placed = [];
  for (const m of top) {   // skip a label that would sit on one already drawn
    const lx = x(m.miles) + 10, ly = y(m.fare) - 8;
    if (placed.some(([a, b]) => Math.abs(a - lx) < 36 && Math.abs(b - ly) < 15)) continue;
    placed.push([lx, ly]);
    s += `<text class="label" x="${lx}" y="${ly}">${esc(m.other)}</text>`;
  }
  el.innerHTML = s + '</svg>';
  bindTips(el, list, m => marketTip(m) + row('Fare vs US curve', m.fare_index ? (m.fare_index >= 1 ? '+' : '') + pct(m.fare_index - 1) : '–'));
  const t = top[0];
  $('#t3').innerHTML = t ? `<b>${esc(place(t.other))}</b> averaged ${usd(t.fare)} for ${n0.format(t.miles)} miles, ${pct(t.fare_index - 1)} above the US curve, and ${esc(carrier(t.top_carrier))} sold ${pct(t.top_share)} of the tickets.` +
    ` High fares with one dominant seller are the classic opening for a low-cost entrant, and the airport's strongest argument when it pitches one.` : '';
}

/* ---------- Backtest ---------- */
function chart4() {
  const el = $('#c4'), labels = {'daily': 'Daily-sized demand', 'several a week': 'Several a week', 'weekly or seasonal': 'Weekly or seasonal', 'not yet': 'Not yet'};
  const list = D.backtest.map(([v, n, k]) => ({v, n, k, r: k / n}));
  const W = width(el), L = small() ? 130 : 200, R = small() ? 96 : 150, rh = 40, H = list.length * rh + 8;
  const max = Math.max(...list.map(d => d.r)) * 1.1, x = v => L + v / max * (W - L - R);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Share of unserved markets that later got a nonstop, by verdict">`;
  list.forEach((d, i) => {
    const y = i * rh;
    s += `<text class="label" x="${L - 12}" y="${y + 21}" text-anchor="end">${labels[d.v] || d.v}</text>`;
    s += hbar(L, y + 9, Math.max(x(d.r) - L, 2), 16, 'var(--s1)', 'mark', `data-i="${i}"`);
    s += `<text class="val" x="${Math.max(x(d.r), L + 2) + 8}" y="${y + 22}">${n1.format(d.r * 100)}% <tspan fill="var(--muted)">(${n0.format(d.k)} of ${n0.format(d.n)})</tspan></text>`;
    s += `<rect class="hit" data-i="${i}" x="0" y="${y}" width="${W}" height="${rh}"/>`;
  });
  el.innerHTML = s + '</svg>';
  bindTips(el, list, d => `<b>${labels[d.v] || d.v}</b>` + row('Markets with no nonstop', n0.format(d.n)) + row('Nonstop in latest year', n0.format(d.k)) + row('Share', n1.format(d.r * 100) + '%'));
  const a = list.find(d => d.v === 'daily'), b = list.find(d => d.v === 'not yet');
  $('#t4').innerHTML = a && b ? `Markets the rule rated <b>daily-sized</b> were ${n0.format(a.r / b.r)} times as likely to get a nonstop as those rated <b>not yet</b> (${n1.format(a.r * 100)}% against ${n1.format(b.r * 100)}%). Most still have none: demand is necessary, not sufficient. Airlines also weigh aircraft, crews, hub strategy and competition.` : '';
}

/* ---------- Game ---------- */
let deck = [], answers = [];
function buildDeck() {
  const u = unserved(), used = new Set(), take = m => m && !used.has(m.other) && (used.add(m.other), m);
  const picks = [
    take(u[0]),
    take(u.find(m => m.verdict === 'not yet' && m.pdew >= 3 && m.miles > 1200) || u.find(m => m.verdict === 'not yet' && m.pdew >= 3)),
    take(thin().find(m => m.fill >= .8)),
    take(M.filter(m => m.miles < 200 && m.pdew >= 15).sort((a, b) => b.pdew - a.pdew)[0]),
    take(u.find(m => m.status_now !== 'none' && !used.has(m.other))),
  ].filter(Boolean);
  for (const m of u) { if (picks.length >= 5) break; if (take(m)) picks.push(m) }
  deck = picks.map(m => {
    const served = m.status_study !== 'none' && m.miles >= 200;
    const fill = m.seats_study ? m.pdew / m.seats_study : 0;
    return {m, served, fill, yes: served ? fill >= .8 : m.miles >= 200 && LAUNCH.has(m.verdict)};
  });
  answers = [];
}
function nextYear(m) {
  const to = months(D.supply_now.to);
  if (m.status_study === 'none') return m.status_now === 'none' ? `Still no regular nonstop by ${to}.` : `Airlines started it: ${n1.format(m.weekly_now)} flights a week each way in the year to ${to}.`;
  const d = m.weekly_now - m.weekly_study;
  return `Schedule went from ${n1.format(m.weekly_study)} to ${n1.format(m.weekly_now)} flights a week each way (year to ${to})${d >= 1 ? ', airlines added capacity.' : d <= -1 ? ', airlines cut back.' : '.'}`;
}
function explain(c) {
  const m = c.m;
  if (m.miles < 200) return `It is only ${n0.format(m.miles)} miles. Most people drive or take the train, and those who fly are connecting onward, so a nonstop would compete with the car, not with other airlines.`;
  if (c.served) return `${n0.format(m.pdew)} local travelers a day each way against ${n0.format(m.seats_study)} nonstop seats: ${pct(c.fill)} of the seats before any connecting passenger boards. ${c.fill >= .8 ? 'That is a full plane on local demand alone, so more frequency or a bigger aircraft is the case to make.' : 'There is still room on the flights already flying.'}`;
  return `${n0.format(m.pdew)} passengers a day each way already make this trip with a connection, paying ${usd(m.fare)}. At 80% full that supports ${VERDICT[m.verdict].plan}.`;
}
function game() {
  const el = $('#game');
  if (!deck.length) { el.innerHTML = '<p class="empty glass panel">Not enough markets to play here. Try a larger airport.</p>'; return }
  const i = answers.length;
  const progress = `<div class="progress" aria-label="Question ${Math.min(i + 1, deck.length)} of ${deck.length}">${deck.map((_, k) => `<i class="${k < i ? 'done' : ''}"></i>`).join('')}</div>`;
  if (i >= deck.length) {
    const score = answers.filter(Boolean).length;
    const msg = score === deck.length ? 'Every call matches the data. You think like a network planner.' : score >= deck.length - 1 ? 'Nearly all of them. One more look at the drive markets and thin schedules.' : 'The data disagreed a few times. Look at local demand next to seats, and at distance.';
    el.innerHTML = `<div class="score glass">${progress}<div><b>${score} / ${deck.length}</b><p class="muted">${msg}</p></div><div class="q"><button class="btn primary" data-a="again">Play again</button><button class="btn" data-a="random">Try another airport</button></div></div>`;
    return;
  }
  const c = deck[i], m = c.m;
  const q = c.served ? 'Add more flights?' : 'Launch a nonstop?';
  el.innerHTML = `<article class="card glass">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">${progress}<span class="fine">Market ${i + 1} of ${deck.length}</span></div>
    <h3>${esc(place(code))} – ${esc(place(m.other))}</h3>
    <div class="facts">
      <div><b>${n0.format(m.pdew)}</b><span>passengers a day each way</span></div>
      <div><b>${usd(m.fare)}</b><span>average one-way fare</span></div>
      <div><b>${n0.format(m.miles)} mi</b><span>distance</span></div>
      <div><b>${c.served ? n0.format(m.seats_study) : n1.format(m.weekly_study)}</b><span>${c.served ? 'nonstop seats a day each way' : 'nonstops a week today'}</span></div>
    </div>
    <div class="q"><b>${q}</b><button class="btn primary" data-a="yes">${c.served ? 'Add flights' : 'Launch'}</button><button class="btn" data-a="no">${c.served ? 'Hold' : 'Pass'}</button></div>
    <div id="reveal" aria-live="polite"></div>
  </article>`;
}
function answer(yes) {
  const c = deck[answers.length], ok = yes === c.yes, m = c.m;
  answers.push(ok);
  $('#reveal').innerHTML = `<div class="verdict"><p><b class="${ok ? 'mark-ok' : 'mark-no'}">${ok ? '✓ Matches the data.' : '✕ The data says otherwise.'}</b> ${explain(c)}</p>
    <p style="margin-top:8px"><b>A year later:</b> ${nextYear(m)}</p>
    <p style="margin-top:10px;display:flex;flex-wrap:wrap;gap:10px"><button class="btn primary" data-a="next">${answers.length < deck.length ? 'Next market' : 'See my score'}</button></p></div>`;
  document.querySelectorAll('#game [data-a="yes"],#game [data-a="no"]').forEach(b => b.disabled = true);
}
$('#game').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (a === 'yes' || a === 'no') answer(a === 'yes');
  if (a === 'next') { game(); $('#game').scrollIntoView({block: 'nearest', behavior: 'smooth'}) }
  if (a === 'again') { buildDeck(); game() }
  if (a === 'random') { const big = D.airports.slice(0, 60); choose(big[Math.floor(Math.random() * big.length)][0]); $('#title').scrollIntoView({behavior: 'smooth'}) }
});

/* ---------- table ---------- */
function table() {
  const cols = [['Market', m => esc(place(m.other))], ['Pax/day each way', m => n1.format(m.pdew)], ['Flew nonstop', m => pct(m.nonstop_share)],
    ['Avg fare', m => usd(m.fare)], ['Fare vs US curve', m => m.fare_index ? pct(m.fare_index - 1) : '–'], ['Miles', m => n0.format(m.miles)],
    ['Top seller', m => m.top_carrier ? `${esc(m.top_carrier)} ${pct(m.top_share)}` : '–'], ['Seats/day, study', m => n0.format(m.seats_study)],
    ['Nonstops/wk, study', m => n1.format(m.weekly_study)], ['Nonstops/wk, latest', m => n1.format(m.weekly_now)], ['Rule of thumb', m => VERDICT[m.verdict].label]];
  $('#table').innerHTML = `<table><thead><tr>${cols.map(c => `<th scope="col">${c[0]}</th>`).join('')}</tr></thead><tbody>${M.slice(0, 200).map(m => `<tr>${cols.map(c => `<td>${c[1](m)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

/* ---------- page ---------- */
function stats() {
  const a = D.airports.find(x => x[0] === code), [, od, , seg, nonstops, conn, gaps] = a;
  $('#stats').innerHTML = [
    [big(od), 'local trips a year, domestic'], [n0.format(nonstops), 'domestic nonstop markets'],
    [conn ? big(conn) : '–', 'connecting passengers a year, est.'], [n0.format(ready().length), 'markets with demand for a nonstop and none today'],
  ].map(([b, t]) => `<div class="stat glass"><b>${b}</b><span>${t}</span></div>`).join('');
  const q = D.demand.quarters;
  $('#period').textContent = `Demand: DB1B ${String(q[0]).slice(0, 4)} Q${String(q[0]).slice(4)} to ${String(q[1]).slice(0, 4)} Q${String(q[1]).slice(4)}, the latest year BTS has published. Schedules: T-100, the same 12 months and the year to ${months(D.supply_now.to)}.`;
}
function draw() {
  for (const f of [chart1, chart2, chart3]) try { f() } catch (e) { console.error(e) }
}
async function choose(c, push = true) {
  c = (c || '').toUpperCase();
  if (!D.airports.some(a => a[0] === c)) return false;
  code = c;
  A = await fetch(`analysis/data/ap/${c}.json?v=${V}`).then(r => r.json());
  M = A.markets.map(r => Object.fromEntries(A.columns.map((k, i) => [k, r[i]])));
  document.title = `Where should ${c} fly next? · Dusk Till Dawn`;
  $('#code').textContent = c;
  document.querySelectorAll('.ap-name').forEach(e => e.textContent = name(c));
  document.querySelectorAll('.ap-code').forEach(e => e.textContent = c);
  $('#airport').value = '';
  $('#airport').placeholder = `${c} · ${name(c)}`;
  document.querySelectorAll('#quick .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c));
  if (push) { const u = new URL(location.href); c === 'PHL' ? u.searchParams.delete('airport') : u.searchParams.set('airport', c); history.pushState(null, '', u) }
  stats(); draw(); buildDeck(); game(); table();
  return true;
}

D = await fetch(`analysis/data/index.json?v=${V}`).then(r => r.json());
$('#airports').innerHTML = D.airports.map(([c]) => `<option value="${c} · ${esc(name(c))}${D.names[c]?.[1] ? ', ' + esc(D.names[c][1]) : ''}">`).join('');
$('#quick').innerHTML = ['PHL', 'ABE', 'ACY', 'BWI', 'EWR', 'PIT'].filter(c => D.airports.some(a => a[0] === c))
  .map(c => `<button class="chip" data-c="${c}" aria-pressed="false">${c}</button>`).join('');
$('#quick').addEventListener('click', e => { const c = e.target.closest('[data-c]')?.dataset.c; if (c) choose(c) });
$('#airport').addEventListener('change', e => { const v = e.target.value.trim(); const c = v.slice(0, 3).toUpperCase(); if (!/^[A-Za-z]{3}/.test(v)) return; choose(c).then(ok => { if (!ok) { const f = D.airports.find(a => name(a[0]).toLowerCase().startsWith(v.toLowerCase())); if (f) choose(f[0]) } }) });
addEventListener('popstate', () => choose(new URLSearchParams(location.search).get('airport') || 'PHL', false));
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { draw(); chart4() }, 150) });
await choose(new URLSearchParams(location.search).get('airport') || 'PHL', false) || choose('PHL', false);
chart4();
