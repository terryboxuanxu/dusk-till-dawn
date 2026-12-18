// Home page story: the globe stays fixed while the page scrolls, and the scroll position drives
// the camera, the route layers and the charts. GSAP ScrollTrigger maps scroll to animation;
// Lenis smooths wheel scrolling. Numbers come from the same JSON as the analysis page.
import {createGlobe} from './globe.js?v=1';

const {gsap, ScrollTrigger, Lenis} = window;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const n0 = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0}), n1 = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1, minimumFractionDigits: 1});
const V = '20261217', ORIGIN = 'PHL', PREMIUM = 'IND';
const CARRIERS = {AA: 'American', DL: 'Delta', UA: 'United', WN: 'Southwest', B6: 'JetBlue', AS: 'Alaska', NK: 'Spirit', F9: 'Frontier'};
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT = m => MONTHS[m].slice(0, 3);

const globe = createGlobe($('#globe'), {reduce});
const S = globe.state;
document.documentElement.classList.add('js');
if (reduce) document.documentElement.classList.add('reduce');

/* ---------- Data ---------- */
async function load() {
  const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json() });
  const [idx, ap, main, extra] = await Promise.all([
    json(`analysis/data/index.json?v=${V}`), json(`analysis/data/ap/${ORIGIN}.json?v=${V}`),
    json('earth/assets/commercial.json?v=20261213'), json('earth/assets/extra-airports.json?v=20261215').catch(() => ({})),
  ]);
  const markets = ap.markets.map(r => Object.fromEntries(ap.columns.map((k, i) => [k, r[i]])));
  const row = idx.airports.find(a => a[0] === ORIGIN), stat = Object.fromEntries(idx.columns.map((k, i) => [k, row[i]]));
  const served = markets.filter(m => m.status_now !== 'none').sort((a, b) => b.pdew - a.pdew);
  const gaps = markets.filter(m => m.status_now === 'none' && m.miles >= idx.assumptions.drive_miles && m.pdew >= 10).sort((a, b) => b.pdew - a.pdew).slice(0, 10);
  return {idx, markets, stat, served, gaps, places: {...main, ...extra}};
}

function fill(D) {
  const set = (k, v) => $$(`[data-k="${k}"]`).forEach(el => { el.textContent = v; if (el.dataset.count) el.dataset.count = String(v).replace(/[^\d.]/g, '') });
  const smf = D.markets.find(m => m.other === 'SMF'), ind = D.markets.find(m => m.other === PREMIUM), a = D.idx.assumptions;
  const [y1, q1] = [Math.floor(D.idx.demand.quarters[0] / 10), D.idx.demand.quarters[0] % 10], [y2, q2] = [Math.floor(D.idx.demand.quarters[1] / 10), D.idx.demand.quarters[1] % 10];
  set('demand', `${MONTHS[(q1 - 1) * 3]} ${y1} to ${MONTHS[q2 * 3 - 1]} ${y2}`);
  const [sy, sm] = D.idx.supply_now.from.split('-').map(Number), [ty, tm] = D.idx.supply_now.to.split('-').map(Number);
  set('supply', `${SHORT(sm - 1)} ${sy} to ${SHORT(tm - 1)} ${ty}`);
  set('trips', n1.format(D.stat.od_trips / 1e6));
  set('nonstops', n0.format(D.stat.nonstops));
  set('airports', n0.format(D.idx.airports.length));
  if (smf) {
    const week = smf.pdew * 7, seats = smf.miles > a.longhaul_miles ? a.longhaul_seats : smf.miles > a.rj_max_miles ? a.mainline_seats : a.rj_seats, per = seats * a.load_factor;
    set('smf-pdew', n0.format(smf.pdew)); set('smf-fare', '$' + n0.format(smf.fare));
    set('smf-week', n0.format(week)); set('smf-flights', n0.format(week / per));
  }
  const names = D.idx.names, place = c => (names[c]?.[0] || c).split(',')[0];
  set('gaplist', D.gaps.filter(m => m.other !== 'SMF').slice(0, 5).map(m => place(m.other)).join(', '));
  if (ind) {
    set('ind-premium', n0.format((ind.fare_index - 1) * 100) + '%'); set('ind-fare', '$' + n0.format(ind.fare));
    set('ind-miles', n0.format(ind.miles)); set('ind-carrier', CARRIERS[ind.top_carrier] || ind.top_carrier);
    set('ind-share', n0.format(ind.top_share * 100) + '%');
  }
  set('curve-n', n0.format(D.idx.fare_curve.n));
  const bt = Object.fromEntries(D.idx.backtest.map(([v, n, k]) => [v, k / n]));
  if (bt.daily && bt['not yet']) set('lift', n0.format(bt.daily / bt['not yet']));
}

