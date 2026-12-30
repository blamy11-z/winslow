<script lang="ts">
  // The day a letter opens, picked on a calendar. The year has arrows of its own, and can be typed: most letters wait for years.
  // The chosen day carries the wax, like every letter that is closed.
  import { tick, untrack } from 'svelte';
  import { blanks, daysIn, fit, isOpen, msOf, ofClock, onClock, read, step, walk, type Moment, type Wish } from '../lib/days.ts';
  import { forField } from '../lib/presets.ts';

  let { value = $bindable(), now }: { value: string; now: number } = $props();

  const at = $derived(read(value));
  /** The day of the month and the time that were picked by hand. Going through months and years does not change them, whatever the months in between can hold. */
  let wish: Wish = untrack(() => ({ day: at.day, hour: at.hour, minute: at.minute }));
  /** In the night the clocks change, half past two may not exist. Then it is what the clock really shows. */
  const put = (next: Moment) => (value = forField(msOf(next)));
  const turn = (months: number) => put(step(at, months, wish, now));
  function pickDay(next: Moment) {
    wish = { ...wish, day: next.day };
    put(next);
  }
  function pickTime(hour: number, minute: number) {
    wish = { ...wish, hour, minute };
    put({ ...at, hour, minute });
  }
  /** Whether anything can be picked in the month that lies so many months on or back. */
  const can = (months: number, from = at): boolean => {
    const count = from.year * 12 + from.month - 1 + months;
    const [year, month] = [Math.floor(count / 12), (count % 12) + 1];
    return isOpen(year, month, daysIn(year, month), now) || isOpen(year, month, 1, now);
  };

  const monthName = $derived(new Date(at.year, at.month - 1, 1).toLocaleDateString('en-US', { month: 'long' }));
  const today = $derived(new Date(now));
  const isToday = (day: number) => today.getFullYear() === at.year && today.getMonth() + 1 === at.month && today.getDate() === day;
  const spoken = (day: number) => new Date(at.year, at.month - 1, day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  /** Where the Tab key enters the days. The chosen one may be over by now, if the page was left open over midnight. */
  const enter = $derived.by(() => {
    if (isOpen(at.year, at.month, at.day, now)) return at.day;
    for (let day = 1; day <= daysIn(at.year, at.month); day++) if (isOpen(at.year, at.month, day, now)) return day;
    return 0;
  });

  let sheet = $state<HTMLElement>();
  const DAYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
  const MONTHS: Record<string, number> = { PageUp: -1, PageDown: 1 };
  async function onkeydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key in DAYS) pickDay(walk(at, DAYS[event.key]!, wish, now));
    else if (event.key in MONTHS) turn(MONTHS[event.key]! * (event.shiftKey ? 12 : 1));
    else return;
    event.preventDefault();
    await tick();
    sheet?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }

  type Field = 'year' | 'hour' | 'minute';
  /** What is being typed stays as it was typed until the field is left. `from` and `was` are what stood there before, for a number that does not exist. */
  let typing = $state.raw<{ field: Field; text: string; from: Moment; was: Wish } | null>(null);
  const evening = $derived(at.hour >= 12);
  const two = (n: number) => String(n).padStart(2, '0');
  const shown = (field: Field) => (typing?.field === field ? typing.text : field === 'year' ? String(at.year) : field === 'hour' ? String(onClock(at.hour)) : two(at.minute));

  function type(field: Field, { currentTarget, inputType }: InputEvent & { currentTarget: HTMLInputElement }) {
    const text = currentTarget.value.replace(/\D/g, '').slice(0, field === 'year' ? 4 : 2);
    // A digit more or less is still the same number. Anything else is a new one, and starts from what stands there now.
    const more = typing?.field === field && (inputType?.startsWith('delete') || text.startsWith(typing.text));
    const { from, was } = more ? typing! : { from: at, was: wish };
    typing = { field, text, from, was };
    const n = Number(text);
    const years = (n - from.year) * 12;
    if (field === 'year' && text.length === 4 && can(years, from)) put(step(from, years, wish, now));
    else if (field === 'hour' && text && n < 24) pickTime(ofClock(n, from.hour >= 12), at.minute);
    else if (field === 'minute' && text && n < 60) pickTime(at.hour, n);
    else {
      wish = was;
      put(from);
    }
  }
  async function nudge(event: KeyboardEvent & { currentTarget: HTMLInputElement }, field: Field) {
    const input = event.currentTarget;
    if (event.key === 'Enter') {
      // Enter ends the typing. It does not seal the letter.
      event.preventDefault();
      return input.blur();
    }
    const by = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    typing = null;
    if (field === 'year') can(by * 12) && turn(by * 12);
    else if (field === 'hour') pickTime((at.hour + by + 24) % 24, at.minute);
    else pickTime(at.hour, (at.minute + by + 60) % 60);
    // The next digit replaces what stands there.
    await tick();
    input.select();
  }
</script>

{#snippet arrow(months: number, label: string)}
  <button type="button" class="arrow" aria-label={label} disabled={!can(months)} onclick={() => turn(months)}>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d={months < 0 ? 'M14.5 6l-6 6 6 6' : 'M9.5 6l6 6-6 6'} /></svg>
  </button>
{/snippet}

{#snippet field(name: Field, label: string, width: number)}
  <!-- A press selects the whole number, so that the next digit begins a new one. Unless mouseup is stopped, the browser puts its cursor into the middle after the click. -->
  <input type="text" inputmode="numeric" autocomplete="off" aria-label={label} style:width="{width}ch" value={shown(name)}
    oninput={(e) => { type(name, e as InputEvent & { currentTarget: HTMLInputElement }); e.currentTarget.value = shown(name); }} onfocus={(e) => e.currentTarget.select()} onmouseup={(e) => e.preventDefault()} onclick={(e) => e.currentTarget.select()} onblur={() => (typing = null)} onkeydown={(e) => nudge(e, name)} />
{/snippet}

<div class="cal" role="group" aria-label="Day and time">
  <div class="head">
    <div class="turn">{@render arrow(-1, 'Month before')}<span class="month">{monthName}</span>{@render arrow(1, 'Next month')}</div>
    <div class="turn">{@render arrow(-12, 'Year before')}{@render field('year', 'Year', 4)}{@render arrow(12, 'Next year')}</div>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="sheet" role="group" aria-label="Day" bind:this={sheet} {onkeydown}>
    {#each ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as letter, i (i)}<span class="week" aria-hidden="true">{letter}</span>{/each}
    {#each { length: daysIn(at.year, at.month) } as _, i (i)}
      {const day = i + 1}
      <button type="button" class={{ today: isToday(day) }} style:grid-column-start={i ? undefined : blanks(at.year, at.month) + 1} aria-pressed={day === at.day} aria-current={isToday(day) ? 'date' : undefined} aria-label={spoken(day)} tabindex={day === enter ? 0 : -1}
        disabled={!isOpen(at.year, at.month, day, now)} onclick={() => pickDay(fit({ ...wish, year: at.year, month: at.month, day }, now))}><span>{day}</span></button>
    {/each}
  </div>

  <div class="time">
    <span class="muted">At</span>
    <span class="clock">{@render field('hour', 'Hour', 2)}<i>:</i>{@render field('minute', 'Minutes', 2)}</span>
    <div class="half" role="group" aria-label="Half of the day">
      <button type="button" aria-pressed={!evening} onclick={() => evening && pickTime(at.hour - 12, at.minute)}>AM</button>
      <button type="button" aria-pressed={evening} onclick={() => evening || pickTime(at.hour + 12, at.minute)}>PM</button>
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
