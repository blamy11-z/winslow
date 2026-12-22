<script lang="ts">
  // Sealed letters side by side, each with the time it still has to wait.
  import { onMount } from 'svelte';
  import { left, shortDay } from '../lib/format.ts';
  import { time } from '../lib/state.svelte.ts';
  import Envelope from './Envelope.svelte';

  interface Props {
    letters: { id: number; link: string; title: string; opensAt: number | null }[];
    /** Comes in as a hand of cards and is laid down while it is scrolled into view. */
    dealt?: boolean;
  }
  let { letters, dealt = false }: Props = $props();

  let grid = $state<HTMLElement>();
  let turn = $state(0);
  function lay() {
    if (!dealt || !grid || matchMedia('(prefers-reduced-motion: reduce), (max-width: 860px)').matches) return (turn = 0);
    const way = Math.min(1, Math.max(0, (innerHeight - grid.getBoundingClientRect().top) / (innerHeight * 0.62)));
    return (turn = 1 - way * way * (3 - 2 * way));
  }
  onMount(lay);
  const under = (opensAt: number | null) => (opensAt === null ? 'Looking it up' : opensAt <= time.now ? 'Ready to be read' : `${left(time.now, opensAt).big} left`);
</script>

<svelte:window onscroll={lay} onresize={lay} />

<div class={['grid', { dealt }]} bind:this={grid} style:--turn={turn}>
  {#each letters as { id, link, title, opensAt }, i (id)}
    <a href="#/l/{id}/{link}" style:--i={dealt ? i - (letters.length - 1) / 2 : 0} class={{ due: opensAt !== null && opensAt <= time.now }}>
      <Envelope {id} {title} line={opensAt === null ? '' : shortDay(opensAt)} />
      <span class="under">{under(opensAt)}</span>
    </a>
  {/each}
</div>

<style>
  .grid { --n: 4; --gap: clamp(16px, 1.7vw, 30px); --w: calc((min(100vw - 2 * var(--gut), var(--wrap)) - (var(--n) - 1) * var(--gap)) / var(--n)); display: grid; grid-template-columns: repeat(var(--n), minmax(0, var(--w))); gap: 48px var(--gap); }
  a { display: block; text-decoration: none; border-radius: calc(var(--w) * 0.025); transform: translate(calc(var(--i) * var(--turn) * var(--w) * -0.2), calc(var(--i) * var(--i) * var(--turn) * 14px)) rotate(calc(var(--i) * var(--turn) * 5.5deg)); transform-origin: 50% 170%; z-index: calc(5 - max(var(--i), -1 * var(--i))); transition: translate 0.5s var(--ease); }
  a:hover { translate: 0 -10px; }
  .under { display: block; padding-top: 16px; text-align: center; font-size: 17px; color: color-mix(in srgb, var(--ink) 78%, var(--ground)); font-variant-numeric: tabular-nums; opacity: calc(1 - var(--turn) * 2); }
  .due .under { color: var(--back); font-weight: 500; }
  @media (max-width: 1100px) { .grid:not(.dealt) { --n: 3; } }
  @media (max-width: 860px) { .grid { --n: 2; --gap: 14px; gap: 28px var(--gap); } }
  @media (max-width: 520px) { .grid { --n: 1; } }
</style>
