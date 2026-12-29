<script lang="ts">
  // The whole thing in one minute: write a line on the paper, seal it, be refused, read it.
  import { onDestroy } from 'svelte';
  import { signatureOf } from '../lib/clock.ts';
  import { LetterError } from '../lib/errors.ts';
  import { explorer, openLetter, readLetter, sealLetter, type Letter, type Sealed, type Step } from '../lib/letters.ts';
  import { Motion, OPEN } from '../lib/motion.svelte.ts';
  import { board, complain, refreshMe, time } from '../lib/state.svelte.ts';
  import { markRead } from '../lib/wallet.ts';
  import Cover from './Cover.svelte';

  const STEPS: Partial<Record<Step, string>> = { wallet: 'Getting a test wallet', locks: 'Locking it in your browser', ledger: 'Writing it to the ledger' };
  /** Shut, the envelope stands halfway: the room above and below it is the same. */
  const REST = 0.5;

  let words = $state('');
  let step = $state<Step>();
  let sealed = $state<Sealed>();
  let letter = $state<Letter>();
  let refused = $state('');
  let read = $state('');
  let opening = $state(false);
  let gone = false;
  const motion = new Motion(OPEN);
  onDestroy(() => {
    gone = true;
    motion.stop();
  });

  let room = $state(0.3);
  let tall = $state(0);
  let above = $state(0);
  const pose = $derived({ ...motion.pose, drop: motion.pose.drop * room });
  const seconds = $derived(letter ? Math.max(0, Math.ceil((letter.opensAt - time.now) / 1000)) : 0);

  let field = $state<HTMLTextAreaElement>();

  async function seal() {
    if (step) return;
    if (!words.trim()) return field?.focus();
    refused = read = '';
    step = 'wallet';
    // What the paper shows and what the network does run side by side. The wax goes on when both are done.
    const shut = motion.close(REST);
    try {
      const text = words.trim();
      sealed = await sealLetter({ content: { text }, outside: { to: 'You', from: 'You, a minute ago' }, opensAt: () => Date.now() + 60_000, gift: 0, here: true }, (now) => (step = now));
      letter = await readLetter(sealed.id);
      void refreshMe();
      board.count = Math.max(board.count, sealed.id + 1);
      await shut;
      words = '';
      step = undefined;
      await motion.seal();
    } catch (error) {
      complain(error);
      await shut;
      sealed = letter = step = undefined;
      motion.pose = OPEN;
    }
  }

  async function tooEarly() {
    if (!letter) return;
    try {
      await signatureOf(letter.round);
    } catch (error) {
      refused = error instanceof LetterError && error.code === 'TooEarly' ? `Too early. The key for ${new Date(letter.opensAt).toLocaleTimeString('en-US')} does not exist yet.` : (error as Error).message;
    }
  }
  let stage = $state<HTMLElement>();
  /** The button does what a hand on the seal does. */
  const pull = () => stage?.querySelector<HTMLButtonElement>('.wax')?.click();

  async function open() {
    if (!letter || !sealed || opening) return;
    opening = true;
    refused = '';
    // The clock needs a moment to sign and the relays a moment to hear about it.
    for (let attempt = 0; attempt < 6 && !gone; attempt++) {
      try {
        read = (await openLetter(letter, sealed.link)).text;
        markRead(sealed.id);
        await motion.open();
        break;
      } catch (error) {
        if (attempt === 5) complain(error);
        else await new Promise((done) => setTimeout(done, 1500));
      }
    }
    opening = false;
  }
  $effect(() => {
    if (letter && !step && seconds === 0 && !read) void open();
  });

  function again() {
    words = read = refused = '';
    sealed = letter = undefined;
    motion.pose = OPEN;
    field?.focus();
  }
</script>

<section class="wrap" id="minute">
  <div class="side" aria-live="polite">
    {#if read}
      <h2>There it is.</h2>
      <p>The clock signed that second, and the signature was the key.</p>
      <div class="acts">
        <a class="btn" href="#/write">Write a real one</a>
        <button type="button" class="btn quiet" onclick={again}>Do it again</button>
      </div>
    {:else if letter && sealed && !step}
      <h2>{seconds ? 'Now it’s shut, for you too.' : 'It’s time.'}</h2>
      <p class={{ no: refused }}>{refused || (seconds ? 'Your line left this page already locked. For one minute nobody can read it. Pull at the seal, if you like.' : 'The clock is signing.')}</p>
      <div class="acts"><button type="button" class="btn quiet" onclick={pull} disabled={seconds === 0}>Try to open it now</button></div>
    {:else}
      <h2>Lock a line away for one minute.</h2>
      <p>This is the real thing, only shorter: a real letter on Stellar’s test network. No account, nothing to install.</p>
      <div class="acts"><button type="button" class="btn" onclick={seal} disabled={step !== undefined}>{step ? `${STEPS[step]}…` : 'Seal it for one minute'}</button></div>
    {/if}
    {#if sealed && !step}<p class="small"><a href={explorer(sealed.hash)} target="_blank" rel="noreferrer">See letter {sealed.id} on Stellar</a></p>{/if}
  </div>

  <div class="stage" bind:this={stage} style:margin="{above}px -14px {room * tall}px 0">
    <Cover id={sealed?.id ?? board.count} {pose} head={16} crown bind:above more={room * tall} bind:room bind:tall onpull={() => void tooEarly()}>
      {#snippet flap()}<p class="count num">{letter && !step ? seconds || 'Now' : ''}</p>{/snippet}
      {#snippet pocket()}<p class="under">{letter ? `opens at ${new Date(letter.opensAt).toLocaleTimeString('en-US')}` : 'opens in one minute'}</p>{/snippet}
      {#snippet sheet()}
        {#if read}
          <div dir="auto" class="paper read">{read}</div>
        {:else}
          <textarea dir="auto" class="paper" bind:this={field} bind:value={words} maxlength="160" placeholder="Write a line on this paper. In a minute you get it back." aria-label="A line to seal for one minute" disabled={step !== undefined || letter !== undefined}></textarea>
        {/if}
      {/snippet}
    </Cover>
  </div>
</section>

<style>
  section { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: 48px clamp(32px, 5vw, 90px); align-items: center; padding-top: calc(var(--section) * 0.8); }
  .stage { height: clamp(360px, 36vw, 540px); }
  .paper { display: block; width: 100%; height: clamp(190px, 17vw, 250px); padding: clamp(24px, 2.6vw, 40px); border: 0; background: none; outline: none; resize: none; color: var(--dark); font: 400 clamp(20px, 1.75vw, 27px) / 1.38 var(--serif); letter-spacing: -0.01em; }
  .read { white-space: pre-wrap; overflow-wrap: anywhere; overflow: auto; }
  textarea::placeholder { color: var(--faded); opacity: 1; }
  textarea:disabled { opacity: 1; }
  .count { padding-top: calc(var(--h) * 0.06); text-align: center; font: 400 calc(var(--h) * 0.34) / 1 var(--serif); letter-spacing: -0.045em; }
  .under { color: var(--muted); font-size: 16px; }
  .side p { margin-top: 24px; max-width: 42ch; color: var(--muted); }
  .side .no { color: var(--stop); }
  .side { min-height: 340px; align-content: center; }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-top: 32px; }
  @media (max-width: 860px) {
    section { grid-template-columns: minmax(0, 1fr); }
    /* As high as its longest words, so that the envelope below stays where it is. */
    .side { min-height: 306px; align-content: start; }
    .stage { height: clamp(290px, 46vw, 390px); }
    .acts .btn { flex: 1; }
  }
</style>
