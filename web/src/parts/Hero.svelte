<script module lang="ts">
  /** Seen to its end. The story is told once per visit: whoever comes back to the top finds the first screen, not the years. */
  let watched = false;
</script>

<script lang="ts">
  // The first screen is a letter that is really sealed: Emma's, number 8, shut until 2044. One envelope, one real letter.
  //
  // What it does by itself, in seconds:
  //   0.0  the letter goes in, the flap comes down, the seal goes on
  //   4.0  someone tries the seal: a short tug, then with all their strength. The paper bends, the wax holds
  //   6.5  the answer: too early. The number of its key, and how many keys there are so far
  //  11.0  it waits again, and the clock at its side counts every second
  // Scrolling lets the years pass, and then it opens by itself. A hand can pull the seal at any time, and then the
  // public clock itself is asked for the key.
  import { flushSync, onMount } from 'svelte';
  import { roundAt, signatureOf } from '../lib/clock.ts';
  import { SHUT, type Pose } from '../lib/cover.ts';
  import { LetterError } from '../lib/errors.ts';
  import { count, hoursLeft, left, longDay } from '../lib/format.ts';
  import { glideThrough } from '../lib/glide.ts';
  import { type Letter } from '../lib/letters.ts';
  import { time } from '../lib/state.svelte.ts';
  import Cover from './Cover.svelte';

  let { letter, text }: { letter: Letter | undefined; text: string } = $props();

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** How much of the story has been told, 0 to 1. It follows the scrolling, but never faster than one can look. */
  let told = $state(0);
  /** Without the story the section is as high as the window. */
  let brief = $state(watched || still);
  let section = $state<HTMLElement>();
  /** The way back to the first screen: the sheet goes in and the flap comes down. No years in between. */
  let back = $state(false);

  const ease = (part: number) => {
    const x = Math.min(1, Math.max(0, part));
    return x * x * (3 - 2 * x);
  };
  const between = (from: number, to: number) => ease((told - from) / (to - from));

  // On arrival the letter is put in, the flap comes down and the seal goes on. In seconds.
  const ARRIVAL = 2.5;
  /** The envelope moves down while the sheet comes out, so that all of it can be read. */
  let room = $state(0.2);
  /** Then somebody tries to open it. */
  const TRIED = 4;
  const ANSWERED = 6.45;
  const TOLD = 11;
  let since = $state(watched || still ? TOLD : 0);
  /** Before the envelope can be seen nothing happens to it. */
  let drawn = $state(false);
  const trying = $derived(since >= TRIED && since < TOLD);
  const answered = $derived(since >= ANSWERED && since < TOLD);
  /** How far the flap is pulled, as a part of what the paper gives: up fast, a held strain that shakes, and let go. */
  function tug(start: number, strength: number, hold: number): number {
    const t = since - start;
    if (t <= 0) return 0;
    if (t < 0.4 + hold) return strength * (1 - (1 - Math.min(1, t / 0.4)) ** 3) + (t > 0.3 ? Math.sin(t * 92) * 0.018 : 0);
    const fall = t - 0.4 - hold;
    const swing = fall > 0.8 ? 0 : strength * Math.exp(-fall * 7) * Math.cos(fall * 25);
    return swing < 0 ? swing * -0.25 : swing;
  }
  const part = (from: number, to: number) => ease((since - from) / (to - from));
  const pose = $derived.by((): Pose => {
    if (since < ARRIVAL) return { ...SHUT, out: 0.62 * (1 - part(0.25, 1.15)), turn: 1 - part(0.75, 1.75), stamp: Math.min(1, Math.max(0, (since - 1.72) / 0.62)) };
    if (since < TOLD && told < 0.01) return { ...SHUT, bow: tug(TRIED, 0.45, 0) + tug(TRIED + 1, 1, 1.05) };
    if (back) return { ...SHUT, drop: room * between(0.62, 1), out: between(0.6, 1), turn: between(0.16, 0.66), crack: told > 0.1 ? 1 : 0 };
    return { ...SHUT, days: 6 * passed, crack: between(0.48, 0.53), turn: between(0.54, 0.74), out: between(0.71, 0.94), drop: room * between(0.76, 0.95) };
  });

  const from = $derived(letter ? new Date(letter.sealedAt).getFullYear() : 2026);
  const until = $derived(letter ? new Date(letter.opensAt).getFullYear() : 2044);
  const passed = $derived(back ? 0 : Math.min(1, Math.max(0, (told - 0.06) / 0.38)));
  const year = $derived(from + Math.round((until - from) * passed));
  const scene = $derived(back || told < 0.05 ? 0 : told < 0.47 ? 1 : told < 0.8 ? 2 : 3);
  const wait = $derived(letter ? left(time.now, letter.opensAt) : null);
  const togo = $derived(scene === 0 ? (wait && letter ? `${wait.big}, ${wait.rest ? `${wait.rest}, ` : ''}${hoursLeft(time.now, letter.opensAt)}` : '') : year < until ? `${count(until - year, 'year')} to go` : 'today');

  /** The clock makes one key every three seconds and numbers them. */
  const made = $derived((roundAt(time.now) - 1).toLocaleString('en-US'));

  let refused = $state('');
  let forget: ReturnType<typeof setTimeout>;
  async function tooEarly() {
    since = TOLD;
    if (!letter) return;
    const number = letter.round.toLocaleString('en-US');
    // The answer is always the clock's own. While it is on its way the wax already holds.
    const said = await signatureOf(letter.round).then(
      () => '',
      (error: unknown) => (error instanceof LetterError && error.code === 'TooEarly' ? `Too early. The key to this letter has not been made yet. It will be number ${number}, on ${longDay(letter.opensAt)}.` : (error as Error).message),
    );
    refused = said;
    clearTimeout(forget);
    forget = setTimeout(() => (refused = ''), 9000);
  }
  let pullSeal = $state<HTMLElement>();
  const tryIt = () => pullSeal?.querySelector<HTMLButtonElement>('.wax')?.click();

  onMount(() => {
    let frame = 0;
    if (since < TOLD) {
      const start = performance.now();
      let last = start;
      const arrive = (now: number) => {
        // Whoever scrolls or pulls does not wait for it, and on a slow device the words do not wait for the picture.
        if (scrollY > 40) since = TOLD;
        else if (drawn || now - start > 2000) since = Math.min(TOLD, since + Math.min(0.05, Math.max(0, now - last) / 1000));
        last = now;
        if (since < TOLD) frame = requestAnimationFrame(arrive);
      };
      frame = requestAnimationFrame(arrive);
    }
    const low = matchMedia('(prefers-reduced-motion: reduce), (max-height: 480px)');
    let stop = low.matches ? undefined : tell();
    if (low.matches) brief = true;
    const change = () => {
      stop?.();
      told = 0;
      brief ||= low.matches;
      stop = low.matches ? undefined : tell();
    };
    low.addEventListener('change', change);
    return () => {
      stop?.();
      cancelAnimationFrame(frame);
      clearTimeout(forget);
      low.removeEventListener('change', change);
    };
  });

  function tell(): () => void {
    let release = brief ? () => {} : glideThrough(section!, 7);
    let frame = 0;
    let last = performance.now();
    let lastY = scrollY;
    let rest = 0;
    /** Jumped over, with a link or the End key. That is not the same as seen. */
    let skipped = false;

    /** Takes the story out of the page. Nothing on the screen moves while that happens. */
    function shorten(pinned: boolean) {
      const after = section!.nextElementSibling;
      const was = after?.getBoundingClientRect().top ?? 0;
      document.documentElement.style.overflowAnchor = 'none';
      release();
      release = () => {};
      flushSync(() => {
        brief = true;
        back = pinned;
        told = pinned ? 1 : 0;
      });
      // While the stage is pinned it looks the same at the top of the page, and from there it closes again.
      if (pinned) scrollTo({ top: 0, behavior: 'instant' });
      else scrollBy({ top: (after?.getBoundingClientRect().top ?? 0) - was, behavior: 'instant' });
      requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.style.overflowAnchor = '')));
    }

    const follow = (now: number) => {
      // The first frame can carry a time from before the start, on a slow device by a lot.
      const gap = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(follow);
      const { top, height } = section!.getBoundingClientRect();
      const way = brief ? 0 : Math.min(1, Math.max(0, -top / (height - innerHeight)));
      const gone = top + height < 0;
      rest = scrollY === lastY ? rest + gap : 0;
      const up = scrollY < lastY;
      lastY = scrollY;
      if (!brief) {
        if (gone && told < 0.95) skipped = true;
        else if (told < 0.1) skipped = false;
        if (!gone && !skipped && told > 0.93) watched = true;
        if (watched && up && way < 1) return shorten(true);
        if (watched && gone && rest > 0.15) return shorten(false);
      }
      // Out of sight nothing has to be shown, so nothing has to be waited for.
      const next = gone ? way : Math.min(way, told + gap * 0.24);
      if (Math.abs(next - told) > 0.00005) told = Math.max(next, told - gap * (back ? 0.9 : 1.6));
      else if (back) back = false;
    };
    frame = requestAnimationFrame(follow);
    return () => {
      release();
      cancelAnimationFrame(frame);
    };
  }
