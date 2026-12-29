// Capture real submissions and results without changing the engine's execution.
import { pathToFileURL } from 'node:url';
const real = await import(pathToFileURL(process.env.REBUKE_FACTS_REAL_ENGINE).href);
export const { sdk, cc, types, gameFacts } = real;
export const transactions = [];
export const br = { ...real.br,
  settleBattleRuntimeTransaction(input) {
    const result = real.br.settleBattleRuntimeTransaction(input);
    transactions.push({ operation: input.operation, result });
    return result;
  },
};
