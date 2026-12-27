// 把 src/ 打包成單一檔 index.html: 程式、模型、樣式全部內嵌,不連外部網路。
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// 用 fileURLToPath 而不是 .pathname: Windows 與含中文的路徑才對得上
const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFile(here(p), 'utf8');

const bundled = await build({
  entryPoints: [here('src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8',
  write: false, legalComments: 'none',
});
const script = bundled.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

const licenses = `<!--
這個檔案由 build.mjs 產生,不要直接改;要改請改 src/。

three.js
${(await read('node_modules/three/LICENSE')).trim().replace(/--/g, '- -')}
-->`;

// 用函式當取代值,內容裡的 $ 才不會被當成特殊記號
const html = (await read('src/index.html')).replace('<!--LICENSES-->', () => licenses).replace('/*APP*/', () => script);
await writeFile(here('index.html'), html);
console.log(`index.html ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
