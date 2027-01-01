import { C } from './config.js';
import { Dive, POSE, skeleton, turn, clamp } from './sim.js';
import * as snd from './audio.js';
import { LANGS, RTL, text, urlOf, pick, SITE } from './i18n.js';
import { createScene } from './scene.js';

const $ = id => document.getElementById(id), body = document.body;
const store = { get(k) { try { return localStorage.getItem('tobikomi.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('tobikomi.' + k, v); } catch {} } };
const q = new URLSearchParams(location.search);
const speed = clamp(parseFloat(q.get('speed')) || C.timeScale, .1, 1);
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
}
$('lang').onchange = e => { setLang(e.target.value); store.set('lang', lang); try { history.replaceState(null, '', root + (lang === 'ja' ? '' : lang + '/') + location.search); } catch {} };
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
let dive = new Dive(), at = 'title', since = null, wall = 0, shown = false, rate = speed, cheered = false;
let best = parseInt(store.get('best')) || null;
// BGM：題名では普通に、構えの間は小さく。踏み切ったら消し、結果が出たら静かに戻す
const BGM = { title: .5, how: .4, play: .26, result: .36 };
const go = s => { at = s; body.dataset.at = s; snd.level('bgm', BGM[s], s === 'result' ? 1.2 : .6); };
function reset() { dive = new Dive(); since = null; shown = cheered = false; rate = speed; finger = null; keyCrouch = 0; snd.level('under', 0); snd.level('wind', 0); snd.level('crowd', .5, .4); }
function start() { snd.unlock(); snd.play('click'); store.set('seen', 1); reset(); go('play'); last = drawn = 0; }
$('play').onclick = () => { snd.unlock(); store.get('seen') ? start() : (snd.play('click'), go('how'), $('how').scrollTop = 0); };
$('howBtn').onclick = () => { snd.unlock(); snd.play('click'); go('how'); $('how').scrollTop = 0; };
$('howPlay').onclick = $('again').onclick = start;
$('howBack').onclick = () => { snd.play('click'); go('title'); last = 0; };
$('home').onclick = () => { snd.play('click'); reset(); go('title'); };
go('title'); addEventListener('pointerup', () => { if (snd.ready() && !document.hidden) snd.unlock(); });      // どこに触れても曲が始まる
let muted = store.get('mute') === '1'; const setMute = () => { snd.mute(muted); $('mute').classList.toggle('off', muted); $('mute').setAttribute('aria-pressed', muted); };
$('mute').onclick = () => { muted = !muted; store.set('mute', muted ? '1' : '0'); setMute(); snd.unlock(); }; setMute();

// ── 操作 ──
// 指の時刻まで計算を進めてから操作を当てる。実際の速さでは、1コマ分のずれでも結果が変わるため
function sync(ts) { if (at !== 'play' || !last || since !== null || !(ts > last) || ts - last > 50) return; const dt = (ts - last) / 1000; last = ts; advance(dt); }
let finger = null, keyCrouch = 0, keyAt = 0; const keys = new Set();
const crowdHush = () => snd.level('crowd', .06, .25);
function jump(s) { dive.jump(s); snd.level('bgm', 0, .12); snd.play('push', .8); snd.play('cheer', .22, 0, 1.05); snd.level('crowd', .03, .5); }
const cv = $('c');
cv.addEventListener('pointerdown', e => {
  if (at !== 'play' || since !== null) return; e.preventDefault(); snd.unlock(); sync(e.timeStamp); if (since !== null) return;
  try { cv.setPointerCapture(e.pointerId); } catch {}
  const f = { id: e.pointerId, x: e.clientX, y: e.clientY, low: e.clientY, lowAt: e.timeStamp, t: e.timeStamp, steer0: dive.steerTo };
  if (dive.phase !== 'ready') f.act = dive.press();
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
function flick(f, now) { const v = f.rise / Math.max(16, now - f.lowAt) * 1000 / innerHeight; jump(.45 * Math.min(1, f.pull * 1.3) + .55 * clamp(v / .7, 0, 1)); f.wait = true; }
function up(e) {
  const f = finger; if (!f || f.id !== e.pointerId) return; if (at === 'play') sync(e.timeStamp); finger = null; if (at !== 'play') return;
  if (dive.phase === 'ready') { if (e.type === 'pointerup' && f.pull > .2 && f.rise > 10) flick(f, e.timeStamp); else dive.setCrouch(0); }
  else dive.release();
}
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.code === 'Escape' && $('sheet').classList.contains('on')) return closeSheet();
  if (at === 'result' && e.code === 'Space' && !e.repeat && !$('sheet').classList.contains('on') && (e.target === body || e.target === $('again'))) { e.preventDefault(); return start(); }
  if (at !== 'play' || !['Space', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return;
  e.preventDefault(); if (e.repeat) return; sync(e.timeStamp); keys.add(e.code); snd.unlock();
  if (e.code === 'ArrowUp' && dive.phase === 'ready' && keyCrouch > .2) jump(keyCrouch);
  if (e.code === 'Space' && dive.phase !== 'ready') dive.press();
});
addEventListener('keyup', e => { if (at !== 'play') return void keys.delete(e.code); sync(e.timeStamp); keys.delete(e.code); if (e.code === 'ArrowDown' && dive.phase === 'ready' && keyCrouch > .2) jump(keyCrouch); if (e.code === 'Space') dive.release(); });
addEventListener('blur', () => { keys.clear(); if (finger) { finger = null; dive.phase === 'ready' ? dive.setCrouch(0) : dive.release(); } });

// ── 入水 ──
function entered() {
  const r = dive.result; since = 0; view.entry(dive.entryX, r);
  snd.level('wind', 0, .02); snd.level('crowd', 0, .02);
  if (r.clean) { snd.play('rip', 1.1); snd.level('under', .9, .06); }
  else {
    const v = clamp(r.cm / 220, .18, 1); snd.play('splash', .35 + v * .75, 0, 1.25 - v * .45); if (r.cm < 60) snd.play('plop', .8);
    if (r.spread > 35) snd.play('slap', 1); snd.level('under', .5, .2);
  }
  if (best === null || r.cm < best) { best = r.cm; store.set('best', best); }
}
function show() {
  const r = dive.result; shown = true; snd.level('under', .12, .5); snd.level('crowd', .3, .8);
  $('n').textContent = r.cm; $('msg').textContent = r.clean ? t.clean : r.cm >= C.wetLine ? t.fail : t.small;
  $('result').classList.toggle('fail', r.cm >= C.wetLine);
  const f = (a, s, x = '') => `<span>${a}: <b class="${s === 'ok' ? 'ok' : ''}">${t[s]}</b>${x}</span>`;
  $('facts').innerHTML = f(t.s3t, r.open, ` <bdi>${Math.round(r.spread)}°</bdi>`) + f(t.s4t, r.hand) + `<span>${t.best}: <bdi>${best} ${t.cm}</bdi></span>`;
  go('result');
}

// ── シェア ──
const shareText = () => `${t.title}${lang === 'ja' ? '：' : ' – '}${t.sub}\n${t.splash} ${dive.result.cm} ${t.cm}${dive.result.clean ? ' – ' + t.clean : ''}\n#techgym`;
const closeSheet = () => { $('sheet').classList.remove('on'); $('share').focus(); };
$('share').onclick = async () => {
  const url = urlOf(lang), txt = shareText(); snd.play('click');
  if (mobile && navigator.share) { try { await navigator.share({ text: txt, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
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
function frame(now) {
  requestAnimationFrame(frame); if (at === 'how') return;
  if (at === 'title' && mobile && (skip ^= 1)) return;      // タイトルでは半分の回数だけ描いて、電池を節約する
  const dt = last ? clamp((now - last) / 1000, 0, .05) : 1 / 60; if (at === 'play' && drawn) view.measure((now - drawn) / 1000); last = Math.max(last, now); drawn = now;
  advance(dt); view.draw(dt, wall, dive, at === 'title' ? 'title' : 'play', since);
}
function advance(dt) {
  wall += dt; if (at === 'title' || at === 'how') return;
  if (at === 'play' && dive.phase === 'ready' && keys.has('ArrowDown')) { keyCrouch = Math.min(1, keyCrouch + dt * 2.4); dive.setCrouch(keyCrouch); crowdHush(); }
  if (keys.has('ArrowLeft') || keys.has('ArrowRight')) dive.steerTowards(dive.steerTo + (keys.has('ArrowRight') ? 1 : -1) * dt * 26);
  if (since !== null) { rate = since < .3 ? speed : Math.min(1, rate + dt * 2.2); since += dt * rate; }
  const was = dive.phase; dive.step(dt * rate);
  if (was === 'push' && dive.phase === 'air' && finger?.wait) { finger.wait = false; finger.act = dive.press(); }   // はじいた指を離さずにいれば、そのまま丸まる
  if (dive.phase === 'air') snd.level('wind', clamp((dive.t * 9.8) / 14, .05, 1) * .8, .08);
  if (was === 'air' && dive.phase === 'water') { entered(); dive.screen = 0; }
  if (since !== null) {
    dive.screen += dt; const r = dive.result;
    if (!cheered && dive.screen >= C.cheerDelay) { cheered = true; if (r.clean) snd.play('cheer', 1); else if (r.cm < C.wetLine) snd.play('clap', .5, .5); }
    if (!shown && dive.screen > (r.clean ? 2.3 : 1.9)) show();
  }
}
// 確認と、紹介画像を作る時に使う入口
if (q.has('test')) window.game = { get dive() { return dive; }, set dive(d) { dive = d; }, advance, get view() { return view; }, go, entered, start, C, get since() { return since; }, set since(s) { since = s; }, get wall() { return wall; } };

// ── 読み込み：音と絵がすべてそろってから始められる ──
const part = [0, 0], bar = (i, p) => { part[i] = p; $('play').style.setProperty('--p', part[0] * .7 + part[1] * .3); };
view = await createScene($('c'), { mobile, base: new URL('../data/', import.meta.url).href, progress: p => bar(0, p) });
view.warm(dive); requestAnimationFrame(frame);
await snd.load(p => bar(1, p)).catch(() => {});
$('play').disabled = false; body.dataset.ready = 1;
