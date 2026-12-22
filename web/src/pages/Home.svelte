<script lang="ts">
  import type { Letter } from '../lib/letters.ts';
  import { EMMA, stockOf } from '../lib/paper.ts';
  import { REASONS, momentOf } from '../lib/presets.ts';
  import { board, time } from '../lib/state.svelte.ts';
  import Back from '../parts/Back.svelte';
  import Clock from '../parts/Clock.svelte';
  import Front from '../parts/Front.svelte';
  import Minute from '../parts/Minute.svelte';
  import Sheets from '../parts/Sheets.svelte';
  import Shelf from '../parts/Shelf.svelte';
  import Story from '../parts/Story.svelte';

  /** Fixed for as long as the page is open: a letter that opens while someone is looking stays where it is. */
  const now = Date.now();
  /** Anyone can seal a letter for everyone, so this page only shows the examples that came with the site. */
  const examples = $derived(board.letters.filter((letter) => letter.from === board.letters.at(-1)?.from));
  const waiting = $derived(examples.filter((letter) => letter.opensAt > now).sort((a, b) => a.opensAt - b.opensAt));
  const opened = $derived(examples.filter((letter) => letter.opensAt <= time.now).sort((a, b) => a.opensAt - b.opensAt));

  /** Four envelopes of different paper, from next week to decades away, to lie around the big one. */
  const around = $derived.by(() => {
    const picked: Letter[] = [];
    const used = new Set([stockOf(EMMA).paper]);
    for (let i = 0; i < 4; i++) {
      const from = Math.round((i * (waiting.length - 1)) / 3);
      const next = [...waiting.slice(from), ...waiting.slice(0, from).reverse()].find((letter) => !used.has(stockOf(letter.id).paper));
      if (!next) break;
      used.add(stockOf(next.id).paper);
      picked.push(next);
    }
    return picked;
  });
  const shelf = $derived(waiting.slice(0, 9).map((letter) => ({ id: letter.id, link: letter.everyone!.link, title: letter.everyone!.title, opensAt: letter.opensAt })));

  let hovered = $state(0);
</script>

