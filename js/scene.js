// 見た目。軽くするため、影や後処理は使わず、動かない物は1つの形にまとめて描く
import * as T from '../vendor/three.module.min.js';
import { LEN, turn, clamp } from './sim.js';

const col = c => new T.Color(c);
const SKY = '#d9eef2';

// 色付きの形をまとめて1つにする
function merge(list) {
  const pos = [], nor = [], color = [];
  for (const [geo, c, m] of list) {
    const g = geo.index ? geo.toNonIndexed() : geo; if (m) g.applyMatrix4(m);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    if (g.attributes.color) color.push(...g.attributes.color.array);
    else { const k = col(c); for (let i = 0; i < g.attributes.position.count; i++) color.push(k.r, k.g, k.b); }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  return g;
}
const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z);
const box = (x0, x1, y0, y1, z0, z1, c) => [new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), c, at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)];

function hallTexture(max) {
  const W = 1024, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  // 画像の上端が高さ22m、下端が0m。横は26m分
  const Y = m => H * (1 - m / 22), fill = (s, x, y, w, h) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
  fill('#c3dfe6', 0, 0, W, H);
  let gr = g.createLinearGradient(0, Y(19), 0, Y(6.5)); gr.addColorStop(0, '#9fd0ea'); gr.addColorStop(.6, '#d7eff6'); gr.addColorStop(1, '#fdf6e6');
  g.fillStyle = gr; g.fillRect(0, Y(19), W, Y(6.5) - Y(19));
  // 窓の外の木立
  g.fillStyle = '#a9cfc4'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(i * 42 + 10, Y(6.5), 34, 20 + (i * 37 % 26), 0, 0, 7); g.fill(); }
  for (let i = 0; i < 8; i++) fill('#f4fafa', i * 128 - 4, Y(19), 8, Y(6.5) - Y(19));
  for (const m of [19, 14.8, 10.6, 6.5]) fill('#f4fafa', 0, Y(m) - 4, W, 8);
  fill('#e9f3f3', 0, 0, W, Y(19)); for (let i = 0; i < 4; i++) fill('#cfe2e6', i * 256 + 40, 0, 26, Y(19));
  // 観客席
  fill('#e4eef0', 0, Y(6.3), W, Y(5.6) - Y(6.3)); fill('#2f7fa6', 0, Y(5.6), W, Y(1.7) - Y(5.6));
  const shirt = ['#f6f3ea', '#e9b84e', '#d9604a', '#9cc7d8', '#48627c', '#f0d9c9', '#7bb39a'], skin = ['#f0c9a4', '#c98f62', '#8a5a3c', '#e8b68c', '#5d3b28'];
  for (let r = 0; r < 6; r++) {
    const y = Y(5.35 - r * .62), s = 11.5 + r * .9; fill('#256a8d', 0, y + s * 1.15, W, 3);
    for (let i = 0; i < 46; i++) {
      const x = (i + (r % 2) / 2) * W / 46;
      const k = Math.sin(x * 12.9 + r * 78) * 43758.5, q = k - Math.floor(k); if (q < .16) continue;
      g.fillStyle = shirt[Math.floor(q * 97) % 7]; g.beginPath(); g.ellipse(x + 8, y + s * .95, s * .62, s * .75, 0, 0, 7); g.fill();
      g.fillStyle = skin[Math.floor(q * 71) % 5]; g.beginPath(); g.arc(x + 8, y, s * .4, 0, 7); g.fill();
    }
  }
  fill('#f7fbfb', 0, Y(1.7), W, Y(1.1) - Y(1.7)); fill('#dfeaec', 0, Y(1.1), W, H - Y(1.1));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.x = 4; t.anisotropy = Math.min(4, max); return t;
}

