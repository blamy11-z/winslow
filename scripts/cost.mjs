// What sealing a letter costs: paid on the test network, and worked out for Stellar's main network.
//
//   node scripts/cost.mjs <transaction hash> ...
//
// Every price is the same on both networks except rent. Rent depends on how much the whole network stores, and it
// climbs steeply once that is over a target. The test network is over its target, the main network is not.

import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const web = createRequire(new URL('../web/package.json', import.meta.url));
const { Server } = await import(pathToFileURL(web.resolve('@stellar/stellar-sdk/rpc')));
const { xdr } = await import(pathToFileURL(web.resolve('@stellar/stellar-sdk/base')));

const NETWORKS = { test: 'https://soroban-testnet.stellar.org', main: 'https://mainnet.sorobanrpc.com' };
/** Ledgers a letter is paid for when it is sealed: 30 days on the test network, the minimum of 120 days on the main one. */
const PAID_FOR = { test: (30 * 86_400) / 5, main: 2_073_600 };

async function rentRate(url) {
  const ids = ['configSettingContractLedgerCostV0', 'configSettingLiveSorobanStateSizeWindow'];
  const keys = ids.map((id) => xdr.LedgerKey.configSetting(new xdr.LedgerKeyConfigSetting({ configSettingId: xdr.ConfigSettingId[id] ?? id })));
  const { entries } = await new Server(url).getLedgerEntries(...keys);
  const settings = entries.map((entry) => entry.val.configSetting);
  const cost = settings.find((setting) => setting.contractLedgerCost).contractLedgerCost;
  const sizes = settings.find((setting) => setting.liveSorobanStateSizeWindow).liveSorobanStateSizeWindow.map(Number);
  const size = sizes.reduce((sum, one) => sum + one, 0) / sizes.length;
  const target = Number(cost.sorobanStateTargetSizeBytes);
  const low = Number(cost.rentFee1KbSorobanStateSizeLow);
  const high = Number(cost.rentFee1KbSorobanStateSizeHigh);
  const growth = Number(cost.sorobanStateRentFeeGrowthFactor);
  const rate = size < target ? low + ((high - low) * size) / target : high + (growth * (high - low) * (size - target)) / target;
  return { size, target, rate: Math.max(1000, rate) };
}

const [test, main] = await Promise.all([rentRate(NETWORKS.test), rentRate(NETWORKS.main)]);
for (const [name, { size, target, rate }] of Object.entries({ test, main })) {
  console.log(`${name} network: stores ${(size / 1e9).toFixed(2)} GB of ${(target / 1e9).toFixed(0)} GB, rent ${Math.round(rate).toLocaleString('en-US')} stroops per KB`);
}
const server = new Server(NETWORKS.test);
for (const hash of process.argv.slice(2)) {
  const found = await server.getTransaction(hash);
  if (found.status !== 'SUCCESS') { console.log(`${hash}: ${found.status}`); continue; }
  const { feeCharged } = found.resultXdr;
  const meta = found.resultMetaXdr;
  const soroban = Object.values(meta).find((part) => part?.sorobanMeta)?.sorobanMeta;
  const rent = Number(soroban.ext.v1.rentFeeCharged);
  const rest = Number(feeCharged) - rent;
  const there = rest + rent * (main.rate / test.rate) * (PAID_FOR.main / PAID_FOR.test);
  console.log(`${hash.slice(0, 10)}: paid ${(Number(feeCharged) / 1e7).toFixed(2)} XLM (rent ${(rent / 1e7).toFixed(2)}, the rest ${(rest / 1e7).toFixed(4)}); on the main network about ${(there / 1e7).toFixed(3)} XLM`);
}
