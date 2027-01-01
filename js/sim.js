// 体の形と、落ちる・回る・水に入る計算。画面には触らない。
import { C } from './config.js';
const R = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

// 体の各部の長さ
export const LEN = { low: .235, up: .217, head: .23, thigh: .376, shin: .412, foot: .187, uarm: .242, farm: .222, hand: .17, headR: .115 };
const MASS = { low: .25, up: .25, head: .08, thigh: .20, shin: .09, foot: .03, uarm: .055, farm: .032, hand: .013 };

// 関節の角度。hip/kneeは曲げ、curlは背中の丸め、armは0で下・180で頭上、footは0でつま先まで伸びる
// toeは指先の反り。プラスで甲の側、マイナスで足の裏の側
export const POSE = {
  stand:    { hip: 0,   knee: 0,   curl: 0,   neck: 0,   arm: 6,   elbow: 10,  foot: 62, toe: 0 },
  crouch:   { hip: 78,  knee: 92,  curl: 42,  neck: -28, arm: -40, elbow: 6,   foot: 76, toe: 0 },
  straight: { hip: 0,   knee: 0,   curl: 0,   neck: 0,   arm: 180, elbow: 0,   foot: 8,  toe: -22 },
  rise:     { hip: -4,  knee: 0,   curl: -6,  neck: -6,  arm: 172, elbow: 6,   foot: 8,  toe: -22 },   // 跳び上がる間。少し反る
  tuck:     { hip: 128, knee: 138, curl: 62,  neck: 22,  arm: 104, elbow: -80, foot: 14, toe: -18 },
  glide:    { hip: 24,  knee: 22,  curl: 14,  neck: -14, arm: 38,  elbow: 22,  foot: 12, toe: -14 },   // 水中で腕をかき、体を起こし始める
  float:    { hip: 28,  knee: 45,  curl: 4,   neck: -6,  arm: 44,  elbow: 14,  foot: 20, toe: -6 },
};
// 関節のばねの強さ。重い所はゆっくり、先の軽い所は速く動く
const QUICK = { hip: 30, knee: 33, curl: 25, neck: 20, arm: 27, elbow: 30, foot: 34, toe: 34 };
const LIMIT = { knee: [0, 145], arm: [-60, 184], elbow: [-95, 120], curl: [-25, 75] };
const ease = (x, a, b) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const mixPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o; };

// 骨の位置を求める。重心が原点。前が+x、頭が+y
export function skeleton(p) {
  const up = a => [Math.sin(a * R), Math.cos(a * R)];
  const down = a => [Math.sin(a * R), -Math.cos(a * R)];
  const seg = {}, add = (n, from, d) => { const to = [from[0] + d[0] * LEN[n], from[1] + d[1] * LEN[n]]; seg[n] = { a: from, b: to }; return to; };
  const mid = add('low', [0, 0], up(p.curl * .35)); let sh = add('up', mid, up(p.curl));
  add('head', sh, up(p.curl + p.neck));
  // 腕を頭上へ上げると、肩も持ち上がる
  const lift = clamp((p.arm - 95) / 80, 0, 1) * clamp((p.elbow + 70) / 50, 0, 1) * .05, n = up(p.curl); sh = [sh[0] + n[0] * lift, sh[1] + n[1] * lift];
  const kn = add('thigh', [0, 0], down(p.hip)), an = add('shin', kn, down(p.hip - p.knee));
  add('foot', an, down(p.hip - p.knee + p.foot));
  const el = add('uarm', sh, down(p.arm - p.curl)), wr = add('farm', el, down(p.arm + p.elbow - p.curl));
  add('hand', wr, down(p.arm + p.elbow - p.curl));
  let cx = 0, cy = 0;
  for (const n in seg) { cx += MASS[n] * (seg[n].a[0] + seg[n].b[0]) / 2; cy += MASS[n] * (seg[n].a[1] + seg[n].b[1]) / 2; }
  for (const n in seg) seg[n] = { a: [seg[n].a[0] - cx, seg[n].a[1] - cy], b: [seg[n].b[0] - cx, seg[n].b[1] - cy] };
  return seg;
}
// 前へdeg度回した位置
export const turn = ([x, y], deg) => { const c = Math.cos(deg * R), s = Math.sin(deg * R); return [x * c + y * s, y * c - x * s]; };
function lowest(sk, deg) {
  let m = 0;
  for (const n in sk) for (const q of [sk[n].a, sk[n].b]) m = Math.min(m, turn(q, deg)[1] - (n === 'head' ? LEN.headR : 0));
  return m;
}

