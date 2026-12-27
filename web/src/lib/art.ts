// Pictures that are painted once and then used as CSS images: a small shut envelope, and the grain of the page.
import { SHUT, painter, type Painter } from './cover.ts';

/**
 * A canvas as a CSS image with a short address. As a data URL the whole picture would stand in the styles, and the
 * browser would read all of it again for every envelope on every frame of a movement.
 */
function image(canvas: HTMLCanvasElement): string {
  const bytes = Uint8Array.from(atob(canvas.toDataURL().split(',')[1]!), (letter) => letter.charCodeAt(0));
  return `url(${URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))})`;
}

const KINDS = 5;
const painted = new Map<string, string>();
let brush: { canvas: HTMLCanvasElement; painter: Painter | null } | undefined;

/**
 * A shut envelope for places where many of them stand, `ratio` times as wide as it is high. The wax runs a little
 * differently on every one of five. Null without WebGL: then the plain panels in the styles are all there is.
 */
export function shutEnvelope(id: number, ratio: number): string | null {
  const kind = (Number.isInteger(id) ? Math.max(0, id) : 0) % KINDS;
  const key = `${kind}/${ratio}`;
  const known = painted.get(key);
  if (known) return known;
  if (!brush) {
    const canvas = document.createElement('canvas');
    brush = { canvas, painter: painter(canvas) };
  }
  if (!brush.painter) return null;
  const w = ratio > 2 ? 1100 : 640;
  const h = w / ratio;
  brush.painter.paint({ width: w, height: h, left: 0, top: 0, w, h, tip: h * 0.62, shoulder: 0, base: h * 0.985, seal: h * (ratio > 2 ? 0.125 : 0.105), sheet: w * 0.6, eye: w * 1.7, high: 0 }, SHUT, kind, true);
  const made = image(brush.canvas);
  painted.set(key, made);
  return made;
}

/** The grain of the page, painted once and shared as the CSS variable --grain. */
export function layGrain(): void {
  // Twice as fine as it is shown, for sharp screens.
  const size = 320;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const flat = canvas.getContext('2d')!;
  const dots = flat.createImageData(size, size);
  for (let at = 0; at < dots.data.length; at += 4) {
    dots.data.set(Math.random() < 0.5 ? [0, 0, 0, Math.random() * 26] : [255, 240, 220, Math.random() * 11], at);
  }
  flat.putImageData(dots, 0, 0);
  document.documentElement.style.setProperty('--grain', `${image(canvas)} 0 0 / 160px`);
}
