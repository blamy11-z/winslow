<script lang="ts">
  import { onDestroy } from 'svelte';
  import { online } from 'svelte/reactivity/window';
  import { shortDay, usd, when } from '../lib/format.ts';
  import { dropDraft, saveDraft, savedDraft } from '../lib/draft.ts';
  import { sealLetter } from '../lib/letters.ts';
  import { LONGEST_VOICE, checkPhoto, mediaUrl, preparePhoto, recordVoice } from '../lib/media.ts';
  import { MOMENTS, REASONS, forField, momentOf, type Choice } from '../lib/presets.ts';
  import { go } from '../lib/router.svelte.ts';
  import { MAX_SEALED, type Picture } from '../lib/sealing.ts';
  import { LOOK_FOR, board, complain, held, loadBoard, refreshMe, say, time } from '../lib/state.svelte.ts';
  import Envelope from '../parts/Envelope.svelte';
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
  onDestroy(() => {
    here = false;
    clearInterval(ticking);
    void recorder?.stop();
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
    scrollTo({ top: 0, behavior: 'smooth' });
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
      text = to = from = '';
      dropDraft();
      void loadBoard();
      void refreshMe();
      if (made.unpaid) say(`The letter is sealed, but the money did not go in. ${made.unpaid.message}`, { bad: true });
      else say('Sealed. Nobody can open it now, and that includes you.', { hash: made.hash });
      if (here) go(`l/${made.id}/${made.link}`);
    } catch (error) {
      complain(error);
    }
    step = undefined;
  }

  const address = $derived(everyone && title.trim() ? title.trim() : to.trim() ? `For ${to.trim()}` : 'Your letter');
  const shownDay = $derived(choice === 'minute' ? opened + 60_000 : opensAt);
</script>

