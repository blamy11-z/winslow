<script module lang="ts">
  /** Seen to its end. It is told once per visit: whoever comes back to the top finds the first screen, not the years. */
  let watched = false;
</script>

<script lang="ts">
  // The first screen: five sealed letters held like a hand of cards. Scrolling picks the one in the middle and tells
  // its story: it is written, sealed, waits eighteen years and opens.
  import { flushSync, onMount, untrack } from 'svelte';
  import type { Letter } from '../lib/letters.ts';
  import { longDay, shortDay } from '../lib/format.ts';
  import { glideThrough } from '../lib/glide.ts';
  import Envelope from './Envelope.svelte';

  /** Five letters, the one in the middle with its text. */
  let { letters, text }: { letters: Letter[]; text: string } = $props();

  const MIDDLE = 2;
  const story = $derived(letters[MIDDLE]);
  const titleOf = (i: number) => letters[i]?.everyone?.title ?? '';
  const dayOf = (i: number) => (letters[i] ? shortDay(letters[i].opensAt) : '');
  const firstYear = $derived(story ? new Date(story.sealedAt).getFullYear() : 2026);
  const lastYear = $derived(story ? new Date(story.opensAt).getFullYear() : 2044);
  const steps = $derived([
    { title: 'Write it now.', text: 'Words, a photo, half a minute of your voice, some money. It is locked in your browser before it goes anywhere.' },
    { title: 'Pick the day.', text: `This one is for Emma’s eighteenth birthday${story ? `, ${longDay(story.opensAt)}` : ''}.` },
    { title: 'It stays shut.', text: 'The key is only made on that day. Until then nobody has it: not us, not a court, not you.' },
    { title: 'Then it opens.', text: 'For whoever has the link you gave them. The photo, the voice and the money are inside with the words.' },
  ]);

  /** How much of the story has been told, 0 to 1. It follows the scrolling, but never faster than one can look. */
  let told = $state(0);
  /** Without the story the section is as high as what it shows. */
  let brief = $state(watched);
  let section = $state<HTMLElement>();
  let say = $state<HTMLElement>();
  let fan = $state<HTMLElement>();
  let start = $state(500);
  /** How large the middle envelope is in the hand, against its size in the story. */
  let small = $state(0.86);

  const between = (from: number, to: number) => {
    const part = Math.min(1, Math.max(0, (told - from) / (to - from)));
    return part * part * (3 - 2 * part);
  };
  /** The way back to the first screen: the sheet goes in, the flap comes down, the others return. No years in between. */
  let back = $state(false);
  const leaving = $derived(back ? between(0, 0.5) : between(0, 0.1));
  const moving = $derived(back ? between(0, 0.52) : between(0.01, 0.12));
  const seal = $derived(back ? 1 - between(0.44, 0.52) : 1 - between(0.09, 0.11) + between(0.435, 0.46) - between(0.8, 0.82));
  const flap = $derived(back ? 1 - between(0.5, 0.8) : 1 - between(0.105, 0.17) + between(0.36, 0.43) - between(0.82, 0.88));
  const out = $derived(back ? between(0.74, 1) : between(0.16, 0.23) - between(0.29, 0.36) + between(0.87, 0.95));
  /** While the letters travel they are pictures that slide. At rest they are drawn sharp again. */
  const going = $derived((leaving > 0 && leaving < 1) || (moving > 0 && moving < 1));
  const waiting = $derived(Math.min(1, Math.max(0, (told - 0.52) / 0.22)));
  const year = $derived(firstYear + Math.round((lastYear - firstYear) * waiting));
  const step = $derived(back || told < 0.1 ? -1 : told < 0.285 ? 0 : told < 0.5 ? 1 : told < 0.79 ? 2 : 3);

  function measure() {
    const [side, , middle] = fan?.children ?? [];
    if (side && middle) small = (side as HTMLElement).offsetWidth / (middle as HTMLElement).offsetWidth;
    if (say) start = say.offsetTop + say.offsetHeight + Math.max(26, innerHeight * 0.062);
  }
  onMount(() => {
    measure();
    void document.fonts.ready.then(measure);
    // Without motion, and in a window too low for it, the story is a plain list under the letters.
    const list = matchMedia('(prefers-reduced-motion: reduce), (max-height: 540px)');
    let stop = list.matches ? undefined : tell();
    const change = () => {
      stop?.();
      told = 0;
      stop = list.matches ? undefined : tell();
      measure();
    };
    list.addEventListener('change', change);
    return () => {
      stop?.();
      list.removeEventListener('change', change);
    };
  });

  function tell(): () => void {
    let release = brief ? () => {} : glideThrough(section!, 6);
    let frame = 0;
    let last = performance.now();
    let lastY = scrollY;
    let still = 0;
    /** Jumped over, with the button or the End key. That is not the same as seen. */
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
      // While the stage is pinned it looks the same at the top of the page, and from there the letters come back.
      if (pinned) scrollTo({ top: 0, behavior: 'instant' });
      else scrollBy({ top: (after?.getBoundingClientRect().top ?? 0) - was, behavior: 'instant' });
      requestAnimationFrame(() => requestAnimationFrame(() => (document.documentElement.style.overflowAnchor = '')));
    }

    const follow = (now: number) => {
      // The first frame can carry a time from before the start, on a slow device by a lot.
      const passed = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(follow);
      const { top, height } = section!.getBoundingClientRect();
      const way = brief ? 0 : Math.min(1, Math.max(0, -top / (height - innerHeight)));
      const gone = top + height < 0;
      still = scrollY === lastY ? still + passed : 0;
      const up = scrollY < lastY;
      lastY = scrollY;
      if (!brief) {
        if (gone && told < 0.95) skipped = true;
        else if (told < 0.1) skipped = false;
        if (!gone && !skipped && told > 0.9) watched = true;
        if (watched && up && way < 1) return shorten(true);
        if (watched && gone && still > 0.15) return shorten(false);
      }
      // Out of sight nothing has to be shown, so nothing has to be waited for.
      const next = gone ? way : Math.min(way, told + passed * 0.26);
      if (Math.abs(next - told) > 0.00005) told = Math.max(next, told - passed * (back ? 1.25 : 1.6));
      else if (back) back = false;
    };
    frame = requestAnimationFrame(follow);
    return () => {
      release();
      cancelAnimationFrame(frame);
    };
  }
  $effect(() => {
    if (letters.length) untrack(measure);
  });
