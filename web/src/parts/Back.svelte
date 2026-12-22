<script lang="ts">
  // The back of an envelope, which can hold a sheet of paper and close over it.
  //   flap  0 open, 1 closed        out  0 the sheet is inside, 1 it stands out as far as it goes        seal  0 or 1
  // With `smooth` a change plays by itself, one thing after the other. Without it the numbers are followed as they are.
  import type { Snippet } from 'svelte';
  import { weave } from '../lib/art.ts';
  import { stockOf } from '../lib/paper.ts';

  let { id, flap = 1, out = 0, seal = 1, ratio, smooth = false, sheet }: { id: number; flap?: number; out?: number; seal?: number; ratio?: number; smooth?: boolean; sheet?: Snippet } = $props();
  const stock = $derived(stockOf(id));
  let inside = $state<HTMLCanvasElement>();
  let lining = $state<HTMLCanvasElement>();
  $effect(() => {
    if (inside) weave(inside, Math.max(0, id), stock.lining, 1.1);
    if (lining) weave(lining, Math.max(0, id), stock.lining, 1.1);
  });
</script>

<span class={['back', { smooth, closing: smooth && flap === 1 }]} style:--paper={stock.paper} style:--seal={stock.seal} style:--ratio={ratio ?? stock.ratio} style:--flap={flap} style:--out={out}>
  <span class="inside"><canvas bind:this={inside} width="560" height="400" aria-hidden="true"></canvas></span>
  <span class="lid lined"><i></i><canvas bind:this={lining} width="560" height="240" aria-hidden="true"></canvas></span>
  {#if sheet}<span class="slot"><span class="sheet">{@render sheet()}</span></span>{/if}
  <span class="pocket left"><i></i></span><span class="pocket right"><i></i></span><span class="pocket foot"><i></i></span>
  <span class="lid shut"><i></i></span>
  <span class="seal" style:--set={seal}><svg viewBox="0 0 50 36" aria-hidden="true"><path d="M7.5 9.5 17 26.5 25 14l8 12.5 9.5-17" /></svg></span>
</span>

<style>
  .back { --h: calc(var(--w) / var(--ratio)); --u: calc(var(--h) / 100); position: relative; display: block; width: var(--w); height: var(--h); perspective: calc(var(--w) * 3.2); perspective-origin: 50% 0; }
  .back > * { position: absolute; display: block; pointer-events: none; }
  .sheet { pointer-events: auto; }
  .back i { position: absolute; inset: 0; border-radius: calc(var(--u) * 3.4); }
  .pocket { inset: 0; }
  .inside { inset: 0 1px 1px; }
  .inside { border-radius: calc(var(--u) * 3.4); overflow: hidden; background: #2a211b; }
  .back::before { content: ''; position: absolute; inset: 1px; border-radius: calc(var(--u) * 3.4); box-shadow: 0 calc(var(--u) * 7) calc(var(--u) * 10) calc(var(--u) * -2) rgb(40 24 10 / 0.34); }
  canvas { width: 100%; height: 100%; }
  .inside::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgb(20 12 6 / 0.5), rgb(20 12 6 / 0.12) 40%); }

  /* The sheet is longer than the envelope is high, and what would stick out at the bottom is cut off. */
  .slot { inset: calc(var(--h) * -0.8) 0 2%; overflow: hidden; }
  .sheet {
    position: absolute; left: 6.5%; right: 6.5%; top: calc(var(--h) * 0.84); height: calc(var(--h) * 1.5); padding: calc(var(--u) * 8) calc(var(--u) * 9); border-radius: calc(var(--u) * 1.4); color: #2a211b; background: linear-gradient(#fffcf5, #f8f1e4); box-shadow: 0 calc(var(--u) * -1) calc(var(--u) * 5) rgb(30 18 8 / 0.22);
    transform: translateY(calc(var(--h) * -0.56 * var(--out)));
  }

  /* One soft shadow for the lowest fold; the sides are told apart by their light. */
  .foot { filter: drop-shadow(0 calc(var(--u) * -0.5) calc(var(--u) * 1.1) rgb(30 18 8 / 0.26)); }
  .left i { background: linear-gradient(90deg, color-mix(in srgb, var(--paper) 94%, #fff), color-mix(in srgb, var(--paper) 91%, #2a1a0c)); clip-path: polygon(0 0, 52% 54%, 0 100%); }
  .right i { background: linear-gradient(270deg, color-mix(in srgb, var(--paper) 94%, #fff), color-mix(in srgb, var(--paper) 88%, #2a1a0c)); clip-path: polygon(100% 0, 48% 54%, 100% 100%); }
  .foot i { background: linear-gradient(color-mix(in srgb, var(--paper) 88%, #fff), var(--paper) 60%, color-mix(in srgb, var(--paper) 93%, #2a1a0c)); clip-path: polygon(0 100%, 0 97%, 46% 49%, 47.6% 47.7%, 49.2% 47.1%, 50.8% 47.1%, 52.4% 47.7%, 54% 49%, 100% 97%, 100% 100%); }

  /* The flap hangs from the top edge. Its two faces turn together; each is only visible from its own side. */
  .lid { left: 0; right: 0; top: 0; height: 72%; transform-origin: 50% 0; backface-visibility: hidden; }
  .lid i { clip-path: polygon(0 0, 100% 0, 54% 95%, 52.4% 97.4%, 50.8% 98.6%, 49.2% 98.6%, 47.6% 97.4%, 46% 95%); }
  .shut { transform: rotateX(calc((1 - var(--flap)) * 180deg)); filter: drop-shadow(0 calc(var(--u) * 0.8) calc(var(--u) * 1.4) rgb(30 18 8 / 0.34)); }
  .shut i { background: linear-gradient(color-mix(in srgb, var(--paper) 90%, #fff), var(--paper) 60%, color-mix(in srgb, var(--paper) 94%, #2a1a0c)); }
  /* The lined face is drawn pointing up, above the envelope, and folds down with the flap. */
  .lined { top: -72%; transform-origin: 50% 100%; transform: rotateX(calc(var(--flap) * -180deg)); }
  .lined i { background: var(--paper); clip-path: polygon(0 100%, 100% 100%, 54% 5%, 52.4% 2.6%, 50.8% 1.4%, 49.2% 1.4%, 47.6% 2.6%, 46% 5%); }
  .lined canvas { position: absolute; inset: 0; clip-path: polygon(6.5% 100%, 93.5% 100%, 53.4% 12.4%, 51.6% 10.4%, 50% 9.8%, 48.4% 10.4%, 46.6% 12.4%); }

  .seal { left: 50%; top: 69%; width: calc(var(--u) * 21); height: calc(var(--u) * 21); margin: calc(var(--u) * -10.5); display: grid !important; place-items: center; border-radius: 47% 53% 50% 50% / 52% 48% 53% 47%; background: radial-gradient(circle at 34% 28%, color-mix(in srgb, var(--seal) 70%, #fff), var(--seal) 46%, color-mix(in srgb, var(--seal) 78%, #000)); box-shadow: 0 calc(var(--u) * 1) calc(var(--u) * 2.4) rgb(30 18 8 / 0.4), inset 0 0 0 calc(var(--u) * 1.3) rgb(255 255 255 / 0.1); opacity: var(--set); transform: scale(calc(1.7 - 0.7 * var(--set))); }
  .smooth .seal { transition: opacity 0.25s, transform 0.4s var(--ease); }
  .smooth .lid { transition: transform 0.8s cubic-bezier(0.45, 0, 0.3, 1) 0.25s; }
  .smooth .sheet { transition: transform 0.9s var(--ease) 0.95s; }
  .closing .sheet { transition-delay: 0s; }
  .closing .lid { transition-delay: 0.7s; }
  .closing .seal { transition-delay: 1.45s; }

  .seal svg { width: 62%; fill: none; stroke: color-mix(in srgb, var(--seal) 68%, #000); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 1px 0 rgb(255 255 255 / 0.28)); }
</style>
