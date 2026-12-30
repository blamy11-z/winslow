// A letter that is still being written. It stays in this tab only, so that a reload does not cost anyone their words.
import type { Choice } from './presets.ts';
import type { Picture } from './sealing.ts';

const DRAFT = 'winslow.draft';

export interface Words {
  to?: string;
  from?: string;
  text?: string;
}

export function savedDraft(): Words {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}') as Words;
  } catch {
    return {};
  }
}

export function saveDraft(words: Words): void {
  try {
    sessionStorage.setItem(DRAFT, JSON.stringify(words));
  } catch {
    // Without storage a reload loses the draft, and nothing else.
  }
}

/** What does not fit into the storage of a tab. It stays until the page is reloaded, so that going back costs nothing. */
export const added: { photo?: File | undefined; voice?: Picture | undefined; recording?: boolean } = {};

const PACK = 'winslow.pack';

/** Puts the photo and the recording aside for a reload that the site itself needs. They stay on this device, and only until the page is back. */
export async function packAdded(): Promise<boolean> {
  const { photo, voice, recording } = added;
  if (recording) return false;
  if (!photo && !voice) return true;
  try {
    const box = await caches.open(PACK);
    if (photo) await box.put('/photo', new Response(photo, { headers: { 'content-type': photo.type, 'x-name': encodeURIComponent(photo.name) } }));
    if (voice) await box.put('/voice', new Response(new Blob([voice.bytes as BlobPart]), { headers: { 'content-type': voice.type } }));
    sessionStorage.setItem(PACK, 'yes');
    return true;
  } catch {
    return false;
  }
}

/** Brings them back, before the page is drawn. */
export async function unpackAdded(): Promise<void> {
  try {
    if (!sessionStorage.getItem(PACK)) return;
    sessionStorage.removeItem(PACK);
    const box = await caches.open(PACK);
    const [photo, voice] = await Promise.all([box.match('/photo'), box.match('/voice')]);
    const typeOf = (kept: Response) => kept.headers.get('content-type') ?? '';
    if (photo) added.photo = new File([await photo.arrayBuffer()], decodeURIComponent(photo.headers.get('x-name') ?? 'photo'), { type: typeOf(photo) });
    if (voice) added.voice = { type: typeOf(voice), bytes: new Uint8Array(await voice.arrayBuffer()) };
    await caches.delete(PACK);
  } catch {
    // The words, the day and the money are kept in another place.
  }
}

export interface Choices {
  gift: number | null;
  money: boolean;
  choice: Choice;
  own: string;
  everyone: boolean;
  title: string;
}

const CHOSEN = 'winslow.chosen';

/** The day, the money and the title, by the reason the letter was started with. Like the words they outlive a reload: a day that quietly changes is worse than an empty field. */
export const chosen = new Map<string, Choices>(savedChoices());

function savedChoices(): [string, Choices][] {
  try {
    return JSON.parse(sessionStorage.getItem(CHOSEN) ?? '[]') as [string, Choices][];
  } catch {
    return [];
  }
}

export function keepChoices(reason: string, choices: Choices): void {
  chosen.set(reason, choices);
  try {
    sessionStorage.setItem(CHOSEN, JSON.stringify([...chosen]));
  } catch {
    // Without storage they last until the page is reloaded.
  }
}

export function dropDraft(): void {
  added.photo = added.voice = undefined;
  chosen.clear();
  try {
    sessionStorage.removeItem(DRAFT);
    sessionStorage.removeItem(CHOSEN);
  } catch {
    // Nothing was saved then.
  }
}
