<script lang="ts">
  // One sheet of paper that is enough to open the letter: for a drawer, a safe, or the back of a photo.
  import { longDay, when } from '../lib/format.ts';
  import Qr from './Qr.svelte';

  let { id, title, url, opensAt }: { id: number; title: string; url: string; opensAt: number } = $props();
</script>

<div class="printed">
  <!-- Only lines: an envelope in black would drink a whole cartridge. -->
  <div class="envelope">
    <svg viewBox="0 0 288 200" aria-hidden="true">
      <g fill="none" stroke="#241c16" stroke-width="1"><rect x="0.5" y="0.5" width="287" height="199" rx="4" /><path d="M1 199 131 104M287 199 157 104M1 1l143 122L287 1" /></g>
      <circle cx="144" cy="117" r="19" fill="#d9452b" /><path d="m134 111 5.200 11 4.800-8 4.800 8 5.200-11" fill="none" stroke="#fff4e8" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
    <b dir="auto">{title}</b><span>Letter {id}. Opens {longDay(opensAt)}</span>
  </div>
  <div class="text">
    <h1>Do not open until {when(opensAt)}.</h1>
    <p>It would not work anyway. On that day, scan this with a phone.</p>
    <div class="qr"><Qr text={url} label="The link of the letter" /></div>
    <p class="url">{url}</p>
    <p>Whoever holds this sheet can open the letter. Keep it somewhere dry.</p>
  </div>
</div>

<style>
  .printed { display: grid; grid-template-columns: 82mm 1fr; gap: 12mm; padding: 14mm; align-items: start; color: #241c16; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .envelope { position: relative; text-align: center; }
  svg { display: block; width: 100%; }
  b { position: absolute; left: 20%; right: 20%; top: 7%; font: 400 13pt/1.15 var(--serif); overflow-wrap: anywhere; }
  .envelope span { display: block; margin-top: 4mm; font-size: 10pt; }
  h1 { font-size: 24pt; line-height: 1.08; letter-spacing: -0.03em; }
  p { margin-top: 5mm; font-size: 11pt; }
  .qr { width: 46mm; margin-top: 7mm; }
  .url { font: 8.5pt/1.4 var(--mono); overflow-wrap: anywhere; }
</style>
