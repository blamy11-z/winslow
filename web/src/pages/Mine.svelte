<script lang="ts">
    import { desk } from '../lib/desk.svelte.ts';
  import { usd } from '../lib/format.ts';
  import { readLetters, type Letter } from '../lib/letters.ts';
  import { complain, held, me, refreshMe, time } from '../lib/state.svelte.ts';
  import { keptLetters } from '../lib/wallet.ts';
  import Letters from '../parts/Letters.svelte';

  let kept = $state.raw(keptLetters());
  let found = $state.raw<Letter[]>([]);
  /** Once more when a letter that was still being sealed is done. */
  $effect(() => {
    if (desk.sealing || held.since < 0) return;
    void refreshMe();
    const now = keptLetters();
    kept = now;
    readLetters(now.map((one) => one.id)).then((letters) => (found = letters), complain);
  });
  const list = $derived(
    kept
      .map((one) => ({ ...one, letter: found.find((letter) => letter.id === one.id) }))
      .map((one) => ({ ...one, title: one.letter?.everyone?.title ?? (one.to ? `For ${one.to}` : `Letter ${one.id}`), opensAt: one.letter?.opensAt ?? null })),
  );
  const ready = $derived(list.filter((one) => !one.read && one.opensAt !== null && one.opensAt <= time.now).length);
</script>

<main class="wrap page">
  <div class="top">
    <h1>{kept.length ? 'Your letters.' : 'Nothing here yet.'}</h1>
    <p class="muted">{#if kept.length}{ready ? `${ready === 1 ? 'One is' : `${ready} are`} ready to be read. ` : ''}This list lives in this browser only. If you clear it, the links are gone, so keep them somewhere else too.{:else}Letters you seal or open will be listed here, in this browser only.{/if}</p>
  </div>
  {#if kept.length}
    <div class="shelf"><Letters letters={list} /></div>
  {:else}
    <div class="acts"><a class="btn" href="#/write">Write a letter</a><a class="btn quiet" href="#/everyone">Read the open ones</a></div>
  {/if}
  {#if me.address && me.balance !== null}<p class="wallet muted">Your test wallet holds <b class="num">{usd(me.balance)}</b> of play money, for letters you put money in or take it out of.</p>{/if}
</main>

<style>
  .top { display: grid; grid-template-columns: 7fr 5fr; gap: 24px 64px; align-items: end; }
  .top p { max-width: 46ch; padding-bottom: 8px; }
  .shelf { margin-top: clamp(48px, 5vw, 84px); }
  .acts { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 36px; }
  .wallet { margin-top: clamp(56px, 6vw, 96px); }
  .wallet b { color: var(--ink); }
  @media (max-width: 860px) {
    .top { grid-template-columns: 1fr; }
  }
</style>
