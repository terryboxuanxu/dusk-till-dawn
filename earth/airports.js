// Day 1 · Points — the world's 50 busiest airports by 2025 passengers, on the same globe.
import {rankedAirports} from '../flight/airport-catalog.js';
const RAD = Math.PI / 180;
const FONT = '600 12px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI Variable", "Helvetica Neue", sans-serif';
const SMALL = '500 10.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI Variable", "Helvetica Neue", sans-serif';

export async function airportLayer(canvas) {
  const pts = Object.entries(rankedAirports).map(([iata, [city, lon, lat, zone, name]], i) => ({
    iata, name, city, zone, rank: i + 1,
    sl: Math.sin(lat * RAD), cl: Math.cos(lat * RAD), lon: lon * RAD,
    x: 0, y: 0, on: false, glow: 0
  }));
  const ctx = canvas.getContext('2d');
  let selected = null, hovered = null;

  function label(p, strong) {
    const code = p.iata, rest = '  ' + p.city;
    ctx.font = FONT; const w1 = ctx.measureText(code).width;
    ctx.font = SMALL; const w2 = ctx.measureText(rest).width;
    const x = p.x + 13, y = p.y, w = w1 + w2 + 16, h = 22;
    ctx.fillStyle = 'rgba(16,19,24,.86)';
    ctx.beginPath(); ctx.roundRect(x, y - h / 2, w, h, 11); ctx.fill();
    const edge = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
    edge.addColorStop(0, 'rgba(255,255,255,.38)'); edge.addColorStop(1, 'rgba(255,255,255,.08)');
    ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = FONT; ctx.fillStyle = strong ? '#f4e6cc' : '#f2f5f8'; ctx.fillText(code, x + 8, y + .5);
    ctx.font = SMALL; ctx.fillStyle = '#aab3bd'; ctx.fillText(rest, x + 8 + w1, y + .5);
  }

  function draw(v, visible) {
    const dpr = Math.min(devicePixelRatio, 2);
    const W = Math.round(v.w * dpr), H = Math.round(v.h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    if (!visible) { pts.forEach(p => p.on = false); return; }
    const sc = Math.sin(v.cy), cc = Math.cos(v.cy);
    const ox = v.w / 2, oy = v.h * (0.5 - 0.012 * v.progress);
    const fade = Math.min(1, v.progress * 1.4);
    const zoomed = Math.min(1.25, 0.9 + (v.radius / Math.min(v.w, v.h)) * 0.12);
    for (const p of pts) {
      p.on = false;
      const d = p.lon - v.cx, cd = Math.cos(d);
      const depth = sc * p.sl + cc * p.cl * cd;
      if (depth <= 0.03) continue;
      p.x = ox + p.cl * Math.sin(d) * v.radius;
      p.y = oy - (cc * p.sl - sc * p.cl * cd) * v.radius;
      if (p.x < -20 || p.y < -20 || p.x > v.w + 20 || p.y > v.h + 20) continue;
      p.on = true;
      const focus = p === hovered || p === selected;
      p.glow += ((focus ? 1 : 0) - p.glow) * 0.25;
      const alpha = Math.min(1, depth * 4) * (0.35 + 0.65 * fade);
      const r = (p.rank <= 10 ? 4.6 : 3.6) * zoomed * (1 + 0.35 * p.glow);
      ctx.globalAlpha = alpha;
      if (p.glow > 0.02) {
        ctx.fillStyle = `rgba(236,214,176,${0.22 * p.glow})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 7); ctx.fill();
      }
      // dark seat keeps the ring readable on daylight imagery
      ctx.fillStyle = 'rgba(8,11,16,.55)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.2, 0, 7); ctx.fill();
      // brushed-metal ring
      const warm = p.glow > .5;
      const ring = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
      ring.addColorStop(0, warm ? '#fff3dc' : '#f4f6f8');
      ring.addColorStop(0.55, warm ? '#d8bd8e' : '#a9b2bc');
      ring.addColorStop(1, warm ? '#f1dcb6' : '#dfe4e9');
      ctx.strokeStyle = ring; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
      ctx.fillStyle = warm ? '#fff6e6' : '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.3 + 0.6 * p.glow, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (hovered?.on && hovered !== selected) label(hovered, false);
    if (selected?.on) label(selected, true);
  }

  function hit(x, y, radius = 18) {
    let best = null, bd = radius * radius;
    for (const p of pts) {
      if (!p.on) continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  return {
    draw, hit, count: pts.length, pts,
    select(p) { selected = p; return p; },
    hover(p) { hovered = p; },
    get selected() { return selected; }
  };
}
