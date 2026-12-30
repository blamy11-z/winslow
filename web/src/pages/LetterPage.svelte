<script lang="ts">
  import { onDestroy, tick, untrack } from 'svelte';
  import { desk, type Doing } from '../lib/desk.svelte.ts';
  import { SHUT } from '../lib/cover.ts';
  import { calendarFile, download } from '../lib/calendar.ts';
  import { signatureOf } from '../lib/clock.ts';
  import { letterFile } from '../lib/copy-home.ts';
  import { LetterError, trouble } from '../lib/errors.ts';
  import { left, longDay, usd, when } from '../lib/format.ts';
  import { explorer, giveBack, giveMoney, isKept, keepSignature, openLetter, outsideOf, readLetter, takeMoney, topUp, type Letter } from '../lib/letters.ts';
  import { mediaUrl } from '../lib/media.ts';
  import { Motion } from '../lib/motion.svelte.ts';
  import { NETWORK } from '../lib/network.ts';
  import { printCard } from '../lib/print.ts';
  import { linkTo } from '../lib/router.svelte.ts';
  import type { Content, Outside } from '../lib/sealing.ts';
  import { board, complain, filled, hush, me, most, refreshMe, say, stopAsking, time, tooMuch } from '../lib/state.svelte.ts';
  import { keepLetter, keptLetter, keptLetters, markRead, owe, settle } from '../lib/wallet.ts';
  import { copy } from '../parts/copy.ts';
  import Cover from '../parts/Cover.svelte';
  import Dollars from '../parts/Dollars.svelte';
  import Payer from '../parts/Payer.svelte';
  import Title from '../parts/Title.svelte';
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
  /** The envelope is open and the sheet is out: now there is time to read. */
  let out = $state(false);
  const motion = new Motion(SHUT);
  let room = $state(0.2);
  let tall = $state(0);
  const pose = $derived({ ...motion.pose, drop: motion.pose.drop * room });
  let refused = $state('');
  /** Also when this page was left and opened again in the meantime. */
  const working = $derived(desk.doing?.id === id ? desk.doing.name : '');
  let saved = $state(false);
  let gone = false;
  onDestroy(() => {
    gone = true;
    motion.stop();
  });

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
      settle(letter);
      recall();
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
      content = await patiently(() => openLetter(letter!, link));
      await tick();
      // A photo has its height only once it is there, and the envelope has to make room for it.
      await Promise.all([...(paper?.querySelectorAll('img') ?? [])].map((one) => one.decode().catch(() => {})));
      scrollTo({ top: 0, behavior: 'instant' });
      // The seal breaks, the flap goes up, the sheet comes out.
      await motion.open();
      if (gone) return;
      out = true;
      paper?.focus({ preventScroll: true });
      void showMoney();
      markRead(id);
      saved = await isKept(letter.round).catch(() => false);
    } catch (error) {
      complain(error);
    }
    opening = false;
  }

  let taking = $state<HTMLElement>();
  /** In a low window the button for the money is just below the edge. It comes up as far as the first line of the letter allows. */
  async function showMoney() {
    await tick();
    const bottom = () => Math.round(taking?.getBoundingClientRect().bottom ?? 0);
    // The envelope makes room for what is written a moment later, so this waits until the button stays where it is.
    for (let seen = -1; seen !== bottom(); await pause(100)) seen = bottom();
    const below = bottom() + 20 - innerHeight;
    const first = paper?.firstElementChild?.getBoundingClientRect().top ?? 0;
    // Whoever is already scrolling is left alone.
    if (gone || scrollY > 0 || below <= 0 || below >= first) return;
    scrollBy({ top: below, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }

  async function tooEarly() {
    try {
      await signatureOf(letter!.round);
      throw trouble('Unexpected');
    } catch (error) {
      refused = error instanceof LetterError && error.code === 'TooEarly' ? `Too early. The key to this letter has not been made yet. It will be number ${letter!.round.toLocaleString('en-US')}, on ${longDay(letter!.opensAt)}.` : (error as Error).message;
    }
  }

  /** Money that should have been sealed inside and was not, in cents, and money that has left and was not seen inside yet. */
  let lacking = $state(untrack(() => keptLetter(id)?.owed ?? 0));
  let coming = $state.raw(untrack(() => keptLetter(id)?.coming));
  let amount = $state<number | null>(untrack(() => lacking) / 100 || 25);
  let giving = $state(untrack(() => lacking > 0));
  const paying = $derived(working === 'money' || working === 'confirmMoney');
  /** Whether the page has a field for money right now. Not while some is on its way. */
  const asking = $derived(giving && !due && (paying || !coming));
  // Begun by this page before it was left, or by the sealing that is not quite over.
  $effect(() => {
    if (!paying || !desk.doing) return;
    amount = desk.doing.cents / 100;
    giving = true;
  });
  /** What this browser knows about the money. Another tab may have paid in the meantime. */
  function recall() {
    const { owed = 0, coming: now } = keptLetter(id) ?? {};
    if (lacking && !owed) giving = false;
    if (owed && !lacking) {
      giving = true;
      amount = owed / 100;
    }
    lacking = owed;
    coming = now;
  }
  // The page that began it may be gone by the time it ends.
  $effect(() => {
    const { news } = desk;
    if (news?.id !== id) return;
    untrack(() => {
      letter = news.letter ?? letter;
      recall();
      if (news.paid) giving = false;
      if (!news.letter) void lookAgain();
    });
  });
  async function lookAgain() {
    if (working || !letter) return;
    recall();
    const now = await readLetter(id).catch(() => undefined);
    if (gone || working || !now) return;
    letter = now;
    settle(now);
    recall();
  }
  $effect(() => {
    if (!coming || working) return;
    const timer = setInterval(lookAgain, 3000);
    return () => clearInterval(timer);
  });
  async function act(name: Doing['name'], step: () => Promise<{ hash: string } | null>, done: string, cents = 0) {
    if (desk.doing) return complain(trouble('Busy'));
    hush();
    desk.doing = { id, link, name, cents };
    let went = false;
    try {
      const sent = await step();
      went = true;
      say(done, { hash: sent?.hash ?? '' });
    } catch (error) {
      complain(error);
    }
    // After a refusal too: it may have been because of what happened somewhere else in the meantime.
    const [now] = await Promise.all([readLetter(id).catch(() => undefined), refreshMe()]);
    desk.news = { id, letter: now, paid: went && cents > 0 };
    desk.doing = undefined;
    return went;
  }
  const cents = $derived(Math.round((amount ?? 0) * 100));
  async function give() {
    if (cents <= 0 || cents > most()) return complain(new Error(cents <= 0 ? 'Type an amount above zero.' : tooMuch()));
    // Paid in another tab, and this one had not heard of it yet.
    if (keptLetter(id)?.coming || (lacking && !keptLetter(id)?.owed)) return void lookAgain();
    await act('money', () => giveMoney(id, cents, (now) => { if (desk.doing) desk.doing.name = now; }, inside), `${usd(cents)} is in the letter.`, cents);
  }
  function leaveOut() {
    owe(id, 0);
    lacking = 0;
    giving = false;
  }
  const inside = $derived(letter ? letter.amount : 0);
  // Money came in from another tab while the field was open. Nobody should add the same sum again by mistake.
  let seen = 0;
  $effect(() => {
    const now = inside;
    untrack(() => {
      if (now !== seen && giving && !due && !paying && !lacking) {
        giving = false;
        say(`${usd(now)} is inside now. You can still add more.`);
      }
      seen = now;
    });
  });
  /** The name stands on the sheet while it is written, so it is there when it is read. Unless the letter greets by itself. */
  const greeting = $derived(letter?.everyone || !outside?.to || /^\s*(dear|hi|hey|hello)\b/i.test(content?.text ?? '') ? '' : `Dear ${outside.to},`);
  /** The letter stays on the network, but this one is wiped now and then, and people want to have what was written to them. */
  function takeHome() {
    const file = letterFile({ id, title, greeting: greeting || letter!.everyone?.title || '', from: outside?.from ?? '', sealedAt: letter!.sealedAt, opensAt: letter!.opensAt, content: content! });
    download(`letter-${id}.html`, file, 'text/html');
  }
  let stage = $state<HTMLElement>();
  /** The button does what a hand on the seal does. */
  const pull = () => stage?.querySelector<HTMLButtonElement>('.wax')?.click();
  /** Whoever sealed it needs the link more than anything else on this page. */
  const handOver = $derived(mine && !due && !wrong && Boolean(link) && !letter?.everyone);
</script>

{#snippet signature()}
  <p class="after">{#if saved}The contract keeps the signature that opened this letter, so it can be read even if the clock is switched off.{:else}You can leave the signature that opened this letter in the contract. Then it can be read even if the clock is switched off one day.{/if}</p>
  {#if !saved}<button type="button" class="btn quiet slim" disabled={Boolean(working)} onclick={async () => { if (await act('keep', () => keepSignature(letter!.round), 'The contract checked the signature and keeps it.')) saved = true; }}>{working === 'keep' ? 'Leaving it…' : 'Leave it there'}</button>{/if}
{/snippet}

<svelte:window onfocus={lookAgain} onstorage={(event) => event.key === 'winslow.letters' && void lookAgain()} />

<main>
  {#if problem && !letter}
    <div class="wrap page lost">
      <h1>{Number.isInteger(id) ? 'This letter did not come up.' : 'This is not a letter.'}</h1>
      <p>{problem}</p>
      <div class="acts"><button type="button" class="btn" onclick={load}>Try again</button><a class="btn quiet" href="#/everyone">Open letters</a></div>
    </div>
  {:else}
    <div class={['stage', { out }]} bind:this={stage} style:margin-bottom="{content ? room * tall : 0}px">
      <Cover id={Number.isInteger(id) ? id : 0} {pose} high={84} more={content ? room * tall : 0} bind:room bind:tall onpull={letter && link && !wrong ? () => (due ? void open() : void tooEarly()) : undefined}>
        {#snippet flap()}{#if letter || outside}<Title text={title} from={outside?.from ?? ''} />{/if}{/snippet}

        {#snippet pocket()}
          <div class="say">
            {#if !letter || !wait}
              <p>Looking for letter {id}…</p>
            {:else if content}
              {#if out}
                {#if inside > 0 && !letter.taken}
                  <p class="big num">{usd(inside)}</p>
                  <p><Payer ours="Play money, for the test wallet in this browser." mine={(address) => `Play money, for your wallet ${address}.`} /></p>
                  <div class="acts" bind:this={taking}><button type="button" class="btn" disabled={Boolean(working)} onclick={() => act('take', () => takeMoney(id, link), `${usd(inside)} is in your wallet.`)}>{working === 'take' ? 'Taking it out…' : 'Take it out'}</button><button type="button" class="btn quiet" onclick={takeHome}>Save a copy</button></div>
                {:else}
                  <p class="after">{letter.taken ? 'The money that was inside has been taken out.' : content.photo || content.voice ? `Keep it. The copy is one file, with the ${[content.photo && 'photo', content.voice && 'voice'].filter(Boolean).join(' and the ')} in it.` : 'Keep it. The copy is one file and opens without this site.'}</p>
                  <button type="button" class="btn" onclick={takeHome}>Save a copy</button>
                {/if}
              {/if}
            {:else if !link}
              <p class="big">Private.</p>
              <p>{due ? 'Its day was' : 'It opens on'} {when(letter.opensAt)}{due ? '. It opens' : ', and'} only with its whole link. This address is missing the second half.</p>
            {:else if wrong}
              <p class="big">Wrong link.</p>
              <p>{problem}</p>
            {:else if due}
              <p class="big">It’s time.</p>
              <p>The clock has signed {when(letter.opensAt)}.{inside > 0 && !letter.taken ? ` There is ${usd(inside)} inside.` : ''}{#if lacking && !paying}{' '}<span class="no">{inside ? 'Another' : 'Its'} {usd(lacking)} never went in.</span>{/if}{#if problem}{' '}<span class="no">{problem}</span>{/if}</p>
              <div class="acts"><button type="button" class="btn" onclick={open} disabled={opening}>{opening ? 'Opening…' : 'Open the letter'}</button></div>
            {:else}
              <p class="big num">{wait.big}</p>
              <p class={['wait', { no: refused }]} role="status">{#if refused}{refused}{:else if lacking && !paying}<span class="no">{inside ? 'Another' : 'Its'} {usd(lacking)} is not inside yet.</span>{' '}You can put it in below.{:else if coming && !working}{inside ? 'Another' : 'Its'} {usd(coming.cents)} is on the way. That usually takes a few seconds.{:else if handOver}Until {when(letter.opensAt)}. The link is the only way in, and we do not have a copy.{:else}{#if wait.rest}and <span class="num">{wait.rest}</span>,{' '}{/if}until{' '}{when(letter.opensAt)}{/if}</p>
              <div class="acts">
                {#if handOver}<button type="button" class="btn" onclick={() => copy(url, 'The link is copied.')}>Copy the link</button>{/if}
                <button type="button" class="btn quiet" onclick={pull}>Try to open it now</button>
              </div>
            {/if}
          </div>
        {/snippet}

        {#snippet sheet()}
          {#if content}
            <div class="paper" bind:this={paper} tabindex="-1">
              {#if greeting}<p dir="auto" class="dear">{greeting}</p>{:else if letter!.everyone}<p dir="auto" class="about">{title}</p>{/if}
              {#if content.text}<div dir="auto" class={['words', { few: content.text.length < 240 }]}>{content.text}</div>{/if}
              {#if photo}<img src={photo} alt="Sealed with the letter" />{/if}
              {#if voice}<Voice src={voice} />{/if}
              <p class="signed"><span dir="auto">{outside?.from ?? ''}</span><span>Sealed {longDay(letter!.sealedAt)}</span></p>
            </div>
          {/if}
        {/snippet}
      </Cover>
    </div>

    {#if out}<div class="wrap below">{@render signature()}</div>{/if}

    {#if letter && link && !wrong && !content}
      <div class="wrap facts">
        <div><span>Sealed</span><span>{when(letter.sealedAt)}</span></div>
        <div><span>Kept by</span><a href="{NETWORK.explorer}/ledger/{letter.ledger}" target="_blank" rel="noreferrer">Stellar, ledger {letter.ledger.toLocaleString('en-US')}</a></div>
        {#if !letter.everyone}
          <div class={{ giving: asking }}>
            <span>Money inside{#if inside && asking}, {usd(inside)} so far{/if}</span>
            {#if asking}
              <form onsubmit={(e) => { e.preventDefault(); void give(); }}><Dollars bind:value={amount} label="How much to put in, in dollars" over={cents > most()} /><button class="btn slim" disabled={Boolean(working)}>{working === 'confirmMoney' ? 'Confirm in Varial…' : working === 'money' ? 'Putting it in…' : 'Put it in'}</button>{#if working === 'confirmMoney'}<button type="button" class="link small" onclick={stopAsking}>Cancel</button>{:else}{#if lacking && !working}<button type="button" class="link small" onclick={leaveOut}>Leave it out</button>{/if}<span class={['small', cents > most() ? 'no' : 'muted']} role="status">{cents > most() ? tooMuch() : `Up to ${usd(most())}.`}</span>{/if}</form>
              <p class="small muted from"><Payer ours="From the test wallet in this browser." mine={(address) => `From your wallet ${address}.`} />{#if me.own && cents > most() && most() < 50_000}{' '}<button type="button" class="link" disabled={Boolean(working)} onclick={() => act('fill', topUp, filled())}>{working === 'fill' ? 'Adding it…' : 'Add $500 to it'}</button>{/if}</p>
            {:else}<span><b class="num">{usd(inside)}</b>{#if coming && !working}{' '}<span class="muted">and {usd(coming.cents)} is on the way</span>{:else if !due} <button type="button" class="link add" onclick={() => { giving = true; amount = Math.min(amount ?? 25, (most() || 2500) / 100); }}>{inside ? 'Add more' : 'Add some'}</button>{/if}</span>{/if}
          </div>
        {/if}
        {#if !due}<div><span>On the day</span><button type="button" class="link" onclick={() => download('letter.ics', calendarFile(id, `Open the letter: ${title}`, url, letter!.opensAt), 'text/calendar')}>Put it in a calendar</button></div>{/if}
      </div>
    {/if}

    {#if handOver && letter}
      <section class="wrap keep">
        <div>
          <h2>This link is the only way in.</h2>
          <p class="muted">We do not have a copy. Send it, print it, or do both. Someone who finds it early sees who wrote it, who it is for, when it opens and how much money is inside. Not a word of the letter.</p>
          <div class="acts"><button type="button" class="btn quiet" onclick={() => printCard({ id, title, url, opensAt: letter!.opensAt })}>Print a card</button></div>
        </div>
        <div class="qr"><Qr text={url} label="The link of this letter as a QR code" /></div>
      </section>
    {/if}
    {#if letter && unclaimed && mine && !content}
      <section class="wrap back"><p>Nobody took the {usd(inside)} for a year.</p><button type="button" class="btn quiet" disabled={Boolean(working)} onclick={() => act('back', () => giveBack(id), `${usd(inside)} is back with you.`)}>Take it back</button></section>
    {/if}
  {/if}
</main>

<style>
  .stage { height: 100svh; min-height: 560px; margin-top: -72px; }
  /* What can be done now stands right below the broken seal, so that nobody has to scroll for it. */
  .out :global(.pocket) { align-content: start; padding-top: calc(var(--h) * 0.022); }
  .say { display: grid; justify-items: center; padding-inline: 20px; }
  .say p { max-width: 52ch; color: var(--muted); text-wrap: balance; }
  .say .big { font: 400 calc(var(--h) * 0.094) / 1.05 var(--serif); letter-spacing: -0.035em; color: var(--ink); font-variant-numeric: lining-nums tabular-nums; }
  .say .big + p { margin-top: 10px; }
  .say .wait { min-height: 3.1em; }
  .say .no, .no { color: var(--stop); }
  .after { font-size: 15px; }
  .say .after + .btn { margin-top: 16px; }
  .below { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 18px 40px; padding-block: clamp(30px, 4vw, 56px); color: var(--muted); }
  .below p { max-width: 62ch; }
  .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: clamp(10px, 2svh, 22px); }

  .paper { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(26px, 2.6vw, 42px); padding: clamp(26px, 4.4vw, 68px) clamp(22px, 4.6vw, 72px); }
  .paper:focus { outline: none; }
  .words { font: 400 clamp(19px, 1.45vw, 23px) / 1.58 var(--serif); white-space: pre-wrap; overflow-wrap: anywhere; }
  .dear { font: 400 clamp(26px, 2.5vw, 40px) / 1.2 var(--serif); letter-spacing: -0.025em; overflow-wrap: anywhere; }
  .about { margin-bottom: clamp(-28px, -1.5vw, -14px); font-size: 15px; font-weight: 600; }
  .few { font-size: clamp(22px, 2vw, 31px); line-height: 1.42; letter-spacing: -0.01em; }
  .signed { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 24px; font-size: 15px; color: var(--faded); }
  .signed span:first-child { min-width: 0; color: var(--dark); font-weight: 500; overflow-wrap: anywhere; }
  .paper img { justify-self: center; max-width: 100%; max-height: 80svh; border-radius: 3px; }

  .facts { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 26px 48px; padding-block: clamp(30px, 4vw, 56px); }
  .facts > div > :first-child { display: block; margin-bottom: 4px; font-size: 15px; color: var(--muted); }
  .add { margin-left: 10px; }
  .facts form { display: flex; align-items: center; gap: 12px; }
  .facts .from { max-width: 44ch; margin-top: 8px; }
  /* As wide while the wallet is asking as before, so that nothing moves under the hand. */
  .facts > .giving { flex: 0 0 min(100%, 296px); }
  .from > .link { margin-block: -11px; padding-block: 11px; white-space: nowrap; }
  .facts form .link { min-height: 44px; }
  .facts :global(label input) { height: 44px; }

  .keep { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: 40px clamp(40px, 6vw, 110px); align-items: center; padding-block: clamp(48px, 7vw, 110px) var(--section); }
  .keep p { margin-top: 20px; max-width: 48ch; }
  .keep .acts { justify-content: flex-start; margin-top: 30px; }
  .qr { justify-self: end; width: clamp(200px, 20vw, 290px); }
  .back { display: flex; flex-wrap: wrap; align-items: center; gap: 20px 32px; padding-bottom: var(--section); }

  .lost h1 { max-width: 14ch; }
  .lost p { margin-top: 22px; max-width: 46ch; color: var(--muted); }
  .lost .acts { justify-content: flex-start; margin-top: 30px; }

  @media (max-height: 700px) and (min-aspect-ratio: 1) {
    /* So that the button stays inside the envelope, also under a longer sentence. */
    .say p { max-width: 84ch; }
    .say .wait { min-height: 1.55em; }
    .say .big { font-size: calc(var(--h) * 0.084); }
    .say .big + p { margin-top: 4px; }
    .say .acts { margin-top: 9px; }
    .out .say .big { font-size: calc(var(--h) * 0.078); }
    .out .say .big + p { margin-top: 4px; }
    .out .say .acts { margin-top: 9px; }
  }
  @media (max-aspect-ratio: 1) {
    .say .big { font-size: min(14vw, calc(var(--h) * 0.074)); }
    .say .wait { min-height: 0; }
    .say .acts { flex-wrap: nowrap; gap: 8px; }
    .say .acts .btn { padding-inline: 15px; font-size: 16px; white-space: nowrap; }
  }
  @media (max-width: 345px) {
    .say .acts { gap: 6px; }
    .say .acts .btn { padding-inline: 9px; font-size: 15px; }
  }
  @media (max-width: 1180px) {
    .facts { column-gap: 22px; }
  }
  @media (max-width: 860px) {
    .stage { margin-top: -64px; }
    .keep { grid-template-columns: minmax(0, 1fr); }
    .qr { justify-self: start; }
    .facts { flex-direction: column; gap: 0; }
    .facts > div { display: flex; justify-content: space-between; align-items: center; gap: 16px; min-height: 56px; border-top: 1px solid var(--line); }
    .facts > div > :first-child { margin: 0; }
    .facts > div > :last-child { text-align: right; }
    /* What belongs to the money stands below it, from the same edge. */
    .facts > .giving { display: block; flex-basis: auto; padding-block: 16px 20px; }
    .facts > .giving > :last-child { text-align: left; }
    .facts form { flex-wrap: wrap; align-content: start; gap: 8px 16px; min-height: 76px; }
    .facts form span.small { flex-basis: 100%; }
    .facts :is(a, .link) { padding-block: 9px; }
  }
</style>
