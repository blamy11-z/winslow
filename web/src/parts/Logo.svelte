<script lang="ts">
  let { size = 29 }: { size?: number } = $props();
</script>

<!-- A letter on its day: it is open, and the sun comes up out of it. -->
<svg width={size} height={(size * 23) / 28} viewBox="0 0 28 23" aria-hidden="true">
  <path fill="var(--wax)" d="M6 9.300a8 8 0 0 1 16 0L14 15.200Z" />
  <path fill="currentColor" d="M0 8.700a1.150 1.150 0 0 1 1.830-.93L14 16.900 26.170 7.770A1.150 1.150 0 0 1 28 8.700V19.500a3.500 3.500 0 0 1-3.500 3.500h-21A3.500 3.500 0 0 1 0 19.500Z" />
</svg>

<style>
  /* The sun stands above the name, so the letter itself is lifted onto its line. */
  svg { flex: none; margin-top: -3px; overflow: visible; }
</style>
