<script lang="ts">
  import { EMMA } from '../lib/examples.ts';
  import { shortDay } from '../lib/format.ts';
  import type { Letter } from '../lib/letters.ts';
  import { REASONS, momentOf } from '../lib/presets.ts';
  import { board, read } from '../lib/state.svelte.ts';
  import Clock from '../parts/Clock.svelte';
  import Hero from '../parts/Hero.svelte';
  import Minute from '../parts/Minute.svelte';
  import Panes from '../parts/Panes.svelte';

  /** Fixed for as long as the page is open: a letter that opens while someone is looking stays where it is. */
  const now = Date.now();
  /** Anyone can seal a letter for everyone, so this page only shows the examples that came with the site. */
  const examples = $derived(board.letters.filter((letter) => letter.from === board.letters.at(-1)?.from));
  const emma = $derived(examples.find((letter) => letter.id === EMMA.id && letter.opensAt > now));
  const waiting = $derived(examples.filter((letter) => letter.opensAt > now && letter !== emma).sort((a, b) => a.opensAt - b.opensAt));
  const opened = $derived(examples.filter((letter) => letter.opensAt <= now).sort((a, b) => a.opensAt - b.opensAt));
  $effect(() => {
    for (const letter of opened.slice(0, 3)) read.open(letter);
  });

  /** Sealed and open ones side by side, so that one sees the difference: S O S O S S O. */
  const wall = $derived.by(() => {
    const spread = [0, 0.34, 0.67, 1].map((part) => waiting[Math.round(part * (waiting.length - 1))]);
    const [a, b, c, d] = spread;
    const all = [a, opened[0], b, opened[1], c, d, opened[2]].filter((letter): letter is Letter => letter !== undefined);
    return [...new Set(all)].map((letter) => ({ id: letter.id, link: letter.everyone!.link, title: letter.everyone!.title, opensAt: letter.opensAt, everyone: true }));
  });
</script>

<main>
  <Hero letter={emma} text={EMMA.text} />

  <section class="wrap">
    <div class="head">
      <h2>These wait in public. Yours can wait in private.</h2>
      <p class="muted">Everyone can read these letters once their day comes, and three have had theirs. A private one opens only for the person you give the link to. We made these up as examples, and we cannot open them early either. <a href="#/everyone">See all open letters</a></p>
    </div>
    <Panes items={wall} />
  </section>

  <Minute />

  <Clock waiting={[...new Set([waiting[0], emma, waiting.at(-1)])].filter((letter) => letter !== undefined)} />

  <section class="wrap fact">
    <p>Over <b>20 million letters</b> to the future have gone through one website. Its terms ask people to leave out sensitive personal information. <b>Here there is nobody who could look.</b></p>
    <p class="small muted">The number is from <a href="https://www.futureme.org/" target="_blank" rel="noreferrer">FutureMe’s home page</a>, the request from <a href="https://memories.net/terms-and-conditions" target="_blank" rel="noreferrer">its terms</a>, section 12.1. Both read on December 22, 2026.</p>
  </section>

  <section class="wrap reasons">
    <h2>Who is yours for?</h2>
    <ul>
      {#each REASONS as reason (reason.key)}
        <li><a href="#/write/{reason.key}"><span>{reason.words}</span><small class="num">{shortDay(momentOf(reason, now))}</small></a></li>
      {/each}
    </ul>
  </section>

  <section class="wrap">
    <h2>What it can’t do.</h2>
    <dl>
      <div><dt>Find a link you lost.</dt><dd>The link is half of the key and we never see it. Keep it in two places. Without it nobody opens the letter, and that includes us.</dd></div>
      <div><dt>Outlive its clock.</dt><dd>If the organizations behind the clock all quit before your day, the letter stays shut. If most of them conspired, they could open it early.</dd></div>
      <div><dt>Knock on the door.</dt><dd>No email goes out on the day. You hand over the link yourself: on a printed card, in a calendar, in a safe with the other papers.</dd></div>
      <div><dt>Keep anything real yet.</dt><dd>This is Stellar’s test network. The money is play money, and the whole network is wiped a few times a year. Nobody outside has audited the contract.</dd></div>
    </dl>
  </section>

  <section class="end">
    <h2>Write the one you would want to find.</h2>
    <div class="acts">
      <a class="btn" href="#/write">Write a letter</a>
      <a class="btn quiet" href="#/everyone">Read the open ones</a>
    </div>
  </section>
</main>

<style>
  section { padding-top: var(--section); }

  .head { display: grid; grid-template-columns: 7fr 5fr; gap: 24px 64px; align-items: end; margin-bottom: clamp(44px, 5vw, 80px); }
  .head p { max-width: 46ch; padding-bottom: 8px; }
  .head a { color: var(--ink); }

  .fact p:first-child { max-width: 1240px; font-size: clamp(30px, 4.3vw, 72px); line-height: 1.08; letter-spacing: -0.038em; font-weight: 500; color: color-mix(in srgb, var(--ink) 54%, var(--ground)); text-wrap: balance; }
  .fact b { color: var(--ink); }
  .fact .small { margin-top: 34px; max-width: 62ch; }

  .reasons h2 { font-size: 22px; line-height: 1.25; letter-spacing: -0.02em; color: var(--muted); font-weight: 400; }
  ul { list-style: none; padding: 0; margin-top: 22px; }
  li a { display: flex; justify-content: space-between; align-items: baseline; gap: 30px; padding-block: 0.16em; border-top: 1px solid var(--line); font-size: clamp(34px, 5.4vw, 92px); font-weight: 500; line-height: 1.06; letter-spacing: -0.044em; text-decoration: none; transition: color 0.3s; }
  li span { transition: transform 0.6s var(--ease); }
  li small { font-size: 18px; font-weight: 400; letter-spacing: 0; color: var(--muted); }
  ul:is(:hover, :focus-within) a:not(:hover, :focus) { color: color-mix(in srgb, var(--ink) 34%, var(--ground)); }
  li a:is(:hover, :focus) span { transform: translateX(14px); }

  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 0 clamp(40px, 6vw, 100px); margin-top: clamp(36px, 4vw, 64px); }
  dl > div { padding-block: 28px 34px; border-top: 1px solid var(--line-strong); }
  dt { font-size: clamp(23px, 1.9vw, 30px); font-weight: 500; line-height: 1.2; letter-spacing: -0.026em; }
  dd { margin: 12px 0 0; max-width: 48ch; color: var(--muted); }

  .end { display: grid; justify-items: center; text-align: center; padding-inline: var(--gut); padding-block: calc(var(--section) * 1.3) calc(var(--section) * 1.2); }
  .end h2 { font-size: clamp(42px, 6.4vw, 108px); max-width: 15ch; }
  .acts { display: flex; justify-content: center; flex-wrap: wrap; gap: 14px; margin-top: 36px; }

  @media (max-width: 860px) {
    .head, dl { grid-template-columns: 1fr; }
    li a { font-size: 10vw; }
    li small { display: none; }
    .end .btn { flex: 1 1 100%; }
  }
</style>
