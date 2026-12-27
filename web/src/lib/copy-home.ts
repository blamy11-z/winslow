// An opened letter as one file that needs neither this site nor a network: the words, the photo and the voice.
import { longDay } from './format.ts';
import { SAFE_MEDIA } from './media.ts';
import type { Content, Picture } from './sealing.ts';

const SIGNS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Letters come from strangers. In the file their words are words and nothing else. */
const plain = (text: string) => text.replace(/[&<>"']/g, (sign) => SIGNS[sign]!);

function inFile(media: Picture | undefined): string {
  if (!media || !SAFE_MEDIA.test(media.type)) return '';
  let bytes = '';
  for (const byte of media.bytes) bytes += String.fromCharCode(byte);
  return `data:${media.type};base64,${btoa(bytes)}`;
}

export interface Read {
  id: number;
  title: string;
  greeting: string;
  from: string;
  sealedAt: number;
  opensAt: number;
  content: Content;
}

export function letterFile({ id, title, greeting, from, sealedAt, opensAt, content }: Read): string {
  const photo = inFile(content.photo);
  const voice = inFile(content.voice);
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${plain(title)}</title>
<style>
  body { margin: 0; background: #ede2ce; color: #241c16; font: 21px/1.58 Georgia, serif; }
  main { max-width: 34em; margin: 0 auto; padding: 12vh 24px; }
  h1 { font-size: 36px; font-weight: 400; line-height: 1.2; }
  div { white-space: pre-wrap; overflow-wrap: anywhere; }
  img { display: block; max-width: 100%; margin-top: 40px; }
  audio { display: block; width: 100%; margin-top: 40px; }
  footer { margin-top: 48px; font-size: 16px; color: #6f6153; }
</style>
<main>
${greeting ? `<h1 dir="auto">${plain(greeting)}</h1>\n` : ''}<div dir="auto">${plain(content.text)}</div>
${photo ? `<img src="${photo}" alt="Sealed with the letter">\n` : ''}${voice ? `<audio controls src="${voice}"></audio>\n` : ''}<footer>${from ? `<b dir="auto">${plain(from)}</b><br>` : ''}Letter ${id}. Sealed ${longDay(sealedAt)}, opened on or after ${longDay(opensAt)}.</footer>
</main>
</html>
`;
}
