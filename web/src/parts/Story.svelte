<script lang="ts">
  // The first screen, and what scrolling it shows: a letter goes into its envelope, waits eighteen years and opens.
  import { onMount } from 'svelte';
  import type { Letter } from '../lib/letters.ts';
  import { longDay } from '../lib/format.ts';
  import { EMMA } from '../lib/paper.ts';
  import Back from './Back.svelte';
  import Front from './Front.svelte';

  /** `around` are the envelopes that lie next to the big one. */
  let { around }: { around: Letter[] } = $props();

  const THIS_YEAR = new Date().getFullYear();
  const birthday = new Date();
  birthday.setFullYear(THIS_YEAR + 18);

  const STEPS = [
    { title: 'Write it now.', text: 'Words, a photo, half a minute of your voice, some money. It is locked in your browser before it goes anywhere.' },
    { title: 'Pick the day.', text: `This one is for Emma’s eighteenth birthday, ${longDay(birthday.getTime())}.` },
    { title: 'It stays shut.', text: 'The key is only made on that day. Until then nobody has it: not us, not a court, not you.' },
    { title: 'Then it opens.', text: 'For whoever has the link you gave them. The photo, the voice and the money are inside with the words.' },
  ];

  /** How much of the way has been scrolled, 0 to 1. */
  let way = $state(0);
  let section = $state<HTMLElement>();
  let say = $state<HTMLElement>();
  let place = $state<HTMLElement>();
  /** Where the top edge of the envelope is on the first screen, right below the words. */
  let start = $state(640);

  const between = (from: number, to: number) => {
    const part = Math.min(1, Math.max(0, (way - from) / (to - from)));
    return part * part * (3 - 2 * part);
  };
  const leaving = $derived(between(0, 0.09));
  const moving = $derived(between(0.005, 0.12));
  const out = $derived(1 - between(0.28, 0.36) + between(0.9, 0.97));
  const flap = $derived(between(0.36, 0.43) - between(0.85, 0.91));
  const seal = $derived(between(0.435, 0.46) - between(0.835, 0.85));
  const turn = $derived(between(0.5, 0.57) - between(0.76, 0.83));
  const year = $derived(THIS_YEAR + Math.round(18 * Math.min(1, Math.max(0, (way - 0.55) / 0.2))));
  const step = $derived(way < 0.1 ? -1 : way < 0.28 ? 0 : way < 0.5 ? 1 : way < 0.8 ? 2 : 3);

  function follow() {
    if (!section) return;
    const { top, height } = section.getBoundingClientRect();
    way = Math.min(1, Math.max(0, -top / (height - innerHeight)));
  }
  function measure() {
    if (!say || !place) return;
    const small = Number(getComputedStyle(place).getPropertyValue('--small'));
    start = say.offsetTop + say.offsetHeight + (place.offsetWidth / 1.42) * small * 0.74 + Math.min(34, innerHeight * 0.03);
    follow();
  }
  onMount(() => {
    measure();
    void document.fonts.ready.then(measure);
  });
</script>

<svelte:window onscroll={follow} onresize={measure} />

