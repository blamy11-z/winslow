import { flushSync, mount, unmount } from 'svelte';
import PrintCard from '../parts/PrintCard.svelte';

/** Prints the card of a letter and nothing else of the page. */
export function printCard(props: { id: number; title: string; url: string; opensAt: number }): void {
  const card = mount(PrintCard, { target: document.body, props });
  flushSync();
  document.body.classList.add('printing');
  print();
  document.body.classList.remove('printing');
  void unmount(card);
}
