// 選手。骨と重みのついた人体を、sim.jsの体の形に合わせて動かす
import * as T from '../vendor/three.module.min.js';
import { clamp } from './sim.js';
const R = Math.PI / 180, V = (a) => new T.Vector3(a[0], a[1], a[2]), Z = new T.Vector3(0, 0, 1), X = new T.Vector3(1, 0, 0);

const SKIN_V = `attribute vec4 aBone;attribute vec4 aW;uniform vec4 uD[48];varying float vHair;
vec4 gQ,gT;
void bones(){ivec4 b=ivec4(aBone+.5)*2;vec4 q=uD[b.x],s;gQ=q*aW.x;gT=uD[b.x+1]*aW.x;
s=uD[b.y];float k=dot(q,s)<0.?-aW.y:aW.y;gQ+=s*k;gT+=uD[b.y+1]*k;s=uD[b.z];k=dot(q,s)<0.?-aW.z:aW.z;gQ+=s*k;gT+=uD[b.z+1]*k;s=uD[b.w];k=dot(q,s)<0.?-aW.w:aW.w;gQ+=s*k;gT+=uD[b.w+1]*k;float l=1./length(gQ);gQ*=l;gT*=l;}
vec3 rot(vec3 v){return v+2.*cross(gQ.xyz,cross(gQ.xyz,v)+gQ.w*v);}
vec3 pos(vec3 v){return rot(v)+2.*(gQ.w*gT.xyz-gT.w*gQ.xyz+cross(gQ.xyz,gT.xyz));}`;

// 1人分のデータを読む。who=a〜d
export async function loadDiver(url, who, get, image, tex) {
  const t = who === 'a' ? '' : '-' + who, [m, bin, iSkin, iBody] = await Promise.all([get(`${url}diver${t}.json?3`, 'json'), get(`${url}diver${t}.bin?3`, 'arrayBuffer'), image(`skin${t}.jpg?3`), image(`body${t}.jpg?3`)]);
  const at = (k, A) => new A(bin, m.sections[k][0], m.sections[k][1] / A.BYTES_PER_ELEMENT), g = new T.BufferGeometry();
  const q = at('position', Uint16Array), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 65535 * m.size + m.lo[i % 3];
  const c8 = at('color', Uint8Array), c = new Float32Array(c8.length); for (let i = 0; i < c.length; i++) c[i] = i % 4 === 3 ? c8[i] / 255 : (c8[i] / 255) ** 2.2;
  g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(at('normal', Int8Array), 3, true)); g.setAttribute('color', new T.BufferAttribute(c, 4));
  g.setAttribute('uv', new T.BufferAttribute(at('uv', Uint16Array), 2, true)); g.setAttribute('aBone', new T.BufferAttribute(at('bone', Uint8Array), 4)); g.setAttribute('aW', new T.BufferAttribute(at('weight', Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(at('index', Uint16Array), 1));
  // 表情で動く点。0=まばたき 1=笑顔 2=残念。変わった時だけ点を置き直す
  const at3 = at('faceAt', Uint16Array), mv = at('face', Int8Array), k = m.faceSize / 127, now = [0, 0, 0], P = g.attributes.position; P.setUsage(T.DynamicDrawUsage);
  const home = new Float32Array(at3.length * 3); at3.forEach((v, i) => home.set(p.subarray(v * 3, v * 3 + 3), i * 3)); const lo = Math.min(...at3), hi = Math.max(...at3);
  const face = w => {
    if (w.every((v, i) => Math.abs(v - now[i]) < .004)) return; now.splice(0, 3, ...w); const [a, b, c] = w.map(v => v * k);
    for (let i = 0, j = 0; i < at3.length; i++, j += 9) { const q = at3[i] * 3; for (let n = 0; n < 3; n++) p[q + n] = home[i * 3 + n] + mv[j + n] * a + mv[j + 3 + n] * b + mv[j + 6 + n] * c; }
    P.clearUpdateRanges(); P.addUpdateRange(lo * 3, (hi - lo + 1) * 3); P.needsUpdate = true;
  };
  return { face, m, g, skin: tex(iSkin, true, T.RepeatWrapping), body: tex(iBody, false, T.RepeatWrapping) };
}
// 読んだデータから、動かせる1体を作る。二人同時の時は2体作る
export function makeDiver({ m, g, skin, body }, water) {
  const tex = { skin, body, water };

  const data = Array.from({ length: 48 }, () => new T.Vector4()), uD = { value: data }, uWet = { value: 0 }, uEye = { value: new T.Vector4(0, 0, 0, 0) };
  const mat = new T.MeshStandardMaterial({ vertexColors: true, map: tex.skin, bumpMap: tex.body, bumpScale: .55, roughnessMap: tex.body, roughness: 1, metalness: 0 });
  const uT = { value: 0 }, tWater = { value: tex.water };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uD, uWet, uT, tWater, uEye });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_V + 'varying vec3 vW3;').replace('#include <beginnormal_vertex>', 'bones();vec3 objectNormal=rot(normal);').replace('#include <begin_vertex>', 'vec3 transformed=pos(position);vHair=color.a;vW3=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHair;varying vec3 vW3;uniform float uWet,uT;uniform vec4 uEye;uniform sampler2D tWater;float gSkin,gAO,gSub,gHair;')
      // aHair=1の所（目とおだんご）は、画像でなく点の色を使う
      .replace('#include <map_fragment>', 'if(distance(vW3,uEye.xyz)<uEye.w)discard;vec4 sk=texture2D(map,vMapUv);diffuseColor.rgb=mix(sk.rgb,vColor.rgb,step(.5,vHair));gSkin=vColor.r*step(vHair,.5);gHair=vColor.g*(1.-vColor.r)*step(vHair,.5);').replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', `vec4 tr=texture2D(roughnessMap,vRoughnessMapUv);gAO=mix(tr.b,1.,step(.5,vHair));gSub=smoothstep(.02,-.05,vW3.y);
