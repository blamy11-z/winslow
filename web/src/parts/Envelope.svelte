<script lang="ts">
  // A small shut envelope, for places where several of them stand. The large one that opens is `Cover.svelte`.
  import { shutEnvelope } from '../lib/art.svelte.ts';

  let { id, title = '', line = '' }: { id: number; title?: string; line?: string } = $props();
  const picture = $derived(shutEnvelope(id, 1.44));
</script>

<span class={['envelope', { plain: picture === null }]} style:background-image={picture}>
  <b dir="auto" class={{ long: title.length > 26, longer: title.length > 48 }}>{title}</b>
  {#if line}<small>{line}</small>{/if}
</span>

<style>
  .envelope { position: relative; display: block; aspect-ratio: 1.44; border-radius: 6px; background: center / 100% 100% no-repeat; box-shadow: 0 24px 40px -20px rgb(0 0 0 / 0.8); container-type: inline-size; text-align: center; color: var(--ink); }
  .plain { background: linear-gradient(var(--raised), var(--paper)); }
  .plain::after { content: ''; position: absolute; left: 50%; top: 58%; width: 13%; aspect-ratio: 1; translate: -50% -50%; border-radius: 50%; background: var(--wax); }
  b { position: absolute; left: 20%; right: 20%; top: 9%; font: 400 7.4cqw / 1.14 var(--serif); letter-spacing: -0.02em; text-wrap: balance; overflow-wrap: anywhere; }
  .long { font-size: 6.2cqw; }
  .longer { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; font-size: 5.4cqw; }
  small { position: absolute; left: 0; right: 0; bottom: 8%; font-size: max(13px, 4.2cqw); color: var(--muted); font-variant-numeric: tabular-nums; }
</style>
