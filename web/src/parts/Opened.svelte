<script lang="ts">
  // Letters that have had their day. They come in shut, and open one after the other when they are scrolled to.
  import { onMount } from 'svelte';
  import type { Letter } from '../lib/letters.ts';
  import { shortDay } from '../lib/format.ts';
  import { read } from '../lib/state.svelte.ts';
  import Envelope from './Envelope.svelte';

  let { letters }: { letters: Letter[] } = $props();
  $effect(() => {
    for (const letter of letters) read.open(letter);
  });

  let row = $state<HTMLElement>();
  let seen = $state(matchMedia('(prefers-reduced-motion: reduce)').matches);
  let opened = $state(0);
  onMount(() => {
    if (seen) return;
    const watch = new IntersectionObserver(([entry]) => entry!.isIntersecting && (seen = true), { rootMargin: '0px 0px -38% 0px' });
    watch.observe(row!);
    return () => watch.disconnect();
  });
  $effect(() => {
    if (!seen || opened >= letters.length) return;
    const next = setTimeout(() => opened++, opened ? 260 : 0);
    return () => clearTimeout(next);
  });

  const textOf = ({ id }: Letter): string => {
    const text = read.said[id]?.text ?? '';
    return text.length > 150 ? `${text.slice(0, 140).replace(/\s+\S*$/, '')}…` : text;
  };
</script>

<div class="row" bind:this={row}>
  {#each letters as letter, i (letter.id)}
    {@render one(letter, i < opened && Boolean(read.said[letter.id]))}
  {/each}
</div>

{#snippet one(letter: Letter, open: boolean)}
  <a href="#/l/{letter.id}/{letter.everyone?.link}" aria-label="{letter.everyone?.title}, opened {shortDay(letter.opensAt)}">
    <Envelope id={letter.id} title={letter.everyone?.title} line={shortDay(letter.opensAt)} flap={open ? 0 : 1} out={open ? 1 : 0} seal={open ? 0 : 1} smooth>
      {#snippet sheet()}<span dir="auto" class={['said', { few: textOf(letter).length < 80 }]}>{textOf(letter)}</span>{/snippet}
    </Envelope>
    <span class="under"><b>{letter.everyone?.title}</b>{read.said[letter.id]?.from ?? ''}</span>
  </a>
{/snippet}

<style>
  .row { --n: 3; --gap: clamp(24px, 3vw, 60px); --w: calc((min(100vw - 2 * var(--gut), var(--wrap)) - 2 * var(--gap)) / 3); display: grid; grid-template-columns: repeat(var(--n), var(--w)); justify-content: space-between; gap: 40px var(--gap); padding-top: calc(var(--w) * 0.52 + 44px); }
  a { display: block; text-decoration: none; transition: translate 0.5s var(--ease); }
  a:nth-child(3n + 2) { margin-top: calc(var(--w) * 0.08); }
  a:hover { translate: 0 -8px; }
  .said { display: block; font: 400 calc(var(--w) * 0.044) / 1.36 var(--hand); white-space: pre-wrap; }
  .few { font-size: calc(var(--w) * 0.062); line-height: 1.2; }
  .under { display: block; padding-top: 18px; text-align: center; font-size: 17px; line-height: 1.4; color: var(--muted); }
  .under b { display: block; color: var(--ink); }
  @media (max-width: 860px) {
    .row { --w: min(100vw - 2 * var(--gut), 420px); grid-template-columns: var(--w); justify-content: center; gap: calc(var(--w) * 0.52 + 34px) 0; }
    a:nth-child(n) { margin-top: 0; }
  }
</style>
