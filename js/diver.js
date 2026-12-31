// 選手。骨と重みのついた人体を、sim.jsの体の形に合わせて動かす
import * as T from '../vendor/three.module.min.js';
import { clamp } from './sim.js';
const R = Math.PI / 180, V = (a) => new T.Vector3(a[0], a[1], a[2]), Z = new T.Vector3(0, 0, 1), X = new T.Vector3(1, 0, 0);

const SKIN_V = `attribute vec4 aBone;attribute vec4 aW;uniform vec4 uD[48];varying vec3 vRest;varying float vHair;
vec4 gQ,gT;
void bones(){ivec4 b=ivec4(aBone+.5)*2;vec4 q=uD[b.x],s;gQ=q*aW.x;gT=uD[b.x+1]*aW.x;
s=uD[b.y];float k=dot(q,s)<0.?-aW.y:aW.y;gQ+=s*k;gT+=uD[b.y+1]*k;s=uD[b.z];k=dot(q,s)<0.?-aW.z:aW.z;gQ+=s*k;gT+=uD[b.z+1]*k;s=uD[b.w];k=dot(q,s)<0.?-aW.w:aW.w;gQ+=s*k;gT+=uD[b.w+1]*k;float l=1./length(gQ);gQ*=l;gT*=l;}
vec3 rot(vec3 v){return v+2.*cross(gQ.xyz,cross(gQ.xyz,v)+gQ.w*v);}
vec3 pos(vec3 v){return rot(v)+2.*(gQ.w*gT.xyz-gT.w*gQ.xyz+cross(gQ.xyz,gT.xyz));}`;

