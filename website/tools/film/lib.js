import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const U = {
  zen: { value: new T.Color() },
  hor: { value: new T.Color() },
  sunC: { value: new T.Color() },
  sunD: { value: new T.Vector3(1, 0, 0) },
  fogD: { value: 0.004 },
  cloud: { value: 0.5 },
  night: { value: 1 },
  seed: { value: 0 },
  wet: { value: 1 },
  refl: { value: null },
  tm: { value: new T.Matrix4() },
  headP: { value: new T.Vector3() },
  head: { value: 0 },
  tx: { value: 0 },
};
export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
export const SKY = `uniform vec3 zen,hor,sunC,sunD;uniform float fogD,cloud,night;
vec3 skyBase(vec3 d){float h=max(d.y,0.);vec3 c=mix(hor,zen,1.-exp(-h*5.2));float s=max(dot(normalize(d),sunD),0.);
 c+=sunC*(.10*pow(s,5.)+.22*pow(s,38.)+.5*pow(s,420.));return c;}`;
T.ShaderChunk.fog_pars_vertex = `varying vec3 vFW;`;
T.ShaderChunk.fog_vertex = `vFW=(inverse(viewMatrix)*mvPosition).xyz;`;
T.ShaderChunk.fog_pars_fragment = `varying vec3 vFW;${SKY}`;
T.ShaderChunk.fog_fragment = `{vec3 fv=vFW-cameraPosition;float fd=length(fv);float hh=exp(-max(vFW.y,0.)*.0042);float ff=1.-exp(-pow(fd*fogD,1.25)*hh);vec3 fdir=normalize(fv);fdir.y=max(fdir.y,.015);gl_FragColor.rgb=mix(gl_FragColor.rgb,skyBase(fdir),clamp(ff,0.,1.));}`;
export function mat(p, patch) {
  const k = p.physical ? T.MeshPhysicalMaterial : T.MeshStandardMaterial;
  delete p.physical;
  const m = new k(p);
  m.fog = true;
  m.onBeforeCompile = (s) => {
    s.defines = { ...s.defines };
    for (const n of ['zen', 'hor', 'sunC', 'sunD', 'fogD', 'cloud', 'night']) s.uniforms[n] = U[n];
    s.vertexShader = '#define USE_FOG\n' + s.vertexShader;
    s.fragmentShader = '#define USE_FOG\n' + s.fragmentShader;
    if (patch) patch(s);
  };
  m.customProgramCacheKey = () => (patch ? patch.toString() : 'm');
  return m;
}
export class Bag {
  constructor() {
    this.m = new Map();
  }
  add(material, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const n of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    const M = new T.Matrix4().compose(
      new T.Vector3(x, y, z),
      new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
      s || new T.Vector3(1, 1, 1),
    );
    g.applyMatrix4(M);
    if (!this.m.has(material)) this.m.set(material, []);
    this.m.get(material).push(g);
    return this;
  }
  build(cast = true) {
    const G = new T.Group();
    for (const [m, l] of this.m) {
      const me = new T.Mesh(mergeGeometries(l), m);
      me.castShadow = cast;
      me.receiveShadow = true;
      G.add(me);
    }
    return G;
  }
}
export const keyed = (ks) => {
  // [[p, v...],...] -> smooth hermite
  const n = ks[0].length - 1;
  return (p) => {
    let i = 0;
    while (i < ks.length - 2 && p > ks[i + 1][0]) i++;
    const a = ks[i],
      b = ks[i + 1],
      h = b[0] - a[0];
    const t = Math.min(1, Math.max(0, (p - a[0]) / h));
    const out = [];
    for (let k = 1; k <= n; k++) {
      const sl = (b[k] - a[k]) / h;
      const pa = ks[i - 1],
        nb = ks[i + 2];
      const tan = (s1, s2, h1, h2) =>
        s1 * s2 <= 0 ? 0 : (3 * (h1 + h2)) / ((2 * h2 + h1) / s1 + (h2 + 2 * h1) / s2);
      const m0 = pa ? tan((a[k] - pa[k]) / (a[0] - pa[0]), sl, a[0] - pa[0], h) : 0,
        m1 = nb ? tan(sl, (nb[k] - b[k]) / (nb[0] - b[0]), h, nb[0] - b[0]) : 0;
      const t2 = t * t,
        t3 = t2 * t;
      out.push(
        (2 * t3 - 3 * t2 + 1) * a[k] +
          (t3 - 2 * t2 + t) * h * m0 +
          (-2 * t3 + 3 * t2) * b[k] +
          (t3 - t2) * h * m1,
      );
    }
    return out;
  };
};
