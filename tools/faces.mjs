// 設定に出す選手の顔の絵を作る。使い方：ローカルサーバーの番地を渡す node tools/faces.mjs http://localhost:8123/tobikomi/
import { createRequire } from 'module'; import { writeFileSync } from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([...'abcd'].map(async w => {
  const p = await (await b.newContext({ viewport: { width: 400, height: 400 } })).newPage(); await p.addInitScript(w => localStorage.setItem('tobikomi.who', w), w);
  await p.goto(process.argv[2] + '?test'); await p.waitForSelector('body[data-ready]');
  const u = await p.evaluate(async w => {
    game.start(); game.dive.step = () => {}; await new Promise(r => setTimeout(r, 1200)); const { cam, scene, renderer: r } = game.view, d = game.dive, h = { x: d.x + .05, y: d.y + ('bd'.includes(w) ? .58 : .62) };
    cam.position.set(h.x + 1.1, h.y + .06, 1.1); cam.lookAt(h.x, h.y, 0); cam.fov = 11; cam.near = .1; cam.aspect = 1; cam.updateProjectionMatrix(); r.setRenderTarget(null); r.render(scene, cam);
    const c = document.createElement('canvas'), s = Math.min(r.domElement.width, r.domElement.height); c.width = c.height = 144; c.getContext('2d').drawImage(r.domElement, 0, 0, s, s, 0, 0, 144, 144); return c.toDataURL('image/jpeg', .85);
  }, w);
  writeFileSync(new URL(`../data/face-${w}.jpg`, import.meta.url), Buffer.from(u.split(',')[1], 'base64'));
})); await b.close();
