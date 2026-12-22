<script lang="ts">
  // The front of an envelope: who it is for, a stamp of its own cloth with the year it opens, and a postmark with the
  // day. Its width comes from --w on a parent.
  import { weave } from '../lib/art.ts';
  import { stockOf } from '../lib/paper.ts';

  let { id, title, from = '', opensAt, ratio }: { id: number; title: string; from?: string; opensAt: number | null; ratio?: number } = $props();
  const stock = $derived(stockOf(id));
  const date = $derived(opensAt === null || !Number.isFinite(opensAt) ? null : new Date(opensAt));
  const year = $derived(date ? String(date.getFullYear()) : '');
  const day = $derived(date ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');
  let stamp = $state<HTMLCanvasElement>();
  $effect(() => {
    if (stamp) weave(stamp, Math.max(0, id), stock.lining, 0.9);
  });
  const own = $props.id();
</script>

<span class="front" style:--paper={stock.paper} style:--on={stock.ink} style:--ratio={ratio ?? stock.ratio}>
  {#if from}<span class="from">{from}</span>{/if}
  <span class="stamp"><canvas bind:this={stamp} width="160" height="166" aria-hidden="true"></canvas><span>{year}</span></span>
  {#if date}
    <svg class="mark" viewBox="0 0 156 88" aria-hidden="true">
      <path id="{own}-ring" d="M10.5 44a33.5 33.5 0 1 1 67 0a33.5 33.5 0 1 1-67 0" stroke="none" />
      <g><circle cx="44" cy="44" r="42" /><circle cx="44" cy="44" r="30" />
      <path d="M90 26q8-6 16 0t16 0 16 0 16 0M90 38q8-6 16 0t16 0 16 0 16 0M90 50q8-6 16 0t16 0 16 0 16 0M90 62q8-6 16 0t16 0 16 0 16 0" /></g>
      <text class="round"><textPath href="#{own}-ring" startOffset="1%">NOT BEFORE · NOT BEFORE ·</textPath></text>
      <text x="44" y="42" class="day">{day}</text><text x="44" y="58" class="day">{year}</text>
    </svg>
  {/if}
  <b>{title}</b>
</span>

<style>
  .front {
    --h: calc(var(--w) / var(--ratio)); --u: calc(var(--h) / 100);
    position: relative; display: block; width: var(--w); height: var(--h); border-radius: calc(var(--u) * 3.4); overflow: hidden; color: var(--on); isolation: isolate;
    background: linear-gradient(168deg, color-mix(in srgb, var(--paper) 90%, #fff), var(--paper) 46%, color-mix(in srgb, var(--paper) 92%, #2a1a0c));
  }
  .front::before { content: ''; position: absolute; inset: 0; background: var(--grain); }
  .front::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.3), inset 0 0 0 1px rgb(42 26 12 / 0.08); }
  .from { position: absolute; left: calc(var(--u) * 7.5); top: calc(var(--u) * 7.5); max-width: 40%; font-size: max(12px, calc(var(--u) * 6)); line-height: 1.25; }
  b { position: absolute; left: calc(var(--u) * 7.5); right: calc(var(--u) * 9); bottom: calc(var(--u) * 8); font: 500 max(17px, calc(var(--u) * 11.6)) / 1.06 var(--hand); letter-spacing: -0.022em; text-wrap: balance; overflow-wrap: anywhere; }
  .stamp {
    --tooth: calc(var(--u) * 3);
    position: absolute; right: calc(var(--u) * 6.5); top: calc(var(--u) * 6.5); width: calc(var(--u) * 28); height: calc(var(--u) * 37); padding: calc(var(--u) * 2.2) calc(var(--u) * 2.2) 0; background: #fdf8ee;
    mask: radial-gradient(circle at center, transparent 34%, #000 37%) calc(var(--tooth) / -2) calc(var(--tooth) / -2) / var(--tooth) var(--tooth) round, linear-gradient(#000 0 0) center / calc(100% - var(--tooth)) calc(100% - var(--tooth)) no-repeat;
  }
  .stamp canvas { display: block; width: 100%; height: calc(var(--u) * 24.4); }
  .stamp span { display: block; font-size: calc(var(--u) * 7.2); font-weight: 500; letter-spacing: -0.03em; line-height: calc(var(--u) * 9.4); text-align: center; color: #2a211b; }
  .mark { position: absolute; right: calc(var(--u) * 20); top: calc(var(--u) * 8); width: calc(var(--u) * 64); transform: rotate(-9deg); fill: none; stroke: var(--on); stroke-width: 1.1; }
  .mark g { opacity: 0.55; }
  .mark text { fill: var(--on); stroke: none; }
  .round { font-size: 9px; letter-spacing: 0.12em; font-weight: 500; }
  .day { font-size: 14px; font-weight: 500; text-anchor: middle; letter-spacing: -0.01em; }
</style>
