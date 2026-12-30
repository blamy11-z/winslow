<script lang="ts">
  // The day a letter opens, picked on a calendar. The year has arrows of its own, and can be typed: most letters wait for years.
  // The chosen day carries the wax, like every letter that is closed.
  import { tick } from 'svelte';
  import { blanks, daysIn, fit, isOpen, lastDay, ofClock, onClock, read, step, walk, write, type Moment } from '../lib/days.ts';

  let { value = $bindable(), now }: { value: string; now: number } = $props();

  const at = $derived(read(value));
  /** The day that was picked, which a shorter month in between does not change. */
  let wish = $state(0);
  const put = (next: Moment) => (value = write(next));
  const pick = (next: Moment) => {
    wish = next.day;
    put(next);
  };
  const turn = (months: number) => put(step(at, months, Math.max(wish, at.day), now));
  /** Whether anything can be picked in the month that lies so many months on or back. */
  const can = (months: number): boolean => {
    const count = at.year * 12 + at.month - 1 + months;
    const [year, month] = [Math.floor(count / 12), (count % 12) + 1];
    return isOpen(year, month, daysIn(year, month), now) || isOpen(year, month, 1, now);
  };

  const monthName = $derived(new Date(at.year, at.month - 1, 1).toLocaleDateString('en-US', { month: 'long' }));
  const today = $derived(new Date(now));
  const isToday = (day: number) => today.getFullYear() === at.year && today.getMonth() + 1 === at.month && today.getDate() === day;
  const spoken = (day: number) => new Date(at.year, at.month - 1, day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  let sheet = $state<HTMLElement>();
  const KEYS: Record<string, (shift: boolean) => Moment> = {
    ArrowLeft: () => walk(at, -1, now),
    ArrowRight: () => walk(at, 1, now),
    ArrowUp: () => walk(at, -7, now),
    ArrowDown: () => walk(at, 7, now),
    PageUp: (shift) => step(at, shift ? -12 : -1, at.day, now),
    PageDown: (shift) => step(at, shift ? 12 : 1, at.day, now),
  };
  async function onkeydown(event: KeyboardEvent) {
    const move = KEYS[event.key];
    if (!move || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    pick(move(event.shiftKey));
    await tick();
    sheet?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }

  /** What is being typed stays as it was typed until the field is left. */
  let typing = $state<{ field: 'year' | 'hour' | 'minute'; text: string; evening: boolean } | null>(null);
  const evening = $derived(at.hour >= 12);
  const two = (n: number) => String(n).padStart(2, '0');
  const shown = (field: 'year' | 'hour' | 'minute') => (typing?.field === field ? typing.text : field === 'year' ? String(at.year) : field === 'hour' ? String(onClock(at.hour)) : two(at.minute));

  function type(field: 'year' | 'hour' | 'minute', raw: string) {
    const text = raw.replace(/\D/g, '').slice(0, field === 'year' ? 4 : 2);
    typing = { field, text, evening: typing?.field === field ? typing.evening : evening };
    const n = Number(text);
    if (!text) return;
    if (field === 'year' && n >= today.getFullYear() && n <= lastDay(now).year) put(step(at, (n - at.year) * 12, Math.max(wish, at.day), now));
    if (field === 'hour' && n < 24) put({ ...at, hour: ofClock(n, typing.evening) });
    if (field === 'minute' && n < 60) put({ ...at, minute: n });
  }
  function nudge(event: KeyboardEvent, field: 'year' | 'hour' | 'minute') {
    if (event.key === 'Enter') {
      // Enter ends the typing. It does not seal the letter.
      event.preventDefault();
      return (event.currentTarget as HTMLElement).blur();
    }
    const by = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    typing = null;
    if (field === 'year') can(by * 12) && turn(by * 12);
    else if (field === 'hour') put({ ...at, hour: (at.hour + by + 24) % 24 });
    else put({ ...at, minute: (at.minute + by + 60) % 60 });
  }
</script>

{#snippet arrow(months: number, label: string)}
  <button type="button" class="arrow" aria-label={label} disabled={!can(months)} onclick={() => turn(months)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={months < 0 ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} /></svg>
  </button>
{/snippet}

{#snippet field(name: 'year' | 'hour' | 'minute', label: string, width: number)}
  <input type="text" inputmode="numeric" autocomplete="off" aria-label={label} style:width="{width}ch" value={shown(name)}
    oninput={(e) => { type(name, e.currentTarget.value); e.currentTarget.value = shown(name); }} onfocus={(e) => e.currentTarget.select()} onblur={() => (typing = null)} onkeydown={(e) => nudge(e, name)} />
{/snippet}

<div class="cal" role="group" aria-label="Day and time">
  <div class="head">
    <div class="turn">{@render arrow(-1, 'Month before')}<span class="month" aria-live="polite">{monthName}</span>{@render arrow(1, 'Next month')}</div>
    <div class="turn">{@render arrow(-12, 'Year before')}{@render field('year', 'Year', 4)}{@render arrow(12, 'Next year')}</div>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="sheet" role="group" aria-label="Day" bind:this={sheet} {onkeydown}>
    {#each ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as letter, i (i)}<span class="week" aria-hidden="true">{letter}</span>{/each}
    {#each { length: daysIn(at.year, at.month) } as _, i (i)}
      {const day = i + 1}
      <button type="button" class={{ today: isToday(day) }} style:grid-column-start={i ? undefined : blanks(at.year, at.month) + 1} aria-pressed={day === at.day} aria-current={isToday(day) ? 'date' : undefined} aria-label={spoken(day)} tabindex={day === at.day ? 0 : -1}
        disabled={!isOpen(at.year, at.month, day, now)} onclick={() => pick(fit({ ...at, day }, now))}><span>{day}</span></button>
    {/each}
  </div>

  <div class="time">
    <span class="muted">At</span>
    <span class="clock">{@render field('hour', 'Hour', 2)}<i>:</i>{@render field('minute', 'Minutes', 2)}</span>
    <div class="half" role="group" aria-label="Half of the day">
      <button type="button" aria-pressed={!evening} onclick={() => evening && put({ ...at, hour: at.hour - 12 })}>AM</button>
      <button type="button" aria-pressed={evening} onclick={() => evening || put({ ...at, hour: at.hour + 12 })}>PM</button>
    </div>
  </div>
</div>

<style>
  .cal { --cell: 40px; padding: 8px 12px 12px; border-radius: 8px; background: linear-gradient(var(--raised), var(--paper) 30%); box-shadow: inset 0 0 0 1px var(--line), inset 0 1px 0 rgb(241 232 217 / 0.07); }
  .head { display: flex; justify-content: space-between; }
  .turn { display: flex; align-items: center; font: 400 20px / 1.4 var(--serif); letter-spacing: -0.015em; font-variant-numeric: lining-nums tabular-nums; }
  .month { width: 98px; padding-bottom: 1px; border-bottom: 1px solid transparent; text-align: center; }
  .arrow { display: grid; place-items: center; width: 36px; height: 48px; color: var(--muted); transition: color 0.2s; }
  .arrow:hover:not(:disabled) { color: var(--ink); }
  .arrow:disabled { opacity: 0.25; }
  svg { width: 20px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }

  input { box-sizing: content-box; height: 34px; padding: 0 3px; border: 0; border-bottom: 1px solid var(--line-strong); border-radius: 0; background: none; outline: none; font: inherit; letter-spacing: inherit; font-variant-numeric: inherit; text-align: center; transition: border-color 0.2s; }
  input:is(:hover, :focus) { border-color: var(--ink); }

  .sheet { display: grid; grid-template-columns: repeat(7, 1fr); grid-template-rows: 32px repeat(6, var(--cell)); }
  .week { place-self: center; font-size: 13px; color: var(--muted); }
  .sheet button { position: relative; display: grid; place-items: center; font-size: 16px; font-variant-numeric: lining-nums tabular-nums; }
  .sheet button span { position: relative; }
  .sheet button::before { content: ''; position: absolute; left: 50%; top: 50%; width: 36px; height: 36px; translate: -50% -50%; border-radius: 50%; transition: background 0.15s; }
  .sheet button:hover:not(:disabled, [aria-pressed='true'])::before { background: rgb(241 232 217 / 0.1); }
  .sheet button:disabled { opacity: 1; color: rgb(241 232 217 / 0.26); }
  .sheet button:focus-visible { outline: none; }
  .sheet button:focus-visible::before { outline: 2px solid var(--ink); outline-offset: 2px; }
  .today:not([aria-pressed='true'])::after { content: ''; position: absolute; left: 50%; bottom: 3px; width: 4px; height: 4px; translate: -50% 0; border-radius: 50%; background: currentColor; }
  /* The seal: pressed on, a little uneven at the edge, with the light of the room on its upper left. */
  .sheet [aria-pressed='true'] { color: #fff6ea; font-weight: 600; }
  .sheet [aria-pressed='true']::before { border-radius: 47% 53% 50% 50% / 52% 48% 53% 47%; background: radial-gradient(circle at 32% 26%, #d5472e, #bd3820 55%, #a52d18); box-shadow: inset 0 0 0 3px rgb(122 28 12 / 0.28), 0 3px 8px -2px rgb(0 0 0 / 0.7); animation: press 0.3s var(--ease); }
  @keyframes press { from { scale: 1.35; opacity: 0; } }

  .time { display: flex; align-items: center; gap: 12px; margin-top: 8px; padding: 12px 6px 0; border-top: 1px solid var(--line); }
  .clock { display: flex; align-items: baseline; font: 400 22px / 1.4 var(--serif); font-variant-numeric: lining-nums tabular-nums; }
  .clock i { padding-inline: 3px; font-style: normal; color: var(--muted); }
  .half { display: flex; margin-left: auto; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--line-strong); }
  .half button { min-width: 52px; height: 40px; border-radius: 6px; font-size: 15px; text-align: center; color: var(--muted); transition: background 0.2s, color 0.2s; }
  .half button:hover { color: var(--ink); }
  .half [aria-pressed='true'] { background: var(--ink); color: var(--dark); font-weight: 600; }
  .half [aria-pressed='true']:hover { color: var(--dark); }

  @media (pointer: coarse) {
    .cal { --cell: 44px; }
    .half button { height: 44px; }
    input { height: 42px; }
  }
  @media (max-width: 359px) {
    .cal { padding-inline: 8px; }
    .turn { font-size: 17px; }
    .month { width: 84px; }
    .arrow { width: 32px; }
  }
</style>
