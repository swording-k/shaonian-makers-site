/* 首页首屏中央的品牌标。
 * 渲染内核来自 Canvas UI 的 vanilla 版本（ParticleObjectVanilla.ts / GlassObjectVanilla.ts），
 * 这里只负责建 canvas、按预设调用，并把两种效果统一成一个 mount 入口。 */
import { createParticleObject, type ParticleObjectOptions } from "./ParticleObjectVanilla";
import { createGlassObject, type GlassObjectOptions } from "./GlassObjectVanilla";

export type HeroObjectVariant = "particle" | "glass";

export interface HeroObjectOptions {
  variant?: HeroObjectVariant;
  src?: string;
}

const PARTICLE: ParticleObjectOptions = {
  count: 18000,
  size: 2.3,
  sizeVariance: 0.6,
  radius: 120,
  strength: 1,
  swirl: 0.6,
  spring: 1,
  damping: 0.35,
  drift: 0.6,
  scale: 3,
  floatIntensity: 1,
  rotationIntensity: 0.6,
  floatSpeed: 1.5,
  orbit: true,
  zoom: false,
};

/* 手机首屏的品牌标只有桌面版约 1/4 的面积，粒子数按面积一起缩，保证颗粒感一致；
   手指拖动能推开粒子，不拖时自己漂移。orbit 关掉：手机上拖一下就把相机拧歪、
   标志再也回不到正面，只保留“手指推开粒子”这一层交互。 */
const PARTICLE_COMPACT: ParticleObjectOptions = {
  ...PARTICLE,
  count: 4800,
  radius: 90,
  floatSpeed: 1.2,
  orbit: false,
};

const GLASS: GlassObjectOptions = {
  ior: 1.65,
  thickness: 7,
  roughness: 0.04,
  dispersion: 1.8,
  clearcoat: 1,
  tint: "#7aa6ff",
  tintDensity: 0.7,
  depth: 0.22,
  bevel: 0.7,
  highlight: "#316DF6",
  environmentIntensity: 1.5,
  scale: 3,
  floatIntensity: 1,
  rotationIntensity: 0.6,
  floatSpeed: 1.5,
  orbit: true,
  zoom: false,
};

export function mountHeroObject(
  host: HTMLElement,
  options: HeroObjectOptions = {},
): { element: HTMLCanvasElement; variant: HeroObjectVariant; destroy: () => void } | null {
  const variant: HeroObjectVariant = options.variant === "glass" ? "glass" : "particle";
  const src = options.src || "";
  const compact = window.matchMedia("(max-width: 960px)").matches;
  const canvas = document.createElement("canvas");
  canvas.className = "hero-object-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const onError = () => {
    host.dataset.state = "error";
  };

  const instance =
    variant === "glass"
      ? createGlassObject({ canvas }, { ...GLASS, src, onError })
      : createParticleObject({ canvas }, { ...(compact ? PARTICLE_COMPACT : PARTICLE), src, onError });

  if (!instance) {
    canvas.remove();
    host.dataset.state = "unsupported";
    return null;
  }

  /* OrbitControls 构造时会把 canvas 的 touch-action 写成 none，手机上手指标放在 logo 上就滚不动页面；
     改回 pan-y：竖划照常滚页，横划才转视角 / 推粒子。 */
  canvas.style.touchAction = "pan-y";

  /* 触摸抬起时引擎收不到 pointerleave，指针会被当成一直按着，粒子再也回不到原位。
     桌面鼠标的 pointerleave 照旧，这里只补触摸。 */
  const releaseTouch = (event: PointerEvent) => {
    if (event.pointerType !== "touch") return;
    canvas.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "touch" }));
  };
  canvas.addEventListener("pointerup", releaseTouch);
  canvas.addEventListener("pointercancel", releaseTouch);

  host.dataset.state = "ready";
  host.dataset.variant = variant;
  (host as HTMLElement & { heroObject?: unknown }).heroObject = instance;

  return {
    element: canvas,
    variant,
    destroy() {
      instance.destroy();
      canvas.removeEventListener("pointerup", releaseTouch);
      canvas.removeEventListener("pointercancel", releaseTouch);
      canvas.remove();
      delete host.dataset.state;
    },
  };
}

window.HeroObject = { mount: mountHeroObject };
