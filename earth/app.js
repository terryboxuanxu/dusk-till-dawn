import {HOUR, sunVector, dateKey as zoneDateKey, addDays, zonedTime as zoneTime, clockParts} from './solar.js';
import {earthView} from './earth.js?v=seam2';
import {airportLayer} from './airports.js?v=metal1';
import {airports as catalog, matches, parseTrip, makeTrip, tripOptions, tripState, localStamp, drawTrip,
  sunSamples, windowSeat, hubImpact} from './route.js?v=metal1';
import {seatPage} from './seat.js?v=30';

const REF = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const dateKey = (d, z = REF) => zoneDateKey(d, z), zonedTime = (k, h = 0, z = REF) => zoneTime(k, h, z);
const el = id => document.getElementById(id);
const canvas = el('map'), overlay = el('airports');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fineHover = matchMedia('(hover: hover)').matches;

let instant = zonedTime(dateKey(new Date()), 12), playing = false, speed = 1;
let zoom = 1, lon = 0, lat = 20, target = null;
let airports = null, showAirports = true, trip = null, sun = null, seat = null, selection = null;
let render, introStart, intro = true, previous = 0, lastUI = -1000;

const fmtDur = m => Math.floor(m / 60) + 'h ' + String(Math.round(m % 60)).padStart(2, '0') + 'm';
const offsetHours = (d, zone) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric'}).formatToParts(d).map(v => [v.type, v.value]));
  return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(d / 60000) * 60000) / HOUR;
};
const toast = (() => { let timer; return msg => { const t = el('toast'); t.textContent = msg; t.hidden = false; clearTimeout(timer); timer = setTimeout(() => t.hidden = true, 2600); }; })();

// Day 18 · NULL — every empty or missing state says why, and what to try next.
function emptyState(box, {glyph = '?', title, reason, zero = false}) {
  box.className = 'empty' + (zero ? ' zero' : '');
  box.innerHTML = '<span class="glyph"></span><b></b><p></p>';
  box.querySelector('.glyph').textContent = glyph;
  box.querySelector('b').textContent = title;
  box.querySelector('p').textContent = reason;
  box.hidden = false;
}

// ---------- camera ----------
const homeLon = Math.max(-180, Math.min(180, -new Date().getTimezoneOffset() / 4));
function globeZoom() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
  const share = w < 640 ? .42 : .36;
  return share * Math.min(w, h) / Math.min(w * 1.04, h * 1.64);
}
function reset() { zoom = globeZoom(); lon = homeLon; lat = 20; }
reset();
function scale(n) { zoom = Math.max(globeZoom() * .8, Math.min(6, zoom * n)); }

// ---------- clocks ----------
const city = (name, zone, lat, lon) => ({name, zone, lat, lon});
const cities = [city('Los Angeles', 'America/Los_Angeles', 34.05, -118.24), city('New York', 'America/New_York', 40.71, -74.01),
  city('London', 'Europe/London', 51.51, -0.13), city('Dubai', 'Asia/Dubai', 25.20, 55.27), city('Beijing', 'Asia/Shanghai', 39.90, 116.41),
  city('Tokyo', 'Asia/Tokyo', 35.68, 139.69), city('Sydney', 'Australia/Sydney', -33.87, 151.21)];
function buildClocks() {
  const wrap = el('region-clocks');
  cities.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'clock'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<span class="city"></span><span class="t" id="c' + i + '"></span><span class="d" id="o' + i + '"></span>';
    b.querySelector('.city').textContent = c.name;
    b.onclick = () => { selection = selection === c ? null : c; document.querySelectorAll('.clock').forEach(x => x.setAttribute('aria-pressed', String(x === b && !!selection))); el('region-detail').hidden = !selection; update(); };
    wrap.append(b);
  });
}
buildClocks();

