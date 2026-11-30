/* 把 Canvas UI 的两个 vanilla 渲染内核和 three.js 打成一个 IIFE，挂到 window.HeroObject。
 * 依赖 esbuild 与 three，默认从本脚本所在目录向上找 node_modules；也可以用第一个参数指定目录：
 *   node site/build-hero-object.mjs /tmp/hero-build/node_modules
 * 生成文件：site/public/components/hero-object/bundle.js */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const nodePaths = process.argv[2] ? [resolve(process.argv[2])] : [];
const esbuild = nodePaths.length
  ? createRequire(resolve(nodePaths[0], '../package.json'))('esbuild')
  : createRequire(import.meta.url)('esbuild');

/* three.js 的 DRACOLoader 在模块顶层用 import.meta.url 拼 wasm 地址；IIFE 里没有 import.meta，
   esbuild 会把它替成空对象并在加载时抛 Invalid URL。这里给它一个脚本自身地址。 */
const metaUrl = '__hero_import_meta_url__';
const banner = `/* Hero object: Canvas UI Glass Object / Particle Object (vanilla builds, https://canvasui.dev),
 * bundled with three.js (MIT). Canvas UI components are MIT + Commons Clause; see site/components/hero-object/LICENSE.md. */
var ${metaUrl} = (document.currentScript && document.currentScript.src) || document.baseURI;`;

const result = await esbuild.build({
  entryPoints: [resolve(here, 'components/hero-object/index.ts')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  legalComments: 'none',
  nodePaths,
  define: { 'import.meta.url': metaUrl },
  banner: { js: banner },
  write: false,
});

const out = resolve(here, 'public/components/hero-object');
await mkdir(out, { recursive: true });
const code = result.outputFiles[0].text;
await writeFile(resolve(out, 'bundle.js'), code);
console.log('hero-object bundle:', (code.length / 1024).toFixed(0) + ' KB');
