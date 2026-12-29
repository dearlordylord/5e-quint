// Test-only pass-through: capture actual runtime transactions without changing
// their inputs, returned observations or production execution.
import { pathToFileURL } from 'node:url';
const real = await import(pathToFileURL(process.env.HORDE_REAL_ENGINE).href);
export const { sdk, cc, types, gameFacts } = real;
export const transactions = [];
export const br = {
  ...real.br,
  settleBattleRuntimeTransaction(input) {
    const result = real.br.settleBattleRuntimeTransaction(input);
    transactions.push({ input, result });
    return result;
  },
};
