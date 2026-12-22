<script lang="ts">
  // Words behind ribbed glass, in a box of any size. `clear` 0 shows glass, 1 shows the words.
  import { onMount, untrack } from 'svelte';
  import { Glazier, linesOf, scribble, sharedGlazier, type Words } from '../lib/glass.ts';

  interface Props {
    /** Decides the inks, and the scribble when there is no text. */
    id: number;
    text?: string | undefined;
    clear?: number;
    /** Font size in pixels, or below 1 as a part of the width of the box. */
    size?: number;
    leading?: number;
    /** Space around the words, as a part of the font size. */
    pad?: number;
    rib?: number;
    /** Sets the words smaller until all of them have room. */
    fit?: boolean;
    /** Keeps moving a little, like light does. */
    live?: boolean;
    label?: string;
  }
  let { id, text, clear = 0, size = 0.075, leading = 1.24, pad = 0.9, rib = 22, fit = false, live = false, label = '' }: Props = $props();

  let box = $state<HTMLElement>();
  let canvas = $state<HTMLCanvasElement>();
  let area = $state({ width: 0, height: 0 });
  let plain = $state(false);
  let ready = $state(false);
  let near = $state(false);
  const shownText = $derived(text ?? scribble(id));
  const em = $derived.by(() => {
    let em = size < 1 ? size * area.width : size;
    if (!fit || !ready || !area.height) return em;
    const high = (em: number) => (linesOf(shownText, { size: em, width: area.width - em * pad * 2 }).reduce((sum, line) => sum + (line ? 1 : 0.5), 0) * leading + pad * 1.6) * em;
    while (em > 12 && high(em) > area.height) em *= 0.95;
    return em;
  });

  /** What is shown right now, on its way to `clear`. */
  let shown = 0;
  let glazier: Glazier | null = null;
  let words: Words | null = null;
  let density = 1;

  function paint(now: number) {
    if (!glazier || !words || !canvas) return;
    glazier.draw(words, density, { time: live ? now / 1000 : id * 7.3 + 2, clear: shown, rib });
    if (glazier.canvas === canvas) return;
    if (canvas.width !== words.width || canvas.height !== words.height) Object.assign(canvas, { width: words.width, height: words.height });
    canvas.getContext('2d')!.drawImage(glazier.canvas, 0, 0);
  }

  onMount(() => {
    shown = clear;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const measure = new ResizeObserver(([entry]) => (area = { width: Math.round(entry!.contentRect.width), height: Math.round(entry!.contentRect.height) }));
    measure.observe(box!);
    const sight = new IntersectionObserver(([entry]) => (near = entry!.isIntersecting), { rootMargin: '200px' });
    sight.observe(box!);
    void document.fonts.load('500 40px Gambetta').then(() => (ready = true));
    let last = performance.now();
    let frame = requestAnimationFrame(function move(now: number) {
      const passed = Math.min(0.05, (now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(move);
      if (!near || !words) return;
      const before = shown;
      if (still) shown = clear;
      else if (shown !== clear) shown = clear > shown ? Math.min(clear, shown + passed / 2.4) : Math.max(clear, shown - passed / 1.6);
      if ((live && !still) || shown !== before) paint(now);
    });
    return () => {
      cancelAnimationFrame(frame);
      measure.disconnect();
      sight.disconnect();
      if (words) glazier?.forget(words);
    };
  });

  $effect(() => {
    if (!ready || !near || !canvas || !area.width || !area.height) return;
    glazier ??= live ? Glazier.on(canvas) : sharedGlazier();
    if (!glazier) return void (plain = true);
    if (words) glazier.forget(words);
    density = Math.min(devicePixelRatio || 1, live ? 1.5 : 2);
    words = glazier.write(shownText, id, area.width, area.height, density, { size: em, left: em * pad, top: em * pad * 0.8, width: area.width - em * pad * 2, leading });
    untrack(() => paint(performance.now()));
  });
</script>

<div class="glass" bind:this={box} role="img" aria-label={label || (clear < 1 ? 'Words behind glass, not readable yet' : shownText)}>
  {#if plain}
    <p style:font-size="{em}px" style:line-height={leading} style:padding="{em * pad * 0.8}px {em * pad}px" style:filter="blur({(1 - clear) * em * 0.3}px)">{shownText}</p>
  {:else}
    <canvas bind:this={canvas}></canvas>
  {/if}
</div>

<style>
  .glass { position: relative; width: 100%; height: 100%; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  p { font-family: var(--hand); font-weight: 500; letter-spacing: -0.018em; white-space: pre-wrap; transition: filter 1.5s; }
</style>