let cachedDay, midnight, nextMidnight;
function update() {
  const d = new Date(instant), key = dateKey(d);
  if (key !== cachedDay) { cachedDay = key; midnight = zonedTime(key); nextMidnight = zonedTime(addDays(key, 1)); }
  if (document.activeElement !== el('timeline')) el('timeline').value = (instant - midnight) / (nextMidnight - midnight);
  el('date-label').textContent = new Intl.DateTimeFormat('en-US', {timeZone: REF, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'}).format(d);
  const ref = clockParts(d, REF); el('main-time').textContent = ref.time; el('main-zone').textContent = ref.abbreviation;
  cities.forEach((c, i) => {
    const local = dateKey(d, c.zone), diff = offsetHours(d, c.zone) - offsetHours(d, REF);
    el('c' + i).innerHTML = clockParts(d, c.zone).time + (local > key ? '<sup>+1</sup>' : local < key ? '<sup>−1</sup>' : '');
    el('o' + i).textContent = diff === 0 ? 'Your time' : (diff > 0 ? '+' : '−') + Math.abs(diff) + ' h';
    el('o' + i).parentElement.classList.toggle('home', diff === 0);
  });
  el('play').classList.toggle('paused', !playing);
  el('play').setAttribute('aria-label', playing ? 'Pause time' : 'Play time');
  if (selection) {
    const c = selection, t = SunCalc.getTimes(new Date(zonedTime(dateKey(d, c.zone), 12, c.zone)), c.lat, c.lon);
    el('region-detail').textContent = c.name + ' · Sunrise ' + clockParts(t.sunrise, c.zone).time + ' · Sunset ' + clockParts(t.sunset, c.zone).time + ' · Local ' + clockParts(d, c.zone).time;
  }
  if (trip) updateTrip();
}

// ---------- render loop ----------
function frame(now) {
  if (!intro && playing) {
    const before = instant;
    instant += (now - previous) * speed * HOUR / 1000;
    // Stop on touchdown so the arrival moment stays on screen.
    if (trip && before < trip.arrival && instant >= trip.arrival) {
      instant = trip.arrival; playing = false;
      toast('Landed in ' + trip.destination + ' · ' + clockParts(new Date(trip.arrival), trip.d[3]).time + ' local');
    }
  }
  previous = now;
  const progress = intro ? Math.max(0, Math.min(1, (now - introStart) / 5000)) : 1;
  if (target && !intro) {
    const dl = ((target.lon - lon + 540) % 360) - 180, dt = target.lat - lat;
    lon = ((lon + dl * .07 + 540) % 360) - 180; lat += dt * .07;
    if (target.zoom) zoom += (target.zoom - zoom) * .07;
    if (Math.abs(dl) < .05 && Math.abs(dt) < .05) target = null;
  }
  render(progress, lon, lat, zoom, sunVector(new Date(instant)), 'World');
  if (airports && render.view) {
    airports.draw(render.view, showAirports && !trip);
    if (trip) drawTrip(overlay.getContext('2d'), render.view, trip, instant, seat?.marks || []);
  }
  if (intro && progress === 1) start();
  if (!intro && now - lastUI > 100) { update(); lastUI = now; }
  requestAnimationFrame(frame);
}
function start() { el('skip-camera').hidden = true; intro = false; document.body.classList.remove('intro-running'); playing = !reduced; previous = performance.now(); update(); }

// ---------- time controls ----------
el('play').onclick = () => { playing = !playing; update(); };
el('now-button').onclick = () => { instant = Date.now(); update(); };
document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => {
  speed = +b.dataset.speed;
  document.querySelectorAll('[data-speed]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
});
el('timeline').oninput = e => { playing = false; instant = midnight + Math.min(.999999, +e.target.value) * (nextMidnight - midnight); update(); };
const months = new Intl.DateTimeFormat('en-US', {month: 'long', timeZone: 'UTC'});
for (let y = 2000; y <= 2100; y++) el('year').add(new Option(String(y), String(y)));
for (let m = 1; m <= 12; m++) el('month').add(new Option(months.format(Date.UTC(2026, m - 1, 15)), String(m)));
function dates(selected) {
  const days = new Date(Date.UTC(+el('year').value, +el('month').value, 0)).getUTCDate();
  el('date').replaceChildren();
  for (let i = 1; i <= days; i++) el('date').add(new Option(String(i), String(i)));
  el('date').value = String(Math.min(selected, days));
}
el('year').onchange = el('month').onchange = () => dates(+el('date').value);
el('date-button').onclick = () => {
  const [y, m, d] = dateKey(new Date(instant)).split('-').map(Number);
  el('year').value = y; el('month').value = m; dates(d);
  el('date-panel').hidden = !el('date-panel').hidden;
};
function chooseDay(key) { instant = zonedTime(key, 12); el('date-panel').hidden = true; update(); }
el('apply-date').onclick = () => chooseDay([el('year').value, el('month').value.padStart(2, '0'), el('date').value.padStart(2, '0')].join('-'));
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
  const key = dateKey(new Date());
  chooseDay(b.dataset.preset === 'today' ? key : key.slice(0, 4) + (b.dataset.preset === 'summer' ? '-06-21' : '-12-21'));
});
el('info-button').onclick = () => el('about').showModal();
el('close-about').onclick = () => el('about').close();
function toggleUI() { const hidden = document.body.classList.toggle('ui-hidden'); el('show-interface').hidden = !hidden; }
el('hide-button').onclick = el('show-interface').onclick = toggleUI;

// keep the dock height available to CSS for popovers and the sheet
new ResizeObserver(([e]) => document.documentElement.style.setProperty('--dock-h', Math.ceil(e.target.getBoundingClientRect().height) + 'px')).observe(document.querySelector('.dock'));

