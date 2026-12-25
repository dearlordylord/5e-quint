// What the table answers about a creature that a spell's hit pushes away.
import { Schema } from "effect";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

/** The target's answer, from beside this creature, which sees the attacker. */
export const besideEnemy =
  (enemyId: string, answer: Answer): Answer =>
  (hole) => {
    const fill = answer(hole);
    if (fill === undefined) return undefined;
    const facts = Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
      fill.spatialFacts,
    );
    const enemies = [{ enemyId, distanceFeet: 5, enemyCanSeeAttacker: true }];
    return {
      ...fill,
      spatialFacts: facts.map((fact) =>
        fact.kind === "rangedAttackEnemyProximity"
          ? { ...fact, enemies }
          : fact,
      ),
    };
  };

/** The table's word on where the push left the creature. */
export const forcedMovement = (
  request: Json,
  disposition: Json,
  rest: Json = {},
) => ({
  kind: "attackForcedMovement",
  attackerId: request.pusherId,
  targetId: request.targetId,
  disposition,
  ...rest,
});
