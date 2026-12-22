<script lang="ts">
  // Letters that have been opened: the paper itself, with what it says.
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

<div class="sheets">
  {#each letters as letter (letter.id)}
    <a href="#/l/{letter.id}/{letter.everyone?.link}">
      <small>{letter.everyone?.title}, opened {shortDay(letter.opensAt)}</small>
      <span class={['said', { few: textOf(letter).length < 90 }]}>{textOf(letter)}</span>
      <small class="from">{read.said[letter.id]?.from ?? ''}</small>
    </a>
  {/each}
</div>

<style>
  .sheets { display: grid; grid-template-columns: 5fr 4fr 5fr; gap: clamp(16px, 2vw, 34px); align-items: center; }
  a { display: flex; flex-direction: column; gap: 26px; min-height: clamp(300px, 27vw, 470px); padding: clamp(24px, 2.4vw, 42px); border-radius: 5px; background: linear-gradient(#fffdf7, #faf4e8); text-decoration: none; box-shadow: 0 1px 2px rgb(40 24 10 / 0.12), 0 30px 44px -28px rgb(40 24 10 / 0.42); transition: transform 0.6s var(--ease); }
  a:nth-child(3n + 1) { transform: rotate(-1.4deg); }
  a:nth-child(3n + 2) { transform: rotate(1.6deg) translateY(26px); }
  a:nth-child(3n) { transform: rotate(-0.7deg) translateY(-10px); }
  a:hover { transform: rotate(0) translateY(-6px); }
  small { font-size: 15px; color: var(--muted); line-height: 1.35; }
  .said { flex: 1; font: 400 clamp(20px, 1.6vw, 27px) / 1.38 var(--hand); white-space: pre-wrap; }
  .few { font-size: clamp(26px, 2.5vw, 42px); line-height: 1.16; letter-spacing: -0.015em; }
  @media (max-width: 860px) {
    .sheets { grid-template-columns: 1fr; gap: 22px; }
    a { min-height: 0; }
    a:nth-child(n) { transform: none; }
  }
</style>
