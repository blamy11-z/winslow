<script lang="ts">
  // A paper envelope with a wax seal. Its width comes from --w on a parent.
  //   flap  1 closed, 0 open        out  1 the sheet stands out, 0 it is inside        seal  0 or 1
  // With `smooth` a change plays by itself, one thing after the other. Without it the numbers are followed as they are.
  import type { Snippet } from 'svelte';
  import { wax } from '../lib/art.ts';
  import { stockOf, WAX } from '../lib/paper.ts';

  interface Props {
    id: number;
    title?: string;
    line?: string;
    flap?: number;
    out?: number;
    seal?: number;
    smooth?: boolean;
    sheet?: Snippet;
  }
  let { id, title = '', line = '', flap = 1, out = 0, seal = 1, smooth = false, sheet }: Props = $props();
  const number = $derived(Number.isInteger(id) ? Math.max(0, id) : 0);
  const stock = $derived(stockOf(number));
</script>

<span class={['envelope', { smooth, closing: smooth && flap === 1, closed: flap === 1 && out === 0, opened: flap < 1, turned: flap < 0.5, dark: stock.dark }]} style:--paper={stock.paper} style:--on={stock.ink} style:--lining={stock.lining} style:--wax={wax(number, WAX)} style:--flap={flap} style:--out={out}>
  <span class="hollow"></span>
  <span class="lid lined"><i></i><i class="in"></i></span>
  {#if sheet}<span class="slot"><span class="sheet">{@render sheet()}</span></span>{/if}
  <span class="side left"><i></i></span><span class="side right"><i></i></span><span class="foot"><i></i></span>
  <span class="lid shut">
    <i></i>
    <span class="words"><b dir="auto" class={{ long: title.length > 36, longer: title.length > 54 }}>{title}</b>{#if line}<small>{line}</small>{/if}</span>
  </span>
  <span class="seal" style:--set={seal}></span>
</span>

<style>
  .envelope { --h: calc(var(--w) / 1.44); --u: calc(var(--h) / 100); --r: calc(var(--u) * 2.4); --side: 95%; position: relative; display: block; width: var(--w); height: var(--h); perspective: calc(var(--w) * 3.2); perspective-origin: 50% 0; }
  .dark { --side: 76%; }
  .envelope > * { position: absolute; display: block; pointer-events: none; }
  .envelope::before { content: ''; position: absolute; inset: 1px; border-radius: var(--r); box-shadow: 0 0 0 1px rgb(40 24 10 / 0.05), 0 calc(var(--u) * 1) calc(var(--u) * 3) rgb(40 24 10 / 0.1), 0 calc(var(--u) * 9) calc(var(--u) * 18) calc(var(--u) * -8) rgb(40 24 10 / 0.34); }
  i { position: absolute; inset: 0; }
  .hollow { inset: 1px; border-radius: var(--r); background: linear-gradient(rgb(30 18 8 / 0.3), rgb(30 18 8 / 0.1) 40%) var(--lining); }

  /* Plain paper. What tells one panel from the next is only the light on its edge. */
  .side, .foot { inset: 0; }
  .side i, .foot i { border-radius: var(--r); background: var(--grain), var(--paper); }
  .side i { background: var(--grain), color-mix(in srgb, var(--paper) var(--side), #1c1008); }
  /* Folded open there is no round corner at the hinge. */
  .opened .hollow, .opened .side i { border-top-left-radius: 0; border-top-right-radius: 0; }
  .left i { clip-path: polygon(0 0, 52% 55%, 52% 60%, 0 100%); }
  .right i { clip-path: polygon(100% 0, 48% 55%, 48% 60%, 100% 100%); }
  .foot { filter: drop-shadow(0 calc(var(--u) * -0.25) calc(var(--u) * 0.5) rgb(30 18 8 / 0.16)); }
  .foot i { clip-path: polygon(0 100%, 0 97%, 45.6% 50%, 47.4% 48.5%, 49.2% 47.9%, 50.8% 47.9%, 52.6% 48.5%, 54.4% 50%, 100% 97%, 100% 100%); }

  /* The flap hangs from the top edge. Its two faces turn together; each is only visible from its own side. */
  .lid { left: 0; right: 0; top: 0; height: 68%; transform-origin: 50% 0; backface-visibility: hidden; }
  .shut { transform: rotateX(calc((1 - var(--flap)) * 180deg)); filter: drop-shadow(0 calc(var(--u) * 0.6) calc(var(--u) * 1.1) rgb(30 18 8 / 0.24)); }
  .shut i { background: var(--grain), color-mix(in srgb, var(--paper) 96%, #fff); border-radius: var(--r) var(--r) 0 0; clip-path: polygon(0 0, 100% 0, 54.4% 94.4%, 52.6% 97.4%, 50.8% 98.9%, 49.2% 98.9%, 47.4% 97.4%, 45.6% 94.4%); }
  /* The lined face is drawn pointing up, above the envelope, and folds down with the flap. */
  .lined { top: calc(1px - 68%); transform-origin: 50% 100%; transform: rotateX(calc(var(--flap) * -180deg)); filter: drop-shadow(0 0 1px rgb(30 18 8 / 0.2)); }
  .lined i { background: color-mix(in srgb, var(--paper) 97%, #2a1a0c); clip-path: polygon(0 100%, 100% 100%, 54.4% 5.6%, 52.6% 2.6%, 50.8% 1.1%, 49.2% 1.1%, 47.4% 2.6%, 45.6% 5.6%); }
  .lined .in { background: linear-gradient(transparent 70%, rgb(30 18 8 / 0.14)) var(--lining); clip-path: polygon(5.4% 100%, 94.6% 100%, 53.6% 13.4%, 51.8% 11%, 50% 10.4%, 48.2% 11%, 46.4% 13.4%); }

  .words { position: absolute; left: 21.5%; right: 21.5%; top: 15%; text-align: center; color: var(--on); }
  b { display: block; font: 500 max(15px, calc(var(--u) * 8.4)) / 1.1 var(--hand); letter-spacing: -0.014em; text-wrap: balance; overflow-wrap: anywhere; }
  .long { font-size: max(14px, calc(var(--u) * 7)); }
  .longer { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; font-size: max(13px, calc(var(--u) * 6)); }
  small { display: block; margin-top: calc(var(--u) * 2.4); font-size: max(12px, calc(var(--u) * 4.7)); line-height: 1.3; opacity: 0.8; }

  /* The sheet is longer than the envelope is high, and what would stick out at the bottom is cut off. */
  .slot { inset: calc(var(--h) * -0.8) 0 2%; overflow: hidden; }
  .sheet { position: absolute; left: 6.5%; right: 6.5%; top: calc(var(--h) * 0.84); height: calc(var(--h) * 1.5); padding: calc(var(--u) * 8) calc(var(--u) * 9); border-radius: calc(var(--u) * 1.4); color: #2a211b; background: linear-gradient(#fffdf7, #f6efe2); box-shadow: 0 calc(var(--u) * -1) calc(var(--u) * 5) rgb(30 18 8 / 0.22); pointer-events: auto; transform: translateY(calc(var(--h) * -0.56 * var(--out))); }

  .seal { left: 50%; top: 66.5%; width: calc(var(--u) * 19); height: calc(var(--u) * 19); margin: calc(var(--u) * -9.5); background: var(--wax) center / contain no-repeat; filter: drop-shadow(0 calc(var(--u) * 0.6) calc(var(--u) * 0.9) rgb(30 18 8 / 0.3)); opacity: var(--set); transform: scale(calc(1.7 - 0.7 * var(--set))); }

  /* What cannot be seen is not there for a screen reader or a search on the page either. */
  .closed .sheet, .turned .words { visibility: hidden; }

  .smooth .words { transition: visibility 0s 0.6s; }
  .smooth .seal { transition: opacity 0.25s, transform 0.4s var(--ease); }
  .smooth .lid { transition: transform 0.8s cubic-bezier(0.45, 0, 0.3, 1) 0.25s; }
  .smooth .sheet { transition: transform 0.9s var(--ease) 0.95s; }
  .closing .sheet { transition: transform 0.9s var(--ease), visibility 0s 1.5s; }
  .closing .lid { transition-delay: 0.7s; }
  .closing .seal { transition-delay: 1.45s; }
</style>