// しぶき：角度のずれと、手のずれ。この2つだけで決まる
export function splash(angleErr, handErr) {
  const x = Math.abs(angleErr) / C.angleOK, y = Math.min(C.handWorst, handErr / C.handOK);
  const clean = x <= 1 && y <= 1;
  const cm = clean ? C.cleanBase + C.cleanGain * (x + y)
    : Math.min(C.splashMax, C.splashBase + C.splashGain * Math.hypot(x, y) ** C.splashPower);
  return { clean, cm: Math.round(cm) };
}

export class Dive {
  constructor() {
    this.phase = 'ready'; this.t = 0; this.crouch = 0; this.crouchTo = 0; this.tilt = 0; this.angle = 0; this.spinAngle = 0;
    this.tuck = 0; this.wantTuck = false; this.tucked = false; this.opened = false; this.steer = 0; this.steerTo = 0;
    this.tapAt = null; this.join = 0; this.result = null; this.stand();
  }
  // 台の上では、足の裏を台の端に置く
  stand() {
    let p, a = 0, sole = POSE.stand.foot; const c = this.crouch;
    if (this.phase === 'push') {
      // 腕の振り、背中、腰、ひざ、足首の順に力が伝わる
      const k = clamp(this.t / C.pushTime, 0, 1), f = this.from, g = POSE.straight, go = (n, u) => mix(f[n], g[n], u);
      p = { arm: go('arm', ease(k, 0, 1.08) / ease(1, 0, 1.08)), elbow: go('elbow', k) + 34 * Math.sin(Math.PI * k) ** 2, curl: go('curl', ease(k, 0, .86)), neck: go('neck', ease(k, .05, .8)), hip: go('hip', k ** 1.6), knee: go('knee', clamp((k - .08) / .92, 0, 1) ** 1.9) };
      sole = mix(sole, g.foot, clamp((k - .58) / .42, 0, 1) ** 1.5);
      a = mix(this.fromLean, C.lean, k);
    } else a = 17 * c, p = mixPose(POSE.stand, POSE.crouch, c), p.arm = mix(6, -40, ease(c, .1, 1)), p.neck = mix(0, -28, ease(c, .2, 1));
    p.foot = sole + a - p.hip + p.knee; p.toe = Math.min(52, POSE.stand.foot - sole);      // かかとが上がっても、指は台に残る
    this.pose = p; this.sk = skeleton(p); this.angle = a;
    const toe = turn(this.sk.foot.b, a), heel = turn(this.sk.foot.a, a);
    this.x = -.02 - toe[0]; this.y = C.platform - .019 - Math.min(toe[1], heel[1]);
  }
  setCrouch(k) { if (this.phase === 'ready') this.crouchTo = clamp(k, 0, 1); }
  jump(strength) {
    if (this.phase !== 'ready') return;
    this.height = mix(C.jumpMin, C.jumpMax, clamp(strength, 0, 1));
    this.from = this.pose; this.fromLean = this.angle; this.phase = 'push'; this.t = 0;
  }
  // 関節を目標の形へ、ばねのように動かす。勢いが残るので、止まる時に少し行きすぎて戻る
  move(goal, h, quick = 1, damp = .82) {
    const p = { ...this.pose }, v = this.vel;
    for (const n in QUICK) {
      const w = QUICK[n] * quick; v[n] += (w * w * (goal[n] - p[n]) - 2 * damp * w * v[n]) * h; p[n] += v[n] * h;
      const L = LIMIT[n]; if (L && (p[n] < L[0] || p[n] > L[1])) { p[n] = clamp(p[n], ...L); v[n] = 0; }
    }
    this.pose = p; this.sk = skeleton(p);
  }
  leave() {
    // 足が離れる前に丸まると、伸び切っていない分だけ弱く跳ぶ
    const k = clamp(this.t / C.pushTime, .35, 1);
    const end = this.t; this.t = end - .004; this.stand(); const was = this.pose; this.t = end; this.stand(); this.vel = {};
    for (const n in QUICK) this.vel[n] = clamp((this.pose[n] - was[n]) / .004, -900, 900);    // 踏み切りの勢いを、そのまま空中へ引き継ぐ
    this.phase = 'air'; this.t = 0; this.x0 = this.x; this.y0 = this.y; this.spinAngle = this.angle;
    this.tilt0 = C.hipShare * this.pose.hip; this.v0 = Math.sqrt(2 * C.gravity * this.height) * k;
  }
  // 指が触れた。戻り値は、何が始まったか
  press() {
    if (this.phase === 'push') this.leave();
    if (this.phase !== 'air') return null;
    if (!this.opened) { this.wantTuck = true; this.tuckAt = this.t; return 'tuck'; }
    if (this.tapAt === null) { this.tapAt = this.t; return 'tap'; }
    return null;
  }
  release() {
    if (this.phase !== 'air' || !this.wantTuck) return false;
    this.wantTuck = false; this.openAt = this.t;
    if (this.t - this.tuckAt >= C.shortTuck) this.opened = true;
    return true;
  }
  untap() { if (this.phase === 'air') this.tapAt = null; } // たたいたのではなく、左右に動かしていた時
  steerTowards(deg) { if (this.phase === 'air' && this.opened) this.steerTo = clamp(deg, -C.steerMax, C.steerMax); }

