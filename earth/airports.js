// Day 1 · Points — the world's 50 busiest airports by 2025 passengers, on the same globe.
import {rankedAirports} from '../flight/airport-catalog.js';
// Points only: this layer never adds connections to the flight network.
const RAD = Math.PI / 180;

export async function airportLayer(canvas) {
  const pts = Object.entries(rankedAirports).map(([iata, [city, lon, lat, zone, name]], i) => ({
    iata, name, city, zone, rank: i + 1, size: 3,
    sl: Math.sin(lat * RAD), cl: Math.cos(lat * RAD), lon: lon * RAD,
    x: 0, y: 0, on: false
  }));
  const ctx = canvas.getContext('2d');
  let selected = null, view = null;

  function draw(v, visible) {
    view = v;
    const dpr = Math.min(devicePixelRatio, 2);
    const W = Math.round(v.w * dpr), H = Math.round(v.h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, v.w, v.h);
    if (!visible) { pts.forEach(p => p.on = false); return; }
    const sc = Math.sin(v.cy), cc = Math.cos(v.cy);
    const ox = v.w / 2, oy = v.h * (0.5 - 0.012 * v.progress);
    // Show more of the smaller airports as the globe grows on screen.
    const scale = v.radius / Math.min(v.w, v.h);
    const minSize = 1;
    const fade = Math.min(1, v.progress * 1.4);
        for (const p of pts) {
      p.on = false;
      if (p.size < minSize) continue;
      const d = p.lon - v.cx, cd = Math.cos(d);
      const depth = sc * p.sl + cc * p.cl * cd; // >0 on the facing hemisphere
      if (depth <= 0.02) continue;
      p.x = ox + p.cl * Math.sin(d) * v.radius;
      p.y = oy - (cc * p.sl - sc * p.cl * cd) * v.radius;
      if (p.x < -10 || p.y < -10 || p.x > v.w + 10 || p.y > v.h + 10) continue;
      p.on = true;
    }
    ctx.globalCompositeOperation = 'source-over';
    // Dark ring + bright core: readable over both daylight imagery and city lights.
    for (const p of pts) {
      if (!p.on) continue;
      const limb = Math.min(1, (sc * p.sl + cc * p.cl * Math.cos(p.lon - v.cx)) * 4) * (0.35 + 0.65 * fade);
      const r = 4 * Math.min(1.3, 0.9 + scale * 0.1);
      ctx.globalAlpha = limb;
      ctx.fillStyle = 'rgba(80,190,255,.22)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(3,10,20,.85)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#7fd3ff';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.45, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (selected?.on) {
      const p = selected;
      ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, 7); ctx.stroke();
      ctx.font = '600 12px "DM Sans", Arial, sans-serif';
      ctx.textBaseline = 'middle';
      const label = p.iata + '  ' + (p.city || p.name);
      const tx = p.x + 15, tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(5,10,16,.72)';
      ctx.fillRect(tx - 6, p.y - 11, tw + 12, 22);
      ctx.fillStyle = '#eef6fb';
      ctx.fillText(label, tx, p.y);
    }
  }

  function hit(x, y) {
    let best = null, bd = 22 * 22;
    for (const p of pts) {
      if (!p.on) continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd || (d === bd && best && p.size > best.size)) { bd = d; best = p; }
    }
    return best;
  }

  return {
    draw, hit, count: pts.length,
    select(p) { selected = p; return p; },
    get selected() { return selected; }
  };
}
