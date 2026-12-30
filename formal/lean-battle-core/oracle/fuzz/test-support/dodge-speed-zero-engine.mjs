// Record actual transactions without changing inputs, state, or results.
import { pathToFileURL } from 'node:url';
const actual = await import(pathToFileURL(process.env.DODGE_REAL_ENGINE).href);
export const { sdk, cc, gameFacts, types } = actual;
export const transactions = [];
export const br = { ...actual.br, settleBattleRuntimeTransaction(input) {
  const result = actual.br.settleBattleRuntimeTransaction(input);
  transactions.push({ input, result });
  return result;
} };
