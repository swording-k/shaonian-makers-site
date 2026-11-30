#!/usr/bin/env node
/**
 * 一场活动的页面数据：飞书「官网活动信息收集表单」Base → 静态文件。
 *
 *   node site/tools/build-events-from-base.mjs --slug=camp-2026-11-29
 *   node site/tools/build-events-from-base.mjs --slug=camp-2026-11-29 --no-works   # 不拉孩子作品
 *
 * 读三张表：
 *   活动      —— 标题 / 日期 / 简介 / 正文 / 视频号 / 公众号 / 封面 / 发布状态
 *   活动素材  —— 同事交的照片、视频号、文案（按「所属活动」里的日期挂到场次）
 *   作品(另一 Base) —— 孩子交的 HTML / ZIP，按「场次日期」挂到场次
 * 产出：
 *   site/public/data/events/<slug>.json           页面数据（sections 决定区块顺序）
 *   site/public/data/past-events.json             首页卡片索引（只更新这一场）
 *   site/public/assets/events/<slug>/photo-NN.jpg 现场照片，长边 1600
 *   site/public/works/<slug>/wNN/index.html       解压后的作品，官网直接托管
 *
 * 规则：作者 / 作品名含「不想」、空作者、测试记录一律不进官网；同人同作品只留最新。
 * 需要本机 lark-cli 已登录（--as user）、macOS sips、python3、Google Chrome（截作品封面）。
 */

import { spawnSync } from 'node:child_process';
import { mkdir, rm, readdir, readFile, writeFile, stat, copyFile } from 'node:fs/promises';
import { existsSync, statSync } from 'node:fs';
import { dirname, join, resolve, basename, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(root, 'site/public');
const STAGING = join(root, '.tmp-events');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const BASE = 'S2hGbKT9VazCxys6sWkcfSocnIg';
const T_ACTIVITY = 'tblpOla1ylzCMDwZ';
const T_MATERIAL = 'tblyVcVt2Sz0IPZD';
const WORKS_BASE = 'MbMxbLX9zapsa1sfqomc1Ckfnyg';
const WORKS_TABLE = 'tblwLLMIkgGVutx0';

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v = 'true'] = a.replace(/^--/, '').split('=');
  return [k, v];
}));
const SLUG = args.slug || '';
if (!SLUG) { console.error('用法：--slug=camp-2026-11-29'); process.exit(1); }
const WITH_WORKS = args.works !== 'false';
const DRY = args['dry-run'] === 'true';
const slugDate = SLUG.match(/(\d{4})-(\d{2})-(\d{2})/);
if (!slugDate) { console.error('slug 里要带日期，如 camp-2026-11-29'); process.exit(1); }
const DATE = `${slugDate[1]}-${slugDate[2]}-${slugDate[3]}`;
const DATE_CN = `${Number(slugDate[2])}月${Number(slugDate[3])}日`;

/* ---------- 小工具 ---------- */
const sh = (cmd, argv, opts = {}) => spawnSync(cmd, argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
function cli(argv) {
  const res = sh('lark-cli', argv);
  if (res.status !== 0) throw new Error('lark-cli 失败：' + (res.stderr || res.stdout || '').slice(0, 300));
  return JSON.parse(res.stdout);
}
const text = (v) => {
  if (v == null) return '';
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(' ');
  if (typeof v === 'object') return text(v.text || v.name || v.value || '');
  return '';
};
const url = (v) => { const m = text(v).match(/https?:\/\/[^\s)\]]+/); return m ? m[0] : ''; };
const files = (v) => (Array.isArray(v) ? v.filter((f) => f && f.file_token) : []);
const rowsOf = (base, table) => {
  const listed = cli(['base', '+record-list', '--base-token', base, '--table-id', table, '--format', 'json', '--limit', '200', '--as', 'user']);
  const names = listed.data.fields;
  return listed.data.data.map((row, i) => {
    const fields = Object.fromEntries(names.map((n, c) => [n, row[c]]));
    return { id: listed.data.record_id_list[i], f: fields };
  });
};
const captionOf = (name) => {
  const base = String(name || '').replace(/\.[a-z0-9]+$/i, '');
  const m = base.match(/^\d{1,3}[_.\- ]+(.+)$/);
  return m ? m[1].replace(/[_\-]+/g, ' ').trim() : '';
};
async function downloadAttachment(base, table, recordId, token) {
  const dir = join(STAGING, 'dl', recordId, token);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  /* 一场要连下十几件，飞书偶发 invalid_response（限流），重试两次基本都能过。 */
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const res = sh('lark-cli', ['base', '+record-download-attachment', '--base-token', base, '--table-id', table,
      '--record-id', recordId, '--file-token', token, '--output', dir, '--overwrite', '--as', 'user']);
    if (res.status === 0) {
      const list = [];
      for (const name of await readdir(dir)) {
        const p = join(dir, name);
        if (statSync(p).isFile()) list.push(p);
      }
      if (list.length) return list[0];
    }
    if (attempt < 3) sh('sleep', [String(attempt)]);
  }
  console.warn(`  附件下载失败（重试 3 次）：${recordId}/${token}`);
  return null;
}

