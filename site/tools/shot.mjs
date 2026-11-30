#!/usr/bin/env node
/**
 * 整页截图（精确到内容高度，不留大片空白）。
 *   node shot.mjs <url> <输出.png> [宽度]
 * 靠 Chrome DevTools Protocol 读 scrollHeight，再 captureBeyondViewport 截整页。
 * 需要一个已用 --remote-debugging-port 启动的 Chrome；本脚本不负责起浏览器。
 */
import { writeFile } from 'node:fs/promises';

const [url, out, widthArg] = process.argv.slice(2);
const width = Number(widthArg || 1280);
const PORT = process.env.CDP_PORT || 9222;

/* Chrome 的调试端口有时只监听 [::1]，依次试几个地址。 */
let targets = null;
for (const host of ['127.0.0.1', '[::1]', 'localhost']) {
  try {
    const res = await fetch(`http://${host}:${PORT}/json`, { signal: AbortSignal.timeout(3000) });
    if (res.ok) { targets = await res.json(); break; }
  } catch { /* 换下一个 */ }
}
if (!targets) throw new Error(`连不上 Chrome 调试端口 ${PORT}（需要 --remote-debugging-port 启动）`);
const page = targets.find((t) => t.type === 'page');
if (!page) throw new Error('没有可用的页面 target');

const ws = new WebSocket(page.webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const n = ++id;
  pending.set(n, { resolve, reject });
  ws.send(JSON.stringify({ id: n, method, params }));
});

ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
  }
});

await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));

/* 可选：SCROLL_TO="#events" 只截这一块（首页顶部有吸顶动画，整页截会错位）。
   此时输出的是视口截图，宽度 = width，高度 = VIEW_H（默认 1400）。 */
const scrollTo = process.env.SCROLL_TO || '';
const viewHeight = Number(process.env.VIEW_H || 1400);

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width, height: scrollTo ? viewHeight : 900, deviceScaleFactor: 1, mobile: false,
});
await send('Page.navigate', { url });
await new Promise((r) => setTimeout(r, 2000));

/* 照片是 lazy 加载的：先全部改成 eager 并触发一次滚动，再给固定时间下载，
   否则整页截图里下半页是空白占位。（不 await 图片，坏图会让等待永远不结束。） */
await send('Runtime.evaluate', {
  expression: `(() => {
    [...document.images].forEach((img) => { img.loading = 'eager'; });
    return document.images.length;
  })()`,
  returnByValue: true,
});
await send('Runtime.evaluate', {
  expression: `(() => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) window.scrollTo(0, y);
    window.scrollTo(0, 0);
    return document.documentElement.scrollHeight;
  })()`,
  returnByValue: true,
});
await new Promise((r) => setTimeout(r, 3500));

const { result } = await send('Runtime.evaluate', {
  expression: 'Math.max(document.body.scrollHeight, document.documentElement.scrollHeight)',
  returnByValue: true,
});

let height = Math.ceil(result.value);
if (scrollTo) {
  await send('Runtime.evaluate', {
    expression: `document.querySelector(${JSON.stringify(scrollTo)}).scrollIntoView({ block: 'start' })`,
    returnByValue: true,
  });
  await new Promise((r) => setTimeout(r, 1800));
  height = viewHeight;
} else {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await new Promise((r) => setTimeout(r, 600));
}

const shot = await send('Page.captureScreenshot', {
  format: 'png',
  captureBeyondViewport: !scrollTo,
  clip: { x: 0, y: 0, width, height, scale: 1 },
});
await writeFile(out, Buffer.from(shot.data, 'base64'));
console.log(`${out}  ${width}x${height}`);
ws.close();