float wetN=texture2D(tWater,vMapUv*3.).r;float roughnessFactor=mix(mix(tr.g,.25,step(.5,vHair)),mix(.14,.32,wetN),uWet*.8);roughnessFactor=mix(roughnessFactor,mix(.56,.40,uWet)+(tr.g-.5)*.5,gHair);diffuseColor.rgb*=mix(1.,.86,uWet)*mix(vec3(1.),vec3(.95,.72,.66)+vec3(.05,.28,.34)*gAO,gSkin)*(.45+.55*gAO);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
// 肌の中で光が広がり、影との境目がほんのり赤くなる
float nl=dot(geometryNormal,directionalLights[0].direction);float wrap=(smoothstep(-.45,.55,nl)-smoothstep(-.05,.75,nl));reflectedLight.directDiffuse+=gSkin*diffuseColor.rgb*vec3(.55,.13,.06)*wrap*directionalLights[0].color*.16;
#endif
reflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=mix(1.,gAO,.8);
// 水の中では、揺れる光の網目が体に映る
if(gSub>0.){vec2 q=vW3.xz+vW3.y*vec2(.35,.5);float ca=min(texture2D(tWater,q*.42+uT*vec2(.03,-.02)).b,texture2D(tWater,q.yx*.36-uT*vec2(.025,.03)).b);reflectedLight.directDiffuse*=1.+gSub*(pow(ca,1.5)*5.-.55);}`)
      .replace('#include <opaque_fragment>', `float deep=max(0.,-vW3.y);outgoingLight=mix(outgoingLight,outgoingLight*1.08*exp(-(deep*.9+.5)*vec3(.27,.075,.045))+vec3(.0,.016,.026)*(.6+deep),gSub);\n#include <opaque_fragment>`);
  };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  depth.onBeforeCompile = s => { s.uniforms.uD = uD; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SKIN_V).replace('#include <begin_vertex>', 'bones();vec3 transformed=pos(position);'); };
  const mesh = new T.Mesh(g, mat); mesh.customDepthMaterial = depth; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  // 水面に映る姿。上下を返して描き、水面を通して見える所だけを、角度に応じた濃さで重ねる
  const mirror = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, uniforms: { uD, uT, tWater, map: { value: tex.skin } },
    vertexShader: SKIN_V + 'attribute vec4 color;uniform float uT;varying vec3 vP,vN,vC;varying vec2 vU;void main(){bones();vec4 w=modelMatrix*vec4(pos(position),1.);vN=mat3(modelMatrix)*rot(normal);vHair=color.a;vC=color.rgb;vU=uv;w.x+=(sin(w.y*9.+uT*3.1)*.022+sin(w.y*23.-uT*4.3)*.010)*clamp(w.y*.8+.2,0.,1.);w.y=-w.y;vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: 'varying vec3 vP,vN,vC;varying vec2 vU;varying float vHair;uniform sampler2D map,tWater;uniform float uT;void main(){if(vP.y>0.)discard;vec3 c=cameraPosition;vec3 p=mix(c,vP,c.y/(c.y-vP.y));if((p.z>.88&&c.z>2.)||p.z<-8.||p.x<-3.)discard;vec3 v=normalize(p-c);vec2 s=texture2D(tWater,p.xz*.41+vec2(-uT*.03,uT*.021)).rg-.5;float f=.03+.97*pow(1.-clamp(-v.y+s.y*.35,0.,1.),5.);vec3 k=mix(texture2D(map,vU).rgb,vC,step(.5,vHair))*(.45+.5*max(0.,normalize(vN).y)+.25*max(0.,normalize(vN).z));gl_FragColor=vec4(k,clamp(f*1.5,0.,.85)*smoothstep(-.55,.2,s.x+.35));\n#include <colorspace_fragment>\n}' }));
  mirror.frustumCulled = false; mirror.renderOrder = 2.5; mesh.mirror = mirror;

  // 骨を置く
  const id = Object.fromEntries(m.bones.map((b, i) => [b, i])), P = m.pivots.map(V), rot = m.bones.map(() => new T.Quaternion()), at3 = P.map(p => p.clone());
  const hipY = P[id.thigh_l].y, hipX = P[id.thigh_l].x;
  const d0 = {}; for (const s of ['_l', '_r']) for (const [a, b] of [['upperarm', 'lowerarm'], ['lowerarm', 'hand'], ['thigh', 'calf'], ['calf', 'foot'], ['foot', 'ball']]) { const v = P[id[b + s]].clone().sub(P[id[a + s]]); const l = v.length(); if (a === 'thigh' || a === 'calf') v.x = 0; d0[a + s] = [v.normalize(), l]; }
  const tip = V(m.tips.finger); for (const s of ['_l', '_r']) { const v = tip.clone(); if (s === '_r') v.z *= -1; d0['hand' + s] = [v.sub(P[id['hand' + s]]).normalize(), .17]; }
  const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), lean = (q, a) => q.setFromAxisAngle(Z, -a * R);
  const put = (b, par) => { const i = id[b], j = id[par]; at3[i].copy(P[i]).sub(P[j]).applyQuaternion(rot[j]).add(at3[j]); };
  // 体の軸の傾きaを土台に、骨を目標の向きへ最短で回す
  const aim = (b, a, dx, dy, z) => { lean(q1, a); const s = clamp(z, -.95, .95), c = Math.sqrt(1 - s * s), l = Math.hypot(dx, dy) || 1; v1.set(dx / l * c, dy / l * c, s).applyQuaternion(q2.copy(q1).invert()); rot[id[b]].setFromUnitVectors(d0[b][0], v1).premultiply(q1); };
  const swing = ([x, y], a) => { const c = Math.cos(a * R), s = Math.sin(a * R); return [x * c - y * s, x * s + y * c]; };
  mesh.update = (sk, pose, angle, x, y, join, wet, time = 0, calm = 0, { face = 1, palm = 0, z = 0 } = {}) => {
    mesh.position.set(x, y, z); mesh.rotation.set(0, face < 0 ? Math.PI : 0, -angle * R * face); const sway = (Math.sin(time * .9) * .35 + Math.sin(time * 1.63 + 1) * .2) * calm * R; mesh.rotation.z -= sway; mesh.position.x += sway * .95 * face; mirror.position.copy(mesh.position); mirror.rotation.copy(mesh.rotation); uT.value = time; const breath = Math.sin(time * 1.7) * calm; uWet.value = wet;
    const c = pose.curl, over = clamp((pose.arm - 95) / 80, 0, 1) * clamp((pose.elbow + 70) / 50, 0, 1), tk = clamp((pose.knee - 20) / 110, 0, 1);
    const pv = -pose.hip * .16; lean(rot[id.pelvis], pv + c * .1); v1.set(P[0].x - hipX, P[0].y - hipY, 0).applyQuaternion(rot[0]); at3[0].set(sk.thigh.a[0], sk.thigh.a[1], 0).add(v1);
    lean(rot[id.spine_01], c * .3 + pv * .6); put('spine_01', 'pelvis'); lean(rot[id.spine_02], c * .65 + pv * .2); put('spine_02', 'spine_01'); lean(rot[id.spine_03], c - breath * .8); put('spine_03', 'spine_02');
    lean(rot[id.neck_01], c + pose.neck * .5); put('neck_01', 'spine_03'); lean(rot[id.head], c + pose.neck + breath * .5 + calm * Math.sin(time * .6) * 1.5); put('head', 'neck_01');
    // 左右をわずかにずらす。立つ・丸まる・水中では大きく、伸びた時はほぼそろえる
    const loose = clamp(calm * .8 + tk + (1 - over) * .5, .12, 1), un = k => Math.sin(time * 1.1 + k) * .8 + (k % 2 ? 1 : -1) * 1.6;
    for (const s of ['_l', '_r']) {
      const dir = n => { const q = [sk[n].b[0] - sk[n].a[0], sk[n].b[1] - sk[n].a[1]], i = ['uarm', 'farm', 'hand', 'thigh', 'shin'].indexOf(n); return i < 0 || (pose.foot > 40 && i > 2) ? q : swing(q, (s === '_l' ? 1 : -1) * loose * un(i) * (i < 3 ? 1 : .8)); };
      const g = s === '_l' ? -1 : 1, zz = b => at3[id[b + s]].z * g, side = (b, to) => (to - zz(b)) / d0[b + s][1] * g;
      q1.setFromAxisAngle(X, g * (over * 30 + breath * 1.3) * R); rot[id['clavicle' + s]].copy(rot[id.spine_03]).multiply(q1); put('clavicle' + s, 'spine_03'); put('upperarm' + s, 'clavicle' + s);
      const open = 1 - join, e = tk * (1 - over), elbow = .185 + over * (-.065 + .1 * open) + e * .03, wrist = .2 + over * (-.165 + .17 * open) - e * .07;
      aim('upperarm' + s, c, ...dir('uarm'), side('upperarm', elbow)); put('lowerarm' + s, 'upperarm' + s);
      aim('lowerarm' + s, c, ...dir('farm'), side('lowerarm', wrist)); put('hand' + s, 'lowerarm' + s);
      aim('hand' + s, c, ...dir('hand'), over * open * .15 * g - e * .5 * g);
      if (join * over > 0) { q1.setFromAxisAngle(X, -g * 82 * R * join * over); rot[id['hand' + s]].premultiply(q1); }   // 手首を返し、手のひらを水面へ平らに向ける
      if (palm > 0) { q1.setFromAxisAngle(Z, 84 * R * palm); rot[id['hand' + s]].premultiply(q1); }      // 逆立ち：手のひらを台に付け、指を水の側へ向ける
      put('fing' + s, 'hand' + s); q1.setFromAxisAngle(Z, (1 - over) * (16 + tk * 26) * R); rot[id['fing' + s]].copy(rot[id['hand' + s]]).multiply(q1);   // 力を抜いた指、すねをつかむ指
      const kz = .062 + tk * .045, az = .05 + tk * .03;
      put('thigh' + s, 'pelvis'); aim('thigh' + s, pv, ...dir('thigh'), side('thigh', kz)); put('calf' + s, 'thigh' + s); aim('calf' + s, 0, ...dir('shin'), side('calf', az)); put('foot' + s, 'calf' + s);
      aim('foot' + s, 0, ...dir('foot'), g * .06); put('ball' + s, 'foot' + s); rot[id['ball' + s]].copy(rot[id['foot' + s]]); q1.setFromAxisAngle(Z, pose.toe * R); rot[id['ball' + s]].multiply(q1);
    }
    for (let i = 0; i < P.length; i++) { const q = rot[i], t = v2.copy(P[i]).applyQuaternion(q).negate().add(at3[i]); data[i * 2].set(q.x, q.y, q.z, q.w); data[i * 2 + 1].set(.5 * (t.x * q.w + t.y * q.z - t.z * q.y), .5 * (-t.x * q.z + t.y * q.w + t.z * q.x), .5 * (t.x * q.y - t.y * q.x + t.z * q.w), -.5 * (t.x * q.x + t.y * q.y + t.z * q.z)); }
  };
  // 本人の目の位置と、顔の向き・頭の上の向き
  const eye = V(m.tips.eye || [.1, 1.54, 0]).sub(P[id.head]);
  mesh.look = (pos, fwd, up) => { mesh.updateMatrixWorld(); const q = rot[id.head]; pos.copy(eye).applyQuaternion(q).add(at3[id.head]).applyMatrix4(mesh.matrixWorld); fwd.set(1, 0, 0).applyQuaternion(q).transformDirection(mesh.matrixWorld); up.set(0, 1, 0).applyQuaternion(q).transformDirection(mesh.matrixWorld); };
  mesh.hide = r => { if (r) { mesh.look(v1, v2, mesh.up_ ??= new T.Vector3()); uEye.value.set(v1.x, v1.y, v1.z, r); } else uEye.value.w = 0; };
  return mesh;
}
