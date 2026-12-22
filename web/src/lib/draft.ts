// A letter that is still being written. It stays in this tab only, so that a reload does not cost anyone their words.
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

export function dropDraft(): void {
  try {
    sessionStorage.removeItem(DRAFT);
  } catch {
    // Nothing was saved then.
  }
}
