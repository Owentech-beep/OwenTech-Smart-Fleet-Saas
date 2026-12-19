// SmartFleet prototype: 3D container rig viewer, 3D thumbnails and 3D terrain route map.
// Loaded after the page works. If WebGL or the CDN is unavailable, window.SF3D is never set
// and the page keeps its 2D drawings.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const hasGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();

const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };
const lowPower = (navigator.hardwareConcurrency || 8) <= 4 && (navigator.deviceMemory || 8) <= 4;
const DPR = Math.min(devicePixelRatio || 1, lowPower ? 1 : 2);

/* ---------------- shared helpers ---------------- */
const MAT = {};
const std = (key, o) => MAT[key] || (MAT[key] = new THREE.MeshStandardMaterial(o));
const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
function box(g, m, x0, x1, y0, y1, z0, z1) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
  b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  g.add(shadowed(b)); return b;
}
function cyl(g, m, r, len, axis, x, y, z, seg = 24) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  if (axis === 'x') c.rotation.z = Math.PI / 2; if (axis === 'z') c.rotation.x = Math.PI / 2;
  c.position.set(x, y, z); g.add(shadowed(c)); return c;
}
function canvasTex(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function makeRenderer(opts = {}) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, ...opts });
  r.setPixelRatio(DPR); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
  const pm = new THREE.PMREMGenerator(r); r.envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  return r;
}
function disposeTree(o) {
  o.traverse((n) => { if (n.geometry) n.geometry.dispose(); if (n.material && n.material.userData.own) { n.material.map?.dispose(); n.material.dispose(); } });
}

/* ---------------- materials ---------------- */
const steel = () => std('steel', { color: 0x2a2d32, roughness: 0.55, metalness: 0.6 });
const rubber = () => std('rubber', { color: 0x18191c, roughness: 0.92, metalness: 0 });
const rim = () => std('rim', { color: 0xc9cdd2, roughness: 0.28, metalness: 0.85 });
const alu = () => std('alu', { color: 0xdfe3e7, roughness: 0.22, metalness: 0.95 });
const cabPaint = () => std('cab', { color: 0xf2f3f5, roughness: 0.3, metalness: 0.25 });
const glass = () => std('glass', { color: 0x1b232d, roughness: 0.06, metalness: 0.9 });
const plastic = () => std('plastic', { color: 0x3a3d43, roughness: 0.7, metalness: 0.1 });
const redLamp = () => std('red', { color: 0xc81e1e, emissive: 0xd42020, emissiveIntensity: 0.8, roughness: 0.3 });
const whiteLamp = () => std('wl', { color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.3 });
const amber = () => std('amber', { color: 0xf5a623, emissive: 0xf59a00, emissiveIntensity: 0.4 });

/* ---------------- wheel ---------------- */
let TYRE, RIMG, HUB;
function wheel(g, x, z, dual) {
  if (!TYRE) {
    const p = [[0.31, -0.14], [0.47, -0.145], [0.505, -0.13], [0.522, -0.095], [0.525, 0], [0.522, 0.095], [0.505, 0.13], [0.47, 0.145], [0.31, 0.14]].map(([r, y]) => new THREE.Vector2(r, y));
    TYRE = new THREE.LatheGeometry(p, 40); TYRE.rotateX(Math.PI / 2);
    RIMG = new THREE.CylinderGeometry(0.31, 0.31, 0.25, 32); RIMG.rotateX(Math.PI / 2);
    HUB = new THREE.CylinderGeometry(0.11, 0.13, 0.08, 16); HUB.rotateX(Math.PI / 2);
  }
  const offs = dual ? [0, -Math.sign(z) * 0.3] : [0];
  for (const o of offs) {
    const t = new THREE.Mesh(TYRE, rubber()); t.position.set(x, 0.525, z + o); g.add(shadowed(t));
    const r = new THREE.Mesh(RIMG, rim()); r.position.set(x, 0.525, z + o); g.add(r);
  }
  const h = new THREE.Mesh(HUB, alu()); h.position.set(x, 0.525, z + Math.sign(z) * 0.14); g.add(h);
}

/* ---------------- container ---------------- */
function corrugated(L, H, pitch, depth, s) {
  const n = Math.max(1, Math.round(L / pitch)), p = L / n, pts = [];
  for (let i = 0; i < n; i++) { const x = i * p; pts.push([x, 0], [x + 0.12 * p, depth], [x + 0.5 * p, depth], [x + 0.62 * p, 0]); }
  pts.push([L, 0]);
  const pos = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, az] = pts[i], [b, bz] = pts[i + 1], A = az * s, B = bz * s;
    if (s > 0) pos.push(a, 0, A, b, 0, B, b, H, B, a, 0, A, b, H, B, a, H, A);
    else pos.push(a, 0, A, b, H, B, b, 0, B, a, 0, A, a, H, A, b, H, B);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
