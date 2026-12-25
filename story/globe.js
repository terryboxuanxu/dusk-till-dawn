// Full-screen globe for the home page story. It uses the planner globe's shader and Earth texture
// (earth/sphere.js), drawn across the whole window so the Earth's centre can sit anywhere on screen.
// Routes are drawn on a 2D canvas above it, lifted off the surface so they read as flight paths.
import {vertex,frag,cpu} from '../earth/sphere.js?v=1';

const rad = Math.PI / 180, {sin, cos, sqrt, max, min, abs, PI} = Math;
const clamp = (v, a, b) => max(a, min(b, v));
// Same look as the planner globe, but with full-resolution maps once they arrive: 4K day, night
// and cloud maps for the world and an 8K day map (113 pixels a degree) plus a 4K night map for the
// lower 48, blended in with a soft edge. Until then it reads the small packed atlas. Phones and
// tablets get a lighter set (a 4K lower 48 and 2K world, night and cloud maps, about a quarter of
// the graphics memory), since the full set can crash a phone's browser tab.
const US = [-132, 20, -60, 56];
const shader = frag
  .replace('uniform vec3 view;', 'uniform vec3 view;uniform vec4 shape;uniform float hd;uniform sampler2D dayW,nightW,cloud,dayU,nightU;')
  .replace('vec2 p=pos*1.2/view.z;', 'vec2 p=pos*shape.xy-shape.zw;')
  .replace('vec3 day=texture2D(atlas,vec2(u,v/3.)).rgb*255.;\n  vec3 night=texture2D(atlas,vec2(u,(1.+v)/3.)).rgb*255.;\n  vec2 atm=texture2D(atlas,vec2(u,(2.+v)/3.)).rg;',
    `vec3 day,night;vec2 atm;
  if(hd>.5){
   vec2 g=vec2(u,v),q=vec2((u*360.-180.-(${US[0]}.))/${US[2] - US[0]}.,(90.-v*180.-(${US[3]}.))/(${US[1] - US[3]}.));
   float w=smoothstep(0.,.025,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
   q=clamp(q,0.,1.);
   day=mix(texture2D(dayW,g).rgb,texture2D(dayU,q).rgb,w)*255.;
   night=mix(texture2D(nightW,g).rgb,texture2D(nightU,q).rgb,w)*255.;
   atm=texture2D(cloud,g).rg;
  }else{
   day=texture2D(atlas,vec2(u,v/3.)).rgb*255.;
   night=texture2D(atlas,vec2(u,(1.+v)/3.)).rgb*255.;
   atm=texture2D(atlas,vec2(u,(2.+v)/3.)).rg;
  }`);
const asset = name => new URL('../earth/assets/' + name, import.meta.url).href;

function webgl(canvas, onSharp) {
  const gl = canvas.getContext('webgl', {alpha: true, premultipliedAlpha: false, depth: false, antialias: false});
  if (!gl || !shader.includes('texture2D(dayU,q)')) return null;
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, shader]]) {
    const s = gl.createShader(kind); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const xy = gl.getAttribLocation(program, 'xy'); gl.enableVertexAttribArray(xy); gl.vertexAttribPointer(xy, 2, gl.FLOAT, false, 0, 0);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const light = matchMedia('(pointer: coarse)').matches || (navigator.deviceMemory || 8) <= 4;
  // One texture unit per map. Full maps are mipmapped so they stay crisp, not grainy, when zoomed out.
  const units = {atlas: 0, dayW: 1, nightW: 2, cloud: 3, dayU: 4, nightU: 5}, tex = {};
  for (const [name, unit] of Object.entries(units)) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    tex[name] = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex[name]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, name === 'dayU' || name === 'nightU' || name === 'atlas' ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
  }
  const upload = (name, img) => {
    gl.activeTexture(gl.TEXTURE0 + units[name]);
    gl.bindTexture(gl.TEXTURE_2D, tex[name]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    if (name !== 'atlas') {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    }
  };
  const view = gl.getUniformLocation(program, 'view'), shape = gl.getUniformLocation(program, 'shape'), hdOn = gl.getUniformLocation(program, 'hd');
  let last, ready = 0;
  // Each map goes to the graphics card as soon as it arrives, rather than holding all five decoded
  // images until the last one loads; the shader switches to them once all five are in.
  const sharp = async () => {
    if (navigator.connection?.saveData || maxSize < 4096) return;
    const files = light
      ? [['dayU', 'hd/day-us-4k.webp'], ['nightU', 'hd/2k/night-us.webp'], ['dayW', 'hd/2k/day-world.webp'], ['nightW', 'hd/2k/night-world.webp'], ['cloud', 'hd/2k/clouds.webp']]
      : [['dayU', maxSize >= 8192 ? 'hd/day-us.webp' : 'hd/day-us-4k.webp'], ['nightU', 'hd/night-us.webp'], ['dayW', 'hd/day-world.webp'], ['nightW', 'hd/night-world.webp'], ['cloud', 'hd/clouds.webp']];
    await Promise.all(files.map(([name, f]) => new Promise((ok, no) => {
      const i = new Image(); i.decoding = 'async';
      i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => { upload(name, i); ok() });
      i.onerror = no; i.src = asset(f);
    })));
    ready = 1;
    onSharp();
  };
  return Object.assign((img, lon, lat, W, H, cx, cy, R, k) => {
    const w = Math.round(W * k), h = Math.round(H * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    if (last !== img) { upload('atlas', img); last = img }
    gl.viewport(0, 0, w, h);
    gl.uniform3f(view, lon * rad, lat * rad, 1);
    gl.uniform4f(shape, W / 2 / R, H / 2 / R, (cx - W / 2) / R, (H / 2 - cy) / R);
    gl.uniform1f(hdOn, ready);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }, {sharp: () => sharp().catch(() => {})});
}

