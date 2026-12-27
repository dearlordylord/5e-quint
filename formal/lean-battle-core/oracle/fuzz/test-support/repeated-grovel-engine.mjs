// Test-only facade: replay an actually offered autonomous Grovel transaction.
// Every repeated call delegates to the real engine with the captured valid input.
import { pathToFileURL } from "node:url";
const real = await import(pathToFileURL(process.env.ORACLE_REAL_ENGINE).href);
export const { sdk, cc, types, gameFacts } = real;
let state;
export function repeatGrovel(total) {
  state = { total, calls: 0, input: null, act: null, output: null };
  return state;
}
export const br = {
  ...real.br,
  discoverBattleActs(session) {
    const acts = real.br.discoverBattleActs(session);
    if (state && !state.act) state.act = acts.find((a) => a.subject.command === "executeCompelledGrovel");
    if (state?.output?.session === session && state.calls < state.total) return [...acts, state.act];
    return acts;
  },
  settleBattleRuntimeTransaction(input) {
    if (state && input.operation.subject?.command === "executeCompelledGrovel") {
      state.input ??= input;
      state.calls++;
      state.output = real.br.settleBattleRuntimeTransaction(state.input);
      if (state.output.tag !== "settled") throw new Error("Grovel fault fixture must settle in the real engine");
      return state.output;
    }
    return real.br.settleBattleRuntimeTransaction(input);
  },
};
