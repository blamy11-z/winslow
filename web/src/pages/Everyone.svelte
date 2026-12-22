<script lang="ts">
  import { count } from '../lib/format.ts';
  import { board, read, time } from '../lib/state.svelte.ts';
  import type { Letter } from '../lib/letters.ts';
  import Panes from '../parts/Panes.svelte';

  const waiting = $derived(board.letters.filter((letter) => letter.opensAt > time.now).sort((a, b) => a.opensAt - b.opensAt));
  const opened = $derived(board.letters.filter((letter) => letter.opensAt <= time.now).sort((a, b) => b.opensAt - a.opensAt));
  const card = ({ id, everyone, opensAt }: Letter) => ({ id, link: everyone!.link, title: everyone!.title, opensAt, everyone: true });
  $effect(() => {
    for (const letter of opened) read.open(letter);
  });
</script>

<main class="wrap page">
  <div class="top">
    <h1>Open letters.</h1>
    <p class="muted">Sealed for everyone. Until its day comes, nobody knows what one says, except the person who wrote it. The first ones are examples of ours; the people in them are made up.</p>
  </div>
  {#if !board.live}<p class="old">We cannot reach the network right now, so this list may be a little old.</p>{/if}

  {#if waiting.length}
    <section>
      <h2>Still waiting <span class="muted num">{waiting.length}</span></h2>
      <Panes items={waiting.map(card)} />
    </section>
  {/if}
  {#if opened.length}
    <section>
      <h2>Already open <span class="muted num">{opened.length}</span></h2>
      <Panes items={opened.map(card)} />
    </section>
  {/if}

  {#if !board.letters.length}
    <p class="empty">{board.loading ? 'Looking them up…' : 'There are no open letters yet.'}</p>
  {/if}
  <p class="all muted">{#if board.count > board.letters.length}{count(board.count - board.letters.length, 'more letter is', 'more letters are')} private and only shown to the people who have the link.{/if} <a href="#/write/call">Seal one for everyone</a></p>
</main>

<style>
  .top { display: grid; grid-template-columns: 7fr 5fr; gap: 24px 64px; align-items: end; }
  .top p { max-width: 46ch; padding-bottom: 8px; }
  section { padding-top: clamp(48px, 5vw, 84px); }
  h2 { margin-bottom: 30px; font-size: clamp(24px, 2vw, 30px); letter-spacing: -0.026em; }
  h2 span { font-weight: 400; margin-left: 6px; }
  .old, .empty { margin-top: 40px; }
  .all { margin-top: clamp(56px, 6vw, 96px); }
  .all a { color: var(--ink); }
  @media (max-width: 860px) {
    .top { grid-template-columns: 1fr; }
    }
</style>
