<script lang="ts">
  import { route } from '../lib/router.svelte.ts';
  import Logo from './Logo.svelte';

  const here = (...pages: string[]) => (pages.includes(route.page) ? 'page' : undefined);
</script>

<header>
  <a class="name" href="#/" aria-label="Winslow, home"><Logo />Winslow</a>
  <nav>
    <a class="how" href="#/how" onclick={() => document.getElementById('how')?.scrollIntoView()}>How it works</a>
    <a href="#/everyone" aria-current={here('everyone')}><span class="long">Open letters</span><span class="short">Letters</span></a>
    <a href="#/mine" aria-current={here('mine')}>Yours</a>
    <!-- The first screen has this button already, and says more on it. -->
    {#if !['home', 'how', 'minute', 'write'].includes(route.page)}<a class="write" href="#/write">Write</a>{/if}
  </nav>
</header>

<style>
  header { position: relative; z-index: 20; display: flex; justify-content: space-between; align-items: center; height: 72px; padding-inline: var(--gut); font-size: 17px; }
  a { text-decoration: none; white-space: nowrap; }
  .short { display: none; }
  nav { color: color-mix(in srgb, var(--ink) 80%, var(--ground)); }
  .name { display: flex; align-items: center; min-height: 44px; gap: 11px; font-weight: 600; font-size: 21px; letter-spacing: -0.03em; }
  nav { display: flex; align-items: center; gap: clamp(18px, 2.2vw, 36px); }
  nav a { padding-block: 10px; }
  nav a:not(.write):hover, [aria-current]:not(.write) { text-decoration: underline; text-underline-offset: 0.35em; text-decoration-thickness: 1px; }
  .write { padding: 10px 20px; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--line-strong); }
  .write:hover { box-shadow: inset 0 0 0 1px var(--ink); }
  @media (max-width: 860px) {
    header { height: 64px; }
    nav { font-size: 16px; gap: 18px; }
    .long, .how { display: none; }
    .short { display: inline; }
    .name { font-size: 19px; }
  }
  @media (max-width: 380px) {
    nav { gap: 13px; }
    .name { gap: 8px; }
    .write { padding-inline: 14px; }
  }
  @media (max-width: 345px) {
    nav { gap: 10px; font-size: 15px; }
    nav a { padding-block: 11px; }
    .write { padding: 11px 10px; }
  }
</style>
