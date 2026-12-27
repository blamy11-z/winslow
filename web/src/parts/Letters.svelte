<script lang="ts">
  // Sealed letters side by side, each with the time it still has to wait.
  import { left, shortDay } from '../lib/format.ts';
  import { time } from '../lib/state.svelte.ts';
  import Envelope from './Envelope.svelte';

  let { letters }: { letters: { id: number; link: string; title: string; opensAt: number | null }[] } = $props();
  const under = (opensAt: number | null) => (opensAt === null ? 'Looking it up' : opensAt <= time.now ? 'Ready to be read' : `${left(time.now, opensAt).big} left`);
</script>

<div class="grid">
  {#each letters as { id, link, title, opensAt } (id)}
    <a href="#/l/{id}/{link}" class={{ due: opensAt !== null && opensAt <= time.now }}>
      <Envelope {id} {title} line={opensAt === null ? '' : shortDay(opensAt)} />
      <span class="under">{under(opensAt)}</span>
    </a>
  {/each}
</div>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); gap: 48px clamp(16px, 2vw, 32px); }
  a { display: block; text-decoration: none; transition: translate 0.5s var(--ease); }
  a:hover { translate: 0 -8px; }
  .under { display: block; padding-top: 16px; text-align: center; color: var(--muted); font-variant-numeric: tabular-nums; }
  .due .under { color: var(--cream); font-weight: 500; }
</style>
