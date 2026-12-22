<script lang="ts">
  // An envelope of colored paper, lined with folded cloth that also trims its flap. Its width comes from --w on a parent.
  //   flap  1 closed, 0 open        out  1 the sheet stands out, 0 it is inside        seal  0 or 1
  // With `smooth` a change plays by itself, one thing after the other. Without it the numbers are followed as they are.
  import type { Snippet } from 'svelte';
  import { weave } from '../lib/art.ts';
  import { stockOf } from '../lib/paper.ts';

  interface Props {
    id: number;
    title?: string;
    line?: string;
    flap?: number;
    out?: number;
    seal?: number;
    smooth?: boolean;
    /** Pixels the cloth is painted with, across. */
    pixels?: number;
    sheet?: Snippet;
  }
  let { id, title = '', line = '', flap = 1, out = 0, seal = 1, smooth = false, pixels = 420, sheet }: Props = $props();
  const stock = $derived(stockOf(id));
  let inside = $state<HTMLCanvasElement>();
  let lining = $state<HTMLCanvasElement>();
  let trim = $state<HTMLCanvasElement>();
  $effect(() => {
    // Only what can be seen is painted: the trim of a closed envelope, the lining of an open one.
    const number = Math.max(0, id);
    if (inside) weave(inside, number, stock.lining, 1.1);
    if (lining) weave(lining, number, stock.lining, 1.1);
    if (trim) weave(trim, number, stock.lining, 0.8);
  });
</script>