<section bind:this={section} style:--leaving={leaving} style:--moving={moving} style:--start="{start}px">
  <div class="stage">
    <div class="around" inert={leaving > 0.4}>
      {#each around.slice(0, 4) as letter (letter.id)}
        <a href="#/l/{letter.id}/{letter.everyone?.link}" aria-label={letter.everyone?.title}><Front id={letter.id} title={letter.everyone?.title ?? ''} opensAt={letter.opensAt} /></a>
      {/each}
    </div>

    <div class="say" bind:this={say} inert={leaving > 0.5}>
      <h1>Letters that stay shut <br />until the day you pick.</h1>
      <p>Write to your daughter at eighteen, or to yourself next year. <br />Nobody can open it early, not even you.</p>
      <div class="acts">
        <a class="btn" href="#/write">Write a letter</a>
        <button type="button" class="btn quiet" onclick={() => document.getElementById('minute')?.scrollIntoView({ behavior: 'smooth' })}>Try it for one minute</button>
      </div>
      <p class="calm">No account, nothing to install. A test network for now.</p>
    </div>

    <div class="place" bind:this={place} style:--open={1 - flap} aria-hidden="true">
      <div class="both" style:--turn="{turn * 180}deg">
        <div class="face">
          <Back id={EMMA} ratio={1.42} {flap} {out} {seal}>
            {#snippet sheet()}<span class="letter"><span>Dear Emma,</span><span>you were born this morning at 6:12, and you have already sneezed twice. Your mother is asleep. I am in the hall with bad coffee, writing to someone I met today.</span></span>{/snippet}
          </Back>
        </div>
        <div class="face far"><Front id={EMMA} ratio={1.42} title="Emma" from="Dad, in the hall" opensAt={birthday.getTime()} /></div>
      </div>
    </div>

    <ol class="steps">
      {#each STEPS as { title, text }, i (title)}
        <li class={{ on: step === i }}>
          {#if i === 2}<span class="year" aria-hidden="true">{year}</span>{/if}
          <h2>{title}</h2>
          <p>{text}</p>
        </li>
      {/each}
    </ol>
  </div>
</section>

<style>
  section { position: relative; height: 460svh; margin-top: -84px; }
  .stage { position: sticky; top: 0; height: 100svh; min-height: 600px; }

  .say { position: relative; z-index: 3; padding: calc(84px + clamp(10px, 3.6svh, 52px)) var(--gut) 0; text-align: center; opacity: calc(1 - var(--leaving)); transform: translateY(calc(var(--leaving) * -90px)); }
  h1 { font-size: clamp(52px, min(6.5vw, 10.6svh), 118px); line-height: 0.99; letter-spacing: -0.048em; }
  .say p { margin-top: clamp(14px, 2.6svh, 26px); font-size: clamp(17px, 1.4vw, 21px); color: var(--muted); }
  .say .calm { margin-top: 14px; font-size: 15px; }
  .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-top: clamp(16px, 3svh, 30px); }

  .place {
    --w: min(38vw, 66svh, 700px); --small: 0.75;
    position: absolute; z-index: 2; left: 0; top: 0; width: var(--w); transform-origin: 50% 0; perspective: 2400px; will-change: transform;
    transform: translate(calc(50vw - 50% + var(--moving) * 19vw), calc(var(--start) + var(--moving) * (50svh + var(--open) * 11svh - var(--w) / 2.84 - var(--start)))) scale(calc(var(--small) + (1 - var(--small)) * var(--moving)));
  }
  .both { position: relative; transform-style: preserve-3d; transform: rotateY(var(--turn)); }
  .face { backface-visibility: hidden; }
  .far { position: absolute; inset: 0; border-radius: 12px; transform: rotateY(180deg); box-shadow: 0 30px 44px -14px rgb(40 24 10 / 0.36); }
  .letter { display: grid; gap: 0.5em; font: 400 calc(var(--w) * 0.0375) / 1.4 var(--hand); }

  .around a { position: absolute; z-index: 1; border-radius: 10px; transition: translate 0.6s var(--ease); box-shadow: 0 22px 40px -18px rgb(40 24 10 / 0.4); }
  .around a:hover { translate: 0 -12px; }
  .around a:nth-child(1) { --w: 23vw; left: -3vw; top: 53svh; transform: translate(calc(var(--leaving) * -34vw), calc(var(--leaving) * 14svh)) rotate(-9deg); }
  .around a:nth-child(2) { --w: 25vw; left: 11vw; top: 80svh; transform: translate(calc(var(--leaving) * -44vw), calc(var(--leaving) * 26svh)) rotate(5deg); }
  .around a:nth-child(3) { --w: 21vw; right: 13vw; top: 81svh; transform: translate(calc(var(--leaving) * 42vw), calc(var(--leaving) * 26svh)) rotate(-6deg); }
  .around a:nth-child(4) { --w: 20vw; right: -2vw; top: 55svh; transform: translate(calc(var(--leaving) * 34vw), calc(var(--leaving) * 12svh)) rotate(8deg); }

  .steps { list-style: none; padding: 0; }
  li { position: absolute; left: var(--gut); top: 50svh; width: min(36vw, 620px); translate: 0 -50%; transform: translateY(34px); opacity: 0; visibility: hidden; transition: opacity 0.45s, transform 0.8s var(--ease), visibility 0s 0.45s; }
  .on { opacity: 1; visibility: visible; transform: none; transition-delay: 0.12s, 0.12s, 0s; }
  h2 { font-size: clamp(40px, 5.4vw, 98px); }
  li p { margin-top: 22px; max-width: 34ch; font-size: clamp(18px, 1.45vw, 22px); color: var(--muted); }
  .year { display: block; margin: 0 0 18px -0.04em; font-size: clamp(84px, 13vw, 230px); font-weight: 500; line-height: 0.9; letter-spacing: -0.06em; font-variant-numeric: tabular-nums; }
  .year + h2 { font-size: clamp(30px, 3vw, 54px); }

  @media (max-width: 860px) {
    section { margin-top: -70px; height: 420svh; }
    .say { padding-top: 92px; }
    h1 { font-size: clamp(34px, 10.4vw, 72px); }
    h1 br, .say p br { display: none; }
    .acts { gap: 10px; }
    .acts .btn { flex: 1 1 100%; }
    .place { --w: min(82vw, 44svh); --small: 0.86; transform: translate(calc(50vw - 50%), calc(var(--start) + var(--moving) * (27svh - var(--start)))) scale(calc(var(--small) + (1 - var(--small)) * var(--moving))); }
    .letter { font-size: calc(var(--w) * 0.045); }
    li { top: auto; bottom: 7svh; width: auto; right: var(--gut); translate: none; }
    li p { margin-top: 12px; }
    .around a:nth-child(1) { --w: 46vw; left: -22vw; top: 72svh; }
    .around a:nth-child(4) { --w: 44vw; right: -20vw; top: 68svh; }
    .around a:nth-child(2), .around a:nth-child(3) { display: none; }
  }
</style>
