import test from 'node:test';
import assert from 'node:assert/strict';
import { C, DIVES } from '../js/config.js';
import { Dive, splash, judge, judgePair, trim } from '../js/sim.js';

// 丸まり始めと長さ、手を合わせる時刻を決めて、1本飛ぶ
export function run({ strength = 1, tuckAt = .25, hold = .7, tapBefore = C.handIdeal, steer = 0, T } = {}) {
  const d = new Dive(); d.setCrouch(1); d.jump(strength);
  const h = 1 / 2000; let on = 0;
  while (d.phase !== 'water') {
    d.step(h);
    if (d.phase === 'air') {
      if (on === 0 && d.t >= tuckAt && hold > 0) { d.press(); on = 1; }
      if (on === 1 && d.t >= tuckAt + hold) { d.release(); on = 2; if (steer) d.steerTowards(steer); }
      if (T && on === 2 && d.tapAt === null && d.t >= T - tapBefore) d.press();
    }
  }
  return d.result;
}
const best = () => { let b; for (let hold = .5; hold < 1; hold += .002) { const r = run({ hold }); if (!b || r.spread < b.r.spread) b = { hold, r }; } return b; };

test('空中は約1.8秒、入る速さは時速約52キロ', () => {
  const { r } = best();
  assert.ok(Math.abs(r.airTime - 1.78) < .04, `${r.airTime}`);
  assert.ok(Math.abs(r.speed * 3.6 - 51.7) < 1, `${r.speed * 3.6}`);
});
test('1回転半で、角度と手がそろうと消える。片方だけでは消えない', () => {
  const { hold, r } = best(); console.log({ hold, turns: r.turns });
  assert.ok(Math.abs(r.turns - 1.5) < .01);
  assert.equal(run({ hold, T: r.airTime }).clean, true);
  assert.equal(run({ hold }).clean, false);
  assert.equal(run({ hold: hold + .05, T: r.airTime }).clean, false);
  assert.equal(run({ hold, T: r.airTime, tapBefore: .3 }).hand, 'early');
});
test('早く開くと回り足りず、遅いと回りすぎる。傾きは少しだけ直せる', () => {
  const { hold } = best(), a = run({ hold: hold - .05 }), b = run({ hold: hold + .05 });
  assert.equal(a.open, 'early'); assert.equal(b.open, 'late');
  assert.ok(Math.abs(b.off - 18.5) < 3, `${b.off}`);
  assert.ok(Math.abs(run({ hold: hold - .05, steer: 12 }).off) < Math.abs(a.off) - 9);
});
test('弱い踏み切りと早すぎる丸まりは、空中の時間が短い', () => {
  assert.ok(run({ strength: 0 }).airTime < run().airTime - .1);
  const d = new Dive(); d.setCrouch(1); d.jump(1); d.step(.05); d.press();
  assert.ok(d.v0 < Math.sqrt(2 * 9.81 * .5) * .6);
});
test('しぶきの高さ', () => {
  assert.deepEqual(splash(5, C.handOK), { clean: true, cm: 4 });
  assert.equal(splash(5.1, 0).clean, false);
  assert.equal(splash(90, Infinity).cm, C.splashMax);
  assert.ok(splash(0, Infinity).cm > 50 && splash(0, Infinity).cm < C.wetLine);
});

// 7つの技を、いちばん良い長さで飛ぶ
function fly(k, hold, { wait = k.arm ? 3 : .6, twin } = {}) {
  const d = twin || new Dive(k); d.setCrouch(1); d.step(wait); d.jump(1); let on = 0;
  while (d.phase !== 'water') { d.step(.001); if (twin || d.phase !== 'air') continue; if (!k.straight) { if (!on && d.t >= .25) { d.press(); on = 1; } if (on === 1 && d.t >= .25 + hold) { d.release(); on = 2; } } if (on !== 3 && d.opened && d.vy < 0 && d.y + d.lowest() < -d.vy * .06) { d.press(); on = 3; } }
  return d;
}
const HOLD = [0, 0, .722, .952, .952, 1.048, .777, .722];
test('7つの技は、どれも頭からまっすぐ入って消せる。台にもぶつからない', () => {
  for (const k of DIVES) {
    const d = fly(k, HOLD[k.id]), r = d.result; assert.ok(r.clean && !r.wrong, `${k.code} ${r.off}`); assert.ok(Math.abs(r.turns * 360 - (k.turn - (k.arm ? 180 : 0))) < 5); assert.ok(r.entryX === undefined || r.entryX > .5);
    assert.ok(judge(r, k.dd).total > 24 * k.dd);
    if (!k.straight) { assert.equal(fly(k, HOLD[k.id] - .06).result.open, 'early'); assert.equal(fly(k, HOLD[k.id] + .06).result.open, 'late'); }
  }
});
test('審判：7人の上下2人ずつを除いた3人の合計に、難しさをかける', () => {
  const a = trim([8, 7.5, 7.5, 7.5, 7.5, 7.5, 7], 2); assert.equal(a.filter(x => !x.out).reduce((s, x) => s + x.v, 0) * 2, 45);      // 規則の計算例
  const r = { off: 2, lead: C.handIdeal, height: 1, wobble: 0, arms: true }, half = () => .5;
  assert.ok(judge(r, 2, half).groups[0].every(x => x.v >= 9 && x.v * 2 % 1 === 0));
  assert.equal(judge({ ...r, off: 120 }, 2, half).total, 0); assert.equal(judge({ ...r, wrong: true }, 2, half).total, 0);
  assert.ok(judge({ ...r, arms: false }, 2, half).groups[0].every(x => x.v <= 4.5));
});
test('逆立ち：待つと揺れが収まり、急ぐと点が下がる', () => {
  const k = DIVES[5], a = fly(k, HOLD[6]).result, b = fly(k, HOLD[6], { wait: .05 }).result; assert.ok(a.wobble < .8 && b.wobble > 3); assert.ok(judge(a, 2, () => .5).total > judge(b, 2, () => .5).total);
});
test('二人同時：1本目がそのまま繰り返され、そろうほど点が高い', () => {
  const k = DIVES[6], a = fly(k, .722), g = fly(k, 0, { twin: a.echo() }); assert.ok(Math.abs(g.result.off - a.result.off) < .6 && g.result.clean);
  const b = fly(k, .9), same = judgePair(g.result, a.result, k.dd, () => .5), far = judgePair(g.result, b.result, k.dd, () => .5);
  assert.ok(same.gap < .01 && far.gap > .03 && same.total > far.total); assert.deepEqual(same.groups.map(x => x.length), [3, 3, 5]);
});
