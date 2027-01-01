// 言語ごとのページを書き出す。文章や見出しを変えたら npm run build
import fs from 'node:fs';
import { LANGS, RTL, SITE, text, urlOf } from '../js/i18n.js';
const root = new URL('../', import.meta.url), esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOC = { ja: 'ja_JP', en: 'en_US', es: 'es_ES', pt: 'pt_BR', de: 'de_DE', fr: 'fr_FR', it: 'it_IT', ko: 'ko_KR', 'zh-Hant': 'zh_TW', id: 'id_ID', ru: 'ru_RU', vi: 'vi_VN', tr: 'tr_TR', th: 'th_TH', ar: 'ar_AR', hi: 'hi_IN', bn: 'bn_BD', ur: 'ur_PK', sw: 'sw_KE', ta: 'ta_IN' };
const ver = Date.now().toString(36);
const li = n => `<li><div><h3 data-t="s${n}t"></h3><p data-t="s${n}"></p></div></li>`;
for (const l of LANGS) {
  const t = text(l), b = l === 'ja' ? '' : '../', title = esc(l === 'ja' ? '高飛び込み：水しぶきを消す10m飛込ゲーム' : `${t.title} – ${t.sub}`), d = esc(t.desc), img = `${SITE}og/${l}.jpg?5`;
  const html = `<!DOCTYPE html>
<html lang="${l}" dir="${RTL.includes(l) ? 'rtl' : 'ltr'}"${l === 'ja' ? '' : ` data-page="${l}"`}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${d}">
<meta name="theme-color" content="#0a1420">
<link rel="canonical" href="${urlOf(l)}">
${LANGS.map(x => `<link rel="alternate" hreflang="${x}" href="${urlOf(x)}">`).join('\n')}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(t.title)}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${urlOf(l)}">
<meta property="og:image" content="${img}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${title}">
<meta property="og:locale" content="${LOC[l]}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="${img}">
<link rel="icon" href="${b}og/icon.png">
<link rel="apple-touch-icon" href="${b}og/icon.png">
<link rel="stylesheet" href="${b}css/style.css?${ver}">
${['vendor/three.module.min.js', 'vendor/three.core.min.js', 'js/scene.js', 'js/diver.js', 'js/audio.js', 'js/i18n.js', 'js/words.js', 'js/sim.js', 'js/config.js'].map(f => `<link rel="modulepreload" href="${b}${f}">`).join('\n')}
</head>
<body data-at="title">
<canvas id="c"></canvas>
<section id="title">
<h1><span data-t="title">${esc(t.title)}</span><small data-t="sub">${esc(t.sub)}</small></h1>
<div class="acts"><button class="main" id="play" disabled><i></i><span data-t="play">${esc(t.play)}</span></button>
<button class="sub kind" id="pickBtn"><small data-t="pick">${esc(t.pick)}</small><b id="kindNow"></b></button>
<div class="row"><button class="sub" id="howBtn" data-t="how">${esc(t.how)}</button><select id="lang" data-a="lang"></select></div></div>
</section>
<section id="how"><div class="in">
<h2 data-t="how"></h2><p data-t="goal"></p>
<ol>${[1, 2, 3, 4].map(li).join('')}</ol>
<p class="fix" data-t="fix"></p><p id="pc" data-t="pc"></p>
<p class="safe" data-t="safety"></p>
<button class="main" id="howPlay" data-t="play"></button>
<div class="row" style="margin-top:14px"><button class="sub" id="howBack" data-t="back"></button></div>
</div></section>
<section id="pick"><div class="in"><h2 data-t="pick"></h2><ol id="dives"></ol><div class="row"><button class="sub" id="pickBack" data-t="back"></button></div></div></section>
<section id="result">
<div class="score"><div class="k" id="kindWas"></div><div class="l" data-t="splash"></div><div class="n"><bdi id="n"></bdi><small data-t="cm"></small></div><p class="msg"><b id="msg"></b></p><div id="jd"></div><div id="total"></div></div>
<div class="acts"><div class="facts" id="facts"></div><button class="main" id="again" data-t="again"></button><button class="sub" id="pace" hidden></button><div class="row"><button class="sub" id="change" data-t="pick"></button><button class="sub" id="share" data-t="share"></button></div></div>
</section>
<p id="tip"></p>
<button class="icon" id="home" data-a="home"><svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7M6.5 9.5V20h11V9.5"/></svg></button>
<button class="icon" id="mute" data-a="sound"><svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z"/><path class="w" d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="x" d="M16 9.5l5 5m0-5l-5 5"/></svg></button>
<button class="icon" id="gear" data-a="set"><svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg></button>
<div id="set" class="over" role="dialog" aria-modal="true" data-a="set"><div><h2 data-t="set"></h2>
<h3 data-t="who"></h3><div class="seg who">${[...'abcd'].map((c, i) => `<button data-o="who:${c}" aria-label="${i + 1}"><img src="${b}data/face-${c}.jpg" alt="" width="64" height="64" loading="lazy"></button>`).join('')}</div>
<h3 data-t="view"></h3><div class="seg"><button data-o="eyes:false" data-t="side"></button><button data-o="eyes:true" data-t="own"></button></div>
<h3 data-t="speed"></h3><div class="seg"><button data-o="slow:false" data-t="real"></button><button data-o="slow:true" data-t="slow"></button></div>
<h3 data-t="calm"></h3><div class="seg"><button data-o="calm:false" aria-label="×">×</button><button data-o="calm:true" aria-label="○">○</button></div>
<button class="sub" id="setClose" data-t="back"></button></div></div>
<div id="sheet" role="dialog" aria-modal="true"><div><a id="sx" target="_blank" rel="noopener">X</a><a id="sl" target="_blank" rel="noopener">LINE</a><a id="sf" target="_blank" rel="noopener">Facebook</a><a id="saveImg" download="tobikomi.jpg" data-t="save"></a><button id="copy" data-t="copy"></button><button class="close" id="sheetClose" data-t="back"></button></div></div>
<script type="module" src="${b}js/main.js"></script>
</body>
</html>
`;
  const dir = new URL(l === 'ja' ? './' : `${l}/`, root); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(new URL('index.html', dir), html);
}
fs.writeFileSync(new URL('.nojekyll', root), '');
console.log(LANGS.length, 'pages');
