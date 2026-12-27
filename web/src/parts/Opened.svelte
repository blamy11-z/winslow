<script lang="ts">
  // Letters that have had their day: only the paper is left, and it can be read.
  import type { Letter } from '../lib/letters.ts';
  import { shortDay } from '../lib/format.ts';
  import { read } from '../lib/state.svelte.ts';

  let { letters }: { letters: Letter[] } = $props();
  $effect(() => {
    for (const letter of letters) read.open(letter);
  });
  const textOf = ({ id }: Letter): string => {
    const text = read.said[id]?.text ?? '';
    return text.length > 210 ? `${text.slice(0, 200).replace(/\s+\S*$/, '')}…` : text;
  };
</script>

<div class="row">
  {#each letters as letter (letter.id)}
    <a href="#/l/{letter.id}/{letter.everyone?.link}">
      <span class="top"><b dir="auto">{letter.everyone?.title}</b><span class="num">{shortDay(letter.opensAt)}</span></span>
      <span dir="auto" class={['said', { few: textOf(letter).length < 90 }]}>{textOf(letter)}</span>
      <span class="from" dir="auto">{read.said[letter.id]?.from ?? ''}</span>
    </a>
  {/each}
</div>

<style>
  .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 296px), 1fr)); gap: clamp(14px, 1.6vw, 26px); align-items: stretch; }
  a { display: flex; flex-direction: column; min-height: 300px; padding: clamp(22px, 2.1vw, 34px); border-radius: 4px; background: var(--grain), linear-gradient(#ede2ce, #e2d5be); color: var(--dark); text-decoration: none; transition: translate 0.45s var(--ease); }
  a:hover { translate: 0 -6px; }
  .top { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; font-size: 15px; color: var(--faded); }
  .top b { color: var(--dark); }
  .said { margin-block: 22px; font: 400 clamp(20px, 1.55vw, 24px) / 1.42 var(--serif); letter-spacing: -0.01em; white-space: pre-wrap; overflow-wrap: anywhere; }
  .few { font-size: clamp(26px, 2.2vw, 34px); line-height: 1.25; }
  .from { margin-top: auto; font-size: 15px; color: var(--faded); }
</style>
