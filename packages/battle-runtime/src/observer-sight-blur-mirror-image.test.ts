// Blur and Mirror Image ask about the attacker's special senses, and the battle
// owns those: a character's come from its features through the runtime session.
// Every attack route has to read them, the Reaction and follow-up ones too.
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackTargetFill,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  damageRollFillWithGroups,
  elapsedTimeTicks,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  greataxeWeaponMasterySelections,
  huntersPreyUnitRef,
  interruptDecisionFill,
  masteryCleaveUnitRefs,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testGreataxeAttack,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import { senseFeature } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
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

type SpecialSense = "blindsight" | "truesight";
const SENSE_RANGE_FEET = 30;

function withDefense(
  state: BattleState,
  ownerId: CombatantId,
  defense: "blur" | "mirrorImage",
): BattleState {
  const source = {
    sourceProcedureRef: battleProcedureExecutionRefForTest(defense),
    sourceCombatantId: ownerId,
    expiresAt: {
      kind: "duration" as const,
      durationTicks: elapsedTimeTicks(10),
    },
  };
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId,
    effect:
      defense === "blur"
        ? {
            ...source,
            kind: "perceptionGatedAttackRollDefense",
            expiresAt: { kind: "concentration", combatantId: ownerId },
          }
        : {
            ...source,
            kind: "duplicateHitInterception",
            remainingDuplicates: 3,
          },
  });
}

/** Plays one transaction at a time, the way a host does. */
function battleTable(initial: BattleRuntimeSession) {
  let session = initial;
  let transaction: Parameters<
    typeof settleBattleRuntimeTransaction
  >[0]["transaction"] = null;
  const settle = (
    operation: Parameters<
      typeof settleBattleRuntimeTransaction
    >[0]["operation"],
  ) => {
    const result = settleBattleRuntimeTransaction({
      session,
      transaction,
      operation,
    });
    if (result.tag !== "needsHoles")
      throw new Error(`Expected more holes, got ${JSON.stringify(result)}`);
    session = result.resolution.session;
    transaction = result.transaction;
    return result.resolution.envelope.frontier;
  };
  type Frontier = ReturnType<typeof settle>;
  return {
    state: () => session.state,
    answer: (subject: BattleSubject, ...fills: readonly BattleFill[]) =>
      settle({ kind: "ordinarySubject", subject, fills }),
    decide: (
      fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>,
    ) => settle({ kind: "interruptDecision", fill }),
    hole: <Kind extends BattleHole["kind"]>(frontier: Frontier, kind: Kind) => {
      if (frontier.kind !== "holes")
        throw new Error(`Expected holes, got ${frontier.kind}.`);
      return findHole(frontier.holes, kind);
    },
  };
}

