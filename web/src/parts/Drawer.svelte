<script lang="ts">
  // Letters that wait, one behind the other. The nearest day stands in front, and the further away a letter opens, the
  // deeper in the dark it stands.
  import { shutEnvelope } from '../lib/art.svelte.ts';
  import { left, longDay, month, shortDay } from '../lib/format.ts';
  import type { Letter } from '../lib/letters.ts';
  import { time } from '../lib/state.svelte.ts';

  /** Sorted by their day, the nearest one first. */
  let { letters }: { letters: Letter[] } = $props();

  const RATIO = 2.3;
  /** How much smaller the next one is. With many letters they stand closer together. */
  const step = $derived(Math.min(0.034, 0.5 / Math.max(1, letters.length)));
  const size = (i: number) => 1 / (1 + step * i);
  /** How deep the drawer is, in parts of the front width: enough for the title of the last one to be seen. */
  const deep = (line: number, least: number) => Math.max(least, line / (step * size(letters.length - 1)));
  const next = $derived(letters[0] && left(time.now, letters[0].opensAt));

  let drawer = $state<HTMLElement>();
  /** The paper is painted when somebody comes near. At the top of the page the graphics card has other work. */
  let near = $state(false);
  $effect(() => {
    if (!drawer || near) return;
    const watch = new IntersectionObserver(([seen]) => (near = seen!.isIntersecting), { rootMargin: '120% 0px' });
    watch.observe(drawer);
    return () => watch.disconnect();
  });
</script>

{#if letters.length}
  <ol bind:this={drawer} style:--last={size(letters.length - 1)} style:--wide="{deep(4.4, 205)}cqw" style:--slim="{deep(11.5, 400)}cqw">
    {#each letters as letter, i (letter.id)}
      <li style:--s={size(i)} style:z-index={letters.length - i}>
        <a href="#/l/{letter.id}/{letter.everyone?.link}" style:background-image={near ? shutEnvelope(letter.id, RATIO) : null} style:--dark={Math.min(0.72, i * step * 1.25)}>
          <b dir="auto">{letter.everyone?.title}</b><span class="num"><span class="on">{shortDay(letter.opensAt)}</span><span class="off">{month(letter.opensAt)}</span></span>
          {#if i === 0 && next}<small><span class="on">Opens {longDay(letter.opensAt)},{' '}</span><span class="num">{next.big}{next.rest ? ` and ${next.rest}` : ''}</span> to go</small>{/if}
        </a>
      </li>
    {/each}
  </ol>
{/if}

<style>
  /* Everything is a part of the width of the front one, so the drawer keeps its shape on every screen. */
  ol { list-style: none; margin: 0 auto; padding: 0; width: min(100%, 1180px); container-type: inline-size; position: relative; }
  ol::before { content: ''; display: block; height: calc(var(--wide) * (1 - var(--last)) + 100cqw / 2.3); }
  li { position: absolute; left: 0; top: calc(var(--wide) * (var(--s) - var(--last))); width: 100%; height: calc(100cqw / 2.3); transform: scale(var(--s)); transform-origin: 50% 0; }
  a { position: relative; display: flex; justify-content: space-between; align-items: baseline; gap: 24px; height: 100%; padding: 1.35cqw 11cqw 0; border-radius: 8px; background: var(--paper) center / 100% 100% no-repeat; box-shadow: 0 -14px 30px rgb(0 0 0 / 0.4); text-decoration: none; transition: translate 0.45s var(--ease); }
  a::before { content: ''; position: absolute; inset: 0; border-radius: inherit; background: var(--ground); opacity: var(--dark); transition: opacity 0.3s; }
  a > * { position: relative; }
  b { font: 400 max(17px, 2.15cqw) / 1.3 var(--serif); letter-spacing: -0.015em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  a > span, small { font-size: max(14px, 1.42cqw); color: color-mix(in srgb, var(--ink) 76%, var(--paper)); }
  small { position: absolute; left: 0; right: 0; bottom: 3cqw; text-align: center; }
  a:is(:hover, :focus-visible) { translate: 0 -2.6cqw; }
  a:is(:hover, :focus-visible)::before { opacity: 0; }
  li:first-child a:hover { translate: 0 -0.6cqw; }

  .off { display: none; }

  @media (max-width: 860px) {
    ol::before { height: calc(var(--slim) * (1 - var(--last)) + 100cqw / 1.7); }
    li { top: calc(var(--slim) * (var(--s) - var(--last))); height: calc(100cqw / 1.7); }
    a { padding: 9px 18px 0; gap: 12px; }
    b { font-size: 15.5px; }
    small { bottom: 14px; }
    .on { display: none; }
    .off { display: inline; }
  }
  @media (max-width: 380px) { a { padding-inline: 13px; gap: 9px; } b { font-size: 15px; letter-spacing: -0.025em; } }
</style>
