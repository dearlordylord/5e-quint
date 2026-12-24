import {
  battleId,
  type BattleFill,
  type BattleHole,
  cantripSpellInvocationRef,
} from "@dnd/battle-runtime";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  battleResolutionHolesForTest,
  objectTargetFill,
  skeletonId,
  spellRecord,
  targetFill,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import { releaseReadiedSpellAfterHit } from "../../../battle-runtime/src/readied-object-spell.test-support.ts";
import { IMPOSSIBLE_READIED_SPELL_INSTRUCTION } from "../battle-table-fact-instructions.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";

const releasedFireBolt = () =>
  battleResolutionHolesForTest(
    releaseReadiedSpellAfterHit({
      battleIdValue: battleId("readied-spell-target-input"),
      spells: { cantrips: [spellRecord("fire_bolt")], preparedSpells: [] },
      invocation: cantripSpellInvocationRef("fire_bolt", "spellAttackDamage"),
    }).releaseStart,
  );

const RELEASE_FACTS: readonly string[] = [
  "spellTarget",
  "spellObjectTarget",
  "spellObjectTargetSight",
  "rangedAttackEnemyProximity",
];

/** The facts the question asks for, with the target at 130 of 120 feet. */
function outOfRange<
  Fill extends Extract<
    BattleFill,
    { readonly kind: "targetChoice" | "objectTargetChoice" }
  >,
>(fill: Fill) {
  return {
    ...fill,
    spatialFacts: (fill.spatialFacts ?? [])
      .filter(({ kind }) => RELEASE_FACTS.includes(kind))
      .map((fact) =>
        fact.kind === "spellTarget" || fact.kind === "spellObjectTarget"
          ? { ...fact, distanceFeet: movementFeet(130) }
          : fact,
      ),
  };
}

function admits(hole: BattleHole, fill: unknown): boolean {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected input guidance.");
  return createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidance.fillSchema, "released spell's target"),
  )(fill).valid;
}

test("a released spell's question takes the true distance of a target out of range", () => {
  const holes = releasedFireBolt();
  expect(holes.map(({ kind }) => kind)).toEqual([
    "targetChoice",
    "objectTargetChoice",
  ]);
  for (const hole of holes) {
    const [guidance] = battleInputGuidance(hole);
    expect(guidance?.instructions).toContain(
      IMPOSSIBLE_READIED_SPELL_INSTRUCTION,
    );
    if (hole.kind === "targetChoice") {
      const { spellTargetSpatialFactRequest: asked, ...question } = hole;
      if (asked === undefined) throw new Error("Expected a spell target.");
      const { endsReactionIfImpossible: _announced, ...cast } = asked;
      const fill = outOfRange(targetFill(hole, skeletonId));
      expect(admits(hole, fill)).toBe(true);
      expect(
        admits({ ...question, spellTargetSpatialFactRequest: cast }, fill),
      ).toBe(false);
    }
    if (hole.kind === "objectTargetChoice")
      expect(
        admits(
          hole,
          outOfRange(
            objectTargetFill({
              hole,
              rangeFeet: movementFeet(120),
              distanceFeet: movementFeet(5),
            }),
          ),
        ),
      ).toBe(true);
  }
});