// ---------- gestures: drag, pinch, hover, tap ----------
const pointers = new Map();
let gesture = null, pinch = null;
const local = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
canvas.ondblclick = () => { target = null; reset(); };
canvas.onwheel = e => { e.preventDefault(); if (!intro) { target = null; scale(Math.exp(-e.deltaY * .001)); } };
canvas.onpointerdown = e => {
  if (intro) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = {dist: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom}; gesture = null; return;
  }
  gesture = {id: e.pointerId, x: e.clientX, y: e.clientY, lon, lat, drag: false};
};
canvas.onpointermove = e => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    zoom = Math.max(globeZoom() * .8, Math.min(6, pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.dist));
    target = null; return;
  }
  if (gesture && gesture.id === e.pointerId) {
    const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
    if (Math.hypot(dx, dy) > 5) gesture.drag = true;
    if (gesture.drag) {
      target = null;
      const k = Math.min(canvas.clientWidth / 72, canvas.clientHeight / 52) * zoom;
      lon = ((gesture.lon - dx / k + 540) % 360) - 180; lat = Math.max(-89, Math.min(89, gesture.lat + dy / k));
      return;
    }
  }
  if (fineHover && e.pointerType === 'mouse' && airports && !gesture) {
    const p = showAirports && !trip ? airports.hit(...local(e)) : null;
    airports.hover(p); canvas.style.cursor = p ? 'pointer' : '';
  }
};
canvas.onpointerup = e => {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (gesture?.id === e.pointerId && !gesture.drag) {
    // A tap never pauses time: it selects an airport or closes what is open.
    const p = showAirports && !trip && airports?.hit(...local(e), e.pointerType === 'mouse' ? 18 : 26);
    if (p) selectAirport(p);
    else { selectAirport(null); el('date-panel').hidden = true; }
  }
  gesture = null;
};
canvas.onpointercancel = e => { pointers.delete(e.pointerId); pinch = null; gesture = null; };
canvas.onpointerleave = () => { if (airports) { airports.hover(null); canvas.style.cursor = ''; } };
canvas.onkeydown = e => {
  if (intro) return;
  const step = 8 / zoom;
  if (e.key === 'ArrowRight') lon += step; else if (e.key === 'ArrowLeft') lon -= step;
  else if (e.key === 'ArrowUp') lat += step; else if (e.key === 'ArrowDown') lat -= step; else return;
  e.preventDefault(); target = null; lon = ((lon + 540) % 360) - 180; lat = Math.max(-89, Math.min(89, lat));
};
addEventListener('keydown', e => {
  const typing = e.target.closest('input,select,textarea,dialog');
  if (e.key === 'Escape') {
    if (seats.open_) { if (!seats.back()) closeSeats(); return; }
    if (!el('airport-card').hidden) selectAirport(null);
    else if (!el('date-panel').hidden) el('date-panel').hidden = true;
    else if (trip && !typing) clearTrip();
    return;
  }
  if (typing || e.metaKey || e.ctrlKey || e.altKey || seats.open_) return;
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); playing = !playing; update(); }
  else if (e.key === 'a' || e.key === 'A') setAirports(!showAirports);
  else if (e.key === 'h' || e.key === 'H') toggleUI();
});

// ---------- airports ----------
function selectAirport(p) {
  airports?.select(p || null);
  const card = el('airport-card'); card.hidden = !p;
  if (!p) return;
  const t = clockParts(new Date(instant), p.zone);
  card.innerHTML = '<button class="close round metal" aria-label="Close">×</button><div class="code"></div><h2></h2><p class="meta"></p>'
    + '<div class="actions"><button class="chip metal" data-end="0">Fly from here</button><button class="chip metal" data-end="1">Fly to here</button></div>'
    + '<div class="hub"><button class="chip metal hub-btn">What if this hub closed?</button><div class="hub-out"></div></div>';
  card.querySelector('.code').textContent = p.iata;
  card.querySelector('h2').textContent = p.name;
  card.querySelector('.meta').textContent = p.city + ' · #' + p.rank + ' by passengers (2025) · ' + t.time + ' ' + t.abbreviation;
  card.querySelector('.close').onclick = () => selectAirport(null);
  card.querySelectorAll('[data-end]').forEach(b => b.onclick = () => {
    const i = +b.dataset.end; fields[i].value = p.iata; selectAirport(null); openSheet();
    if (fields[0].value && fields[1].value && fields[0].value !== fields[1].value) submitRoute(); else fields[1 - i].focus();
  });
  card.querySelector('.hub-btn').onclick = () => showHub(p, card.querySelector('.hub-out'), card.querySelector('.hub-btn'));
}
// Day 12 · Power
function showHub(p, out, btn) {
  btn.hidden = true;
  const r = hubImpact(p.iata, trip);
  out.innerHTML = '<div class="stats"><div><b></b><span>nonstop links</span></div><div><b></b><span>one-stop pairs use it</span></div><div><b></b><span>would lose their only link</span></div></div><div class="hub-note"></div><p class="note">Within this project’s 50-airport directory, not the whole air network.</p>';
  const b = out.querySelectorAll('b');
  b[0].textContent = r.nonstops; b[1].textContent = r.viaPairs; b[2].textContent = r.onlyVia;
  const note = out.querySelector('.hub-note');
  if (r.onlyVia === 0) emptyState(note, {glyph: '0', zero: true, title: 'No pair depends on ' + p.iata + ' alone', reason: 'Every one-stop connection through it has another hub in this directory. Zero here is a real answer, not missing data.'});
  else emptyState(note, {glyph: '!', title: r.onlyVia + ' airport pairs would need two stops', reason: 'Of ' + r.onePairs + ' one-stop pairs in the directory, these connect only through ' + p.iata + '.'});
  if (r.tripNote) { const t = document.createElement('p'); t.className = 'note'; t.textContent = r.tripNote; out.prepend(t); }
}
function setAirports(on) { showAirports = on; el('airport-toggle').setAttribute('aria-pressed', String(on)); if (!on) selectAirport(null); }
el('airport-toggle').onclick = () => setAirports(!showAirports);

