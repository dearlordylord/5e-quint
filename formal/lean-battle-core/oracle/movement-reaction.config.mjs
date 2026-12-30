import fs from "node:fs";
import { defineConfig } from "vitest/config";
const count =
  "globalThis.__movementReactionFaultHits = (globalThis.__movementReactionFaultHits ?? 0) + 1";
const plants = {
  "ignore-budget": {
    file: "/packages/battle-runtime/src/battle-reducer/movement-procedures.ts",
    from: "if (Number(movementCostFeet) > Number(movementBudgetFeet)) {",
    to: `if ((${count}, false)) {`,
  },
  "missing-debit": {
    file: "/packages/battle-runtime/src/battle-reducer/interrupt-lifecycle.ts",
    from: "? spendOpportunityAttackReaction(state, responderId)",
    to: `? (${count}, state)`,
  },
  "move-unconscious": {
    file: "/packages/battle-runtime/src/battle-reducer/battle-movement.ts",
    from: "mover === undefined || !moverCanStillMove(state, mover, movement)",
    to: `mover === undefined || (${count}, false)`,
  },
};
const name = process.env.MOVEMENT_REACTION_FAULT;
if (name && !plants[name]) throw new Error(`Unknown fault ${name}`);
const plant = plants[name];
export default defineConfig({
  plugins: plant
    ? [
        {
          name: "movement-reaction-fault",
          enforce: "pre",
          transform(source, id) {
            if (!id.endsWith(plant.file)) return;
            const matches = source.split(plant.from).length - 1;
            if (matches !== 1)
              throw new Error(`${name}: expected one branch, got ${matches}`);
            if (process.env.MOVEMENT_REACTION_PATCH_RECEIPT)
              fs.writeFileSync(
                process.env.MOVEMENT_REACTION_PATCH_RECEIPT,
                JSON.stringify({ name, source: id, matches }) + "\n",
              );
            return { code: source.replace(plant.from, plant.to), map: null };
          },
        },
      ]
    : [],
  test: { maxWorkers: 1, pool: "forks", isolate: false },
});
