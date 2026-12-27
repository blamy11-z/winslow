<script lang="ts">
  let { size = 31 }: { size?: number } = $props();
</script>

<!-- A letter, its fold and the wax that holds it. -->
<svg width={size} height={(size * 22) / 30} viewBox="0 0 30 22" aria-hidden="true">
  <rect width="30" height="22" rx="4" fill="currentColor" />
  <path d="M3.5 4.500 15 13 26.500 4.500" fill="none" stroke="var(--ground)" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="15" cy="13" r="4.400" fill="currentColor" />
  <circle cx="15" cy="13" r="3.300" fill="var(--wax)" />
</svg>
