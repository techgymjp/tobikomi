// 体の形と、落ちる・回る・水に入る計算。画面には触らない。
import { C } from './config.js';
const R = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

// 体の各部の長さ
export const LEN = { low: .235, up: .217, head: .23, thigh: .376, shin: .412, foot: .187, uarm: .242, farm: .222, hand: .17, headR: .115 };
const MASS = { low: .25, up: .25, head: .08, thigh: .20, shin: .09, foot: .03, uarm: .055, farm: .032, hand: .013 };

// 関節の角度。hip/kneeは曲げ、curlは背中の丸め、armは0で下・180で頭上、footは0でつま先まで伸びる
export const POSE = {
  stand:    { hip: 0,   knee: 0,   curl: 0,   neck: 0,  arm: 6,   elbow: 10,  foot: 62 },
  crouch:   { hip: 78,  knee: 92,  curl: 42,  neck: -28, arm: -40, elbow: 6,  foot: 76 },
  straight: { hip: 0,   knee: 0,   curl: 0,   neck: 0,  arm: 180, elbow: 0,  foot: 8 },
  tuck:     { hip: 128, knee: 138, curl: 62,  neck: 22, arm: 104, elbow: -80, foot: 14 },
  float:    { hip: 28,  knee: 45,  curl: 4,   neck: -6, arm: 74,  elbow: 14, foot: 20 },
};
export const mixPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = mix(a[k], b[k], t); return o; };

// 骨の位置を求める。重心が原点。前が+x、頭が+y
export function skeleton(p) {
  const up = a => [Math.sin(a * R), Math.cos(a * R)];
  const down = a => [Math.sin(a * R), -Math.cos(a * R)];
  const seg = {}, add = (n, from, d) => { const to = [from[0] + d[0] * LEN[n], from[1] + d[1] * LEN[n]]; seg[n] = { a: from, b: to }; return to; };
  const mid = add('low', [0, 0], up(p.curl * .35)); let sh = add('up', mid, up(p.curl));
  add('head', sh, up(p.curl + p.neck));
  // 腕を頭上へ上げると、肩も持ち上がる
  const lift = clamp((p.arm - 95) / 80, 0, 1) * (p.elbow > -40 ? .05 : 0), n = up(p.curl); sh = [sh[0] + n[0] * lift, sh[1] + n[1] * lift];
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
    this.phase = 'ready'; this.t = 0; this.crouch = 0; this.angle = 0; this.spinAngle = 0;
    this.tuck = 0; this.wantTuck = false; this.tucked = false; this.opened = false; this.steer = 0; this.steerTo = 0;
    this.tapAt = null; this.join = 0; this.result = null; this.stand();
  }
  // 台の上では、足の裏を台の端に置く
  stand() {
    let p = mixPose(POSE.stand, POSE.crouch, this.crouch), a = 0;
    if (this.phase === 'push') { const k = clamp(this.t / C.pushTime, 0, 1); p = mixPose(this.from, POSE.straight, k); a = C.lean * k; }
    this.pose = p; this.sk = skeleton(p); this.angle = a;
    const toe = turn(this.sk.foot.b, a), heel = turn(this.sk.foot.a, a);
    this.x = -.02 - toe[0]; this.y = C.platform - .019 - Math.min(toe[1], heel[1]);
  }
  setCrouch(k) { if (this.phase === 'ready') { this.crouch = clamp(k, 0, 1); this.stand(); } }
  jump(strength) {
    if (this.phase !== 'ready') return;
    this.height = mix(C.jumpMin, C.jumpMax, clamp(strength, 0, 1));
    this.from = this.pose; this.phase = 'push'; this.t = 0;
  }
  leave() {
    // 足が離れる前に丸まると、伸び切っていない分だけ弱く跳ぶ
    const k = clamp(this.t / C.pushTime, .35, 1);
    this.stand(); this.phase = 'air'; this.t = 0; this.x0 = this.x; this.y0 = this.y; this.spinAngle = this.angle;
    this.pushPose = this.pose; this.v0 = Math.sqrt(2 * C.gravity * this.height) * k;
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
    this.wantTuck = false;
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
    if (this.phase === 'ready') return;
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
    if (this.t < .15) this.pushPose && (this.pose = mixPose(this.pushPose, POSE.straight, this.t / .15)); else this.pose = POSE.straight;
    const e = this.tuck * this.tuck * (3 - 2 * this.tuck);
    this.pose = mixPose(this.pose, POSE.tuck, e);
    this.pose.curl += this.steer * .5 * (1 - e); this.pose.hip -= this.steer * .4 * (1 - e);
    this.sk = skeleton(this.pose);
    if (this.y < 3 && this.y + lowest(this.sk, this.angle) <= 0) this.enter();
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
    this.drag = 5.4 + Math.min(1, this.result.spread / 60) * 8; this.wet = { pose: this.pose, angle: this.angle };
  }
  sink(h) {
    this.vy *= Math.exp(-this.drag * h);
    this.y += this.vy * h; this.x += .5 * Math.exp(-3 * this.t) * h;
    const k = clamp((this.t - 1.5) / 1.8, 0, 1), e = k * k * (3 - 2 * k);
    if (e > 0) {                                              // どんな入り方でも、無事に浮いてくる
      this.sinkY ??= this.y;
      this.y = mix(this.sinkY, -.42 + Math.sin(this.t * 2) * .03, e);
      this.angle = mix(this.wet.angle, Math.ceil(this.wet.angle / 360) * 360, e);
      this.pose = mixPose(this.wet.pose, POSE.float, e); this.join = 1 - e; this.sk = skeleton(this.pose);
    }
  }
}
