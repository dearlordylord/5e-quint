import fs from "node:fs";
import { defineConfig } from "vitest/config";
const plants = {
  "free-plants": {
    file: "/packages/battle-runtime/src/battle-reducer/movement-areas.ts",
    from: "effectExtraCostPerFoot: price - 1,",
    to: "effectExtraCostPerFoot: (globalThis.__movementOrdersFaultHits = (globalThis.__movementOrdersFaultHits ?? 0) + 1, 0),",
  },
  "retained-orders": {
    file: "/packages/battle-runtime/src/battle-reducer/summoned-creature-orders.ts",
    from: '? combatantsWithOrders(combatants, [actorId], "none")',
    to: "? (globalThis.__movementOrdersFaultHits = (globalThis.__movementOrdersFaultHits ?? 0) + 1, combatants)",
  },
  "missing-dodge": {
    file: "/packages/battle-runtime/src/battle-reducer/summoned-creature-orders.ts",
    from: "battleStateAfterDodgeAction(state, creature),",
    to: "(globalThis.__movementOrdersFaultHits = (globalThis.__movementOrdersFaultHits ?? 0) + 1, Result.succeed(state)),",
  },
};
const name = process.env.MOVEMENT_ORDERS_FAULT;
if (name && !plants[name]) throw new Error(`Unknown fault ${name}`);
const plant = plants[name];
export default defineConfig({
  plugins: plant
    ? [
        {
          name: "movement-orders-fault",
          enforce: "pre",
          transform(source, id) {
            if (!id.endsWith(plant.file)) return;
            const matches = source.split(plant.from).length - 1;
            if (matches !== 1)
              throw new Error(
                `${name}: expected one source branch, got ${matches}`,
              );
            if (process.env.MOVEMENT_ORDERS_PATCH_RECEIPT)
              fs.writeFileSync(
                process.env.MOVEMENT_ORDERS_PATCH_RECEIPT,
                JSON.stringify({ name, source: id, matches }) + "\n",
              );
            return { code: source.replace(plant.from, plant.to), map: null };
          },
        },
      ]
    : [],
  test: { maxWorkers: 1, pool: "forks", isolate: false },
});
