// アプリに入れるファイルを www/ にまとめる。Web版だけの物（共有用の見出し、確認用の入口）は取り除く
// Web版（GitHub Pages）は main の直下をそのまま公開しているので、ここは通らない
import fs from 'node:fs';
const root = new URL('../', import.meta.url), out = new URL('www/', root), read = f => fs.readFileSync(new URL(f, out), 'utf8'), write = (f, s) => fs.writeFileSync(new URL(f, out), s);
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
for (const f of ['index.html', 'css', 'js', 'data', 'vendor']) fs.cpSync(new URL(f, root), new URL(f, out), { recursive: true });
const strip = (f, re) => { const a = read(f), b = a.split('\n').filter(l => !re.test(l)).join('\n'); if (a === b) throw new Error(`${f} に取り除く行がない`); write(f, b); };
strip('index.html', /^<link rel="(canonical|alternate|icon|apple-touch-icon)"|^<meta (property="og:|name="twitter:)/);
strip('js/main.js', /@web-only/);
for (const [f, re] of [['index.html', /og\/|og:image|canonical/], ['js/main.js', /window\.game|@web-only/]]) if (re.test(read(f))) throw new Error(`${f} にWeb版だけの部分が残っている`);
// Google Play用のビルドでだけ、本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test', v = JSON.parse(fs.readFileSync(new URL('package.json', root))).version;
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || v} (build ${process.env.VERSION_CODE})` : 'dev';
write('js/build-info.js', `// ビルド時に生成\nexport const AD_MODE = '${mode}', VERSION = '${version}';\n`);
console.log(`www/ を作りました（広告：${mode}、${version}）`);
