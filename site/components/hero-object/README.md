# Hero Object（首屏中央品牌标）

首屏中间的「少年创想家」波浪标，用 WebGL 渲染成粒子或玻璃，默认粒子，`?hero=glass` 切到玻璃。桌面和手机都挂载（≥961px 在文案与作品卡之间的空处，≤960px 在文案与「你想做出什么？」输入框之间），页面 load 后再加载脚本，不参与首屏绘制。

## 来源与许可

- `ParticleObjectVanilla.ts`、`GlassObjectVanilla.ts`：[Canvas UI](https://canvasui.dev/docs/components/particle-object) 的 Vanilla 版源码，通过 [LeiBox](https://leibox.pantoria.cn/docs/components/glass-object) 目录找到。许可 **MIT + Commons Clause**（可自由使用、修改，但不能把组件本身作为付费产品出售；用在官网上没有问题）。原站未提供可再分发的包，这里是按文档「copy the source」复制的。
- 本地改动只有一处：`GlassObjectVanilla.ts` 的 `RASTER_SIZE` 由 256 改为 512，让描摹 3000px 品牌图时的轮廓更圆。
- `index.ts`：本项目写的薄封装，`window.HeroObject.mount(host, { variant, src })`。
- three.js 0.187.0，MIT。

## 重建

```sh
# 任意目录装好 three 与 esbuild，例如 /tmp/hero-build
node site/build-hero-object.mjs /tmp/hero-build/node_modules
```

产物 `site/public/components/hero-object/bundle.js`（约 700 KB，gzip 后约 180 KB），`site/build-static.mjs` 白名单里要保留这一项。

## 素材

`site/public/assets/brand-wave-512.png`：由 `../../品牌物料/01_品牌基础/少年创想家_logo_彩虹波浪_矢量.svg` 导出的 512px 透明 PNG。粒子版直接采样像素颜色；玻璃版会描摹它的轮廓后挤出，忽略颜色。

## 参数

预设都写在 `index.ts` 的 `PARTICLE` / `PARTICLE_COMPACT` / `GLASS`。桌面粒子：18000 颗、粒径 2.3、指针推开半径 120px、回弹 1、漂移 0.6；手机（`≤960px`）用 `PARTICLE_COMPACT`：4800 颗（按面积缩放，颗粒感一致）、推开半径 90px、`orbit:false`（手机上拖动转相机会把标志拧歪且回不来，只保留手指推开粒子）。触摸抬起由 `index.ts` 补发 `pointerleave`，否则粒子会以为指针一直按着。玻璃：玻璃：折射率 1.65、厚度 7、粗糙度 0.04、色散 1.8、tint `#7aa6ff`（密度 0.7）、挤出深度 0.22、倒角 0.7、环境亮度 1.5、环形灯用品牌蓝 `#316DF6`。玻璃在近白底上没有可折射的彩色内容，颜色主要靠 tint 与环境灯，比 LeiBox 演示（底下垫油画）更「蓝」一些；要更清透就把 tint 设空、tintDensity 调低。

页面侧：`site/public/index.html` 的 `#hero-object` 宿主（`data-src` 指向 bundle），`site.js` 的 `initHeroObject()` 在 `load` 后 `requestIdleCallback` 里取脚本、跨 960px 断点会重挂（手机/桌面的粒子数不同），离线包走 `#offline-hero-object` 内联块；手机端位置由 `initHeroOcean()` 里算出的 `--composer-mobile-top` 决定，并把 `--hero-grid-mobile-gap` 一起让开，避免压住输入框；`site.css` 里 `.hero-object` 只在 ≥961px 显示，居中**用负 margin 走布局**（`--hero-object-size` 变量），不要用 CSS `translate: -50% -50%`：GSAP 3.15 第一次渲染会把元素上的 translate/rotate/scale 属性折进它自己的 transform，并且只在 `round(offsetWidth/2) === round(-矩阵平移)` 时才把 `-50%` 还原成百分比；logo 宽是 `26vw`，1280 宽时算出 332.8px 这个判断就不成立，`site.js` 里 `fromTo` 的 `y: 0` 会把竖直方向那半个高度的居中偏移吃掉，表现为「滚到第二屏再回来 logo 掉了 167px」（2026-11-30 修复）。`fromTo` 固定起始值是为了避免挂载前 opacity 0 被当成起点。

## 首屏占位图（2026-11-30）

粒子包 729 KB 刻意延后到 `load` 之后的空闲时段加载，导致首屏这块会空白几秒。页面侧在宿主 `#hero-object` 里放了一张静态品牌图 `.hero-object-poster`（`assets/brand-wave-512.png`，和粒子取样用的是同一张图，所以静止形态一致），`data-state="ready"` 时 500ms 淡出、由 canvas 接管。

组件本身不负责占位图，不要在这里加；它是 `site/public/index.html` + `site.css` 的页面侧约定。若换品牌标，记得同时换 `assets/brand-wave-512.png`，否则占位形态和粒子形态不是同一个标。