// 断面が丸い手足。輪郭は [位置0-1, 太さ] の並び。suitより手前（位置が小さい側）は水着の色
function limb(len, prof, base, suit = -1, suitCol = '#e2402b', flat = 1) {
  const pts = [new T.Vector2(.0001, 0)]; for (const [k, r] of prof) pts.push(new T.Vector2(r, k * len)); pts.push(new T.Vector2(.0001, len));
  const g = new T.LatheGeometry(pts, 10); g.scale(flat, 1, 1);
  const a = col(base), b = col(suitCol), c = []; const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = p.getY(i) / len <= suit + 1e-4 ? b : a; c.push(k.r, k.g, k.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
}
const SKIN = '#d99a6c', HAIR = '#2b1d1a';

function makeDiver() {
  const root = new T.Group(), mat = new T.MeshLambertMaterial({ vertexColors: true }), parts = {};
  const G = {
    low: limb(LEN.low + .05, [[-.42, .06], [-.22, .125], [.05, .15], [.35, .138], [1, .112]], SKIN, 2, undefined, .72),
    up: limb(LEN.up + .03, [[-.1, .1], [.1, .114], [.5, .14], [.82, .135], [.96, .085], [1.08, .05]], SKIN, .83, undefined, .74),
    thigh: limb(LEN.thigh, [[-.1, .06], [0, .088], [.25, .09], [.6, .07], [.95, .052], [1.04, .03]], SKIN, .01),
    shin: limb(LEN.shin, [[-.06, .035], [0, .05], [.25, .058], [.6, .042], [.95, .03], [1.03, .02]], SKIN),
    foot: limb(LEN.foot, [[-.12, .02], [0, .034], [.45, .034], [.85, .026], [1, .012]], SKIN),
    uarm: limb(LEN.uarm, [[-.12, .03], [0, .05], [.3, .044], [.95, .033], [1.04, .02]], SKIN),
    farm: limb(LEN.farm, [[-.05, .02], [0, .034], [.25, .036], [.95, .022]], SKIN),
  };
  // 頭：髪とおだんごが、回っている時の向きの目印になる
  const h = LEN.head, up = (geo, x, y, z) => at(x, y, z);
  G.head = merge([
    [new T.CylinderGeometry(.045, .05, .12, 8), SKIN, up(0, 0, .04, 0)],
    [new T.SphereGeometry(.1, 12, 10).scale(.95, 1.15, .84), SKIN, up(0, .015, h * .72, 0)],
    [new T.SphereGeometry(.108, 12, 8).scale(1, 1.1, .92), HAIR, up(0, -.022, h * .72 + .022, 0)],
    [new T.SphereGeometry(.045, 8, 6), HAIR, up(0, -.09, h * .72 + .1, 0)],
    [new T.SphereGeometry(.02, 6, 4), SKIN, up(0, .11, h * .68, 0)],
  ]);
  const add = (n, z) => { const m = new T.Mesh(G[n], mat); m.userData = { n, z }; root.add(m); (parts[n] ||= []).push(m); };
  add('low', 0); add('up', 0); add('head', 0);
  for (const s of [-1, 1]) { add('thigh', s * .078); add('shin', s * .07); add('foot', s * .065); add('uarm', s * .165); add('farm', s * .165); }
  const palm = new T.BoxGeometry(.035, .15, .085).translate(0, .08, 0), pm = new T.MeshLambertMaterial({ color: SKIN });
  const hands = [-1, 1].map(s => { const m = new T.Mesh(palm, pm); m.userData.s = s; root.add(m); return m; });
  const V = new T.Vector3(), W = new T.Vector3(), Yax = new T.Vector3(0, 1, 0);
  root.update = (sk, angle, x, y, join, overhead) => {
    root.position.set(x, y, 0); root.rotation.z = -angle * Math.PI / 180;
    const put = (m, a, za, b, zb) => { V.set(a[0], a[1], za); W.set(b[0], b[1], zb).sub(V).normalize(); m.position.copy(V); m.quaternion.setFromUnitVectors(Yax, W); };
    // 手を合わせるまでは、腕が少し開いている
    const open = overhead * (1 - join), wz = .165 * (1 - overhead) + overhead * .035 + open * .2;
    for (const n in parts) for (const m of parts[n]) {
      const z = m.userData.z, s = Math.sign(z), g = sk[n];
      if (n === 'uarm') put(m, g.a, z, g.b, s * (.165 + wz) / 2);
      else if (n === 'farm') put(m, g.a, s * (.165 + wz) / 2, g.b, s * wz);
      else if (!z) { if (Math.abs(g.b[0] - g.a[0]) + Math.abs(g.b[1] - g.a[1]) > 0) { m.position.set(g.a[0], g.a[1], 0); m.quaternion.setFromAxisAngle(V.set(0, 0, 1), -Math.atan2(g.b[0] - g.a[0], g.b[1] - g.a[1])); } }
      else put(m, g.a, z, g.b, z);
    }
    for (const m of hands) {
      const s = m.userData.s, g = sk.hand; m.position.set(g.a[0], g.a[1], s * wz);
      m.quaternion.setFromAxisAngle(V.set(0, 0, 1), -Math.atan2(g.b[0] - g.a[0], g.b[1] - g.a[1]) + join * overhead * 1.35 * s);
      if (join > 0) { m.position.x += (g.b[0] - g.a[0]) * .7 * join; m.position.y += (g.b[1] - g.a[1]) * .7 * join; }
    }
  };
  return root;
}

const POINT_FRAG = `varying float vA;uniform vec3 uC;void main(){vec2 p=gl_PointCoord-.5;float d=dot(p,p)*4.;if(d>1.)discard;gl_FragColor=vec4(mix(uC,vec3(1.),1.-d*.8),vA*(1.-d*d));\n#include <colorspace_fragment>\n}`;

export function createScene(canvas, { mobile }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  const scene = new T.Scene(); scene.background = col(SKY);
  const cam = new T.PerspectiveCamera(50, 1, .3, 60);
  scene.add(new T.HemisphereLight('#ffffff', '#8fc3da', 2.1)); const sun = new T.DirectionalLight('#fff3dc', 2.0); sun.position.set(4, 6, 7); scene.add(sun);

  // 会場
  const wall = new T.Mesh(new T.PlaneGeometry(104, 22), new T.MeshBasicMaterial({ map: hallTexture(renderer.capabilities.getMaxAnisotropy()) })); wall.position.set(0, 11, -17); scene.add(wall);
  const W = '#f3f7f7', S = '#cfdde0', R = '#e2402b', B = '#2b89b5', solid = [];
  solid.push(box(-4.6, -3.2, -.1, 14, -1.1, .1, '#e6eeef'), box(-4.61, -3.19, 0, 14, .1, .16, '#d5e2e5'));
  for (const [y, x] of [[10, 0], [7.5, -1.5], [5, -1.1], [3, -1.8]]) {
    solid.push(box(-5, x, y - .22, y, -1.1, 1, W), box(-5, x, y - .3, y - .22, -1, .9, S), box(-3, x + .01, y, y + .03, -.9, .8, B), box(x - .02, x + .02, y - .22, y + .03, -1.1, 1, R));
    for (const z of [-1.05]) { solid.push(box(-5, x - .9, y + .95, y + 1, z - .025, z + .025, '#ffffff'), box(-5, x - .9, y + .5, y + .54, z - .02, z + .02, '#ffffff')); for (let px = -4.8; px <= x - .9; px += .95) solid.push(box(px - .02, px + .02, y, y + 1, z - .02, z + .02, '#ffffff')); }
  }
  solid.push(box(-52, -3, -.6, .12, -17, .9, '#dbe8ea'), box(-52, 52, -.6, .12, -17, -8, '#e6eff0'), box(-3.05, 52, -.02, .2, -8.05, -7.8, W), box(-3.2, -2.95, -.02, .2, -8, .9, W));
  for (let x = -40; x < 45; x += 3) solid.push(box(x, x + 1.5, .12, .13, -8.7, -8.3, B));
  scene.add(new T.Mesh(merge(solid), new T.MeshLambertMaterial({ vertexColors: true })));

  // プールの中。手前は切り口になっていて、水の中が横から見える
  const pg = new T.PlaneGeometry(110, 6.5, 1, 6), pc = []; for (let i = 0; i < pg.attributes.position.count; i++) { const k = (pg.attributes.position.getY(i) + 3.25) / 6.5, c = col('#063f7d').lerp(col('#2aa5d0'), k ** 1.4); pc.push(c.r, c.g, c.b); }
  pg.setAttribute('color', new T.Float32BufferAttribute(pc, 3)); const pool = new T.Mesh(pg, new T.MeshBasicMaterial({ vertexColors: true })); pool.position.set(0, -3.27, -3); scene.add(pool);
  const cut = new T.Mesh(new T.PlaneGeometry(110, 6.5), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader: `varying vec3 vP;uniform float uT;void main(){float d=-vP.y;float r=sin((vP.x+d*.5)*2.3+uT*.5)*sin((vP.x-d*.35)*3.7-uT*.35);float ray=smoothstep(.1,1.,r)*exp(-d*.55)*.22;float edge=smoothstep(.05,.015,d);gl_FragColor=vec4(mix(vec3(.02,.33,.62),vec3(.85,.98,1.),clamp(ray*2.+edge,0.,1.)),.3+ray+edge*.65);\n#include <colorspace_fragment>\n}` }));
  cut.position.set(0, -3.25, .9); cut.renderOrder = 3; scene.add(cut);
  const surf = new T.Mesh(new T.PlaneGeometry(110, 8.9).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uX: { value: 2 }, uR: { value: 0 }, uP: { value: 0 }, uK: { value: 1 } },
    vertexShader: 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    // uR=輪の大きさ、uP=濃さ、uK=輪の数（1つなら、しぶきが消えた時）
    fragmentShader: `varying vec3 vP;uniform float uT,uX,uR,uP,uK;void main(){vec2 p=vP.xz;float w=sin(p.x*1.7+uT*.8+sin(p.y*2.1))*sin(p.y*3.3-uT*.6+sin(p.x*1.1));float g=smoothstep(.55,.95,w);float far=clamp((.9-p.y)/8.9,0.,1.);vec3 c=mix(vec3(.04,.42,.68),vec3(.42,.78,.88),far*.85+.1);c=mix(c,vec3(.93,.99,1.),g*.4);float d=length(p-vec2(uX,0.));float ring=0.;for(int i=0;i<4;i++){if(float(i)>=uK)break;float q=uR*(1.-float(i)*.26);float wd=.03+.02*uK;ring+=smoothstep(wd,0.,abs(d-q));}float foam=uK>1.5?smoothstep(uR*.8,0.,d)*(.6+.4*w):0.;c=mix(c,vec3(1.),clamp((ring+foam)*uP,0.,1.));gl_FragColor=vec4(c,.8+.2*clamp(ring*uP,0.,1.));\n#include <colorspace_fragment>\n}` }));
  surf.position.set(0, 0, -3.55); surf.renderOrder = 2; scene.add(surf);

  // しぶきと泡。粒の動きはすべて描画側で計算する
  const N = mobile ? 260 : 520, dir = new Float32Array(N * 3), seed = new Float32Array(N), start = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = .25 + Math.random() * .75, u = Math.random(); dir.set([Math.cos(a) * r, .3 + .7 * Math.sqrt(1 - u * u * .92), Math.sin(a) * r * .6], i * 3); seed[i] = Math.random(); }
  const mk = (vs, c, order) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(start, 3)); g.setAttribute('dir', new T.BufferAttribute(dir, 3)); g.setAttribute('seed', new T.BufferAttribute(seed, 1));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: -1 }, uV: { value: 1 }, uX: { value: 0 }, uS: { value: 1 }, uW: { value: .1 }, uD: { value: 2 }, uC: { value: col(c) } }, vertexShader: vs, fragmentShader: POINT_FRAG })); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  const drops = mk(`attribute vec3 dir;attribute float seed;varying float vA;uniform float uT,uV,uX,uS,uW;void main(){float t=uT-seed*.05;float v=uV*(.35+.65*seed);vec3 p=vec3(uX+dir.x*(uW+v*.34*t),dir.y*v*t-4.905*t*t,dir.z*(uW+v*.34*t));vA=(t>0.&&p.y>-.05)?.92:0.;vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=vA>0.?uS*(.05+.16*fract(seed*7.3)*(.4+uV*.12))/-q.z:0.;}`, '#cdeaf5', 4);
  const bubbles = mk(`attribute vec3 dir;attribute float seed;varying float vA;uniform float uT,uX,uS,uW,uD;void main(){float t=uT-seed*.25;float r=fract(seed*13.7);vec3 p=vec3(uX+dir.x*uW*(.5+t)+sin(t*5.+seed*40.)*.03,-uD*seed+(.25+r*.6)*max(t,0.),dir.z*uW);vA=(t>0.&&p.y<-.03)?.75*smoothstep(3.4,1.6,t):0.;vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=vA>0.?uS*(.018+.05*r*r)/-q.z:0.;}`, '#a9e2f2', 1);

  const diver = makeDiver(); scene.add(diver);
  let ratio = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2), w = 0, h = 0;
  const size = () => { w = innerWidth; h = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const s = h * ratio / (2 * Math.tan(cam.fov * Math.PI / 360)); drops.material.uniforms.uS.value = bubbles.material.uniforms.uS.value = s; };
  size(); addEventListener('resize', size);

  const eye = new T.Vector3(), look = new T.Vector3(), eyeTo = new T.Vector3(), lookTo = new T.Vector3(); let first = true, slow = 0, frames = 0;
  return {
    renderer, cam,
    // 重い端末では、自動で細かさを下げる
    measure(dt) { if (dt > .25) return; frames++; if (dt > .024) slow++; if (frames >= 60) { if (slow > 25 && ratio > 1) { ratio = Math.max(1, ratio * .8); size(); } frames = slow = 0; } },
    entry(x, res) {
      const u = surf.material.uniforms; u.uX.value = x; u.uK.value = res.clean ? 1 : res.cm < 100 ? 3 : 4; this.res = res;
      const d = drops.material.uniforms; d.uX.value = x; d.uV.value = res.clean ? 0 : Math.sqrt(2 * 9.81 * res.cm / 100); d.uW.value = .12 + Math.min(1, res.cm / 250) * .5;
      const b = bubbles.material.uniforms; b.uX.value = x + .1; b.uW.value = res.clean ? .09 : .2 + res.cm / 500; b.uD.value = res.clean ? 2.5 : 1.3;
    },
    // since=水に入ってからの時間（なければnull）
    draw(dt, time, d, mode, since) {
      const over = clamp((d.pose.arm - 100) / 70, 0, 1); diver.update(d.sk, d.angle, d.x, d.y, d.join, over);
      const wide = clamp((cam.aspect - .8) / .8, 0, 1);
      if (mode === 'title') { eyeTo.set(3.2 - wide * 1.2, 8.6 - wide, 16); lookTo.set(1.1 - wide * 1.1, 7.6 - wide * 1.6, 0); }
      else {
        const near = Math.sqrt((d.y - 1.6) ** 2 + .3), k = clamp((d.y - .5) / 5, 0, 1); // 水に近づくと、水の上と下が半分ずつ見える位置で止まる
        const y = since === null ? (d.y + 1.6 + near) / 2 : 1.45 - Math.min(1, since) * .5, cx = Math.max(.4, d.x * .9 + .15);
        eyeTo.set(cx + .5, y + .1, 6.6); lookTo.set(cx, y - .25 - 1.15 * (1 - k), 0);
      }
      if (first) { eye.copy(eyeTo); look.copy(lookTo); first = false; }
      else if (mode === 'title' || d.phase === 'ready') { const k = 1 - Math.exp(-dt * 3.2); eye.lerp(eyeTo, k); look.lerp(lookTo, k); this.gap = 1; }
      else { const k = 1 - Math.exp(-dt * 9 / Math.max(.02, this.gap)); this.gap = Math.max(0, this.gap - dt * 1.4); if (this.gap <= .02) { eye.copy(eyeTo); look.copy(lookTo); } else { eye.lerp(eyeTo, k); look.lerp(lookTo, k); } }
      cam.position.copy(eye); cam.lookAt(look);
      surf.material.uniforms.uT.value = cut.material.uniforms.uT.value = time;
      const u = surf.material.uniforms;
      if (since === null) { u.uP.value = 0; drops.visible = bubbles.visible = false; }
      else { const c = this.res.clean; u.uR.value = c ? .1 + .42 * (1 - Math.exp(-since * 1.6)) : .2 + since * 1.1; u.uP.value = clamp((c ? 2.4 - since : 3 - since) / 1.2, 0, 1); drops.visible = !c && since < 2.4; bubbles.visible = since < 3.7; drops.material.uniforms.uT.value = since; bubbles.material.uniforms.uT.value = since; }
      renderer.render(scene, cam);
    },
    // 途中で引っかからないように、すべてを1度描いておく
    warm(d) { drops.visible = bubbles.visible = true; diver.update(d.sk, 0, d.x, d.y, 0, 0); renderer.compile(scene, cam); renderer.render(scene, cam); drops.visible = bubbles.visible = false; },
    cut() { first = true; },
  };
}
export { turn };