/* 照片：长边 1600 的 JPEG，顺便读宽高。
   必须用 ImageMagick -auto-orient 把 EXIF 方向烧进像素：手机竖拍的照片带旋转标记，
   sips 读的是旋转前的尺寸，浏览器按标记旋转后显示，两边尺寸不一致，照片就会被拉宽/压扁。 */
async function placePhoto(src, target) {
  const res = sh('magick', [src, '-auto-orient', '-strip', '-resize', '1600x1600>', '-quality', '82', target]);
  if (res.status !== 0) { console.warn('  照片压缩失败 ' + basename(src) + '：' + (res.stderr || '').trim().slice(0, 100)); return null; }
  const out = sh('identify', ['-format', '%w %h', target]).stdout.trim().split(/\s+/);
  const w = Number(out[0] || 0);
  const h = Number(out[1] || 0);
  return { w, h };
}

/* ---------- 1. 活动 ---------- */
const activity = rowsOf(BASE, T_ACTIVITY).find((r) => text(r.f['活动日期']).slice(0, 10) === DATE);
if (!activity) { console.error(`活动表里没有 ${DATE} 这一场`); process.exit(1); }
const A = activity.f;
console.log(`活动：${text(A['活动标题'])}（${text(A['发布状态']) || '未标状态'}）`);

/* ---------- 2. 素材 ---------- */
const material = rowsOf(BASE, T_MATERIAL)
  .filter((r) => text(r.f['所属活动']).includes(DATE_CN) && text(r.f['整理状态']) !== '不用')
  .sort((a, b) => text(a.f['提交时间']).localeCompare(text(b.f['提交时间'])));
console.log(`素材：${material.length} 条提交`);

const photos = [];
const captions = [];
const skippedVideos = [];
let channelsUrl = url(A['视频号链接']);
const SLUG_DIR = join(PUBLIC, 'assets/events', SLUG);
if (!DRY) { await rm(SLUG_DIR, { recursive: true, force: true }); await mkdir(SLUG_DIR, { recursive: true }); }
for (const row of material) {
  channelsUrl = channelsUrl || url(row.f['视频号链接']);
  const t = text(row.f['文案 / 现场记录']);
  if (t && t !== 'null') captions.push(t);
  for (const file of files(row.f['现场照片'])) {
    if (/\.(mp4|mov|m4v)$/i.test(file.name || '')) { skippedVideos.push(file.name); continue; }
    if (DRY) { photos.push({ name: file.name }); continue; }
    const src = await downloadAttachment(BASE, T_MATERIAL, row.id, file.file_token);
    if (!src) continue;
    const n = photos.length + 1;
    const name = `photo-${String(n).padStart(2, '0')}.jpg`;
    const target = join(SLUG_DIR, name);
    const dims = await placePhoto(src, target);
    if (!dims) continue;
    photos.push({ src: `./assets/events/${SLUG}/${name}`, alt: captionOf(file.name) || '', w: dims.w, h: dims.h });
  }
}
let cover = '';
const coverFile = files(A['活动封面'])[0];
if (coverFile && !DRY) {
  const src = await downloadAttachment(BASE, T_ACTIVITY, activity.id, coverFile.file_token);
  if (src) { await placePhoto(src, join(SLUG_DIR, 'cover.jpg')); cover = `./assets/events/${SLUG}/cover.jpg`; }
}
cover = cover || photos[0]?.src || '';
console.log(`照片：${photos.length} 张，封面：${cover ? '有' : '无'}`);
if (skippedVideos.length) console.log(`跳过 ${skippedVideos.length} 个视频（照片栏里传的是 mp4/mov，视频请走视频号链接）：${skippedVideos.join('，')}`);

