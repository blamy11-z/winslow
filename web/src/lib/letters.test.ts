import { expect, test } from 'vitest';
import deployment from '../../../deployment.json';
import { NETWORK } from './network.ts';

test('the site and deployment.json mean the same contracts', () => {
  const { contracts, passphrase, rpc } = deployment;
  expect(NETWORK).toMatchObject({ passphrase, rpc, letters: contracts.letters.address, testDollar: contracts.testDollar.address });
});