function fighterBattle(input: {
  readonly sense: SpecialSense | undefined;
  readonly defenderId: CombatantId;
  readonly defense: "blur" | "mirrorImage";
  readonly fighterInitiative?: number;
  readonly cleaves?: boolean;
}): BattleRuntimeSession {
  const session = startBattleSessionRight({
    battleId: battleId("battle:observer-sight-blur-mirror-image"),
    combatants: [
      characterSeed({
        initiative: input.fighterInitiative ?? 20,
        ...(input.cleaves === true
          ? {
              weaponMasteries: greataxeWeaponMasterySelections(),
              attack: testGreataxeAttack(),
            }
          : {}),
        characterUnitRefs: [
          ...(input.cleaves === true
            ? masteryCleaveUnitRefs()
            : [huntersPreyUnitRef("hordeBreaker")]),
          ...(input.sense === undefined
            ? []
            : [
                {
                  unit: senseFeature(input.sense, SENSE_RANGE_FEET, "fighter"),
                  supportProfiles: [],
                },
              ]),
        ],
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Second Target",
        initiative: 9,
      }),
    ],
  });
  return battleRuntimeSessionForTest({
    ...session,
    state: withDefense(session.state, input.defenderId, input.defense),
  });
}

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
    const subject = fighterAttackSubject(table.state(), "Longsword");
    const roll = table.hole(
      table.answer(
        subject,
        attackTargetFill(
          attackInitialTargetHole(table.state(), subject),
          fighterId,
          goblinId,
        ),
      ),
      "attackRoll",
    );
    expect(roll.rollMode).toBe(rollMode);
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
    const selection = attackExecutionSelectionForSubjectForTest(
      fighterAttackSubject(table.state(), "Longsword"),
    );
    const move: BattleSubject = {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "move",
    };
    const movement = table.hole(table.answer(move), "movement");
    table.answer(
      move,
      movementFill(movement, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: fighterId,
            distanceFeet: movementFeet(5),
            ...selection,
          },
        ],
      }),
    );
    const pending = battleFrontierInterruptDecisionForState(table.state());
    const choice = pending?.choices.find(
      (candidate) =>
        candidate.kind === "nestedProcedure" &&
        candidate.subject.command === "opportunityAttack" &&
        candidate.subject.procedureRef === selection.procedureRef,
    );
    if (pending == null || choice?.kind !== "nestedProcedure")
      throw new Error("Expected the Fighter's Opportunity Attack.");
    const roll = table.hole(
      table.decide(
        interruptDecisionFill(pending.decisionHole, {
          kind: "resolve",
          responderId: fighterId,
          choice: opportunityAttackProcedureSelectionForTest(choice),
        }),
      ),
      "attackRoll",
    );
    expect(roll.rollMode).toBe(rollMode);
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
    const cleaves = followUp === "Cleave";
    const table = battleTable(
      fighterBattle({
        sense,
        defenderId: skeletonId,
        defense: "blur",
        cleaves,
      }),
    );
    const subject = fighterAttackSubject(
      table.state(),
      cleaves ? "Greataxe" : "Longsword",
    );
    const selection = attackExecutionSelectionForSubjectForTest(subject);
    const roll = table.hole(
      table.answer(
        subject,
        attackTargetFill(
          attackInitialTargetHole(table.state(), subject),
          fighterId,
          goblinId,
        ),
      ),
      "attackRoll",
    );
    const damage = table.hole(
      table.answer(
        subject,
        attackRollFill(roll, { total: 15, naturalD20: 14 }),
      ),
      "rolledDice",
    );
    const decision = table.hole(
      table.answer(subject, damageRollFillWithGroups(damage, [[1]])),
      "unitFeatureDecision",
    );
    expect(decision.label).toBe(`Use ${followUp}`);
    const target = table.hole(
      table.answer(subject, unitFeatureDecisionFill(decision, "use")),
      "targetChoice",
    );
    const followUpRoll = table.hole(
      table.answer(
        subject,
        targetFill(target, skeletonId, [
          attackTargetSpatialFact(fighterId, skeletonId, selection),
          cleaves
            ? {
                kind: "cleaveSecondTargetWithin5FeetOfFirstTarget",
                attackerId: fighterId,
                firstTargetId: goblinId,
                secondTargetId: skeletonId,
              }
            : {
                kind: "hordeBreakerSecondTargetEligible",
                attackerId: fighterId,
                sourceProcedureRef:
                  battleProcedureExecutionRefForSpellHoleForTest(target),
                originalTargetId: goblinId,
                secondTargetId: skeletonId,
              },
        ]),
      ),
      "attackRoll",
    );
    expect(followUpRoll.rollMode).toBe(rollMode);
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

test.each(MIRROR_IMAGE_INTERCEPTS)(
  "a weapon attack by a character with $sense meets Mirror Image: $intercepts",
  ({ sense, intercepts }) => {
    const table = battleTable(
      fighterBattle({ sense, defenderId: goblinId, defense: "mirrorImage" }),
    );
    const subject = fighterAttackSubject(table.state(), "Longsword");
    const roll = table.hole(
      table.answer(
        subject,
        attackTargetFill(
          attackInitialTargetHole(table.state(), subject),
          fighterId,
          goblinId,
        ),
      ),
      "attackRoll",
    );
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
