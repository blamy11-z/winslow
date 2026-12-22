<script lang="ts">
  // Night: why nobody can open a letter early, and why it still opens without us.
  // On top the public clock at work: signatures that exist, and below them the ones that letters wait for.
  import { onMount } from 'svelte';
  import { roundAt, signatureOf, timeOf } from '../lib/clock.ts';
  import { shortDay } from '../lib/format.ts';
  import type { Letter } from '../lib/letters.ts';
  import transcript from '../lib/transcript.json';

  let { waiting }: { waiting: Letter[] } = $props();

  const SHOWN = 4;
  let signed = $state<{ round: number; signature: string }[]>([]);
  let table = $state<HTMLElement>();
  let silent = $state(false);

  onMount(() => {
    let visible = false;
    let busy = false;
    const seen = new IntersectionObserver(([entry]) => (visible = entry!.isIntersecting), { rootMargin: '300px' });
    seen.observe(table!);
    const tick = setInterval(async () => {
      if (!visible || busy || document.hidden) return;
      busy = true;
      // A second of patience, so that the relays have heard about the newest one.
      const newest = roundAt(Date.now() - 4000);
      const missing = Array.from({ length: SHOWN }, (_, back) => newest - back).filter((round) => !signed.some((one) => one.round === round));
      const fresh = await Promise.all(missing.map(async (round) => ({ round, signature: await signatureOf(round).catch(() => '') })));
      const known = [...signed, ...fresh.filter((one) => one.signature)].sort((a, b) => b.round - a.round).slice(0, SHOWN);
      if (known.length) signed = known;
      silent = !known.length;
      busy = false;
    }, 1000);
    return () => {
      clearInterval(tick);
      seen.disconnect();
    };
  });
  const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-US');
</script>

<section>
  <div class="wrap">
    <div class="head">
      <h2>The key doesn’t exist yet.</h2>
      <p>Every three seconds a group of independent organizations signs the number of that moment, in public. Your letter is locked to one of the numbers still to come. Until it is signed, there is nothing to steal, guess or subpoena.</p>
    </div>
    <div class="table" bind:this={table}>
      {#each signed as { round, signature } (round)}
        <div class="row new"><span>{clock(timeOf(round))}</span><span class="num round">{round.toLocaleString('en-US')}</span><code>{signature}</code></div>
      {:else}
        {#each Array.from({ length: SHOWN }) as _, i (i)}<div class="row"><span>{i ? '' : silent ? 'The clock is not answering this browser.' : 'Asking the clock'}</span></div>{/each}
      {/each}
      {#each waiting as letter (letter.id)}
        <a class="row not" href="#/l/{letter.id}/{letter.everyone?.link}"><span>{shortDay(letter.opensAt)}</span><span class="num round">{letter.round.toLocaleString('en-US')}</span><span class="empty"><i></i>{letter.everyone?.title}</span></a>
      {/each}
    </div>
    <p class="small from">Live from <a href="https://docs.drand.love/docs/timelock-encryption/" target="_blank" rel="noreferrer">drand</a>, a network started by 18 organizations, Cloudflare and universities among them. Signing early would take more than half of its machines working together.</p>

    <div class="gone">
      <div>
        <h2>It opens even if we’re gone.</h2>
        <p>There is no server of ours to go down. The sealed letter sits in the history of the Stellar network, and one short script opens it with nothing but the link.</p>
        <p>A signature the clock has given can be left in the contract, so an open letter stays open. Money nobody takes goes back to the writer after a year.</p>
      </div>
      <pre aria-label="What the script prints">{#each transcript as line, i (i)}<span class={{ typed: line.startsWith('$'), letter: line.startsWith('  ') }}>{line || ' '}</span>{/each}</pre>
    </div>
  </div>
</section>

<style>
  section { --edge: clamp(8px, 1vw, 20px); --ground: #221c18; --ink: #f4ecdf; --muted: #b0a596; --line: rgb(244 236 223 / 0.13); --line-strong: rgb(244 236 223 / 0.32); margin: var(--section) var(--edge) 0; padding-block: clamp(70px, 8vw, 130px); border-radius: clamp(26px, 3vw, 48px); background: var(--ground); color: var(--ink); }
  .wrap { max-width: calc(var(--wrap) + 2 * (var(--gut) - var(--edge))); padding-inline: calc(var(--gut) - var(--edge)); }
  p { color: var(--muted); }
  .head { display: grid; grid-template-columns: 7fr 5fr; gap: 24px 64px; align-items: end; margin-bottom: clamp(36px, 4.4vw, 68px); }
  .head p { max-width: 44ch; padding-bottom: 8px; }
  .row { display: grid; grid-template-columns: 11rem 10rem minmax(0, 1fr); gap: 24px; align-items: center; min-height: 58px; border-top: 1px solid var(--line); text-decoration: none; }
  .row:nth-child(4) { border-bottom: 1px solid var(--ink); }
  .row:nth-child(5) { border-top: 0; }
  .round { font-variant-numeric: tabular-nums; }
  code { font: 400 15px/1 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #e2b566; }
  .new { animation: signed 0.9s var(--ease); }
  @keyframes signed { from { opacity: 0; transform: translateY(-14px); } }
  .not { color: var(--muted); }
  .empty { display: flex; align-items: center; gap: 24px; justify-content: space-between; }
  .empty i { flex: 1; height: 0; border-top: 1px dashed var(--line-strong); order: 1; }
  .not:hover { color: var(--ink); }
  .from { margin-top: 26px; max-width: 74ch; }

  .gone { display: grid; grid-template-columns: 6fr 6fr; gap: 48px clamp(40px, 5vw, 90px); align-items: end; margin-top: clamp(90px, 10vw, 170px); }
  .gone p { margin-top: 24px; max-width: 48ch; }
  .gone p + p { margin-top: 14px; }
  pre { padding: clamp(22px, 2.4vw, 38px); border-radius: 22px; background: #15110e; color: var(--muted); font: 400 clamp(13px, 1vw, 16px)/1.75 ui-monospace, 'SF Mono', Menlo, Consolas, monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
  pre span { display: block; }
  .typed { color: var(--ink); margin-bottom: 1em; }
  .letter { color: #e2b566; }

  @media (max-width: 860px) {
    .head, .gone { grid-template-columns: 1fr; }
    .row { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 16px; padding-block: 12px; }
    code, .empty { grid-column: 1 / -1; }
    code { font-size: 13px; }
    .empty i { display: none; }
  }
</style>
