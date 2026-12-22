<script lang="ts">
  import { onDestroy, tick } from 'svelte';
  import { calendarFile, download } from '../lib/calendar.ts';
  import { signatureOf } from '../lib/clock.ts';
  import { LetterError, trouble } from '../lib/errors.ts';
  import { left, shortDay, usd, when } from '../lib/format.ts';
  import { explorer, giveBack, giveMoney, isKept, keepSignature, openLetter, outsideOf, readLetter, takeMoney, type Letter } from '../lib/letters.ts';
  import { mediaUrl } from '../lib/media.ts';
  import { NETWORK } from '../lib/network.ts';
  import { printCard } from '../lib/print.ts';
  import { linkTo } from '../lib/router.svelte.ts';
  import type { Content, Outside } from '../lib/sealing.ts';
  import { board, complain, me, refreshMe, say, time } from '../lib/state.svelte.ts';
  import { keepLetter, keptLetters } from '../lib/wallet.ts';
  import { copy } from '../parts/copy.ts';
  import Envelope from '../parts/Envelope.svelte';
  import Qr from '../parts/Qr.svelte';
  import Voice from '../parts/Voice.svelte';

  let { id, link: given }: { id: number; link: string } = $props();

  const kept = keptLetters().find((one) => one.id === id);
  let letter = $state<Letter | undefined>(board.letters.find((one) => one.id === id));
  /** A letter for everyone carries its own link. */
  const link = $derived(given || letter?.everyone?.link || kept?.link || '');
  let outside = $state<Outside | undefined>(kept && { to: kept.to, from: kept.from });
  let problem = $state('');
  /** The link belongs to no letter, or to another one. */
  let wrong = $state(false);
  let content = $state<Content>();
  let opening = $state(false);
  let paper = $state<HTMLElement>();
  /** The first words, while the sheet comes out of the envelope. */
  let peek = $state('');
  let refused = $state('');
  let working = $state('');
  let saved = $state(false);
  let gone = false;
  onDestroy(() => (gone = true));

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
  /** The history and the clock's relays are a few seconds behind. Only that is worth waiting for. */
  async function patiently<T>(step: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await step();
      } catch (error) {
        const soon = error instanceof LetterError && ['NotFound', 'TooEarly', 'ClockSilent'].includes(error.code);
        if (gone || !soon || attempt === 7) throw error;
        await pause(1500);
      }
    }
  }

  async function load() {
    problem = '';
    wrong = false;
    try {
      letter = await readLetter(id);
      if (!link) return;
      outside = await patiently(() => outsideOf(letter!, link));
      if (!letter.everyone) keepLetter({ id, link, ...outside, mine: false });
    } catch (error) {
      if (gone) return;
      problem = (error as Error).message;
      wrong = error instanceof LetterError && error.code === 'BadLink';
    }
  }
  void load();

  const title = $derived(letter?.everyone ? letter.everyone.title : outside?.to ? `For ${outside.to}` : `Letter ${Number.isInteger(id) ? id : ''}`);
  const due = $derived(letter !== undefined && letter.opensAt <= time.now);
  const wait = $derived(letter ? left(time.now, letter.opensAt) : null);
  const url = $derived(linkTo(`l/${id}/${link}`));
  const mine = $derived(Boolean(kept?.mine) || (letter !== undefined && letter.from === me.address));
  const photo = $derived(mediaUrl(content?.photo));
  const voice = $derived(mediaUrl(content?.voice));
  const unclaimed = $derived(letter !== undefined && letter.amount > 0 && !letter.taken && time.now > letter.opensAt + 365 * 86_400_000);

  async function open() {
    if (!letter || opening) return;
    opening = true;
    try {
      const [inside] = await Promise.all([patiently(() => openLetter(letter!, link)), pause(calm ? 0 : 500)]);
      // The seal breaks, the flap goes up, the sheet comes out. Then there is time to read.
      peek = inside.text || 'Something is inside.';
      await pause(calm ? 0 : 2300);
      content = inside;
      scrollTo({ top: 0, behavior: 'instant' });
      await tick();
      paper?.focus({ preventScroll: true });
      saved = await isKept(letter.round).catch(() => false);
    } catch (error) {
      complain(error);
    }
    opening = false;
  }

  async function tooEarly() {
    try {
      await signatureOf(letter!.round);
      throw trouble('Unexpected');
    } catch (error) {
      refused = error instanceof LetterError && error.code === 'TooEarly' ? `Refused. It needs the clock’s signature number ${letter!.round.toLocaleString('en-US')}, and that does not exist yet.` : (error as Error).message;
    }
  }

  let amount = $state<number | null>(25);
  let giving = $state(false);
  async function act(name: string, step: () => Promise<{ hash: string } | null>, done: string) {
    working = name;
    try {
      const sent = await step();
      say(done, { hash: sent?.hash ?? '' });
      letter = await readLetter(id);
      void refreshMe();
      return true;
    } catch (error) {
      complain(error);
      // It may have been refused because of what happened somewhere else in the meantime.
      letter = await readLetter(id).catch(() => letter);
      return false;
    } finally {
      working = '';
    }
  }
  async function give() {
    const cents = Math.round((amount ?? 0) * 100);
    if (cents <= 0 || cents > 50_000) return complain(new Error('Type an amount between one cent and $500.'));
    if (await act('give', () => giveMoney(id, cents), `${usd(cents)} is in the letter.`)) giving = false;
  }
  const inside = $derived(letter ? letter.amount : 0);