  step(dt) {
    const N = Math.max(1, Math.ceil(dt * 960)), h = dt / N;
    for (let i = 0; i < N; i++) this.tick(h);
  }
  tick(h) {
    if (this.phase === 'ready') { if (Math.abs(this.crouchTo - this.crouch) > 1e-4) { this.crouch += (this.crouchTo - this.crouch) * (1 - Math.exp(-h * 16)); this.stand(); } return; }
    this.t += h;
    if (this.phase === 'push') { if (this.t >= C.pushTime) this.leave(); else this.stand(); return; }
    if (this.phase === 'water') return this.sink(h);
    const d = h / C.poseTime;
    this.tuck = clamp(this.tuck + (this.wantTuck ? d : -d), 0, 1);
    this.join = clamp(this.join + (this.tapAt !== null ? h / .03 : -h / .06), 0, 1);
    // 回る勢いは一定。体の形だけで速さが変わる
    this.spinAngle += C.spin * mix(1, C.tuckRatio, this.tuck) * h;
    this.steer += clamp(this.steerTo - this.steer, -C.steerSpeed * h, C.steerSpeed * h);
    this.angle = this.spinAngle + this.steer;
    this.x = this.x0 + C.forwardSpeed * this.t;
    this.y = this.y0 + this.v0 * this.t - C.gravity * this.t ** 2 / 2;
    this.vy = this.v0 - C.gravity * this.t;
    this.move(this.goal(), h);
    // 腰を曲げると、脚が上がる反作用で上体も前へ倒れる。伸びればゼロに戻るので、結果の角度は変わらない
    this.tilt = C.hipShare * this.pose.hip - this.tilt0 * Math.exp(-this.t * 9);
    if (this.y < 3 && this.y + lowest(this.sk, this.face) <= 0) this.enter();
  }
  get face() { return this.angle + this.tilt; }   // 画面に描く向き
  // 空中で目指す形。動き出しを少しずつずらす
  goal() {
    if (this.wantTuck) {
      const u = this.t - this.tuckAt, g = { ...POSE.tuck };          // 腕を振り下ろし、腰、ひざの順にたたみ、最後にすねをつかむ
      if (u < .03) g.knee = 30; if (u < .05) { g.elbow = 8; g.arm = 92; }
      return g;
    }
    const s = this.steer, g = { ...(this.openAt === undefined ? POSE.rise : POSE.straight) };
    if (this.openAt !== undefined) {
      const u = this.t - this.openAt, left = this.vy < 0 ? this.y / -this.vy : 9;
      if (u < .035) { g.arm = 112; g.elbow = -60; } else if (u < .09) g.elbow = 26;      // 先に脚をけり出し、手は顔の前を通って頭上へ
      g.neck = -15 * ease(left, .16, .34);                            // 水面を目で追い、入る直前に頭を腕の間へ入れる
    }
    g.curl += s * .5; g.hip -= s * .4; return g;
  }
  enter() {
    const off = ((this.angle % 360) + 360) % 360 - 180;       // 0で真っすぐ。マイナスは回り足りない
    const spread = Math.max(Math.min(90, Math.abs(off)), this.tuck * 90);
    const lead = this.tapAt === null ? null : this.t - this.tapAt;
    const handErr = lead === null ? Infinity : Math.abs(lead - C.handIdeal);
    this.result = {
      ...splash(spread, handErr), off, spread, lead, airTime: this.t, speed: -this.vy, turns: this.angle / 360,
      open: spread <= C.angleOK ? 'ok' : (this.tuck > .5 || off > 0) ? 'late' : 'early',
      hand: lead === null ? 'none' : handErr <= C.handOK ? 'ok' : lead > C.handIdeal ? 'early' : 'late',
    };
    this.phase = 'water'; this.t = 0; this.entryX = this.x + (Math.abs(off) < 60 ? turn(this.sk.hand.b, this.angle)[0] : 0);
    this.drag = 5.4 + Math.min(1, this.result.spread / 60) * 8; this.angle = this.face; this.tilt = 0; this.turnRate = C.spin * mix(1, C.tuckRatio, this.tuck);
  }
  sink(h) {
    this.vy *= Math.exp(-this.drag * h);
    this.y += this.vy * h; this.x += .5 * Math.exp(-3 * this.t) * h;
    const k = clamp((this.t - 1.5) / 1.8, 0, 1), e = k * k * (3 - 2 * k), { clean, spread } = this.result, hit = Math.min(1, spread / 45);
    // 水に押されて、手足が遅れてなびく。きれいに入った時は、足先が沈むまで一直線を保つ
    if (e > 0) this.move(POSE.float, h, .16, 1);
    else if (this.t > (clean ? .34 : .5)) this.move(POSE.glide, h, .2, 1);
    else if (clean || this.t < .03) this.move(this.tuck > .5 ? this.pose : POSE.straight, h, .8, 1);
    else this.move({ hip: this.tuck > .5 ? 70 : -12 * hit, knee: 8 + 38 * hit + this.tuck * 40, curl: this.tuck > .5 ? 30 : -14 * hit, neck: -12 * hit, arm: 176 - 46 * hit, elbow: 20 * hit, foot: 12, toe: -16 }, h, .5, .9);
    if (this.t > .3) this.join = Math.max(0, this.join - h * 5);
    if (e > 0) {                                              // どんな入り方でも、無事に浮いてくる
      this.sink0 ??= { y: this.y, angle: this.angle };
      this.y = mix(this.sink0.y, -.42 + Math.sin(this.t * 2) * .03, e);
      this.angle = mix(this.sink0.angle, Math.ceil(this.sink0.angle / 360) * 360, e);
    } else if (clean) this.angle += ((Math.round((this.angle - 180) / 360) * 360 + 180) - this.angle) * (1 - Math.exp(-h * 9)) + (this.t > .34 ? 16 * h : 0);
    else { this.angle += this.turnRate * h; this.turnRate *= Math.exp(-7 * h); }   // 残った回る勢いを、水が止める
  }
}
