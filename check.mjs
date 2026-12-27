// 用 Playwright 在離線狀態開 index.html,逐個尺寸切換三種景與五種視角、開停車、倒車、停靠車站,檢查並擷圖。
// 用法: node check.mjs <輸出目錄> [尺寸名稱,用逗號分隔]
// Playwright 不列為相依: 用環境裡已經裝好的那一份。
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
const [out, only] = process.argv.slice(2);
if (!out) { console.error('用法: node check.mjs <輸出目錄> [尺寸名稱]'); process.exit(2); }
await mkdir(out, { recursive: true });
const sizes = [['phone', 390, 844], ['small', 320, 568], ['desktop', 1280, 720], ['landscape', 844, 390]]
  .filter(([name]) => !only || only.split(',').includes(name));
const url = new URL('index.html', import.meta.url).href;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const report = (name, problems) => { bad += problems.length; console.log(`${name}: ${problems.length ? problems.join(' | ') : '沒有問題'}`); };

// 濾掉的警告來自這裡的 CPU 算圖,不是作品的問題
async function open(options, init, hash = '') {
  const context = await browser.newContext({ offline: true, ...options });
  const page = await context.newPage(), problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels|KHR_parallel_shader_compile/.test(m.text()) && problems.push(m.text()));
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('request', (r) => !/^(file|data|blob):/.test(r.url()) && problems.push(`連外: ${r.url()}`));
  if (init) await page.addInitScript(init);
  await page.goto(url + hash);
  return { page, problems, close: () => context.close() };
}
for (const [name, width, height] of sizes) {
  // 網址加 #dbg: 停掉作品自己的迴圈,時間由這裡推進,CPU 算圖才不會太慢
  const { page, problems, close } = await open({ viewport: { width, height } }, null, '#dbg');
  await page.waitForFunction(() => window.G && !document.getElementById('load'), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const run = (n) => page.evaluate((n) => window.G.go(n), n);
  const shot = async (step) => { await run(1); await page.screenshot({ path: `${out}/${name}-${step}.png`, timeout: 60000 }); };
  const train = (k) => page.evaluate((k) => window.G.train[k], k);
  const outside = await page.evaluate(() => [...document.querySelectorAll('button, input, h1')].filter((e) => {
    const b = e.getBoundingClientRect(); return b.width && (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1);
  }).map((e) => e.id || e.textContent.trim()));
  if (outside.length) problems.push(`超出畫面: ${outside.join('、')}`);
  for (const theme of ['mist', 'night', 'sunny']) {
    await page.click(`[data-theme=${theme}]`); await run(70);
    if (await page.getAttribute(`[data-theme=${theme}]`, 'aria-pressed') !== 'true') problems.push(`切不到 ${theme}`);
    await shot(theme);
  }
  for (const view of ['cab', 'station', 'bridge', 'all', 'follow']) {
    await page.click(`[data-view=${view}]`); await run(60);
    if (await page.getAttribute(`[data-view=${view}]`, 'aria-pressed') !== 'true') problems.push(`切不到 ${view}`);
    await shot(view);
  }
  if (await train('v') < 1) problems.push('火車沒有開');
  await page.click('#go'); await run(300);
  if (Math.abs(await train('v')) > 0.01) problems.push('火車停不下來');
  await page.evaluate(() => { const e = document.getElementById('speed'); e.value = -20; e.dispatchEvent(new Event('input')); }); await run(200);
  if (await train('v') > -1) problems.push('不會倒車');
  await page.click('#dock');
  for (let i = 0; i < 40 && !(await train('docked')); i++) await run(150);
  if (!(await train('docked'))) problems.push('沒有停靠車站');
  await shot('docked');
  await page.click('#horn'); await run(10); await page.click('#mute');
  if (await page.getAttribute('#mute', 'aria-pressed') !== 'true') problems.push('聲音關不掉');
  report(`${name} ${width}x${height}`, problems); await close();
}
for (const [name, options, init, sign] of [
  ['不執行 JavaScript', { javaScriptEnabled: false }, null, '#nojs'],
  ['沒有 WebGL', {}, () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); }; }, '#load'],
]) {
  const { page, problems, close } = await open({ viewport: { width: 390, height: 844 }, ...options }, init);
  await page.waitForTimeout(1500);
  if (!(await page.isVisible(sign)) || !/JavaScript|WebGL/.test(await page.innerText(sign))) problems.push('沒有顯示替代文字');
  await page.screenshot({ path: `${out}/${sign.slice(1)}.png` });
  // 沒有 WebGL 時,three 與本頁本來就會各報一次
  report(name, init ? problems.filter((p) => !/WebGL/.test(p)) : problems); await close();
}
await browser.close();
process.exit(bad ? 1 : 0);
