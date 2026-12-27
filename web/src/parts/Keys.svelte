<script lang="ts">
  // Why nobody can open a letter early: its key has not been made. The public clock at work, a new key every three
  // seconds. Each one is cut from the real signature of its moment, and to the right of "now" there are only blanks.
  import { onMount } from 'svelte';
  import { roundAt, signatureOf, timeOf } from '../lib/clock.ts';
  import { left, longDay, shortDay } from '../lib/format.ts';
  import type { Letter } from '../lib/letters.ts';
  import { time } from '../lib/state.svelte.ts';

  let { letter }: { letter: Letter | undefined } = $props();

  const PERIOD = 3000;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let box = $state<HTMLElement>();
  let strip = $state<HTMLElement>();
  let width = $state(1200);
  const gap = $derived(width < 700 ? 84 : 124);
  /** Where "now" is, from the left. Emma's blank has the right side for itself. */
  const here = $derived(width * (width < 700 ? 0.46 : width < 1200 ? 0.44 : 0.52));
  const before = $derived(Math.ceil(here / gap) + 1);
  const after = $derived(width < 700 ? 1 : 2);

  const first = roundAt(Date.now()) - 1;
  let newest = $state(first);
  let made = $state<Record<number, string>>({});
  let silent = $state(false);
  const rounds = $derived(Array.from({ length: before + after + 1 }, (_, i) => newest - before + 1 + i));

  /**
   * A house key as an outline, 40 wide and 150 high. The first bytes of the signature say how deep its notches are, so
   * no two are alike. Without a signature it is a blank: straight, and it fits nothing.
   */
  function shapeOf(signature = ''): string {
    let edge = '';
    for (let i = 0; i < 8; i++) {
      const x = 28 - (signature ? 1 + (parseInt(signature.slice(i * 2, i * 2 + 2), 16) / 255) * 7.5 : 0);
      const y = 63 + i * 9;
      edge += `L${x} ${y + 3}L${x} ${y + 6.4}`;
    }
    return `M20 3C30 3 37 10 37 20C37 30 31.500 34 30 41V52H28V60${edge}L28 138L19 147L13 140V52H10V41C8.500 34 3 30 3 20C3 10 10 3 20 3ZM20 9.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11Z`;
  }
  const BLANK = shapeOf();

  onMount(() => {
    let visible = false;
    let busy = false;
    let frame = 0;
    const size = new ResizeObserver(() => (width = box!.clientWidth));
    size.observe(box!);
    const place = () => {
      if (!strip) return;
      const now = still ? timeOf(newest) : Date.now();
      strip.style.transform = `translate3d(${here - ((now - timeOf(first)) / PERIOD) * gap}px,0,0)`;
    };
    const move = () => {
      frame = requestAnimationFrame(move);
      if (visible) place();
    };
    const seen = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting), { rootMargin: '200px' });
    seen.observe(box!);
    frame = requestAnimationFrame(move);
    const tick = setInterval(async () => {
      newest = roundAt(Date.now()) - 1;
      place();
      if (!visible || busy || document.hidden) return;
      busy = true;
      const missing = Array.from({ length: before }, (_, back) => newest - back).filter((round) => !made[round]);
      const fresh = await Promise.all(missing.map(async (round) => [round, await signatureOf(round).catch(() => '')] as const));
      for (const [round, signature] of fresh) if (signature) made[round] = signature;
      for (const old of Object.keys(made)) if (Number(old) < newest - 60) delete made[Number(old)];
      silent = !Object.keys(made).length;
      busy = false;
    }, 400);
    return () => {
      clearInterval(tick);
      cancelAnimationFrame(frame);
      seen.disconnect();
      size.disconnect();
    };
  });
  const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-US').replace(/\s[AP]M$/, '');
  const wait = $derived(letter ? left(time.now, letter.opensAt) : null);
</script>

