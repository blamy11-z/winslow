<script lang="ts">
  // Envelopes of different formats, set in rows of one height like pictures on a wall.
  import { left } from '../lib/format.ts';
  import { stockOf } from '../lib/paper.ts';
  import { time } from '../lib/state.svelte.ts';
  import Front from './Front.svelte';

  let { letters }: { letters: { id: number; link: string; title: string; from?: string; opensAt: number | null }[] } = $props();
  const under = (opensAt: number | null) => (opensAt === null ? 'Looking it up' : opensAt <= time.now ? 'Ready to be read' : `${left(time.now, opensAt).big} left`);
</script>

<div class="shelf">
  {#each letters as { id, link, title, from, opensAt } (id)}
    <a href="#/l/{id}/{link}" style:--r={stockOf(id).ratio} class={{ open: opensAt !== null && opensAt <= time.now }}>
      <span class="fit"><Front {id} {title} {from} {opensAt} /></span>
      <span class="under">{under(opensAt)}</span>
    </a>
  {/each}
</div>

<style>
  .shelf { --row: clamp(150px, 15.6vw, 262px); display: flex; flex-wrap: wrap; gap: clamp(26px, 2.8vw, 44px) clamp(14px, 1.7vw, 28px); }
  /* Keeps the last row from being stretched over the whole width. */
  .shelf::after { content: ''; flex: 2.4 1 0; }
  a { container-type: inline-size; flex: var(--r) 1 calc(var(--r) * var(--row)); max-width: calc(var(--r) * var(--row) * 1.42); text-decoration: none; }
  .fit { --w: 100cqw; display: block; border-radius: 10px; box-shadow: 0 20px 34px -20px rgb(40 24 10 / 0.42); transition: transform 0.6s var(--ease), box-shadow 0.6s; }
  a:hover .fit { transform: translateY(-8px) rotate(-0.8deg); box-shadow: 0 34px 44px -22px rgb(40 24 10 / 0.42); }
  .under { display: block; padding: 14px 2px 0; font-size: 17px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .open .under { color: var(--back); font-weight: 500; }
  @media (max-width: 640px) { .shelf { --row: 40vw; } a { max-width: none; } }
</style>
