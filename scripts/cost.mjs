// What sealing a letter cost, and what the same letter would cost today on the test network and on Stellar's main one.
//
//   node scripts/cost.mjs <transaction hash> ...
//
// Nearly all of the price is rent for the one small entry a letter leaves in the contract. Rent depends on how much the
// whole network stores, and it climbs steeply once that is over a target, so the price is worked out from the size of
// the entry and the settings that each network has right now.

import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const web = createRequire(new URL('../web/package.json', import.meta.url));
const { Server } = await import(pathToFileURL(web.resolve('@stellar/stellar-sdk/rpc')));
const { xdr } = await import(pathToFileURL(web.resolve('@stellar/stellar-sdk/base')));

const NETWORKS = { test: 'https://soroban-testnet.stellar.org', main: 'https://mainnet.sorobanrpc.com' };
/** The contract keeps a letter's entry alive for 30 days, or for the shortest time the network allows if that is longer. */
const KEPT_FOR = (30 * 86_400) / 5;

async function pricesOf(url) {
  const ids = ['configSettingContractLedgerCostV0', 'configSettingLiveSorobanStateSizeWindow', 'configSettingStateArchival'];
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
  const { minPersistentTtl, persistentRentRateDenominator } = settings.find((setting) => setting.stateArchivalSettings).stateArchivalSettings;
  const rent = (bytes) => ((bytes / 1024) * Math.max(1000, rate) * Math.max(KEPT_FOR, Number(minPersistentTtl))) / Number(persistentRentRateDenominator);
  return { size, target, rate: Math.max(1000, rate), rent };
}

const [test, main] = await Promise.all([pricesOf(NETWORKS.test), pricesOf(NETWORKS.main)]);
for (const [name, { size, target, rate }] of Object.entries({ test, main })) {
  console.log(`${name} network: stores ${(size / 1e9).toFixed(2)} GB of ${(target / 1e9).toFixed(0)} GB, rent ${Math.round(rate).toLocaleString('en-US')} stroops per KB`);
}
const server = new Server(NETWORKS.test);
for (const hash of process.argv.slice(2)) {
  const found = await server.getTransaction(hash);
  if (found.status !== 'SUCCESS') { console.log(`${hash.slice(0, 10)}: ${found.status}. The test network forgets transactions after seven days.`); continue; }
  const meta = Object.values(found.resultMetaXdr).find((part) => part?.sorobanMeta);
  const paid = Number(found.resultXdr.feeCharged);
  const rest = paid - Number(meta.sorobanMeta.ext.v1.rentFeeCharged);
  const bytes = meta.operations
    .flatMap((operation) => operation.changes)
    .filter((change) => change.created?.data.type === 'contractData')
    .reduce((sum, { created }) => sum + created.toXdr().length, 0);
  const today = ({ rent }) => `${((rest + rent(bytes)) / 1e7).toFixed(2)} XLM`;
  console.log(`${hash.slice(0, 10)}: paid ${(paid / 1e7).toFixed(2)} XLM for an entry of ${bytes} bytes; today ${today(test)} on the test network, ${today(main)} on the main network`);
}
