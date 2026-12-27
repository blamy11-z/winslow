<script lang="ts">
  // Plays a recording. Browsers do not know how long a fresh recording is, so the length is measured while it plays.
  let { src, label = 'Play the voice' }: { src: string; label?: string } = $props();
  let audio = $state<HTMLAudioElement>();
  let paused = $state(true);
  let at = $state(0);
  let length = $state(0);
  const known = $derived(Number.isFinite(length) && length > 0);
  const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
</script>

<div class="voice">
  <audio bind:this={audio} {src} bind:paused bind:currentTime={at} bind:duration={length} preload="metadata"></audio>
  <button type="button" onclick={() => (paused ? void audio?.play() : audio?.pause())} aria-label={paused ? label : 'Pause'}>
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path fill="currentColor" d={paused ? 'M5 2.5v15L18 10z' : 'M4 3h4v14H4zM12 3h4v14h-4z'} /></svg>
  </button>
  <span class="bar"><i style:width="{known ? Math.min(100, (at / length) * 100) : paused ? 0 : 100}%"></i></span>
  <span class="num small">{clock(at || (known ? length : 0))}</span>
</div>

<style>
  .voice { display: flex; align-items: center; gap: 16px; width: 100%; max-width: 460px; }
  button { flex: none; display: grid; place-items: center; width: 50px; height: 50px; border-radius: 50%; background: var(--dark); color: var(--cream); }
  .bar { flex: 1; height: 2px; background: rgb(36 28 22 / 0.22); }
  i { display: block; height: 100%; background: var(--dark); }
</style>
