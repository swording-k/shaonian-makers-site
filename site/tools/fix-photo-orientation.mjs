#!/usr/bin/env node
/**
 * 把手机照片的 EXIF 旋转烧进像素、去掉 EXIF，并按真实像素尺寸回写 JSON 的 w/h。
 *
 *   node site/tools/fix-photo-orientation.mjs            # 处理 data/events/ 下所有场次
 *   node site/tools/fix-photo-orientation.mjs camp-x     # 只处理某场
 *
 * 为什么必须做：sips 读的是原始像素尺寸（不理会 EXIF 方向），浏览器是按方向标记
 * 旋转后显示的，两种尺寸不一致时页面上的 aspect-ratio 就反了，照片会被拉宽/压扁。
 * 这里改用 ImageMagick -auto-orient 输出，尺寸与显示一致。
 */
import { spawnSync } from 'node:child_process';
import { readdir, readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(root, 'site/public');
const only = process.argv[2] || '';

const dims = (file) => {
  const out = spawnSync('identify', ['-format', '%w %h', file], { encoding: 'utf8' }).stdout.trim();
  const [w, h] = out.split(/\s+/).map(Number);
  return { w, h };
};

/* 烧方向 + 清 EXIF，返回新的宽高 */
function normalize(file) {
  const tmp = file.replace(/\.jpg$/i, '.tmp.jpg');
  const res = spawnSync('magick', [file, '-auto-orient', '-strip', '-quality', '82', tmp], { encoding: 'utf8' });
  if (res.status !== 0 || !existsSync(tmp)) return null;
  spawnSync('mv', [tmp, file]);
  return dims(file);
}

const eventsDir = join(PUBLIC, 'data/events');
const files = (await readdir(eventsDir)).filter((n) => n.endsWith('.json'));
let changed = 0;

for (const name of files) {
  const slug = basename(name, '.json');
  if (only && slug !== only) continue;
  const path = join(eventsDir, name);
  const event = JSON.parse(await readFile(path, 'utf8'));
  let dirty = false;
  for (const photo of event.photos || []) {
    const file = join(PUBLIC, photo.src.replace(/^\.\//, ''));
    if (!existsSync(file)) continue;
    const size = normalize(file);
    if (!size) continue;
    if (size.w !== photo.w || size.h !== photo.h) {
      console.log(`${slug}/${basename(file)}  ${photo.w}x${photo.h} → ${size.w}x${size.h}`);
      photo.w = size.w;
      photo.h = size.h;
      changed += 1;
      dirty = true;
    }
  }
  const coverFile = join(PUBLIC, 'assets/events', slug, 'cover.jpg');
  if (existsSync(coverFile)) normalize(coverFile);
  if (dirty) await writeFile(path, JSON.stringify(event, null, 2) + '\n');
}

console.log(`完成：修正 ${changed} 张照片的尺寸记录`);
