<script lang="ts">
  // A letter as large as the window: black paper, one seal, and the words on the panels they belong to.
  // `cover.ts` paints it. This part puts text on it, and lets the seal be pulled.
  import { onMount, untrack, type Snippet } from 'svelte';
  import { GIVES, SHUT, fit, lowered, mouth, roomFor, painter, sheetTop, type Painter, type Pose, type Shape } from '../lib/cover.ts';

  interface Props {
    id: number;
    pose?: Pose;
    /** Free space above the envelope, for the header. */
    head?: number;
    flap?: Snippet;
    left?: Snippet;
    right?: Snippet;
    pocket?: Snippet;
    sheet?: Snippet;
    /** Somebody pulled, and the wax held. */
    onpull?: (() => void) | undefined;
    /** Where the upper edge of the sheet comes to rest, when that is not beside the header. */
    high?: number | undefined;
    /** Shows the open flap up to its tip, above the box. Otherwise the picture ends with the box, as it does with a window. */
    crown?: boolean;
    /** Given back: how far up that is. */
    above?: number;
    /** Pixels that the picture reaches further down than its box, for a long letter. */
    more?: number;
    /** Given back: how far the envelope has to move down until the whole letter is out, as a part of its height. */
    room?: number;
    /** And that height, in pixels. */
    tall?: number;
    /** Given back: there is something to see. */
    drawn?: boolean;
  }
  let { id, pose = SHUT, head = 72, flap, left, right, pocket, sheet, onpull, high, crown = false, above = $bindable(0), more = 0, room = $bindable(0.2), tall = $bindable(0), drawn = $bindable(false) }: Props = $props();

  let size = $state<{ width: number; height: number }>();
  const standing = $derived(size && fit(size.width, size.height, head, more, high));
  let box = $state<HTMLElement>();
  let canvas = $state<HTMLCanvasElement>();
  let brush = $state<Painter | null>();
  /** The bend of the paper while somebody pulls, in pixels. */
  let bow = $state(0);

  const measure = () => {
    if (box) size = { width: box.clientWidth, height: box.clientHeight };
  };
  /** As far as the paper gives. A pose says its bend as a part of this. */
  const most = $derived(standing ? standing.tip * GIVES : 80);
  const bend = $derived(bow + pose.bow * most);
  const shape = $derived(standing && (pose.drop ? lowered(standing, pose.drop) : standing));
  /** What is written ends with an empty margin, and part of that may stay inside. */
  let written = $state(0);
  let page = $state<HTMLElement>();
  /** Paper is folded between two lines, never through one, and rather between two paragraphs. */
  const fold = $derived.by(() => {
    const wish = standing?.fold ?? 0;
    if (!page || !written) return wish;
    const { top } = page.getBoundingClientRect();
    // Where there is ink: a picture as a whole, and every line of words from its tall letters to its tails.
    const rows: { from: number; to: number; em: number }[] = [];
    const parts = [...(page.firstElementChild?.children ?? [])];
    for (const part of parts.length ? parts : page.children) {
      if (part.matches('img, .voice')) {
        const box = part.getBoundingClientRect();
        rows.push({ from: box.top - top, to: box.bottom - top, em: 0 });
        continue;
      }
      const em = parseFloat(getComputedStyle(part).fontSize);
      const words = document.createRange();
      words.selectNodeContents(part);
      for (const line of words.getClientRects()) {
        const stands = line.bottom - top - em * 0.31;
        if (line.width > 1 && stands - em * 0.77 > (rows.at(-1)?.to ?? -1)) rows.push({ from: stands - em * 0.77, to: stands + em * 0.23, em });
      }
    }
    const last = rows.at(-1);
    if (!last) return wish;
    const gaps = rows.slice(1).map(({ from }, i) => {
      const { to, em } = rows[i]!;
      return { y: (to + from) / 2, off: from - to < em * 0.9 ? 60 : 0 };
    });
    gaps.push({ y: last.to + 24, off: 0 });
    const far = (gap: { y: number; off: number }) => Math.abs(gap.y - wish) + gap.off;
    return gaps.reduce((best, gap) => (far(gap) < far(best) ? gap : best)).y;
  });
  $effect(() => {
    if (!standing) return;
    tall = standing.h;
    if (written) room = roomFor(standing, written - 36);
    above = crown ? Math.max(0, Math.ceil(standing.tip - standing.top - room * standing.h + 12)) : 0;
  });
  onMount(() => {
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box!);
    // An envelope far down the page is made when somebody comes near it.
    let free = () => {};
    const near = new IntersectionObserver(([seen]) => {
      if (!seen!.isIntersecting) return;
      near.disconnect();
      free = painter(canvas!, (made) => {
        brush = made;
        drawn = true;
      });
    }, { rootMargin: '120% 0px' });
    near.observe(box!);
    const lost = () => (brush = null);
    canvas!.addEventListener('webglcontextlost', lost);
    return () => {
      watch.disconnect();
      near.disconnect();
      canvas?.removeEventListener('webglcontextlost', lost);
      free();
      cancelAnimationFrame(swing);
      clearTimeout(rest);
    };
  });

  /** While the flap swings it comes closer and looks larger, so the picture starts a little higher than the open flap ends. */
  const over = $derived(above && standing ? above + Math.round(standing.tip * 0.4) : 0);

  // Painted right where the change happens, which is already inside a frame, so paper and words never part.
  let rest: ReturnType<typeof setTimeout>;
  $effect(() => {
    const [now, used] = [{ ...pose, bow: bend }, brush];
    if (!used || !shape) return;
    const form = { ...shape, fold, top: shape.top + over, high: shape.high + over, height: shape.height + over };
    used.paint(form, now, id, false);
    clearTimeout(rest);
    rest = setTimeout(() => used.paint(form, now, id, true), 160);
  });

  // Pulling. The paper gives a little, the wax does not, and it falls back like a sheet that was let go.
  let swing = 0;
  let held = 0;
  let pulled = 0;
  function letGo(from: number) {
    cancelAnimationFrame(swing);
    const start = performance.now();
    const fall = (now: number) => {
      const t = Math.max(0, now - start) / 1000;
      bow = t > 0.7 ? 0 : from * Math.exp(-t * 7.5) * Math.cos(t * 26);
      if (bow < 0) bow *= -0.25;
      if (t <= 0.7) swing = requestAnimationFrame(fall);
    };
    swing = requestAnimationFrame(fall);
  }
  function strain() {
    cancelAnimationFrame(swing);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const start = performance.now();
    const pull = (now: number) => {
      const t = Math.max(0, now - start) / 420;
      bow = most * 0.8 * (1 - (1 - Math.min(1, t)) ** 3) + (t > 0.55 ? Math.sin(now / 11) * 1.3 : 0);
      if (t < 1.7) swing = requestAnimationFrame(pull);
      else letGo(bow);
    };
    swing = requestAnimationFrame(pull);
  }
  function down(event: PointerEvent) {
    if (event.button) return;
    held = event.clientY;
    pulled = 0;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent) {
    if (!held) return;
    pulled = Math.max(pulled, Math.abs(held - event.clientY));
    if (pulled < 5) return;
    cancelAnimationFrame(swing);
    bow = most * (1 - Math.exp(-Math.max(0, held - event.clientY) / 210));
  }
  function up() {
    if (!held) return;
    held = 0;
    if (pulled >= 5) letGo(untrack(() => bow));
  }
  /** A click, a tap or the keyboard. After a real pull the paper has already moved. */
  function click() {
    if (pulled < 5) strain();
    pulled = 0;
    onpull?.();
  }
  const whole = $derived(pose.crack === 0 && pose.turn === 0 && pose.stamp === 1);
  const vars = $derived(
    shape
      ? `--left:${shape.left}px;--top:${shape.top}px;--w:${shape.w}px;--h:${shape.h}px;--tip:${shape.tip}px;--seal:${shape.seal}px;--sheet:${shape.sheet}px;--eye:${shape.eye}px;--turn:${pose.turn * 180}deg;--bow:${bend}px;--mouth:${mouth(shape)};--sheet-top:${sheetTop(shape, pose.out)}px`
      : '',
  );
