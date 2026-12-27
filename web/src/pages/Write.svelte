<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { online } from 'svelte/reactivity/window';
  import { warm } from '../lib/cover.ts';
  import { longDay, usd, when } from '../lib/format.ts';
  import { dropDraft, saveDraft, savedDraft } from '../lib/draft.ts';
  import { sealLetter } from '../lib/letters.ts';
  import { LONGEST_VOICE, checkPhoto, mediaUrl, preparePhoto, recordVoice } from '../lib/media.ts';
  import { Motion, OPEN } from '../lib/motion.svelte.ts';
  import { MOMENTS, REASONS, forField, momentOf, type Choice } from '../lib/presets.ts';
  import { go } from '../lib/router.svelte.ts';
  import { MAX_SEALED, type Picture } from '../lib/sealing.ts';
  import { LOOK_FOR, board, complain, held, loadBoard, owed, refreshMe, say, time } from '../lib/state.svelte.ts';
  import Cover from '../parts/Cover.svelte';
  import Title from '../parts/Title.svelte';
  import Voice from '../parts/Voice.svelte';

  let { reason: key }: { reason: string } = $props();
  const reason = REASONS.find((one) => one.key === key);
  const opened = Date.now();

  const kept = savedDraft();
  /** What another reason on the home page filled in was not written by the person, so it does not stay. */
  const typed = REASONS.some((one) => one.to && one.to === kept.to) ? '' : kept.to;

  let to = $state(typed || reason?.to || '');
  let from = $state(kept.from ?? '');
  let text = $state(kept.text ?? '');
  $effect(() => saveDraft({ to, from, text }));

  let choice = $state<Choice>(reason ? (reason.choice ?? 'own') : 'year');
  let own = $state(forField(reason ? momentOf(reason, opened) : MOMENTS[2]!.at(opened)));
  const opensAt = $derived(choice === 'own' ? new Date(own).getTime() : MOMENTS.find((moment) => moment.choice === choice)!.at(opened));

  let everyone = $state(Boolean(reason?.title));
  let title = $state(reason?.title ?? '');

  const LONGEST_TEXT = 40_000;
  /** Everything has to fit into one transaction. In most alphabets the characters run out first, in Chinese the bytes. */
  const LONGEST_BYTES = MAX_SEALED - 5_000;
  const bytes = $derived(new TextEncoder().encode(text).length);

  let photo = $state<File>();
  const photoUrl = $derived(photo ? URL.createObjectURL(photo) : '');
  let voice = $state<Picture>();
  const voiceUrl = $derived(mediaUrl(voice));
  let recorder = $state<{ stop: () => Promise<Picture> }>();
  let recorded = $state(0);
  let ticking: ReturnType<typeof setInterval>;
  let gift = $state<number | null>(reason?.gift ?? null);
  let money = $state(Boolean(reason?.gift));
  let here = true;
  onMount(warm);
  onDestroy(() => {
    here = false;
    clearInterval(ticking);
    void recorder?.stop();
    motion.stop();
  });

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      await checkPhoto(file);
      photo = file;
    } catch (error) {
      complain(error);
    }
  }

  async function record() {
    if (recorder) {
      const running = recorder;
      recorder = undefined;
      clearInterval(ticking);
      voice = await running.stop();
      return;
    }
    try {
      recorder = await recordVoice(() => void (recorder && record()));
      recorded = 0;
      ticking = setInterval(() => (recorded += 1), 1000);
    } catch (error) {
      complain(error);
    }
  }

  const STEPS = [
    ['wallet', 'Getting your test wallet ready'],
    ['locks', 'Locking it in your browser'],
    ['ledger', 'Writing it to the ledger'],
    ['money', 'Putting the money in'],
  ] as const;
  let step = $state<(typeof STEPS)[number][0]>();
  const at = $derived(STEPS.findIndex(([name]) => name === step));
  const motion = new Motion(OPEN);
  let room = $state(0.2);
  const pose = $derived({ ...motion.pose, drop: motion.pose.drop * room });
  /** The network usually needs ten seconds. After twice that something should be said. */
  let slow = $state(false);
  $effect(() => {
    slow = false;
    if (!step) return;
    const timer = setTimeout(() => (slow = true), 20_000);
    return () => clearTimeout(timer);
  });

  /** A letter whose page was closed too early can still arrive for this long. A second one is only sealed after that. */
  const looking = $derived(!step && held.since > 0 && time.now - held.since < LOOK_FOR);

  const cents = $derived(everyone || !money ? 0 : Math.round((gift ?? 0) * 100));
  const missing = $derived.by(() => {
    if (recorder) return 'Stop the recording first.';
    if (!text.trim() && !photo && !voice) return 'Write something, or add a photo or your voice.';
    if (!Number.isFinite(opensAt)) return 'Pick a day and a time.';
    if (bytes > LONGEST_BYTES) return `The letter is too long to be sealed in one piece. Take out about ${Math.ceil((bytes - LONGEST_BYTES) / (bytes / text.length)).toLocaleString('en-US')} characters.`;
    if (photo && MAX_SEALED - 3_000 - bytes - (voice?.bytes.length ?? 0) < 12_000) return 'There is no room left for the photo. Make the text shorter, or leave the photo out.';
    if (choice === 'own' && opensAt <= Date.now()) return 'Pick a moment in the future.';
    if (everyone && !title.trim()) return 'Give it a title that everyone can see.';
    if (everyone && new TextEncoder().encode(title.trim()).length > 80) return 'Give it a shorter title.';
    if (cents < 0 || cents > 50_000) return 'You can put in up to $500 of play money.';
    return '';
  });
  let asked = $state(false);
  let hint = $state<HTMLElement>();

  async function seal() {
    asked = true;
    if (step || looking) return;
    if (missing) return hint?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    step = 'wallet';
    // The button is often far down the page, and what happens now is shown at the top.
    scrollTo({ top: 0, behavior: 'instant' });
    motion.pose = OPEN;
    const shut = motion.close();
    try {
      const used = bytes + (voice?.bytes.length ?? 0);
      const small = photo ? await preparePhoto(photo, Math.min(96_000, MAX_SEALED - 3_000 - used)) : undefined;
      const made = await sealLetter(
        {
          content: { text: text.trim(), photo: small, voice },
          outside: { to: to.trim(), from: from.trim() },
          opensAt: choice === 'minute' ? () => Date.now() + 60_000 : opensAt,
          gift: cents,
          title: everyone ? title.trim() : undefined,
        },
        (now) => (step = now),
      );
      await shut;
      await motion.seal();
      text = to = from = '';
      dropDraft();
      void loadBoard();
      void refreshMe();
      if (made.unpaid?.code === 'Lost') say(`The letter is sealed. The connection broke before we heard whether its ${usd(cents)} went in. Reload this page to see.`, { bad: true });
      else if (made.unpaid) {
        Object.assign(owed, { id: made.id, cents });
        say(`The letter is sealed, but its ${usd(cents)} did not go in. ${made.unpaid.message}`, { bad: true });
      } else say('Sealed. Nobody can open it now, and that includes you.', { hash: made.hash });
      if (here) go(`l/${made.id}/${made.link}`);
    } catch (error) {
      complain(error);
      await shut;
    }
    step = undefined;
  }

  const address = $derived(everyone && title.trim() ? title.trim() : to.trim() ? `For ${to.trim()}` : 'Your letter');
