<script lang="ts">
  // An envelope with both of its sides, which turns over by itself when `turned` changes.
  import type { Snippet } from 'svelte';
  import Back from './Back.svelte';
  import Front from './Front.svelte';

  interface Props {
    id: number;
    title: string;
    from?: string;
    opensAt: number | null;
    /** Shows the back. */
    turned?: boolean;
    /** Sealed, or lying open with the sheet standing out. */
    shut?: boolean;
    sheet?: Snippet;
  }
  let { id, title, from = '', opensAt, turned = false, shut = true, sheet }: Props = $props();
</script>

<span class={['whole', { turned }]}>
  <span class="both">
    <span class="face"><Front {id} ratio={1.42} {title} {from} {opensAt} /></span>
    <span class="face far"><Back {id} ratio={1.42} flap={shut ? 1 : 0} out={shut ? 0 : 1} seal={shut ? 1 : 0} smooth {sheet} /></span>
  </span>
</span>

<style>
  span { display: block; }
  .whole { width: var(--w); perspective: 2400px; }
  .both { position: relative; transform-style: preserve-3d; transition: transform 1s cubic-bezier(0.5, 0, 0.2, 1); }
  .turned .both { transform: rotateY(180deg); }
  .face { backface-visibility: hidden; border-radius: 12px; }
  .face:first-child { box-shadow: 0 30px 44px -14px rgb(40 24 10 / 0.36); }
  .far { position: absolute; inset: 0; transform: rotateY(180deg); }
</style>