function sideDecal(c, L, H) {
  const cw = 2048, ch = Math.round(cw * H / L);
  const [own, ser, chk] = c.no.split(' ');
  return canvasTex(cw, ch, (x, w, h) => {
    x.fillStyle = c.txt; x.globalAlpha = 0.93;
    const big = h * 0.2;
    x.font = `800 ${big}px Manrope, Arial, sans-serif`; x.textAlign = 'right'; x.textBaseline = 'top';
    const rx = w * 0.965, ty = h * 0.1;
    x.fillText(own, rx, ty);
    const cwid = x.measureText(chk).width + big * 0.3;
    x.fillText(ser, rx - cwid - big * 0.25, ty + big * 1.08);
    x.lineWidth = big * 0.06; x.strokeStyle = c.txt; x.strokeRect(rx - cwid, ty + big * 1.04, cwid, big * 1.02); x.textAlign = 'center';
    x.fillText(chk, rx - cwid / 2, ty + big * 1.08);
    x.textAlign = 'right'; x.font = `700 ${big * 0.55}px Manrope, Arial, sans-serif`; x.fillText(c.iso, rx, ty + big * 2.35);
    // brand mark
    x.textAlign = 'left'; x.globalAlpha = 0.9; const lx = w * 0.035, ly = h * 0.12, R = big * 0.42;
    x.beginPath(); x.arc(lx + R, ly + R, R, 0, Math.PI * 2); x.lineWidth = big * 0.08; x.stroke();
    x.beginPath(); x.moveTo(lx + R * 0.45, ly + R * 1.35); x.quadraticCurveTo(lx + R * 0.9, ly + R * 0.4, lx + R * 1.6, ly + R * 0.6); x.stroke();
    x.font = `800 ${big * 0.62}px Manrope, Arial, sans-serif`; x.textBaseline = 'middle'; x.fillText('SmartFleet', lx + R * 2.5, ly + R);
  });
}
function doorDecal(c) {
  return canvasTex(512, 640, (x, w, h) => {
    x.fillStyle = c.txt; x.globalAlpha = 0.9; x.font = '800 64px Manrope, Arial, sans-serif'; x.textBaseline = 'top';
    x.fillText(c.no.replace(/ (\d)$/, ' $1'), 30, 40); x.font = '700 40px Manrope, Arial, sans-serif'; x.fillText(c.iso, 30, 120);
    x.font = '600 26px Manrope, Arial, sans-serif';
    ['MAX GROSS  32,500 KG', 'TARE        3,900 KG', 'NET        28,600 KG'].forEach((t, i) => x.fillText(t, 30, h - 170 + i * 38));
  });
}
function grilleTex() {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#3d4147'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { x.fillStyle = '#25282c'; x.fillRect(16, 12 + i * 9, w - 32, 5); }
  });
}
function containerGroup(c) {
  const g = new THREE.Group();
  const L = c.len === 40 ? 12.192 : 6.058, W = 2.438, H = c.hc ? 2.896 : 2.591, l = L / 2, w = W / 2;
  const paint = new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.5, metalness: 0.35, envMapIntensity: 0.7 }); paint.userData.own = true;
  const frame = new THREE.MeshStandardMaterial({ color: new THREE.Color(c.color).multiplyScalar(0.78), roughness: 0.55, metalness: 0.4 }); frame.userData.own = true;
  const cast = std('casting', { color: 0x3b3e44, roughness: 0.6, metalness: 0.5 });
  // corner posts and rails
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(g, frame, sx > 0 ? l - 0.16 : -l, sx > 0 ? l : -l + 0.16, 0, H, sz > 0 ? w - 0.16 : -w, sz > 0 ? w : -w + 0.16);
    for (const y of [0, H - 0.118]) box(g, cast, sx > 0 ? l - 0.178 : -l - 0.004, sx > 0 ? l + 0.004 : -l + 0.178, y, y + 0.118, sz > 0 ? w - 0.162 : -w - 0.004, sz > 0 ? w + 0.004 : -w + 0.162);
  }
  for (const sz of [-1, 1]) {
    box(g, frame, -l + 0.16, l - 0.16, 0, 0.17, sz > 0 ? w - 0.07 : -w, sz > 0 ? w : -w + 0.07);
    box(g, frame, -l + 0.16, l - 0.16, H - 0.1, H, sz > 0 ? w - 0.06 : -w, sz > 0 ? w : -w + 0.06);
    const panel = new THREE.Mesh(corrugated(L - 0.32, H - 0.27, 0.278, 0.036, sz), paint);
    panel.position.set(-l + 0.16, 0.17, sz * (w - 0.05)); g.add(shadowed(panel));
    const dm = new THREE.MeshStandardMaterial({ map: sideDecal(c, L - 0.4, H - 0.3), transparent: true, roughness: 0.5, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 }); dm.userData.own = true;
    const dec = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.4, H - 0.3), dm);
    dec.position.set(0, 0.15 + (H - 0.3) / 2, sz * (w - 0.009)); if (sz < 0) dec.rotation.y = Math.PI; g.add(dec);
  }
  box(g, frame, -l + 0.1, l - 0.1, H - 0.05, H - 0.01, -w + 0.04, w - 0.04); // roof
  box(g, frame, -l, l, 0, 0.12, -w + 0.1, w - 0.1); // floor edge
  // front end (towards the cab)
  if (c.reefer) {
    box(g, plastic(), l - 0.06, l + 0.32, 0.22, H - 0.14, -w + 0.2, w - 0.2);
    const gm = new THREE.MeshStandardMaterial({ map: grilleTex(), roughness: 0.7 }); gm.userData.own = true;
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, H * 0.45), gm); gr.rotation.y = Math.PI / 2; gr.position.set(l + 0.322, H * 0.38, 0); g.add(gr);
    box(g, std('screen', { color: 0x0e1a22, emissive: 0x1a6b3a, emissiveIntensity: 0.5 }), l + 0.32, l + 0.33, H * 0.68, H * 0.76, 0.3, 0.7);
  } else box(g, paint, l - 0.06, l - 0.02, 0.17, H - 0.1, -w + 0.16, w - 0.16);
  // doors
  const doorM = paint;
  box(g, doorM, -l + 0.02, -l + 0.06, 0.17, H - 0.1, -w + 0.16, -0.008);
  box(g, doorM, -l + 0.02, -l + 0.06, 0.17, H - 0.1, 0.008, w - 0.16);
  for (const z of [-0.95, -0.38, 0.38, 0.95]) {
    cyl(g, alu(), 0.022, H - 0.22, 'y', -l - 0.03, H / 2, z, 10);
    box(g, alu(), -l - 0.08, -l - 0.03, 0.95, 1.0, z - 0.02, z + 0.22);
    for (const y of [0.3, H - 0.32]) box(g, steel(), -l - 0.07, -l - 0.01, y, y + 0.08, z - 0.05, z + 0.05);
  }
  const ddm = new THREE.MeshStandardMaterial({ map: doorDecal(c), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }); ddm.userData.own = true;
  const dd = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.05), ddm); dd.rotation.y = -Math.PI / 2; dd.position.set(-l - 0.001, H - 0.7, 0.55); g.add(dd);
  g.userData.L = L;
  return g;
}

