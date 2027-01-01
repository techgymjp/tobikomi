import { C, DIVES } from './config.js';
import { Dive, POSE, skeleton, turn, clamp, judge, judgePair } from './sim.js';
import * as snd from './audio.js';
import { LANGS, RTL, text, urlOf, pick, SITE } from './i18n.js';
import { createScene } from './scene.js';

// Androidアプリの時だけ、広告・戻るボタン・共有メニューの部品を足す。gateは、全画面の広告をはさんでから進む
const app = window.Capacitor?.isNativePlatform?.() ? await import('./app.js') : null, gate = f => app ? app.gate(f) : f();

const $ = id => document.getElementById(id), body = document.body;
const store = { get(k) { try { return localStorage.getItem('tobikomi.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('tobikomi.' + k, v); } catch {} } };
const q = new URLSearchParams(location.search);
// 設定。揺れを減らすは、端末の「視差を減らす」がオンなら最初から入れておく
const opt = { kind: clamp(parseInt(q.get('dive') || store.get('kind')) || 2, 1, 7), who: 'abcd'.includes(store.get('who') || '-') ? store.get('who') : 'a', eyes: store.get('eyes') === '1', slow: store.get('slow') === '1', calm: store.get('calm') === null ? matchMedia('(prefers-reduced-motion:reduce)').matches : store.get('calm') === '1' };
const urlSpeed = parseFloat(q.get('speed')); let speed;
const setSpeed = () => { speed = clamp(urlSpeed || (opt.slow ? 1 / 3 : C.timeScale), .1, 1); }; setSpeed();
const kind = () => DIVES[opt.kind - 1], bestKey = k => `best${k}.${opt.kind}${speed < 1 ? '.s' : ''}`;
if (store.get('best') && !store.get('best.2')) store.set('best.2', store.get('best'));
const mobile = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1 && innerWidth < 900;
if (mobile) body.classList.add('touch');

// ── 言葉 ──
const root = new URL('../', import.meta.url).pathname;
let lang = document.documentElement.dataset.page || store.get('lang') || (navigator.languages || [navigator.language]).map(pick).find(Boolean) || 'en', t;
if (!LANGS.includes(lang)) lang = 'en';
$('lang').innerHTML = LANGS.map(l => `<option value="${l}">${text(l).name}</option>`).join('');
function setLang(l) {
  lang = l; t = text(l); const h = document.documentElement; h.lang = l; h.dir = RTL.includes(l) ? 'rtl' : 'ltr';
  document.title = `${t.title}${l === 'ja' ? '：' : ' – '}${t.sub}`; $('lang').value = l;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t[e.dataset.t];
  // 日本語と中国語の題名は、1文字ずつ縦に積む
  if (l === 'ja' || l === 'zh-Hant') for (const e of document.querySelectorAll('h1 [data-t]')) { const s = e.textContent; e.setAttribute('aria-label', s); e.innerHTML = s.match(/[0-9a-z]+|./g).map(c => `<i aria-hidden="true">${c}</i>`).join(''); }
  for (const e of document.querySelectorAll('[data-a]')) e.setAttribute('aria-label', t[e.dataset.a]);
  app?.setLang(l); paint();
}
// 技の一覧と設定の、選ばれている所を描き直す
const note = id => (!opt.eyes && t['m' + id]) || t['n' + id];      // コツ。見え方に合わせる
function paint() {
  $('kindNow').textContent = t['d' + opt.kind];
  $('dives').innerHTML = DIVES.map(d => { const b = store.get(`bestP.${d.id}`); return `<li><button data-k="${d.id}" class="${d.id === opt.kind ? 'on' : ''}"><b>${t['d' + d.id]}</b><span>${note(d.id)}</span><em><bdi>${d.code}</bdi><i>×${d.dd.toFixed(1)}</i>${b ? `<u><bdi>${b}</bdi> ${t.points}</u>` : ''}</em></button></li>`; }).join('');
  for (const b of document.querySelectorAll('#set [data-o]')) { const [k, v] = b.dataset.o.split(':'); b.setAttribute('aria-pressed', String(opt[k]) === v); }
}
$('lang').onchange = e => { setLang(e.target.value); store.set('lang', lang); if (!app) try { history.replaceState(null, '', root + (lang === 'ja' ? '' : lang + '/') + location.search); } catch {} };
setLang(lang);

// 遊び方の絵は、ゲームの体の形をそのまま線にする
function figure(pose, angle, extra) {
  const sk = skeleton(pose), P = v => { const [x, y] = turn(v, angle); return `${(52 + x * 36).toFixed(1)} ${(52 - y * 36).toFixed(1)}`; };
  const L = (w, c, ...n) => `<path d="M${P(sk[n[0]].a)}${n.map(k => 'L' + P(sk[k].b)).join('')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const [hx, hy] = P(sk.head.b).split(' ');
  return `<svg viewBox="0 0 104 104" aria-hidden="true">${L(6, '#c98556', 'thigh', 'shin', 'foot')}${L(10, '#17305f', 'low', 'up')}<circle cx="${hx}" cy="${hy}" r="5.5" fill="#2b1d1a"/>${L(4.5, '#d99a6c', 'uarm', 'farm', 'hand')}${extra}</svg>`;
}
const A = d => `<path d="${d}" fill="none" stroke="#0a4f8f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`, dot = (r, f = '#0a4f8f') => `<circle cx="86" cy="80" r="${r}" fill="${f}"/>`;
const art = [
  figure(POSE.crouch, 0, A('M80 28v44m-6-7l6 7 6-7') + A('M94 72V24m-6 7l6-7 6 7')),
  figure(POSE.tuck, 60, `<circle cx="86" cy="80" r="12" fill="none" stroke="#0a4f8f" stroke-width="3"/>` + dot(7) + A('M20 40a36 36 0 0 1 46-22m-9-4l9 4-5 9')),
  figure(POSE.straight, 160, A('M86 92V68m-6 7l6-7 6 7')),
  figure(POSE.straight, 180, '<rect y="94" width="104" height="10" fill="#2aa5d0"/>' + dot(7) + A('M86 64v-6m13 11l4-4m-30 4l-4-4')),
];
document.querySelectorAll('#how li').forEach((li, i) => li.insertAdjacentHTML('afterbegin', art[i]));

// ── 画面の切り替え ──
let view = null;
let dive = new Dive(kind()), twin = null, firstDive = null, since2 = null, at = 'title', since = null, wall = 0, shown = false, rate = speed, cheered = false;
let faces = true, intro = 9, outro = 0;      // faces：開いて最初の1本だけ、顔の場面を見せる
// 顔に寄る場面の時間。introは構えてから、outroは浮いてから
let marks = null, shot = null, shotFile = null;
// 空中からのやり直し（アプリだけ）：踏み切った瞬間を取っておき、戻した後は指が触れるまで止めておく
let mark = null, frozen = false, redone = false, undo = [];
// BGM：題名では普通に、構えの間は小さく。踏み切ったら消し、結果が出たら静かに戻す
const BGM = { title: .5, how: .4, pick: .4, play: .26, result: .36 };
const go = s => { at = s; body.dataset.at = s; snd.level('bgm', BGM[s], s === 'result' ? 1.2 : .6); app?.at(s); };
function reset() { dive = new Dive(kind()); twin = kind().pair && firstDive ? firstDive.echo() : null; since2 = null; marks = shot = shotFile = null; view?.pair(!!twin); since = null; shown = cheered = false; outro = 0; intro = faces ? 0 : 9; mark = null; frozen = redone = false; undo = []; if (app) dive.onLeave = () => { mark = [copy(dive), twin && copy(twin)]; }; rate = speed; finger = null; keyCrouch = 0; snd.level('under', 0); snd.level('wind', 0); snd.level('crowd', .5, .4); }
// 技のこつは、その技を初めて飛ぶ時から2回まで、構えている間だけ出す
function tip() { const k = 'tip.' + opt.kind, n = +store.get(k) || 0, second = twin !== null, on = n < 2 && (!kind().pair || second); $('tip').textContent = on ? note(opt.kind) : ''; if (on) store.set(k, n + 1); }
function copy(d) {
  const g = Object.assign(Object.create(Object.getPrototypeOf(d)), d, { log: d.log.slice(), script: d.script?.slice(), vel: { ...d.vel } }); delete g.onLeave;
  if (g.log.at(-1)?.[1] === 'press') g.log.push([g.clock, 'release']);      // 早く触れて踏み切った時。丸まる所は取り消しておく
  return g;
}
function redo() {
  if (!mark) return; for (const [k, v] of undo) store.set(k, v); undo = []; [dive, twin] = mark; mark = null; redone = frozen = true;
  since = since2 = marks = shot = shotFile = null; shown = cheered = skipTap = false; outro = 0; intro = 9; rate = speed; finger = null; view.pair(!!twin);
  for (const k of ['under', 'wind']) snd.level(k, 0); $('tip').textContent = app.words.go; go('play'); snd.level('bgm', 0, .12); snd.level('crowd', .03, .5); view.cut(false); last = drawn = 0;
}
function start() { snd.unlock(); snd.play('click'); store.set('seen', 1); reset(); tip(); go('play'); view.cut(faces); last = drawn = 0; }
$('play').onclick = () => { snd.unlock(); store.get('seen') ? gate(start) : (snd.play('click'), go('how'), $('how').scrollTop = 0); };
$('howBtn').onclick = () => { snd.unlock(); snd.play('click'); go('how'); $('how').scrollTop = 0; };
$('howPlay').onclick = () => gate(start);
$('again').onclick = () => gate(() => { firstDive = kind().pair && !firstDive ? dive : null; start(); });      // 二人同時は、1本目のあとに2本目を重ねる
let pickFrom = 'title';
// 実際の速さで3回続けてしぶきが消えなかったら、ゆっくりの練習をすすめる。ゆっくりで消えたら、実際の速さをすすめる
let misses = 0;
function pace(r, one) {
  if (r.clean) misses = 0; else if (speed === 1) misses++;
  const to = one || urlSpeed ? null : speed === 1 ? misses >= 3 && 'trySlow' : r.clean && 'tryReal'; $('pace').hidden = !to; if (to) $('pace').textContent = t[to];
}
$('pace').onclick = () => gate(() => { opt.slow = !opt.slow; store.set('slow', opt.slow ? '1' : '0'); misses = 0; setSpeed(); paint(); firstDive = null; start(); });
const openPick = () => { pickFrom = at; snd.unlock(); snd.play('click'); paint(); go('pick'); $('pick').scrollTop = 0; };
$('pickBtn').onclick = $('change').onclick = openPick; $('pickBack').onclick = () => { snd.play('click'); const f = () => { firstDive = null; reset(); go('title'); last = 0; }; pickFrom === 'result' ? gate(f) : f(); };
$('dives').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; opt.kind = +b.dataset.k; store.set('kind', opt.kind); firstDive = null; paint(); store.get('seen') ? gate(start) : (snd.play('click'), reset(), go('how'), $('how').scrollTop = 0); };
// ── 設定 ──
const busy = async f => { $('set').classList.add('busy'); try { await f(); return true; } catch { return false; } finally { $('set').classList.remove('busy'); } };
$('gear').onclick = () => { snd.unlock(); snd.play('click'); paint(); $('set').classList.add('on'); $('setClose').focus({ preventScroll: true }); $('set').firstElementChild.scrollTop = 0; };
$('setClose').onclick = () => { $('set').classList.remove('on'); $('gear').focus(); }; $('set').onclick = e => { if (e.target === $('set')) $('setClose').click(); };
for (const b of document.querySelectorAll('#set [data-o]')) b.onclick = async () => {
  if ($('set').classList.contains('busy')) return; const [k, v] = b.dataset.o.split(':'), val = v === 'true' ? true : v === 'false' ? false : v; if (opt[k] === val) return; snd.play('click');
  if (k === 'who' && !await busy(() => view.setDiver(val))) return; if (k === 'eyes' && val && !await busy(() => view.loadOwn())) return;
  opt[k] = val; store.set(k, val === true ? '1' : val === false ? '0' : val); setSpeed(); rate = speed; view.calm(opt.calm); body.classList.toggle('calm', opt.calm); paint();
};
$('howBack').onclick = () => { snd.play('click'); gate(() => { go('title'); last = 0; }); };
$('home').onclick = () => { snd.play('click'); gate(() => { firstDive = null; reset(); go('title'); }); };
// 飛んでいる途中で別のアプリに切り替えたら、戻った時に構えからやり直す
document.addEventListener('visibilitychange', () => { if (document.hidden && at === 'play' && since === null && dive.phase !== 'ready' && !frozen) { const r = redone; reset(); redone = r; view.cut(false); } });
go('title'); addEventListener('pointerup', () => { if (snd.ready() && !document.hidden) snd.unlock(); });      // どこに触れても曲が始まる
let muted = store.get('mute') === '1'; const setMute = () => { snd.mute(muted); $('mute').classList.toggle('off', muted); $('mute').setAttribute('aria-pressed', muted); };
$('mute').onclick = () => { muted = !muted; store.set('mute', muted ? '1' : '0'); setMute(); snd.unlock(); }; setMute();

// ── 操作 ──
// 指の時刻まで計算を進めてから操作を当てる。実際の速さでは、1コマ分のずれでも結果が変わるため
function sync(ts) { if (at !== 'play' || !last || since !== null || !(ts > last) || ts - last > 50) return; const dt = (ts - last) / 1000; last = ts; advance(dt); }
let skipTap = false, finger = null, keyCrouch = 0, keyAt = 0; const keys = new Set();
const crowdHush = () => snd.level('crowd', .06, .25);
function jump(s) { $('tip').textContent = ''; dive.jump(s); if (twin) twin.jump(twin.strength); snd.level('bgm', 0, .12); snd.play('push', .8); snd.play('cheer', .22, 0, 1.05); snd.level('crowd', .03, .5); }
const cv = $('c');
cv.addEventListener('pointerdown', e => {
  if (at === 'play' && outro > .25) { e.preventDefault(); skipTap = true; return; }      // 顔の場面は、触れれば飛ばせる
  if (at !== 'play' || since !== null) return; e.preventDefault(); snd.unlock(); intro = 9; sync(e.timeStamp); if (since !== null) return;
  try { cv.setPointerCapture(e.pointerId); } catch {}
  const f = { id: e.pointerId, x: e.clientX, y: e.clientY, low: e.clientY, lowAt: e.timeStamp, t: e.timeStamp, steer0: dive.steerTo };
  if (frozen) thaw(f); else if (dive.phase !== 'ready') f.act = dive.press();
  finger = f;
});
cv.addEventListener('pointermove', e => {
  const f = finger; if (!f || f.id !== e.pointerId || at !== 'play') return;
  if (dive.phase === 'ready') {
    if (e.clientY >= f.low) { f.low = e.clientY; f.lowAt = e.timeStamp; }
    const k = clamp((f.low - f.y) / (innerHeight * .14), 0, 1); if (e.clientY >= f.low - 6) { dive.setCrouch(k); if (k > .1) crowdHush(); }
    f.pull = k; f.rise = f.low - e.clientY;
    if (k > .2 && f.rise > innerHeight * .09) flick(f, e.timeStamp);
  } else if (dive.opened) {
    const dx = e.clientX - f.x; f.moved ||= Math.abs(dx) > 12;
    if (f.moved) { if (f.act === 'tap') { dive.untap(); f.act = null; } dive.steerTowards(f.steer0 + dx / Math.min(innerWidth, 480) * C.steerDrag); }
  }
});
function thaw(f) { frozen = false; $('tip').textContent = ''; if (!dive.kind.straight) f.act = dive.press(); }
function flick(f, now) { const v = f.rise / Math.max(16, now - f.lowAt) * 1000 / innerHeight; jump(.45 * Math.min(1, f.pull * 1.3) + .55 * clamp(v / .7, 0, 1)); f.wait = true; }
function up(e) {
  const f = finger; if (!f || f.id !== e.pointerId) return; if (at === 'play') sync(e.timeStamp); finger = null; if (at !== 'play') return;
  if (dive.phase === 'ready') { if (e.type === 'pointerup' && f.pull > .2 && f.rise > 10) flick(f, e.timeStamp); else dive.setCrouch(0); }
  else dive.release();
}
cv.addEventListener('pointerup', () => { if (skipTap) { skipTap = false; if (at === 'play' && outro && !shown) show(); } }); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.code === 'Escape' && $('set').classList.contains('on')) return $('setClose').click();
  if (e.code === 'Escape' && $('sheet').classList.contains('on')) return closeSheet();
  if (at === 'result' && e.code === 'Space' && !e.repeat && !$('sheet').classList.contains('on') && (e.target === body || e.target === $('again'))) { e.preventDefault(); return $('again').click(); }
  if (at !== 'play' || !['Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
  e.preventDefault(); if (e.repeat) return; if (outro > .25 && !shown && e.code === 'Space') return show(); intro = 9; sync(e.timeStamp); keys.add(e.code); snd.unlock();
  if (e.code === 'ArrowUp' && dive.phase === 'ready' && keyCrouch > .2) jump(keyCrouch);
  if (e.code === 'Space') frozen ? thaw({}) : dive.phase !== 'ready' && dive.press();
});
addEventListener('keyup', e => { if (at !== 'play') return void keys.delete(e.code); sync(e.timeStamp); keys.delete(e.code); if (e.code === 'ArrowDown' && dive.phase === 'ready' && keyCrouch > .2) jump(keyCrouch); if (e.code === 'Space') dive.release(); });
addEventListener('blur', () => { keys.clear(); if (finger) { finger = null; dive.phase === 'ready' ? dive.setCrouch(0) : dive.release(); } });

// ── 入水 ──
function hitSound(r, k) {
  if (r.clean) return snd.play('rip', 1.1 * k); const v = clamp(r.cm / 220, .18, 1);
  snd.play('splash', (.35 + v * .75) * k, 0, 1.25 - v * .45); if (r.cm < 60) snd.play('plop', .8 * k); if (r.spread > 35) snd.play('slap', k);
}
function entered() {
  const r = dive.result; since = 0; view.entry(dive.entryX, r);
  snd.level('wind', 0, .02); snd.level('crowd', 0, .02);
  hitSound(r, 1); snd.level('under', r.clean ? .9 : .5, r.clean ? .06 : .2);
  const k = bestKey(''), b = parseInt(store.get(k)); if (!b || r.cm < b) { undo.push([k, b || '']); store.set(k, r.cm); }
}
function show() {
  const r = dive.result, one = kind().pair && !twin;
  marks = one ? null : twin ? judgePair(twin.result, r, kind().dd) : judge(r, kind().dd);
  $('jd').innerHTML = marks ? marks.groups.map((g, i) => `<div>${twin ? `<small>${[t.first, t.second, t.gap][i]}${i === 2 ? ` <bdi>${marks.gap.toFixed(2)}</bdi> ${t.sec}` : ''}</small>` : ''}<p>${g.map(x => `<span class="${x.out ? 'out' : ''}">${x.v.toFixed(1)}</span>`).join('')}</p></div>`).join('') : '';
  $('total').innerHTML = marks ? `<small>${t.judges}</small> <bdi>${marks.total.toFixed(2)}</bdi> <small>${t.points}</small>` : ''; $('kindWas').textContent = t['d' + opt.kind] + (kind().pair ? ` – ${one ? t.first : t.second}` : '') + (redone ? ` – ${app.words.redone}` : '');
  if (marks && speed === 1 && marks.total > (parseFloat(store.get(bestKey('P'))) || 0)) undo.push([bestKey('P'), store.get(bestKey('P')) || '']), store.set(bestKey('P'), marks.total.toFixed(2));
  body.classList.toggle('two', !!twin);
  $('again').textContent = one ? t.second : t.again; makeCard();
 shown = true; faces = false; snd.level('under', .12, .5); snd.level('crowd', .3, .8);
  $('n').textContent = r.cm; $('msg').textContent = r.clean ? t.clean : r.cm >= C.wetLine ? t.fail : t.small;
  $('result').classList.toggle('fail', r.cm >= C.wetLine);
  const f = (a, s, x = '') => `<span>${a}: <b class="${s === 'ok' ? 'ok' : ''}">${t[s]}</b>${x}</span>`;
  $('facts').innerHTML = f(t.s3t, r.open, ` <bdi>${Math.round(r.spread)}°</bdi>`) + f(t.s4t, r.hand) + `<span>${t.best}: <bdi>${store.get(bestKey(''))} ${t.cm}</bdi></span>`;
  pace(r, one); app?.result(!r.clean && !redone); go('result');
}

// 入水の瞬間を、水の上と下の半分ずつで切り取った絵にする
function makeCard() {
  if (!shot) return; const c = shot, x = c.getContext('2d'), W = c.width, H = c.height, rtl = document.documentElement.dir === 'rtl', L = rtl ? W - 60 : 60, E = rtl ? 60 : W - 60, font = (w, s) => { x.font = `${w} ${s}px system-ui,-apple-system,"Hiragino Sans","Noto Sans JP","Noto Sans",sans-serif`; };
  const g = x.createLinearGradient(0, H - 420, 0, H); g.addColorStop(0, 'rgba(4,18,34,0)'); g.addColorStop(.55, 'rgba(4,18,34,.72)'); g.addColorStop(1, 'rgba(4,18,34,.9)'); x.fillStyle = g; x.fillRect(0, H - 420, W, 420);
  const fit = (s, w, size, max) => { font(w, size); while (x.measureText(s).width > max && size > 20) font(w, size -= 2); };
  x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = 'start'; x.fillStyle = '#fff'; let s = `${t.splash} ${dive.result.cm} ${t.cm}`; fit(s, 800, 104, W - 120); x.fillText(s, L, H - 168);
  s = t['d' + opt.kind] + (marks ? `  ${marks.total.toFixed(2)} ${t.points}` : ''); fit(s, 600, 46, W - 120); x.fillText(s, L, H - 98);
  x.fillStyle = '#bfe3f5'; fit(t.title, 600, 36, W * .6); x.fillText(t.title, L, H - 42); x.textAlign = 'end'; font(600, 36); x.fillText('#techgym', E, H - 42);
  c.toBlob(b => { if (b) { shotFile = new File([b], 'tobikomi.jpg', { type: 'image/jpeg' }); URL.revokeObjectURL($('saveImg').href); $('saveImg').href = URL.createObjectURL(b); } }, 'image/jpeg', .9);
}
function snap() { shot = document.createElement('canvas'); shot.width = 1080; shot.height = 1350; view.grab(shot.getContext('2d'), 1080, 1350); }

// ── シェア ──
const shareText = () => `${t.title}${lang === 'ja' ? '：' : ' – '}${t.sub}\n${t['d' + opt.kind]}${marks ? ` ${marks.total.toFixed(2)} ${t.points}` : ''}\n${t.splash} ${dive.result.cm} ${t.cm}${dive.result.clean ? ' – ' + t.clean : ''}${redone ? `\n${app.words.redone}` : ''}\n#techgym`;
const closeSheet = () => { $('sheet').classList.remove('on'); $('share').focus(); };
$('share').onclick = async () => {
  const url = urlOf(lang), txt = shareText(); snd.play('click'); if (app && await app.share(txt, url)) return;
  if (mobile && navigator.share) { try { const files = shotFile ? [shotFile] : null; await navigator.share(files && navigator.canShare?.({ files }) ? { files, text: `${txt}\n${url}` } : { text: txt, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const T = encodeURIComponent(txt), U = encodeURIComponent(url);
  $('sx').href = `https://x.com/intent/post?text=${T}&url=${U}`; $('sf').href = `https://www.facebook.com/sharer/sharer.php?u=${U}`; $('sl').href = `https://social-plugins.line.me/lineit/share?url=${U}&text=${T}`;
  $('copy').textContent = t.copy; $('sheet').classList.add('on'); $('sx').focus();
};
$('copy').onclick = async () => {
  const s = `${shareText()}\n${urlOf(lang)}`;
  try { await navigator.clipboard.writeText(s); } catch { const a = document.createElement('textarea'); a.value = s; body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  $('copy').textContent = t.copied;
};
$('sheetClose').onclick = closeSheet; $('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };

// ── 毎フレーム ──
let last = 0, drawn = 0, skip = 0;
let ownNow = false;
function frame(now) {
  requestAnimationFrame(frame); if (at === 'how' || at === 'pick') return;
  if (at === 'title' && mobile && (skip ^= 1)) return;      // タイトルでは半分の回数だけ描いて、電池を節約する
  const dt = last ? clamp((now - last) / 1000, 0, .05) : 1 / 60; if (at === 'play' && drawn && !outro) view.measure((now - drawn) / 1000); last = Math.max(last, now); drawn = now;
  advance(dt); const face = at === 'play' && since === null && dive.phase === 'ready' && intro < C.introTime ? 'calm' : outro && (at === 'play' || (at === 'result' && innerWidth >= 1000 && innerHeight > 620)) ? (dive.result.clean ? 'good' : dive.result.cm < C.wetLine ? 'ok' : 'bad') : null, own = opt.eyes && at === 'play' && since === null && !face; if (own !== ownNow) body.classList.toggle('own', ownNow = own);
  view.draw(dt, wall, dive, at === 'title' ? 'title' : 'play', since, { eyes: opt.eyes, g: twin, since2, face, by: at === 'result' ? .25 + 100 / innerWidth : 0, quick: !!finger || keys.size > 0 || dive.phase !== 'ready' });
  if (since !== null && !shot && since > (dive.result.clean ? .13 : .3)) snap();
}
function advance(dt) {
  wall += dt; if (frozen || at === 'title' || at === 'how' || at === 'pick') return;
  if (at === 'play' && dive.phase === 'ready' && keys.has('ArrowDown')) { keyCrouch = Math.min(1, keyCrouch + dt * 2.4); dive.setCrouch(keyCrouch); crowdHush(); }
  if (keys.has('ArrowLeft') || keys.has('ArrowRight')) dive.steerTowards(dive.steerTo + (keys.has('ArrowRight') ? 1 : -1) * dt * 26);
  if (at === 'play' && since === null) intro += dt;
  if (since !== null) { rate = since < .3 ? speed : Math.min(1, rate + dt * 2.2); since += dt * rate; }
  if (since2 !== null) since2 += dt * rate;
  if (twin) { if (twin.phase === 'ready') twin.setCrouch(dive.crouchTo); const w = twin.phase; twin.step(dt * rate); if (w === 'air' && twin.phase === 'water') { since2 = 0; view.entry2(twin.entryX, twin.result); hitSound(twin.result, .8); } }
  const was = dive.phase; dive.step(dt * rate);
  if (was === 'push' && dive.phase === 'air' && finger?.wait) { finger.wait = false; if (!dive.kind.straight) finger.act = dive.press(); }   // はじいた指を離さずにいれば、そのまま丸まる
  if (dive.phase === 'air') snd.level('wind', clamp((dive.t * 9.8) / 14, .05, 1) * .8, .08);
  if (was === 'air' && dive.phase === 'water') { entered(); dive.screen = 0; }
  if (since !== null) {
    dive.screen += dt; const r = dive.result;
    if (!cheered && dive.screen >= C.cheerDelay) { cheered = true; if (r.clean) snd.play('cheer', 1); else if (r.cm < C.wetLine) snd.play('clap', .5, .5); }
    // 水の中を見届けたら、浮いてきた所へ切り替えて顔に寄る。そのあと結果を出す
    if (!faces && !outro) { if (!shown && (!twin || since2 !== null) && dive.screen > (r.clean ? 2.3 : 1.9)) show(); }
    else if (!outro && (!twin || since2 !== null) && dive.screen > (r.clean ? 1.9 : 1.6)) { outro = .001; for (const d of [dive, twin]) for (let i = 0; d && d.t < 3.4 && i < 80; i++) d.step(.05); snd.level('under', .12, .2); snd.level('crowd', .3, .5); }
    else if (outro) { outro += dt; if (!shown && outro > C.outroTime) show(); }
  }
}
// 確認と、紹介画像を作る時に使う入口
/* @web-only */ if (q.has('test')) window.game = { opt, fake() { twin = firstDive = dive; show(); }, again: show, second() { firstDive = dive; start(); }, get twin() { return twin; }, get marks() { return marks; }, get shot() { return shot; }, get shotFile() { return shotFile; }, get dive() { return dive; }, set dive(d) { dive = d; }, advance, get view() { return view; }, go, entered, start, C, get since() { return since; }, set since(s) { since = s; }, get wall() { return wall; } };

// ── 読み込み：音と絵がすべてそろってから始められる ──
const part = [0, 0], bar = (i, p) => { part[i] = p; $('play').style.setProperty('--p', part[0] * .7 + part[1] * .3); };
view = await createScene($('c'), { mobile, who: opt.who, base: new URL('../data/', import.meta.url).href, progress: p => bar(0, p) });
view.warm(dive); view.calm(opt.calm); body.classList.toggle('calm', opt.calm); if (opt.eyes) await view.loadOwn().catch(() => { opt.eyes = false; paint(); }); requestAnimationFrame(frame);
await snd.load(p => bar(1, p)).catch(() => {});
$('play').disabled = false; body.dataset.ready = 1;
app?.boot({ redo, at: () => at });
