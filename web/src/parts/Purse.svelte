<script lang="ts">
  // The money of whoever sits here: how much there is, whose wallet it is in, and how to fill it or change it.
  import { short, usd } from '../lib/format.ts';
  import { act, filled, joinOwn, leaveOwn, me, own, refreshMe } from '../lib/state.svelte.ts';
  import { topUp } from '../lib/letters.ts';

  let hint = $state<HTMLElement>();
  let working = $state('');
  async function run(name: string, step: () => Promise<{ hash: string } | void>, done: string) {
    working = name;
    await act(step, done);
    await refreshMe();
    working = '';
  }
</script>

<section>
  <div class="sum">
    {#if me.address}
      <p class="big num">{me.balance === null ? '…' : usd(me.balance)}</p>
      <p class="muted">{me.own ? `of play money in your wallet, ${short(me.address)}` : 'of play money in the test wallet of this browser. It fills up by itself when a letter needs more.'}</p>
    {:else}
      <p class="big">No wallet yet.</p>
      <p class="muted">One is made here by itself when you seal your first letter.</p>
    {/if}
  </div>
  <div class="how">
    {#if me.own}
      <p>Varial signs the letters you seal and the money you put in, and it asks you every time. What you take out of a letter goes into it. Fees are paid in test XLM, which a new wallet gets for free.</p>
      <div class="acts">
        <button type="button" class="btn" disabled={Boolean(working)} onclick={() => run('fill', topUp, filled())}>{working === 'fill' ? 'Adding it…' : 'Add $500'}</button>
        <button type="button" class="btn quiet" disabled={Boolean(working)} onclick={() => run('show', async () => (await import('../lib/varial.ts')).showDollars(), 'Varial lists your play money as TESTUSD now.')}>{working === 'show' ? 'Waiting for Varial…' : 'Show it in Varial'}</button>
        <button type="button" class="link" disabled={Boolean(working)} onclick={leaveOwn}>Disconnect</button>
      </div>
    {:else}
      <p>You can use your own wallet instead. Your letters are then signed by your address, and money goes from it and to it. We only learn the address.</p>
      <div class="acts"><button type="button" class="btn" disabled={own.busy} onclick={() => void joinOwn(() => hint)}>{own.busy ? 'Waiting for Varial…' : 'Connect your wallet'}</button></div>
      <p class="small muted" role="status" bind:this={hint}>{#if own.missing}We did not find Varial in this browser. It takes the extension, on a computer. It used to be called Freighter. <a href="https://varialwallet.com" target="_blank" rel="noreferrer">Get Varial</a>, switch it to Test Net, come back and press the button again.{:else}Works with Varial, which used to be Freighter, on Stellar’s test network.{/if}</p>
    {/if}
  </div>
</section>

<style>
  section { display: grid; grid-template-columns: 7fr 5fr; gap: 24px 64px; align-items: start; margin-top: clamp(72px, 8vw, 128px); padding-top: clamp(36px, 4vw, 60px); border-top: 1px solid var(--line); }
  .big { font: 400 clamp(44px, 5.6vw, 88px) / 1.05 var(--serif); letter-spacing: -0.035em; font-variant-numeric: lining-nums tabular-nums; }
  .sum .muted { margin-top: 12px; max-width: 42ch; }
  .how > p { max-width: 46ch; }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 14px; margin-top: 24px; }
  .acts .link { min-height: 44px; margin-inline: -8px; padding-inline: 8px; }
  .how .small { margin-top: 16px; scroll-margin-block: 32px; }
  .how .small a { color: var(--ink); }
  @media (max-width: 860px) {
    section { grid-template-columns: minmax(0, 1fr); }
  }
</style>
