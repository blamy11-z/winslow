<script lang="ts">
  // Letters side by side. The sealed ones are behind glass; an open one loses its glass when it is scrolled to.
  import { left, shortDay } from '../lib/format.ts';
  import { read, time } from '../lib/state.svelte.ts';
  import Glass from './Glass.svelte';

  interface Item {
    id: number;
    link: string;
    title: string;
    opensAt: number | null;
    /** A letter for everyone, whose words may be shown here once it is open. */
    everyone?: boolean;
  }
  let { items }: { items: Item[] } = $props();

  /** Widths in twelfths. Every row is full, and no two neighbouring rows are cut alike. */
  const WIDTHS = [7, 5, 4, 4, 4, 5, 7];
  const isOpen = ({ opensAt }: Item) => opensAt !== null && opensAt <= time.now;
  const under = (item: Item) => (item.opensAt === null ? 'Looking it up' : isOpen(item) ? `Open since ${shortDay(item.opensAt)}` : `${shortDay(item.opensAt)}, ${left(time.now, item.opensAt).big} left`);

  const words = (item: Item): string | undefined => (item.everyone && isOpen(item) ? read.said[item.id]?.text : undefined);
  /** Short letters are set larger. */
  const sizeOf = (item: Item, wide: number) => ((words(item)?.length ?? 200) < 90 ? 0.6 : (words(item)?.length ?? 200) < 190 ? 0.42 : 0.36) / wide;

  let seen = $state<Record<number, boolean>>({});
  const arrive = (id: number) => (node: HTMLElement) => {
    const sight = new IntersectionObserver(([entry]) => entry!.isIntersecting && (seen[id] = true), { rootMargin: '0px 0px -22% 0px' });
    sight.observe(node);
    return () => sight.disconnect();
  };
</script>

<div class="panes">
  {#each items as item, i (item.id)}
    <a href="#/l/{item.id}/{item.link}" style:--n={WIDTHS[i % WIDTHS.length]} class={{ open: isOpen(item) }} {@attach arrive(item.id)}>
      <span class="box"><Glass id={item.id} text={words(item)} clear={words(item) && seen[item.id] ? 1 : 0} size={sizeOf(item, WIDTHS[i % WIDTHS.length]!)} fit={words(item) !== undefined} rib={[26, 18, 22, 15, 30, 20][item.id % 6]} label={isOpen(item) ? '' : `${item.title}, sealed`} /></span>
      <b>{item.title}</b>
      <small>{under(item)}</small>
    </a>
  {/each}
</div>

<style>
  .panes { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: clamp(36px, 4vw, 64px) clamp(16px, 1.9vw, 32px); }
  a { grid-column: span var(--n); display: block; text-decoration: none; }
  .box { display: block; height: clamp(230px, 24vw, 420px); border-radius: 6px; overflow: hidden; box-shadow: inset 0 0 0 1px var(--line); transition: transform 0.7s var(--ease); }
  a:hover .box { transform: translateY(-8px); }
  b { display: block; margin-top: 18px; font-size: clamp(19px, 1.5vw, 24px); font-weight: 500; line-height: 1.22; letter-spacing: -0.022em; }
  small { display: block; margin-top: 4px; font-size: 16px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .open small { color: var(--back); }
  @media (max-width: 1000px) { a { grid-column: span 6; } }
  @media (max-width: 600px) { a { grid-column: 1 / -1; } .box { height: 62vw; } }
</style>
