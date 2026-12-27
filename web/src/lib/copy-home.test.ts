import { expect, test } from 'vitest';
import { letterFile, type Read } from './copy-home.ts';

const letter: Read = {
  id: 8, title: 'For Emma', greeting: 'Dear Emma,', from: 'Dad', sealedAt: Date.UTC(2026, 11, 22, 18), opensAt: Date.UTC(2044, 11, 22, 18),
  content: { text: 'You sneezed twice.' },
};

test('the copy holds the words, the photo and the voice', () => {
  const file = letterFile({ ...letter, content: { ...letter.content, photo: { type: 'image/webp', bytes: new Uint8Array([1, 2, 3]) }, voice: { type: 'audio/webm', bytes: new Uint8Array([4, 5]) } } });
  for (const part of ['Dear Emma,', 'You sneezed twice.', 'Dad', 'data:image/webp;base64,AQID', 'data:audio/webm;base64,BAU=', '2044']) expect(file).toContain(part);
});

test('what a stranger wrote stays text', () => {
  const evil = '<script>alert(1)</script><img src=x onerror="alert(1)">';
  const file = letterFile({ ...letter, title: evil, greeting: evil, from: evil, content: { text: evil, photo: { type: 'image/svg+xml"><script>', bytes: new Uint8Array([1]) } } });
  expect(file).not.toMatch(/<script|<img|<audio|image\/svg/);
  expect(file.match(/&lt;script&gt;alert\(1\)/g)).toHaveLength(4);
});