</script>

<main class="wrap page">
  <h1 class="sr">Write a letter</h1>
  <form class={['desk', { busy: step }]} onsubmit={(e) => { e.preventDefault(); void seal(); }} inert={step !== undefined}>
    <div class="paper">
      <label class="dear"><span>Dear</span><input type="text" dir="auto" bind:value={to} maxlength="60" placeholder="Emma" aria-label="To" autocomplete="off" /></label>
      <textarea dir="auto" bind:value={text} maxlength={LONGEST_TEXT} placeholder="Write to someone who will read this on another day." aria-label="The letter"></textarea>
      {#if text.length > LONGEST_TEXT - 500}<p class="small full">{text.length < LONGEST_TEXT ? `Room for ${LONGEST_TEXT - text.length} more characters.` : `The paper is full. A letter holds ${LONGEST_TEXT.toLocaleString('en-US')} characters, and anything after that was left out.`}</p>{/if}

      {#if photo || voice || recorder || (money && !everyone)}
        <div class="added">
          {#if photo}
            <div class="photo"><img src={photoUrl} alt="Added to the letter" /><button type="button" class="link small" onclick={() => (photo = undefined)}>Take the photo out</button></div>
          {/if}
          {#if recorder}
            <p class="num">Recording, {recorded} of {LONGEST_VOICE} seconds</p>
          {:else if voice}
            <div class="line"><Voice src={voiceUrl} /><button type="button" class="link small" onclick={() => (voice = undefined)}>Take it out</button></div>
          {/if}
          {#if money && !everyone}
            <div class="line gift">
              <label><span class="dollar">$</span><input type="number" bind:value={gift} min="0" max="500" step="0.01" inputmode="decimal" placeholder="50" aria-label="Money in the letter, in dollars" /></label>
              <span class="small">Play money. Whoever opens the letter can take it, and only then.</span>
              <button type="button" class="link small" onclick={() => { money = false; gift = null; }}>Take it out</button>
            </div>
          {/if}
        </div>
      {/if}

      <label class="from"><span>From</span><input type="text" dir="auto" bind:value={from} maxlength="60" placeholder="Dad" autocomplete="off" /></label>
      <div class="tools">
        <label class="btn quiet slim">{photo ? 'Change the photo' : 'Add a photo'}<input class="sr" type="file" accept="image/*" onchange={(e) => void choose(e.currentTarget)} /></label>
        <button type="button" class={['btn slim', { quiet: !recorder }]} onclick={record}>{recorder ? 'Stop' : voice ? 'Record again' : 'Record your voice'}</button>
        {#if !money && !everyone}<button type="button" class="btn quiet slim" onclick={() => { money = true; gift ??= 50; }}>Put money in</button>{/if}
      </div>
    </div>

    <aside>
      <fieldset>
        <legend>When does it open?</legend>
        <p class="day">{choice === 'minute' ? 'In one minute' : Number.isFinite(opensAt) ? longDay(opensAt) : 'Pick a day'}</p>
        <div class="chips">
          {#each MOMENTS as moment (moment.choice)}
            <button type="button" aria-pressed={choice === moment.choice} onclick={() => { choice = moment.choice; own = forField(moment.at(opened)); }}>{moment.label}</button>
          {/each}
          <button type="button" aria-pressed={choice === 'own'} onclick={() => (choice = 'own')}>Pick a day</button>
        </div>
        {#if choice === 'own'}<label class="field own"><span class="sr">Day and time</span><input type="datetime-local" bind:value={own} max="2126-01-01T00:00" /></label>{/if}
        <p class="muted small">{choice === 'minute' ? 'One minute after you seal it. Good for trying it out.' : Number.isFinite(opensAt) ? `${when(opensAt)}, by the clock of this device.` : ''}</p>
      </fieldset>

      <fieldset>
        <legend>Who can read it then?</legend>
        <div class="chips">
          <button type="button" aria-pressed={!everyone} onclick={() => (everyone = false)}>Whoever has the link</button>
          <button type="button" aria-pressed={everyone} onclick={() => (everyone = true)}>Everyone</button>
        </div>
        {#if everyone}<label class="field own"><span>Title, visible from today</span><input type="text" dir="auto" bind:value={title} maxlength="70" placeholder="I called it" autocomplete="off" /></label>{/if}
        <p class="muted small">{everyone ? 'Until the day comes, everyone sees the title, the day and the two names.' : cents ? 'Until the day comes, only the link shows the two names. The day and the sum stand on the public ledger.' : 'Until the day comes, only the link shows the two names. The day stands on the public ledger.'}</p>
      </fieldset>

      <p class={['hint', { looking }]} role="status" bind:this={hint}>{looking ? 'The last letter you sealed is still on its way. One moment.' : asked ? missing : ''}</p>
      <button class="btn seal" disabled={looking}>{cents ? `Seal it with ${usd(cents)} inside` : 'Seal it'}</button>
      <p class="small muted">Once it is sealed you cannot read it, change it or take it back.</p>
      {#if choice !== 'minute'}<p class="small muted wiped">This is Stellar’s test network. It is wiped a few times a year, and the letters go with it. Keep a copy of anything that matters.</p>{/if}
    </aside>
  </form>

  {#if step}
    <div class="sealing">
      <Cover id={board.count} {pose} high={84} bind:room>
        {#snippet flap()}<Title text={address} from={from.trim()} />{/snippet}
        {#snippet sheet()}<div class="copy">{#if to.trim()}<p dir="auto" class="hello">Dear {to.trim()},</p>{/if}<div dir="auto">{text.slice(0, 420)}</div></div>{/snippet}
        {#snippet pocket()}
          <div class="steps" role="status">
            <p class="now">{STEPS[at]?.[1]}…</p>
            <p>{!online.current ? 'No connection right now. We keep trying.' : slow ? 'The network is slow today. Keep this page open.' : `It opens ${choice === 'minute' ? 'in one minute' : `on ${longDay(opensAt)}`}.`}</p>
          </div>
        {/snippet}
      </Cover>
    </div>
  {/if}
</main>

<style>
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .desk { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: clamp(36px, 5vw, 92px); align-items: start; }
  .busy { visibility: hidden; }

  /* On the paper everything is ink: the buttons and lines take their colors from here. */
  .paper { --ink: var(--dark); --muted: var(--faded); --line: rgb(36 28 22 / 0.14); --line-strong: rgb(36 28 22 / 0.34); display: flex; flex-direction: column; min-height: min(780px, calc(100svh - 150px)); padding: clamp(24px, 3.6vw, 62px); border-radius: 4px; background: var(--grain), linear-gradient(#efe4d0, #e5d9c3); color: var(--ink); box-shadow: 0 40px 80px -40px #000; }
  .dear { display: flex; align-items: baseline; gap: 0.28em; font: 400 clamp(32px, 3.5vw, 52px) / 1.2 var(--serif); letter-spacing: -0.03em; }
  .dear input { flex: 1; min-width: 0; min-height: 44px; padding: 0 0 4px; border: 0; border-bottom: 1px solid transparent; border-radius: 0; background: none; outline: none; font: inherit; letter-spacing: inherit; }
  .dear input:is(:focus, :hover, :placeholder-shown) { border-color: var(--line-strong); }
  textarea { flex: 1; min-height: 240px; margin-top: 26px; padding: 0; border: 0; background: none; outline: none; resize: none; font: 400 clamp(20px, 1.55vw, 25px) / 1.52 var(--serif); letter-spacing: -0.008em; field-sizing: content; }
  .paper ::placeholder { color: var(--muted); opacity: 0.72; }
  .from { display: flex; align-items: baseline; gap: 12px; margin-top: 26px; color: var(--muted); }
  .from input { flex: 0 1 300px; min-width: 0; min-height: 44px; padding: 8px 0; border: 0; border-bottom: 1px solid var(--line-strong); border-radius: 0; background: none; outline: none; color: var(--ink); font: 400 21px / 1.2 var(--serif); }
  .from input:focus { border-color: var(--ink); }
  .paper :focus-visible { outline-color: var(--ink); }

  .added { display: grid; gap: 20px; margin-top: 24px; padding-top: 22px; border-top: 1px solid var(--line); }
  .photo { display: flex; flex-wrap: wrap; align-items: end; gap: 12px 20px; }
  .photo img { max-width: min(260px, 60%); max-height: 220px; border-radius: 3px; }
  .line { display: flex; align-items: center; gap: 12px 20px; }
  .line .link, .photo .link { white-space: nowrap; margin-left: auto; }
  .photo .link { margin-left: 0; }
  .gift { color: var(--muted); }
  .gift label { display: flex; align-items: baseline; border-bottom: 1px solid var(--line-strong); font: 400 36px / 1.3 var(--serif); letter-spacing: -0.03em; color: var(--ink); }
  .gift label:focus-within { border-color: var(--ink); }
  .gift input { width: 3.4ch; border: 0; background: none; outline: none; appearance: textfield; }
  .gift input::-webkit-inner-spin-button { display: none; }
  .tools { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 26px; padding-top: 24px; border-top: 1px solid var(--line); }
  .tools .btn:not(.quiet) { background: var(--ink); color: var(--cream); }
  .tools label:focus-within { outline: 2px solid var(--ink); outline-offset: 3px; }

  aside { position: sticky; top: 32px; }
  fieldset { border: 0; padding: 0; min-width: 0; }
  fieldset + fieldset { margin-top: 38px; padding-top: 34px; border-top: 1px solid var(--line); }
  legend { float: left; width: 100%; padding: 0; margin-bottom: 12px; color: var(--muted); }
  legend + * { clear: both; }
  .day { margin-bottom: 22px; font: 400 clamp(32px, 3.1vw, 48px) / 1.1 var(--serif); letter-spacing: -0.032em; font-variant-numeric: lining-nums; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chips button { height: 44px; padding: 0 16px; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--line-strong); font-size: 16px; transition: background 0.2s, color 0.2s; }
  .chips button:hover { box-shadow: inset 0 0 0 1px var(--ink); }
  .chips [aria-pressed='true'] { background: var(--ink); color: var(--dark); box-shadow: none; }
  fieldset .small { margin-top: 14px; max-width: 46ch; }
  .own { margin-top: 14px; max-width: 360px; }
  .hint { color: var(--stop); font-weight: 500; }
  .looking { color: var(--ink); }
  .hint:not(:empty) { margin-top: 26px; }
  .seal { width: 100%; max-width: 360px; margin: 34px 0 14px; }
  aside > .small { max-width: 46ch; }
  .wiped { margin-top: 10px; }

  .sealing { position: absolute; left: 0; right: 0; top: 0; height: 100svh; min-height: 560px; }
  .copy { padding: clamp(26px, 4.4vw, 68px) clamp(22px, 4.6vw, 72px); font: 400 clamp(19px, 1.45vw, 23px) / 1.58 var(--serif); white-space: pre-wrap; overflow-wrap: anywhere; }
  .hello { margin-bottom: 0.7em; font-size: 1.55em; line-height: 1.2; letter-spacing: -0.025em; }
  .steps { display: grid; justify-items: center; gap: 10px; padding-inline: 20px; color: var(--muted); }
  .steps .now { font: 400 calc(var(--h) * 0.06) / 1.15 var(--serif); letter-spacing: -0.025em; color: var(--ink); text-wrap: balance; }

  @media (max-aspect-ratio: 1) { .steps .now { font-size: min(7.4vw, calc(var(--h) * 0.045)); } }
  @media (max-width: 1000px) {
    .desk { grid-template-columns: minmax(0, 1fr); }
    .paper { min-height: 460px; }
    aside { position: static; }
  }
  @media (max-width: 640px) {
    main { padding-inline: 12px; }
    aside { padding-inline: 8px; }
    .line { flex-wrap: wrap; }
    .line .link { margin-left: 0; }
    .seal, .own { max-width: none; }
  }
</style>
