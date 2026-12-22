// Blur and Mirror Image ask about the attacker's special senses, and the battle
// owns those: a character's come from its features through the runtime session.
// Every attack route has to read them, the Reaction and follow-up ones too.
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackRollFill,
  goblinId,
  skeletonId,
} from "./battle-runtime.test-support.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import {
  fireBoltUnitId,
  iceKnifeUnitId,
  scorchingRayUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  attackOnWizard,
  battleTable,
  fighterBattle,
  followUpAttackRoll,
  opportunityAttackRoll,
  SENSE_RANGE_FEET,
  type SpecialSense,
  WEAPON_ATTACK_ROUTES,
  weaponAttackRoll,
  withDefense,
} from "./weapon-attack-routes.test-support.ts";

const BLUR_ROLL_MODES = [
  { sense: undefined, rollMode: "disadvantage" },
  { sense: "blindsight", rollMode: undefined },
  { sense: "truesight", rollMode: undefined },
] as const;

test.each(BLUR_ROLL_MODES)(
  "a weapon attack by a character with $sense against Blur rolls $rollMode",
  ({ sense, rollMode }) => {
    const table = battleTable(
      fighterBattle({ sense, defenderId: goblinId, defense: "blur" }),
    );
    expect(weaponAttackRoll(table, goblinId).roll.rollMode).toBe(rollMode);
  },
);

test.each(BLUR_ROLL_MODES)(
  "an Opportunity Attack by a character with $sense against Blur rolls $rollMode",
  ({ sense, rollMode }) => {
    const table = battleTable(
      fighterBattle({
        sense,
        defenderId: goblinId,
        defense: "blur",
        fighterInitiative: 1,
      }),
    );
    expect(opportunityAttackRoll(table, goblinId).roll.rollMode).toBe(rollMode);
  },
);

test.each(
  BLUR_ROLL_MODES.flatMap((row) => [
    { ...row, followUp: "Horde Breaker" as const },
    { ...row, followUp: "Cleave" as const },
  ]),
)(
  "a $followUp attack by a character with $sense against Blur rolls $rollMode",
  ({ sense, rollMode, followUp }) => {
    const table = battleTable(
      fighterBattle({
        sense,
        defenderId: skeletonId,
        defense: "blur",
        followUp,
      }),
    );
    expect(followUpAttackRoll(table, followUp, skeletonId).roll.rollMode).toBe(
      rollMode,
    );
  },
);

/** A spell attack from 60 feet or nearer, up to its attack roll. */
function spellAttack(input: {
  readonly spellId: string;
  readonly sense: SpecialSense | undefined;
  readonly defense: "blur" | "mirrorImage";
  readonly distanceFeet: number;
}) {
  const session = spellBattle({
    cantrips: [spellRecord(fireBoltUnitId)],
    preparedSpells: [
      spellRecord(scorchingRayUnitId),
      spellRecord(iceKnifeUnitId),
    ],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
    ],
    casterClassLevels: [{ className: "wizard", level: 3 }],
    casterUnitRefs:
      input.sense === undefined
        ? []
        : [
            {
              unit: senseFeature(input.sense, SENSE_RANGE_FEET),
              supportProfiles: [],
            },
          ],
  });
  const defended = battleRuntimeSessionForTest({
    ...session,
    state: withDefense(session.state, spellTargetId, input.defense),
  });
  const table = battleTable(defended);
  const act = spellAct({ session: defended, spellId: input.spellId });
  const fills = act.initialHoles
    .filter((hole) => hole.kind === "targetChoice")
    .map((hole) => {
      const fill = spellTargetFill(
        hole,
        input.spellId,
        spellCasterId,
        spellTargetId,
      );
      return {
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
          fact.kind === "spellTarget"
            ? {
                ...fact,
                distanceFeet: movementFeet(input.distanceFeet),
                cover: "none" as const,
              }
            : fact,
        ),
      };
    });
  const roll = table.hole(table.answer(act.subject, ...fills), "attackRoll");
  return { table, subject: act.subject, roll };
}

test.each([
  { sense: undefined, distanceFeet: 30, rollMode: "disadvantage" },
  { sense: "blindsight", distanceFeet: 30, rollMode: undefined },
  { sense: "blindsight", distanceFeet: 35, rollMode: "disadvantage" },
  { sense: "truesight", distanceFeet: 30, rollMode: undefined },
  { sense: "truesight", distanceFeet: 35, rollMode: "disadvantage" },
] as const)(
  "a spell attack at $distanceFeet feet by a caster with $sense against Blur rolls $rollMode",
  ({ rollMode, ...input }) => {
    expect(
      spellAttack({ ...input, spellId: fireBoltUnitId, defense: "blur" }).roll
        .rollMode,
    ).toBe(rollMode);
  },
);

const MIRROR_IMAGE_INTERCEPTS = [
  { sense: undefined, intercepts: true },
  { sense: "blindsight", intercepts: false },
  { sense: "truesight", intercepts: false },
] as const;

test.each(
  [fireBoltUnitId, scorchingRayUnitId, iceKnifeUnitId].flatMap((spellId) =>
    MIRROR_IMAGE_INTERCEPTS.map((row) => ({ ...row, spellId })),
  ),
)(
  "$spellId past the range of a caster's $sense meets Mirror Image: $intercepts",
  ({ spellId, sense, intercepts }) => {
    const { table, subject, roll } = spellAttack({
      spellId,
      sense,
      defense: "mirrorImage",
      distanceFeet: 60,
    });
    const next = table.hole(
      table.answer(
        subject,
        attackRollFill(roll, { total: 20, naturalD20: 15 }),
      ),
      "rolledDice",
    );
    expect("duplicateHitInterceptionRoll" in next).toBe(intercepts);
  },
);

test.each(
  WEAPON_ATTACK_ROUTES.flatMap((route) =>
    MIRROR_IMAGE_INTERCEPTS.map((row) => ({ ...row, route })),
  ),
)(
  "$route by a character with $sense meets Mirror Image: $intercepts",
  ({ route, sense, intercepts }) => {
    const { table, subject, roll } = attackOnWizard(route, { sense });
    const next = table.hole(
      table.answer(
        subject,
        attackRollFill(roll, { total: 20, naturalD20: 15 }),
      ),
      "rolledDice",
    );
    expect("duplicateHitInterceptionRoll" in next).toBe(intercepts);
  },
);
