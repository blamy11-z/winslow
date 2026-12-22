<script lang="ts">
  // One sheet of paper that is enough to open the letter: for a drawer, a safe, or the back of a photo.
  import { when } from '../lib/format.ts';
  import Glass from './Glass.svelte';
  import Qr from './Qr.svelte';

  let { id, title, url, opensAt }: { id: number; title: string; url: string; opensAt: number } = $props();
</script>

<div class="printed">
  <div class="pane"><Glass {id} size={0.085} rib={9} /></div>
  <div class="text">
    <p class="for">{title}</p>
    <h1>Do not open until {when(opensAt)}.</h1>
    <p>It would not work anyway. On that day, scan this with a phone.</p>
    <div class="qr"><Qr text={url} label="The link of the letter" /></div>
    <p class="url">{url}</p>
    <p>Whoever holds this sheet can open the letter. Keep it somewhere dry.</p>
  </div>
</div>

<style>
  .printed { display: grid; grid-template-columns: 78mm 1fr; gap: 12mm; padding: 14mm; align-items: start; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .pane { height: 108mm; }
  .for { margin: 0 0 3mm; }
  h1 { font-size: 24pt; line-height: 1.08; letter-spacing: -0.03em; }
  p { margin-top: 5mm; font-size: 11pt; }
  .qr { width: 46mm; margin-top: 7mm; }
  .url { font: 8.5pt/1.4 ui-monospace, Consolas, monospace; overflow-wrap: anywhere; }
</style>