<main class="wrap page">
  <h1 class="sr">Write a letter</h1>
  <form class={['desk', { busy: step }]} onsubmit={(e) => { e.preventDefault(); void seal(); }} inert={step !== undefined}>
    <div class="paper">
      <div class="who">
        <label><span>To</span><input type="text" dir="auto" bind:value={to} maxlength="60" placeholder="Emma" autocomplete="off" /></label>
        <label><span>From</span><input type="text" dir="auto" bind:value={from} maxlength="60" placeholder="Dad" autocomplete="off" /></label>
      </div>
      <textarea dir="auto" bind:value={text} maxlength={LONGEST_TEXT} placeholder="Write to someone who will read this on another day." aria-label="The letter"></textarea>
      {#if text.length > LONGEST_TEXT - 500}<p class="small muted">{text.length < LONGEST_TEXT ? `Room for ${LONGEST_TEXT - text.length} more characters.` : `The paper is full. A letter holds ${LONGEST_TEXT.toLocaleString('en-US')} characters, and anything after that was left out.`}</p>{/if}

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
              <span class="muted small">Play money. Whoever opens the letter can take it, and only then.</span>
              <button type="button" class="link small" onclick={() => { money = false; gift = null; }}>Take it out</button>
            </div>
          {/if}
        </div>
      {/if}

      <div class="tools">
        <label class="btn quiet slim">{photo ? 'Change the photo' : 'Add a photo'}<input class="sr" type="file" accept="image/*" onchange={(e) => void choose(e.currentTarget)} /></label>
        <button type="button" class={['btn slim', { quiet: !recorder }]} onclick={record}>{recorder ? 'Stop' : voice ? 'Record again' : 'Record your voice'}</button>
        {#if !money && !everyone}<button type="button" class="btn quiet slim" onclick={() => { money = true; gift ??= 50; }}>Put money in</button>{/if}
      </div>
    </div>

    <aside>
      <div class="face">
        <div class="cover"><Envelope id={board.count} title={address} line={Number.isFinite(shownDay) ? shortDay(shownDay) : ''} /></div>
        <p class="muted">{everyone ? 'Until the day comes, everyone sees this much, and the two names.' : cents ? 'Until the day comes, whoever has the link sees this much, your name and the sum inside.' : 'Until the day comes, whoever has the link sees this much, and your name.'}</p>
      </div>

      <fieldset>
        <legend>When does it open?</legend>
        <div class="chips">
          {#each MOMENTS as moment (moment.choice)}
            <button type="button" aria-pressed={choice === moment.choice} onclick={() => { choice = moment.choice; own = forField(moment.at(opened)); }}>{moment.label}</button>
          {/each}
          <button type="button" aria-pressed={choice === 'own'} onclick={() => (choice = 'own')}>Pick a day</button>
        </div>
        {#if choice === 'own'}<label class="field own"><span class="sr">Day and time</span><input type="datetime-local" bind:value={own} max="2126-01-01T00:00" /></label>{/if}
        <p class="muted small">{choice === 'minute' ? 'One minute after you seal it. Good for trying it out.' : Number.isFinite(opensAt) ? when(opensAt) : ''}</p>
      </fieldset>

      <fieldset>
        <legend>Who can read it then?</legend>
        <div class="chips">
          <button type="button" aria-pressed={!everyone} onclick={() => (everyone = false)}>Whoever has the link</button>
          <button type="button" aria-pressed={everyone} onclick={() => (everyone = true)}>Everyone</button>
        </div>
        {#if everyone}<label class="field own"><span>Title, visible from today</span><input type="text" dir="auto" bind:value={title} maxlength="70" placeholder="I called it" autocomplete="off" /></label>{/if}
      </fieldset>

      <p class={['hint', { looking }]} role="status" bind:this={hint}>{looking ? 'The last letter you sealed is still on its way. One moment.' : asked ? missing : ''}</p>
      <button class="btn seal" disabled={looking}>{cents ? `Seal it with ${usd(cents)} inside` : 'Seal it'}</button>
      <p class="small muted">Once it is sealed you cannot read it, change it or take it back.</p>
    </aside>
  </form>

  {#if step}
    <div class="sealing" role="status">
      <Envelope id={board.count} title={address} line={shortDay(shownDay)} flap={at > 0 ? 1 : 0} out={at > 0 ? 0 : 1} seal={at > 0 ? 1 : 0} smooth>
        {#snippet sheet()}<span dir="auto" class="sheet-text">{text.slice(0, 500)}</span>{/snippet}
      </Envelope>
      <ol>
        {#each STEPS as [name, label], i (name)}
          {#if name !== 'money' || cents}<li class={{ now: i === at, past: i < at }}>{label}</li>{/if}
        {/each}
        {#if !online.current}<li class="small aside">No connection right now. We keep trying.</li>{:else if slow}<li class="small aside">The network is slow today. Keep this page open.</li>{/if}
      </ol>
    </div>
  {/if}
</main>

<style>
  main { position: relative; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .desk { display: grid; grid-template-columns: minmax(0, 7fr) minmax(0, 5fr); gap: clamp(36px, 5vw, 96px); align-items: start; transition: opacity 0.5s, transform 0.8s var(--ease); }
  .busy { opacity: 0; transform: scale(0.96); }

  .paper { display: flex; flex-direction: column; min-height: min(760px, calc(100svh - 170px)); background: linear-gradient(#fffdf7, #faf4e8); border-radius: 6px; padding: clamp(22px, 3vw, 54px); box-shadow: 0 1px 2px rgb(40 24 10 / 0.12), 0 30px 44px -28px rgb(40 24 10 / 0.4); }
  .who { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px; }
  .who label { display: flex; align-items: baseline; gap: 14px; border-bottom: 1px solid var(--line-strong); }
  .who label:focus-within { border-color: var(--ink); }
  .who span { color: var(--muted); }
  .who input { flex: 1; min-width: 0; padding: 10px 0 12px; border: 0; background: none; outline: none; font: 400 24px/1.2 var(--hand); }
  textarea { flex: 1; min-height: 240px; margin-top: 30px; padding: 0; border: 0; background: none; outline: none; resize: none; font: 400 clamp(21px, 1.7vw, 28px)/1.45 var(--hand); field-sizing: content; }
  ::placeholder { color: var(--muted); opacity: 0.75; font-weight: 400; }

  .added { display: grid; gap: 20px; margin-top: 24px; padding-top: 22px; border-top: 1px solid var(--line); }
  .photo { display: flex; flex-wrap: wrap; align-items: end; gap: 12px 20px; }
  .photo img { max-width: min(260px, 60%); max-height: 220px; border-radius: 16px; }
  .line { display: flex; align-items: center; gap: 12px 20px; }
  .line .link, .photo .link { white-space: nowrap; margin-left: auto; }
  .photo .link { margin-left: 0; }
  .gift label { display: flex; align-items: baseline; border-bottom: 1px solid var(--line-strong); font-size: 34px; font-weight: 500; letter-spacing: -0.03em; }
  .gift label:focus-within { border-color: var(--ink); }
  .gift input { width: 3.4ch; border: 0; background: none; outline: none; appearance: textfield; }
  .gift input::-webkit-inner-spin-button { display: none; }
  .tools { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 28px; }
  .tools label:focus-within { outline: 2px solid var(--ink); outline-offset: 3px; }

  aside { position: sticky; top: 28px; }
  .face { --w: clamp(270px, 29vw, 430px); margin-bottom: 40px; }
  .face p { margin-top: 22px; }
  .cover { width: max-content; transform: rotate(-1.6deg); }
  fieldset { border: 0; padding: 0; margin-top: 26px; min-width: 0; }
  legend { padding: 0; margin-bottom: 12px; font-weight: 500; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chips button { height: 44px; padding: 0 18px; border-radius: 22px; box-shadow: inset 0 0 0 1px var(--line-strong); font-size: 16px; transition: background 0.2s, color 0.2s; }
  .chips button:hover { box-shadow: inset 0 0 0 1px var(--ink); }
  .chips [aria-pressed='true'] { background: var(--ink); color: var(--lift); box-shadow: none; }
  fieldset p { margin-top: 12px; }
  .own { margin-top: 12px; max-width: 360px; }
  .hint { color: var(--stop); font-weight: 500; }
  .looking { color: var(--ink); }
  .hint:not(:empty) { margin-top: 26px; }
  .seal { width: 100%; max-width: 360px; margin: 30px 0 14px; }

  .sealing { --w: min(38vw, 62svh, 560px); position: absolute; inset: 0; display: flex; justify-content: center; align-items: flex-start; gap: clamp(36px, 6vw, 110px); padding-top: calc(var(--w) * 0.6); }
  .sheet-text { display: block; font: 400 calc(var(--w) * 0.042)/1.4 var(--hand); color: #2a211b; white-space: pre-wrap; }
  ol { list-style: none; padding: 0; margin-top: clamp(0px, 4vw, 70px); }
  li { font-size: clamp(22px, 2.2vw, 34px); font-weight: 500; line-height: 1.6; letter-spacing: -0.028em; color: color-mix(in srgb, var(--ink) 26%, var(--ground)); transition: color 0.4s; }
  .now { color: var(--ink); }
  .now::after { content: ''; display: inline-block; width: 0.38em; height: 0.38em; margin-left: 0.4em; border-radius: 50%; background: var(--ink); animation: blink 1.1s ease-in-out infinite alternate; }
  @keyframes blink { to { opacity: 0.15; } }
  .past { color: var(--muted); }
  .aside { margin-top: 18px; font-size: 17px; font-weight: 400; letter-spacing: 0; color: var(--muted); }

  @media (max-width: 1000px) {
    .desk { grid-template-columns: 1fr; }
    .paper { min-height: 460px; }
    aside { position: static; }
    .face { display: none; }
    fieldset:first-of-type { margin-top: 0; }
  }
  @media (max-width: 640px) {
    main { padding-inline: 12px; }
    aside { padding-inline: 8px; }
    .who { grid-template-columns: minmax(0, 1fr); gap: 6px; }
    .line { flex-wrap: wrap; }
    .seal, .own { max-width: none; }
    .sealing { --w: 82vw; flex-direction: column; align-items: center; justify-content: flex-start; }
    ol { align-self: center; margin-top: 0; }
  }
</style>
