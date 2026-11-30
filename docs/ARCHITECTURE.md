# 少年创想家官网 · 技术架构

## 当前代码与交付

官网主体在 `site/public/`，使用原生 HTML、CSS 和 JavaScript。一个长页承载首页、课程、活动和联系，活动详情使用独立 HTML。组件来源和章节流转见 [动效台账](MOTION-LIBS.md)。

| 交付形态 | 输出 | 活动读取 |
| --- | --- | --- |
| 静态服务器 | `npm run build:static` → `dist/static/` | 内置真实回顾及明确标注的示例。相对路径支持子目录 |
| 本地离线预览 | `node site/build-demo.mjs` → `site-demo.html`、`event-demo.html` 及 `preview/` | 同一套静态内容，资源内联 |
| Cloudflare Worker | `npm run build` → `dist/server/index.js` | `GET /api/events` 读取飞书，依赖已部署服务与已授权活动表 |
| 既有线上站 | GitHub Pages 从远端 main 根目录发布静态构建，绑定公司域名 | 使用分离资源与内置活动 |

开发和验证方式见 [开发交接](DEVELOPMENT.md)。早期 Astro 方案见 Git 历史。

## 飞书与活动详情

`site/src/worker.mjs` 读取已发布的飞书记录，筛选公开字段，缓存成功结果，错误时可使用上次成功的结果。服务端凭据仅通过环境配置。字段、账号和接入验证见 [飞书接入](FEISHU.md)。

Worker 将 `/events/<slug>/` 映射为详情 HTML，前端按活动 ID 从 `/api/events` 找记录。静态详情演示使用 `event.html?sample=recap` 等相对地址。首期公开回顾直接链接真实视频号。

活动要使用稳定 ID，运营在飞书发布、改期、补内容或移除记录。已发布的日期、状态和有效链接共同决定报名入口。微信公众号原文保持独立链接，自动读取公众号是后续议题，需由团队实际验证账号权限与内容流程。

## 活动数据流（2026-11-27 起）

官网活动不再写死在 `site.js`，改为读取静态数据文件：

```
飞书多维表「活动」 → site/tools/sync-feishu-events.mjs → site/public/data/events.json + site/public/assets/events/
→ npm run build:static（data/ 与 assets/events/ 一起进 dist）
→ 发布分支 main → Pages
```

- 前端只做 `fetch('./data/events.json')`，不持有任何飞书凭据，也不需要后端。
- 同步脚本两套数据源：本机 `lark-cli`（已登录的用户身份，用于验收），CI 用自建应用凭据（`FEISHU_APP_ID` / `FEISHU_APP_SECRET` / `FEISHU_BASE_TOKEN` / `FEISHU_TABLE_ID`）。
- 定时任务在 `.github/workflows/sync-feishu-events.yml`，30 分钟一次，也可手动 `gh workflow run`。首次需把脚本和 workflow 一并放进 `main`。
- `site/src/worker.mjs` 的实时接口保留为备选方案，但线上 Pages 没有后端，不再作为主路径。

## 活动页 v2：推文 + 作品墙 + 相册（2026-11-30 晚设计，待实现）

仍为纯静态。数据源从一张活动表扩为两张：活动表 `tblVLvZqoOwoS6LT`（标题 / 日期 / 推文正文 / 视频号 / 现场照片）+ 作品表 `tblwLLMIkgGVutx0`（学员 / 作品文件或链接 / 官网展示）。`site/tools/build-events.mjs` 按「场次日期 = 活动日期」合并，产出每场一个 `data/events/<slug>.json`、照片 `assets/events/<slug>/`、可直接托管的解压作品 `works/<slug>/<作品id>/`。`event.html` 只加载当前场次的 JSON。不引入服务端；登录 / 付费 / 评论出现时再评估。完整设计与隐私规则见 [EVENT-WORKFLOW.md](EVENT-WORKFLOW.md)。