// Without WebGL: the planner's software renderer on a square canvas placed under the globe.
function software(canvas) {
  const paint = cpu(canvas);
  return (img, lon, lat, W, H, cx, cy, R) => {
    const size = 2.4 * R;
    Object.assign(canvas.style, {width: size + 'px', height: size + 'px', left: cx - size / 2 + 'px', top: cy - size / 2 + 'px', inset: 'auto'});
    paint(img, lon * rad, lat * rad, 1, min(size, 700), false);
  };
}

// Unit vector for a point, in Earth-fixed axes.
const vec = p => [cos(p.lat * rad) * cos(p.lon * rad), cos(p.lat * rad) * sin(p.lon * rad), sin(p.lat * rad)];
// Points along the great circle from a to b, lifted off the ground in the middle.
function path(a, b, n = 48) {
  const A = vec(a), B = vec(b), d = Math.acos(clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1)), out = [];
  const lift = .08 * d + .012;
  for (let i = 0; i <= n; i++) {
    const t = i / n, s1 = d < 1e-6 ? 1 - t : sin((1 - t) * d) / sin(d), s2 = d < 1e-6 ? t : sin(t * d) / sin(d), h = 1 + lift * 4 * t * (1 - t);
    out.push([(s1 * A[0] + s2 * B[0]) * h, (s1 * A[1] + s2 * B[1]) * h, (s1 * A[2] + s2 * B[2]) * h]);
  }
  return out;
}

