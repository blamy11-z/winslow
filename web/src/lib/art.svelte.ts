// Pictures that are painted once and then used as CSS images: a small shut envelope, and the grain of the page.
import { SvelteMap } from 'svelte/reactivity';
import { SHUT, painter, type Painter } from './cover.ts';

/**
 * A canvas as a CSS image with a short address. As a data URL the whole picture would stand in the styles, and the
 * browser would read all of it again for every envelope on every frame of a movement.
 */
const image = (canvas: HTMLCanvasElement, done: (url: string) => void): void =>
  canvas.toBlob((file) => file && done(`url(${URL.createObjectURL(file)})`));

const KINDS = 5;
const painted = new SvelteMap<string, string>();
const begun = new Set<string>();
let easel: HTMLCanvasElement | undefined;
/** Undefined until the graphics card has built the picture. Whoever asked for an envelope is told when it has. */
let brush = $state.raw<Painter | null>();

/**
 * A shut envelope for places where many of them stand, `ratio` times as wide as it is high. The wax runs a little
 * differently on every one of five. 'none' while it is being painted, and null without WebGL: then the plain panels in the
 * styles are all there is.
 */
export function shutEnvelope(id: number, ratio: number): string | null {
  const kind = (Number.isInteger(id) ? Math.max(0, id) : 0) % KINDS;
  const key = `${kind}/${ratio}`;
  const known = painted.get(key);
  if (known) return known;
  if (!easel) painter((easel = document.createElement('canvas')), (made) => (brush = made));
  if (!brush) return brush === null ? null : 'none';
  if (begun.has(key)) return 'none';
  begun.add(key);
  const w = ratio > 2 ? 1100 : 640;
  const h = w / ratio;
  brush.paint({ width: w, height: h, left: 0, top: 0, w, h, tip: h * 0.62, shoulder: 0, base: h * 0.985, seal: h * (ratio > 2 ? 0.125 : 0.105), sheet: w * 0.6, eye: w * 1.7, high: 0, fold: 0 }, SHUT, kind, true);
  image(easel, (made) => painted.set(key, made));
  return 'none';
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
  image(canvas, (made) => document.documentElement.style.setProperty('--grain', `${made} 0 0 / 160px`));
}