export async function loadDiver(url, get) {
  const [m, bin] = await Promise.all([get(url + 'diver.json', 'json'), get(url + 'diver.bin', 'arrayBuffer')]);
  const at = (k, A) => new A(bin, m.sections[k][0], m.sections[k][1] / A.BYTES_PER_ELEMENT), g = new T.BufferGeometry();
  const q = at('position', Uint16Array), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 65535 * m.size + m.lo[i % 3];
  const c8 = at('color', Uint8Array), c = new Float32Array(c8.length); for (let i = 0; i < c.length; i++) c[i] = i % 4 === 3 ? c8[i] / 255 : (c8[i] / 255) ** 2.2;
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(at('normal', Int8Array), 3, true)); g.setAttribute('color', new T.BufferAttribute(c, 4));
  g.setAttribute('aBone', new T.BufferAttribute(at('bone', Uint8Array), 4)); g.setAttribute('aW', new T.BufferAttribute(at('weight', Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(at('index', Uint16Array), 1));

  const data = Array.from({ length: 48 }, () => new T.Vector4()), uD = { value: data }, uWet = { value: 0 }, uUnder = { value: 0 };
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: 0, envMapIntensity: .9 });
  mat.onBeforeCompile = s => {
    s.uniforms.uD = uD; s.uniforms.uWet = uWet;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_V).replace('#include <beginnormal_vertex>', 'bones();vec3 objectNormal=rot(normal);').replace('#include <begin_vertex>', 'vec3 transformed=pos(position);vRest=position;vHair=color.a;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest;varying float vHair;uniform float uWet;float gSuit,gHair;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
// 競技用の水着の範囲。体を伸ばして立った時の位置で決める
float suit(vec3 p){float z=abs(p.z);float leg=p.y-(${m.crotch.toFixed(3)}+max(0.,z-.02)*1.05);float front=step(0.,p.x);
float neck=mix(1.215+z*.5+smoothstep(.05,.1,z)*.12,1.255-z*.2+smoothstep(.045,.075,z)*.16,front);float arm=.150-smoothstep(1.17,1.29,p.y)*.052-z;
float strap=min(min(.021-abs(z-.083),p.y-1.2),1.375-p.y);return min(leg,max(min(neck-p.y,arm),strap));}`)
      .replace('#include <color_fragment>', `diffuseColor.rgb*=vColor.rgb;
float w=fwidth(vRest.y)+.0006;gSuit=smoothstep(-w,w,suit(vRest))*step(vHair,.3);
float grain=n3(vRest*38.)*.5+n3(vRest*150.)*.5;diffuseColor.rgb*=.93+.14*grain;
vec3 cl=mix(vec3(.46,.018,.022),vec3(.012,.026,.085),smoothstep(.0,.004,abs(vRest.z)-.082+.05*smoothstep(.9,1.15,vRest.y)));
float pipe=1.-smoothstep(.003,.0045,abs(abs(vRest.z)-.082+.05*smoothstep(.9,1.15,vRest.y)));cl=mix(cl,vec3(.75),pipe*.85);
diffuseColor.rgb=mix(diffuseColor.rgb,cl,gSuit);
gHair=smoothstep(.42,.58,vHair+(n3(vRest*vec3(90.,240.,240.))-.5)*.16);
float st=n3(vec3(atan(vRest.y-1.6,vRest.z)*26.,vRest.x*9.,1.));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.009,.006,.005),vec3(.05,.03,.02),st*st),gHair);
float edge=smoothstep(.0,.007,abs(suit(vRest)));diffuseColor.rgb*=mix(1.,.72+.28*edge,1.-gHair);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(mix(.5,.17,uWet),.4,gSuit)+.12*(n3(vRest*60.)-.5),.34,gHair);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
float ndv=saturate(dot(geometryNormal,geometryViewDir));reflectedLight.indirectDiffuse+=(1.-gHair)*(1.-gSuit)*diffuseColor.rgb*vec3(.20,.065,.035)*(.3+pow(1.-ndv,2.));`);
  };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = s => { s.uniforms.uD = uD; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_V).replace('#include <begin_vertex>', 'bones();vec3 transformed=pos(position);'); };
  const mesh = new T.Mesh(g, mat); mesh.customDepthMaterial = depth; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;

  // 骨を置く
  const id = Object.fromEntries(m.bones.map((b, i) => [b, i])), P = m.pivots.map(V), rot = m.bones.map(() => new T.Quaternion()), at3 = P.map(p => p.clone());
  const hipY = P[id.thigh_l].y, hipX = P[id.thigh_l].x;
  const d0 = {}; for (const s of ['_l', '_r']) for (const [a, b] of [['upperarm', 'lowerarm'], ['lowerarm', 'hand'], ['thigh', 'calf'], ['calf', 'foot'], ['foot', 'ball']]) { const v = P[id[b + s]].clone().sub(P[id[a + s]]); const l = v.length(); if (a === 'thigh' || a === 'calf') v.x = 0; d0[a + s] = [v.normalize(), l]; }
  const tip = V(m.tips.finger); for (const s of ['_l', '_r']) { const v = tip.clone(); if (s === '_r') v.z *= -1; d0['hand' + s] = [v.sub(P[id['hand' + s]]).normalize(), .17]; }
  const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), lean = (q, a) => q.setFromAxisAngle(Z, -a * R);
  const put = (b, par) => { const i = id[b], j = id[par]; at3[i].copy(P[i]).sub(P[j]).applyQuaternion(rot[j]).add(at3[j]); };
  // 体の軸の傾きaを土台に、骨を目標の向きへ最短で回す
  const aim = (b, a, dx, dy, z) => { lean(q1, a); const s = clamp(z, -.95, .95), c = Math.sqrt(1 - s * s), l = Math.hypot(dx, dy) || 1; v1.set(dx / l * c, dy / l * c, s).applyQuaternion(q2.copy(q1).invert()); rot[id[b]].setFromUnitVectors(d0[b][0], v1).premultiply(q1); };
  mesh.update = (sk, pose, angle, x, y, join, wet) => {
    mesh.position.set(x, y, 0); mesh.rotation.z = -angle * R; uWet.value = wet;
    const c = pose.curl, over = clamp((pose.arm - 95) / 80, 0, 1) * (pose.elbow > -40 ? 1 : 0), tk = clamp((pose.knee - 20) / 110, 0, 1), dir = n => [sk[n].b[0] - sk[n].a[0], sk[n].b[1] - sk[n].a[1]];
    const pv = -pose.hip * .16; lean(rot[id.pelvis], pv + c * .1); v1.set(P[0].x - hipX, P[0].y - hipY, 0).applyQuaternion(rot[0]); at3[0].set(sk.thigh.a[0], sk.thigh.a[1], 0).add(v1);
    lean(rot[id.spine_01], c * .3 + pv * .6); put('spine_01', 'pelvis'); lean(rot[id.spine_02], c * .65 + pv * .2); put('spine_02', 'spine_01'); lean(rot[id.spine_03], c); put('spine_03', 'spine_02');
    lean(rot[id.neck_01], c + pose.neck * .5); put('neck_01', 'spine_03'); lean(rot[id.head], c + pose.neck); put('head', 'neck_01');
    for (const s of ['_l', '_r']) {
      const g = s === '_l' ? -1 : 1, zz = b => at3[id[b + s]].z * g, side = (b, to) => (to - zz(b)) / d0[b + s][1] * g;
      q1.setFromAxisAngle(X, g * over * 30 * R); rot[id['clavicle' + s]].copy(rot[id.spine_03]).multiply(q1); put('clavicle' + s, 'spine_03'); put('upperarm' + s, 'clavicle' + s);
      const open = 1 - join, e = tk * (1 - over), elbow = .185 + over * (-.065 + .1 * open) + e * .03, wrist = .2 + over * (-.165 + .17 * open) - e * .07;
      aim('upperarm' + s, c, ...dir('uarm'), side('upperarm', elbow)); put('lowerarm' + s, 'upperarm' + s);
      aim('lowerarm' + s, c, ...dir('farm'), side('lowerarm', wrist)); put('hand' + s, 'lowerarm' + s);
      aim('hand' + s, c, ...dir('hand'), over * open * .15 * g - e * .5 * g);
      if (join * over > 0) { q1.setFromAxisAngle(X, -g * 82 * R * join * over); rot[id['hand' + s]].premultiply(q1); }   // 手首を返し、手のひらを水面へ平らに向ける
      put('fing' + s, 'hand' + s); rot[id['fing' + s]].copy(rot[id['hand' + s]]);
      const st = pose.foot > 40 ? 1 : 0, kz = .062 + tk * .045, az = .05 + tk * .03;
      put('thigh' + s, 'pelvis'); aim('thigh' + s, pv, ...dir('thigh'), side('thigh', kz)); put('calf' + s, 'thigh' + s); aim('calf' + s, 0, ...dir('shin'), side('calf', az)); put('foot' + s, 'calf' + s);
      aim('foot' + s, 0, ...dir('foot'), g * .06); put('ball' + s, 'foot' + s); rot[id['ball' + s]].copy(rot[id['foot' + s]]); if (!st) { q1.setFromAxisAngle(Z, -22 * R); rot[id['ball' + s]].multiply(q1); }
    }
    for (let i = 0; i < P.length; i++) { const q = rot[i], t = v2.copy(P[i]).applyQuaternion(q).negate().add(at3[i]); data[i * 2].set(q.x, q.y, q.z, q.w); data[i * 2 + 1].set(.5 * (t.x * q.w + t.y * q.z - t.z * q.y), .5 * (-t.x * q.z + t.y * q.w + t.z * q.x), .5 * (t.x * q.y - t.y * q.x + t.z * q.w), -.5 * (t.x * q.x + t.y * q.y + t.z * q.z)); }
  };
  return mesh;
}
