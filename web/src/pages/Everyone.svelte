<script lang="ts">
  import { count } from '../lib/format.ts';
  import { board, time } from '../lib/state.svelte.ts';
  import Drawer from '../parts/Drawer.svelte';
  import Opened from '../parts/Opened.svelte';

  const waiting = $derived(board.letters.filter((letter) => letter.opensAt > time.now).sort((a, b) => a.opensAt - b.opensAt));
  const opened = $derived(board.letters.filter((letter) => letter.opensAt <= time.now).sort((a, b) => b.opensAt - a.opensAt));
</script>

<main class="wrap page">
  <div class="top">
    <h1>Open letters.</h1>
    <p class="muted">Sealed for everyone. Until its day comes, nobody can open a letter, and only the person who wrote it knows what it says. We wrote the first ones ourselves: the people in them are made up, and their words can be found in our code.</p>
  </div>
  {#if !board.live}<p class="old">We cannot reach the network right now, so this list may be a little old.</p>{/if}

  {#if opened.length}
    <section>
      <h2>Already open <span class="muted num">{opened.length}</span></h2>
      <Opened letters={opened} />
    </section>
  {/if}
  {#if waiting.length}
    <section>
      <h2>Still waiting <span class="muted num">{waiting.length}</span></h2>
      <Drawer letters={waiting} />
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
  h2 { margin-bottom: 30px; font-size: clamp(26px, 2.4vw, 36px); }
  h2 span { margin-left: 6px; }
  .old, .empty { margin-top: 40px; }
  .all { margin-top: clamp(56px, 6vw, 96px); }
  .all a { color: var(--ink); }
  @media (max-width: 860px) { .top { grid-template-columns: 1fr; } }
</style>