/* ---------- 3. 孩子作品 ---------- */
let works = [];
if (WITH_WORKS) {
  const all = rowsOf(WORKS_BASE, WORKS_TABLE)
    .filter((r) => text(r.f['场次日期']).slice(0, 10) === DATE)
    .sort((a, b) => text(a.f['提交时间']).localeCompare(text(b.f['提交时间'])));
  const keep = new Map();
  for (const r of all) {
    const author = text(r.f['学员姓名']);
    const title = text(r.f['作品名']);
    if (!author || !title || /不想|测试|验收/.test(author + title)) continue;
    if (!files(r.f['作品文件（HTML、ZIP 或其他成品）']).length) continue;
    keep.set(author + '|' + title, r); // 同人同作品只留最新（已按时间升序）
  }
  const WORKS_DIR = join(PUBLIC, 'works', SLUG);
  if (!DRY) { await rm(WORKS_DIR, { recursive: true, force: true }); await mkdir(WORKS_DIR, { recursive: true }); }
  let n = 0;
  for (const r of keep.values()) {
    n += 1;
    const id = 'w' + String(n).padStart(2, '0');
    const dir = join(WORKS_DIR, id);
    const file = files(r.f['作品文件（HTML、ZIP 或其他成品）'])[0];
    const work = { id, author: text(r.f['学员姓名']), title: text(r.f['作品名']), cover: '', url: '', kind: 'html', note: '' };
    if (DRY) { works.push(work); continue; }
    const src = await downloadAttachment(WORKS_BASE, WORKS_TABLE, r.id, file.file_token);
    if (!src) { work.note = '下载失败'; works.push(work); continue; }
    await mkdir(dir, { recursive: true });
    const ext = extname(src).toLowerCase();
    if (ext === '.zip') {
      const un = sh('python3', [join(root, 'site/tools/unzip-gbk.py'), src, dir]);
      const entry = (un.stdout || '').trim().split('\n')[0];
      if (un.status !== 0 || !entry) { work.note = 'ZIP 里没有 index.html'; works.push(work); continue; }
      work.kind = 'zip';
      work.url = `./works/${SLUG}/${id}/${entry}`; // 保留 ZIP 原目录结构（可能有 vendor/ 等子目录）
    } else if (ext === '.html' || ext === '.htm') {
      await copyFile(src, join(dir, 'index.html'));
      work.url = `./works/${SLUG}/${id}/index.html`;
    } else {
      work.note = '不是网页文件'; works.push(work); continue;
    }
    const shot = join(dir, 'cover-raw.png');
    const entryAbs = join(dir, work.url.split(`/${id}/`)[1]);
    const cr = sh(CHROME, ['--headless=new', '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
      '--hide-scrollbars', '--window-size=1200,750', '--virtual-time-budget=9000', '--screenshot=' + shot, 'file://' + entryAbs]);
    if (cr.status === 0 && existsSync(shot)) {
      const out = join(dir, 'cover.jpg');
      if (sh('sips', ['-Z', '1200', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', shot, '--out', out]).status === 0) {
        work.cover = `./works/${SLUG}/${id}/cover.jpg`;
      }
      await rm(shot, { force: true });
    }
    works.push(work);
  }
  if (!DRY) works = works.filter((w) => w.url || w.kind === 'link');
  console.log(`作品：${all.length} 条提交 → 可展示 ${works.length} 件`);
}

/* ---------- 4. 写数据 ---------- */
const body = [text(A['活动正文']), ...captions].filter(Boolean).join('\n\n');
const title = text(A['活动标题']);
const event = {
  id: SLUG,
  title,
  date: `${slugDate[1]}年${Number(slugDate[2])}月${Number(slugDate[3])}日`,
  cover,
  summary: text(A['活动简介']) || body.slice(0, 120),
  body,
  channelsUrl,
  articleUrl: url(A['公众号原文']),
  photos,
  works,
  sections: ['video', 'text', 'works', 'photos'].filter((s) =>
    s !== 'works' || works.length),
};
console.log('区块：' + event.sections.join(' → '));

/* 手动覆盖：data/events/<slug>.override.json 里写了哪个字段就以它为准，
   免得重跑脚本把「封面换成现场合照」这类人工决定又刷回飞书里的原值。 */
const overridePath = join(PUBLIC, 'data/events', SLUG + '.override.json');
if (existsSync(overridePath)) {
  const patch = JSON.parse(await readFile(overridePath, 'utf8'));
  for (const key of ['cover', 'summary', 'body', 'channelsUrl', 'articleUrl']) {
    if (key in patch) event[key] = patch[key];
  }
  console.log('已套用手动覆盖：' + Object.keys(patch).join('、'));
}
if (DRY) { console.log(JSON.stringify(event, null, 2).slice(0, 1500)); process.exit(0); }

await mkdir(join(PUBLIC, 'data/events'), { recursive: true });
await writeFile(join(PUBLIC, 'data/events', SLUG + '.json'), JSON.stringify(event, null, 2) + '\n');

const indexPath = join(PUBLIC, 'data/past-events.json');
let index = { updatedAt: new Date().toISOString(), events: [] };
try { index = JSON.parse(await readFile(indexPath, 'utf8')); } catch { /* 新建 */ }
const light = { ...event, photos: event.photos, works: undefined, sections: undefined, body: undefined };
delete light.works; delete light.sections; delete light.body;
/* 首页顺序：新的在前。按 slug 里的日期倒序排，不靠「跑脚本的先后」——
   否则先补做一场旧活动，它就会跑到最前面。 */
const dateKey = (item) => (String(item.id || '').match(/\d{4}-\d{2}-\d{2}/) || [''])[0];
index.events = [...index.events.filter((item) => item.id !== SLUG), light]
  .sort((a, b) => dateKey(b).localeCompare(dateKey(a)));
index.updatedAt = new Date().toISOString();
await writeFile(indexPath, JSON.stringify(index, null, 2) + '\n');
await rm(STAGING, { recursive: true, force: true });
console.log('写入 data/events/' + SLUG + '.json，首页索引已更新');
