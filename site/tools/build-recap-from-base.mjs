#!/usr/bin/env node
/**
 * 从飞书多维表「活动表」生成官网往期回顾数据。
 *
 * 一张表里可以有多行属于同一场活动（每个人交一次就是一行），
 * 按「所属活动」聚合成一场：照片合并、正文合并、封面取第一张。
 *
 * 用法（本机已登录飞书）：
 *   node site/tools/build-recap-from-base.mjs \
 *     --base=LIe4bCQtqagOXRsse4ace1UQnCY --table=tblVLvZqoOwoS6LT
 *
 * 产出：site/public/data/past-events.json + site/public/assets/events/<slug>/photo-NN.jpg
 */

import { spawnSync } from 'node:child_process';
import { mkdir, rm, readdir, readFile, writeFile, rename } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PUBLIC = join(root, 'site/public');
const OUT_DATA = join(PUBLIC, 'data/past-events.json');
const OUT_ASSETS = join(PUBLIC, 'assets/events');
const STAGING = join(root, '.tmp-recap');

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v = 'true'] = a.replace(/^--/, '').split('=');
  return [k, v];
}));
const BASE = args.base || process.env.FEISHU_BASE_TOKEN || 'LIe4bCQtqagOXRsse4ace1UQnCY';
const TABLE = args.table || process.env.FEISHU_TABLE_ID || 'tblVLvZqoOwoS6LT';
const DRY = args['dry-run'] === 'true';

function cli(argsList) {
  const res = spawnSync('lark-cli', argsList, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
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

const url = (v) => {
  const raw = text(v);
  const m = raw.match(/\((https?:\/\/[^)\s]+)\)/) || raw.match(/https?:\/\/[^\s)\]，。]+/);
  return m ? (m[1] || m[0]) : '';
};

const ms = (v) => {
  if (typeof v === 'number' && v > 0) return v;
  const raw = text(v);
  if (!raw) return null;
  const t = Date.parse(raw.includes('T') ? raw : raw.replace(' ', 'T') + '+08:00');
  return Number.isFinite(t) ? t : null;
};

const files = (v) => (Array.isArray(v) ? v.filter((f) => f && f.file_token) : []);

const slugOf = (label, fallback) => {
  const m = label.match(/(\d{1,2})\.(\d{1,2})/);
  if (m) return 'camp-2026-' + String(m[1]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0');
  return fallback;
};

const sortKey = (name, index) => {
  const m = String(name || '').match(/^(\d{1,3})[_.\- ]/);
  return [m ? Number(m[1]) : 9999, index];
};
const captionOf = (name) => {
  const base = String(name || '').replace(/\.[a-z0-9]+$/i, '');
  const m = base.match(/^\d{1,3}[_.\- ]+(.+)$/);
  return m ? m[1].replace(/[_\-]+/g, ' ').trim() : '';
};

const PATHS = {
  '11.22 一日营': 'camp-2026-11-22',
};

async function download(recordId, token, targetDir, label) {
  const staging = join(STAGING, recordId);
  await mkdir(staging, { recursive: true });
  const res = spawnSync('lark-cli', [
    'base', '+record-download-attachment',
    '--base-token', BASE, '--table-id', TABLE,
    '--record-id', recordId, '--file-token', token,
    '--output', staging, '--overwrite', '--as', 'user',
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (res.status !== 0) {
    console.warn('  跳过附件（下载失败）：' + (res.stderr || '').slice(0, 160));
    return null;
  }
  const list = (await readdir(staging)).filter((f) => /\.(jpg|jpeg|png|webp|heic)$/i.test(f));
  if (!list.length) return null;
  const src = join(staging, list[0]);
  await mkdir(targetDir, { recursive: true });
  const target = join(targetDir, label);
  await rename(src, target);
  return target;
}

async function main() {
  const listed = cli(['base', '+record-list', '--base-token', BASE, '--table-id', TABLE,
    '--format', 'json', '--limit', '200', '--as', 'user']);
  const names = listed.data.fields || [];
  const rows = listed.data.data || [];
  const ids = listed.data.record_id_list || [];

  const groups = new Map();
  rows.forEach((row, i) => {
    const fields = Object.fromEntries(names.map((n, c) => [n, row[c]]));
    if (text(fields['发布状态']) !== '已发布') return;
    const label = text(fields['所属活动']) || text(fields['活动标题']);
    if (!label) return;
    const recordId = ids[i];
    const end = ms(fields['结束时间']);
    const start = ms(fields['开始时间']);
    if (!groups.has(label)) {
      groups.set(label, {
        label, recordId, start, end,
        title: text(fields['活动标题']),
        summary: text(fields['活动简介']),
        body: text(fields['活动正文']),
        channelsUrl: url(fields['视频号链接']),
        articleUrl: url(fields['公众号原文']),
        coverPhotos: files(fields['活动封面']),
        photos: [],
      });
    }
    const g = groups.get(label);
    g.start = g.start || start;
    g.end = g.end || end;
    g.title = g.title || text(fields['活动标题']);
    g.summary = g.summary || text(fields['活动简介']);
    g.body = g.body || text(fields['活动正文']);
    g.channelsUrl = g.channelsUrl || url(fields['视频号链接']);
    if (!g.coverPhotos.length) g.coverPhotos = files(fields['活动封面']);
    files(fields['现场照片']).forEach((f, index) => {
      g.photos.push({ recordId, token: f.file_token, name: f.name || '', index });
    });
  });

  const events = [];
  for (const g of groups.values()) {
    const slug = PATHS[g.label] || slugOf(g.label, 'event-' + g.recordId.slice(-6));
    const dir = join(OUT_ASSETS, slug);
    g.photos.sort((a, b) => {
      const ka = sortKey(a.name, a.index);
      const kb = sortKey(b.name, b.index);
      return ka[0] - kb[0] || ka[1] - kb[1];
    });
    const photos = [];
    let coverRel = '';
    if (!DRY) { await rm(dir, { recursive: true, force: true }); }
    for (const [i, p] of g.photos.entries()) {
      const name = 'photo-' + String(i + 1).padStart(2, '0') + '.jpg';
      const saved = DRY ? join(dir, name) : await download(p.recordId, p.token, dir, name);
      if (!saved) continue;
      photos.push({ src: './assets/events/' + slug + '/' + name, alt: captionOf(p.name) || g.title, w: 0, h: 0 });
    }
    if (!photos.length && g.coverPhotos.length) {
      const name = 'cover.jpg';
      const saved = DRY ? join(dir, name) : await download(g.recordId, g.coverPhotos[0].file_token, dir, name);
      if (saved) coverRel = './assets/events/' + slug + '/' + name;
    }
    coverRel = coverRel || photos[0]?.src || '';
    events.push({
      id: slug,
      title: g.title || g.label,
      date: g.start ? new Date(g.start).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) : g.label,
      cover: coverRel,
      summary: g.summary.slice(0, 160),
      body: g.body,
      channelsUrl: g.channelsUrl,
      articleUrl: g.articleUrl,
      photos,
      sort: g.start || 0,
    });
  }
  events.sort((a, b) => b.sort - a.sort);
  events.forEach((e) => delete e.sort);
  console.log('聚合结果：' + events.map((e) => `${e.id}(${e.photos.length} 张)`).join('，'));
  if (DRY) return;
  await writeFile(OUT_DATA, JSON.stringify({ updatedAt: new Date().toISOString(), events }, null, 2) + '\n');
  console.log('写入 ' + OUT_DATA);
}

main().catch((err) => { console.error(err.message); process.exit(1); });
