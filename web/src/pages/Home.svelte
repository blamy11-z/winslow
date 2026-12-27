<script lang="ts">
  import { EMMA } from '../lib/examples.ts';
  import { route } from '../lib/router.svelte.ts';
  import { board } from '../lib/state.svelte.ts';
  import Alone from '../parts/Alone.svelte';
  import Blank from '../parts/Blank.svelte';
  import Drawer from '../parts/Drawer.svelte';
  import Hero from '../parts/Hero.svelte';
  import Keys from '../parts/Keys.svelte';
  import Minute from '../parts/Minute.svelte';
  import Opened from '../parts/Opened.svelte';

  /** Fixed for as long as the page is open: a letter that opens while someone is looking stays where it is. */
  const now = Date.now();
  /** Anyone can seal a letter for everyone, so this page only shows the examples that came with the site. */
  const examples = $derived(board.letters.filter((letter) => letter.from === board.letters.at(-1)?.from));
  const waiting = $derived(examples.filter((letter) => letter.opensAt > now).sort((a, b) => a.opensAt - b.opensAt));
  const opened = $derived(examples.filter((letter) => letter.opensAt <= now).sort((a, b) => b.opensAt - a.opensAt));
  const emma = $derived(examples.find((letter) => letter.id === EMMA.id));

  /** From the nearest days to the furthest ones, evenly picked. */
  const SHOWN = 11;
  const some = $derived(waiting.length <= SHOWN ? waiting : Array.from({ length: SHOWN }, (_, i) => waiting[Math.round((i * (waiting.length - 1)) / (SHOWN - 1))]!));

  $effect(() => {
    const there = ['how', 'minute'].includes(route.page) && document.getElementById(route.page);
    if (!there) return;
    const land = () => there.scrollIntoView({ behavior: 'instant' });
    land();
    // What stands above still grows: envelopes measure themselves, letters arrive. Until a hand scrolls, it stays in place.
    const watch = new ResizeObserver(land);
    watch.observe(there.parentElement!);
    const stop = () => watch.disconnect();
    const hands = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    for (const hand of hands) addEventListener(hand, stop, { once: true, passive: true });
    const timer = setTimeout(stop, 5000);
    return () => {
      stop();
      clearTimeout(timer);
      for (const hand of hands) removeEventListener(hand, stop);
    };
  });
</script>

<main>
  <Hero letter={emma} text={EMMA.text} />
  <Minute />
  <Keys letter={emma} />

  <section class="wrap">
    <div class="head">
      <h2>These wait in public. Yours can wait in private.</h2>
      <p class="muted">Everyone can read these letters once their day comes. A private one opens only for the person you give the link to. We wrote these as examples, and even we cannot open the envelopes early. <a href="#/everyone">See all open letters</a></p>
    </div>
    <Drawer letters={some} />
    {#if opened.length >= 3}
      <h3>And these have had their day.</h3>
      <Opened letters={opened.slice(0, 3)} />
    {/if}
  </section>

  <section class="wrap fact">
    <p>Over <b>20 million letters</b> to the future have gone through one website. Its terms ask people to leave out sensitive personal information. <b>Here there is nobody who could look.</b></p>
    <p class="small muted">The number is from <a href="https://www.futureme.org/" target="_blank" rel="noreferrer">FutureMe’s home page</a>, the request from <a href="https://memories.net/terms-and-conditions" target="_blank" rel="noreferrer">its terms</a>, section 12.1. Both read on December 22, 2026.</p>
  </section>

  <Alone />

  <section class="wrap">
    <h2>What it can’t do.</h2>
    <dl>
      <div><dt>Find a link you lost.</dt><dd>The link is half of the key and we never see it. Keep it in two places. Without it nobody opens the letter, and that includes us.</dd></div>
      <div><dt>Outlive its clock.</dt><dd>If the organizations behind the clock all quit before your day, the letter stays shut. If the people who run more than half of its machines conspired, they could open it early.</dd></div>
      <div><dt>Knock on the door.</dt><dd>No email goes out on the day. You hand over the link yourself: on a printed card, in a calendar, in a safe with the other papers.</dd></div>
      <div><dt>Keep anything real yet.</dt><dd>This is Stellar’s test network. The money is play money, and the whole network is wiped a few times a year. Nobody outside has audited the contract.</dd></div>
    </dl>
  </section>

  <Blank />
</main>

<style>
  section { padding-top: var(--section); }

  .head { display: grid; grid-template-columns: 7fr 5fr; gap: 24px 64px; align-items: end; margin-bottom: clamp(44px, 5vw, 80px); }
  .head p { max-width: 46ch; padding-bottom: 8px; }
  .head a { color: var(--ink); }
  h3 { margin: clamp(56px, 6vw, 96px) 0 28px; font-size: clamp(26px, 2.4vw, 36px); }

  .fact p:first-child { max-width: 1240px; font: 400 clamp(30px, 4.1vw, 66px) / 1.14 var(--serif); letter-spacing: -0.032em; color: color-mix(in srgb, var(--ink) 52%, var(--ground)); text-wrap: balance; }
  .fact b { color: var(--ink); font-weight: 400; }
  .fact .small { margin-top: 34px; max-width: 62ch; }

  dl { margin-top: clamp(32px, 4vw, 60px); }
  dl > div { display: grid; grid-template-columns: 5fr 7fr; gap: 10px 64px; align-items: baseline; padding-block: clamp(20px, 2vw, 30px); border-top: 1px solid var(--line); }
  dt { font: 400 clamp(23px, 2vw, 30px) / 1.2 var(--serif); letter-spacing: -0.02em; }
  dd { margin: 0; max-width: 60ch; color: var(--muted); }

  @media (max-width: 860px) {
    .head, dl > div { grid-template-columns: 1fr; }
  }
</style>
