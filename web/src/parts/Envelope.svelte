<script lang="ts">
  // An envelope made of folded cloth, cut and sewn from the letter's number. Its size comes from --w on a parent.
  //   flap  1 closed, 0 open        out  1 the sheet stands out, 0 it is inside        seal  0 or 1
  // With `smooth` a change plays by itself, one thing after the other. Without it the numbers are followed as they are.
  import type { Snippet } from 'svelte';
  import { weave } from '../lib/art.ts';
  import { clothOf } from '../lib/cloth.ts';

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
  let { id, title = '', line = '', flap = 1, out = 0, seal = 1, smooth = false, pixels = 380, sheet }: Props = $props();
  const cloth = $derived(clothOf(id));
  let body = $state<HTMLCanvasElement>();
  let front = $state<HTMLCanvasElement>();
  let foot = $state<HTMLCanvasElement>();
  let lining = $state<HTMLCanvasElement>();
  $effect(() => {
    // The lower fold is the same piece of cloth as the body, so that the folds run on.
    if (body) weave(body, cloth.seed, cloth.ink, 1.25);
    if (foot) weave(foot, cloth.seed, cloth.ink, 1.25);
    if (front) weave(front, cloth.seed + 3, cloth.ink, 0.95);
    if (lining) weave(lining, cloth.seed + 5, cloth.lining, 0.95);
  });
</script>

