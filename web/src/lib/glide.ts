// A mouse wheel can throw a page several screens in half a second, and a story told by scrolling is gone before anyone
// saw it. Inside such a section the wheel still moves the page, but only so fast. Scrolling back, the keyboard, a
// finger and the scroll bar are left alone.

/** `seconds` is how long the way through the section takes at the very least. Returns what removes it again. */
export function glideThrough(section: HTMLElement, seconds: number): () => void {
  let goal = 0;
  let place = 0;
  let last = 0;
  let frame = 0;

  const range = () => {
    const top = section.getBoundingClientRect().top + scrollY;
    return { from: top, to: top + section.offsetHeight - innerHeight };
  };

  function step(now: number) {
    const { from, to } = range();
    const passed = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    const fastest = (to - from) / seconds;
    place += Math.min(goal - place, Math.max(30, Math.min(fastest, (goal - place) * 7)) * passed);
    scrollTo({ top: place, behavior: 'instant' });
    frame = goal - place > 0.5 ? requestAnimationFrame(step) : 0;
  }

  function onWheel(event: WheelEvent) {
    const { from, to } = range();
    const inside = scrollY >= from - 1 && scrollY < to - 2;
    if (event.deltaY <= 0 || !inside || event.ctrlKey) {
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    event.preventDefault();
    const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 36 : event.deltaY;
    if (!frame) goal = place = scrollY;
    // Never far ahead, so that the page stops soon after the wheel does.
    goal = Math.min(to, goal + pixels, place + innerHeight * 0.45);
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  }

  addEventListener('wheel', onWheel, { passive: false });
  return () => {
    cancelAnimationFrame(frame);
    removeEventListener('wheel', onWheel);
  };
}
