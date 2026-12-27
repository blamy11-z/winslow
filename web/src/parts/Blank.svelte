<script lang="ts">
  // The end of the page: the same envelope, open, with an empty sheet. Whoever puts a name on it has begun.
  import { saveDraft, savedDraft } from '../lib/draft.ts';
  import { REASONS } from '../lib/presets.ts';
  import { OPEN } from '../lib/motion.svelte.ts';
  import { go } from '../lib/router.svelte.ts';
  import { board } from '../lib/state.svelte.ts';
  import Cover from './Cover.svelte';

  let name = $state('');
  let room = $state(0.3);
  let tall = $state(0);
  let above = $state(0);

  function begin(event: SubmitEvent) {
    event.preventDefault();
    if (name.trim()) saveDraft({ ...savedDraft(), to: name.trim() });
    go('write');
  }
</script>

<section style:padding="calc(var(--section) * 0.6 + {above}px) 0 {room * tall}px">
  <div class="stage">
    <Cover id={board.count} pose={{ ...OPEN, drop: room }} head={24} crown bind:above more={room * tall} bind:room bind:tall>
      {#snippet sheet()}
        <form onsubmit={begin} class="paper">
          <label>Dear <input bind:value={name} dir="auto" maxlength="60" autocomplete="off" aria-label="Who the letter is for" /></label>
          <p>Not sure who? {#each REASONS as reason, i (reason.key)}<a href="#/write/{reason.key}">{reason.words}</a>{i < REASONS.length - 1 ? ', ' : '.'}{/each}</p>
          <button hidden aria-hidden="true" tabindex="-1">Begin</button>
        </form>
      {/snippet}
      {#snippet pocket()}
        <div class="say">
          <h2>Write the one you would want to find.</h2>
          <button type="button" class="btn" onclick={() => { if (name.trim()) saveDraft({ ...savedDraft(), to: name.trim() }); go('write'); }}>Begin the letter <span class="go" aria-hidden="true">→</span></button>
        </div>
      {/snippet}
    </Cover>
  </div>
</section>

<style>
  .stage { height: clamp(660px, 92svh, 900px); }
  .paper { padding: clamp(26px, 4.6vw, 70px) clamp(22px, 4.6vw, 72px); }
  label { display: flex; align-items: baseline; gap: 0.28em; font: 400 clamp(32px, 4.2vw, 62px) / 1.2 var(--serif); letter-spacing: -0.03em; }
  input { flex: 1; min-width: 0; min-height: 44px; padding: 0; border: 0; border-bottom: 1.5px solid rgb(36 28 22 / 0.3); border-radius: 0; background: none; outline: none; caret-color: var(--wax); }
  input:focus { border-color: var(--dark); }
  p { margin-top: clamp(24px, 2.6vw, 38px); font: 400 clamp(17px, 1.35vw, 21px) / 1.6 var(--serif); color: var(--faded); }
  a { color: var(--dark); text-decoration-color: rgb(36 28 22 / 0.32); }
  .say { display: grid; justify-items: center; gap: clamp(20px, 3svh, 34px); padding-inline: 20px; }
  h2 { max-width: 17ch; font-size: clamp(32px, 3.7vw, 58px); }
  @media (max-width: 860px) { .stage { height: 620px; } }
</style>