<span class={['envelope', { smooth, closing: smooth && flap === 1 }]} style:--paper={stock.paper} style:--on={stock.ink} style:--wax={stock.seal} style:--flap={flap} style:--out={out}>
  <span class="hollow">{#if flap < 1 || smooth}<canvas bind:this={inside} width={pixels} height={Math.round(pixels / 1.44)} aria-hidden="true"></canvas>{/if}</span>
  <span class="lid lined"><i></i>{#if flap < 1 || smooth}<canvas bind:this={lining} width={pixels} height={Math.round(pixels / 2)} aria-hidden="true"></canvas>{/if}</span>
  {#if sheet}<span class="slot"><span class="sheet">{@render sheet()}</span></span>{/if}
  <span class="side left"><i></i></span><span class="side right"><i></i></span><span class="foot"><i></i></span>
  <span class="lid shut">
    <canvas class="trim" bind:this={trim} width={pixels} height={Math.round(pixels / 2)} aria-hidden="true"></canvas>
    <i></i>
    <span class="words"><b>{title}</b>{#if line}<small>{line}</small>{/if}</span>
  </span>
  <span class="seal" style:--set={seal}><svg viewBox="0 0 50 36" aria-hidden="true"><path d="M7.5 9.5 17 26.5 25 14l8 12.5 9.5-17" /></svg></span>
</span>

<style>
  .envelope { --h: calc(var(--w) / 1.44); --u: calc(var(--h) / 100); --r: calc(var(--u) * 3.4); position: relative; display: block; width: var(--w); height: var(--h); perspective: calc(var(--w) * 3.2); perspective-origin: 50% 0; }
  .envelope > * { position: absolute; display: block; pointer-events: none; }
  .envelope::before { content: ''; position: absolute; inset: 1px; border-radius: var(--r); box-shadow: 0 1px 2px rgb(40 24 10 / 0.2), 0 calc(var(--u) * 8) calc(var(--u) * 12) calc(var(--u) * -3) rgb(40 24 10 / 0.36); }
  i { position: absolute; inset: 0; }
  canvas { display: block; width: 100%; height: 100%; }
  .hollow { inset: 0 1px 1px; border-radius: var(--r); overflow: hidden; background: #2a211b; }
  .hollow::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgb(20 12 6 / 0.55), rgb(20 12 6 / 0.1) 44%); }

  /* Paper: a little light from above, and fibres. */
  .side, .foot { inset: 0; }
  .side i, .foot i { border-radius: var(--r); }
  .left i { background: var(--grain), linear-gradient(96deg, color-mix(in srgb, var(--paper) 90%, #fff), color-mix(in srgb, var(--paper) 90%, #2a1a0c) 54%); clip-path: polygon(0 0, 52% 55%, 52% 60%, 0 100%); }
  .right i { background: var(--grain), linear-gradient(264deg, color-mix(in srgb, var(--paper) 93%, #fff), color-mix(in srgb, var(--paper) 85%, #2a1a0c) 54%); clip-path: polygon(100% 0, 48% 55%, 48% 60%, 100% 100%); }
  .foot { filter: drop-shadow(0 calc(var(--u) * -0.5) calc(var(--u) * 1.2) rgb(30 18 8 / 0.3)); }
  .foot i { background: var(--grain), linear-gradient(transparent 46%, rgb(255 255 255 / 0.2) 47%, transparent 74%), linear-gradient(var(--paper) 70%, color-mix(in srgb, var(--paper) 90%, #2a1a0c)); clip-path: polygon(0 100%, 0 97%, 45.6% 50%, 47.4% 48.5%, 49.2% 47.9%, 50.8% 47.9%, 52.6% 48.5%, 54.4% 50%, 100% 97%, 100% 100%); }

  /* The flap hangs from the top edge. Its two faces turn together; each is only visible from its own side. */
  .lid { left: 0; right: 0; top: 0; height: 74%; transform-origin: 50% 0; backface-visibility: hidden; }
  .shut { transform: rotateX(calc((1 - var(--flap)) * 180deg)); filter: drop-shadow(0 calc(var(--u) * 0.9) calc(var(--u) * 1.5) rgb(30 18 8 / 0.4)); }
  .trim { position: absolute; inset: 0; border-radius: var(--r) var(--r) 0 0; clip-path: polygon(0 0, 100% 0, 54.4% 94.4%, 52.6% 97.4%, 50.8% 98.9%, 49.2% 98.9%, 47.4% 97.4%, 45.6% 94.4%); }
  .shut i { background: var(--grain), linear-gradient(color-mix(in srgb, var(--paper) 88%, #fff), var(--paper) 52%, color-mix(in srgb, var(--paper) 95%, #2a1a0c)); border-radius: var(--r) var(--r) 0 0; clip-path: polygon(3.1% 0, 96.9% 0, 54% 87.6%, 52.4% 90.4%, 50.8% 91.6%, 49.2% 91.6%, 47.6% 90.4%, 46% 87.6%); }
  /* The lined face is drawn pointing up, above the envelope, and folds down with the flap. */
  .lined { top: -74%; transform-origin: 50% 100%; transform: rotateX(calc(var(--flap) * -180deg)); }
  .lined i { background: var(--paper); clip-path: polygon(0 100%, 100% 100%, 54.4% 5.6%, 52.6% 2.6%, 50.8% 1.1%, 49.2% 1.1%, 47.4% 2.6%, 45.6% 5.6%); }
  .lined canvas { position: absolute; inset: 0; clip-path: polygon(5.4% 100%, 94.6% 100%, 53.6% 13.4%, 51.8% 11%, 50% 10.4%, 48.2% 11%, 46.4% 13.4%); }

  .words { position: absolute; left: 21.5%; right: 21.5%; top: 12.5%; text-align: center; color: var(--on); }
  b { display: block; font: 500 max(15px, calc(var(--u) * 9.8)) / 1.08 var(--hand); letter-spacing: -0.016em; text-wrap: balance; overflow-wrap: anywhere; }
  small { display: block; margin-top: calc(var(--u) * 2.6); font-size: max(12px, calc(var(--u) * 5.8)); line-height: 1.3; }

  /* The sheet is longer than the envelope is high, and what would stick out at the bottom is cut off. */
  .slot { inset: calc(var(--h) * -0.8) 0 2%; overflow: hidden; }
  .sheet { position: absolute; left: 6.5%; right: 6.5%; top: calc(var(--h) * 0.84); height: calc(var(--h) * 1.5); padding: calc(var(--u) * 8) calc(var(--u) * 9); border-radius: calc(var(--u) * 1.4); color: #2a211b; background: linear-gradient(#fffdf7, #f6efe2); box-shadow: 0 calc(var(--u) * -1) calc(var(--u) * 5) rgb(30 18 8 / 0.22); pointer-events: auto; transform: translateY(calc(var(--h) * -0.56 * var(--out))); }

  .seal { left: 50%; top: 69%; width: calc(var(--u) * 20); height: calc(var(--u) * 20); margin: calc(var(--u) * -10); display: grid !important; place-items: center; border-radius: 47% 53% 50% 50% / 52% 48% 53% 47%; background: radial-gradient(circle at 34% 28%, color-mix(in srgb, var(--wax) 66%, #fff), var(--wax) 46%, color-mix(in srgb, var(--wax) 78%, #000)); box-shadow: 0 calc(var(--u) * 1.1) calc(var(--u) * 2.6) rgb(30 18 8 / 0.44), inset 0 0 0 calc(var(--u) * 1.4) rgb(255 255 255 / 0.12); opacity: var(--set); transform: scale(calc(1.7 - 0.7 * var(--set))); }
  .seal svg { width: 60%; fill: none; stroke: color-mix(in srgb, var(--wax) 64%, #000); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 1px 0 rgb(255 255 255 / 0.3)); }

  .smooth .seal { transition: opacity 0.25s, transform 0.4s var(--ease); }
  .smooth .lid { transition: transform 0.8s cubic-bezier(0.45, 0, 0.3, 1) 0.25s; }
  .smooth .sheet { transition: transform 0.9s var(--ease) 0.95s; }
  .closing .sheet { transition-delay: 0s; }
  .closing .lid { transition-delay: 0.7s; }
  .closing .seal { transition-delay: 1.45s; }
</style>