/* ---------- Charts ---------- */
const tip = $('#tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(innerWidth - w - 10, x + 14) + 'px';
  tip.style.top = (y + h + 20 > innerHeight ? y - h - 12 : y + 14) + 'px';
}
const hideTip = () => { tip.hidden = true };

// 160 seats, six across, filling front to back to 80%.
function seats(el) {
  const rows = 27, across = 6, s = 9, g = 3, aisle = 8, W = rows * (s + g) + 34, H = across * (s + g) + aisle + 8;
  let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="hull" d="M4 ${H / 2}Q4 3 22 3H${W - 30}Q${W - 2} 3 ${W - 2} ${H / 2}Q${W - 2} ${H - 3} ${W - 30} ${H - 3}H22Q4 ${H - 3} 4 ${H / 2}Z"/>`;
  let n = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < across && n < 160; c++, n++) {
    const x = W - 26 - (r + 1) * (s + g), y = 4 + c * (s + g) + (c >= 3 ? aisle : 0);
    svg += `<rect class="seat" data-i="${r * across + c}" x="${x}" y="${y}" width="${s}" height="${s}" rx="2.5"/>`;
  }
  el.innerHTML = svg + '</svg><p class="seatcount"><b data-seat>0</b> of 160 seats</p>';
  const list = $$('.seat', el).sort((a, b) => a.dataset.i - b.dataset.i), out = $('[data-seat]', el);
  return p => {
    const k = Math.round(p * 128);
    list.forEach((r, i) => r.classList.toggle('on', i < k));
    out.textContent = k;
  };
}

// The fare chart is drawn at its real pixel width so its labels stay readable on phones.
function fares(el, D) {
  let set = () => {}, last = 0, width = 0;
  const build = () => {
    const W = Math.round(el.clientWidth) || 560;
    if (Math.abs(W - width) < 24) return;
    width = W; set = fareChart(el, D, W); set(last);
  };
  build(); new ResizeObserver(build).observe(el);
  return p => { last = p; set(p) };
}
function fareChart(el, D, W) {
  const H = W < 440 ? 220 : 300, L = 42, R = 12, T = 14, B = 30, xMax = 5000, yMax = 700;
  const x = v => L + v / xMax * (W - L - R), y = v => T + (1 - v / yMax) * (H - T - B);
  const {alpha, beta} = D.idx.fare_curve, curve = m => Math.exp(alpha) * m ** beta;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Average fare against distance for every market from PHL, with the US average fare curve. Indianapolis sits well above the curve.">`;
  for (const v of [0, 200, 400, 600]) s += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">$${v}</text>`;
  for (const v of W < 440 ? [0, 2500, 5000] : [0, 1000, 2000, 3000, 4000, 5000]) s += `<text class="axis" x="${x(v)}" y="${H - 10}" text-anchor="${v === 5000 ? 'end' : 'middle'}">${v ? n0.format(v) : '0'}${v === 5000 ? ' miles' : ''}</text>`;
  let d = '';
  for (let m = 100; m <= xMax; m += 50) d += (d ? 'L' : 'M') + x(m).toFixed(1) + ' ' + y(curve(m)).toFixed(1);
  s += `<path class="curve" d="${d}" pathLength="1"/><text class="axis curve-label" x="${x(4100)}" y="${y(curve(4100)) + 22}" text-anchor="middle">US average</text>`;
  const pts = D.markets.filter(m => m.fare && m.miles).sort((a, b) => a.miles - b.miles);
  pts.forEach((m, i) => {
    const hot = m.other === PREMIUM, one = m.top_share >= .8 && m.fare_index >= 1.3;
    s += `<circle class="pt${hot ? ' hot' : one ? ' one' : ''}" data-i="${i}" cx="${x(m.miles).toFixed(1)}" cy="${y(m.fare).toFixed(1)}" r="${hot ? 6 : W < 440 ? 2.6 : 3.2}"/>`;
  });
  const ind = pts.find(m => m.other === PREMIUM);
  if (ind) s += `<g class="callout"><line x1="${x(ind.miles)}" y1="${y(ind.fare) - 9}" x2="${x(ind.miles) + 30}" y2="${y(ind.fare) - 42}"/><text x="${x(ind.miles) + 34}" y="${y(ind.fare) - 44}">Indianapolis · $${n0.format(ind.fare)}</text></g>`;
  el.innerHTML = s + '</svg>';
  const svg = $('svg', el), dots = $$('.pt', el), path = $('.curve', el), callout = $('.callout', el);
  svg.addEventListener('pointermove', e => {
    const b = svg.getBoundingClientRect(), k = b.width / W, mx = (e.clientX - b.left) / k, my = (e.clientY - b.top) / k;
    let best = null, dist = 16 / k;
    pts.forEach((m, i) => { if (dots[i].style.opacity === '0') return; const dd = Math.hypot(x(m.miles) - mx, y(m.fare) - my); if (dd < dist) { dist = dd; best = m } });
    if (!best) return hideTip();
    const name = (D.idx.names[best.other]?.[0] || best.other).split(',')[0];
    showTip(`<b>PHL–${best.other} · ${name}</b><span>$${n0.format(best.fare)} average fare · ${n0.format(best.miles)} miles</span><span>${n0.format(Math.abs(best.fare_index - 1) * 100)}% ${best.fare_index >= 1 ? 'above' : 'below'} the US average for its distance</span><span>${CARRIERS[best.top_carrier] || best.top_carrier} sells ${n0.format(best.top_share * 100)}% of tickets</span>`, e.clientX, e.clientY);
  });
  svg.addEventListener('pointerleave', hideTip);
  return p => {
    const shown = Math.round(Math.min(1, p / .55) * dots.length);
    dots.forEach((c, i) => { c.style.opacity = i < shown ? '' : '0' });
    path.style.strokeDashoffset = 1 - Math.min(1, Math.max(0, (p - .2) / .5));
    const hot = Math.min(1, Math.max(0, (p - .65) / .25));
    svg.style.setProperty('--hot', hot);
    if (callout) callout.style.opacity = hot;
  };
}

