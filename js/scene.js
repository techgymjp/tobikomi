// 見た目。会場の光は前もって計算して画像に焼き込んである。毎回計算するのは、選手と水だけ
import * as T from '../vendor/three.module.min.js';
import { clamp } from './sim.js';
import { loadDiver, makeDiver } from './diver.js';

const END = '\n#include <colorspace_fragment>\n';
// 水と床で共通の計算。会場の映り込みは、反射した光の線が観客席側の板に当たる所の色を読む
const COMMON = `precision highp float;uniform sampler2D tPlate,tWater;uniform float uT;varying vec3 vP;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 plate(vec3 p,vec3 r,float b){if(r.z>-.02)return vec3(.012,.02,.03);float t=(-17.-p.z)/r.z;vec2 h=p.xy+r.xy*t;vec3 c=texture2D(tPlate,vec2(h.x/44.+.5,clamp(h.y/22.,.0,.995)),b).rgb;c+=c*c*c*2.;return mix(c,vec3(.014,.022,.03),smoothstep(22.,30.,h.y));}
vec3 ripple(vec2 p,float a){vec2 s=texture2D(tWater,p*.16+vec2(uT*.018,uT*.011)).rg+texture2D(tWater,p*.41+vec2(-uT*.03,uT*.021)).rg-1.;return normalize(vec3(s.x*a,1.,s.y*a));}`;
// プールの中：底と壁のタイル、光の網目、深さによる青さ
const POOL = `
vec3 pool(vec3 p,vec3 d,float extra){float tf=d.y<-.001?(-5.-p.y)/d.y:1e3,tb=d.z<-.001?(-8.-p.z)/d.z:1e3,tl=d.x<-.001?(-3.-p.x)/d.x:1e3;float t=min(tf,min(tb,tl));t=min(t,60.);vec3 h=p+d*t;
vec2 g=t==tf?h.xz:t==tb?h.xy:h.zy;float fw=max(fwidth(g.x),fwidth(g.y))*4.;vec2 q=abs(fract(g*4.)-.5);float line=smoothstep(.44-fw,.49,max(q.x,q.y))*clamp(1.-fw*1.4,0.,1.);
vec3 c=mix(vec3(.50,.74,.80),vec3(.30,.52,.60),line*.75);if(t==tf){float l=abs(fract(h.x/2.5+.1)-.5)*2.5;c=mix(c,vec3(.02,.06,.16),1.-smoothstep(.12,.12+fw*.1+.01,l));}
vec2 cu=t==tf?h.xz:h.xy*vec2(1.,.45)+h.z*.3;float ca=min(texture2D(tWater,cu*.30+vec2(uT*.020,-uT*.014)).b,texture2D(tWater,cu.yx*.25-vec2(uT*.017,uT*.02)).b);ca=pow(ca,1.67)*6.;c*=.50+(t==tf?.62:.34)*ca+.2*smoothstep(-5.,0.,h.y);
float L=t+extra;return c*exp(-L*vec3(.34,.080,.052))+vec3(.006,.105,.175)*(1.-exp(-L*.20));}`;
const WAVE = `uniform float uT;varying vec3 vP;float swell(vec2 p){return .011*sin(p.x*2.1+uT*1.3)+.007*sin(p.x*4.7-uT*1.9+p.y)+.004*sin(p.x*9.3+uT*2.7);}`;

// 本人の目線用。会場を箱と見なし、1枚の全方向の絵を内側に貼る
const ROOM = `uniform sampler2D tPano;vec3 room(vec3 p,vec3 d,float b){vec3 s=mix(vec3(-25.,.0,-27.),vec3(25.,18.5,14.),step(0.,d));vec3 t=(s-p)/(d+vec3(1e-5)*(step(0.,d)*2.-1.));vec3 h=p+d*min(t.x,min(t.y,t.z))-vec3(3.,6.,0.);h=normalize(h);vec3 c=textureLod(tPano,vec2(.5+atan(h.z,h.x)*.15915494,.5+asin(clamp(h.y,-1.,1.))*.31830989),b).rgb;return c+c*c*c*c*.8;}`;