/* ---------------- trailer and truck-tractor ---------------- */
function trailer(g, c) {
  const front = 5.5, rear = -7.0;
  for (const z of [-0.5, 0.5]) box(g, steel(), rear + 0.05, front, 1.02, 1.3, z - 0.07, z + 0.07);
  const cx = c && c.len === 20 ? [-6.88 + 0.1, -0.82 - 0.1] : [-6.88 + 0.1, 5.31 - 0.1];
  for (const x of [rear + 0.12, ...cx, -0.85, 2.2, front - 0.15]) box(g, steel(), x - 0.1, x + 0.1, 1.14, 1.34, -1.22, 1.22);
  for (const x of cx) for (const z of [-1.12, 1.12]) box(g, alu(), x - 0.08, x + 0.08, 1.34, 1.42, z - 0.07, z + 0.07);
  box(g, steel(), 3.6, front, 1.18, 1.3, -0.62, 0.62); // kingpin plate
  for (const x of [-5.9, -4.55, -3.2]) { wheel(g, x, 1.1, true); wheel(g, x, -1.1, true); cyl(g, steel(), 0.07, 2.0, 'z', x, 0.525, 0, 12); }
  for (const z of [-1, 1]) { box(g, plastic(), -6.55, -2.55, 1.12, 1.17, z > 0 ? 0.72 : -1.32, z > 0 ? 1.32 : -0.72); box(g, rubber(), -6.62, -6.56, 0.25, 1.12, z > 0 ? 0.72 : -1.32, z > 0 ? 1.32 : -0.72); }
  for (const z of [-0.55, 0.55]) { box(g, steel(), 2.3, 2.42, 0.34, 1.05, z - 0.06, z + 0.06); box(g, steel(), 2.18, 2.54, 0.3, 0.34, z - 0.18, z + 0.18); }
  box(g, steel(), rear - 0.05, rear + 0.08, 0.92, 1.12, -1.24, 1.24); // light bar
  for (const z of [-1.05, -0.75, 0.75, 1.05]) box(g, redLamp(), rear - 0.07, rear - 0.04, 0.96, 1.08, z - 0.1, z + 0.1);
  box(g, steel(), rear + 0.02, rear + 0.14, 0.5, 0.64, -1.15, 1.15); // under-run bar
  for (const x of [-4, -1, 2, 4.8]) for (const z of [-1.24, 1.24]) box(g, amber(), x - 0.05, x + 0.05, 1.08, 1.14, z - 0.01, z + 0.01);
}
function tractor(g) {
  const cab = new THREE.Mesh(new RoundedBoxGeometry(2.26, 2.6, 2.46, 4, 0.2), cabPaint());
  cab.position.set(7.36, 1.25 + 1.3, 0); g.add(shadowed(cab));
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.5, 2.3, 4, 0.2), cabPaint());
  roof.position.set(7.05, 4.0, 0); roof.rotation.z = 0.08; g.add(shadowed(roof));
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 0.98), glass()); ws.rotation.y = Math.PI / 2; ws.position.set(8.495, 3.06, 0); g.add(ws);
  box(g, cabPaint(), 8.4, 8.62, 3.6, 3.66, -1.1, 1.1); // sun visor
  for (const s of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.72), glass()); sw.position.set(8.02, 3.05, s * 1.232); if (s < 0) sw.rotation.y = Math.PI; g.add(sw);
    box(g, plastic(), 8.2, 8.3, 2.35, 2.4, s > 0 ? 1.23 : -1.25, s > 0 ? 1.25 : -1.23); // door handle
    cyl(g, steel(), 0.025, 0.55, 'z', 8.32, 3.25, s * 1.48, 8);
    box(g, plastic(), 8.25, 8.4, 2.7, 3.35, s > 0 ? 1.68 : -1.82, s > 0 ? 1.82 : -1.68); // mirror
    box(g, steel(), 7.55, 8.25, 0.52, 0.58, s > 0 ? 1.0 : -1.25, s > 0 ? 1.25 : -1.0); // steps
    box(g, steel(), 7.55, 8.25, 0.88, 0.94, s > 0 ? 1.0 : -1.25, s > 0 ? 1.25 : -1.0);
    const tank = cyl(g, alu(), 0.3, 1.3, 'x', 5.35, 0.78, s * 0.98, 28);
    for (const x of [4.75, 5.95]) box(g, steel(), x - 0.03, x + 0.03, 0.46, 1.1, s * 0.98 - 0.32, s * 0.98 + 0.32);
    box(g, whiteLamp(), 8.55, 8.62, 1.32, 1.46, s * 0.86 - 0.22, s * 0.86 + 0.22); // headlights
    box(g, plastic(), 3.1, 5.45, 1.12, 1.17, s > 0 ? 0.7 : -1.32, s > 0 ? 1.32 : -0.7); // rear mudguards
    void tank;
  }
  const gm = new THREE.MeshStandardMaterial({ map: grilleTex(), roughness: 0.6, metalness: 0.4 }); gm.userData.own = true;
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.85), gm); gr.rotation.y = Math.PI / 2; gr.position.set(8.497, 2.0, 0); g.add(gr);
  box(g, plastic(), 8.3, 8.66, 0.62, 1.22, -1.24, 1.24); // bumper
  for (const z of [-0.45, 0.45]) box(g, steel(), 2.7, 8.3, 0.82, 1.1, z - 0.06, z + 0.06); // chassis rails
  cyl(g, steel(), 0.46, 0.1, 'y', 4.3, 1.16, 0, 32); // fifth wheel
  cyl(g, alu(), 0.09, 2.5, 'y', 6.08, 2.65, 1.0, 16); // exhaust stack
  wheel(g, 7.7, 1.02, false); wheel(g, 7.7, -1.02, false);
  for (const x of [3.6, 4.95]) { wheel(g, x, 1.1, true); wheel(g, x, -1.1, true); }
}
function rig(c) {
  const g = new THREE.Group();
  trailer(g, c); tractor(g);
  if (c) { const k = containerGroup(c), L = k.userData.L; k.position.set(c.len === 40 ? -6.88 + L / 2 : -6.88 + L / 2, 1.42, 0); g.add(k); }
  return g;
}