function backtest(el, D) {
  const labels = {'daily': 'Daily-sized', 'several a week': 'Several a week', 'weekly or seasonal': 'Weekly or seasonal', 'not yet': 'Not yet'};
  const list = D.idx.backtest.map(([v, n, k]) => ({v, n, k, r: k / n})), max = Math.max(...list.map(d => d.r));
  el.innerHTML = `<div class="bars" role="img" aria-label="${list.map(d => `${labels[d.v]}: ${n1.format(d.r * 100)}% got a nonstop`).join('. ')}">` + list.map((d, i) => `
    <div class="bar" data-i="${i}"><span class="name">${labels[d.v] || d.v}</span><span class="track"><i style="--w:${d.r / max};--c:var(--o${i + 1})"></i></span><span class="val"><b data-to="${d.r * 100}">0.0</b>%</span></div>`).join('') + '</div>';
  const bars = $$('.bar', el);
  bars.forEach((b, i) => {
    const d = list[i];
    b.addEventListener('pointerenter', e => showTip(`<b>${labels[d.v]}</b><span>${n0.format(d.n)} markets with no nonstop</span><span>${n0.format(d.k)} had one in the latest year (${n1.format(d.r * 100)}%)</span>`, e.clientX, e.clientY));
    b.addEventListener('pointerleave', hideTip);
  });
  return p => bars.forEach((b, i) => {
    const t = Math.min(1, Math.max(0, (p - i * .12) / .5));
    b.style.setProperty('--p', t);
    const v = $('[data-to]', b); v.textContent = n1.format(t * v.dataset.to);
  });
}

