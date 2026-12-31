import test from 'node:test';
import assert from 'node:assert/strict';
import { C } from '../js/config.js';
import { Dive, splash } from '../js/sim.js';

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
