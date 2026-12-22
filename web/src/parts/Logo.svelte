<script lang="ts">
  let { size = 34 }: { size?: number } = $props();
</script>

<!-- A closed envelope whose folds are the W. -->
<svg width={size} height={size * 0.72} viewBox="0 0 50 36" aria-hidden="true">
  <rect width="50" height="36" rx="9" fill="currentColor" />
  <path d="M7.5 9.5 17 26.5 25 14l8 12.5 9.5-17" fill="none" stroke="var(--ground)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
</svg>
