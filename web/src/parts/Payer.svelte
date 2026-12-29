<script lang="ts">
  // Says which wallet is used here, and lets somebody take their own instead. `mine` is said once it is connected.
  import { short } from '../lib/format.ts';
  import { connectOwn, me, own } from '../lib/state.svelte.ts';

  let { ours, mine }: { ours: string; mine: (address: string) => string } = $props();
</script>

<span class="payer">
  {#if me.own && me.address}
    {mine(short(me.address))}
  {:else}
    {ours}{' '}<button type="button" class="link" disabled={own.busy} onclick={() => void connectOwn()}>{own.busy ? 'Waiting for Varial…' : 'Use your own'}</button>
    {#if own.missing}<span class="hint" role="status">Your own is connected through <a href="https://varialwallet.com" target="_blank" rel="noreferrer">Varial</a>, the wallet that used to be Freighter. We did not find it in this browser. It takes the extension, on a computer.</span>{/if}
  {/if}
</span>

<style>
  /* Taller for a finger than it looks, without moving the lines around it. */
  .link { margin-block: -11px; padding-block: 11px; white-space: nowrap; color: var(--ink); }
  .hint { display: block; margin-top: 8px; }
  .hint a { color: var(--ink); }
</style>
