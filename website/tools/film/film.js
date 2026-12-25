// The hero film's camera, light and frame renderer: each frame is many small renders averaged, which gives
// soft light, depth of field and motion blur. render.mjs runs it. No real truck maker or place is shown.
import * as T from 'three';
import { U, NOISE, SKY, keyed } from './lib.js';
import { makeTruck } from './truck.js';
import { makeWorld } from './world.js';
const smooth = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
// p, truckX  (metres along the road)
const drive = keyed([
  [0, 0],
  [0.1, 0.0],
  [0.2, 7],
  [0.32, 48],
  [0.45, 128],
  [0.58, 226],
  [0.72, 362],
  [0.86, 470],
  [1, 560],
]);
// p, camera xyz from the truck's nose, look xyz from the nose, fov, aperture
const CAM = {
  wide: keyed([
    [0, 7.4, 1.05, -6.4, -0.4, 2.1, 2.1, 34, 0.05],
    [0.1, 7.9, 1.15, -4.8, -0.3, 2.05, 1.5, 34, 0.05],
    [0.2, 9.0, 1.35, 2.6, -1.6, 2.0, 0.3, 33, 0.045],
    [0.31, 5.5, 1.6, 14.5, -6.0, 2.7, -0.2, 36, 0.03],
    [0.46, -6.0, 2.0, 21.5, -7.4, 3.9, 0, 36, 0.02],
    [0.58, -13.0, 3.0, 20.0, -6.5, 3.8, 0, 36, 0.02],
    [0.72, -31.0, 6.2, 10.5, 6.0, 3.6, 0.5, 36, 0.02],
    [0.84, -50.0, 15.5, 7.0, 14, 5.6, 1.4, 36, 0.0],
    [0.92, -60.0, 22.0, 6.0, 26, 16, 1.6, 37, 0.0],
    [1, -66.0, 27.0, 5.0, 26, 54, 1.6, 38, 0.0],
  ]),
  road: keyed([
    [0, -33, 6.4, 11.5, 9.0, 10.5, 1.0, 42, 0.0],
    [1, -33, 6.4, 11.5, 9.0, 10.5, 1.0, 42, 0.0],
  ]),
  tall: keyed([
    [0, 8.6, 1.0, -5.4, -0.6, 3.0, 0.5, 46, 0.05],
    [0.1, 8.8, 1.1, -4.2, -0.6, 3.0, 0.3, 46, 0.05],
    [0.2, 10.0, 1.35, 2.4, -1.2, 2.9, 0.2, 46, 0.045],
    [0.31, 9.5, 1.7, 13.0, -5.0, 4.0, -0.2, 50, 0.03],
    [0.46, 9.0, 2.4, 21.5, -6.4, 6.0, 0, 52, 0.02],
    [0.58, -20.0, 3.4, 18.0, -7.4, 5.6, 0, 52, 0.02],
    [0.72, -32.0, 6.2, 8.5, -4.0, 6.0, 0.3, 50, 0.02],
    [0.84, -40.0, 12.5, 4.0, 20, 9.5, 0.6, 50, 0.0],
    [0.93, -46.0, 18.0, 3.0, 34, 28, 1.0, 50, 0.0],
    [1, -50.0, 21.0, 2.0, 30, 60, 1.0, 50, 0.0],
  ]),
};
// p, zenith rgb, horizon rgb, sun rgb, sun intensity, sky fill, fog, cloud, night, exposure, sun elevation deg
const LIGHT = keyed([
  [0, 0.01, 0.022, 0.056, 0.055, 0.085, 0.145, 0.3, 0.13, 0.06, 0.0, 0.55, 0.0042, 0.55, 1.0, 1.36, -1],
  [0.2, 0.014, 0.03, 0.074, 0.19, 0.14, 0.17, 0.85, 0.32, 0.1, 0.1, 0.8, 0.0042, 0.6, 1.0, 1.28, 0.5],
  [0.32, 0.05, 0.085, 0.17, 0.7, 0.33, 0.2, 3.0, 1.0, 0.26, 3.4, 1.35, 0.0036, 0.65, 0.7, 1.12, 3.5],
  [0.42, 0.1, 0.18, 0.34, 1.05, 0.56, 0.33, 5.0, 2.0, 0.62, 8.0, 1.8, 0.0028, 0.62, 0.25, 1.0, 7],
  [0.54, 0.14, 0.26, 0.48, 1.2, 0.72, 0.42, 5.0, 2.4, 0.9, 9.5, 2.0, 0.0022, 0.6, 0.05, 0.94, 9.5],
  [0.68, 0.15, 0.3, 0.56, 1.25, 0.8, 0.48, 4.8, 2.6, 1.15, 9.0, 2.1, 0.0018, 0.55, 0.0, 0.86, 11],
  [0.82, 0.19, 0.4, 0.74, 1.08, 0.9, 0.7, 3.8, 2.6, 1.4, 9.5, 2.2, 0.00085, 0.55, 0.0, 0.82, 17],
  [0.92, 0.38, 0.6, 0.86, 1.15, 1.04, 0.9, 2.6, 2.2, 1.6, 8.0, 2.3, 0.001, 0.4, 0.0, 0.9, 21],
  [1, 1.25, 1.25, 1.2, 1.4, 1.36, 1.28, 1.2, 1.1, 0.95, 5.0, 2.4, 0.002, 0.0, 0.0, 1.2, 24],
]);
const AZ = keyed([
  [0, 0.5],
  [0.3, 0.95],
  [0.52, 0.95],
  [0.69, -0.42],
  [1, -0.42],
]);
export async function setup(W, H, view) {
  const R = new T.WebGLRenderer({
    antialias: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  R.setPixelRatio(1);
  R.setSize(W, H);
  document.body.appendChild(R.domElement);
  R.toneMapping = T.NoToneMapping;
  R.outputColorSpace = T.LinearSRGBColorSpace;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.BasicShadowMap;
  R.shadowMap.autoUpdate = true;
  await document.fonts.load('600 200px Geist');
  const c = document.createElement('canvas');
  c.width = 4096;
  c.height = 900;
  const x = c.getContext('2d');
  x.fillStyle = '#dedad0';
  x.fillRect(0, 0, 4096, 900);
  for (let i = 0; i < 240; i++) {
    x.fillStyle = `rgba(70,60,48,${Math.random() * 0.05})`;
    const X = Math.random() * 4096;
    x.fillRect(X, 0, 2 + Math.random() * 7, 900);
  }
  const gd = x.createLinearGradient(0, 0, 0, 900);
  gd.addColorStop(0, 'rgba(60,54,44,.10)');
  gd.addColorStop(0.3, 'rgba(0,0,0,0)');
  gd.addColorStop(1, 'rgba(50,44,36,.22)');
  x.fillStyle = gd;
  x.fillRect(0, 0, 4096, 900);
  const sx = 1 / (11.95 / 4096),
    sy = 900 / 2.59; // px per metre
  const mk = 1.05;
  const bx = 2.55 * sx,
    by = 0.77 * sy;
  x.fillStyle = '#ff6a0c';
  x.beginPath();
  x.roundRect(bx, by, mk * sx, mk * sy, [0.25 * sx]);
  x.fill();
  x.fillStyle = '#fff';
  for (const [a, w] of [
    [0.25, 0.55],
    [0.46, 0.4],
    [0.67, 0.55],
  ]) {
    x.beginPath();
    x.roundRect(bx + 0.24 * sx, by + a * sy, w * sx, 0.13 * sy, [0.06 * sx]);
    x.fill();
  }
  x.save();
  x.translate(bx + 1.4 * sx, by + 0.93 * sy);
  x.scale(1, sy / sx);
  x.fillStyle = '#1a1a17';
  x.font = `600 ${1.18 * sx}px Geist`;
  x.letterSpacing = -0.04 * sx + 'px';
  x.fillText('SmartFleet', 0, 0);
  x.restore();
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  const S = new T.Scene(),
    truck = makeTruck(tex),
    world = makeWorld();
  S.add(truck.group, world.group, world.ground);
  truck.group.position.z = -1.95;
  const TZ = -1.95;
  // sky
  const skyFS = `varying vec3 vD;uniform float eg;${SKY}${NOISE}
   void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);if(d.y>0.){vec2 q=d.xz/(d.y+.12);float n=fbm(q*vec2(.55,1.5)+3.7),n2=fbm(q*vec2(1.7,4.6)+n*1.6);float k=smoothstep(.46,.86,n*.62+n2*.42)*smoothstep(.01,.2,d.y);float s=max(dot(d,sunD),0.);vec3 cc=mix(hor*1.05,zen*1.9+hor*.35,smoothstep(0.,.6,d.y))+sunC*(.16*pow(s,3.)+.3*pow(s,14.));c=mix(c,cc,k*cloud);
    vec2 st=floor(d.xz/(d.y+.3)*420.);float r=h21(st);c+=night*step(.9975,r)*vec3(.5,.6,.8)*.35*smoothstep(.15,.6,d.y)*(1.-k);
    float disc=smoothstep(.99985,.99993,s);c+=sunC*disc*9.*(1.-night);}
    if(eg>.5&&d.y<0.)c=mix(hor*.35,vec3(.02),smoothstep(0.,-.35,d.y));
    if(eg>.5){float a=atan(d.z,d.x);float bars=smoothstep(.0,.02,.05-abs(d.y-.62))*step(.35,fract(a*2.6));c+=night*vec3(1.,.86,.66)*bars*5.;}
    gl_FragColor=vec4(c,1.);}`;
  const skyU = {
    zen: U.zen,
    hor: U.hor,
    sunC: U.sunC,
    sunD: U.sunD,
    fogD: U.fogD,
    cloud: U.cloud,
    night: U.night,
  };
  const skyM = (eg) =>
    new T.ShaderMaterial({
      uniforms: { ...skyU, eg: { value: eg } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 vD;void main(){vD=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
      fragmentShader: skyFS,
    });
  const sg = new T.SphereGeometry(4200, 48, 32),
    dome = new T.Mesh(sg, skyM(0));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  S.add(dome);
  const ES = new T.Scene();
  const ed = new T.Mesh(new T.SphereGeometry(50, 48, 32), skyM(1));
  ES.add(ed);
  const PM = new T.PMREMGenerator(R);
  let env = null;
  // lights
  const sun = new T.DirectionalLight('#fff', 1),
    fill = new T.DirectionalLight('#fff', 1);
  for (const l of [sun, fill]) {
    l.castShadow = true;
    l.shadow.mapSize.set(l === sun ? 2048 : 1536, l === sun ? 2048 : 1536);
    const s = l.shadow.camera;
    const e = l === sun ? 30 : 19;
    s.left = -e;
    s.right = e;
    s.top = e;
    s.bottom = -e;
    s.near = 1;
    s.far = 240;
    l.shadow.bias = -0.0006;
    l.shadow.normalBias = 0.035;
    S.add(l, l.target);
  }
  const hl = [-1, 1].map((s) => {
    const l = new T.SpotLight('#dbe6ff', 0, 110, 0.27, 1, 1.5);
    S.add(l, l.target);
    l.userData.s = s;
    return l;
  });
  const beamM = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { k: { value: 0 } },
    vertexShader:
      'varying vec3 vP;varying vec3 vN2;varying vec3 vV;varying vec3 vWp;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vWp=w.xyz;vN2=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:
      'uniform float k;varying vec3 vP;varying vec3 vN2;varying vec3 vV;varying vec3 vWp;void main(){float t=clamp(vP.x/26.,0.,1.);float nr=smoothstep(1.,7.,length(cameraPosition-vWp));float e=pow(abs(dot(normalize(vN2),normalize(vV))),2.2);gl_FragColor=vec4(vec3(.8,.9,1.)*k*e*nr*smoothstep(.02,.7,vWp.y)*pow(1.-t,3.)*.08,1.);}',
  });
  const cone = new T.CylinderGeometry(5.2, 0.1, 26, 48, 20, true);
  cone.rotateZ(-Math.PI / 2);
  cone.translate(13, 0, 0);
  cone.scale(1, 0.42, 1);
  const beams = [-1, 1].map((s) => {
    const m = new T.Mesh(cone, beamM);
    m.position.set(0.2, 0.82, s * 0.88);
    m.rotation.z = -0.03;
    truck.group.add(m);
    return m;
  });
  const yard = [
    [2, 7.5, -12, '#ffc98c', 230],
    [26, 11, -10, '#ffd2a0', 360],
    [-14, 9, 20, '#ffd9b0', 420],
    [60, 13, -10, '#ffd2a0', 420],
  ].map((a) => {
    const l = new T.PointLight(a[3], a[4], 70, 1.8);
    l.position.set(a[0], a[1], a[2]);
    l.userData.i = a[4];
    S.add(l);
    return l;
  });
  const rearL = new T.PointLight('#ff2010', 0, 9, 2);
  S.add(rearL);
  // targets
  const rt = (w, h, type = T.HalfFloatType, d = true) =>
    new T.WebGLRenderTarget(w, h, {
      type,
      depthBuffer: d,
      minFilter: T.LinearFilter,
      magFilter: T.LinearFilter,
      generateMipmaps: false,
    });
  const main = rt(W, H),
    refl = rt(W >> 1, H >> 1),
    acc = rt(W, H, T.FloatType, false),
    b = [4, 8, 16, 32].map((k) => [
      rt(Math.ceil(W / k), Math.ceil(H / k), T.HalfFloatType, false),
      rt(Math.ceil(W / k), Math.ceil(H / k), T.HalfFloatType, false),
    ]);
  U.refl.value = refl.texture;
  const qs = new T.Scene(),
    qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    qm = new T.Mesh(new T.PlaneGeometry(2, 2));
  qm.frustumCulled = false;
  qs.add(qm);
  const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const pass = (fs, u, o = {}) =>
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: VS,
      fragmentShader: 'varying vec2 v;' + fs,
      depthTest: false,
      depthWrite: false,
      ...o,
    });
  const add = pass(
    'uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(60.))*k,1.);}',
    { t: { value: null }, k: { value: 1 } },
    {
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
      blendEquation: T.AddEquation,
      transparent: true,
    },
  );
  const blur = pass(
    'uniform sampler2D t;uniform vec2 d;uniform float th;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-8;i<=8;i++){float g=exp(-float(i*i)/22.);vec3 s=texture2D(t,v+d*float(i)).rgb;if(th>0.)s=s*smoothstep(th,th*3.,max(s.r,max(s.g,s.b)));c+=s*g;w+=g;}gl_FragColor=vec4(c/w,1.);}',
    { t: { value: null }, d: { value: new T.Vector2() }, th: { value: 0 } },
  );
  const out = pass(
    `uniform sampler2D t,b0,b1,b2,b3;uniform float ex,sd,vg;${NOISE}
   vec3 aces(vec3 x){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
   void main(){vec2 c=v-.5;vec3 s;s.r=texture2D(t,.5+c*1.0008).r;s.g=texture2D(t,v).g;s.b=texture2D(t,.5+c*.9992).b;
    s+=texture2D(b0,v).rgb*.10+texture2D(b1,v).rgb*.10+texture2D(b2,v).rgb*.09+texture2D(b3,v).rgb*.08;s*=ex*mix(1.,1.-smoothstep(.25,.95,length(c*vec2(1.05,1.2)))*.62,vg);
    vec3 o=aces(s*1.18);float l=dot(o,vec3(.2126,.7152,.0722));o=mix(vec3(l),o,1.14);o=mix(o,o*vec3(.94,1.,1.09),(1.-smoothstep(0.,.35,l))*.55);
    o=pow(o,vec3(1./2.2));o+=(h21(gl_FragCoord.xy+sd)-.5)*.014;gl_FragColor=vec4(o,1.);}`,
    {
      t: { value: acc.texture },
      b0: { value: b[0][0].texture },
      b1: { value: b[1][0].texture },
      b2: { value: b[2][0].texture },
      b3: { value: b[3][0].texture },
      ex: { value: 1 },
      sd: { value: 0 },
      vg: { value: 1 },
    },
  );
  const quad = (m, to) => {
    qm.material = m;
    R.setRenderTarget(to);
    R.render(qs, qc);
  };
  const cam = new T.PerspectiveCamera(35, W / H, 0.2, 6000),
    vc = new T.PerspectiveCamera();
  const hal = (i, b) => {
    let f = 1,
      r = 0;
    while (i > 0) {
      f /= b;
      r += f * (i % b);
      i = Math.floor(i / b);
    }
    return r;
  };
  const V = new T.Vector3(),
    pos = new T.Vector3(),
    look = new T.Vector3(),
    rt3 = new T.Vector3(),
    up3 = new T.Vector3();
  const bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function state(p) {
    const L = LIGHT(p);
    U.zen.value.setRGB(L[0], L[1], L[2]);
    U.hor.value.setRGB(L[3], L[4], L[5]);
    U.sunC.value.setRGB(L[6], L[7], L[8]);
    U.fogD.value = L[11];
    U.cloud.value = L[12];
    U.night.value = L[13];
    const el = (L[15] * Math.PI) / 180,
      az = AZ(p)[0];
    U.sunD.value.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
    U.wet.value = 1 - smooth(0.5, 0.74, p);
    const on = smooth(0.035, 0.075, p),
      day = 1 - smooth(0.42, 0.62, p);
    truck.lamp.emissiveIntensity = 30 * on * (0.25 + 0.75 * day);
    truck.drl.emissiveIntensity = 2 + 16 * on * (0.35 + 0.65 * day);
    truck.amber.emissiveIntensity = 0.6 + 5 * day;
    truck.red.emissiveIntensity = 2 + 7 * day;
    beamM.uniforms.k.value = on * day;
    hl.forEach((l) => (l.intensity = 0));
    rearL.intensity = 6 * day;
    yard.forEach((l) => (l.intensity = l.userData.i * (1 - smooth(0.34, 0.52, p))));
    world.lamps.forEach(
      (m, i) => (m.emissiveIntensity = [30, 26, 30, 3.2][i] * (1 - smooth(0.4, 0.56, p) * 0.96)),
    );
    return L;
  }
  function geometry(p) {
    const X = drive(p)[0];
    truck.group.position.x = X;
    U.tx.value = X;
    const g = smooth(0.1, 0.2, p);
    truck.group.position.y = Math.sin(X * 0.7) * 0.004 * g;
    for (const w of truck.wheels) w.rotation.z = -X / 0.524;
    hl.forEach((l) => {
      const s = l.userData.s;
      l.position.set(X + 0.25, 0.85, TZ + s * 0.88);
      l.target.position.set(X + 40, -0.4, TZ + s * 1.6);
    });
    rearL.position.set(X - 16.1, 0.95, TZ);
    return X;
  }
  async function frame(p, N, shutter = 0.0022) {
    const L = state(p);
    if (env) env.dispose();
    env = PM.fromScene(ES, 0, 0.1, 100);
    S.environment = env.texture;
    S.environmentIntensity = 0.42 + 0.1 * L[10];
    out.uniforms.ex.value = L[14];
    out.uniforms.sd.value = p * 977;
    out.uniforms.vg.value = 1 - smooth(0.72, 0.95, p);
    R.setRenderTarget(acc);
    R.setClearColor(0, 0);
    R.clear();
    for (let i = 0; i < N; i++) {
      const t = Math.min(1, Math.max(0, p + ((i + 0.5) / N - 0.5) * shutter));
      const X = geometry(t),
        K = CAM[view](t);
      pos.set(X + K[0], K[1], TZ + K[2]);
      look.set(X + K[3], K[4], TZ + K[5]);
      cam.fov = K[6];
      cam.aspect = W / H;
      const fd = pos.distanceTo(V.set(X - 0.4, 1.8, TZ));
      cam.position.copy(pos);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      rt3.setFromMatrixColumn(cam.matrixWorld, 0);
      up3.setFromMatrixColumn(cam.matrixWorld, 1);
      const a = hal(i + 1, 5) * 6.2832,
        r = Math.sqrt(hal(i + 1, 7)) * K[7];
      const dir = look.clone().sub(pos).normalize();
      const fp = pos.clone().addScaledVector(dir, fd);
      cam.position.addScaledVector(rt3, Math.cos(a) * r).addScaledVector(up3, Math.sin(a) * r);
      cam.lookAt(fp);
      cam.setViewOffset(W, H, hal(i + 1, 2) - 0.5, hal(i + 1, 3) - 0.5, W, H);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      dome.position.copy(cam.position);
      // the sun as a disc, the sky as many small lights
      const cx = X - 7;
      const j = 0.018;
      V.copy(U.sunD.value);
      V.x += (hal(i + 1, 3) - 0.5) * j * 2;
      V.y += (hal(i + 1, 2) - 0.5) * j * 2;
      V.z += (hal(i + 1, 5) - 0.5) * j * 2;
      V.normalize();
      sun.position.set(cx + V.x * 110, V.y * 110, TZ + V.z * 110);
      sun.target.position.set(cx, 0, TZ);
      sun.color.copy(U.sunC.value).multiplyScalar(1 / Math.max(0.001, Math.max(L[6], L[7], L[8])));
      sun.intensity = L[9];
      const u = hal(i + 1, 2),
        q = hal(i + 1, 3) * 6.2832,
        y = Math.sqrt(1 - u * 0.94),
        s = Math.sqrt(1 - y * y);
      fill.position.set(cx + Math.cos(q) * s * 70, y * 70, TZ + Math.sin(q) * s * 70);
      fill.target.position.set(cx, 0, TZ);
      fill.color.copy(U.hor.value).lerp(U.zen.value, 0.45);
      fill.intensity = L[10] * 2.1;
      U.seed.value = i * 1.37 + p * 31;
      // mirror pass
      if (U.wet.value > 0.01) {
        vc.copy(cam);
        vc.clearViewOffset();
        const cp = cam.position;
        vc.position.set(cp.x, -cp.y, cp.z);
        const f = new T.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
        vc.up.set(0, -1, 0);
        vc.up.set(0, 1, 0).applyQuaternion(cam.quaternion);
        vc.up.y *= -1;
        vc.lookAt(cp.x + f.x * 10, -(cp.y + f.y * 10), cp.z + f.z * 10);
        vc.projectionMatrix.copy(cam.projectionMatrix);
        vc.updateMatrixWorld();
        U.tm.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
        world.ground.visible = false;
        beams.forEach((m) => (m.visible = false));
        R.setRenderTarget(refl);
        R.setClearColor(0, 1);
        R.clear();
        R.render(S, vc);
        world.ground.visible = true;
        beams.forEach((m) => (m.visible = true));
        R.shadowMap.autoUpdate = false;
      }
      R.setRenderTarget(main);
      R.setClearColor(0, 1);
      R.clear();
      R.render(S, cam);
      R.shadowMap.autoUpdate = true;
      add.uniforms.t.value = main.texture;
      add.uniforms.k.value = 1 / N;
      R.autoClear = false;
      quad(add, acc);
      R.autoClear = true;
      if (i % 6 === 5) R.getContext().flush();
    }
    let src = acc.texture;
    b.forEach(([a, c], k) => {
      const w = a.width,
        h = a.height;
      blur.uniforms.th.value = k === 0 ? 0.9 : 0;
      blur.uniforms.t.value = src;
      blur.uniforms.d.value.set(1 / w, 0);
      quad(blur, c);
      blur.uniforms.th.value = 0;
      blur.uniforms.t.value = c.texture;
      blur.uniforms.d.value.set(0, 1 / h);
      quad(blur, a);
      src = a.texture;
    });
    quad(out, null);
    return true;
  }
  return {
    frame,
    R,
    dbg() {
      const o = {
        cam: cam.matrixWorld.elements.map((v) => +v.toFixed(2)),
        proj: cam.projectionMatrix.elements.map((v) => +v.toFixed(3)),
        X: truck.group.position.x,
        L: LIGHT(0.46).map((v) => +v.toFixed(3)),
        calls: R.info.render,
        progs: R.info.programs.map(
          (p) => p.name + ':' + (p.diagnostics ? JSON.stringify(p.diagnostics).slice(0, 700) : 'ok'),
        ),
        gl: R.getContext().getError(),
      };
      for (const [n, t] of Object.entries({ main, acc, refl, b0: b[0][0], b3: b[3][0] })) {
        const h = t.texture.type === T.HalfFloatType,
          A = new (h ? Uint16Array : Float32Array)(t.width * t.height * 4);
        R.readRenderTargetPixels(t, 0, 0, t.width, t.height, A);
        let nan = 0,
          s = 0,
          first = null;
        const f = h ? T.DataUtils.fromHalfFloat : (v) => v;
        for (let i = 0; i < A.length; i += 4) {
          const v = f(A[i]) + f(A[i + 1]) + f(A[i + 2]);
          if (!isFinite(v)) {
            nan++;
            if (!first) first = [(i / 4) % t.width, Math.floor(i / 4 / t.width)];
          } else s += v;
        }
        o[n] = { nan, avg: s / (A.length / 4), first, n: A.length / 4 };
      }
      return o;
    },
  };
}
window.setup = setup;
