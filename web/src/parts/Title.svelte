<script lang="ts">
  // What a letter is called, written on its flap. The flap gets narrower towards the seal, and so do the lines.
  let { text, from = '' }: { text: string; from?: string } = $props();
  let box = $state<HTMLElement>();

  /** Two long names get smaller letters until they stand clear of the wax. */
  function settle() {
    if (!box) return;
    const free = parseFloat(getComputedStyle(box).getPropertyValue('--seal')) * 1.2 + 10;
    const last = box.lastElementChild as HTMLElement;
    for (let size = 1; size > 0.5; size -= 0.06) {
      box.style.setProperty('--size', String(size));
      if (last.offsetTop + last.offsetHeight <= box.offsetHeight - free) return;
    }
  }
  $effect(() => {
    void [text, from];
    const watch = new ResizeObserver(settle);
    watch.observe(box!);
    void document.fonts.ready.then(settle);
    return () => watch.disconnect();
  });
</script>

<div class="title" bind:this={box}>
  <i></i><i></i>
  <h1 dir="auto" class={{ long: text.length > 22, longer: text.length > 44 }}>{text}</h1>
  {#if from}<p dir="auto">from {from}</p>{/if}
</div>

<style>
  .title { height: 100%; padding-top: calc(var(--h) * 0.07); text-align: center; }
  i { width: 50%; height: calc(var(--tip) - var(--h) * 0.07); shape-margin: calc(var(--h) * 0.05); }
  i:first-child { float: left; shape-outside: polygon(0 0, 14% 0, 100% 100%, 0 100%); }
  i:nth-child(2) { float: right; shape-outside: polygon(86% 0, 100% 0, 100% 100%, 0 100%); }
  h1 { --as: min(7vw, calc(var(--h) * 0.145)); font-size: calc(var(--as) * var(--size, 1)); line-height: 1.02; overflow-wrap: break-word; text-wrap: wrap; }
  .long { --as: min(5.4vw, calc(var(--h) * 0.108)); }
  .longer { --as: min(4.6vw, calc(var(--h) * 0.084)); }
  p { margin-top: calc(var(--h) * 0.02); font-size: clamp(15px, 1.2vw, 18px); color: var(--muted); }
  @media (max-aspect-ratio: 1) {
    /* A tall envelope has a flap with shoulders: straight for the first half. */
    i:first-child { shape-outside: polygon(0 0, 4% 0, 4% 46%, 100% 100%, 0 100%); }
    i:nth-child(2) { shape-outside: polygon(96% 0, 100% 0, 100% 100%, 0 100%, 96% 46%); }
    h1 { --as: min(13vw, calc(var(--h) * 0.085)); }
    .long { --as: min(10vw, calc(var(--h) * 0.064)); }
    .longer { --as: min(8vw, calc(var(--h) * 0.052)); }
  }
</style>
