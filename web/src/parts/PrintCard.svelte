<script lang="ts">
  // One sheet of paper that is enough to open the letter: for a drawer, a safe, or the back of a photo.
  import { shortDay, when } from '../lib/format.ts';
  import Envelope from './Envelope.svelte';
  import Qr from './Qr.svelte';

  let { id, title, url, opensAt }: { id: number; title: string; url: string; opensAt: number } = $props();
</script>

<div class="printed">
  <Envelope {id} {title} line={shortDay(opensAt)} pixels={900} />
  <div class="text">
    <h1>Do not open until {when(opensAt)}.</h1>
    <p>It would not work anyway. On that day, scan this with a phone.</p>
    <div class="qr"><Qr text={url} label="The link of the letter" /></div>
    <p class="url">{url}</p>
    <p>Whoever holds this sheet can open the letter. Keep it somewhere dry.</p>
  </div>
</div>

<style>
  .printed { --w: 82mm; display: grid; grid-template-columns: auto 1fr; gap: 12mm; padding: 14mm; align-items: start; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  h1 { font-size: 24pt; line-height: 1.08; letter-spacing: -0.03em; }
  p { margin-top: 5mm; font-size: 11pt; }
  .qr { width: 46mm; margin-top: 7mm; }
  .url { font: 8.5pt/1.4 ui-monospace, Consolas, monospace; overflow-wrap: anywhere; }
</style>
