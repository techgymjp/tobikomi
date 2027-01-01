// ストア用の画面写真（1080×1920）を、全言語で撮る。1つ上のフォルダを http://localhost:8123/ で配信してから  node tools/shots.mjs 場面…
// 場面：1 題名、2 丸まる、3 入水、4 結果、5 本人の目線、6 技の一覧、7 二人同時。1回描いた場面のまま、文字だけを言語ごとに替えて撮る
import { createRequire } from 'node:module'; import fs from 'node:fs';
import { LANGS, text } from '../js/i18n.js';
const { chromium } = createRequire(import.meta.url)('playwright');
export const CODE = { ja: 'ja-JP', en: 'en-US', es: 'es-ES', pt: 'pt-BR', de: 'de-DE', fr: 'fr-FR', it: 'it-IT', ko: 'ko-KR', 'zh-Hant': 'zh-TW', id: 'id', ru: 'ru-RU', vi: 'vi', tr: 'tr-TR', th: 'th', ar: 'ar', hi: 'hi-IN', bn: 'bn-BD', ur: 'ur', sw: 'sw', ta: 'ta-IN' };
// who：選手、kind：技、cap：絵に添える言葉（ゲームの中の言葉をそのまま使う）
const SCENE = {
  1: { name: '1-title', who: 'c', kind: 3 }, 2: { name: '2-tuck', who: 'b', kind: 3, at: 'air', t: .84, cap: t => [t.s2t, t.s2] }, 3: { name: '3-entry', who: 'a', kind: 3, at: 'water', t: .1, cap: t => [t.clean, ''] },
  4: { name: '4-result', who: 'c', kind: 3, at: 'result' }, 5: { name: '5-own-eyes', who: 'a', kind: 3, eyes: 1, at: 'air', t: 1, cap: t => [t.own, t.n3] }, 6: { name: '6-dives', who: 'a', kind: 2, page: 'pick' }, 7: { name: '7-synchro', who: 'd', kind: 7, at: 'air', t: 1.28, cap: t => [t.d7, t.n7] },
};
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
for (const n of process.argv.slice(2)) {
  const { cap, ...s } = SCENE[n], p = await (await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ja-JP' })).newPage(); p.on('pageerror', e => console.log('ERR', n, e.message));
  await p.addInitScript(s => { const S = (k, v) => localStorage.setItem('tobikomi.' + k, v); S('seen', 1); S('who', s.who); S('kind', s.kind); if (s.eyes) S('eyes', 1); for (const k of [1, 2, 3, 4, 6]) S('bestP.' + k, [0, 76.8, 72, 100.8, 126.9, 0, 98.7][k]); }, s);
  await p.goto('http://localhost:8123/tobikomi/?test'); await p.waitForSelector('body[data-ready]', { timeout: 60000 });
  await p.addStyleTag({ content: '#cap{position:fixed;inset:78px 16px auto;z-index:9;text-align:center;color:#fff;text-shadow:0 2px 12px rgba(2,12,26,.9),0 0 3px rgba(2,12,26,.8);font-weight:800;font-size:34px;line-height:1.22;text-wrap:balance;display:none}#cap small{display:block;font-size:18px;font-weight:600;line-height:1.4;margin-top:6px}*{animation:none!important}' });
  await p.evaluate(s => {
    document.body.append(Object.assign(document.createElement('div'), { id: 'cap' })); let q = [], clk = performance.now() + 500; window.requestAnimationFrame = f => (q.push(f), 1);
    const R = game.view.renderer, real = R.render; R.render = () => {}; const run = n => { while (n-- > 0) { clk += 16; q.splice(0).forEach(f => f(clk)); } };
    return new Promise(r => setTimeout(r, 300)).then(async () => {
      const at = () => document.body.dataset.at, fly = stop => {
        const d = game.dive, two = d.kind.id === 7, T = two ? .972 : 1.205, t = d.tick.bind(d); let on = 0; d.setCrouch(1); run(45); d.jump(game.twin ? .72 : 1); game.twin?.jump(game.twin.strength);
        d.tick = h => { if (d.phase === 'air') { if (!on && d.t >= .25) { d.press(); on = 1; } if (on === 1 && d.t >= T) { d.release(); on = 2; } if (on === 2 && d.vy < 0 && d.y + d.lowest() < -d.vy * .06) { d.press(); on = 3; } } t(h); };
        for (let i = 0; i < 900 && !stop(d); i++) run(1);
      };
      run(20); if (s.page) return game.go(s.page);
      if (s.at) { game.start(); run(130); if (s.kind === 7) { fly(() => at() === 'result'); game.second(); run(5); await new Promise(r => setTimeout(r, 1500)); run(90); } fly(d => s.at === 'result' ? at() === 'result' : d.phase === s.at && (s.at === 'air' ? d.t : game.since) >= s.t); }
      R.render = real; run(s.eyes ? 1 : 2); R.render = () => {}; q = []; document.getElementById('tip').textContent = '';
    });
  }, s);
  for (const l of process.env.L?.split(',') || LANGS) {
    const t = text(l), c = cap?.(t);
    await p.evaluate(([l, c, res]) => { const e = document.getElementById('lang'); e.value = l; e.onchange({ target: e }); if (res) game.again(); const k = document.getElementById('cap'); k.style.display = c ? 'block' : 'none'; if (c) { k.textContent = c[0]; k.append(Object.assign(document.createElement('small'), { textContent: c[1] })); } }, [l, c, s.at === 'result']);
    const dir = new URL(`../docs/store/play/${CODE[l]}/screenshots/`, import.meta.url).pathname; fs.mkdirSync(dir, { recursive: true }); await p.waitForTimeout(120); await p.screenshot({ path: `${dir}${s.name}.jpg`, type: 'jpeg', quality: 84 });
  }
  console.log(s.name, 'できた'); await p.close();
}
await b.close();
