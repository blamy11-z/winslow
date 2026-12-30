<script lang="ts">
  import { onMount } from 'svelte';
  import { route } from './lib/router.svelte.ts';
  import { loadBoard, pickUp, refreshMe, resumeOwn } from './lib/state.svelte.ts';
  import Header from './parts/Header.svelte';
  import Footer from './parts/Footer.svelte';
  import Note from './parts/Note.svelte';
  import Home from './pages/Home.svelte';
  import Write from './pages/Write.svelte';
  import LetterPage from './pages/LetterPage.svelte';
  import Everyone from './pages/Everyone.svelte';
  import Mine from './pages/Mine.svelte';

  const NAMES: Record<string, string> = { write: 'Write', l: 'A letter', everyone: 'Open letters', mine: 'Your letters' };
  $effect(() => {
    document.title = NAMES[route.page] ? `${NAMES[route.page]} · Winslow` : 'Winslow';
  });
  onMount(() => {
    void loadBoard();
    void refreshMe();
    void pickUp();
    void resumeOwn();
  });
</script>

<Header />
{#if route.page === 'write'}
  {#key route.arg}<Write reason={route.arg} />{/key}
{:else if route.page === 'l'}
  {#key route.arg + route.link}<LetterPage id={Number(route.arg || NaN)} link={route.link} />{/key}
{:else if route.page === 'everyone'}
  <Everyone />
{:else if route.page === 'mine'}
  <Mine />
{:else}
  <Home />
{/if}
<Footer />
<Note />
