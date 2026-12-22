import { expect, test } from 'vitest';
import { compress, expand } from './curve.ts';

test('a signature survives being written out and shortened again', () => {
  const signature = 'b44679b9a59af2ec876b1a6b1ad52ea9b1615fc3982b19576350f93447cb1125e342b73a8dd2bacbe47e4b6b63ed5e39';
  expect(expand(signature)).toHaveLength(96);
  expect(compress(expand(signature))).toBe(signature);
});