// ---------- trip planner ----------
const fields = [el('from'), el('to')], list = el('suggestions');
let choices = [], active = -1, editing = null;
function closeList() { list.hidden = true; fields.forEach(f => f.setAttribute('aria-expanded', 'false')); }
function suggest(field) {
  editing = field;
  choices = matches(field.value).slice(0, 6); active = -1; list.replaceChildren();
  choices.forEach(([code, [cityName, , , , name]], i) => {
    const row = document.createElement('div'); row.setAttribute('role', 'option');
    row.innerHTML = '<b></b><span></span>'; row.firstChild.textContent = code; row.lastChild.textContent = cityName + ' · ' + name;
    row.onpointerdown = e => e.preventDefault(); row.onclick = () => pick(i); list.append(row);
  });
  const box = field.closest('.field');
  list.style.top = (box.offsetTop + box.offsetHeight + 6) + 'px';
  list.hidden = !choices.length; field.setAttribute('aria-expanded', String(!list.hidden));
}
function pick(i) { editing.value = choices[i][0]; closeList(); if (editing === fields[0] && !fields[1].value) fields[1].focus(); else submitRoute(); }
for (const f of fields) {
  f.onfocus = () => { f.select(); suggest(f); };
  f.onblur = () => setTimeout(closeList, 120);
  f.oninput = () => { el('picker-error').hidden = true; suggest(f); };
  f.onkeydown = e => {
    if (e.key === 'Escape') { closeList(); return; }
    if (!list.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length;
      [...list.children].forEach((r, i) => r.setAttribute('aria-selected', String(i === active)));
    }
    if (e.key === 'Enter' && !list.hidden && choices.length && (active >= 0 || !catalog[f.value.trim().toUpperCase()])) { e.preventDefault(); pick(Math.max(0, active)); }
  };
}
el('swap').onclick = () => { [fields[0].value, fields[1].value] = [fields[1].value, fields[0].value]; if (trip && fields[0].value && fields[1].value) submitRoute(); };
function resolve(f) { const code = f.value.trim().toUpperCase(); if (catalog[code]) return code; const m = matches(f.value); return m.length === 1 ? m[0][0] : null; }
function submitRoute() {
  const a = resolve(fields[0]), b = resolve(fields[1]), err = el('picker-error');
  if (!a || !b) return emptyState(err, {title: 'Choose two airports', reason: 'Type a city or code and pick from the list. This directory covers the 50 busiest airports.'});
  if (a === b) return emptyState(err, {title: 'Same airport twice', reason: 'Pick a different destination.'});
  const rows = tripOptions(a, b, fares, '');
  if (!rows.length) return emptyState(err, {glyph: '∅', title: 'Not in this directory', reason: 'No nonstop or one-stop link between ' + a + ' and ' + b + ' is listed here. That does not mean no flight exists. Try a nearby hub.'});
  fields[0].value = a; fields[1].value = b; startTrip(rows[0].codes);
}
el('picker').onsubmit = e => { e.preventDefault(); submitRoute(); };
let fares = [];
fetch('../network/fares.json', {cache: 'no-cache'}).then(r => r.json()).then(d => { fares = Array.isArray(d) ? d : []; if (trip) renderOptions(); }).catch(() => {});

