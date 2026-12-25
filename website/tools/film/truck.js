import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, Bag } from './lib.js';
const lerp = (a, b, t) => a + (b - a) * t,
  prof = (ks) => (y) => {
    let i = 0;
    while (i < ks.length - 2 && y > ks[i + 1][0]) i++;
    const a = ks[i],
      b = ks[i + 1];
    let t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
    return lerp(a[1], b[1], t);
  };
const smooth =
  (f, w = 0.07) =>
  (y) =>
    (f(y - w) + 2 * f(y - w / 2) + 2 * f(y) + 2 * f(y + w / 2) + f(y + w)) / 8;
const xF = smooth(
  prof([
    [0.9, 0],
    [2.05, -0.03],
    [2.2, -0.07],
    [3.2, -0.46],
    [3.55, -0.72],
    [3.75, -1.0],
  ]),
  0.09,
);
const hw = smooth(
  prof([
    [0.9, 1.245],
    [2.1, 1.245],
    [3.2, 1.17],
    [3.55, 1.08],
    [3.75, 0.95],
  ]),
  0.09,
);
const RF = 0.34,
  XR = -2.28;
const crown = (z, h) => 0.075 * (z / h) ** 2;
const frontX = (z, y) => {
  const h = hw(y),
    e = Math.max(0, Math.abs(z) - (h - RF));
  return xF(y) - crown(z, h) - (RF - Math.sqrt(Math.max(0, RF * RF - Math.min(e, RF) ** 2)));
};
const sideZ = (x, y) => {
  const h = hw(y),
    e = Math.max(0, x - (xF(y) - 0.075 - RF));
  return h - (RF - Math.sqrt(Math.max(0, RF * RF - Math.min(e, RF) ** 2)));
};
function grid(nx, ny, f) {
  const p = [],
    uv = [],
    ix = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const v = f(i / nx, j / ny);
      p.push(...v);
      uv.push(i / nx, j / ny);
    }
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      ix.push(a, a + 1, a + nx + 2, a, a + nx + 2, a + nx + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
// a rounded trapezoid laid on the cab: rows y0..y1, lateral a0..b0 at the bottom, a1..b1 at the top
function patch(kind, y0, y1, a0, b0, a1, b1, r, off, sgn = 1) {
  const pt = (l, y) => (kind === 'f' ? [frontX(l, y), y, l] : [l, y, sgn * sideZ(l, y)]);
  const nrm = (l, y) => {
    const e = 0.004,
      A = pt(l, y),
      B = pt(l + e, y),
      C = pt(l, y + e);
    const n = new T.Vector3()
      .crossVectors(
        new T.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]),
        new T.Vector3(C[0] - A[0], C[1] - A[1], C[2] - A[2]),
      )
      .normalize();
    if (kind === 'f' ? n.x < 0 : n.z * sgn < 0) n.negate();
    return n;
  };
  const g = grid(28, 20, (u, v) => {
    const vv = 0.5 - 0.5 * Math.cos(Math.PI * v);
    const y = lerp(y0, y1, vv);
    const d = Math.min(y - y0, y1 - y);
    const cut = d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) : 0;
    const a = lerp(a0, a1, vv) + cut,
      b = lerp(b0, b1, vv) - cut;
    const l = lerp(a, b, u);
    const p = pt(l, y),
      n = nrm(l, y);
    return [p[0] + n.x * off, p[1] + n.y * off, p[2] + n.z * off];
  });
  const flip = kind === 'f' || sgn < 0;
  if (flip) {
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) {
      const t = i[k];
      i[k] = i[k + 1];
      i[k + 1] = t;
    }
    g.computeVertexNormals();
  }
  return g;
}
export function makeTruck(tex) {
  const paint = mat({
    physical: true,
    color: '#ff7208',
    roughness: 0.36,
    metalness: 0.12,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.25,
    side: T.DoubleSide,
  });
  const dark = mat({ color: '#141517', roughness: 0.5, metalness: 0.2 }),
    rubber = mat({ color: '#0f0f10', roughness: 0.86 }),
    glass = mat({
      physical: true,
      color: '#05080b',
      roughness: 0.04,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.7,
      side: T.DoubleSide,
    });
  const alu = mat({ color: '#c9ccd0', roughness: 0.28, metalness: 1, envMapIntensity: 1.2 }),
    steel = mat({ color: '#3a3d41', roughness: 0.45, metalness: 0.75 }),
    gloss = mat({
      physical: true,
      color: '#0b0c0e',
      roughness: 0.2,
      clearcoat: 1,
      envMapIntensity: 1.3,
      side: T.DoubleSide,
    });
  const box = mat({ color: '#dedad0', roughness: 0.55, metalness: 0.08, envMapIntensity: 0.9 });
  const lamp = mat({
      color: '#20242a',
      emissive: '#dfeaff',
      emissiveIntensity: 0,
      roughness: 0.1,
      side: T.DoubleSide,
    }),
    drl = mat({ color: '#ccd', emissive: '#e9f1ff', emissiveIntensity: 0, side: T.DoubleSide }),
    amber = mat({ color: '#a34a08', emissive: '#ff8a1e', emissiveIntensity: 0 }),
    red = mat({ color: '#5a0909', emissive: '#ff1d12', emissiveIntensity: 0 });
  const lens = mat({
    physical: true,
    color: '#10151b',
    roughness: 0.03,
    clearcoat: 1,
    envMapIntensity: 2,
    side: T.DoubleSide,
  });
  const b = new Bag(),
    R = (x, y, z, r = 0.03) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2.01, y / 2.01, z / 2.01)),
    C = (r, h, n = 28) => new T.CylinderGeometry(r, r, h, n);
  // cab shell
  const ring = (y) => {
    const o = [];
    const h = hw(y),
      n = 22;
    for (let i = 0; i <= 40; i++) {
      const z = lerp(-h + 0.0005, h - 0.0005, 0.5 - 0.5 * Math.cos((Math.PI * i) / 40));
      o.push([frontX(z, y), y, z]);
    }
    const xs = frontX(h, y);
    for (let i = 1; i <= n; i++) o.push([lerp(xs, XR, i / n), y, h]);
    for (let i = 1; i <= 14; i++) o.push([XR, y, lerp(h, -h, i / 14)]);
    for (let i = 1; i <= n; i++) o.push([lerp(XR, xs, i / n), y, -h]);
    return o;
  };
  const ys = [];
  for (let y = 0.95; y <= 3.755; y += 0.045) ys.push(y);
  const rings = ys.map(ring);
  const top = rings[rings.length - 1],
    cx = -1.6;
  for (const k of [0.93, 0.8, 0.55, 0])
    rings.push(top.map((p) => [lerp(cx, p[0], k), 3.755 + (1 - k * k) * 0.07, p[2] * k]));
  const N = rings[0].length;
  const shell = grid(
    N - 1,
    rings.length - 1,
    (u, v) => rings[Math.round(v * (rings.length - 1))][Math.round(u * (N - 1))],
  );
  {
    const i = shell.index.array;
    for (let k = 0; k < i.length; k += 3) {
      const t = i[k];
      i[k] = i[k + 1];
      i[k + 1] = t;
    }
    shell.computeVertexNormals();
  }
  b.add(paint, shell);
  b.add(dark, R(2.1, 0.06, 2.3), -1.2, 0.97, 0);
  // windscreen, visor, grille
  b.add(gloss, patch('f', 2.1, 3.27, -1.13, 1.13, -1.04, 1.04, 0.14, 0.006));
  b.add(glass, patch('f', 2.15, 3.2, -1.09, 1.09, -1.0, 1.0, 0.11, 0.014));
  b.add(gloss, patch('f', 3.2, 3.42, -1.08, 1.08, -1.0, 1.0, 0.06, 0.17));
  for (const z of [-0.95, -0.32, 0.32, 0.95])
    b.add(dark, R(0.2, 0.03, 0.03), frontX(z, 3.33) + 0.07, 3.33, z);
  for (const z of [-0.62, 0.12]) {
    b.add(dark, R(0.02, 0.62, 0.02, 0.008), frontX(z + 0.2, 2.42) + 0.045, 2.4, z + 0.2, 0.9, 0, 0.25);
  }
  b.add(gloss, patch('f', 1.1, 2.0, -0.86, 0.86, -0.93, 0.93, 0.1, 0.012));
  for (let i = 0; i < 6; i++) {
    const y = 1.2 + i * 0.135,
      w = 1.6 + 0.02 * i;
    const g = grid(24, 4, (u, v) => {
      const z = lerp(-w / 2, w / 2, u);
      const a = v * Math.PI;
      return [frontX(z, y) + 0.014 + 0.045 * Math.sin(a), y + 0.034 * -Math.cos(a), z];
    });
    {
      const ii = g.index.array;
      for (let k = 0; k < ii.length; k += 3) {
        const t = ii[k];
        ii[k] = ii[k + 1];
        ii[k + 1] = t;
      }
      g.computeVertexNormals();
    }
    b.add(i === 5 ? alu : dark, g);
  }
  b.add(alu, R(0.03, 0.13, 0.13, 0.03), 0.055, 1.93, 0);
  b.add(paint, R(0.03, 0.09, 0.09, 0.02), 0.066, 1.93, 0);
  // bumper
  const bz = 1.25,
    BX = (z, y) => {
      const e = Math.max(0, Math.abs(z) - (bz - 0.3));
      return (
        0.12 -
        crown(z, bz) * 1.2 -
        (0.3 - Math.sqrt(Math.max(0, 0.09 - Math.min(e, 0.3) ** 2))) -
        0.12 * Math.max(0, (0.6 - y) / 0.3) ** 2 -
        0.05 * Math.max(0, (y - 0.93) / 0.1) ** 2
      );
    };
  const bump = (y0, y1, z0, z1, off, m, r = 0) => {
    const g = grid(44, 14, (u, v) => {
      const y = lerp(y0, y1, v),
        d = Math.min(y - y0, y1 - y),
        cut = d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) : 0;
      const z = lerp(z0 + cut, z1 - cut, u);
      return [BX(z, y) + off, y, z + Math.sign(z) * (Math.abs(z) > 1.1 ? off : 0)];
    });
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) {
      const t = i[k];
      i[k] = i[k + 1];
      i[k + 1] = t;
    }
    g.computeVertexNormals();
    b.add(m, g);
  };
  bump(0.3, 1.03, -bz + 0.001, bz - 0.001, 0, paint);
  bump(0.3, 0.52, -bz + 0.001, bz - 0.001, 0.004, dark);
  bump(0.56, 0.8, -0.62, 0.62, 0.008, gloss, 0.05);
  for (const s of [-1, 1]) {
    const a = s < 0 ? -1.2 : 0.68,
      c = s < 0 ? -0.68 : 1.2;
    bump(0.6, 0.98, a, c, 0.008, lens, 0.07);
    bump(0.74, 0.9, s < 0 ? -1.0 : 0.76, s < 0 ? -0.76 : 1.0, 0.016, lamp, 0.05);
    bump(0.925, 0.955, a + 0.05, c - 0.05, 0.018, drl, 0.01);
    bump(0.625, 0.65, a + 0.08, c - 0.08, 0.018, amber, 0.008);
    b.add(paint, R(0.72, 0.7, 0.05, 0.03), -0.4, 0.67, s * 1.225);
    b.add(dark, R(0.45, 0.06, 0.1), -0.42, 0.62, s * 1.23);
    b.add(dark, R(0.45, 0.06, 0.1), -0.42, 0.92, s * 1.23);
    // doors
    b.add(gloss, patch('s', 2.08, 3.12, -1.62, -0.62, -1.62, -0.86, 0.1, 0.004, s));
    b.add(glass, patch('s', 2.13, 3.07, -1.57, -0.67, -1.57, -0.89, 0.08, 0.01, s));
    b.add(dark, patch('s', 1.02, 3.2, -1.72, -1.7, -1.72, -1.7, 0.001, 0.004, s));
    b.add(dark, patch('s', 1.02, 2.1, -0.5, -0.48, -0.52, -0.5, 0.001, 0.004, s));
    b.add(dark, patch('s', 1.02, 1.04, -1.72, -0.48, -1.72, -0.48, 0.001, 0.004, s));
    b.add(gloss, R(0.24, 0.05, 0.05, 0.02), -1.52, 1.86, s * 1.27);
    b.add(gloss, patch('s', 1.42, 1.6, -2.2, -0.5, -2.2, -0.5, 0.02, 0.006, s));
    // mirrors
    b.add(dark, R(0.06, 0.05, 0.42), -0.36, 3.1, s * 1.36, 0, s * 0.3);
    b.add(dark, R(0.05, 0.05, 0.3), -0.3, 2.32, s * 1.38, 0, s * 0.3);
    b.add(gloss, R(0.2, 0.8, 0.22, 0.07), -0.3, 2.74, s * 1.55, 0, s * 0.12);
    b.add(gloss, R(0.2, 0.26, 0.22, 0.07), -0.3, 2.18, s * 1.53, 0, s * 0.12);
    // arch, step, skirts, side extender
    b.add(
      dark,
      new T.TorusGeometry(0.62, 0.07, 10, 30, Math.PI),
      -1.35,
      0.55,
      s * 1.17,
      0,
      0,
      0,
      new T.Vector3(1, 1, 2.2),
    );
    b.add(dark, R(0.3, 0.5, 0.3), -2.12, 0.74, s * 1.08);
    b.add(paint, R(0.62, 3.0, 0.045, 0.02), -2.55, 2.42, s * 1.17, 0, s * 0.03);
    b.add(dark, R(0.04, 3.0, 0.05, 0.01), -2.87, 2.42, s * 1.165, 0, s * 0.03);
    b.add(paint, R(1.0, 0.62, 0.05, 0.02), -3.0, 0.72, s * 1.2);
    b.add(dark, R(1.0, 0.07, 0.06, 0.02), -3.0, 0.38, s * 1.2);
  }
  // roof deflector
  {
    const g = grid(30, 16, (u, v) => {
      const z = lerp(-1, 1, u),
        t = v;
      const w = 1.08 - 0.1 * t * t;
      const e = Math.max(0, Math.abs(z) - 0.8) / 0.2;
      const x = -0.95 - 1.45 * t;
      const y = 3.68 + 0.5 * Math.sin((t * Math.PI) / 2) - 0.16 * e * e * 1;
      return [x - 0.1 * z * z * (1 - t), y, z * w];
    });
    b.add(paint, g);
    for (const s of [-1, 1]) {
      const sd = grid(16, 6, (u, v) => {
        const t = u,
          x = -0.95 - 1.45 * t - 0.1 * (1 - t),
          y = lerp(3.5, 3.68 + 0.5 * Math.sin((t * Math.PI) / 2) - 0.16, v);
        return [x, y, s * (1.08 - 0.1 * t * t)];
      });
      b.add(paint, sd);
    }
  }
  for (const z of [-0.85, -0.42, 0, 0.42, 0.85])
    b.add(amber, R(0.07, 0.04, 0.13, 0.015), -0.8 - 0.1 * z * z, 3.7 + 0.02, z);
  // chassis, tanks, fifth wheel, exhaust
  for (const z of [-0.42, 0.42]) b.add(steel, R(6.2, 0.24, 0.08, 0.01), -3.7, 0.92, z);
  for (const x of [-2.6, -3.4, -4.2, -5.4, -6.7]) b.add(steel, R(0.12, 0.18, 0.8, 0.01), x, 0.92, 0);
  for (const s of [-1, 1]) {
    b.add(alu, C(0.31, 1.0, 40), -3.1, 0.74, s * 0.88, 0, 0, Math.PI / 2);
    for (const x of [-2.8, -3.4]) b.add(dark, C(0.317, 0.05, 40), x, 0.74, s * 0.88, 0, 0, Math.PI / 2);
    b.add(
      dark,
      new T.TorusGeometry(0.6, 0.045, 8, 26, Math.PI * 0.96),
      -4.72,
      0.54,
      s * 0.98,
      0,
      0,
      0.05,
      new T.Vector3(1, 1, 5.5),
    );
    b.add(
      dark,
      new T.TorusGeometry(0.6, 0.045, 8, 26, Math.PI * 0.96),
      -6.06,
      0.54,
      s * 0.98,
      0,
      0,
      0.05,
      new T.Vector3(1, 1, 5.5),
    );
  }
  b.add(steel, C(0.5, 0.09, 40), -5.3, 1.12, 0);
  b.add(steel, R(1.2, 0.1, 0.7), -5.45, 1.06, 0);
  // skeletal trailer
  const x0 = -3.55,
    L = 12.19,
    x1 = x0 - L;
  for (const z of [-0.5, 0.5]) {
    b.add(steel, R(L, 0.2, 0.1, 0.01), x0 - L / 2, 1.16, z);
    b.add(steel, R(7.4, 0.22, 0.1, 0.01), x1 + 3.9, 1.0, z);
  }
  for (let i = 0; i <= 10; i++)
    b.add(steel, R(0.1, 0.12, 2.4, 0.01), x0 - 0.1 - (i * (L - 0.2)) / 10, 1.2, 0);
  for (const s of [-1, 1]) {
    b.add(steel, R(0.12, 0.85, 0.12), -8.2, 0.68, s * 0.78);
    b.add(steel, R(0.3, 0.04, 0.3), -8.2, 0.26, s * 0.78);
    for (const x of [-11.95, -13.27, -14.59])
      b.add(
        dark,
        new T.TorusGeometry(0.59, 0.03, 8, 24, Math.PI * 0.9),
        x,
        0.53,
        s * 1.0,
        0,
        0,
        0.16,
        new T.Vector3(1, 1, 9),
      );
    b.add(amber, R(0.09, 0.04, 0.03, 0.01), -7.2, 1.08, s * 1.2);
    b.add(amber, R(0.09, 0.04, 0.03, 0.01), -10, 1.08, s * 1.2);
    b.add(red, R(0.05, 0.13, 0.34, 0.02), x1 - 0.09, 0.98, s * 0.98);
    b.add(amber, R(0.05, 0.13, 0.12, 0.02), x1 - 0.09, 0.98, s * 0.72);
    b.add(dark, R(0.03, 0.4, 0.5, 0.01), x1 + 0.05, 0.42, s * 0.98);
  }
  b.add(dark, R(0.1, 0.2, 2.44, 0.02), x1 - 0.04, 0.98, 0);
  b.add(steel, R(0.1, 0.1, 2.3, 0.02), x1 + 0.1, 0.55, 0);
  // container: corrugated walls, posts, corner castings, doors
  const y0 = 1.28,
    H = 2.89,
    W = 2.44;
  const wall = (len, amp = 0.036, per = 0.278) => {
    const sec = [
        [0, 0],
        [0.25, 0],
        [0.37, 1],
        [0.62, 1],
        [0.75, 0],
      ],
      pts = [];
    for (let x = 0; x < len; x += per)
      for (const q of sec) {
        const xx = x + q[0] * per;
        if (xx <= len) pts.push([xx, -q[1] * amp]);
      }
    pts.push([len, 0]);
    const pos = [],
      uv = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, c] = pts[i],
        [d, e] = pts[i + 1];
      const h = H - 0.3;
      for (const q of [
        [a, 0, c],
        [d, 0, e],
        [d, h, e],
        [a, 0, c],
        [d, h, e],
        [a, h, c],
      ]) {
        pos.push(q[0], q[1], q[2]);
        uv.push(q[0] / len, q[1] / h);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  };
  const sideMat = () =>
    mat({ color: '#ffffff', map: tex, roughness: 0.55, metalness: 0.08, envMapIntensity: 0.9 });
  const sm = sideMat();
  b.add(sm, wall(L - 0.24), x1 + 0.12, y0 + 0.15, W / 2 - 0.03);
  b.add(sm, wall(L - 0.24), x0 - 0.12, y0 + 0.15, -W / 2 + 0.03, 0, Math.PI);
  b.add(box, wall(W - 0.24), x0 - 0.02, y0 + 0.15, W / 2 - 0.12, 0, Math.PI / 2);
  b.add(box, R(L - 0.1, 0.03, W - 0.06, 0.01), x0 - L / 2, y0 + H - 0.03, 0);
  b.add(box, R(L - 0.1, 0.05, W - 0.06, 0.01), x0 - L / 2, y0 + 0.05, 0);
  for (const x of [x0 - 0.08, x1 + 0.08])
    for (const z of [-W / 2 + 0.08, W / 2 - 0.08]) {
      b.add(box, R(0.16, H, 0.16, 0.015), x, y0 + H / 2, z);
      for (const y of [y0 + 0.06, y0 + H - 0.05]) {
        b.add(steel, R(0.19, 0.13, 0.19, 0.015), x, y, z);
        b.add(dark, C(0.035, 0.2, 16), x, y, z, Math.PI / 2);
      }
    }
  for (const z of [-W / 2 + 0.05, W / 2 - 0.05])
    for (const y of [y0 + 0.08, y0 + H - 0.07]) b.add(box, R(L - 0.3, 0.14, 0.09, 0.015), x0 - L / 2, y, z);
  for (const y of [y0 + 0.1, y0 + H - 0.08])
    for (const x of [x1 + 0.06, x0 - 0.06]) b.add(box, R(0.1, 0.16, W - 0.3, 0.015), x, y, 0);
  for (const s of [-1, 1]) {
    b.add(box, R(0.05, H - 0.34, 1.06, 0.02), x1 + 0.06, y0 + H / 2, s * 0.54);
    for (const z of [0.24, 0.8]) {
      b.add(alu, C(0.021, H - 0.2, 12), x1 + 0.005, y0 + H / 2, s * z);
      b.add(alu, R(0.03, 0.03, 0.34), x1 - 0.01, y0 + 1.1, s * (z + 0.1));
      for (const y of [0.3, 1.4, 2.55]) b.add(steel, R(0.05, 0.08, 0.1), x1 + 0.01, y0 + y, s * z);
    }
  }
  const g = b.build();
  // wheels
  const tyre = new T.LatheGeometry(
    [
      [0.29, -0.15],
      [0.36, -0.165],
      [0.45, -0.168],
      [0.495, -0.155],
      [0.518, -0.13],
      [0.522, -0.095],
      [0.505, -0.09],
      [0.505, -0.08],
      [0.523, -0.075],
      [0.523, -0.03],
      [0.506, -0.025],
      [0.506, -0.015],
      [0.524, -0.01],
      [0.524, 0.01],
      [0.506, 0.015],
      [0.506, 0.025],
      [0.523, 0.03],
      [0.523, 0.075],
      [0.505, 0.08],
      [0.505, 0.09],
      [0.522, 0.095],
      [0.518, 0.13],
      [0.495, 0.155],
      [0.45, 0.168],
      [0.36, 0.165],
      [0.29, 0.15],
    ].map((p) => new T.Vector2(...p)),
    56,
  );
  tyre.rotateX(Math.PI / 2);
  const wheel = (z, dish) => {
    const w = new Bag();
    w.add(rubber, tyre);
    const s = Math.sign(z);
    const d = dish
      ? [
          [0, 0.05],
          [0.1, 0.05],
          [0.11, -0.0],
          [0.2, -0.03],
          [0.245, 0.0],
          [0.262, 0.1],
          [0.295, 0.15],
          [0.3, 0.12],
        ]
      : [
          [0, 0.2],
          [0.08, 0.2],
          [0.1, 0.13],
          [0.16, 0.12],
          [0.2, 0.08],
          [0.245, 0.06],
          [0.262, 0.12],
          [0.295, 0.155],
          [0.3, 0.12],
        ];
    const disc = new T.LatheGeometry(
      d.map((p) => new T.Vector2(p[0], p[1])),
      48,
    );
    disc.rotateX((Math.PI / 2) * 1);
    const dm = s > 0 ? 0 : Math.PI;
    const al2 = mat({
      color: '#d4d6d9',
      roughness: 0.24,
      metalness: 1,
      envMapIntensity: 1.25,
      side: T.DoubleSide,
    });
    w.add(al2, disc, 0, 0, 0, 0, dm);
    const zf = dish ? -0.005 : 0.125;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      w.add(steel, C(0.014, 0.05, 8), Math.cos(a) * 0.145, Math.sin(a) * 0.145, s * (zf + 0.01), Math.PI / 2);
      w.add(
        dark,
        C(0.024, 0.012, 16),
        Math.cos(a + 0.31) * 0.222,
        Math.sin(a + 0.31) * 0.222,
        s * (dish ? 0.0 : 0.074),
        Math.PI / 2,
      );
    }
    const o = w.build();
    o.position.set(0, 0.524, z);
    return o;
  };
  const wheels = [];
  const put = (x, z, d) => {
    const o = wheel(z, d);
    o.position.x = x;
    g.add(o);
    wheels.push(o);
  };
  for (const s of [-1, 1]) {
    put(-1.35, s * 1.06, false);
    for (const x of [-4.72, -6.06]) {
      put(x, s * 1.05, true);
      put(x, s * 0.7, true);
    }
    for (const x of [-11.95, -13.27, -14.59]) {
      put(x, s * 1.06, true);
      put(x, s * 0.72, true);
    }
  }
  return { group: g, wheels, lamp, drl, amber, red };
}