<span class={['envelope', { smooth, closing: smooth && flap === 1 }]} style:--seal={cloth.seal} style:--deep={cloth.ink[0]} style:--flap={flap} style:--out={out}>
  <span class="hollow"></span>
  <span class="lid lined"><canvas bind:this={lining} width={pixels} height={Math.round(pixels * 0.923)} aria-hidden="true"></canvas></span>
  {#if sheet}<span class="slot"><span class="sheet">{@render sheet()}</span></span>{/if}
  <span class="body"><canvas bind:this={body} width={pixels} height={Math.round(pixels * 1.42)} aria-hidden="true"></canvas><i class="left"></i><i class="right"></i></span>
  <span class="foot"><span><canvas bind:this={foot} width={pixels} height={Math.round(pixels * 1.42)} aria-hidden="true"></canvas></span></span>
  <span class="lid shut"><span class="cut"><canvas bind:this={front} width={pixels} height={Math.round(pixels * 0.923)} aria-hidden="true"></canvas><span class="words"><b>{title}</b>{#if line}<small>{line}</small>{/if}</span></span></span>
  <span class="seal" style:--set={seal}><svg viewBox="0 0 50 36" aria-hidden="true"><path d="M7.5 9.5 17 26.5 25 14l8 12.5 9.5-17" /></svg></span>
</span>

<style>
  .envelope { --h: calc(var(--w) * 1.42); --u: calc(var(--w) / 100); position: relative; display: block; width: var(--w); height: var(--h); perspective: calc(var(--w) * 4); perspective-origin: 50% 0; color: #fffaf1; }
  .envelope > * { position: absolute; display: block; pointer-events: none; }
  canvas { display: block; width: 100%; height: 100%; }
  .envelope::before { content: ''; position: absolute; inset: 2px; border-radius: calc(var(--u) * 7); box-shadow: 0 calc(var(--u) * 9) calc(var(--u) * 17) calc(var(--u) * -7) rgb(20 16 10 / 0.5); }
  .hollow { inset: 0; border-radius: calc(var(--u) * 7); background: color-mix(in srgb, var(--deep) 70%, #000); }

  /* The body leaves a V open at the top, which the flap covers. */
  .body { inset: 0; overflow: hidden; border-radius: calc(var(--u) * 7); clip-path: polygon(0 0, 50% 47%, 100% 0, 100% 100%, 0 100%); }
  .body i { position: absolute; inset: 0; }
  .left { background: linear-gradient(100deg, rgb(255 250 241 / 0.1), rgb(20 14 9 / 0.14) 52%); clip-path: polygon(0 0, 50% 47%, 50% 60%, 0 100%); }
  .right { background: linear-gradient(260deg, rgb(255 250 241 / 0.06), rgb(20 14 9 / 0.24) 52%); clip-path: polygon(100% 0, 50% 47%, 50% 60%, 100% 100%); }
  .foot { inset: 0; filter: drop-shadow(0 calc(var(--u) * -0.7) calc(var(--u) * 1.4) rgb(20 14 9 / 0.62)); }
  .foot > span { position: absolute; inset: 0; overflow: hidden; border-radius: calc(var(--u) * 7); clip-path: polygon(0 97%, 45% 58.4%, 47.4% 56.8%, 50% 56.2%, 52.6% 56.8%, 55% 58.4%, 100% 97%, 100% 100%, 0 100%); }
  .foot > span::after { content: ''; position: absolute; inset: 0; background: linear-gradient(transparent 56%, rgb(255 250 241 / 0.2) 57%, rgb(255 250 241 / 0.03) 84%); }

  .lid { left: 0; right: 0; top: 0; height: 65%; transform-origin: 50% 0; backface-visibility: hidden; }
  .shut { transform: rotateX(calc((1 - var(--flap)) * 180deg)); filter: drop-shadow(0 calc(var(--u) * 1.4) calc(var(--u) * 2) rgb(20 14 9 / 0.55)); }
  .cut { position: absolute; inset: 0; overflow: hidden; border-radius: calc(var(--u) * 7) calc(var(--u) * 7) 0 0; clip-path: polygon(0 0, 100% 0, 100% 7%, 55% 96%, 53% 98.6%, 50% 100%, 47% 98.6%, 45% 96%, 0 7%); }
  .cut::after { content: ''; position: absolute; inset: 0; background: linear-gradient(rgb(20 14 9 / 0.62), rgb(20 14 9 / 0.52) 38%, transparent 74%); }
  .lined { top: -65%; transform-origin: 50% 100%; transform: rotateX(calc(var(--flap) * -180deg)); }
  .lined canvas { clip-path: polygon(1% 100%, 99% 100%, 55% 4%, 53% 1.4%, 50% 0, 47% 1.4%, 45% 4%); }

  .words { position: absolute; z-index: 1; inset: calc(var(--u) * 9) calc(var(--u) * 11) auto; text-align: center; text-shadow: 0 0 calc(var(--u) * 3) rgb(20 14 9 / 0.45); }
  b { display: block; font-size: max(16px, calc(var(--u) * 8)); font-weight: 500; line-height: 1.12; letter-spacing: -0.022em; overflow-wrap: anywhere; text-wrap: balance; }
  small { display: block; margin-top: calc(var(--u) * 3); font-size: max(13px, calc(var(--u) * 4.9)); }

  .slot { inset: -70% 0 calc(var(--u) * 5); overflow: hidden; }
  .sheet { position: absolute; left: 8%; right: 8%; top: calc(var(--h) * 0.76); height: var(--h); padding: calc(var(--u) * 8); border-radius: calc(var(--u) * 1.6); color: #2a211b; background: linear-gradient(#fffdf7, #f6efe2); box-shadow: 0 0 calc(var(--u) * 5) rgb(20 14 9 / 0.3); pointer-events: auto; transform: translateY(calc(var(--h) * -0.5 * var(--out))); }

  .seal { left: 50%; top: 63%; width: calc(var(--u) * 19); height: calc(var(--u) * 19); margin: calc(var(--u) * -9.5); display: grid !important; place-items: center; border-radius: 47% 53% 50% 50% / 52% 48% 53% 47%; background: radial-gradient(circle at 34% 28%, color-mix(in srgb, var(--seal) 66%, #fff), var(--seal) 46%, color-mix(in srgb, var(--seal) 76%, #000)); box-shadow: 0 calc(var(--u) * 1.2) calc(var(--u) * 2.6) rgb(20 14 9 / 0.5), inset 0 0 0 calc(var(--u) * 1.3) rgb(255 255 255 / 0.12); opacity: var(--set); transform: scale(calc(1.7 - 0.7 * var(--set))); }
  .seal svg { width: 60%; fill: none; stroke: color-mix(in srgb, var(--seal) 62%, #000); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 1px 0 rgb(255 255 255 / 0.3)); }

  .smooth .seal { transition: opacity 0.25s, transform 0.4s var(--ease); }
  .smooth .lid { transition: transform 0.8s cubic-bezier(0.45, 0, 0.3, 1) 0.25s; }
  .smooth .sheet { transition: transform 0.9s var(--ease) 0.95s; }
  .closing .sheet { transition-delay: 0s; }
  .closing .lid { transition-delay: 0.7s; }
  .closing .seal { transition-delay: 1.45s; }
</style>