function startTrip(codes, departure = instant) {
  el('picker-error').hidden = true; closeList(); selectAirport(null);
  trip = makeTrip(codes, departure); sun = sunSamples(trip); seat = windowSeat(trip, sun);
  target = {lon: trip.mid.lon, lat: Math.max(-50, Math.min(55, trip.mid.lat)), zoom: Math.max(zoom, globeZoom())};
  const url = new URL(location.href); url.searchParams.set('flight', codes.join('-')); history.replaceState(null, '', url);
  el('flight-info').hidden = false; el('clear-route').hidden = false;
  el('dep-code').textContent = trip.origin + ' · Depart';
  el('arr-code').textContent = trip.destination + ' · Arrive';
  el('flight-dist').textContent = (codes.length > 2 ? 'via ' + codes[1] + ' · ' : 'Nonstop · ') + Math.round(trip.km).toLocaleString('en-US') + ' km';
  el('dep-time').textContent = localStamp(trip.departure, trip.o[3]);
  el('arr-time').textContent = localStamp(trip.arrival, trip.d[3]);
  el('pass-start').textContent = trip.origin + ' ' + clockParts(new Date(trip.departure), trip.o[3]).time;
  el('pass-end').textContent = clockParts(new Date(trip.arrival), trip.d[3]).time + ' ' + trip.destination;
  el('pass-mid').textContent = codes.length > 2 ? 'Connect ' + codes[1] : fmtDur(trip.minutes);
  renderOptions(); renderSeat(); updateTrip();
}
function clearTrip() {
  if (seats.open_) seats.close();
  trip = sun = seat = null; target = null;
  el('flight-info').hidden = true; el('clear-route').hidden = true; el('picker-error').hidden = true;
  fields.forEach(f => f.value = '');
  el('trip-summary').textContent = 'Plan a flight';
  const url = new URL(location.href); url.searchParams.delete('flight'); history.replaceState(null, '', url);
}
el('clear-route').onclick = clearTrip;
el('depart-now').onclick = () => { if (trip) startTrip(trip.codes, instant); };

function renderOptions() {
  const box = el('trip-options'); box.replaceChildren();
  const rows = tripOptions(trip.origin, trip.destination, fares, dateKey(new Date(trip.departure), trip.o[3]));
  for (const row of rows) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'option'; b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(row.codes.join() === trip.codes.join()));
    b.innerHTML = '<span></span><span></span>';
    b.firstChild.textContent = row.codes.length === 2 ? 'Nonstop' : 'via ' + row.codes[1];
    b.lastChild.textContent = fmtDur(row.minutes) + (row.quote ? ' · $' + row.quote.price : ' · est.');
    b.onclick = () => startTrip(row.codes, trip.departure);
    box.append(b);
  }
  el('options-note').textContent = rows.some(r => r.quote)
    ? 'Fares are one-way USD snapshots with their check date. Confirm before booking.'
    : 'No verified fare for this date, so none is shown. Times are estimates; connections assume 2 hours.';
}

function updateTrip() {
  const s = tripState(trip, instant), span = trip.arrival - trip.departure;
  const t = Math.max(0, Math.min(1, (instant - trip.departure) / span)), m = t * trip.minutes;
  const status = t <= 0 ? 'Boarding' : t >= 1 ? 'Landed' : s.waiting ? 'Connecting at ' + trip.codes[s.leg] : fmtDur(m) + ' in';
  el('flight-elapsed').textContent = status;
  el('trip-summary').textContent = trip.codes.join(' → ') + ' · ' + status;
  el('pass-now').textContent = t > 0 && t < 1 ? fmtDur(trip.minutes - m) + ' to go' : '';
  el('pass').setAttribute('aria-valuenow', String(Math.round(t * 100)));
  drawPass(t);
  updateJetlag();
}