</script>

<div class={['cover', { plain: brush === null }]} bind:this={box} style={vars}>
  <canvas bind:this={canvas} class={{ bare: !brush }} style:top="{-over}px" style:height="calc(100% + {more + over}px)" aria-hidden="true"></canvas>
  {#if brush === null}
    <div class="panels" aria-hidden="true">
      {#if pose.turn > 0.5}<i class="up"></i>{/if}
      <i class="sides"></i>
      {#if pose.turn > 0}<i class="lining"></i>{/if}
      <i class="front"></i>
      {#if pose.turn === 0}
        <i class="down"></i>
        <b style:scale={pose.stamp}><svg viewBox="-1 -1 2 2"><path d="m-.4-.2.215.4L0-.1l.185.3L.4-.2" /></svg></b>
      {/if}
    </div>
  {/if}
  {#if shape}
    {#if sheet}<div class={['mouth', { in: pose.out < 0.001, early: brush === undefined }]}><div class="sheet" bind:this={page} bind:clientHeight={written}>{@render sheet()}</div></div>{/if}
    {#if left}<div class="side left">{@render left()}</div>{/if}
    {#if right}<div class="side right">{@render right()}</div>{/if}
    {#if pocket}<div class="pocket">{@render pocket()}</div>{/if}
    {#if flap}<div class="eye"><div class={['flap', { over: pose.turn > 0.44 }]}>{@render flap()}</div></div>{/if}
    <!-- For a hand. Every page has a button with words that does the same. -->
    {#if onpull && whole}<button type="button" class="wax" tabindex="-1" aria-hidden="true" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onclick={click}></button>{/if}
  {/if}
</div>

<style>
  .cover { position: relative; width: 100%; height: 100%; }
  /* The words are there first, and the paper comes up around them. */
  canvas { position: absolute; left: 0; width: 100%; pointer-events: none; transition: opacity 0.45s; }
  .bare { opacity: 0; }
  .eye, .mouth { position: absolute; inset: 0; pointer-events: none; }
  .mouth { inset: 0 0 auto; height: calc(var(--top) + var(--h)); }
  .in { visibility: hidden; }
  /* Ink without its paper. The keyboard still finds what is written there. */
  .early { opacity: 0; }
  .eye { perspective: var(--eye); perspective-origin: 50% calc(var(--top) + var(--h) * 0.46); }
  .flap { position: absolute; left: var(--left); top: var(--top); width: var(--w); height: var(--tip); transform-origin: 50% 0; transform: rotateX(var(--turn)) translateZ(var(--bow)); backface-visibility: hidden; }
  .flap > :global(*) { pointer-events: auto; }
  .over { visibility: hidden; }

  .side { position: absolute; top: calc(var(--top) + var(--h) * 0.52); width: calc(var(--w) * 0.2); translate: 0 -50%; }
  .left { left: calc(var(--left) + clamp(18px, 2.6vw, 52px)); }
  .right { right: calc(var(--left) + clamp(18px, 2.6vw, 52px)); text-align: right; }
  .pocket { position: absolute; left: var(--left); width: var(--w); top: calc(var(--top) + var(--tip) + var(--seal) * 0.92); height: calc(var(--h) - var(--tip) - var(--seal) * 0.92); display: grid; align-content: safe center; justify-items: center; text-align: center; }

  .mouth { clip-path: var(--mouth); }
  .sheet { position: absolute; left: 50%; top: var(--sheet-top); width: var(--sheet); translate: -50% 0; pointer-events: auto; color: var(--dark); }

  .wax { position: absolute; left: 50%; top: calc(var(--top) + var(--tip) - var(--seal) * 1.2); width: calc(var(--seal) * 2); height: calc(var(--seal) * 2); translate: -50% 0; border-radius: 50%; cursor: grab; touch-action: pan-x; }
  .wax:active { cursor: grabbing; }

  /* Without WebGL: the same four panels, flat. */
  .panels i { position: absolute; left: var(--left); top: var(--top); width: var(--w); height: var(--h); border-radius: 8px; }
  .panels .sides { background: #161210; }
  .panels .front { background: linear-gradient(#231d18, #171310); clip-path: polygon(0 100%, 50% 47%, 100% 100%); }
  .panels .down { height: var(--tip); background: linear-gradient(#2b241e, #211b17); clip-path: polygon(0 0, 100% 0, 50% 100%); }
  .panels .lining { background: linear-gradient(#5d1a0f, #34100a 50%); clip-path: polygon(0 0, 100% 0, 50% 50%); }
  .panels .up { top: calc(var(--top) - var(--tip)); height: var(--tip); background: linear-gradient(#8f2b1a, #6d1f12); clip-path: polygon(0 100%, 50% 0, 100% 100%); }
  .panels b { position: absolute; left: 50%; top: calc(var(--top) + var(--tip) - var(--seal) * 1.2); width: calc(var(--seal) * 2); height: calc(var(--seal) * 2); translate: -50% 0; border-radius: 50%; background: var(--wax); }
  .panels svg { display: block; fill: none; stroke: #8f2415; stroke-width: 0.11; stroke-linecap: round; stroke-linejoin: round; }
  /* It reaches down into the envelope, and the edge of the opening cuts it off. */
  .plain .sheet::before { content: ''; position: absolute; z-index: -1; inset: 0 0 -200vh; border-radius: 3px; background: var(--cream); }
</style>
