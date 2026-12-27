<script lang="ts">
  // What the script prints that opens a letter without this site. `transcript.json` is its real output.
  import transcript from '../lib/transcript.json';
</script>

<section class="wrap">
  <div>
    <h2>It opens even if we’re gone.</h2>
    <p>There is no server of ours to go down. The sealed letter sits in the history of the Stellar network, and one short script opens it with nothing but the link.</p>
    <p>A signature the clock has given can be left in the contract, so an open letter stays open. Money nobody takes goes back to the writer after a year.</p>
  </div>
  <pre aria-label="What the script prints">{#each transcript as line, i (i)}<span class={{ typed: line.startsWith('$'), letter: line.startsWith('  ') }}>{line || ' '}</span>{/each}</pre>
</section>

<style>
  section { display: grid; grid-template-columns: 5fr 7fr; gap: 48px clamp(40px, 6vw, 100px); align-items: center; padding-top: var(--section); }
  p { margin-top: 24px; max-width: 48ch; color: var(--muted); }
  p + p { margin-top: 14px; }
  pre { padding: clamp(22px, 2.4vw, 40px); border-radius: 8px; background: linear-gradient(168deg, #211c18, #15110f 60%); box-shadow: inset 0 0 0 1px var(--line), inset 0 1px 0 rgb(241 232 217 / 0.09), 0 40px 70px -40px #000; color: var(--muted); font: 400 clamp(13px, 1vw, 15.5px) / 1.75 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; }
  span { display: block; }
  .typed { color: var(--ink); margin-bottom: 1em; }
  .letter { color: var(--cream); font: 400 clamp(16px, 1.25vw, 19px) / 1.6 var(--serif); }
  @media (max-width: 860px) { section { grid-template-columns: minmax(0, 1fr); } }
</style>