/* ---------- Story timeline ---------- */
// One camera and layer state per section. R is the Earth's radius as a share of the window's
// shorter side; cx and cy place its centre as a share of the window's width and height.
function keys(small) {
  const base = {spin: 0, phl: 0, ns: 0, nsA: 1, smf: 0, gaps: 0, gapsA: 1, ind: 0, dim: 0};
  const at = small ? {cx: .5, cy: .3} : {cx: .67, cy: .5};
  const us = small ? {lon: -93, lat: 36, R: 1.28, ...at} : {lon: -94, lat: 33, R: 1.12, ...at};
  return [
    {...base, lon: -86, lat: -34, R: small ? 1.35 : 1.2, cx: .5, cy: small ? 1.08 : 1.9},
    {...base, lon: -78, lat: small ? 37 : 35, R: small ? 2.1 : 1.45, ...at, phl: 1},
    {...base, ...us, phl: 1, ns: 1},
    {...base, ...us, lon: us.lon - 4, phl: 1, ns: 1, nsA: .3, smf: 1},
    {...base, ...us, lon: us.lon - 4, R: us.R * .94, phl: 1, ns: 1, nsA: .3, gaps: 1},
    {...base, ...us, lon: us.lon - 4, R: us.R * .94, phl: 1, ns: 1, nsA: .22, gaps: 1, gapsA: .3, smf: 1, dim: .25},
    {...base, lon: -81, lat: small ? 39 : 37, R: small ? 2.9 : 2.1, ...at, phl: 1, ns: 1, nsA: .25, gaps: 1, gapsA: 0, ind: 1, dim: .15},
    {...base, ...us, phl: 1, ns: 1, nsA: .45, gaps: 1, gapsA: .7, dim: .3},
    {...base, lon: -62, lat: 22, R: small ? .44 : .44, ...at, cy: small ? .3 : .5, ns: 1, nsA: 0, gaps: 1, gapsA: 0},
  ];
}

