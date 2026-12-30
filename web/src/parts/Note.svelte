<script lang="ts">
  import { route } from '../lib/router.svelte.ts';
  import { note } from '../lib/state.svelte.ts';

  /** Nobody is sent to the page they are on. */
  const here = $derived(note.page.split('/').slice(0, 2).join('/') === (route.arg ? `${route.page}/${route.arg}` : route.page));
</script>

<div class={['note', { on: note.on, bad: note.bad }]} role="status">
  <span>{note.text}</span>
  {#if note.page && !here}<a href="#/{note.page}" onclick={() => (note.on = false)}>{note.page.startsWith('write') ? 'Back to the letter' : 'Go to the letter'}</a>{/if}
  {#if note.link}<a href={note.link} target="_blank" rel="noreferrer">See it on Stellar</a>{/if}
</div>

<style>
  /* At the top, in the empty middle of the header: the buttons of every page are further down. */
  .note { position: fixed; z-index: 60; left: 50%; top: 11px; transform: translate(-50%, -30px); max-width: min(620px, calc(100vw - 32px)); width: max-content; display: flex; flex-wrap: wrap; gap: 0 12px; padding: 14px 22px; border-radius: 8px; background: var(--cream); color: var(--dark); font-size: 16px; line-height: 1.4; opacity: 0; visibility: hidden; transition: opacity 0.3s, transform 0.5s var(--ease), visibility 0s 0.3s; }
  .on { opacity: 1; visibility: visible; transform: translate(-50%, 0); transition-delay: 0s; }
  .bad { background: var(--stop); color: #210b04; }
  a { white-space: nowrap; font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; }
  /* Between the name on the left and the menu on the right, and over neither of them. */
  @media (min-width: 861px) {
    .note { left: calc(var(--gut) + 156px); transform: translateY(-30px); max-width: calc(100vw - 2 * var(--gut) - 156px - 450px); }
    .on { transform: none; }
  }
</style>
