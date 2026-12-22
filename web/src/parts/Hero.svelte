<script lang="ts">
  // The first screen: a letter behind ribbed glass. Scrolling lets the years go by; on the day the glass turns flat.
  import { onMount } from 'svelte';
  import type { Letter } from '../lib/letters.ts';
  import { EMMA } from '../lib/examples.ts';
  import { longDay } from '../lib/format.ts';
  import { Glazier, linesOf, type Words } from '../lib/glass.ts';
  import { glideThrough } from '../lib/glide.ts';

  let { letter, text }: { letter: Letter | undefined; text: string } = $props();

  const from = $derived(letter?.sealedAt ?? Date.now());
  const to = $derived(letter?.opensAt ?? Date.now());

  /** How much of the story has been told, 0 to 1. It follows the scrolling, but never faster than one can look. */
  let told = $state(0);
  let section = $state<HTMLElement>();
  let stage = $state<HTMLElement>();
  let canvas = $state<HTMLCanvasElement>();
  let say = $state<HTMLElement>();
  let plain = $state(false);

  const between = (start: number, end: number) => {
    const part = Math.min(1, Math.max(0, (told - start) / (end - start)));
    return part * part * (3 - 2 * part);
  };
  const leaving = $derived(between(0, 0.1));
  const rising = $derived(between(0.02, 0.15));
  const passed = $derived(between(0.13, 0.68));
  const clear = $derived(between(0.7, 0.94));
  const open = $derived(told > 0.69);
  const day = $derived(longDay(from + (to - from) * passed));

  onMount(() => {
    let glazier: Glazier | null = null;
    let words: Words | null = null;
    let density = 1;
    /** Where the words begin on the first screen and in the story, and how high the stage is. */
    let place = { first: 500, story: 300, height: 900, rib: 30 };

    function build() {
      if (!stage || !say || !canvas) return;
      const { clientWidth: width, clientHeight: height } = stage;
      const small = width <= 860;
      const side = small ? 22 : Math.max(49, (width - 1480) / 2);
      const story = height * (small ? 0.34 : 0.37);
      const setting = { size: Math.min(104, width * (small ? 0.092 : 0.066)), left: side, top: story, width: width - side * 2, leading: 1.18 };
      // As large as it can be with every line on the screen.
      while (setting.size > 18 && linesOf(text, setting).reduce((sum, line) => sum + (line ? 1 : 0.5), 0) * setting.size * setting.leading > height * 0.95 - story) setting.size -= 1;
      place = { first: say.offsetTop + say.offsetHeight + height * 0.075, story, height, rib: small ? 20 : 30 };
      if (!glazier) return;
      if (words) glazier.forget(words);
      density = Math.min(devicePixelRatio || 1, 1.5);
      words = glazier.write(text, EMMA.id, width, height, density, setting);
    }

    glazier = Glazier.on(canvas!);
    plain = !glazier;
    let frame = 0;
    void document.fonts.load('500 40px Gambetta').then(() => document.fonts.ready).then(build);
    const measure = new ResizeObserver(build);
    measure.observe(stage!);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const release = still ? () => {} : glideThrough(section!, 6);

    let last = performance.now();
    const follow = (now: number) => {
      const gone = Math.min(0.05, (now - last) / 1000);
      last = now;
      frame = requestAnimationFrame(follow);
      const { top, bottom, height } = section!.getBoundingClientRect();
      const way = Math.min(1, Math.max(0, -top / Math.max(1, height - innerHeight)));
      // Out of sight nothing has to be shown, so nothing has to be waited for.
      const next = bottom < 0 || still ? way : Math.min(way, told + gone * 0.26);
      if (Math.abs(next - told) > 0.00005) told = Math.max(next, told - gone * 1.6);
      if (!glazier || !words || bottom < 0) return;
      const down = (place.first - place.story) * (1 - rising);
      glazier.draw(words, density, { time: still ? 3 : now / 1000, clear, edge: (place.story + down) / place.height - 0.055, rib: place.rib, shift: -down });
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      measure.disconnect();
      release();
    };
  });
</script>

<section bind:this={section} style:--leaving={leaving}>
  <div class="stage" bind:this={stage}>
    <canvas bind:this={canvas} aria-hidden="true"></canvas>
    {#if plain}<p class="plain" style:filter="blur({(1 - clear) * 14}px)">{text}</p>{/if}

    <div class="say" bind:this={say} inert={leaving > 0.5}>
      <h1>Letters that stay shut <br />until the day you pick.</h1>
      <p>Write to your daughter at eighteen, or to yourself next year. <br />Nobody can open it early, not even you.</p>
      <div class="acts">
        <a class="btn" href="#/write">Write a letter</a>
        <button type="button" class="btn quiet" onclick={() => document.getElementById('minute')?.scrollIntoView({ behavior: 'smooth' })}>Try it for one minute</button>
      </div>
    </div>

    <div class={['day', { on: leaving > 0.6 }]}>
      <h2 class="num">{day}</h2>
      {#if open}
        <p>It opens. Only here, to show you: <a href={letter && `#/l/${letter.id}/${letter.everyone?.link}`}>the real one</a> is sealed until then.</p>
      {:else}
        <p>It stays shut, for a court, for us and for you. The key is only made on the day.</p>
      {/if}
    </div>
    <p class="sr">{text}</p>
  </div>
</section>

<style>
  section { position: relative; height: 440svh; margin-top: -84px; }
  .stage { position: sticky; top: 0; height: 100svh; min-height: 600px; overflow: hidden; }
  canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .plain { position: absolute; inset: 58svh var(--gut) auto; font: 500 6vw/1.18 var(--hand); white-space: pre-wrap; }

  .say, .day { position: relative; z-index: 1; padding: calc(84px + clamp(12px, 4svh, 54px)) var(--gut) 0; text-align: center; }
  .say { opacity: calc(1 - var(--leaving) * 1.5); transform: translateY(calc(var(--leaving) * -90px)); }
  h1, h2 { font-size: clamp(52px, min(6.4vw, 10.4svh), 118px); line-height: 0.98; letter-spacing: -0.048em; }
  p { margin-top: clamp(12px, 2.4svh, 24px); font-size: clamp(17px, 1.4vw, 21px); color: var(--muted); }
  .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-top: clamp(16px, 2.8svh, 28px); }

  .day { position: absolute; inset: 0 0 auto; padding-top: calc(84px + clamp(12px, 5svh, 60px)); opacity: 0; visibility: hidden; transition: opacity 0.4s, visibility 0s 0.4s; }
  .on { opacity: 1; visibility: visible; transition-delay: 0s; }
  .day p { max-width: 58ch; margin-inline: auto; text-wrap: balance; }
  .day a { color: var(--ink); }

  @media (max-width: 860px) {
    section { margin-top: -70px; height: 400svh; }
    .say { padding-top: 92px; }
    .day { padding-top: 92px; }
    h1, h2 { font-size: clamp(34px, 10.4vw, 72px); }
    h1 br, .say p br { display: none; }
    .acts { gap: 10px; }
    .acts .btn { flex: 1 1 100%; }
  }
  @media (prefers-reduced-motion: reduce) { section { height: 220svh; } }
</style>