function story(D) {
  gsap.registerPlugin(ScrollTrigger);
  let lenis;
  if (!reduce && Lenis) {
    lenis = new Lenis({lerp: .085, smoothWheel: true, anchors: true});
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const header = $('.top'), bar = $('.progress i'), steps = $$('.step');
  const track = self => {
    bar.style.transform = `scaleX(${self.progress})`;
    header.classList.toggle('solid', self.scroll() > 40);
    const spin = !reduce && (self.progress < .015 || self.progress > .985);
    if (spin !== globe.auto.on) {
      globe.auto.on = spin;
      if (!spin) gsap.to(S, {spin: 0, duration: 1.4, ease: 'power3.out', onUpdate: globe.draw});
    }
    document.documentElement.dataset.step = Math.round(self.progress * (steps.length - 1));
  };
  ScrollTrigger.create({trigger: '#story', start: 'top top', end: 'bottom bottom', onUpdate: track, onRefresh: track});

  // Charts and counters fill in as their section arrives.
  const charts = {5: seats($('#seats')), 6: fares($('#fares'), D), 7: backtest($('#backtest'), D)};
  for (const [i, set] of Object.entries(charts)) {
    if (reduce) { set(1); continue }
    set(0);
    ScrollTrigger.create({trigger: steps[i], start: 'top 70%', end: 'top 5%', scrub: .6, onUpdate: self => set(self.progress)});
  }
  for (const el of $$('[data-count]')) {
    const to = +el.dataset.count, dec = +el.dataset.dec || 0, fmt = new Intl.NumberFormat('en-US', {minimumFractionDigits: dec, maximumFractionDigits: dec});
    if (reduce || !to) continue;
    const o = {v: 0};
    gsap.to(o, {v: to, ease: 'none', onUpdate: () => { el.textContent = fmt.format(o.v) }, scrollTrigger: {trigger: el.closest('.step'), start: 'top 75%', end: 'top 20%', scrub: .5}});
  }

  // Text: each card rises in, holds while its section is on screen, then lifts away.
  steps.forEach((sec, i) => {
    const card = $('.card', sec);
    if (reduce) return;
    if (i === 0) {
      gsap.to([card, $('.cue', sec)], {autoAlpha: 0, y: -90, ease: 'none', scrollTrigger: {trigger: sec, start: 'top top', end: '60% top', scrub: true}});
      return;
    }
    const tl = gsap.timeline({scrollTrigger: {trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true}});
    // Fully shown from when it reaches the lower third until its section is aligned with the window,
    // then gone before it can slide under the header.
    tl.fromTo(card, {autoAlpha: 0, y: 90}, {autoAlpha: 1, y: 0, ease: 'power2.out', duration: .3})
      .to(card, {duration: .28})
      .to(card, {autoAlpha: i === steps.length - 1 ? 1 : 0, y: i === steps.length - 1 ? 0 : -70, ease: 'power1.in', duration: .22})
      .to(card, {duration: .2});
  });

  // The globe: one timeline across the whole story, scrubbed by the scroll position.
  const mm = gsap.matchMedia();
  mm.add({small: '(max-width: 767px)', large: '(min-width: 768px)'}, ctx => {
    const K = keys(ctx.conditions.small);
    if (reduce) {
      // No camera flights: each section shows its finished view.
      const show = i => { Object.assign(S, K[i], {spin: 0}); globe.draw() };
      show(0);
      steps.forEach((sec, i) => ScrollTrigger.create({trigger: sec, start: 'top 55%', end: 'bottom 55%', onToggle: self => self.isActive && show(i)}));
      return;
    }
    const spin = S.spin;
    Object.assign(S, K[0], {spin});
    const tl = gsap.timeline({defaults: {ease: 'power2.inOut', immediateRender: false}, scrollTrigger: {trigger: '#story', start: 'top top', end: 'bottom bottom', scrub: 1}});
    K.forEach((k, i) => {
      if (!i) return;
      const {spin: _a, ...from} = K[i - 1], {spin: _b, ...to} = k;
      tl.fromTo(S, from, {...to, duration: .72, onUpdate: globe.draw}, i - 1 + .28);
    });
    tl.set({}, {}, K.length - 1);
    globe.draw();
  });

  // First view: the planet rises into place and the title lines come up.
  if (!reduce && scrollY < 10) {
    const start = S.cy;
    gsap.fromTo(S, {cy: start + .45}, {cy: start, duration: 2.4, ease: 'power3.out', onUpdate: globe.draw});
    const title = $('.title');
    title.innerHTML = title.textContent.split(' ').map(w => `<span class="w"><span>${w}</span></span>`).join(' ');
    gsap.from($$('.title .w > span'), {yPercent: 110, duration: 1.15, ease: 'power4.out', stagger: .07, delay: .25});
    gsap.from($$('.hero .kicker, .hero .lede, .hero .cue'), {autoAlpha: 0, y: 24, duration: 1, ease: 'power3.out', stagger: .12, delay: .7});
  }
  globe.auto.on = !reduce && scrollY < 10;
  addEventListener('load', () => ScrollTrigger.refresh());
}

load().then(D => {
  fill(D);
  globe.routes({origin: ORIGIN, places: D.places, nonstops: D.served, gaps: D.gaps, premium: PREMIUM});
  story(D);
  document.documentElement.classList.add('ready');
}).catch(err => {
  console.error(err);
  document.documentElement.classList.add('failed');
});
