import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, Bag, NOISE, U } from './lib.js';
let sd = 7;
export const rnd = () => {
  sd = (sd * 16807) % 2147483647;
  return sd / 2147483647;
};
const B = (x, y, z) => new T.BoxGeometry(x, y, z);
export function makeWorld() {
  const G = new T.Group();
  const ground = mat({ color: '#fff', roughness: 0.92, metalness: 0 }, (s) => {
    for (const n of ['seed', 'wet', 'refl', 'tm', 'headP', 'head', 'tx']) s.uniforms[n] = U[n];
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 tm;varying vec4 vR;varying vec3 vW;')
      .replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vR=tm*vec4(vW,1.);',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D refl;uniform float seed,wet,head,tx;uniform vec3 headP;varying vec4 vR;varying vec3 vW;${NOISE}\nfloat gW,gRoad,gOcc;`,
      )
      .replace(
        '#include <map_fragment>',
        `
      vec2 w=vW.xz;float yard=1.-smoothstep(292.,318.,w.x+vn(w*.2)*6.);float az=abs(w.y);
      float roadW=5.1;float onroad=1.-smoothstep(roadW,roadW+.12+vn(w*3.)*.25,az);onroad=max(onroad,yard*(1.-.0*az));gRoad=onroad;
      float n=fbm(w*vec2(.35,.9)),f=vn(w*38.),f2=vn(w*11.);
      vec3 asph=vec3(.040,.041,.044)*(.75+.5*n)*(.8+.4*f)*(.92+.16*f2);
      float tr=exp(-pow((abs(abs(az-1.95)-1.0))*2.4,2.));asph*=1.-.22*tr;
      float dust=fbm(w*.13+9.);vec3 gr=mix(vec3(.235,.165,.07),vec3(.12,.10,.035),smoothstep(.35,.65,dust))*(.55+.9*vn(w*2.3))*(.7+.6*f2);
      vec3 shoulder=vec3(.19,.15,.105)*(.7+.6*f)*(.8+.4*n);gr=mix(shoulder,gr,smoothstep(roadW+.6,roadW+3.2+vn(w*.6)*2.,az));
      vec3 c=mix(gr,asph,onroad);
      float wear=smoothstep(.22,.5,vn(w*9.)+.25*f+.25);
      float dash=step(fract(w.x/12.),.36)*(1.-smoothstep(.06,.075,abs(w.y)));float edge=1.-smoothstep(.06,.075,abs(az-3.95));
      c=mix(c,vec3(.62),dash*wear*.85);c=mix(c,vec3(.66,.42,.05),edge*wear*.85);
      float pud=smoothstep(.47,.63,fbm(w*vec2(.16,.42)+3.));gW=wet*onroad*mix(.34,1.,pud);
      c*=mix(1.,.55,gW);
      vec2 tp=vec2(w.x-tx,abs(w.y+1.95));float occ=0.;float xs[6];xs[0]=-1.35;xs[1]=-4.72;xs[2]=-6.06;xs[3]=-11.95;xs[4]=-13.27;xs[5]=-14.59;for(int i=0;i<6;i++){vec2 q=(tp-vec2(xs[i],i==0?1.06:.9))/vec2(.42,i==0?.3:.46);occ=max(occ,exp(-dot(q,q)*1.1));}
      vec2 bq=max(abs(tp-vec2(-7.9,0.))-vec2(7.4,.75),0.);gOcc=1.-max(occ*.93,.62*exp(-dot(bq,bq)*2.2));c*=gOcc;diffuseColor.rgb=c;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.35,gW);')
      .replace(
        '#include <opaque_fragment>',
        `
      vec3 V=normalize(cameraPosition-vW);float fr=.02+.98*pow(1.-max(V.y,0.),5.);
      vec2 q=gl_FragCoord.xy+seed*61.7;float r1=h21(q),r2=h21(q+17.3);float g1=sqrt(-2.*log(max(r1,1e-4)))*cos(6.2831*r2),g2=sqrt(-2.*log(max(r1,1e-4)))*sin(6.2831*r2);
      vec2 suv=vR.xy/vR.w;float rough=mix(.05,.006,smoothstep(.35,.95,gW));suv+=vec2(g1*.35,g2)*rough*min(1.,6./vR.w+.25);suv+=(vn(w*7.)-.5)*.004;
      vec3 rf=min(texture2D(refl,suv).rgb,vec3(14.));outgoingLight*=mix(1.,gOcc,.9);outgoingLight+=rf*clamp(fr*1.5+.05,0.,1.)*gW*mix(1.,gOcc,.6);
      #include <opaque_fragment>`,
      );
  });
  const gp = new T.PlaneGeometry(5000, 5000, 1, 1);
  gp.rotateX(-Math.PI / 2);
  const gm = new T.Mesh(gp, ground);
  gm.receiveShadow = true;
  gm.position.set(900, 0, 0);
  // containers in the port, instanced by colour
  const cg = new RoundedBoxGeometry(12.1, 2.55, 2.42, 1, 0.03);
  const cm = mat({ color: '#fff', roughness: 0.6, metalness: 0.1 }, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vL;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vL;')
      .replace(
        '#include <map_fragment>',
        'float cr=smoothstep(-.4,.4,sin((abs(vL.z)>1.2?vL.x:vL.z)*22.6));float ed=step(1.12,abs(vL.y))+step(5.9,abs(vL.x))*step(1.2,abs(vL.z));diffuseColor.rgb*=mix(.55+.45*cr,1.,clamp(ed,0.,1.));',
      );
  });
  const cols = ['#2b3a4d', '#5a2a20', '#6d6f6c', '#1f4a52', '#87481f', '#34373a', '#4a5a46', '#9a948a'];
  const pl = [];
  const stack = (x, z, h) => {
    for (let i = 0; i < h; i++)
      pl.push([
        x + (rnd() - 0.5) * 0.1,
        1.3 + i * 2.6,
        z + (rnd() - 0.5) * 0.06,
        cols[Math.floor(rnd() * cols.length)],
      ]);
  };
  for (let x = 62; x < 286; x += 12.7)
    for (let r = 0; r < 6; r++) {
      if (rnd() < 0.1) continue;
      stack(x, -17 - r * 2.65 - (x > 170 ? 6 : 0), 1 + Math.floor(rnd() * (r < 2 ? 3 : 5)));
    }
  for (let x = 96; x < 286; x += 12.7)
    for (let r = 0; r < 3; r++) if (rnd() > 0.25) stack(x, 44 + r * 2.65, 1 + Math.floor(rnd() * 4));
  for (let x = -120; x < -30; x += 12.7)
    for (let r = 0; r < 4; r++) stack(x, -24 - r * 2.65, 1 + Math.floor(rnd() * 4));
  const im = new T.InstancedMesh(cg, cm, pl.length);
  const m4 = new T.Matrix4(),
    col = new T.Color();
  pl.forEach((p, i) => {
    im.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2]));
    im.setColorAt(i, col.set(p[3]));
  });
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  G.add(im);
  // cranes, lights, warehouse, gate, barrier, poles
  const b = new Bag(),
    dk = mat({ color: '#25272a', roughness: 0.6, metalness: 0.4 }),
    or = mat({ color: '#8f3410', roughness: 0.55, metalness: 0.2 }),
    wh = mat({ color: '#8c8d89', roughness: 0.7 }),
    wall = mat({ color: '#5e6062', roughness: 0.75 });
  const glow = mat({ color: '#000', emissive: '#ffd7a0', emissiveIntensity: 30 }),
    cool = mat({ color: '#000', emissive: '#dfe9ff', emissiveIntensity: 26 }),
    rd = mat({ color: '#000', emissive: '#ff2a18', emissiveIntensity: 30 }),
    win = mat({ color: '#000', emissive: '#ffc98a', emissiveIntensity: 3.2 });
  const crane = (x, z, boom) => {
    for (const dx of [-9, 9])
      for (const dz of [-13, 13]) {
        b.add(or, B(1.5, 44, 1.5), x + dx, 22, z + dz);
        b.add(dk, B(3, 1.6, 3), x + dx, 0.8, z + dz);
      }
    for (const dz of [-13, 13]) {
      b.add(or, B(19, 1.8, 1.4), x, 16, z + dz);
      b.add(or, B(19, 1.8, 1.4), x, 43, z + dz);
    }
    for (const dx of [-9, 9]) {
      b.add(or, B(1.2, 1.6, 26), x + dx, 17, z);
      b.add(or, B(1.2, 1.8, 26), x + dx, 43, z);
      b.add(or, B(0.7, 34, 0.7), x + dx, 30, z, Math.atan2(26, 27));
    }
    for (const dx of [-3, 3]) {
      b.add(or, B(1, 2.2, 60), x + dx, 45, z + 14);
      if (boom) b.add(or, B(1, 2.2, 58), x + dx, 70, z - 29, 1.02);
      else b.add(or, B(1, 2.2, 58), x + dx, 45, z - 44);
    }
    b.add(or, B(1.2, 26, 1.2), x - 3, 57, z - 12);
    b.add(or, B(1.2, 26, 1.2), x + 3, 57, z - 12);
    b.add(or, B(7, 1.2, 1.2), x, 70, z - 12);
    for (const dx of [-3, 3]) b.add(dk, B(0.3, 62, 0.3), x + dx, 57, z + 14, -1.13);
    b.add(wall, B(8, 5, 12), x, 49, z + 8);
    b.add(rd, B(0.7, 0.7, 0.7), x, 71.4, z - 12);
    for (let i = 0; i < 5; i++) b.add(cool, B(0.9, 0.3, 0.9), x + (i % 2 ? 3 : -3), 43.5, z - 10 + i * 9);
  };
  crane(150, -96, false);
  crane(212, -100, true);
  crane(268, -98, false);
  crane(330, -112, true);
  crane(395, -122, false);
  const mast = (x, z, h = 20) => {
    b.add(dk, new T.CylinderGeometry(0.12, 0.24, h, 10), x, h / 2, z);
    b.add(dk, B(2.6, 0.14, 0.5), x, h, z);
    for (const d of [-1, -0.33, 0.33, 1]) b.add(glow, B(0.42, 0.12, 0.34), x + d, h - 0.16, z + 0.1, 0.4);
  };
  for (let x = -40; x < 300; x += 42) {
    mast(x, -13.4, 15);
    mast(x + 20, 33, 18);
  }
  // the depot
  b.add(wall, B(58, 9.5, 24), -4, 4.75, -27);
  b.add(dk, B(58.6, 0.6, 24.6), -4, 9.6, -27);
  for (let i = 0; i < 7; i++) {
    b.add(i % 3 === 1 ? win : dk, B(4.6, 5, 0.14), -28 + i * 8, 2.5, -14.96);
    b.add(dk, B(5.1, 0.24, 0.6), -28 + i * 8, 5.2, -14.8);
    b.add(glow, B(0.7, 0.12, 0.24), -28 + i * 8, 6.3, -14.75);
  }
  b.add(wall, B(46, 8, 20), -6, 4, 46);
  for (let i = 0; i < 9; i++) b.add(win, B(2.6, 0.9, 0.1), -24 + i * 4.6, 5.8, 35.96);
  for (const [x, z, c] of [
    [-24, 25, '#54575a'],
    [-10, 25, '#7b7f81'],
    [4, 25, '#3d4144'],
  ]) {
    const pm = mat({ color: c, roughness: 0.4, metalness: 0.2 });
    b.add(pm, new RoundedBoxGeometry(2.5, 2.3, 2.2, 3, 0.25), x, 2.4, z, 0, Math.PI / 2);
    b.add(dk, B(2.1, 0.8, 0.06), x, 2.8, z + 1.27);
    b.add(dk, B(2.3, 0.7, 2.2), x, 0.95, z);
    b.add(wall, B(2.45, 2.7, 11), x, 2.7, z - 7.6 - 0);
    for (const w of [0.9, -3.2, -10.4, -11.6])
      for (const s of [-1, 1])
        b.add(dk, new T.CylinderGeometry(0.5, 0.5, 0.32, 20), x + s * 1.02, 0.5, z + w, 0, 0, Math.PI / 2);
    b.add(dk, B(1, 0.25, 11), x, 1.2, z - 7.6);
  }
  for (let x = 300; x < 1500; x += 3.6)
    for (const z of [-7.1])
      if (x < 700) {
        b.add(dk, B(0.1, 0.75, 0.12), x, 0.37, z);
      }
  b.add(wh, B(400, 0.3, 0.05), 500, 0.62, -7.05);
  b.add(wh, B(400, 0.06, 0.09), 500, 0.72, -7.05);
  b.add(wh, B(400, 0.06, 0.09), 500, 0.52, -7.05);
  for (let x = 310; x < 1700; x += 62) {
    b.add(dk, new T.CylinderGeometry(0.13, 0.18, 10, 8), x, 5, 24);
    b.add(dk, B(0.14, 0.16, 2.8), x, 9.3, 24);
    for (const z of [22.8, 24, 25.2]) b.add(dk, B(62, 0.025, 0.025), x + 31, 9.5 - 0.35, z);
  }
  for (let x = 300; x < 1500; x += 24)
    for (const z of [-5.7, 5.7]) {
      b.add(wh, B(0.09, 1, 0.09), x, 0.5, z);
      b.add(or, B(0.1, 0.14, 0.1), x, 0.85, z);
    }
  const BB = b.build();
  G.add(BB);
  // grass and scrub on the open road
  const blades = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283,
      l = 0.35 + rnd() * 0.35,
      w = 0.05;
    const g = new T.BufferGeometry();
    const c = Math.cos(a),
      s = Math.sin(a);
    const lean = 0.12 + rnd() * 0.2;
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [c * 0.05 - s * w, 0, s * 0.05 + c * w, c * 0.05 + s * w, 0, s * 0.05 - c * w, c * lean, l, s * lean],
        3,
      ),
    );
    g.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    blades.push(g);
  }
  const bb = new Bag(),
    gmx = mat({ color: '#fff', roughness: 1, side: T.DoubleSide });
  blades.forEach((g) => bb.add(gmx, g));
  const tuft = bb.build().children[0].geometry;
  const NG = 26000,
    gi = new T.InstancedMesh(tuft, gmx, NG),
    q = new T.Quaternion(),
    e = new T.Euler();
  for (let i = 0; i < NG; i++) {
    const near = rnd() < 0.7,
      side = rnd() < 0.5 ? -1 : 1;
    const z = side * (near ? 5.9 + Math.pow(rnd(), 1.6) * 16 : 12 + rnd() * 70);
    const x = 312 + rnd() * 620;
    const s = (0.5 + rnd() * 1.1) * (near ? 1 : 1.7);
    m4.compose(
      new T.Vector3(x, -0.03, z),
      q.setFromEuler(e.set(0, rnd() * 6.28, 0)),
      new T.Vector3(s, s * (0.7 + rnd() * 0.9), s),
    );
    gi.setMatrixAt(i, m4);
    gi.setColorAt(i, col.setHSL(0.092 + rnd() * 0.045, 0.5 + rnd() * 0.14, 0.15 + rnd() * 0.15));
  }
  gi.frustumCulled = false;
  gi.receiveShadow = true;
  G.add(gi);
  const ib = new T.IcosahedronGeometry(1, 2);
  {
    const p = ib.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(p, i);
      const k = 0.75 + 0.4 * Math.abs(Math.sin(v.x * 7.1 + v.y * 5.3) * Math.cos(v.z * 6.7 + v.y * 3.1));
      p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k);
    }
    ib.computeVertexNormals();
  }
  const bi = new T.InstancedMesh(ib, mat({ color: '#fff', roughness: 1 }), 520);
  for (let i = 0; i < 520; i++) {
    const s = 0.6 + Math.pow(rnd(), 2) * 3;
    m4.compose(
      new T.Vector3(320 + rnd() * 1100, s * 0.35, (rnd() < 0.5 ? -1 : 1) * (18 + rnd() * 150)),
      q.setFromEuler(e.set(0, rnd() * 6, 0)),
      new T.Vector3(s * 1.25, s, s * 1.15),
    );
    bi.setMatrixAt(i, m4);
    bi.setColorAt(i, col.setHSL(0.17 + rnd() * 0.05, 0.22, 0.07 + rnd() * 0.05));
  }
  bi.castShadow = true;
  bi.frustumCulled = false;
  G.add(bi);
  // mountains: layered ridges with flat tops, like the escarpment
  const hm = mat({ color: '#5b5640', roughness: 1 });
  const ns = (x) => {
    const i = Math.floor(x),
      f = x - i,
      s = f * f * (3 - 2 * f),
      h = (k) => {
        const v = Math.sin(k * 127.1) * 43758.5453;
        return v - Math.floor(v);
      };
    return h(i) * (1 - s) + h(i + 1) * s;
  };
  const ridge = (ax, R, hmax, flat, seed, a0, a1) => {
    const n = 900,
      rows = 26;
    const pos = [],
      ix = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        let h = 0,
          am = 1,
          fq = 5;
        for (let o = 0; o < 5; o++) {
          h += am * ns(a * fq + seed + o * 13);
          am *= 0.42;
          fq *= 2.1;
        }
        h /= 1.7;
        h = Math.min(1, Math.max(0, (h - 0.28) / 0.5));
        h = flat ? Math.min(h, 0.6 + 0.07 * ns(a * 14 + seed)) * 1.4 : h;
        const t = j / rows;
        const y = hmax * h * Math.pow(t, 1.25) * (1 - 0.05 * ns(a * 60 + j * 0.7));
        const r = R + (1 - t) * -hmax * 1.5 * (0.7 + 0.7 * ns(a * 52 + j * 0.16 + seed));
        pos.push(ax + Math.cos(a) * r, y - 1, Math.sin(a) * r);
      }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i;
        ix.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
      }
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    const m = new T.Mesh(g, hm);
    hm.side = T.DoubleSide;
    m.frustumCulled = false;
    G.add(m);
  };
  ridge(700, 1050, 95, false, 3, -2.6, 2.6);
  ridge(800, 1500, 250, true, 41, -2.2, 2.2);
  ridge(900, 2050, 430, true, 77, -1.9, 1.9);
  return { group: G, ground: gm, lamps: [glow, cool, rd, win] };
}
