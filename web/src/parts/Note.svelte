<script lang="ts">
  import { note } from '../lib/state.svelte.ts';
</script>

<div class={['note', { on: note.on, bad: note.bad }]} role="status">
  {note.text}
  {#if note.link}<a href={note.link} target="_blank" rel="noreferrer">See it on Stellar</a>{/if}
</div>

<style>
  /* At the top, over the empty middle of the header: the buttons of every page are further down. */
  .note { position: fixed; z-index: 60; left: 50%; top: 11px; transform: translate(-50%, -30px); max-width: min(620px, calc(100vw - 32px)); width: max-content; padding: 14px 22px; border-radius: 8px; background: var(--cream); color: var(--dark); font-size: 16px; line-height: 1.4; opacity: 0; visibility: hidden; transition: opacity 0.3s, transform 0.5s var(--ease), visibility 0s 0.3s; }
  .on { opacity: 1; visibility: visible; transform: translate(-50%, 0); transition-delay: 0s; }
  .bad { background: var(--stop); color: #210b04; }
  a { margin-left: 10px; white-space: nowrap; }
</style>
