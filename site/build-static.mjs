import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const source = new URL('./public/', import.meta.url);
const output = new URL('../dist/static/', import.meta.url);
const sourceDir = fileURLToPath(source);
const outputDir = fileURLToPath(output);
const files = [
  'site.css', 'site.js', 'event.js', 'course.js',
  'assets/gsap.min.js', 'assets/ScrollTrigger.min.js',
  'assets/fonts/InstrumentSerif-Italic.ttf',
  'assets/brand-wave.png', 'assets/brand-wave-512.png', 'assets/event-2026-11-22.jpg',
  'assets/work-racer.jpg', 'assets/work-solar-system.jpg',
  'assets/work-word-cards.jpg', 'assets/work-soon.svg',
  'assets/wechat-support-card.jpg', 'assets/shipinhao-card.jpg',
  'assets/mentor-01.jpg', 'assets/mentor-02.jpg', 'assets/mentor-03.jpg',
  'components/card-swap/card-swap.min.js',
  'components/ascii-sharks/bundle.js', 'components/deep-agent/bundle.js',
  'components/blue-glass/bundle.js', 'components/hero-object/bundle.js',
];

const scriptVersions = new Map();
for (const path of files) {
  const from = new URL(path, source);
  const to = new URL(path, output);
  await mkdir(new URL('.', to), { recursive: true });
  await copyFile(from, to);
  if (/\.(css|js)$/.test(path)) {
    const version = createHash('sha256').update(await readFile(from)).digest('hex').slice(0, 12);
    scriptVersions.set(path, version);
  }
}

/* 活动数据与现场照片由 site/tools/sync-feishu-events.mjs 或人工维护生成，
   按目录整棵带走（data/、assets/events/ 下可以有场次子目录）。 */
async function copyTree(relative, { optional = false } = {}) {
  const from = path.join(sourceDir, relative);
  const to = path.join(outputDir, relative);
  const walk = async (src, dst) => {
    await mkdir(dst, { recursive: true });
    for (const entry of await readdir(src, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const srcPath = path.join(src, entry.name);
      const dstPath = path.join(dst, entry.name);
      if (entry.isDirectory()) await walk(srcPath, dstPath);
      else await copyFile(srcPath, dstPath);
    }
  };
  try {
    await walk(from, to);
  } catch (error) {
    if (!optional || error.code !== 'ENOENT') throw error;
  }
}

await copyTree('data');
await copyTree('assets/events', { optional: true });
/* 课程海报（365 社群详情页的内容一览图） */
await copyTree('assets/community', { optional: true });
/* 孩子的作品（build-events-from-base.mjs 解压到 works/<场次>/），没有就不带 */
await copyTree('works', { optional: true });

for (const path of ['index.html', 'event.html']) {
  const html = (await readFile(new URL(path, source), 'utf8'))
    .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-static-hosting>')
    .replace(/"\.\/([\w./-]+\.(?:css|js))"/g, (_, asset) => '"./' + asset + '?v=' + scriptVersions.get(asset) + '"');
  await writeFile(new URL(path, output), html);
}
await writeFile(new URL('.nojekyll', output), '');
