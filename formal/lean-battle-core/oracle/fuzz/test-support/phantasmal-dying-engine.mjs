// Transparent call counter; no input, state, or result is changed.
import { pathToFileURL } from 'node:url';
const actual = await import(pathToFileURL(process.env.PHANTASMAL_REAL_ENGINE).href);
export const { sdk, cc, gameFacts, types } = actual;
export let transactionCalls = 0;
export const br = { ...actual.br, settleBattleRuntimeTransaction(input) {
  transactionCalls++;
  return actual.br.settleBattleRuntimeTransaction(input);
} };
