import { say } from '../lib/state.svelte.ts';

/** Without clipboard access the text itself is shown, so it can still be selected. */
export const copy = (text: string, done: string): Promise<void> => navigator.clipboard.writeText(text).then(() => say(done), () => say(text));
