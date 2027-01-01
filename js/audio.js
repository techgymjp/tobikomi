// 音はすべて計算で作る。load()で全部を作り終えてから、ゲームを始められるようにする
const AC = window.AudioContext || window.webkitAudioContext;
let ctx, master, muted = false;
const buf = {}, loops = {};
const rnd = () => Math.random() * 2 - 1;

// 一次フィルタ
const lp = k => { let y = 0; return x => (y += k * (x - y)); };
const hp = k => { const f = lp(k); return x => x - f(x); };

const MAKE = {
  // 紙を裂く音。細かい破れの粒が、だんだん詰まって、ぷつりと終わる
  rip: [.26, sr => {
    const h1 = hp(.45), h2 = hp(.3); let g = 0, next = 0;
    return t => {
      const p = t / .2; if (p > 1) return 0;
      if (t >= next) { g = .35 + Math.random() ** 2 * 1.3; next = t + (1 / (260 + 900 * p)) * (.4 + Math.random() * 1.2); }
      g *= 1 - 260 / sr;
      return h2(h1(rnd())) * g * Math.min(1, t / .004) * (.55 + .6 * p) * Math.min(1, (1 - p) / .06) * 1.7;
    };
  }],
  splash: [1.7, () => {
    const a = lp(.25), b = lp(.05), c = hp(.02);
    return t => { const n = rnd(); return c(a(n) * .9 * Math.exp(-t * 3.2) + b(n) * 2.6 * Math.exp(-t * 5)) * Math.min(1, t / .006) * (1 + .3 * Math.sin(t * 38)); };
  }],
  plop: [.4, () => { const a = lp(.12); let ph = 0; return t => { ph += (170 + 420 * Math.min(1, t * 5)) / 44100 * 6.283; return (Math.sin(ph) * .35 * Math.exp(-t * 16) + a(rnd()) * .9 * Math.exp(-t * 13)) * Math.min(1, t / .004); }; }],
  slap: [.3, () => { const a = lp(.5); return t => (a(rnd()) * 1.5 * Math.exp(-t * 48) + Math.sin(t * 6.283 * 105) * .8 * Math.exp(-t * 22)) * Math.min(1, t / .001); }],
  push: [.35, () => { const a = lp(.05); return t => (Math.sin(t * 6.283 * (90 - 60 * t)) * .7 * Math.exp(-t * 17) + a(rnd()) * 1.2 * Math.exp(-t * 28)) * Math.min(1, t / .002); }],
  click: [.09, () => t => Math.sin(t * 6.283 * 620) * .35 * Math.exp(-t * 60) * Math.min(1, t / .002)],
  // どっとわく歓声と拍手
  cheer: [3.6, sr => {
    const a = lp(.2), h = hp(.05), h3 = hp(.25), v = Array.from({ length: 7 }, () => ({ f: 330 + Math.random() * 520, p: Math.random() * 6, w: 3 + Math.random() * 4 }));
    let clap = 0;
    return t => {
      const e = Math.min(1, t / .16) * Math.min(1, (3.6 - t) / 2.2) ** 1.4; let s = h(a(rnd())) * 1.3;
      for (const o of v) { o.p += (o.f * (1 + .05 * Math.sin(t * o.w))) / sr * 6.283; s += Math.sin(o.p + 1.2 * Math.sin(o.p)) * .035; }
      if (Math.random() < 130 / sr) clap += .5 + Math.random() * .6; clap *= 1 - 330 / sr;
      return (s * .75 + h3(rnd()) * Math.min(1.4, clap) * .5) * e;
    };
  }],
  clap: [1.8, sr => { const h = hp(.2), a = lp(.5); let c = 0; return t => { if (Math.random() < 42 / sr) c += .5 + Math.random() * .5; c *= 1 - 300 / sr; return a(h(rnd())) * Math.min(1.3, c) * .8 * Math.min(1, (1.8 - t) / 1.2); }; }],
  // ここから下は、くり返す音
  crowd: [3, () => { const a = lp(.09), b = lp(.012), c = hp(.01); return t => c(a(rnd())) * (.75 + .25 * Math.sin(t * 6.283 / 1.5)) + b(rnd()) * .5; }, 1],
  wind: [2, () => { const a = lp(.06), b = lp(.06); return t => b(a(rnd())) * 3 * (.8 + .2 * Math.sin(t * 6.283)); }, 1],
  under: [4, sr => {
    const a = lp(.012), b = lp(.03), bub = []; for (let i = 0; i < 26; i++) bub.push({ t: Math.random() * 3.8, f: 190 + Math.random() * 420, d: .05 + Math.random() * .08, g: .1 + Math.random() * .2 });
    return t => { let s = b(a(rnd())) * 5; for (const o of bub) { const u = t - o.t; if (u > 0 && u < .2) s += Math.sin(6.283 * o.f * (u + 2.2 * u * u)) * o.g * Math.sin(Math.min(1, u / o.d) * 3.1416); } return s; };
  }, 1],
};

