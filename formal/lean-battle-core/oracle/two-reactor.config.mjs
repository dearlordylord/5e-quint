import fs from "node:fs";
import { defineConfig } from "vitest/config";
const hit =
  "globalThis.__twoReactorFaultHits = (globalThis.__twoReactorFaultHits ?? 0) + 1";
const guard =
  "if (mover === undefined || combatantIsDeadOrUnconscious(state, mover)) {";
const plants = {
  "prune-prone": {
    file: "/packages/battle-runtime/src/battle-reducer/interrupt-execution.ts",
    from: guard,
    to: `if (mover === undefined || combatantIsDeadOrUnconscious(state, mover) || (hasCondition(combatantConditions(state, mover), "prone") && (${hit}, true))) {`,
  },
  "keep-unconscious": {
    file: "/packages/battle-runtime/src/battle-reducer/interrupt-execution.ts",
    from: guard,
    to: `if (mover === undefined || (${hit}, false)) {`,
  },
  "wrong-responder": {
    file: "/packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts",
    from: "? spendOpportunityAttackReaction(state, responderId)",
    to: `? spendOpportunityAttackReaction(state, state.combatants.get(responderId)?.origin.kind === "character" ? (${hit}, [...state.combatants.values()].find(c => c.origin.kind === "statBlock").combatantId) : responderId)`,
  },
};
const name = process.env.TWO_REACTOR_FAULT;
if (name && !plants[name]) throw new Error(`Unknown fault ${name}`);
const plant = plants[name];
export default defineConfig({
  plugins: plant
    ? [
        {
          name: "two-reactor-fault",
          enforce: "pre",
          transform(source, id) {
            if (!id.endsWith(plant.file)) return;
            const matches = source.split(plant.from).length - 1;
            if (matches !== 1)
              throw new Error(`${name}: expected one branch, got ${matches}`);
            if (process.env.TWO_REACTOR_PATCH_RECEIPT)
              fs.writeFileSync(
                process.env.TWO_REACTOR_PATCH_RECEIPT,
                JSON.stringify({ name, source: id, matches }) + "\n",
              );
            return { code: source.replace(plant.from, plant.to), map: null };
          },
        },
      ]
    : [],
  test: { maxWorkers: 1, pool: "forks", isolate: false },
});