</script>

<section bind:this={section} class={{ brief }}>
  <div class="stage" bind:this={pullSeal}>
    <Cover id={letter?.id ?? 8} {pose} bind:room bind:drawn onpull={() => void tooEarly()}>
      {#snippet flap()}<h1>Letters that stay shut <br />until the day <br />you pick.</h1>{/snippet}
      {#snippet left()}
        {#if letter}{#key trying}<p class={['label', { on: since >= ARRIVAL }]}>{#if trying}<b>Someone tries the seal</b>today, {longDay(time.now)}{:else}<b>For Emma, from her dad</b><a href="#/l/{letter.id}/{letter.everyone?.link}">Letter {letter.id}</a>, sealed {longDay(letter.sealedAt)}{/if}</p>{/key}{/if}
      {/snippet}
      {#snippet right()}
        {#if letter}{#key answered}<p class={['label', { on: since >= ARRIVAL }]}>{#if answered}<b class="no">Too early: its key is not made yet</b><span class="num">It will be number {letter.round.toLocaleString('en-US')}</span><br /><span class="num">Made so far: {made}</span>{:else}<b>Opens {longDay(letter.opensAt)}</b><span class="num">{togo}</span>{#if !brief}<span class={['cue', { away: scene !== 0 }]}>Scroll to wait</span>{/if}{/if}</p>{/key}{/if}
      {/snippet}
      {#snippet pocket()}
        <div class={['say', { on: scene === 0 }]} inert={scene !== 0}>
          <p class={['sub', { no: refused }]} role="status">{#if refused}{refused}{:else}Write to your daughter at eighteen, or to yourself next year. Nobody can open it early, not even you.{/if}</p>
          <div class="acts">
            <a class="btn" href="#/write">Write a letter <span class="go" aria-hidden="true">→</span></a>
            <button type="button" class="btn quiet" onclick={tryIt}>Try to open this one</button>
          </div>
          {#if letter}{#key answered}<p class={['which', { no: answered }]}>{#if answered}Too early: its key is not made yet. It will be number <span class="num">{letter.round.toLocaleString('en-US')}</span>. Made so far: <span class="num">{made}</span>.{:else}Letter {letter.id}, for Emma. Opens {longDay(letter.opensAt)}.{#if !brief}{' '}Scroll to wait.{/if}{/if}</p>{/key}{/if}
        </div>
        <div class={['say', { on: scene === 1 }]} aria-hidden={scene !== 1}><p class="year">{year}</p><p>Nobody reads it. Not us, not a court, not her dad.</p></div>
        <div class={['say', { on: scene === 2 }]} aria-hidden={scene !== 2}><p class="year day">{letter ? longDay(letter.opensAt) : ''}</p><p>Emma is eighteen today. The key is made this morning.</p></div>
        <div class={['say last', { on: scene === 3 }]} aria-hidden={scene !== 3}><p class="year day">And it opens.</p><p>For whoever has the link from her dad. We made them both up, so we can show you now.</p></div>
      {/snippet}
      {#snippet sheet()}<div class="letter">{text}</div>{/snippet}
    </Cover>
  </div>
</section>

<style>
  section { position: relative; height: 560svh; margin-top: -72px; }
  .brief { height: 100svh; min-height: 560px; }
  .stage { position: sticky; top: 0; height: 100svh; min-height: 560px; }

  h1 { padding-top: calc(var(--h) * 0.062); text-align: center; font-size: min(6.6vw, calc(var(--h) * 0.128)); line-height: 1; }

  .label { position: relative; font-size: clamp(14px, 1.05vw, 17px); line-height: 1.45; color: var(--muted); opacity: 0; transition: opacity 0.8s; text-wrap: balance; }
  .label.on, .which { animation: appear 0.45s; }
  @keyframes appear { from { opacity: 0; } }
  .label b { display: block; color: var(--ink); font-weight: 500; }
  .label .no { color: var(--stop); }
  .on { opacity: 1; }
  .cue { position: absolute; right: 0; top: calc(100% + 10px); white-space: nowrap; color: var(--ink); transition: opacity 0.3s; }
  .away { opacity: 0; }

  .say { grid-area: 1 / 1; display: grid; justify-items: center; align-content: center; opacity: 0; visibility: hidden; transition: opacity 0.2s, visibility 0s 0.2s; }
  .say.on { opacity: 1; visibility: visible; transition: opacity 0.45s 0.15s; }
  /* By then the envelope has moved down, and the words go up to the seal. */
  .last { align-content: start; padding-top: calc(var(--h) * 0.015); }
  .say p { color: var(--muted); text-wrap: balance; }
  .say .sub { max-width: 47ch; min-height: 3.1em; font-size: clamp(16px, 1.28vw, 20px); color: color-mix(in srgb, var(--ink) 82%, var(--paper)); text-wrap: balance; }
  .say .no { color: var(--stop); }
  .acts { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 12px; margin-top: clamp(14px, 2.4svh, 26px); }
  .say .year { font: 400 calc(var(--h) * 0.2) / 0.95 var(--serif); letter-spacing: -0.045em; color: var(--ink); font-variant-numeric: lining-nums tabular-nums; }
  .say .day { font-size: calc(var(--h) * 0.082); line-height: 1.1; letter-spacing: -0.03em; margin-bottom: 12px; }

  /* As small as the window needs: the words under the open envelope have to stay inside it. */
  .letter { padding: min(clamp(24px, 4.4vw, 64px), var(--h) * 0.058) clamp(22px, 4.6vw, 72px); font: 400 clamp(17px, min(1.9vw, var(--h) * 0.033), 30px) / 1.42 var(--serif); letter-spacing: -0.01em; white-space: pre-wrap; }

  .say .which { display: none; }

  /* A tall window has a tall envelope: no room at its sides, so what they say goes below. */
  @media (max-aspect-ratio: 1) {
    h1 { padding-top: calc(var(--h) * 0.05); font-size: min(12vw, calc(var(--h) * 0.076)); }
    .label { display: none; }
    .say { padding-inline: 22px; }
    .acts { gap: 10px; }
    .acts .btn { min-width: 218px; }
    .say .which { display: block; margin-top: 16px; font-size: 14px; min-height: 3.1em; text-wrap: balance; }
    .say .year { font-size: calc(var(--h) * 0.13); }
    .say .day { font-size: min(9vw, calc(var(--h) * 0.05)); margin-bottom: 6px; }
    .last { padding-top: 0; }
    .last p:last-child { font-size: 15px; line-height: 1.4; }
    .letter { padding-block: 18px; }
  }
  @media (max-width: 860px) { section { margin-top: -64px; } }
  @media (max-aspect-ratio: 1) and (max-height: 700px) { .say .which { display: none; } .letter { padding-block: 12px; font-size: 16px; } }
  @media (max-aspect-ratio: 1) and (min-width: 600px) { h1 { font-size: min(10vw, calc(var(--h) * 0.076)); } }
</style>
