// Androidアプリだけで使う部品：広告、戻るボタン、共有メニュー、設定に足す項目。Web版では読み込まない
import { Ads } from './ads.js';
import { VERSION } from './build-info.js';
const P = window.Capacitor.Plugins, $ = id => document.getElementById(id), body = document.body;
// redo：やり直しのボタン、redone：使った印、go：止まっている間、ads：広告の設定、policy：プライバシーポリシー
const KEYS = ['redo', 'redone', 'go', 'ads', 'policy'];
const W = {
  ja: ['広告を見て、空中からやり直す', 'やり直し1回', '触れると、続きが動き出す', '広告の設定', 'プライバシーポリシー'],
  en: ['Watch an ad, retry from mid-air', '1 retry used', 'Touch to carry on', 'Ad settings', 'Privacy policy'],
  es: ['Ver anuncio y repetir desde el aire', '1 repetición', 'Toca para continuar', 'Ajustes de anuncios', 'Política de privacidad'],
  pt: ['Ver anúncio e repetir do ar', '1 repetição', 'Toque para continuar', 'Ajustes de anúncios', 'Política de privacidade'],
  de: ['Werbung ansehen, ab der Luft wiederholen', '1 Wiederholung', 'Tippen, um fortzufahren', 'Werbeeinstellungen', 'Datenschutz'],
  fr: ['Voir une pub et reprendre en l’air', '1 reprise', 'Touchez pour continuer', 'Réglages des pubs', 'Confidentialité'],
  it: ['Guarda un annuncio e riprova dall’aria', '1 ripetizione', 'Tocca per continuare', 'Impostazioni annunci', 'Privacy'],
  ko: ['광고 보고 공중에서 다시 하기', '다시 하기 1회', '터치하면 이어집니다', '광고 설정', '개인정보처리방침'],
  'zh-Hant': ['看廣告，從空中重來', '重來1次', '觸碰畫面繼續', '廣告設定', '隱私權政策'],
  id: ['Tonton iklan, ulangi dari udara', '1 kali ulang', 'Sentuh untuk lanjut', 'Setelan iklan', 'Kebijakan privasi'],
  ru: ['Реклама — и повтор с воздуха', '1 повтор', 'Коснитесь, чтобы продолжить', 'Настройки рекламы', 'Конфиденциальность'],
  vi: ['Xem quảng cáo, làm lại từ trên không', 'Làm lại 1 lần', 'Chạm để tiếp tục', 'Cài đặt quảng cáo', 'Chính sách riêng tư'],
  tr: ['Reklam izle, havadan tekrar dene', '1 tekrar', 'Devam etmek için dokun', 'Reklam ayarları', 'Gizlilik politikası'],
  th: ['ดูโฆษณาแล้วเริ่มใหม่กลางอากาศ', 'เริ่มใหม่ 1 ครั้ง', 'แตะเพื่อไปต่อ', 'ตั้งค่าโฆษณา', 'นโยบายความเป็นส่วนตัว'],
  ar: ['شاهد إعلانًا وأعد من الهواء', 'إعادة واحدة', 'المس للمتابعة', 'إعدادات الإعلانات', 'سياسة الخصوصية'],
  hi: ['विज्ञापन देखकर हवा से दोबारा करें', '1 बार दोबारा', 'आगे बढ़ने के लिए छुएँ', 'विज्ञापन सेटिंग', 'गोपनीयता नीति'],
  bn: ['বিজ্ঞাপন দেখে শূন্য থেকে আবার', '১ বার আবার', 'চালিয়ে যেতে ছুঁন', 'বিজ্ঞাপন সেটিংস', 'গোপনীয়তা নীতি'],
  ur: ['اشتہار دیکھ کر ہوا سے دوبارہ', '1 بار دوبارہ', 'جاری رکھنے کے لیے چھوئیں', 'اشتہار کی ترتیبات', 'رازداری کی پالیسی'],
  sw: ['Tazama tangazo, rudia ukiwa hewani', 'Umerudia mara 1', 'Gusa ili kuendelea', 'Mipangilio ya matangazo', 'Sera ya faragha'],
  ta: ['விளம்பரம் பார்த்து வானிலிருந்து மீண்டும்', '1 முறை மீண்டும்', 'தொடரத் தொடவும்', 'விளம்பர அமைப்புகள்', 'தனியுரிமைக் கொள்கை'],
};
export let words = {};
const POLICY = 'https://techgym.jp/privacy-policy';

// ── 画面に足すもの ──
document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../css/app.css', import.meta.url).href }));
const redoBtn = Object.assign(document.createElement('button'), { className: 'sub', id: 'redo', hidden: true }); $('again').before(redoBtn);
const foot = document.createElement('p'); foot.id = 'about';
const adsBtn = Object.assign(document.createElement('button'), { hidden: true, onclick: () => Ads.showPrivacyOptions() }), policy = Object.assign(document.createElement('a'), { target: '_blank', rel: 'noopener' });
foot.append(policy, adsBtn, Object.assign(document.createElement('span'), { textContent: VERSION })); $('setClose').after(foot);
Ads.initDone.then(() => { adsBtn.hidden = !Ads.privacyOptionsRequired; });
body.classList.toggle('ads', Ads.canBanner);      // バナーの場所は、読み込みを待たずに空けておく（後からボタンがずれて、押し間違えないように）

export function setLang(l) {
  words = Object.fromEntries(KEYS.map((k, i) => [k, W[l][i]])); redoBtn.textContent = words.redo; adsBtn.textContent = words.ads;
  policy.textContent = words.policy; policy.href = l === 'ja' ? `${POLICY}/` : `${POLICY}-en/`;
}

// ── 広告 ──
export const at = s => Ads.setBanner(s === 'title' || s === 'how' || s === 'result');
let busy = false;
export async function gate(next) {
  if (busy) return; busy = true;
  try { await Ads.showInterstitial(3000); } catch {} finally { busy = false; }
  next();
}
export const result = can => { redoBtn.hidden = !(can && Ads.canReward); };

// ── 共有：端末の共有メニュー。出せない時だけ、画面の中の一覧を使う ──
export async function share(text, url) {
  try { await P.Share.share({ text, url }); return true; } catch (e) { return /cancel/i.test(e?.message || ''); }
}

export function boot({ redo, at }) {
  redoBtn.onclick = async () => {
    if (busy) return; busy = true; redoBtn.disabled = true; let r;
    try { r = await Ads.showRewarded(); } catch {} finally { busy = false; redoBtn.disabled = false; }
    if (r === 'rewarded' && at() === 'result') redo();
  };
  // 戻る：開いているものを閉じる → 題名へ → 題名と結果では終わる
  P.App?.addListener('backButton', () => {
    if (busy || Ads.showing) return;
    if ($('set').classList.contains('on')) return $('setClose').click(); if ($('sheet').classList.contains('on')) return $('sheetClose').click();
    const b = { play: 'home', how: 'howBack', pick: 'pickBack' }[at()]; b ? $(b).click() : P.App.exitApp();
  });
}