</script>

<main class="wrap page">
  {#if problem && !letter}
    <div class="lost">
      <h1>{Number.isInteger(id) ? 'This letter did not come up.' : 'This is not a letter.'}</h1>
      <p>{problem}</p>
      <div class="acts"><button type="button" class="btn" onclick={load}>Try again</button><a class="btn quiet" href="#/everyone">Open letters</a></div>
    </div>
  {:else if letter && content}
    <article>
      <div class="lying"><Envelope {id} flap={0} out={0} seal={0} /></div>
      <div class="inside">
        <div class="paper" bind:this={paper} tabindex="-1">
          <p class="small muted">{outside?.to ? `To ${outside.to}. ` : ''}Sealed {when(letter.sealedAt)}{letter.everyone ? `, “${letter.everyone.title}”` : ''}</p>
          {#if content.text}<div dir="auto" class={['words', { few: content.text.length < 240 }]}>{content.text}</div>{/if}
          {#if photo}<img src={photo} alt="Sealed with the letter" />{/if}
          {#if voice}<Voice src={voice} />{/if}
          {#if outside?.from}<p dir="auto" class="signed">{outside.from}</p>{/if}
        </div>
        {#if inside > 0 && !letter.taken}
          <div class="money">
            <div><b class="sum">{usd(inside)}</b><p class="muted small">{letter.gifts > 1 ? 'Put in over time.' : 'It was sealed inside with the letter.'} Play money.</p></div>
            <button type="button" class="btn" disabled={Boolean(working)} onclick={() => act('take', () => takeMoney(id, link), `${usd(inside)} is in your wallet.`)}>{working === 'take' ? 'Taking it out…' : 'Take it out'}</button>
          </div>
        {:else if letter.taken}<p class="muted">The money that was inside has been taken out.</p>{/if}
        <div class="after small">
          <p>{#if saved}The contract keeps the signature that opened this letter, so it can be read even if the clock is switched off.{:else}You can leave the signature that opened this letter in the contract. Then it can be read even if the clock is switched off one day.{/if}</p>
          {#if !saved}<button type="button" class="btn quiet slim" disabled={Boolean(working)} onclick={async () => { if (await act('keep', () => keepSignature(letter!.round), 'The contract checked the signature and keeps it.')) saved = true; }}>{working === 'keep' ? 'Leaving it…' : 'Leave it there'}</button>{/if}
        </div>
      </div>
    </article>
  {:else if letter && wait}
    <div class="shut">
      <div class={['cover', { up: peek }]}>
        <Envelope {id} {title} line={shortDay(letter.opensAt)} flap={peek ? 0 : 1} out={peek ? 1 : 0} seal={peek ? 0 : 1} smooth>
          {#snippet sheet()}<span dir="auto" class="peek">{peek.slice(0, 500)}</span>{/snippet}
        </Envelope>
      </div>
      <div class="side">
        {#if !link}
          <p class="muted">Letter {id}</p>
          <h1 class="big">Private.</h1>
          <p class="rest">{due ? 'It can be opened since' : 'It opens on'} {when(letter.opensAt)}, and only with its whole link. This address is missing the second half.</p>
        {:else if wrong}
          <p class="muted">Letter {id}</p>
          <h1 class="big">Wrong link.</h1>
          <p class="rest">{problem}</p>
        {:else if due}
          <p class="muted">{letter.everyone ? 'For everyone' : outside?.to ? `For ${outside.to}` : 'For you'}{outside?.from ? `, from ${outside.from}` : ''}</p>
          <h1 class="big">It’s time.</h1>
          <p class="rest">Sealed {when(letter.sealedAt)}. The clock has signed {when(letter.opensAt)}.{inside > 0 && !letter.taken ? ` There is ${usd(inside)} inside.` : ''}</p>
          {#if problem}<p class="no">{problem}</p>{/if}
          <div class="acts"><button type="button" class="btn" onclick={open} disabled={opening}>{opening ? 'Opening…' : 'Open the letter'}</button></div>
        {:else}
          <p class="muted">It opens in</p>
          <h1 class="big num">{wait.big}</h1>
          <p class="rest">{#if wait.rest}and <span class="num">{wait.rest}</span>, on{/if} {when(letter.opensAt)}.</p>
          <p class="refused" role="status">{refused}</p>
          <div class="acts">
            <button type="button" class="btn quiet" onclick={tooEarly}>Try to open it now</button>
            <button type="button" class="btn quiet" onclick={() => download('letter.ics', calendarFile(id, `Open the letter: ${title}`, url, letter!.opensAt), 'text/calendar')}>Put it in a calendar</button>
          </div>
        {/if}

        {#if link && !due && !wrong}
          <div class="rows facts">
            {#if !letter.everyone}
              <div class="gift">
                <span>Money inside</span>
                {#if giving}
                  <form onsubmit={(e) => { e.preventDefault(); void give(); }}><label>$<input type="number" bind:value={amount} min="0.01" max="500" step="0.01" inputmode="decimal" aria-label="How much to put in, in dollars" /></label><button class="btn slim" disabled={Boolean(working)}>{working === 'give' ? 'Putting it in…' : 'Put it in'}</button></form>
                {:else}<span><b class="num">{usd(inside)}</b> <button type="button" class="link add" onclick={() => (giving = true)}>{inside ? 'Add more' : 'Add some'}</button></span>{/if}
              </div>
            {/if}
            <div><span>Sealed</span><span>{when(letter.sealedAt)}</span></div>
            <div><span>Kept by</span><a href="{NETWORK.explorer}/ledger/{letter.ledger}" target="_blank" rel="noreferrer">Stellar, ledger {letter.ledger.toLocaleString('en-US')}</a></div>
          </div>
        {/if}
      </div>
    </div>

    {#if link && !due && !wrong && mine && !letter.everyone}
      <section class="keep">
        <div class="qr"><Qr text={url} label="The link of this letter as a QR code" /></div>
        <div>
          <h2>This link is the only way in.</h2>
          <p class="muted">We do not have a copy. Send it, print it, or do both. Someone who finds it early sees who wrote it, who it is for, when it opens and how much money is inside. Not a word of the letter.</p>
          <div class="acts">
            <button type="button" class="btn" onclick={() => copy(url, 'The link is copied.')}>Copy the link</button>
            <button type="button" class="btn quiet" onclick={() => printCard({ id, title, url, opensAt: letter!.opensAt })}>Print a card</button>
          </div>
        </div>
      </section>
    {/if}
    {#if unclaimed && mine}
      <section class="keep back"><div></div><div><p>Nobody took the {usd(inside)} for a year.</p><div class="acts"><button type="button" class="btn quiet" disabled={Boolean(working)} onclick={() => act('back', () => giveBack(id), `${usd(inside)} is back with you.`)}>Take it back</button></div></div></section>
    {/if}
  {:else}
    <div class="shut"><div class="cover"><Envelope id={Number.isInteger(id) ? id : 0} /></div><div class="side"><p class="muted">Looking for letter {id}…</p></div></div>
  {/if}
</main>

<style>
  .shut { --w: min(41vw, 74svh, 640px); display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 48px clamp(40px, 5.6vw, 100px); align-items: center; }
  .cover { justify-self: center; animation: arrive 0.9s var(--ease); transition: transform 0.9s var(--ease); }
  /* Makes room above for the flap and the sheet. */
  .up { transform: translateY(calc(var(--w) * 0.18)) scale(0.84); transform-origin: 50% 100%; }
  @keyframes arrive { from { transform: translateY(60px) rotate(-3deg); opacity: 0; } }
  .peek { display: block; font: 400 calc(var(--w) * 0.042)/1.4 var(--hand); color: #2a211b; white-space: pre-wrap; }
  .big { font-size: clamp(60px, 8.6vw, 150px); letter-spacing: -0.055em; margin: 6px 0 18px -0.05em; }
  .rest { font-size: clamp(18px, 1.4vw, 21px); max-width: 44ch; }
  .refused { color: var(--stop); font-weight: 500; max-width: 48ch; }
  .refused:not(:empty) { margin-top: 16px; }
  .no { margin-top: 16px; color: var(--stop); }
  .acts { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 28px; }
  .facts { margin-top: 44px; max-width: 640px; }
  .facts > * > :first-child { color: var(--muted); }
  .facts a { padding-block: 11px; margin-block: -11px; }
  .facts > *:first-child { border-top: 1px solid var(--line); padding-top: 15px; }
  .add { margin-left: 10px; }
  .gift form { display: flex; align-items: center; gap: 12px; }
  .gift input { width: 4.5em; height: 44px; margin-left: 4px; border: 0; border-bottom: 1px solid var(--line-strong); background: none; outline: none; appearance: textfield; }
  .gift input:focus { border-color: var(--ink); }
  .gift input::-webkit-inner-spin-button { display: none; }

  .keep { --w: min(41vw, 74svh, 640px); display: grid; grid-template-columns: var(--w) minmax(0, 1fr); gap: 40px clamp(40px, 5.6vw, 100px); align-items: center; margin-top: var(--section); }
  .keep h2 { font-size: clamp(32px, 3.6vw, 60px); }
  .keep p { margin-top: 18px; max-width: 46ch; }
  .qr { justify-self: center; width: clamp(200px, 20vw, 300px); }
  .back { margin-top: 48px; }

  article { --w: clamp(170px, 21vw, 350px); display: grid; grid-template-columns: var(--w) minmax(0, 820px); gap: 40px clamp(36px, 5vw, 90px); align-items: start; }
  .lying { position: sticky; top: 32px; padding-top: calc(var(--w) * 0.54); transform: rotate(-4deg); }
  .inside { display: grid; gap: 34px; animation: appear 0.9s var(--ease) backwards; }
  @keyframes appear { from { opacity: 0; transform: translateY(34px); } }
  .paper:focus { outline: none; }
  .paper { display: grid; gap: clamp(26px, 2.6vw, 42px); padding: clamp(26px, 4vw, 72px); border-radius: 5px; background: linear-gradient(#fffdf7, #faf4e8); box-shadow: 0 1px 2px rgb(40 24 10 / 0.12), 0 34px 54px -30px rgb(40 24 10 / 0.42); }
  .words { font: 400 clamp(20px, 1.5vw, 25px)/1.55 var(--hand); white-space: pre-wrap; overflow-wrap: anywhere; }
  .few { font-size: clamp(25px, 2.3vw, 38px); line-height: 1.3; letter-spacing: -0.012em; }
  .signed { font: 401 italic 24px/1.2 var(--hand); }
  .paper img { max-width: 100%; max-height: 80svh; border-radius: 4px; }
  .money { display: flex; justify-content: space-between; align-items: center; gap: 24px; padding: 0 4px; }
  .sum { display: block; font-size: clamp(44px, 4.4vw, 68px); line-height: 1; letter-spacing: -0.045em; }
  .money p { margin-top: 8px; }
  .after { display: flex; justify-content: space-between; align-items: center; gap: 28px; padding-top: 24px; border-top: 1px solid var(--line); color: var(--muted); }
  .after .btn { flex: none; }

  .lost h1 { max-width: 14ch; }
  .lost p { margin-top: 22px; max-width: 46ch; }

  @media (max-width: 860px) {
    .shut, .keep, article { grid-template-columns: minmax(0, 1fr); }
    .shut { --w: calc(100vw - 2 * var(--gut)); gap: 34px; }
    .up { transform: none; margin-top: calc(var(--w) * 0.52); }
    .qr { justify-self: start; }
    .lying { display: none; }
    .big { font-size: 18.5vw; }
    .acts .btn { flex: 1; }
    .facts > * { flex-wrap: wrap; gap: 4px 20px; }
    .money, .after { flex-direction: column; align-items: stretch; }
  }
</style>