export function createGlobe(host, {reduce = false} = {}) {
  const base = document.createElement('canvas'), over = document.createElement('canvas');
  base.className = 'globe-base'; over.className = 'globe-over';
  host.append(base, over);
  const ctx = over.getContext('2d');
  let paint = webgl(base, () => draw()), img, W = 0, H = 0, k = 1, frame = 0, clock = 0, hiRes = false;
  if (!paint) { host.classList.add('software'); paint = software(base) }

  // Camera and layers. The story timeline tweens these numbers.
  const S = {lon: -85, lat: -32, R: 1.05, cx: .5, cy: 1.6, spin: 0, phl: 0, dem: 0, demA: 1, ns: 0, nsA: 1, smf: 0, gaps: 0, gapsA: 1, ind: 0, pick: 0, dim: 0, minX: .43};
  const routes = {origin: null, code: '', city: '', demand: [], nonstops: [], gaps: [], focus: null, ind: null, picks: []};
  const camera = () => {
    const m = min(W, H);
    return {lon: S.lon + S.spin, lat: S.lat, R: S.R * m, cx: S.cx * W, cy: S.cy * H};
  };

  function load(name) {
    const image = new Image();
    image.onload = () => { if (!img || image.width > img.width) { img = image; draw() } };
    image.src = asset(name);
  }
  load('earth-lite.webp');
  // WebGL: full-resolution maps; the software fallback only gets the larger atlas.
  const sharpen = () => { if (hiRes) return; hiRes = true; if (paint.sharp) paint.sharp(); else if (!navigator.connection?.saveData) load('earth-map.webp') };
  setTimeout(sharpen, 600);

  function size() {
    W = host.clientWidth; H = host.clientHeight;
    k = min(devicePixelRatio || 1, 2, 3840 / max(W, H, 1));
    over.width = Math.round(W * k); over.height = Math.round(H * k);
    draw();
  }

  // Camera transform of an Earth-fixed vector: x right, y up, z towards the viewer.
  function project(v, c, ca) {
    const [X, Y, Z] = v, u = X * ca.cl0 + Y * ca.sl0;
    const x = Y * ca.cl0 - X * ca.sl0, y = ca.cp * Z - ca.sp * u, z = ca.sp * Z + ca.cp * u;
    return {x: c.cx + c.R * x, y: c.cy - c.R * y, front: z > 0 || x * x + y * y > 1};
  }

  function line(pts, c, ca, upto) {
    const n = pts.length - 1, end = clamp(upto, 0, 1) * n;
    if (end <= 0) return null;
    ctx.beginPath(); let open = false, last = null;
    for (let i = 0; i <= Math.ceil(end); i++) {
      let v = pts[i];
      if (i > end) { const f = end - (i - 1), a = pts[i - 1]; v = [a[0] + (v[0] - a[0]) * f, a[1] + (v[1] - a[1]) * f, a[2] + (v[2] - a[2]) * f] }
      const p = project(v, c, ca);
      if (!p.front) { open = false; continue }
      if (open) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y);
      open = true; last = p;
    }
    return last;
  }

  function dot(x, y, r, fill, ring) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fillStyle = fill; ctx.fill();
    if (ring) { ctx.lineWidth = 2; ctx.strokeStyle = ring; ctx.stroke() }
  }

  const placed = [];
  function label(text, x, y, {size = 14, color = '#fff', weight = 600, align = 'left', dx = 10, dy = -8, minX = 0} = {}) {
    ctx.font = `${weight} ${size}px -apple-system,BlinkMacSystemFont,"Segoe UI Variable Display","Segoe UI",Arial,sans-serif`;
    const w = ctx.measureText(text).width, left = align === 'left' ? x + dx : x - w - dx, top = y + dy - size;
    if (left < minX || left + w > W - 8 || top < 60 || top > H - 20) return false;
    if (placed.some(b => left < b[0] + b[2] && b[0] < left + w && top < b[1] + b[3] && b[1] < top + size + 4)) return false;
    placed.push([left, top, w, size + 4]);
    ctx.textAlign = 'left'; ctx.fillStyle = color; ctx.shadowColor = '#000c'; ctx.shadowBlur = 8;
    ctx.fillText(text, left, y + dy); ctx.shadowBlur = 0;
    return true;
  }

  function overlay(c) {
    ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, W, H);
    const o = routes.origin;
    if (!o) return;
    const ca = {cl0: cos(c.lon * rad), sl0: sin(c.lon * rad), cp: cos(c.lat * rad), sp: sin(c.lat * rad)};
    const small = W < 768, minX = small ? 0 : W * S.minX;
    placed.length = 0;
    ctx.lineCap = 'round';
    // Demand: every destination travelers fly to, as a dot sized by travelers, spreading out from the origin.
    if (S.dem > 0 && S.demA > 0) {
      const N = routes.demand.length;
      routes.demand.forEach((d, i) => {
        const g = clamp((S.dem - .6 * i / N) / .4, 0, 1);
        if (g <= 0) return;
        const p = project(d.v, c, ca);
        if (!p.front) return;
        ctx.globalAlpha = S.demA * g * (.45 + .5 * d.w);
        dot(p.x, p.y, ((small ? .9 : 1.3) + (small ? 3.5 : 6) * d.w) * (.4 + .6 * g), '#d8ecff');
      });
      ctx.globalAlpha = 1;
    }
    // Today's nonstops: thin blue, growing out of the origin, biggest markets first.
    if (S.ns > 0 && S.nsA > 0) {
      ctx.globalAlpha = S.nsA;
      const N = routes.nonstops.length;
      routes.nonstops.forEach((r, i) => {
        const g = (S.ns - .55 * i / N) / .45;
        if (g <= 0) return;
        ctx.strokeStyle = '#8fcbff'; ctx.lineWidth = (small ? .7 : .9) + 1.6 * r.w;
        ctx.globalAlpha = S.nsA * (.35 + .45 * r.w);
        const end = line(r.pts, c, ca, g);
        ctx.stroke();
        if (end && g >= 1) dot(end.x, end.y, small ? 1.6 : 2, '#d7ecff');
      });
      ctx.globalAlpha = 1;
    }
    // Fare premium: the origin's priciest route for its distance, in orange.
    if (S.ind > 0 && routes.ind) {
      ctx.globalAlpha = min(1, S.ind * 1.5);
      ctx.strokeStyle = '#ff8a4c'; ctx.lineWidth = small ? 3 : 4; ctx.shadowColor = '#e76624'; ctx.shadowBlur = 14;
      const end = line(routes.ind.pts, c, ca, S.ind);
      ctx.stroke(); ctx.shadowBlur = 0;
      if (end && S.ind >= .98) { dot(end.x, end.y, small ? 5 : 6, '#ffb48a', '#04070d'); label(routes.ind.label, end.x, end.y, {size: small ? 13 : 16, color: '#ffd7c2', dx: 12, dy: 5, minX}) }
      ctx.globalAlpha = 1;
    }
    // Markets with travelers and no nonstop: glowing dashes. The largest one is drawn last, on top.
    const dash = reduce ? 0 : -(clock * 22) % 26;
    const gapLine = (r, g, hot) => {
      ctx.setLineDash(small ? [5, 6] : [8, 8]); ctx.lineDashOffset = dash;
      ctx.strokeStyle = hot ? '#ffe2bf' : '#ffc98a'; ctx.lineWidth = (small ? 1.2 : 1.6) + (hot ? 1.6 : 2.4 * r.w);
      ctx.shadowColor = '#ff9d55'; ctx.shadowBlur = hot ? 18 : 10;
      const end = line(r.pts, c, ca, g);
      ctx.stroke(); ctx.shadowBlur = 0; ctx.setLineDash([]);
      return end;
    };
    const ends = [];
    if (S.gaps > 0 && S.gapsA > 0) {
      ctx.globalAlpha = S.gapsA;
      routes.gaps.forEach((r, i) => {
        if (r === routes.focus) return;
        const g = (S.gaps - .5 * i / routes.gaps.length) / .5;
        if (g <= 0) return;
        const end = gapLine(r, g, false);
        if (end && g >= 1) ends.push([r, end]);
      });
      ctx.globalAlpha = 1;
    }
    const smf = routes.focus;
    let smfEnd = null;
    if (smf && (S.smf > 0 || S.gaps > 0)) {
      ctx.globalAlpha = S.smf > 0 ? 1 : S.gapsA;
      smfEnd = gapLine(smf, max(S.smf, S.gaps), S.smf > .5);
      ctx.globalAlpha = 1;
    }
    // The answer: the strongest cases for a new nonstop, drawn one after another. Markets that are
    // not ready yet (shown only when fewer than three are) are fainter.
    const pickEnds = [];
    if (S.pick > 0) {
      routes.picks.forEach((r, i) => {
        const g = (S.pick - .22 * i) / .56;
        if (g <= 0) return;
        ctx.globalAlpha = r.ready ? 1 : .5;
        const end = gapLine(r, min(g, 1), r.ready);
        if (end && g >= 1) pickEnds.push([r, end]);
      });
      ctx.globalAlpha = 1;
    }
    // Origin, then labels with the most important first so they win any overlap.
    const O = project(vec(o), c, ca);
    if (O.front && S.phl > 0) {
      const pulse = reduce ? 0 : (clock % 2.4) / 2.4;
      ctx.globalAlpha = S.phl * (1 - pulse);
      ctx.beginPath(); ctx.arc(O.x, O.y, (small ? 6 : 8) + pulse * (small ? 18 : 26), 0, PI * 2); ctx.strokeStyle = '#9dd2ff'; ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = S.phl;
      dot(O.x, O.y, small ? 5 : 7, '#ffffff', '#8fcbff');
      const name = S.ns > .2 || S.gaps > 0 || S.dem > .2 ? routes.code : routes.city, lo = {size: small ? 15 : 19, dx: 12, dy: -6};
      label(name, O.x, O.y, lo) || label(name, O.x, O.y, {...lo, align: 'right'});
      ctx.globalAlpha = 1;
    }
    if (smfEnd && max(S.smf, S.gaps) >= .98) {
      ctx.globalAlpha = S.smf > 0 ? 1 : S.gapsA;
      dot(smfEnd.x, smfEnd.y, small ? 5 : 6.5, '#ffc98a', '#04070d');
      if (S.smf > .5) label(smf.label, smfEnd.x, smfEnd.y, {size: small ? 13 : 17, color: '#ffe8cc', dx: -6, dy: small ? 24 : 30, minX}) || label(smf.label, smfEnd.x, smfEnd.y, {size: small ? 13 : 17, color: '#ffe8cc', dx: 12, dy: -10, minX});
      else label(smf.code, smfEnd.x, smfEnd.y, {size: small ? 11 : 13, color: '#fff3e4', minX});
      if (S.smf > .5 && !reduce) {
        const pulse = (clock % 2) / 2;
        ctx.globalAlpha = 1 - pulse; ctx.beginPath(); ctx.arc(smfEnd.x, smfEnd.y, 6 + pulse * 22, 0, PI * 2); ctx.strokeStyle = '#ffc98a'; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const [r, p] of pickEnds) {
      ctx.globalAlpha = r.ready ? 1 : .7;
      dot(p.x, p.y, small ? 5 : 6.5, '#ffc98a', '#04070d');
      const opt = {size: small ? 13 : 16, color: '#ffe8cc', dy: 5, minX};
      label(r.label, p.x, p.y, {...opt, dx: 12}) || label(r.label, p.x, p.y, {...opt, dx: 12, align: 'right'}) || label(r.label, p.x, p.y, {...opt, dx: -8, dy: small ? 22 : 26});
    }
    ctx.globalAlpha = S.gapsA;
    for (const [r, p] of ends) { dot(p.x, p.y, small ? 3.4 : 4.6, '#ffc98a', '#04070d'); label(r.code, p.x, p.y, {size: small ? 11 : 13, color: '#fff3e4', minX}) }
    ctx.globalAlpha = 1;
  }

  function draw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  }
  function render() {
    if (!W) return;
    const c = camera();
    if (img) paint(img, c.lon, c.lat, W, H, c.cx, c.cy, c.R, k);
    host.style.setProperty('--dim', S.dim);
    overlay(c);
  }

  // Keep the dashes moving and the origin ring pulsing while they are on screen.
  let then = 0;
  function tick(now) {
    const dt = min(.05, (now - (then || now)) / 1000); then = now;
    clock += dt;
    if (!reduce && !document.hidden && (S.gaps > 0 || S.smf > 0 || S.pick > 0 || S.phl > 0 || auto.on)) {
      if (auto.on) S.spin = ((S.spin + dt * auto.speed + 180) % 360) - 180;
      render();
    }
    requestAnimationFrame(tick);
  }
  const auto = {on: false, speed: 4};
  requestAnimationFrame(tick);
  new ResizeObserver(size).observe(host);
  size();

  return {
    state: S, draw, auto, sharpen,
    // data: {origin, city, at(code) -> {lon, lat}, markets, nonstops, gaps, focus: {code, label}, premium: {code, label},
    //        picks: [{code, label, ready}]}
    routes(data) {
      const at = data.at;
      routes.origin = at(data.origin); routes.code = data.origin; routes.city = data.city;
      const dtop = max(...data.markets.map(m => m.pdew), 1), top = max(...data.nonstops.map(m => m.pdew), 1), gtop = max(...data.gaps.map(m => m.pdew), 1);
      const O = vec(routes.origin), far = v => -(v[0] * O[0] + v[1] * O[1] + v[2] * O[2]);
      routes.demand = data.markets.filter(m => at(m.other)).map(m => ({v: vec(at(m.other)), w: sqrt(m.pdew / dtop)})).sort((a, b) => far(a.v) - far(b.v));
      routes.nonstops = data.nonstops.filter(m => at(m.other)).map(m => ({code: m.other, w: sqrt(m.pdew / top), pts: path(routes.origin, at(m.other))}));
      routes.gaps = data.gaps.filter(m => at(m.other)).map(m => ({code: m.other, w: sqrt(m.pdew / gtop), pts: path(routes.origin, at(m.other))}));
      routes.focus = data.focus && (routes.gaps.find(r => r.code === data.focus.code) || (at(data.focus.code) && {code: data.focus.code, w: 1, pts: path(routes.origin, at(data.focus.code))}));
      if (routes.focus) routes.focus.label = data.focus.label;
      routes.ind = data.premium && at(data.premium.code) && {pts: path(routes.origin, at(data.premium.code)), label: data.premium.label};
      routes.picks = (data.picks || []).filter(p => at(p.code)).map(p => ({...p, w: .45, pts: path(routes.origin, at(p.code))}));
      draw();
    },
  };
}
