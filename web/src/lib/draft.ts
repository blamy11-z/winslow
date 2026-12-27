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
export const added: { photo?: File | undefined; voice?: Picture | undefined } = {};

export interface Choices {
  gift: number | null;
  money: boolean;
  choice: Choice;
  own: string;
  everyone: boolean;
  title: string;
}

/** The day, the money and the title, by the reason the letter was started with. */
export const chosen = new Map<string, Choices>();

export function dropDraft(): void {
  added.photo = added.voice = undefined;
  chosen.clear();
  try {
    sessionStorage.removeItem(DRAFT);
  } catch {
    // Nothing was saved then.
  }
}
