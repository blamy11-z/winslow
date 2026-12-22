<script lang="ts">
  // The whole thing in one minute: write a line, watch the glass come over it, be refused, read it again.
  import { onDestroy } from 'svelte';
  import { signatureOf } from '../lib/clock.ts';
  import { LetterError } from '../lib/errors.ts';
  import { explorer, openLetter, readLetter, sealLetter, type Letter, type Sealed } from '../lib/letters.ts';
  import { board, complain, refreshMe, time } from '../lib/state.svelte.ts';
  import { linesOf } from '../lib/glass.ts';
  import Glass from './Glass.svelte';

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
  /** The line while it is behind glass. It is kept only to be drawn: what is read later comes from the ledger. */
  let behind = $state('');
  let width = $state(0);
  const em = $derived(Math.min(92, Math.max(30, width * 0.062)));
  /** Room for what is written, and never less than two lines. */
  const lines = $derived(width ? Math.max(2, linesOf(behind || words, { size: em, width }).length) : 2);

  let field = $state<HTMLTextAreaElement>();

  async function seal() {
    if (step) return;
    if (!words.trim()) return field?.focus();
    refused = read = '';
    const text = words.trim();
    behind = text;
    step = 'wallet';
    try {
      sealed = await sealLetter({ content: { text }, outside: { to: 'You', from: 'You, a minute ago' }, opensAt: () => Date.now() + 60_000, gift: 0 }, (now) => (step = now));
      letter = await readLetter(sealed.id);
      void refreshMe();
      board.count = Math.max(board.count, sealed.id + 1);
    } catch (error) {
      complain(error);
      sealed = undefined;
      behind = '';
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
    words = read = refused = behind = '';
    sealed = letter = undefined;
  }
</script>

<section class="wrap" id="minute">
  <h2>{read ? 'There it is again.' : 'Lock a line away for one minute.'}</h2>
  <div class="line" bind:clientWidth={width} style:--em="{em}px" style:--lines={lines}>
    {#if behind}
      <Glass id={0} text={read || behind} clear={shut ? 0 : 1} size={em} pad={0} leading={1.2} rib={26} live label={read || 'Your line, behind glass'} />
    {:else}
      <textarea bind:this={field} bind:value={words} maxlength="140" placeholder="Write something you will want back." aria-label="A line to seal for one minute"></textarea>
    {/if}
  </div>
  <div class="foot" aria-live="polite">
    {#if read}
      <p>The clock signed that second, and the signature was the key.</p>
      <div class="acts">
        <a class="btn" href="#/write">Write a real one</a>
        <button type="button" class="btn quiet" onclick={again}>Do it again</button>
      </div>
    {:else if letter && sealed}
      <p class={{ no: refused }}><b class="num">{seconds ? `${seconds} ${seconds === 1 ? 'second' : 'seconds'} left.` : 'The clock is signing.'}</b> {refused || 'Nobody can read it until then, and that includes you.'}</p>
      <div class="acts">
        <button type="button" class="btn quiet" onclick={tooEarly} disabled={seconds === 0}>Try to read it now</button>
        <a class="link small" href={explorer(sealed.hash)} target="_blank" rel="noreferrer">See it on Stellar</a>
      </div>
    {:else}
      <p>The real thing, only shorter: it is sealed on Stellar’s test network. No account, nothing to install.</p>
      <div class="acts">
        <button type="button" class="btn" onclick={seal} disabled={step !== undefined}>{step ? `${STEPS[step]}…` : 'Seal it for one minute'}</button>
      </div>
    {/if}
  </div>
</section>

<style>
  section { padding-top: var(--section); scroll-margin-top: calc(12svh - var(--section)); }
  h2 { max-width: none; font-size: clamp(22px, 1.8vw, 28px); line-height: 1.25; letter-spacing: -0.02em; font-weight: 400; color: var(--muted); }
  .line { height: calc(var(--em) * 1.2 * var(--lines) + 14px); margin-top: 26px; }
  textarea { display: block; width: 100%; height: 100%; padding: 0; border: 0; background: none; outline: none; resize: none; overflow: hidden; font: 500 var(--em)/1.2 var(--hand); letter-spacing: -0.018em; caret-color: var(--stop); }
  textarea::placeholder { color: color-mix(in srgb, var(--ink) 30%, var(--ground)); opacity: 1; }
  .foot { display: flex; justify-content: space-between; align-items: center; gap: 24px 60px; margin-top: 30px; padding-top: 26px; border-top: 1px solid var(--line-strong); }
  .foot p { max-width: 56ch; }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 24px; flex: none; }
  .no { color: var(--stop); font-weight: 500; }
  @media (max-width: 860px) {
    .foot { flex-direction: column; align-items: stretch; }
    .acts .btn { flex: 1; }
  }
</style>
