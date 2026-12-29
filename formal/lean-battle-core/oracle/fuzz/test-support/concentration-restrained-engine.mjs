// Test-only pass-through. Calls and returned runtime data are never changed.
import { pathToFileURL } from 'node:url';
const real = await import(pathToFileURL(process.env.CONCENTRATION_RESTRAINED_REAL_ENGINE).href);
export const { sdk, cc, gameFacts, types } = real;
export const transactions = [];
export const br = {
  ...real.br,
  settleBattleRuntimeTransaction(input) {
    const result = real.br.settleBattleRuntimeTransaction(input);
    transactions.push({ input, result });
    return result;
  },
};
