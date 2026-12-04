// Heuristic: does this page already render with a dark background?

interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

function parseColor(value: string): Rgba | null {
  // Computed colors come back as rgb()/rgba() (or color(srgb ...) in some cases).
  const m = value.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)/);
  if (!m) return null;
  let a = 1;
  if (m[4] !== undefined) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: +m[1], g: +m[2], b: +m[3], a };
}

/** Relative luminance (WCAG), 0 = black, 1 = white. */
function luminance({ r, g, b }: Rgba): number {
  const ch = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

/** First mostly-opaque background going up from the element under a point. */
function backgroundAt(x: number, y: number): Rgba | null {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el instanceof HTMLImageElement || el instanceof HTMLVideoElement || el instanceof HTMLCanvasElement) continue;
    const bg = parseColor(getComputedStyle(el).backgroundColor);
    if (bg && bg.a >= 0.5) return bg;
  }
  return null;
}

/**
 * Returns true if the page looks natively dark, false if light,
 * null if we can't tell yet (e.g. nothing rendered).
 */
export function detectNativeDark(): boolean | null {
  if (!document.body) return null;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (!w || !h) return null;

  // Sample a few spots so a dark header/hero alone doesn't decide it.
  const points: Array<[number, number]> = [
    [w * 0.5, h * 0.5],
    [w * 0.25, h * 0.75],
    [w * 0.75, h * 0.75],
    [w * 0.5, h * 0.2],
    [w * 0.1, h * 0.5],
  ];

  let dark = 0;
  let light = 0;
  for (const [x, y] of points) {
    const bg = backgroundAt(x, y);
    if (!bg) continue;
    if (luminance(bg) < 0.2) dark++;
    else light++;
  }

  if (dark + light === 0) {
    // Nothing opaque anywhere: the canvas color decides, which follows color-scheme.
    const scheme = getComputedStyle(document.documentElement).colorScheme;
    return /\bdark\b/.test(scheme) && !/\blight\b/.test(scheme);
  }
  return dark > light;
}