// ---------- Day 25 · boarding-pass timeline ----------
const passCanvas = el('pass'), pctx = passCanvas.getContext('2d');
function skyColor(alt, air) {
  const night = [20, 30, 52], dusk = [214, 132, 74], day = [142, 180, 214];
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const c = alt <= -6 ? night : alt < 0 ? mix(night, dusk, (alt + 6) / 6) : alt < 8 ? mix(dusk, day, alt / 8) : day;
  return 'rgb(' + (air ? c : c.map(v => Math.round(v * .55))).join(',') + ')';
}
function drawPass(t) {
  if (!sun) return;
  const w = passCanvas.clientWidth, h = passCanvas.clientHeight, dpr = Math.min(devicePixelRatio, 2);
  if (!w) return;
  if (passCanvas.width !== Math.round(w * dpr)) { passCanvas.width = Math.round(w * dpr); passCanvas.height = Math.round(h * dpr); }
  pctx.setTransform(dpr, 0, 0, dpr, 0, 0); pctx.clearRect(0, 0, w, h);
  const span = trip.arrival - trip.departure, x = time => (time - trip.departure) / span * w;
  pctx.save(); pctx.beginPath(); pctx.roundRect(0, 6, w, h - 12, 7); pctx.clip();
  for (let i = 0; i < sun.length; i++) {
    const a = sun[i], next = sun[i + 1];
    const x0 = x(a.time), x1 = next ? x(next.time) : w;
    pctx.fillStyle = skyColor(a.alt, a.air); pctx.fillRect(x0, 0, Math.max(1, x1 - x0 + .5), h);
  }
  // connection: hatched
  trip.legs.slice(0, -1).forEach((leg, i) => {
    const x0 = x(leg.arrival), x1 = x(trip.legs[i + 1].departure);
    pctx.fillStyle = 'rgba(8,10,14,.55)'; pctx.fillRect(x0, 0, x1 - x0, h);
    pctx.strokeStyle = 'rgba(255,255,255,.18)'; pctx.lineWidth = 1;
    for (let k = x0 - h; k < x1; k += 5) { pctx.beginPath(); pctx.moveTo(k, h); pctx.lineTo(k + h, 0); pctx.stroke(); }
  });
  // sunrise / sunset ticks
  for (const ev of seat?.events || []) {
    const xe = x(ev.mid); pctx.fillStyle = '#ffd6a6'; pctx.fillRect(xe - 1, 6, 2, h - 12);
  }
  // flown part brighter, ahead dimmed
  pctx.fillStyle = 'rgba(5,7,10,.38)'; pctx.fillRect(t * w, 0, w - t * w, h);
  pctx.restore();
  // hour ticks
  pctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let k = 1; k * HOUR < span; k++) { const xk = k * HOUR / span * w; pctx.fillRect(xk, h - 9, 1, 3); }
  // knob
  const xk = Math.max(8, Math.min(w - 8, t * w));
  pctx.shadowColor = 'rgba(0,0,0,.6)'; pctx.shadowBlur = 6;
  pctx.fillStyle = '#fff'; pctx.beginPath(); pctx.roundRect(xk - 2, 1, 4, h - 2, 2); pctx.fill();
  pctx.shadowBlur = 0;
}
function passSeek(e) {
  const b = passCanvas.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width));
  playing = false; instant = trip.departure + f * (trip.arrival - trip.departure); update();
}
passCanvas.onpointerdown = e => { if (!trip) return; passCanvas.setPointerCapture(e.pointerId); passSeek(e); passCanvas.onpointermove = passSeek; };
passCanvas.onpointerup = passCanvas.onpointercancel = () => { passCanvas.onpointermove = null; };
passCanvas.onkeydown = e => {
  if (!trip || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault(); playing = false; instant += (e.key === 'ArrowRight' ? 1 : -1) * 15 * 60000;
  instant = Math.max(trip.departure, Math.min(trip.arrival, instant)); update();
};

// ---------- Day 05 · window seat ----------
const seats = seatPage(el('seat-page'), {fmtDur, onClose: () => closeSeats()});
function openSeats(saved) { if (!trip) return; seats.open({trip, sun, seat}, instant, saved); }
function closeSeats() { seats.close(); el('open-seat').focus(); }
el('open-seat').onclick = () => openSeats();
addEventListener('resize', () => seats.resize());
function renderSeat() {
  const box = el('seat-body'); box.replaceChildren();
  const line = (icon, title, sub) => {
    const d = document.createElement('div'); d.className = 'seat-line';
    d.innerHTML = '<span class="seat-icon"></span><div class="seat-text"><b></b><span></span></div>';
    d.querySelector('.seat-icon').textContent = icon; d.querySelector('b').textContent = title; d.querySelector('.seat-text > span').textContent = sub;
    box.append(d);
  };
  for (const ev of seat.events) {
    const legNote = trip.legs.length > 1 ? ' · leg ' + (ev.leg + 1) : '';
    line(ev.kind === 'sunrise' ? '☀︎' : '☾', (ev.kind === 'sunrise' ? 'Sunrise' : 'Sunset') + ' on the ' + ev.side + ' side',
      fmtDur(ev.after) + ' after departure' + legNote + ' · ' + clockParts(new Date(+trip.departure + ev.after * 60000), trip.o[3]).time + ' ' + trip.origin + ' time');
  }
  if (!seat.events.length) {
    const holder = document.createElement('div'); box.append(holder);
    if (seat.dayShare > .6) emptyState(holder, {glyph: '☀︎', zero: true, title: 'No sunrise or sunset on this flight', reason: 'It stays in daylight' + (seat.daySide ? ', with the sun mostly on the ' + seat.daySide + ' side.' : '.')});
    else if (seat.dayShare < .1) emptyState(holder, {glyph: '☾', zero: true, title: 'No sunrise or sunset on this flight', reason: 'It flies almost entirely at night. Either side works for city lights.'});
    else emptyState(holder, {glyph: '–', zero: true, title: 'No sunrise or sunset in the air', reason: 'The change of light happens on the ground before departure or after landing.'});
  } else if (seat.daySide) {
    const p = document.createElement('p'); p.className = 'note';
    p.textContent = Math.round(seat.dayShare * 100) + '% of the flight is in daylight; the sun is mostly on the ' + seat.daySide + ' side.';
    box.append(p);
  }
}

// ---------- Day 28 · body clock ----------
const sleepPref = (() => {
  try {
    const a = JSON.parse(localStorage.getItem('dtd-sleep'));
    if (Array.isArray(a) && a.length === 2 && a.every(n => Number.isInteger(n) && n >= 0 && n < 24)) return a;
  } catch { /* Storage may be disabled. */ }
  return [23, 7];
})();
for (const id of ['jl-bed', 'jl-wake']) for (let h = 0; h < 24; h++) el(id).add(new Option(String(h).padStart(2, '0') + ':00', String(h)));
el('jl-bed').value = sleepPref[0]; el('jl-wake').value = sleepPref[1];
function paintSleep(bar) {
  bar.querySelectorAll('.jl-sleep').forEach(n => n.remove());
  const [bed, wake] = sleepPref, spans = bed < wake ? [[bed, wake]] : [[bed, 24], [0, wake]];
  for (const [a, b] of spans) { const s = document.createElement('span'); s.className = 'jl-sleep'; s.style.left = a / 24 * 100 + '%'; s.style.width = (b - a) / 24 * 100 + '%'; bar.prepend(s); }
}
el('jl-bed').onchange = el('jl-wake').onchange = () => {
  sleepPref[0] = +el('jl-bed').value; sleepPref[1] = +el('jl-wake').value;
  try { localStorage.setItem('dtd-sleep', JSON.stringify(sleepPref)); } catch { /* Session only. */ } paintSleep(el('jl-body')); paintSleep(el('jl-dest')); if (trip) updateJetlag();
};
paintSleep(el('jl-body')); paintSleep(el('jl-dest'));
const hourOf = (d, zone) => { const [h, m] = clockParts(d, zone).time.split(':').map(Number); return h + m / 60; };
const asleep = h => { const [bed, wake] = sleepPref; return bed < wake ? h >= bed && h < wake : h >= bed || h < wake; };
function updateJetlag() {
  const d = new Date(instant), bh = hourOf(d, trip.o[3]), dh = hourOf(d, trip.d[3]);
  el('jl-body-label').textContent = 'Body · ' + trip.origin;
  el('jl-dest-label').textContent = trip.destination + ' local';
  el('jl-body').querySelector('.jl-now').style.left = bh / 24 * 100 + '%';
  el('jl-dest').querySelector('.jl-now').style.left = dh / 24 * 100 + '%';
  el('jl-body-time').textContent = clockParts(d, trip.o[3]).time;
  el('jl-dest-time').textContent = clockParts(d, trip.d[3]).time;
  const shift = offsetHours(d, trip.d[3]) - offsetHours(d, trip.o[3]), a = asleep(bh), b = asleep(dh);
  el('jl-status').textContent = shift === 0 ? 'Same clock at both ends — no time shift.'
    : trip.destination + ' is ' + Math.abs(shift) + ' h ' + (shift > 0 ? 'ahead of' : 'behind') + ' your body. '
      + (a && !b ? 'Your body expects sleep while ' + trip.destination + ' is awake.' : !a && b ? trip.destination + ' is asleep while your body feels awake.' : a && b ? 'Both clocks say night.' : 'Both clocks are in waking hours.');
}

// ---------- Day 30 · printed trip card ----------
function printCard() {
  if (!trip) return;
  const card = el('print-card'), esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
  const W = 360, H = 180, px = (lo, la) => [(lo + 180) / 360 * W, (90 - la) / 180 * H];
  let grid = '';
  for (let lo = -150; lo <= 150; lo += 30) grid += `<line x1="${px(lo, 0)[0]}" y1="0" x2="${px(lo, 0)[0]}" y2="${H}"/>`;
  for (let la = -60; la <= 60; la += 30) grid += `<line x1="0" y1="${px(0, la)[1]}" x2="${W}" y2="${px(0, la)[1]}"/>`;
  let path = '';
  for (const leg of trip.legs) {
    let d = '', prev = null;
    for (const s of leg.samples) {
      const lo = s.lon * 180 / Math.PI, la = s.lat * 180 / Math.PI, [x, y] = px(lo, la);
      d += (prev === null || Math.abs(lo - prev) > 180 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
      prev = lo;
    }
    path += `<path d="${d}"/>`;
  }
  const dots = trip.codes.map(c => { const a = catalog[c], [x, y] = px(a[1], a[2]); return `<circle cx="${x}" cy="${y}" r="3"/><text x="${x + 5}" y="${y - 5}">${c}</text>`; }).join('');
  const seatText = seat.events.length ? seat.events.map(e => (e.kind === 'sunrise' ? 'Sunrise' : 'Sunset') + ' on the ' + e.side + ' side, ' + fmtDur(e.after) + ' after departure').join('. ') + '.'
    : 'No sunrise or sunset in the air on this flight.';
  card.innerHTML = `<div class="pc-top"><div><div class="pc-brand">Dusk Till Dawn · Trip card</div><div class="pc-route">${esc(trip.origin)}<span>→</span>${trip.codes.length > 2 ? esc(trip.codes[1]) + '<span>→</span>' : ''}${esc(trip.destination)}</div></div>
    <div style="text-align:right">${esc(catalog[trip.origin][0])} to ${esc(catalog[trip.destination][0])}<br>${Math.round(trip.km).toLocaleString('en-US')} km · ${fmtDur(trip.minutes)} (estimated)</div></div>
    <div class="pc-grid"><div>
      <div class="pc-facts"><div><small>Depart</small><b>${esc(localStamp(trip.departure, trip.o[3]))}</b></div><div><small>Arrive</small><b>${esc(localStamp(trip.arrival, trip.d[3]))}</b></div>
      <div><small>Time shift</small><b>${esc(el('jl-status').textContent.split('. ')[0])}</b></div><div><small>Route</small><b>${trip.codes.length > 2 ? 'One stop via ' + esc(trip.codes[1]) : 'Nonstop'}</b></div></div>
      <p class="pc-seat"><b>Window seat.</b> ${esc(seatText)}</p>
      <div class="pc-notes"><p>First land I saw</p><div class="pc-line"></div><p>Sunrise / sunset from my window</p><div class="pc-line"></div><p>Notes</p><div class="pc-line"></div><div class="pc-line"></div></div>
    </div>
    <svg class="pc-map" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#f6f4ef"/><g stroke="#dcd8cf" stroke-width=".6">${grid}</g><g fill="none" stroke="#9c7a45" stroke-width="1.6">${path}</g><g fill="#15171a" font-size="9" font-family="sans-serif">${dots}</g></svg></div>
    <div class="pc-foot">Simulated great-circle flight; times are estimates from a November 2026 route snapshot. Write on it, then bring the trip back to the map.</div>`;
  print();
}
el('print-trip').onclick = printCard;

// ---------- sheet (collapsible on phones) ----------
const sheet = el('trip');
function openSheet() { sheet.classList.remove('collapsed'); el('sheet-toggle').setAttribute('aria-expanded', 'true'); }
el('sheet-toggle').onclick = () => {
  const collapsed = sheet.classList.toggle('collapsed');
  el('sheet-toggle').setAttribute('aria-expanded', String(!collapsed));
};
if (innerWidth < 640) { sheet.classList.add('collapsed'); el('sheet-toggle').setAttribute('aria-expanded', 'false'); }

// ---------- start ----------
el('skip-camera').onclick = start;
try {
  render = await earthView(canvas);
  const f = parseTrip(new URLSearchParams(location.search).get('flight'));
  airportLayer(overlay).then(l => { airports = l; }).catch(() => { el('airport-toggle').disabled = true; toast('Airport points could not load. Flights still work.'); });
  if (f) { fields[0].value = f[0]; fields[1].value = f.at(-1); startTrip(f); }
  const savedSeat = new URLSearchParams(location.search).get('seat');
  if (f && savedSeat) openSeats(savedSeat);
  el('loading').hidden = true; document.body.classList.add('intro-running');
  const enter = () => { el('welcome').close(); introStart = performance.now(); el('skip-camera').hidden = reduced; if (reduced) start(); requestAnimationFrame(frame); };
  render(0, lon, lat, zoom, sunVector(new Date(instant)), 'World');
  el('explore').onclick = enter;
  el('welcome').oncancel = e => { e.preventDefault(); enter(); };
  if (f || location.hash === '#earth') { enter(); start(); } else el('welcome').showModal();
} catch (err) {
  el('loading').hidden = true;
  const gl = /webgl/i.test(err?.message || '');
  emptyState(el('error'), {glyph: '!', title: 'The globe could not load', reason: gl
    ? 'This browser could not start 3D graphics (WebGL). Turn on hardware acceleration in its settings, or try another browser.'
    : (err?.message || 'The imagery failed to load.') + ' Check your connection, then reload.'});
  el('error').classList.add('glass');
  const b = document.createElement('button'); b.className = 'primary'; b.textContent = 'Try again'; b.style.cssText = 'grid-column:2;justify-self:start;margin-top:12px;padding:0 18px'; b.onclick = () => location.reload();
  el('error').append(b);
}
