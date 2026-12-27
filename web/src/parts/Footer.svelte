<script lang="ts">
  import { board } from '../lib/state.svelte.ts';
  import { count } from '../lib/format.ts';
  import { NETWORK } from '../lib/network.ts';
</script>

<footer>
  <span>{#if board.count}{count(board.count, 'letter')} sealed so far.{/if} Money here is play money: this runs on Stellar’s test network.</span>
  <nav><a class="how" href="#/how" onclick={() => document.getElementById('how')?.scrollIntoView()}>How it works</a><a href="{NETWORK.explorer}/contract/{NETWORK.letters}" target="_blank" rel="noreferrer">The contract</a><a href="https://docs.drand.love/docs/timelock-encryption/" target="_blank" rel="noreferrer">The clock</a></nav>
</footer>

<style>
  footer { display: flex; justify-content: space-between; gap: 14px 40px; padding: 30px var(--gut) 36px; font-size: 15px; color: var(--muted); border-top: 1px solid var(--line); }
  nav { display: flex; gap: 26px; white-space: nowrap; }
  nav a { padding-block: 11px; margin-block: -11px; }
  /* The header has it, where there is room. */
  .how { display: none; }
  @media (max-width: 860px) { footer { flex-direction: column; } .how { display: inline; } }
</style>
