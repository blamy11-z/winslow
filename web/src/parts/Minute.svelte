<script lang="ts">
  // The whole thing in one minute: write a line on the paper, seal it, be refused, read it.
  import { onDestroy } from 'svelte';
  import { signatureOf } from '../lib/clock.ts';
  import { LetterError } from '../lib/errors.ts';
  import { explorer, openLetter, readLetter, sealLetter, type Letter, type Sealed } from '../lib/letters.ts';
  import { board, complain, refreshMe, time } from '../lib/state.svelte.ts';
  import Envelope from './Envelope.svelte';

  const STEPS = { wallet: 'Getting a test wallet', locks: 'Locking it in your browser', ledger: 'Writing it to the ledger', money: '' };

  let words = $state('');
  let step = $state<keyof typeof STEPS>();
  let sealed = $state<Sealed>();
  let letter = $state<Letter>();
  let refused = $state('');
  let read = $state('');
  let opening = $state(false);
  let gone = false;
  onDestroy(() => (gone = true));

  const seconds = $derived(letter ? Math.max(0, Math.ceil((letter.opensAt - time.now) / 1000)) : 0);
  const shut = $derived(step !== undefined || (sealed !== undefined && !read));

  let field = $state<HTMLTextAreaElement>();

  async function seal() {
    if (step) return;
    if (!words.trim()) return field?.focus();
    refused = read = '';
    step = 'wallet';
    try {
      const text = words.trim();
      sealed = await sealLetter({ content: { text }, outside: { to: 'You', from: 'You, a minute ago' }, opensAt: () => Date.now() + 60_000, gift: 0 }, (now) => (step = now));
      words = '';
      letter = await readLetter(sealed.id);
      void refreshMe();
      board.count = Math.max(board.count, sealed.id + 1);
    } catch (error) {
      complain(error);
      sealed = undefined;
    }
    step = undefined;
  }

  async function tooEarly() {
    if (!letter) return;
    try {
      await signatureOf(letter.round);
    } catch (error) {
      refused = error instanceof LetterError && error.code === 'TooEarly' ? `Refused. The key for ${new Date(letter.opensAt).toLocaleTimeString('en-US')} does not exist yet.` : (error as Error).message;
    }
  }

  async function open() {
    if (!letter || !sealed || opening) return;
    opening = true;
    refused = '';
    // The clock needs a moment to sign and the relays a moment to hear about it.
    for (let attempt = 0; attempt < 6 && !gone; attempt++) {
      try {
        read = (await openLetter(letter, sealed.link)).text;
        break;
      } catch (error) {
        if (attempt === 5) complain(error);
        else await new Promise((done) => setTimeout(done, 1500));
      }
    }
    opening = false;
  }
  $effect(() => {
    if (letter && seconds === 0 && !read) void open();
  });

  function again() {
    words = read = refused = '';
    sealed = letter = undefined;
  }
</script>

<section class="wrap" id="minute">
  <div class="envelope">
    <Envelope id={sealed?.id ?? board.count} title={sealed ? `Letter ${sealed.id}` : 'Your letter'} line={letter ? `opens at ${new Date(letter.opensAt).toLocaleTimeString('en-US')}` : 'opens in one minute'} flap={shut ? 1 : 0} out={shut ? 0 : 1} seal={shut ? 1 : 0} smooth>
      {#snippet sheet()}
        {#if read}
          <span dir="auto" class="read">{read}</span>
        {:else}
          <textarea dir="auto" bind:this={field} bind:value={words} maxlength="160" placeholder="Write a line on this paper. In a minute you get it back." aria-label="A line to seal for one minute" disabled={shut}></textarea>
        {/if}
      {/snippet}
    </Envelope>
  </div>
  <div class="side" aria-live="polite">
    {#if read}
      <h2>There it is.</h2>
      <p>The clock signed that second, and the signature was the key.</p>
      <div class="acts">
        <a class="btn" href="#/write">Write a real one</a>
        <button type="button" class="btn quiet" onclick={again}>Do it again</button>
        {#if sealed}<a class="link small" href={explorer(sealed.hash)} target="_blank" rel="noreferrer">See it on Stellar</a>{/if}
      </div>
    {:else if letter && sealed}
      <div class="big">{seconds ? `${seconds} ${seconds === 1 ? 'second' : 'seconds'}` : 'Now'}</div>
      <p class={{ no: refused }}>{refused || (seconds ? 'Your line left this page already locked. Nobody can read it until then, and that includes you.' : 'The clock is signing.')}</p>
      <div class="acts">
        <button type="button" class="btn quiet" onclick={tooEarly} disabled={seconds === 0}>Try to open it now</button>
        <a class="link small" href={explorer(sealed.hash)} target="_blank" rel="noreferrer">See it on Stellar</a>
      </div>
    {:else}
      <h2>Lock a line away for one minute.</h2>
      <p>This is the real thing, only shorter: a real envelope on Stellar’s test network. No account, nothing to install.</p>
      <div class="acts">
        <button type="button" class="btn" onclick={seal} disabled={step !== undefined}>{step ? `${STEPS[step]}…` : 'Seal it for one minute'}</button>
      </div>
    {/if}
  </div>
</section>

<style>
  section { --w: min(42vw, 74svh, 640px); display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 48px clamp(40px, 6vw, 110px); align-items: end; padding-top: calc(var(--section) + var(--w) * 0.52); scroll-margin-top: calc(5svh - var(--section)); }
  .envelope { justify-self: center; }
  textarea, .read { display: block; width: 100%; height: calc(var(--w) * 0.4); border: 0; background: none; outline: none; resize: none; padding: 0; color: #2a211b; font: 400 clamp(18px, calc(var(--w) * 0.05), 31px) / 1.32 var(--hand); }
  .read { white-space: pre-wrap; overflow-wrap: anywhere; overflow: auto; }
  textarea::placeholder { color: var(--muted); opacity: 0.9; }
  .side { padding-bottom: clamp(0px, 2vw, 34px); min-height: calc(var(--w) * 0.62); align-content: center; }
  .side p { margin-top: 22px; max-width: 42ch; }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 24px; margin-top: 30px; }
  .big { font-weight: 500; font-size: clamp(60px, 8vw, 140px); line-height: 1; letter-spacing: -0.055em; margin-left: -0.05em; font-variant-numeric: tabular-nums; }
  .no { color: var(--stop); font-weight: 500; }
  @media (max-width: 860px) {
    section { --w: calc(100vw - 2 * var(--gut)); grid-template-columns: 1fr; gap: 40px; padding-top: calc(var(--section) + var(--w) * 0.5); }
    .side { min-height: 0; }
    .acts .btn { flex: 1; }
  }
</style>