<main>
  <Story {around} />

  <section class="wrap fact">
    <p>Over <b>20 million letters</b> to the future have gone through one website. Its terms ask people to leave out anything sensitive. <b>Here there is nobody who could look.</b></p>
    <p class="small muted">The number is from <a href="https://www.futureme.org/" target="_blank" rel="noreferrer">FutureMe’s home page</a>, the request from <a href="https://memories.net/terms-and-conditions" target="_blank" rel="noreferrer">its terms</a>, section 12.1. Both read on December 22, 2026.</p>
  </section>

  <section class="wrap">
    <div class="head">
      <h2>These are waiting in public.</h2>
      <p class="muted">Most letters are private and open only for the person with the link. These are for everyone, each on its day. We made them up as examples, and we cannot open them early either.</p>
    </div>
    <div class="shelf"><Shelf letters={shelf} /></div>
    <p class="more"><a href="#/everyone">All open letters</a></p>
  </section>

  <Minute />

  {#if opened.length >= 3}
    <section class="wrap">
      <h2 class="lead">And these have had their day.</h2>
      <Sheets letters={opened.slice(0, 3)} />
    </section>
  {/if}

  <Clock waiting={around.slice(0, 3)} />

  <section class="wrap reasons">
    <div>
      <h2>Who is yours for?</h2>
      <ul>
        {#each REASONS as reason, i (reason.key)}
          <li><a href="#/write/{reason.key}" onpointerenter={() => (hovered = i)} onfocus={() => (hovered = i)}>{reason.words}</a></li>
        {/each}
      </ul>
    </div>
    <div class="pick" aria-hidden="true">
      {#each REASONS as reason, i (reason.key)}
        <div class={['choice', { on: hovered === i }]}><Front id={[3, 8, 4, 0, 5][i]!} ratio={1.42} title={reason.words} from="You, today" opensAt={momentOf(reason, now)} /></div>
      {/each}
    </div>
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
    <div class="last" aria-hidden="true">
      <Back id={3} ratio={1.42} flap={0} out={1} seal={0}>{#snippet sheet()}<span class="dear">Dear <i></i></span>{/snippet}</Back>
    </div>
    <h2>Write the one you would want to find.</h2>
    <div class="acts">
      <a class="btn" href="#/write">Write a letter</a>
      <a class="btn quiet" href="#/everyone">Read the open ones</a>
    </div>
  </section>
</main>

<style>
  section { padding-top: var(--section); }

  .fact { padding-top: calc(var(--section) * 0.6); }
  .fact p:first-child { max-width: 1240px; font-size: clamp(30px, 4.3vw, 72px); line-height: 1.08; letter-spacing: -0.038em; font-weight: 500; color: color-mix(in srgb, var(--ink) 46%, var(--ground)); text-wrap: balance; }
  .fact b { color: var(--ink); }
  .fact .small { margin-top: 34px; max-width: 62ch; }

  .head { display: grid; grid-template-columns: 7fr 5fr; gap: 24px 64px; align-items: end; margin-bottom: clamp(36px, 4vw, 64px); }
  .head p { max-width: 46ch; padding-bottom: 8px; }
  .more { margin-top: 34px; }
  .lead { margin-bottom: clamp(44px, 5vw, 80px); }

  .reasons { display: grid; grid-template-columns: 7fr 5fr; gap: 64px; align-items: center; }
  .reasons h2 { font-size: 22px; line-height: 1.25; letter-spacing: -0.02em; color: var(--muted); font-weight: 400; }
  ul { list-style: none; padding: 0; margin-top: 22px; }
  li a { display: block; padding-block: 0.13em; font-size: clamp(34px, 5vw, 84px); font-weight: 500; line-height: 1.06; letter-spacing: -0.044em; text-decoration: none; transition: color 0.3s, transform 0.6s var(--ease); }
  ul:is(:hover, :focus-within) a:not(:hover, :focus) { color: color-mix(in srgb, var(--ink) 34%, var(--ground)); }
  li a:is(:hover, :focus) { transform: translateX(12px); }
  .pick { --w: min(36vw, 580px); position: relative; justify-self: end; width: var(--w); height: calc(var(--w) / 1.42); }
  .choice { position: absolute; inset: 0; border-radius: 12px; box-shadow: 0 26px 50px -22px rgb(20 16 10 / 0.5); transform: rotate(9deg) translateY(36px); opacity: 0; transition: transform 0.7s var(--ease), opacity 0.35s; }
  .choice.on { transform: rotate(3deg); opacity: 1; }

  dl { display: grid; grid-template-columns: 1fr 1fr; gap: 0 clamp(40px, 6vw, 100px); margin-top: clamp(36px, 4vw, 64px); }
  dl > div { padding-block: 28px 34px; border-top: 1px solid var(--line-strong); }
  dt { font-size: clamp(23px, 1.9vw, 30px); font-weight: 500; line-height: 1.2; letter-spacing: -0.026em; }
  dd { margin: 12px 0 0; max-width: 48ch; color: var(--muted); }

  .end { display: grid; justify-items: center; text-align: center; padding-inline: var(--gut); padding-bottom: var(--section); }
  .last { --w: clamp(230px, 25vw, 400px); text-align: left; margin: calc(var(--w) * 0.55) 0 clamp(40px, 4.4vw, 70px); }
  .dear { font: 400 calc(var(--w) * 0.075) / 1 var(--hand); color: #2a211b; }
  .dear i { display: inline-block; width: 2px; height: 0.95em; vertical-align: -0.15em; background: currentColor; animation: blink 1.1s steps(1) infinite; }
  @keyframes blink { 50% { opacity: 0; } }
  .end h2 { font-size: clamp(42px, 6.4vw, 108px); max-width: 15ch; }
  .acts { display: flex; justify-content: center; flex-wrap: wrap; gap: 14px; margin-top: 36px; }

  @media (max-width: 860px) {
    .head, .reasons, dl { grid-template-columns: 1fr; }
    li a { font-size: 10vw; }
    .pick { display: none; }
    .shelf :global(a:nth-child(n + 6)) { display: none; }
    .end .btn { flex: 1 1 100%; }
  }
</style>