<section id="how">
  <div class="wrap head">
    <h2>The key doesn’t exist yet.</h2>
    <p>Every three seconds a group of independent organizations signs the number of that moment, in public. That signature is a key. Your letter is locked to one of the numbers still to come, so until its day there is nothing to steal, guess or subpoena.</p>
  </div>

  <div class="ribbon" bind:this={box} style:--here="{here}px" style:--gap="{gap}px">
    <div class="window"><div class="strip" bind:this={strip}>
      {#each rounds as round (round)}
        <div class={['key', { made: made[round] }]} style:left="{(round - first) * gap}px">
          <span class="num">{clock(timeOf(round))}</span>
          <svg viewBox="0 0 40 150" aria-hidden="true"><path class="blank" d={BLANK} />{#if made[round]}<g class="cut"><path fill-rule="evenodd" d={shapeOf(made[round])} /><path class="groove" d="M16.500 58V139" /></g>{/if}</svg>
          <span class="num id">{round.toLocaleString('en-US')}</span>
        </div>
      {/each}
    </div></div>
    <div class="now" aria-hidden="true"><span>now</span></div>
    {#if letter && wait}
      <a class="far" href="#/l/{letter.id}/{letter.everyone?.link}">
        <span class="until">{wait.big}{wait.rest ? ` and ${wait.rest}` : ''}<i></i></span>
        <span class="emma">
          <span>{width < 1000 ? shortDay(letter.opensAt) : longDay(letter.opensAt)}</span>
          <svg viewBox="0 0 40 150" aria-hidden="true"><path class="blank" d={BLANK} /></svg>
          <span class="num id">{letter.round.toLocaleString('en-US')}</span>
          <b>Emma’s</b>
        </span>
      </a>
    {/if}
  </div>
  <div class="wrap from small muted"><p>{silent ? 'The clock is not answering this browser right now. ' : ''}Live from <a href="https://docs.drand.love/docs/timelock-encryption/" target="_blank" rel="noreferrer">drand</a>, a network started by 18 organizations, Cloudflare and universities among them. The notches of each key are drawn from its real signature. Signing early would take more than half of the network’s machines working together.</p></div>
</section>

<style>
  section { padding-top: var(--section); }
  .head { display: grid; grid-template-columns: 6fr 5fr; gap: 24px 64px; align-items: end; }
  .head p { max-width: 50ch; padding-bottom: 8px; color: var(--muted); }

  .ribbon { position: relative; height: 330px; margin-top: clamp(40px, 5vw, 72px); overflow: hidden; }
  /* Fades out on both sides: to the left because it is long ago, to the right because the rest is years away. */
  .window { position: absolute; inset: 0 auto 0 0; width: calc(var(--here) + var(--gap) * 2.3); overflow: hidden; mask-image: linear-gradient(90deg, transparent, #000 34%, #000 calc(100% - var(--gap) * 1.3), transparent); }
  .strip { position: absolute; inset: 0; will-change: transform; }
  .key, .emma { position: absolute; top: 34px; width: var(--gap); margin-left: calc(var(--gap) / -2); display: grid; justify-items: center; gap: 16px; text-align: center; font-size: 14px; color: var(--muted); }
  svg { width: 54px; height: 202px; overflow: visible; }
  .blank { fill: none; stroke: var(--line-strong); stroke-width: 0.9; stroke-dasharray: 2.4 2.4; }
  .made .blank { opacity: 0; transition: opacity 0.4s; }
  .groove { fill: none; stroke: var(--ground); stroke-width: 1; opacity: 0.55; }
  .cut { fill: var(--cream); animation: cut 0.8s var(--ease); }
  @keyframes cut { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
  .made { color: var(--ink); }
  .id { font-size: 13px; }

  .now { position: absolute; z-index: 1; left: var(--here); top: 0; bottom: 0; width: 1px; background: linear-gradient(transparent 26px, var(--ink) 26px, var(--ink) 30px, transparent 30px); pointer-events: none; }
  .now span { position: absolute; top: 0; left: 0; translate: -50% 0; font-size: 14px; font-weight: 600; color: var(--ink); }

  .far { --edge: max(var(--gut), (100vw - var(--wrap)) / 2); position: absolute; right: 0; top: 0; bottom: 0; width: calc(100% - var(--here) - var(--gap) * 1.8); text-decoration: none; }
  .until { position: absolute; left: 20%; right: calc(var(--edge) + 150px); text-wrap: balance; top: 116px; display: grid; gap: 14px; font-size: 15px; color: var(--muted); text-align: center; }
  .until i { height: 0; border-top: 1px dashed var(--line-strong); }
  .emma { margin: 0; right: var(--edge); width: 150px; }
  .emma .blank { stroke: var(--wax); stroke-width: 1.1; }
  .emma b { margin-top: -12px; color: var(--ink); font-weight: 500; }
  .far:hover b { text-decoration: underline; text-underline-offset: 0.3em; }
  .from { margin-top: 34px; }
  .from p { max-width: 84ch; }

  @media (max-width: 1200px) { .until { left: 0; } }
  @media (max-width: 860px) {
    .head { grid-template-columns: 1fr; }
    .window { width: calc(var(--here) + var(--gap) * 0.9); mask-image: linear-gradient(90deg, transparent, #000 34%, #000 calc(100% - var(--gap) * 0.55), transparent); }
    .until { display: none; }
    .emma { width: 124px; right: 8px; }
    .key { font-size: 13px; }
    .id { font-size: 12px; }
  }
</style>