</script>

<svelte:window onresize={measure} />

<section bind:this={section} class={{ brief }} style:--start="{start}px">
  <div class="stage">
    <div class="say" bind:this={say} style:--leaving={leaving} inert={leaving > 0.5}>
      <h1>Letters that stay shut <br />until the day you pick.</h1>
      <p>Write to your daughter at eighteen, or to yourself next year. <br />Nobody can open it early, not even you.</p>
      <div class="acts">
        <a class="btn" href="#/write">Write a letter</a>
        <button type="button" class="btn quiet" onclick={() => document.getElementById('minute')?.scrollIntoView({ behavior: 'smooth' })}>Try it for one minute</button>
      </div>
    </div>

    <div class="fan" bind:this={fan}>
      {#each [0, 1, 2, 3, 4] as i (i)}
        <a class={['t', { middle: i === MIDDLE, going }]} style:--i={i - MIDDLE} style:--leaving={leaving} style:--moving={moving} style:--open={1 - flap} style:--held={small + (1 - small) * moving} href={letters[i] && `#/l/${letters[i].id}/${letters[i].everyone?.link}`} aria-label={letters[i] && `${titleOf(i)}, opens ${longDay(letters[i].opensAt)}`} inert={i !== MIDDLE && leaving > 0.5}>
          <span class="in">
            {#if i === MIDDLE}
              <Envelope id={letters[i]?.id ?? 1} title={titleOf(i)} line={dayOf(i)} {flap} {out} {seal}>
                {#snippet sheet()}<span class="letter">{text}</span>{/snippet}
              </Envelope>
            {:else}
              <Envelope id={letters[i]?.id ?? i} title={titleOf(i)} line={dayOf(i)} />
            {/if}
          </span>
        </a>
      {/each}
    </div>

    <ol class="steps">
      {#each steps as one, i (one.title)}
        <li class={{ on: step === i }}>
          {#if i === 2}<span class="year" aria-hidden="true">{year}</span>{/if}
          <h2>{one.title}</h2>
          <p>{one.text}</p>
        </li>
      {/each}
    </ol>
  </div>
</section>

<style>
  section { --card: clamp(260px, 31.6vw, 640px); position: relative; height: 520svh; margin-top: -84px; }
  .stage { position: sticky; top: 0; height: 100svh; min-height: 600px; }
  .brief { height: max(100svh, calc(var(--start) + var(--card) * 0.8 + 60px)); }
  .brief .stage { position: relative; }

  .say { position: relative; z-index: 3; padding: calc(84px + clamp(12px, 4svh, 54px)) var(--gut) 0; text-align: center; opacity: calc(1 - var(--leaving) * 1.4); transform: translateY(calc(var(--leaving) * -90px)); }
  h1 { font-size: clamp(52px, min(6.4vw, 10.4svh), 118px); line-height: 0.98; letter-spacing: -0.048em; }
  .say p { margin-top: clamp(12px, 2.4svh, 24px); font-size: clamp(17px, 1.4vw, 21px); color: var(--muted); }
  .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-top: clamp(16px, 2.8svh, 28px); }

  /* Held: every envelope turns around a point below it. Leaving: they go out the way they lean. */
  .fan { position: absolute; left: 50%; top: 0; }
  .t {
    --w: var(--card);
    position: absolute; left: calc(var(--w) / -2); top: 0; display: block; text-decoration: none; transform-origin: 50% 140%; z-index: calc(5 - max(var(--i), -1 * var(--i)));
    transform: translate(calc(var(--i) * var(--card) * 0.715 + var(--leaving) * var(--i) * 54vw), calc(var(--start) + var(--i) * var(--i) * 15px + var(--leaving) * 24svh)) rotate(calc(var(--i) * (5deg + var(--leaving) * 9deg)));
  }
  .going { will-change: transform; }
  /* The one in the middle is built at the size it has in the story, and shown a little smaller in the hand. */
  .middle {
    --w: min(38vw, 62svh, 700px); transform-origin: 50% 0;
    --at: calc(50svh + 6px - var(--w) / 1.44 * (0.5 - 0.37 * var(--open)));
    transform: translate(calc(var(--moving) * 19vw), calc(var(--start) + var(--moving) * (var(--at) - var(--start)))) scale(var(--held));
  }
  .in { display: block; animation: deal 0.8s var(--ease) calc((var(--i) + 2) * 0.05s) backwards; transition: translate 0.6s var(--ease); }
  @keyframes deal { from { translate: 0 90px; opacity: 0; } }
  .t:not(.middle):is(:hover, :focus-visible) .in { translate: 0 -26px; }
  .letter { display: block; font: 400 calc(var(--w) * 0.0375) / 1.4 var(--hand); white-space: pre-wrap; }

  .steps { list-style: none; padding: 0; }
  li { position: absolute; left: max(var(--gut), calc(50vw - var(--wrap) / 2)); top: 50svh; width: min(38vw, 660px); translate: 0 -50%; transform: translateY(34px); opacity: 0; visibility: hidden; transition: opacity 0.16s, transform 0.16s, visibility 0s 0.16s; }
  .on { opacity: 1; visibility: visible; transform: none; transition: opacity 0.4s 0.2s, transform 0.7s var(--ease) 0.2s; }
  h2 { font-size: clamp(40px, 5.4vw, 98px); }
  li p { margin-top: 22px; max-width: 34ch; font-size: clamp(18px, 1.45vw, 22px); color: var(--muted); }
  .year { display: block; margin: 0 0 18px -0.04em; font-size: clamp(84px, 13vw, 230px); font-weight: 500; line-height: 0.9; letter-spacing: -0.06em; font-variant-numeric: tabular-nums; }
  .year + h2 { font-size: clamp(30px, 3vw, 54px); }

  @media (max-width: 860px) {
    section { --card: min(86vw, 380px); margin-top: -70px; }
    section:not(.brief) { height: 460svh; }
    .say { padding-top: 92px; }
    h1 { font-size: clamp(34px, 10.4vw, 72px); }
    h1 br, .say p br { display: none; }
    .acts { gap: 10px; }
    .acts .btn { flex: 1 1 100%; }
    .t:not(.middle) { transform: translate(calc(var(--i) * var(--card) * 0.42 + var(--leaving) * var(--i) * 60vw), calc(var(--start) + var(--i) * var(--i) * 13px + var(--leaving) * 12svh)) rotate(calc(var(--i) * 5.5deg)); }
    .middle { --w: min(84vw, 42svh); --at: calc(32svh - var(--w) / 1.44 * (0.5 - 0.37 * var(--open))); transform: translate(0, calc(var(--start) + var(--moving) * (var(--at) - var(--start)))) scale(var(--held)); }
    .letter { font-size: calc(var(--w) * 0.044); }
    li { top: auto; bottom: 6svh; width: auto; left: var(--gut); right: var(--gut); translate: none; }
    li p { margin-top: 12px; }
  }
  @media (prefers-reduced-motion: reduce), (max-height: 540px) {
    section, section:not(.brief) { height: auto; }
    .middle { --w: var(--card); }
    .stage { position: relative; height: auto; }
    .fan { height: 0; }
    .steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 40px; padding: calc(var(--card) / 1.44 + 140px) var(--gut) 0; }
    li { position: static; width: auto; translate: none; transform: none; opacity: 1; visibility: visible; }
    h2, .year + h2 { font-size: 30px; }
    .year { display: none; }
  }
</style>
