// 共有用の画像を作る。リポジトリの1つ上を http://localhost:8123/ で配信してから  node tools/og.mjs [言語...]
import { createRequire } from 'node:module';
import { LANGS } from '../js/i18n.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = new URL('../og/', import.meta.url).pathname, want = process.argv.slice(2);
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, locale: 'ja-JP' });
const pose = o => p.evaluate(o => {
  const D = game.dive.constructor, d = new D(); d.setCrouch(1); d.jump(1); let on = 0;
  while (d.phase !== 'water') { d.step(.0005); if (d.phase === 'air') { if (!on && d.t > .25) { d.press(); on = 1; } if (on === 1 && d.t > .974) { d.release(); on = 2; } if (on === 2 && d.t > 1.72) { d.press(); on = 3; } } }
  for (let i = 0; i < o.sink; i++) d.tick(.001);
  game.dive = d; d.step = () => {}; game.go('play'); game.entered(); d.screen = -1e9; game.view.cut(); setInterval(() => { game.since = o.since; }, 1);
}, o);
const URL0 = 'http://localhost:8123/tobikomi/';
for (const l of want.length ? want : LANGS) {
  await p.goto(`${URL0}${l === 'ja' ? '' : l + '/'}?test`); await p.waitForSelector('body[data-ready]'); await pose({ sink: 95, since: .11 });
  await p.addStyleTag({ content: `#title::before,body::after{display:none!important}.icon{display:none!important}#title{display:block!important}#title .acts{display:none!important}
    #title h1{position:absolute!important;inset:0 auto 0 0!important;display:flex!important;flex-direction:column!important;align-self:stretch!important;height:630px;justify-content:center;align-items:flex-start;width:${['ja', 'zh-Hant'].includes(l) ? 560 : 590}px;max-width:none!important;margin:0!important;padding:0 44px;background:#0a4f8f;color:#fff;font-size:${['ja', 'zh-Hant'].includes(l) ? 88 : l === 'de' ? 68 : 76}px!important;text-align:start;line-height:1.14;gap:0!important}
    #title h1 i{display:inline!important}#title h1 small{color:#ffd9d2;font-size:.52em!important;margin:22px 0 0!important}` });
  await p.evaluate(() => { document.documentElement.dir = document.documentElement.dir; const h = document.querySelector('h1'); while (h.scrollWidth > h.clientWidth + 1) h.style.setProperty('font-size', parseFloat(getComputedStyle(h).fontSize) - 4 + 'px', 'important'); });
  await p.evaluate(() => { const v = game.view.cam; v.setViewOffset(2160, 1134, 185, 262, 1200, 630); }); await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}${l}.jpg`, type: 'jpeg', quality: 84 });
}
if (!want.length || want.includes('ja')) {
  await p.setViewportSize({ width: 256, height: 256 }); await p.setContent(`<body style="margin:0;background:#0a4f8f"><svg width="256" height="256" viewBox="0 0 256 256"><rect width="256" height="112" fill="#d9eef2"/><ellipse cx="128" cy="132" rx="62" ry="13" fill="none" stroke="#fff" stroke-width="7"/><path d="M128 20v62" stroke="#d99a6c" stroke-width="22" stroke-linecap="round"/><path d="M128 78v52" stroke="#e2402b" stroke-width="32"/></svg>`);
  await p.screenshot({ path: out + 'icon.png' });
}
await b.close();