export async function createScene(canvas, { mobile, base, progress, who = 'a' }) {
  let done = 0; const total = 12, tick = v => (progress(++done / total), v);
  const get = (u, kind) => fetch(u).then(r => { if (!r.ok) throw Error(u); return r[kind](); }).then(tick);
  const image = u => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(tick(i)); i.onerror = () => ng(Error(u)); i.src = base + u; });
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const aniso = Math.min(mobile ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const tex = (img, srgb = true, wrap = T.ClampToEdgeWrapping) => { const t = new T.Texture(img); if (srgb) t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = wrap; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  let asset; const [asset0, iPlate, iDeck, iBig, iRest, iWater, iEnv, setMeta, setBin] = await Promise.all([loadDiver(base, who, get, image, tex), ...['plate.jpg', 'deck.jpg', 'big.jpg', 'rest.jpg', 'water.jpg', 'env.png'].map(image), get(base + 'set.json', 'json'), get(base + 'set.bin', 'arrayBuffer')]);

  asset = asset0; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const tPlate = tex(iPlate); tPlate.wrapS = T.MirroredRepeatWrapping; const tDeck = tex(iDeck); tDeck.wrapS = T.MirroredRepeatWrapping; const tWater = tex(iWater, false, T.RepeatWrapping);
  const scene = new T.Scene(); scene.background = new T.Color('#070c12'); const cam = new T.PerspectiveCamera(50, 1, .3, 90);
  // 映り込み用の会場。灯りの強さを残すため、明るさを4乗根で詰めてある
  const ec = document.createElement('canvas'), ew = ec.width = iEnv.width, eh = ec.height = iEnv.height, ex = ec.getContext('2d'); ex.drawImage(iEnv, 0, 0); const ed = ex.getImageData(0, 0, ew, eh).data, half = new Uint16Array(ew * eh * 4);
  for (let y = 0; y < eh; y++) for (let x = 0; x < ew; x++) for (let c = 0; c < 4; c++) half[((eh - 1 - y) * ew + x) * 4 + c] = T.DataUtils.toHalfFloat(c === 3 ? 1 : (ed[(y * ew + x) * 4 + c] / 255) ** 4 * 24);
  const env = new T.DataTexture(half, ew, eh, T.RGBAFormat, T.HalfFloatType); env.mapping = T.EquirectangularReflectionMapping; env.magFilter = env.minFilter = T.LinearFilter; env.needsUpdate = true; const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromEquirectangular(env).texture; scene.environmentIntensity = .55; pm.dispose(); env.dispose();
  const key = new T.DirectionalLight('#fff1df', 2.3), sun = new T.Vector3(3.2, 9, 5.5), rim = new T.DirectionalLight('#b9d4ff', 1.5); rim.position.set(-4, 5, -9); scene.add(key, key.target, rim);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 1, far: 22 }); key.shadow.bias = -.0012; key.shadow.normalBias = .012; key.shadow.radius = 3;
  const uni = { uT: { value: 0 }, tPlate: { value: tPlate }, tWater: { value: tWater } };

  // 会場。落ちている間は、カメラが動くぶん背景が縦に流れる
  const uBlur = { value: 0 }, uSoft = { value: 0 };
  const wall = new T.Mesh(new T.PlaneGeometry(132, 22), new T.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: tPlate }, uBlur, uSoft }, vertexShader: 'varying vec2 v;void main(){v=vec2((uv.x-.5)*3.+.5,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform sampler2D t;uniform float uBlur,uSoft;void main(){vec3 c=vec3(0.);for(int i=0;i<5;i++){vec3 s=texture2D(t,v+vec2(0.,(float(i)-2.)*uBlur),uSoft).rgb;c+=s+s*s*s*s*.8;}gl_FragColor=vec4(c*.2,1.);' + END + '}' })); wall.position.set(0, 11, -17); wall.renderOrder = -3; scene.add(wall);
  for (const [k, img] of [['big', iBig], ['rest', iRest]]) {
    const m = setMeta[k], g = new T.BufferGeometry(); let o = m.at; g.setAttribute('position', new T.BufferAttribute(new Float32Array(setBin, o, m.n * 3), 3)); o += m.n * 12; g.setAttribute('uv', new T.BufferAttribute(new Float32Array(setBin, o, m.n * 2), 2)); o += m.n * 8; g.setIndex(new T.BufferAttribute(new Uint32Array(setBin, o, m.i), 1));
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: tex(img), toneMapped: false, side: T.DoubleSide })));
  }
  const shade = new T.Mesh(new T.PlaneGeometry(6, 2.6).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: .5 })); shade.position.set(-3, 10.006, 0); shade.receiveShadow = true; scene.add(shade);
  const vs = 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}';
  // ぬれた床
  const dg = []; for (const [x0, x1, z0, z1] of [[-66, -3, -17, 1.2], [-3, 66, -17, -8]]) dg.push(new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, .12, (z0 + z1) / 2));
  const dm = new T.ShaderMaterial({ uniforms: { ...uni, tDeck: { value: tDeck } }, vertexShader: vs, fragmentShader: COMMON + 'uniform sampler2D tDeck;void main(){vec3 v=normalize(vP-cameraPosition);vec3 c=texture2D(tDeck,vec2(vP.x/44.+.5,(1.-vP.z)/18.)).rgb*.82;float w=smoothstep(.42,.62,texture2D(tWater,vP.xz*.021,2.).r*.6+texture2D(tWater,vP.zx*.008,2.).g*.4);vec3 n=ripple(vP.xz*3.,.02+.03*(1.-w));float f=.03+.97*pow(1.-max(0.,dot(-v,n)),5.);gl_FragColor=vec4(mix(c*mix(1.,.9,w),plate(vP,reflect(v,n),mix(3.5,1.2,w)),min(.75,f*(.45+.75*w))),1.);' + END + '}' });
  const sideOnly = [wall], ownOnly = [];      // 横からの時だけ描く物と、本人の目線の時だけ描く物
  for (const g of dg) { const o = new T.Mesh(g, dm); scene.add(o); sideOnly.push(o); }
  const side = new T.Mesh(new T.PlaneGeometry(60, 6), new T.MeshBasicMaterial({ color: '#0b2233', toneMapped: false })); side.position.set(-33, -2.88, .9); scene.add(side); sideOnly.push(side);

  const lip = new T.MeshBasicMaterial({ color: '#8fb6c6', toneMapped: false }); for (const [w, x, z, r] of [[69, 31.5, -8, 0], [9.2, -3, -3.4, Math.PI / 2]]) { const m = new T.Mesh(new T.PlaneGeometry(w, .2), lip); m.position.set(x, .03, z); m.rotation.y = r; scene.add(m); sideOnly.push(m); }
  // 水面。uR=輪の大きさ、uP=強さ、uK=荒れ方（0なら、しぶきが消えた時の小さな輪が1つだけ）
  const su = { ...uni, uX: { value: 2 }, uR: { value: 0 }, uP: { value: 0 }, uK: { value: 0 }, uA: { value: 1 } };
  const surfFS = COMMON + POOL + `uniform float uX,uR,uP,uK,uA;void main(){vec3 v=normalize(vP-cameraPosition);vec2 rel=vP.xz-vec2(uX,0.);float d=length(rel);
float dist=length(vP-cameraPosition);vec3 n=ripple(vP.xz,.17/(1.+dist*.03)+uK*.35*uP*exp(-d*.5));float e=(d-uR)/(.035+uK*.35);float env=exp(-e*e)*uP+uK*uP*.8*smoothstep(uR,0.,d);float s=cos((d-uR)*mix(62.,15.,uK));n=normalize(n+vec3(rel.x,0.,rel.y)/max(d,.02)*s*env*(.55+.25*uK));
float f=.02+.98*pow(1.-max(0.,dot(-v,n)),5.);vec3 r=reflect(v,n);r.y=abs(r.y);vec3 c=mix(pool(vP,refract(v,n,.752),0.),plate(vP,r,clamp(.6+dist*.06,0.,2.6)),f);
c+=vec3(.75,.88,.95)*(1.-uK)*env*max(0.,s)*.8;
float lace=texture2D(tWater,rel*.33+n.xz*.05).b+texture2D(tWater,rel*.9+7.).b*.7;float foam=uK*uP*smoothstep(uR*1.05+.1,uR*.2,d);foam=smoothstep(1.05-foam*.85,1.35-foam*.5,lace+foam*.25);c=mix(c,vec3(.80,.90,.94),foam*.9);
gl_FragColor=vec4(c,uA*mix(.42,1.,clamp(f*1.6+foam,0.,1.))+step(.99,uA));` + END + '}';
  const surfVS = WAVE + 'void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vP.y+=swell(vP.xz)*smoothstep(-1.5,.9,vP.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}';
  const surf = new T.Mesh(new T.PlaneGeometry(69, 8.9, 260, 6).rotateX(-Math.PI / 2).translate(31.5, 0, -3.55), new T.ShaderMaterial({ uniforms: su, vertexShader: surfVS, fragmentShader: surfFS, depthWrite: false })); surf.renderOrder = -2; surf.frustumCulled = false; scene.add(surf); sideOnly.push(surf);
  // 水に沈んだ体の上に、同じ水の色を薄く重ねる（体の周りだけ）
  const surfTop = new T.Mesh(new T.PlaneGeometry(4.4, 3, 44, 6).rotateX(-Math.PI / 2).translate(0, 0, -.6), new T.ShaderMaterial({ uniforms: { ...su, uA: { value: .98 } }, vertexShader: surfVS, fragmentShader: surfFS, transparent: true, depthWrite: false })); surfTop.renderOrder = 2; scene.add(surfTop);
  // 手前の切り口から見る、水の中
  const cutVS = WAVE + 'void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vP.y+=swell(vec2(vP.x,.9))*step(-.02,vP.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}';
  const cutFS = COMMON + POOL + 'uniform float uA;void main(){vec3 v=normalize(vP-cameraPosition);vec3 b=ripple(vP.xy*.5,.014);vec3 c=pool(vP,normalize(v+vec3(b.x,b.z,0.)),0.);float d=max(0.,-vP.y);float ray=texture2D(tWater,vec2(vP.x*.10+d*.03,uT*.012),2.5).b*texture2D(tWater,vec2(vP.x*.23+d*.06,.4-uT*.017),2.).b;c+=vec3(.30,.55,.62)*ray*exp(-d*.5)*.5;c*=mix(1.12,.62,smoothstep(0.,4.6,d));float m=exp(-d*70.);c=mix(c,vec3(.72,.88,.93),m*.75);gl_FragColor=vec4(c,uA+m*step(uA,.99));' + END + '}';
  const cut = new T.Mesh(new T.PlaneGeometry(69, 6.5, 260, 1).translate(31.5, -3.25, .9), new T.ShaderMaterial({ uniforms: { ...uni, uA: { value: 1 } }, vertexShader: cutVS, fragmentShader: cutFS, depthWrite: false })); cut.renderOrder = -2; cut.frustumCulled = false; scene.add(cut); sideOnly.push(cut);
  const cutTop = new T.Mesh(new T.PlaneGeometry(4.4, 5, 44, 1).translate(0, -2.5, .9), new T.ShaderMaterial({ uniforms: { ...uni, uA: { value: .34 } }, vertexShader: cutVS, fragmentShader: cutFS, transparent: true, depthWrite: false })); cutTop.renderOrder = 3; scene.add(cutTop);

  // しぶき：細かい粒、霧、破れる水の幕。動きはすべて描画側で計算する
  const splashSet = z0 => {
  const pu = { uTs: { value: -1 }, uV: { value: 1 }, uX: { value: 0 }, uS: { value: 1 }, uW: { value: .1 }, uD: { value: 2 }, uZ: { value: z0 }, tWater: { value: tWater } };
  const points = (N, vsrc, fsrc, order) => { const dir = new Float32Array(N * 3), seed = new Float32Array(N); for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()); dir.set([Math.cos(a) * r, Math.random(), Math.sin(a) * r], i * 3); seed[i] = Math.random(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('dir', new T.BufferAttribute(dir, 3)); g.setAttribute('seed', new T.BufferAttribute(seed, 1));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: pu, vertexShader: 'attribute vec3 dir;attribute float seed;varying float vA,vS;uniform float uTs,uV,uX,uS,uW,uD,uZ;void main(){vS=seed;vec3 p;float z=0.;' + vsrc + 'p.z+=uZ;vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=vA>0.?max(1.3,uS*z/-q.z):0.;}', fragmentShader: 'varying float vA,vS;uniform sampler2D tWater;void main(){vec2 p=gl_PointCoord-.5;float d=dot(p,p)*4.;if(d>1.)discard;' + fsrc + END + '}' })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m); return m; };
  const drops = points(mobile ? 1500 : 3200, 'float t=uTs-seed*.09;float f=fract(seed*17.3);float h=.25+.75*pow(dir.y,.6);float out_=length(dir.xz);float v=uV*h*(1.12-.35*out_);vec2 o=dir.xz*(uW*.6+uV*(.07+.24*f*f)*t*(1.-.12*t));p=vec3(uX+o.x,v*t-4.905*t*t,o.y);z=.009+.030*pow(fract(seed*7.7),4.);vA=(t>0.&&p.y>-.03)?.9:0.;', 'gl_FragColor=vec4(mix(vec3(.70,.84,.91),vec3(.98,.99,1.),smoothstep(.8,.1,length(p-vec2(-.06,-.12))*2.)),vA*(1.-d)*(.75+.25*vS));', 5);
  const mist = points(mobile ? 54 : 96, 'float t=uTs-seed*.06;float v=uV*(.2+.62*dir.y);p=vec3(uX+dir.x*(uW*.8+uV*.2*t),v*t-3.6*t*t+.05,dir.z*(uW*.8+uV*.2*t));z=(.16+.30*fract(seed*5.1))*(.35+uV*.13)*(1.+t*1.5);vA=(t>0.&&p.y>-.1)?.62*smoothstep(1.35,.15,t):0.;', 'vec2 g=gl_PointCoord;float n=texture2D(tWater,g*.2+vS*9.).r*.6+texture2D(tWater,g*.5+vS*5.).g*.45+texture2D(tWater,g*1.1+vS*3.).r*.2;gl_FragColor=vec4(mix(vec3(.60,.76,.84),vec3(.96,.98,1.),smoothstep(.45,.8,n)),vA*.85*pow(1.-d,1.3)*smoothstep(.36,.9,n));', 4);
  const bubbles = points(mobile ? 320 : 700, 'float t=uTs-seed*.2;float r=fract(seed*13.7);float w=uW*(.4+.8*min(t,1.5));p=vec3(uX+dir.x*w+sin(t*6.+seed*40.)*.012,-uD*dir.y+(.12+r*.5)*max(t,0.),dir.z*w);z=.006+.022*r*r*r;vA=(t>0.&&p.y<-.02)?.8*smoothstep(3.6,1.,t):0.;', 'float rim=smoothstep(.25,.85,d);gl_FragColor=vec4(mix(vec3(.35,.68,.80),vec3(.93,.99,1.),max(rim,smoothstep(.2,.0,length(p-vec2(-.13,-.16))))),vA*(.35+.65*rim)*(1.-smoothstep(.85,1.,d)));', 1);
  const cloud = points(mobile ? 26 : 44, 'float t=uTs-seed*.12;p=vec3(uX+dir.x*uW*(.6+t*.5),-uD*.62*dir.y*min(1.,t*4.)+.22*max(t,0.),dir.z*uW*.7);z=uW*(.55+.8*fract(seed*5.1))*(.7+t*.5);vA=(t>0.&&p.y<-.05)?.42*smoothstep(1.9,.2,t):0.;', 'float n=texture2D(tWater,gl_PointCoord*.4+vS*9.).b+texture2D(tWater,gl_PointCoord*1.1+vS*5.).b*.8;gl_FragColor=vec4(vec3(.70,.88,.93),vA*(1.-d)*smoothstep(.15,.9,n));', 1);
  const sheet = new T.Mesh(new T.PlaneGeometry(1, 1, 72, 14), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: pu,
    vertexShader: 'varying vec2 v;varying float vH;uniform float uTs,uV,uX,uW,uZ;void main(){v=uv;float a=uv.x*6.28318,u=uv.y,t=max(uTs,0.);float jag=.72+.16*sin(a*5.+1.)+.12*sin(a*11.+2.)+.1*sin(a*23.);float vy=uV*.62*jag*u;float y=max(-.02,vy*t-4.905*t*t*(.35+.65*u));float r=uW*(.75+.35*u)+uV*.17*t*(.35+u*.9);vH=y;vec4 q=viewMatrix*vec4(uX+cos(a)*r,y,sin(a)*r*.9+uZ,1.);gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec2 v;varying float vH;uniform float uTs,uV;uniform sampler2D tWater;void main(){float n=texture2D(tWater,vec2(v.x*2.,v.y*.3-uTs*.2)).r*.7+texture2D(tWater,vec2(v.x*6.,v.y*.6-uTs*.35)).g*.6+texture2D(tWater,vec2(v.x*13.,v.y*1.3)).r*.3-.25;float k=v.y*.75+uTs*1.15;float a=smoothstep(k*.8,k*.8+.35,n+.28)*smoothstep(.0,.05,vH+.03)*smoothstep(1.,.86,v.y);gl_FragColor=vec4(mix(vec3(.42,.66,.77),vec3(.93,.97,1.),smoothstep(.2,.9,n)),a*.5);' + END + '}' })); sheet.frustumCulled = false; sheet.renderOrder = 4; sheet.visible = false; scene.add(sheet);
  const up = [drops, mist, sheet], under = [bubbles, cloud]; let res = null;
  return { pu, all: [...up, ...under], hit(x, r) { res = r; const big = clamp(r.cm / 250, .08, 1); pu.uX.value = x; pu.uV.value = r.clean ? 0 : Math.sqrt(2 * 9.81 * r.cm / 100); pu.uW.value = r.clean ? .1 : .16 + big * .42; pu.uD.value = r.clean ? 2.4 : 1.1 + big * .5; },
    show(t) { const on = t !== null && res; for (const o of up) o.visible = !!on && !res.clean && t < 2.2; bubbles.visible = !!on && t < 3.8; cloud.visible = !!on && t < 2.2; if (on) pu.uTs.value = t; } };
  };
  const sp = splashSet(0); let sp2 = null;

  let diver = makeDiver(asset, tWater), ghost = null; scene.add(diver, diver.mirror);
  const drop = m => { if (!m) return; scene.remove(m, m.mirror); m.material.dispose(); m.customDepthMaterial.dispose(); m.mirror.material.dispose(); };
  // 本人の目線の会場と、全面の水面。初めて使う時に読み込む
  let own = false, ownReady = null;
  const loadOwn = () => ownReady ??= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('pano')); i.src = base + 'pano.jpg'; }).then(i => {
    const tPano = tex(i); tPano.wrapS = T.RepeatWrapping; const u = { ...su, tPano: { value: tPano } };
    const box = new T.Mesh(new T.BoxGeometry(50, 18.5, 41).translate(0, 9.25, -6.5), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: u, vertexShader: vs, fragmentShader: 'precision highp float;varying vec3 vP;' + ROOM + 'void main(){gl_FragColor=vec4(room(cameraPosition,normalize(vP-cameraPosition),0.),1.);' + END + '}' })); box.renderOrder = -4;
    const full = new T.Mesh(new T.PlaneGeometry(28, 19, 90, 60).rotateX(-Math.PI / 2).translate(11, 0, 1.5), new T.ShaderMaterial({ uniforms: u, vertexShader: surfVS, fragmentShader: surfFS.replace('void main()', ROOM + 'void main()').replace('plate(vP,r,', 'room(vP,r,'), depthWrite: false })); full.renderOrder = -2;
    for (const o of [box, full]) { o.visible = false; o.frustumCulled = false; scene.add(o); ownOnly.push(o); }
    for (const o of ownOnly) o.visible = true; renderer.compile(scene, cam); for (const o of ownOnly) o.visible = false;
  }).catch(e => { ownReady = null; throw e; });
  const e1 = new T.Vector3(), f1 = new T.Vector3(), u1 = new T.Vector3(), r1 = new T.Vector3(), mat4 = new T.Matrix4(), qTo = new T.Quaternion(), q0 = new T.Quaternion(); let pitch = 48, calmView = false, ownFirst = true;
  const setOwn = on => { if (own === on) return; own = on; for (const o of sideOnly) o.visible = !on; for (const o of ownOnly) o.visible = on; if (!on) diver.hide(0); cam.near = on ? .04 : .3; cam.fov = on ? 84 : 50; cam.updateProjectionMatrix(); sizeS(); first = ownFirst = true; };
  let ratio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2), w = 0, h = 0;
  const sizeS = () => { for (const q of [sp, sp2]) if (q) q.pu.uS.value = h * ratio / (2 * Math.tan(cam.fov * Math.PI / 360)); };
  const size = () => { w = innerWidth; h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); sizeS(); };
  size(); addEventListener('resize', size);

  const eye = new T.Vector3(), look = new T.Vector3(), eyeTo = new T.Vector3(), lookTo = new T.Vector3(); let first = true, slow = 0, frames = 0, camY = 0, res = null, gap = 1, wet = 0, shadows = true;
  return {
    // 重い端末では、自動で細かさを下げる
    measure(dt) { if (dt > .25) return; frames++; if (dt > .024) slow++; if (frames >= 60) { if (slow > 25) { if (ratio > 1) ratio = Math.max(1, ratio * .8); else if (mobile) { ratio = .75; key.castShadow = shadows = false; } size(); } frames = slow = 0; } },
    entry(x, r) { res = r; su.uX.value = x; su.uK.value = r.clean ? 0 : Math.min(1, .35 + clamp(r.cm / 250, .08, 1)); sp.hit(x, r); },
    entry2(x, r) { sp2?.hit(x, r); },
    cam, scene, renderer, loadOwn, calm(v) { calmView = v; },
    async setDiver(id) { const a = await loadDiver(base, id, get, image, tex), old = asset; drop(diver); drop(ghost); ghost = null; asset = a; diver = makeDiver(a, tWater); scene.add(diver, diver.mirror); old.g.dispose(); old.skin.dispose(); old.body.dispose(); renderer.compile(scene, cam); },
    pair(on) { if (on && !ghost) { ghost = makeDiver(asset, tWater); scene.add(ghost, ghost.mirror); if (!sp2) { sp2 = splashSet(-.95); sizeS(); } } if (ghost) ghost.visible = ghost.mirror.visible = !!on; if (!on) sp2?.show(null); },
    // since=水に入ってからの時間（なければnull）
    draw(dt, time, d, mode, since, { eyes = false, g = null, since2 = null } = {}) {
      if (d.phase === 'ready') wet = 0; else if (d.phase === 'water') wet = 1;
      const calm = q => q.phase === 'ready' && !q.kind.arm ? 1 - q.crouch : 0;
      diver.update(d.sk, d.pose, d.face, d.x, d.y, d.join, wet, time, calm(d), { face: d.face_, palm: d.palm }); diver.mirror.visible = d.y < 5 && d.y > -.9;
      if (ghost && g) { ghost.visible = true; ghost.update(g.sk, g.pose, g.face, g.x, g.y, g.join, g.phase === 'water' ? 1 : 0, time + 2, calm(g), { face: g.face_, palm: g.palm, z: -.95 }); ghost.mirror.visible = g.y < 5 && g.y > -.9; } else if (ghost) ghost.visible = ghost.mirror.visible = false;
      setOwn(eyes && mode === 'play' && since === null && ownOnly.length > 0);
      key.target.position.set(d.x, d.y, 0); key.position.copy(key.target.position).add(sun);
      const wide = clamp((cam.aspect - .8) / .8, 0, 1);
      if (mode === 'title') { eyeTo.set(3.2 - wide * 1.2, 8.6 - wide, 16); lookTo.set(1.1 - wide * 1.1, 7.6 - wide * 1.6, 0); }
      else {
        const near = Math.sqrt((d.y - 1.6) ** 2 + .3), k = clamp((d.y - .5) / 5, 0, 1); // 水に近づくと、水の上と下が半分ずつ見える位置で止まる
        const y = since === null ? (d.y + 1.6 + near) / 2 : 1.45 - Math.min(1, since) * .5, cx = Math.max(.4, d.x * .9 + .15);
        eyeTo.set(cx + .5, y + .1, 5.7); lookTo.set(cx, y - .25 - 1.15 * (1 - k), 0);
      }
      if (first) { eye.copy(eyeTo); look.copy(lookTo); camY = eye.y; first = false; }
      else if (mode === 'title' || d.phase === 'ready') { const k = 1 - Math.exp(-dt * 3.2); eye.lerp(eyeTo, k); look.lerp(lookTo, k); gap = 1; }
      else { const k = 1 - Math.exp(-dt * 9 / Math.max(.02, gap)); gap = Math.max(0, gap - dt * 1.4); if (gap <= .02) { eye.copy(eyeTo); look.copy(lookTo); } else { eye.lerp(eyeTo, k); look.lerp(lookTo, k); } }
      uBlur.value += (clamp(Math.abs(eye.y - camY) / Math.max(dt, .008) * .0011 / 4, 0, .0022) - uBlur.value) * .5; camY = eye.y; if (calmView) uBlur.value = 0;
      cam.position.copy(eye); cam.lookAt(look);
      if (own) {
        // 台では足元と水を見下ろし、丸まる間は前を、開いたら頭の先の水面を見る
        const to = d.phase === 'ready' ? (d.kind.arm ? 20 : 26 + d.crouch * 8) : d.phase === 'push' ? 18 : d.wantTuck ? -6 : d.openAt !== undefined ? -58 : 8;
        if (ownFirst) pitch = to; pitch += (to - pitch) * (1 - Math.exp(-dt * 9)); diver.look(e1, f1, u1); r1.crossVectors(f1, u1); f1.applyAxisAngle(r1, -pitch * Math.PI / 180); u1.crossVectors(r1, f1);
        mat4.lookAt(r1.set(0, 0, 0), f1, u1); qTo.setFromRotationMatrix(mat4); if (ownFirst) q0.copy(qTo); else q0.slerp(qTo, calmView ? 1 - Math.exp(-dt * 16) : 1); ownFirst = false;
        cam.position.copy(e1); cam.quaternion.copy(q0); diver.hide(.17);
      }
      uni.uT.value = time; surfTop.position.x = cutTop.position.x = d.x;
      surfTop.visible = cutTop.visible = d.y < 1.3 && !own; shade.visible = d.y > 9; key.castShadow = shadows && (mode !== 'title' || !mobile);
      sp.show(since); sp2?.show(since2);
      if (since === null) su.uP.value = 0;
      else { const c = res.clean; su.uR.value = c ? .09 + .5 * (1 - Math.exp(-since * 1.5)) : sp.pu.uW.value + since * .95; su.uP.value = clamp((c ? 2.6 - since : 3.4 - since) / (c ? 1.6 : 2.4), 0, 1); }
      renderer.render(scene, cam);
    },
    // 今の画面を切り取る。描いた直後に呼ぶ
    grab(out, W, H) { const c = renderer.domElement, k = Math.max(W / c.width, H / c.height), w1 = W / k, h1 = H / k; out.drawImage(c, (c.width - w1) / 2, (c.height - h1) / 2, w1, h1, 0, 0, W, H); },
    // 途中で引っかからないように、すべてを1度描いておく
    warm(d) { const all = [...sp.all, diver.mirror, surfTop, cutTop]; for (const s of all) s.visible = true; diver.update(d.sk, d.pose, 0, d.x, d.y, 0, 0); cam.position.set(1, 1.5, 7); cam.lookAt(1, 0, 0); renderer.compile(scene, cam); renderer.render(scene, cam);
      // いちばん重い場面を何度か描いて速さを測り、遅い端末では最初から軽くする
      if (mobile) { const gl = renderer.getContext(), px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); wait(); const t = performance.now(); for (let i = 0; i < 6; i++) { renderer.render(scene, cam); wait(); } const ms = (performance.now() - t) / 6; if (ms > 10) ratio = Math.min(ratio, 1); if (ms > 20) { ratio = Math.min(ratio, .8); shadows = false; } size(); }
      for (const s of all) s.visible = false; },
    cut() { first = true; },
  };
}
