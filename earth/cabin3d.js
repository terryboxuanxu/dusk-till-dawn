// Day 05 · the cabin in 3D: walk the aisle, then pick a window to look out of.
// Built from the same typical layouts as the seat map; dimensions are close to real narrow- and wide-body cabins.
import * as THREE from './vendor/three.module.js';

const SPEC = {
  narrow: {R: 1.86, c: .76, ceil: 2.18, bin: [1.66, 2.12, .62], win: [1.12, .25, .34], pitchW: .53, center: false},
  wide: {R: 2.78, c: .92, ceil: 2.32, bin: [1.72, 2.18, .66], win: [1.16, .27, .38], pitchW: .56, center: true},
  double: {R: 3.1, c: .98, ceil: 2.34, bin: [1.74, 2.2, .68], win: [1.15, .28, .38], pitchW: .55, center: true}
};
const SEAT = {
  Y: {w: .46, pitch: .80, d: .5, back: .72, recline: .26, shell: 0},
  J: {w: .68, pitch: 1.55, d: .72, back: .82, recline: .2, shell: 1},
  F: {w: .86, pitch: 2.1, d: .9, back: .86, recline: .16, shell: 2}
};

function rrect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
// rounded box centred on the origin
function rbox(w, h, d, r = .03) {
  r = Math.min(r, w / 2 - .002, h / 2 - .002, d / 2 - .002);
  const g = new THREE.ExtrudeGeometry(rrect(w - 2 * r, h - 2 * r, r * .6), {depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 5});
  g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals(); return g;
}
// a strip swept along x from a (z, y) profile; normals face the cabin
function ribbon(profile, x0, x1, seg = 1) {
  const pos = [], idx = [], uv = [];
  let L = 0; const acc = [0];
  for (let i = 1; i < profile.length; i++) { L += Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]); acc.push(L); }
  for (let j = 0; j <= seg; j++) {
    const x = x0 + (x1 - x0) * j / seg;
    profile.forEach(([z, y], i) => { pos.push(x, y, z); uv.push(x, acc[i]); });
  }
  const n = profile.length;
  for (let j = 0; j < seg; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
function shadeWall(g, lo, hi) {
  const p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), t = (y - lo) / (hi - lo); const k = .72 + .28 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * .9 + .05))); col.push(k, k * .99, k * .97); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function noise(x, w, h, base, amp, n = 9000, size = 1.6) {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const v = Math.random() * amp - amp / 2; x.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`; x.fillRect(Math.random() * w, Math.random() * h, size, size); }
}
const shade = (hex, k) => { const c = new THREE.Color(hex); return c.multiplyScalar(k); };

export function cabin3d(canvas, {onWindow, onHover} = {}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, .05, 80);
  // soft studio environment for reflections
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#9aa3ad');
  const lamp = (c, x, y, z, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({color: c})); m.position.set(x, y, z); envScene.add(m); };
  lamp('#ffffff', 0, 6, 0, [8, .2, 2]); lamp('#ffe7c4', 6, 2, 0, [.2, 3, 8]); lamp('#cfe2ff', -6, 2, 0, [.2, 3, 8]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, .04).texture;
  scene.add(new THREE.HemisphereLight('#fff6ea', '#3a342e', .55));
  scene.fog = new THREE.Fog('#d9d3c9', 9, 34);

  let group = null, panes = [], frames = [], hovered = null, cfg = null, viewTex = null, otherTex = null;
  let yaw = 0, pitch = -.05, base = new THREE.Vector3(), dirty = true, raf = 0;
  const sunLight = new THREE.DirectionalLight('#fff1d8', 0); scene.add(sunLight, sunLight.target);

  function build(o) {
    cfg = o;
    if (group) { scene.remove(group); group.traverse(m => { m.geometry?.dispose(); }); }
    group = new THREE.Group(); scene.add(group); panes = []; frames = [];
    const S = SPEC[o.body], K = SEAT[o.cabin], {R, c} = S;
    const rows = o.rows, nRows = rows[1] - rows[0] + 1, x0 = -1.4, x1 = nRows * K.pitch + .8;
    const groups = o.letters, nSeats = groups.join('').length, aisle = o.cabin === 'Y' ? .48 : .62;
    const totalW = nSeats * K.w + (groups.length - 1) * aisle;
    const half = Math.sqrt(R * R - c * c);
    const wallZ = y => Math.sqrt(Math.max(0, R * R - (y - c) ** 2));

    // materials
    const wallM = new THREE.MeshStandardMaterial({color: '#f1efea', roughness: .62, metalness: 0, side: THREE.DoubleSide, vertexColors: true});
    const panelM = new THREE.MeshStandardMaterial({color: '#f4f2ee', roughness: .45, side: THREE.DoubleSide});
    const binM = new THREE.MeshStandardMaterial({color: '#f7f6f3', roughness: .38, side: THREE.DoubleSide});
    const trimM = new THREE.MeshStandardMaterial({color: '#b9bcc0', roughness: .35, metalness: .4});
    const fabric = new THREE.Color(o.seat || '#2c3e66');
    const fabricTex = canvasTex(256, 256, (x, w, h) => { noise(x, w, h, '#808080', .16, 14000, 1.2); for (let i = 0; i < h; i += 4) { x.fillStyle = 'rgba(0,0,0,.05)'; x.fillRect(0, i, w, 1); } }, [3, 3]);
    const seatM = new THREE.MeshStandardMaterial({color: fabric, roughness: o.cabin === 'Y' ? .92 : .55, map: fabricTex, metalness: 0});
    const leatherM = new THREE.MeshStandardMaterial({color: shade(fabric, 1.15), roughness: .5});
    const headM = new THREE.MeshStandardMaterial({color: o.cabin === 'Y' ? '#e9e6df' : '#d9d2c4', roughness: .8});
    const frameM = new THREE.MeshStandardMaterial({color: '#2b2e33', roughness: .5, metalness: .5});
    const plasticM = new THREE.MeshStandardMaterial({color: '#d8d6d1', roughness: .5});
    const screenM = new THREE.MeshStandardMaterial({color: '#0b0e14', roughness: .2, emissive: new THREE.Color('#1c3a66'), emissiveIntensity: .35});
    const shellM = new THREE.MeshStandardMaterial({color: '#e7e1d6', roughness: .4, metalness: .05});
    const woodM = new THREE.MeshStandardMaterial({color: '#6b5240', roughness: .45});

    // floor and carpet
    const carpet = canvasTex(512, 512, (x, w, h) => {
      noise(x, w, h, o.carpet || '#3a3f4a', .22, 26000, 1.4);
      x.strokeStyle = 'rgba(255,255,255,.05)'; x.lineWidth = 2;
      for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(0, i * 64 + 20); x.bezierCurveTo(w * .3, i * 64 - 10, w * .7, i * 64 + 50, w, i * 64 + 20); x.stroke(); }
    }, [(x1 - x0) / 1.5, half * 2 / 1.5]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, half * 2), new THREE.MeshStandardMaterial({map: carpet, roughness: .95}));
    floor.rotation.x = -Math.PI / 2; floor.position.set((x0 + x1) / 2, 0, 0); group.add(floor);

    // side walls up to the bins, ceiling between the bins
    const [binLo, binHi, binD] = S.bin;
    const prof = [];
    for (let y = .02; y <= binLo + .001; y += .08) prof.push([-wallZ(y) + .08 * (y < .35 ? (.35 - y) / .35 : 0), y]);
    const left = ribbon(prof, x0, x1, 4), right = ribbon(prof.map(([z, y]) => [-z, y]).reverse(), x0, x1, 4);
    group.add(new THREE.Mesh(shadeWall(left, 0, binLo), wallM), new THREE.Mesh(shadeWall(right, 0, binLo), wallM));
    // dado panel near the floor
    // bins: an extruded profile on each side (and in the middle on wide bodies)
    const binShape = side => {
      const zw = wallZ(binHi) * side, zi = (wallZ(binLo) - binD) * side;
      const s = new THREE.Shape();
      s.moveTo(wallZ(binLo) * side, binLo); s.lineTo(zi, binLo); s.quadraticCurveTo(zi - .05 * side, (binLo + binHi) / 2, zi + .02 * side, binHi); s.lineTo(zw, binHi + .05); s.lineTo(wallZ(binLo) * side, binLo);
      return s;
    };
    for (const side of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(binShape(side), {depth: x1 - x0, bevelEnabled: false, curveSegments: 8});
      g.rotateY(Math.PI / 2); g.translate(x0, 0, 0);
      // ExtrudeGeometry draws the shape in (x,y); after rotateY(90°) x→-z, so mirror z back
      g.scale(1, 1, -1);
      group.add(new THREE.Mesh(g, binM));
      // bin door seams every ~1.1 m
      // reading lights and air vents under the bins
      const psu = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .02, binD * .7), plasticM);
      psu.position.set((x0 + x1) / 2, binLo - .005, side * (wallZ(binLo) - binD * .55)); group.add(psu);
    }
    const innerZ = wallZ(binLo) - binD;
    if (S.center && groups.length === 3) {
      const cw = groups[1].length * K.w * .9, g = rbox(x1 - x0, .38, cw, .06);
      const m = new THREE.Mesh(g, binM); m.position.set((x0 + x1) / 2, binHi - .1, 0); group.add(m);
      const under = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .015, cw * .8), plasticM); under.position.set((x0 + x1) / 2, binHi - .29, 0); group.add(under);
      for (let x = x0 + .5; x < x1; x += 1.12) for (const sd of [-1, 1]) { const seam = new THREE.Mesh(new THREE.BoxGeometry(.008, .3, .01), trimM); seam.position.set(x, binHi - .1, sd * (cw / 2 + .002)); group.add(seam); }
    }
    // ceiling with a soft cove light
    const ceilProf = [[-innerZ - .02, binHi + .02], [-innerZ * .6, S.ceil - .04], [0, S.ceil], [innerZ * .6, S.ceil - .04], [innerZ + .02, binHi + .02]];
    group.add(new THREE.Mesh(ribbon(ceilProf, x0, x1, 2), panelM));
    const coveM = new THREE.MeshBasicMaterial({color: o.mood || '#ffd9b0'});
    for (const side of [-1, 1]) {
      const cove = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .02, .05), coveM);
      cove.position.set((x0 + x1) / 2, binHi + .03, side * (innerZ + .04)); group.add(cove);
      const wash = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .015, .06), new THREE.MeshBasicMaterial({color: '#fff7ec'}));
      wash.position.set((x0 + x1) / 2, binLo - .03, side * (wallZ(binLo) - .06)); group.add(wash);
    }
    // front bulkhead
    const bulk = new THREE.Mesh(new THREE.PlaneGeometry(half * 2.2, S.ceil + .2), new THREE.MeshStandardMaterial({color: '#e6e2db', roughness: .6}));
    bulk.position.set(x0, (S.ceil + .2) / 2, 0); bulk.rotation.y = Math.PI / 2; group.add(bulk);
    const back = bulk.clone(); back.position.x = x1; back.rotation.y = -Math.PI / 2; group.add(back);
    if (o.cabin !== 'Y') {
      const curtain = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.9), new THREE.MeshStandardMaterial({color: shade(fabric, .7), roughness: .95}));
      curtain.position.set(x1 - .02, .95, 0); curtain.rotation.y = -Math.PI / 2; group.add(curtain);
    }

    // windows along both walls
    const [wy, ww, wh] = S.win;
    const winTilt = Math.atan2(c - wy, wallZ(wy)) ; // wall leans in above the centre line
    const frameGeo = (() => { const s = rrect(ww + .12, wh + .14, .1); s.holes.push(rrect(ww, wh, .085)); return new THREE.ExtrudeGeometry(s, {depth: .03, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 10}); })();
    const paneGeo = new THREE.ShapeGeometry(rrect(ww, wh, .085), 10);
    { const p = paneGeo.attributes.position, uv = paneGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / ww + .5, p.getY(i) / wh + .5); }
    const blindGeo = new THREE.PlaneGeometry(ww, wh);
    const frameMat = new THREE.MeshStandardMaterial({color: '#efeeea', roughness: .35});
    const firstWin = x0 + .9;
    for (const side of [-1, 1]) {
      for (let x = firstWin, k = 0; x < x1 - .3; x += S.pitchW, k++) {
        const holder = new THREE.Group();
        holder.position.set(x, wy, side * (wallZ(wy) - .035));
        holder.rotation.set(0, side > 0 ? Math.PI : 0, 0);
        const fr = new THREE.Mesh(frameGeo, frameMat.clone()); fr.position.z = -.02; holder.add(fr);
        const pane = new THREE.Mesh(paneGeo, new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}));
        pane.position.z = -.025; holder.add(pane);
        // some shades part-way down, like a real cabin
        const r = (Math.sin(k * 12.9898 + side * 78.233) * 43758.5453) % 1;
        const drop = Math.abs(r) < .18 ? .55 + Math.abs(r) * 2 : Math.abs(r) < .3 ? .25 : 0;
        if (drop) { const b = new THREE.Mesh(blindGeo, new THREE.MeshStandardMaterial({color: '#e4e2dc', roughness: .7})); b.scale.y = drop; b.position.set(0, wh / 2 - wh * drop / 2, -.02); holder.add(b); }
        const rowAt = rows[0] + Math.round((x - .25) / K.pitch);
        pane.userData = {side: side > 0 ? 'left' : 'right', x, row: Math.max(rows[0], Math.min(rows[1], rowAt))};
        panes.push(pane); frames.push(fr); fr.userData.pane = pane; pane.userData.frame = fr;
        group.add(holder);
      }
    }

    // seats
    const zs = []; let z = -totalW / 2;
    groups.forEach((g, gi) => { if (gi) z += aisle; for (const l of g) { zs.push([l, -(z + K.w / 2), gi]); z += K.w; } }); // A is the left window: +z when facing forward (−x)
    const nAll = nRows * zs.length;
    const parts = [];
    const add = (geo, mat, fn) => { const m = new THREE.InstancedMesh(geo, mat, nAll * (fn.per || 1)); parts.push([m, fn]); group.add(m); return m; };
    const cushionH = .13, seatY = .44;
    const cushion = rbox(K.w - .05, cushionH, K.d * .9, .045);
    const backG = rbox(K.w - .06, K.back, .1, .045);
    const headG = rbox(K.w - .1, .2, .03, .02);
    const armG = rbox(.035, .04, K.d * .7, .015);
    const legG = new THREE.BoxGeometry(.04, seatY - .05, .04);
    const screenG = new THREE.PlaneGeometry(K.w * .45, K.w * .3);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3(1, 1, 1);
    const set = (inst, i, x, y, zz, rx = 0, ry = 0) => { E.set(rx, ry, 0, 'YXZ'); Q.setFromEuler(E); P.set(x, y, zz); M.compose(P, Q, Sc); inst.setMatrixAt(i, M); };
    // seats face forward (−x); the back leans toward +x
    const cushionI = add(cushion, o.cabin === 'Y' ? seatM : leatherM, {});
    const backI = add(backG, seatM, {});
    const headI = add(headG, headM, {});
    const armI = add(armG, new THREE.MeshStandardMaterial({color: '#5c6068', roughness: .55, metalness: .2}), {per: 2});
    const legI = add(legG, frameM, {per: 2});
    const screenI = add(screenG, screenM, {});
    const shellI = K.shell ? add(rbox(K.pitch * .92, 1.05 + K.shell * .12, .06, .03), shellM, {per: 2}) : null;
    const tableI = K.shell ? add(rbox(.32, .05, K.d * .7, .015), woodM, {}) : null;
    let i = 0;
    for (let r = 0; r < nRows; r++) {
      const xr = r * K.pitch;
      for (const [l, zz] of zs) {
        set(cushionI, i, xr, seatY, zz, 0, Math.PI / 2);
        const bx = xr + K.d * .45 + Math.sin(K.recline) * K.back / 2, by = seatY + K.back / 2 + .02;
        Q.setFromEuler(E.set(0, Math.PI / 2, -K.recline, 'ZYX'));
        backI.setMatrixAt(i, M.compose(P.set(bx, by, zz), Q, Sc));
        const lean = Math.sin(K.recline);
        headI.setMatrixAt(i, M.compose(P.set(bx + lean * (K.back / 2 - .1) - .055, seatY + K.back - .08, zz), Q, Sc));
        screenI.setMatrixAt(i, M.compose(P.set(bx + lean * K.back * .12 + .056, seatY + K.back * .62, zz), Q, Sc));
        set(armI, i * 2, xr + .02, seatY + .17, zz - K.w / 2 + .02, 0, Math.PI / 2);
        set(armI, i * 2 + 1, xr + .02, seatY + .17, zz + K.w / 2 - .02, 0, Math.PI / 2);
        set(legI, i * 2, xr - K.d * .3, (seatY - .05) / 2, zz, 0, 0);
        set(legI, i * 2 + 1, xr + K.d * .3, (seatY - .05) / 2, zz, 0, 0);
        if (shellI) {
          set(shellI, i * 2, xr + .05, (1.05 + K.shell * .12) / 2, zz - K.w / 2 - .03, 0, 0);
          set(shellI, i * 2 + 1, xr + .05, (1.05 + K.shell * .12) / 2, zz + K.w / 2 + .03, 0, 0);
          set(tableI, i, xr - .05, .66, zz + (zz < 0 ? 1 : -1) * (K.w / 2 - .12), 0, 0);
        }
        i++;
      }
    }
    for (const [m] of parts) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
    // reading lights and call buttons above each row, panel seams on the walls
    const dots = new THREE.InstancedMesh(new THREE.CylinderGeometry(.028, .028, .012, 16), new THREE.MeshStandardMaterial({color: '#cfd2d6', roughness: .3, metalness: .3}), nRows * zs.length);
    let di = 0;
    for (let r = 0; r < nRows; r++) for (const [, zz] of zs) {
      const zEdge = Math.sign(zz) * Math.min(Math.abs(zz), innerZ + binD * .45);
      if (Math.abs(zz) < innerZ - .1 && !(S.center && groups.length === 3)) continue;
      M.compose(P.set(r * K.pitch + .05, (Math.abs(zz) > innerZ - .1 ? binLo : binHi - .29) - .016, Math.abs(zz) > innerZ - .1 ? zEdge : zz), Q.identity(), Sc); dots.setMatrixAt(di++, M);
    }
    dots.count = di; group.add(dots);
    const seamM = new THREE.MeshStandardMaterial({color: '#d4d1cb', roughness: .7});
    for (let x = x0 + .3; x < x1; x += 1.06) for (const side of [-1, 1]) {
      const sm = new THREE.Mesh(new THREE.BoxGeometry(.006, binLo - .5, .006), seamM);
      sm.position.set(x, .25 + (binLo - .5) / 2, side * (wallZ(1) - .01)); group.add(sm);
    }
    // ceiling lights
    for (let x = x0 + 1; x < x1; x += 2.4) { const p = new THREE.PointLight('#fff2df', 2.2, 7, 1.6); p.position.set(x, S.ceil - .25, 0); group.add(p); }
    cfg.zs = zs; cfg.K = K; cfg.S = S; cfg.aisleZ = (() => { const out = []; let z = -totalW / 2; groups.forEach((g, gi) => { if (gi) { out.push(-(z + aisle / 2)); z += aisle; } z += g.length * K.w; }); return out; })(); // left aisle first
    applyView();
    dirty = true;
  }

  function applyView() {
    if (!cfg) return;
    for (const p of panes) {
      const mine = p.userData.side === cfg.side;
      p.material.map = mine ? viewTex : otherTex; p.material.color.set(mine ? '#ffffff' : '#cfd6de');
      p.material.needsUpdate = true;
    }
    dirty = true;
  }

  // look from the aisle next to the chosen row, toward its window
  function focus(row, side, smooth = true) {
    if (!cfg) return;
    cfg.side = side; applyView();
    const r = row - cfg.rows[0], x = r * cfg.K.pitch;
    const az = side === 'left' ? Math.max(...cfg.aisleZ) : Math.min(...cfg.aisleZ);
    const target = new THREE.Vector3(x + .9, 1.42, az);
    if (smooth && base.lengthSq()) { anim = {from: base.clone(), to: target, yaw0: yaw, yaw1: side === 'left' ? Math.PI - .35 : .35, t: 0}; }
    else { base.copy(target); yaw = side === 'left' ? Math.PI - .35 : .35; }
    pitch = -.16; dirty = true;
  }
  let anim = null;

  function setViewCanvas(view) {
    if (!viewTex || viewTex.image !== view) { viewTex?.dispose(); viewTex = new THREE.CanvasTexture(view); viewTex.colorSpace = THREE.SRGBColorSpace; }
    else viewTex.needsUpdate = true;
    if (!otherTex) otherTex = viewTex;
    applyView();
  }
  function setLight(sunAlt, sunSideSame) {
    // daylight through the windows, a dimmer warm cabin at night
    const day = Math.max(0, Math.min(1, (sunAlt + 4) / 14));
    renderer.toneMappingExposure = .82 + .35 * day;
    sunLight.intensity = 1.6 * day; sunLight.position.set(0, 3, sunSideSame === 'left' ? -6 : 6);
    dirty = true;
  }

  // input: drag to look around, hover and click windows
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let drag = null, moved = 0;
  const pick = e => {
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera); return ray.intersectObjects(panes, false)[0]?.object || null;
  };
  canvas.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY, yaw, pitch}; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      yaw = drag.yaw + dx * .005; pitch = Math.max(-.7, Math.min(.5, drag.pitch + dy * .004)); dirty = true;
    } else {
      const p = pick(e);
      if (p !== hovered) {
        if (hovered) hovered.userData.frame.material.emissive.set('#000000');
        hovered = p; if (p) p.userData.frame.material.emissive.set('#5b4a2a');
        canvas.style.cursor = p ? 'pointer' : 'grab'; onHover?.(p?.userData || null); dirty = true;
      }
    }
  });
  canvas.addEventListener('pointerup', e => {
    const was = drag; drag = null;
    if (was && moved < 6) { const p = pick(e); if (p) onWindow?.(p.userData); }
  });
  canvas.addEventListener('pointerleave', () => { if (hovered) { hovered.userData.frame.material.emissive.set('#000000'); hovered = null; dirty = true; } });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 520 ? 72 : 62; camera.updateProjectionMatrix(); dirty = true;
  }
  function loop() {
    raf = requestAnimationFrame(loop);
    if (anim) {
      anim.t = Math.min(1, anim.t + .045); const k = anim.t * anim.t * (3 - 2 * anim.t);
      base.lerpVectors(anim.from, anim.to, k); yaw = anim.yaw0 + (anim.yaw1 - anim.yaw0) * k; dirty = true;
      if (anim.t >= 1) anim = null;
    }
    if (!dirty) return;
    dirty = false;
    camera.position.copy(base);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    renderer.render(scene, camera);
  }
  return {
    build, focus, setViewCanvas, setLight, resize,
    redraw() { if (viewTex) viewTex.needsUpdate = true; dirty = true; },
    start() { resize(); cancelAnimationFrame(raf); loop(); },
    stop() { cancelAnimationFrame(raf); },
    dispose() { cancelAnimationFrame(raf); renderer.dispose(); }
  };
}