export async function load(progress) {
  const names = Object.keys(MAKE); if (!AC) { progress(1); return; }
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain(); master.gain.value = muted ? 0 : .9; master.connect(ctx.destination);
  // BGMだけは、前もって作った曲（tools/assets/bgm.py）を読む。取れなくても、ほかの音で遊べる
  const song = fetch(new URL('../data/bgm.mp3', import.meta.url)).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => new Promise((ok, no) => ctx.decodeAudioData(a, ok, no))).then(b => { buf.bgm = b; }).catch(() => {});
  for (let i = 0; i < names.length; i++) {
    const [sec, make, loop] = MAKE[names[i]], sr = 44100, n = Math.floor(sec * sr), f = make(sr);
    const b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    for (let j = 0; j < n; j++) d[j] = Math.max(-1, Math.min(1, f(j / sr)));
    if (loop) { const m = Math.floor(sr * .25); for (let j = 0; j < m; j++) { const k = j / m; d[j] = d[j] * k + d[n - m + j] * (1 - k); } b.loopEnd = (n - m) / sr; }
    buf[names[i]] = b; progress((i + 1) / (names.length + 1));
    await new Promise(r => setTimeout(r));
  }
  await song; progress(1);
}
// 最初の操作で呼ぶ
export function unlock() {
  if (!ctx) return;
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  if (loops.crowd) return;
  for (const n of ['crowd', 'wind', 'under', 'bgm']) {
    if (!buf[n]) continue;
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[n]; s.loop = true; s.loopStart = n === 'bgm' ? .2 : 0; s.loopEnd = n === 'bgm' ? 40.2 : buf[n].loopEnd; g.gain.value = 0;
    s.connect(g).connect(master); n === 'bgm' ? s.start(0, .2) : s.start(); loops[n] = g; if (want[n]) g.gain.setTargetAtTime(want[n], ctx.currentTime, .5);
  }
}
export function play(name, gain = 1, delay = 0, rate = 1) {
  if (!ctx || ctx.state !== 'running') return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = gain;
  s.connect(g).connect(master); s.start(ctx.currentTime + delay); return s;
}
const want = {};      // 音が始まる前に頼まれた大きさも覚えておく
export function level(name, v, time = .15) { want[name] = v; if (loops[name]) loops[name].gain.setTargetAtTime(v, ctx.currentTime, time); }
export function mute(m) { muted = m; if (master) master.gain.value = m ? 0 : .9; }
// 全画面の広告が出ている間は止める
let held = false;
export function hold(h) { held = h; if (ctx && loops.crowd) h ? ctx.suspend() : ctx.resume().catch(() => {}); }
export const ready = () => Object.keys(MAKE).every(n => buf[n]);
document.addEventListener('visibilitychange', () => { if (!ctx || !loops.crowd) return; document.hidden || held ? ctx.suspend() : ctx.resume().catch(() => {}); });