/* ---------------- rig viewer ---------------- */
function stage(scene, dark) {
  scene.add(new THREE.HemisphereLight(0xffffff, dark ? 0x30333a : 0xbfc3c9, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(10, 16, 12); sun.target.position.set(0.8, 0, 0); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 10, bottom: -10, near: 1, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  const roadT = canvasTex(1024, 128, (x, w, h) => {
    const gr = x.createLinearGradient(0, 0, w, 0); const a = dark ? 'rgba(44,46,51,' : 'rgba(208,211,216,';
    gr.addColorStop(0, a + '0)'); gr.addColorStop(0.15, a + '1)'); gr.addColorStop(0.85, a + '1)'); gr.addColorStop(1, a + '0)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = dark ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.9)';
    x.fillRect(0, 6, w, 4); x.fillRect(0, h - 10, w, 4); for (let i = 0; i < w; i += 64) x.fillRect(i, h / 2 - 2, 34, 4);
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(44, 6.4), new THREE.MeshStandardMaterial({ map: roadT, transparent: true, roughness: 0.95 }));
  road.rotation.x = -Math.PI / 2; road.position.set(0.8, 0.002, 0); road.receiveShadow = true; scene.add(road);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ opacity: dark ? 0.45 : 0.22 }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.004; sh.receiveShadow = true; scene.add(sh);
}
const RIG_HOME = { pos: new THREE.Vector3(9.4, 4.1, 12.6), target: new THREE.Vector3(0.7, 2.0, 0) };
let RV;
function rigViewer() {
  if (RV) return RV;
  const r = makeRenderer(), scene = new THREE.Scene(), dark = isDark();
  scene.environment = r.envTex; scene.environmentIntensity = 0.55;
  stage(scene, dark);
  const cam = new THREE.PerspectiveCamera(30, 2, 0.5, 200);
  const ctl = new OrbitControls(cam, r.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minDistance: 9, maxDistance: 45, maxPolarAngle: 1.5, rotateSpeed: 0.7 });
  RV = { r, scene, cam, ctl, dirty: true, key: null, obj: null, el: null };
  const home = () => { cam.position.copy(RIG_HOME.pos); ctl.target.copy(RIG_HOME.target); ctl.update(); RV.dirty = true; };
  RV.home = home; home();
  ctl.addEventListener('change', () => { RV.dirty = true; });
  RV.ro = new ResizeObserver(() => fit(RV));
  r.setAnimationLoop(() => { if (!r.domElement.isConnected) return; const moved = ctl.update(); if (moved || RV.dirty) { r.render(scene, cam); RV.dirty = false; } });
  return RV;
}
function fit(V) {
  if (!V.el) return; const w = V.el.clientWidth, h = V.el.clientHeight; if (!w || !h) return;
  V.r.setSize(w, h, false); V.cam.aspect = w / h;
  if (V.fitWidth) { const vf = THREE.MathUtils.degToRad(V.cam.fov); const need = V.fitWidth / (2 * Math.tan(vf / 2) * V.cam.aspect); V.ctl.minDistance = Math.min(V.ctl.minDistance, need * 0.5); }
  V.cam.updateProjectionMatrix(); V.dirty = true; V.onResize?.();
}
function attach(V, el) {
  if (V.el !== el) { V.ro.disconnect(); V.el = el; V.ro.observe(el); }
  if (V.r.domElement.parentNode !== el) el.appendChild(V.r.domElement);
  el.classList.add('on'); fit(V);
}

/* ---------------- thumbnails ---------------- */
let TV; const THUMBS = new Map();
function thumb(c) {
  const key = c.no + c.status + isDark();
  if (THUMBS.has(key)) return THUMBS.get(key);
  if (!TV) {
    const r = makeRenderer({ preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(640, 260, false);
    const scene = new THREE.Scene(); scene.environment = r.envTex; scene.environmentIntensity = 0.55; stage(scene, isDark());
    const cam = new THREE.PerspectiveCamera(22, 640 / 260, 1, 200); cam.position.set(4, 3.2, 25); cam.lookAt(0.8, 2.0, 0);
    TV = { r, scene, cam };
  }
  const g = rig(c); TV.scene.add(g); TV.r.render(TV.scene, TV.cam);
  const url = TV.r.domElement.toDataURL('image/png');
  TV.scene.remove(g); disposeTree(g); THUMBS.set(key, url); return url;
}

/* ================= terrain map ================= */
const LAT0 = -28.1, LON0 = 30.05, KX = 111.32 * Math.cos(LAT0 * Math.PI / 180), KZ = 110.57;
const W = 5.1 * KX, H = 4.6 * KZ, EX = 26;
const proj = (lat, lon) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
const unproj = (x, z) => [LAT0 - z / KZ, LON0 + x / KX];
const COAST = [[-30.4, 30.62], [-30.1, 30.82], [-29.87, 31.05], [-29.72, 31.09], [-29.54, 31.22], [-29.33, 31.4], [-29.22, 31.5], [-28.95, 31.75], [-28.8, 32.08], [-28.55, 32.38], [-28.1, 32.55], [-27.5, 32.68], [-26.9, 32.85], [-25.8, 32.95]];
const ESC = [[-30.4, 29.1], [-30.0, 29.18], [-29.6, 29.3], [-29.25, 29.47], [-29.05, 29.38], [-28.95, 29.2], [-28.75, 28.9], [-28.55, 29.1], [-28.37, 29.38], [-28.0, 29.6], [-27.5, 29.85], [-27.0, 30.05], [-26.4, 30.25], [-25.8, 30.5]];
const ESCAMP = [1.25, 1.3, 1.4, 1.45, 1.5, 1.45, 1.4, 0.7, 0.12, 0.3, 0.35, 0.3, 0.35, 0.45];
const TOWNS = { durban: [-29.86, 31.02, 0.02], pietermaritzburg: [-29.6, 30.38, 0.65], 'cato ridge': [-29.735, 30.585, 0.76], 'mooi river': [-29.21, 29.99, 1.39], estcourt: [-29.0, 29.88, 1.18], harrismith: [-28.273, 29.128, 1.62], 'van reenen': [-28.37, 29.38, 1.68], heidelberg: [-26.505, 28.358, 1.52], johannesburg: [-26.2, 28.05, 1.75], 'richards bay': [-28.79, 32.04, 0.03], ladysmith: [-28.56, 29.78, 1.02], villiers: [-27.03, 28.6, 1.5] };
const lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const coastLon = (lat) => { for (let i = 0; i < COAST.length - 1; i++) { const [a, la] = COAST[i], [b, lb] = COAST[i + 1]; if (lat >= a && lat <= b) return lerp(la, lb, (lat - a) / (b - a)); } return lat < COAST[0][0] ? COAST[0][1] : 33; };
function hash(i, j) { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); }
function fbm(x, y, o = 5) { let a = 0.5, s = 0, f = 1; for (let k = 0; k < o; k++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
function ridged(x, y, o = 5) { let a = 0.5, s = 0, f = 1; for (let k = 0; k < o; k++) { s += a * (1 - Math.abs(vnoise(x * f, y * f) * 2 - 1)) ** 2; f *= 2.1; a *= 0.5; } return s; }
function escInfo(lat, lon) {
  let best = 1e9, amp = 0, side = 1;
  for (let i = 0; i < ESC.length - 1; i++) {
    const [ax, az] = proj(...ESC[i]), [bx, bz] = proj(...ESC[i + 1]), [px, pz] = proj(lat, lon);
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    const qx = ax + dx * t - px, qz = az + dz * t - pz, d = Math.hypot(qx, qz);
    if (d < best) { best = d; amp = lerp(ESCAMP[i], ESCAMP[i + 1], t); side = (dx * (pz - az) - dz * (px - ax)) > 0 ? 1 : -1; }
  }
  return { d: best, amp, east: side < 0 };
}
function height(lat, lon) {
  const dc = (coastLon(lat) - lon) * KX;
  if (dc < 0) return -0.35 + 0.1 * vnoise(lon * 9, lat * 9);
  const [x, z] = proj(lat, lon);
  let h = 1.6 * (1 - Math.exp(-dc / 95));
  h += (fbm(x / 34, z / 34) - 0.5) * (0.2 + 0.5 * sstep(10, 80, dc) * (1 - sstep(170, 270, dc)));
  const e = escInfo(lat, lon);
  h += e.east ? e.amp * Math.exp(-((e.d / 20) ** 1.6)) : e.amp * 0.7 * Math.exp(-((e.d / 55) ** 2));
  const [lx, lz] = proj(-29.45, 28.55), ld = Math.hypot((x - lx) / 85, (z - lz) / 75);
  const les = 1.3 * Math.exp(-(ld ** 2) * 1.4) * (e.east ? Math.exp(-((e.d / 12) ** 2)) : 1);
  h += les * (0.45 + 0.85 * ridged(x / 42, z / 42));
  h += 0.18 * sstep(1.9, 2.6, h) * (ridged(x / 22, z / 22) - 0.4);
  const [wx, wz] = proj(-26.18, 28.0); h += 0.1 * Math.exp(-(((z - wz) / 6) ** 2)) * sstep(-60, 0, x - wx + 60) * (1 - sstep(0, 60, x - wx));
  h += (fbm(x / 7, z / 7, 3) - 0.5) * 0.06;
  for (const k in TOWNS) { const [tl, tn, th] = TOWNS[k], [tx, tz] = proj(tl, tn), wgt = Math.exp(-((Math.hypot(x - tx, z - tz) / 10) ** 2)); h = lerp(h, th, wgt * 0.85); }
  return Math.max(h, sstep(0, 8, dc) * 0.03 + 0.005);
}
const yAt = (lat, lon) => { const h = height(lat, lon); return h < 0 ? h * EX * 0.6 : h * EX; };

const N3 = [['Richards Bay', -28.79, 32.04], ['Empangeni', -28.76, 31.89], ['Gingindlovu', -29.02, 31.58], ['KwaDukuza', -29.33, 31.29], ['Ballito', -29.53, 31.19], ['Umhlanga', -29.72, 31.06], ['Durban', -29.868, 31.026], ['Durban CBD', -29.84, 30.96], ['Pinetown', -29.812, 30.862], ['Hammarsdale', -29.795, 30.66], ['Cato Ridge', -29.735, 30.585], ['Camperdown', -29.73, 30.53], ['Pietermaritzburg', -29.6, 30.39], ['Hilton', -29.55, 30.31], ['Howick', -29.48, 30.23], ['Mooi River', -29.21, 29.99], ['Estcourt', -29.0, 29.88], ['Colenso', -28.73, 29.82], ['Ladysmith', -28.58, 29.72], ['Van Reenen', -28.37, 29.38], ['Harrismith', -28.273, 29.128], ['Warden', -27.85, 28.96], ['Villiers', -27.03, 28.6], ['Heidelberg', -26.505, 28.358], ['City Deep', -26.226, 28.077]];
const PLACES = [['pier 2', -29.874, 31.015], ['pier 1', -29.868, 31.028], ['container terminal', -29.868, 31.028], ['bayhead', -29.893, 31.003], ['pinetown', -29.812, 30.862], ['cato ridge', -29.735, 30.585], ['hammarsdale', -29.795, 30.66], ['willowton', -29.585, 30.398], ['pmb', -29.6, 30.39], ['pietermaritzburg', -29.6, 30.39], ['mooi river', -29.21, 29.99], ['harrismith', -28.273, 29.128], ['heidelberg', -26.505, 28.358], ['city deep', -26.226, 28.077], ['johannesburg', -26.2, 28.05], ['richards bay', -28.79, 32.04], ['durban', -29.868, 31.026]];
const place = (name) => { const n = name.toLowerCase(); const p = PLACES.find(([k]) => n.includes(k)); return p ? [p[1], p[2]] : null; };
const nearestIdx = ([lat, lon]) => { let b = 0, bd = 1e9; N3.forEach(([, a, o], i) => { const d = (a - lat) ** 2 + (o - lon) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
function densify(pts, n = 10) { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n; out.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]); } out.push(pts[pts.length - 1]); return out; }
const v3 = ([lat, lon], lift = 1.2) => { const [x, z] = proj(lat, lon); return new THREE.Vector3(x, Math.max(yAt(lat, lon), 0) + lift, z); };
function tube(pts, r, m) { const curve = new THREE.CatmullRomCurve3(pts.map((p) => v3(p)), false, 'centripetal'); const t = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 3, r, 8, false), m); t.castShadow = true; return t; }

function terrain() {
  const SEG = lowPower ? 150 : 220, g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(W, H, SEG, SEG); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), lo = new THREE.Color('#e2dfd7'), hi = new THREE.Color('#ffffff'), sea = new THREE.Color('#cfdde6'), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const [lat, lon] = unproj(p.getX(i), p.getZ(i)), h = height(lat, lon);
    p.setY(i, h < 0 ? h * EX * 0.6 : h * EX);
    c.copy(h < 0 ? sea : lo).lerp(hi, h < 0 ? 0 : sstep(0.15, 2.4, h)); c.toArray(col, i * 3);
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.2 * Math.pow(Math.max(0, nrm.getY(i)), 3); col[i * 3] *= k; col[i * 3 + 1] *= k; col[i * 3 + 2] *= k * 1.01; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));
  land.castShadow = land.receiveShadow = true; g.add(land);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: 0xcadbe6, roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.02; water.receiveShadow = true; g.add(water);
  // skirt: the modelled area is a block, so its edge is honest about where the model stops
  const sk = [], N = SEG, edge = (x, z) => { const [la, lo2] = unproj(x, z); return Math.max(yAt(la, lo2), 0.02); };
  const sides = [[(t) => [-W / 2 + t * W, H / 2]], [(t) => [W / 2, H / 2 - t * H]], [(t) => [W / 2 - t * W, -H / 2]], [(t) => [-W / 2, -H / 2 + t * H]]];
  for (const [f] of sides) for (let k = 0; k < N; k++) {
    const [x0, z0] = f(k / N), [x1, z1] = f((k + 1) / N), y0 = edge(x0, z0), y1 = edge(x1, z1), b = -16;
    sk.push(x0, y0, z0, x0, b, z0, x1, b, z1, x0, y0, z0, x1, b, z1, x1, y1, z1);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sk, 3)); sg.computeVertexNormals();
  g.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xb4b8be, roughness: 0.95, side: THREE.DoubleSide })));
  const net = std('road', { color: 0x9aa0a8, roughness: 0.8 });
  g.add(tube(densify(N3.slice(0, 7).map(([, a, o]) => [a, o])), 0.7, net), tube(densify(N3.slice(6).map(([, a, o]) => [a, o])), 0.7, net));
  return g;
}
function pin(color) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1 }); m.userData.own = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 16), m); head.position.y = 11;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 9, 20), m); cone.rotation.x = Math.PI; cone.position.y = 5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.45, 8, 32), std(color === 0xffffff ? 'pinRingW' : 'pinRing', { color: color === 0xffffff ? 0x3a3f47 : 0xffffff, roughness: 0.4 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 11;
  head.castShadow = cone.castShadow = true; g.add(head, cone, ring);
  return g;
}
const TOWN_LABELS = [['Durban', -29.86, 31.02], ['Pietermaritzburg', -29.6, 30.38], ['Ladysmith', -28.56, 29.78], ['Harrismith', -28.273, 29.128], ['Johannesburg', -26.2, 28.05], ['Richards Bay', -28.79, 32.04], ['Lesotho', -29.5, 28.4], ['Drakensberg', -29.15, 29.6], ['Indian Ocean', -29.6, 32.2]];

let MV;
function mapViewer() {
  if (MV) return MV;
  const r = makeRenderer(), scene = new THREE.Scene();
  scene.environment = r.envTex; scene.environmentIntensity = 0.2;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa1aa, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 3.4); sun.position.set(-300, 170, -210); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -330, right: 330, top: 330, bottom: -330, near: 10, far: 1000 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  scene.add(terrain());
  const cam = new THREE.PerspectiveCamera(34, 1.6, 2, 3000);
  const ctl = new OrbitControls(cam, r.domElement);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.08, screenSpacePanning: false, minDistance: 35, maxDistance: 950, maxPolarAngle: 1.32, rotateSpeed: 0.6 });
  const labels = document.createElement('div'); labels.className = 'labels';
  MV = { r, scene, cam, ctl, dirty: true, key: null, route: null, el: null, labels, items: [] };
  ctl.addEventListener('change', () => { MV.dirty = true; });
  MV.ro = new ResizeObserver(() => fit(MV));
  const v = new THREE.Vector3();
  const place2d = () => {
    const w = MV.el?.clientWidth || 0, h = MV.el?.clientHeight || 0, taken = [];
    for (const it of MV.items) {
      v.copy(it.pos).project(cam);
      let show = v.z < 1 && v.x > -1.05 && v.x < 1.05 && v.y > -1.05 && v.y < 1.05;
      if (show) {
        const lw = it.el.offsetWidth || 80, lh = it.el.offsetHeight || 22;
        const cx = Math.min(w - lw / 2 - 6, Math.max(lw / 2 + 6, ((v.x + 1) / 2) * w)), py = ((1 - v.y) / 2) * h, top = it.below ? py + 14 : py - lh;
        const rect = [cx - lw / 2 - 3, top - 2, cx + lw / 2 + 3, top + lh + 2];
        if (taken.some((q) => rect[0] < q[2] && rect[2] > q[0] && rect[1] < q[3] && rect[3] > q[1])) show = false;
        else { taken.push(rect); it.el.style.transform = `translate(${cx - lw / 2}px,${top}px)`; }
      }
      it.el.style.visibility = show ? 'visible' : 'hidden';
    }
  };
  r.setAnimationLoop(() => { if (!r.domElement.isConnected) return; const moved = ctl.update(); if (moved || MV.dirty) { r.render(scene, cam); place2d(); MV.dirty = false; } });
  return MV;
}
function setRoute(V, d) {
  if (V.route) { V.scene.remove(V.route); disposeTree(V.route); }
  V.labels.textContent = ''; V.items = [];
  const g = new THREE.Group(); V.route = g; V.scene.add(g);
  const addLabel = (pos, text, cls) => { const el = document.createElement('div'); el.className = 'lbl ' + cls; el.textContent = text; V.labels.appendChild(el); V.items.push({ pos, el, below: cls === 'truck', pri: { truck: 0, hit: 1, plan: 2, town: 3 }[cls] }); V.items.sort((a, b) => a.pri - b.pri); };
  const stops = d.stops.map((s) => ({ ...s, at: place(s.name) }));
  const known = stops.filter((s) => s.at);
  for (const [n, la, lo] of TOWN_LABELS) if (!known.some((s) => Math.hypot(s.at[0] - la, s.at[1] - lo) < 0.12)) { const p = v3([la, lo], n === 'Indian Ocean' ? 2 : 6); if (n === 'Lesotho' || n === 'Drakensberg') p.y += 10; addLabel(p, n, 'town'); }
  if (known.length < 2) { V.bounds = null; V.note = 'This route is outside the area modelled in the prototype.'; return; }
  V.note = '';
  const idx = known.map((s) => nearestIdx(s.at)), i0 = idx[0], i1 = idx[idx.length - 1], dir = i1 >= i0 ? 1 : -1;
  const chain = []; for (let i = i0; dir > 0 ? i <= i1 : i >= i1; i += dir) chain.push([N3[i][1], N3[i][2]]);
  const path = [known[0].at, ...chain.slice(1, -1), known[known.length - 1].at];
  const lastHit = [...known].reverse().find((s) => s.hit);
  let cut = 0; if (lastHit) { const li = nearestIdx(lastHit.at); cut = Math.abs(li - i0); }
  const dense = densify(path, 10), cutAt = Math.min(dense.length - 1, cut * 10);
  const done = dense.slice(0, cutAt + 1), todo = dense.slice(cutAt);
  if (done.length > 1) g.add(tube(done, 1.5, std('done', { color: 0xff5a1f, roughness: 0.4, emissive: 0xff5a1f, emissiveIntensity: 0.25 })));
  if (todo.length > 1) g.add(tube(todo, 1.2, std('todo', { color: 0x40454d, roughness: 0.6 })));
  for (const s of known) {
    const p = pin(s.hit ? 0xff4b1f : 0xffffff), at = v3(s.at, 0); p.position.copy(at); g.add(p);
    addLabel(at.clone().add(new THREE.Vector3(0, 17, 0)), s.hit ? `${s.name} ${s.sub}` : s.name, s.hit ? 'hit' : 'plan');
  }
  if (d.truck && place(d.truck.name)) {
    const at = place(d.truck.name), ni = nearestIdx(at), nb = N3[Math.min(N3.length - 1, ni + (dir > 0 ? 1 : -1))] || N3[ni];
    const [ax, az] = proj(...at), [bx, bz] = proj(nb[1], nb[2]);
    const t = rig(d.truck.c); t.scale.setScalar(2.4);
    const ahead = [lerp(at[0], nb[1], 0.2), lerp(at[1], nb[2], 0.2)]; t.position.copy(v3(ahead, -1.0));
    t.rotation.y = -Math.atan2(bz - az, bx - ax); g.add(t);
    addLabel(t.position.clone(), d.truck.label, 'truck');
  }
  const xs = dense.map((p) => proj(...p));
  V.bounds = { minx: Math.min(...xs.map((q) => q[0])), maxx: Math.max(...xs.map((q) => q[0])), minz: Math.min(...xs.map((q) => q[1])), maxz: Math.max(...xs.map((q) => q[1])), start: proj(...path[0]), end: proj(...path[path.length - 1]) };
}
function mapHome(V) {
  const b = V.bounds || { minx: -80, maxx: 80, minz: -80, maxz: 80, start: [100, 100], end: [-100, -100] };
  const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2, size = Math.max(140, b.maxx - b.minx, b.maxz - b.minz);
  let dx = b.end[0] - b.start[0], dz = b.end[1] - b.start[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  let px = -dz, pz = dx; if (px - pz < 0) { px = -px; pz = -pz; } // view from the north-east side
  const pitch = 0.92, vf = THREE.MathUtils.degToRad(V.cam.fov) / 2, hf = Math.atan(Math.tan(vf) * V.cam.aspect);
  const dist = Math.max((size * 0.54) / Math.tan(hf), (size * 0.42) / Math.tan(vf)) + 20;
  V.ctl.target.set(cx, 25, cz);
  V.cam.position.set(cx + px * dist * Math.cos(pitch), 25 + dist * Math.sin(pitch), cz + pz * dist * Math.cos(pitch));
  V.ctl.update(); V.dirty = true;
}

/* ---------------- public API ---------------- */
function zoom(V, f) { const off = V.cam.position.clone().sub(V.ctl.target).multiplyScalar(f); const d = THREE.MathUtils.clamp(off.length(), V.ctl.minDistance, V.ctl.maxDistance); V.cam.position.copy(V.ctl.target).add(off.setLength(d)); V.ctl.update(); V.dirty = true; }

if (hasGL) {
  try { await document.fonts?.ready; } catch {}
  window.SF3D = {
    rig(el, c) {
      const V = rigViewer();
      if (V.key !== c.no) { if (V.obj) { V.scene.remove(V.obj); disposeTree(V.obj); } V.obj = rig(c); V.scene.add(V.obj); V.key = c.no; V.home(); }
      attach(V, el);
    },
    map(el, d) {
      const V = mapViewer(), key = JSON.stringify(d.stops) + (d.truck ? d.truck.name + d.truck.label : '');
      attach(V, el); if (V.labels.parentNode !== el) el.appendChild(V.labels);
      if (V.key !== key) { const first = V.key === null || V.ref !== d.ref; setRoute(V, d); V.key = key; if (first) mapHome(V); V.ref = d.ref; }
      el.dataset.note = V.note || '';
    },
    thumb,
    zoom(kind, f) { const V = kind === 'map' ? MV : RV; if (V) zoom(V, f); },
    reset(kind) { if (kind === 'map' && MV) mapHome(MV); else if (RV) RV.home(); },
  };
  dispatchEvent(new Event('sf3d-ready'));
}
