import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import { describe, expect, test } from "vitest";
import { attackPotentialDamageTypes } from "./battle-reducer/statblock-attacks.ts";
import {
  attackDamageDispositionFill,
  attackDamageDispositionHoleAfterFills,
  attackDamageHoleAfterHit,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  attackTargetSpatialFact,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterSeed,
  damageRollFillWithGroups,
  DieRollResult,
  fighterAttackSubject,
  fighterId,
  goblinId,
  huntersPreyUnitRef,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  skeletonId,
  startBattleRight,
  statBlockCreatureInit,
  syntheticClassFeatureForTest,
  targetFill,
  testLongswordAttack,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import type { BattleHole } from "./index.ts";
import {
  ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE,
  battleAttackDamageRiderSupportForUnit,
} from "./unit-feature-support.ts";

type ClassFeatureRecord = Extract<
  UnitRecord,
  { readonly kind: "class_feature" }
>;

/**
 * A synthetic record shaped like Divine Strike: once on each of its owner's
 * turns, a weapon hit on a creature can deal extra dice of a type they choose.
 */
function chosenTypeStrikeRecord(
  overrides: {
    readonly options?: readonly string[];
    readonly filter?: unknown;
  } = {},
): ClassFeatureRecord {
  const record = decodeUnitRecordSync({
    id: "synthetic_chosen_type_strike",
    kind: "class_feature",
    name: "Synthetic Chosen Type Strike",
    className: "cleric",
    acquiredAtLevel: 7,
    provenance: {
      kind: "synthetic-test",
      section: "battle chosen damage type rider fixture",
    },
    mechanics: {
      family: "on_hit_trigger",
      trigger: {
        kind: "attack_outcome",
        on: "attack_hit",
        filter: overrides.filter ?? {
          anyOf: [
            { attackSource: "weapon", target: "creature", turn: "your_turn" },
          ],
        },
      },
      optional: true,
      usageLimit: { kind: "once_per_turn" },
      effect: {
        kind: "add_attack_damage_dice",
        damageType: {
          kind: "choose_one_from",
          options: overrides.options ?? ["necrotic", "radiant"],
        },
        dice: {
          kind: "class_level_table",
          dieSize: 8,
          dice: [
            { atLevel: 7, count: 1 },
            { atLevel: 14, count: 2 },
          ],
        },
      },
    },
  });
  if (record.kind !== "class_feature") {
    throw new Error("Expected a synthetic class feature record.");
  }
  return record;
}

function chosenTypeStrikeState(input?: {
  readonly level?: number;
  readonly withHordeBreaker?: boolean;
}): BattleState {
  const classLevels = [
    { className: "cleric", level: input?.level ?? 7 },
  ] as const;
  const strike = syntheticClassFeatureForTest(
    chosenTypeStrikeRecord(),
    classLevels,
  );
  return startBattleRight({
    battleId: battleId("battle-chosen-damage-type-rider"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels,
        unitFeatures: [strike.feature],
        characterUnitRefs: [
          strike.unitRef,
          ...(input?.withHordeBreaker === true
            ? [huntersPreyUnitRef("hordeBreaker")]
            : []),
        ],
        attack: testLongswordAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Second Target",
        initiative: 9,
      }),
    ],
  });
}

function hitFillsFor(
  state: BattleState,
  roll: { readonly total: number; readonly naturalD20: number },
) {
  const subject = fighterAttackSubject(state);
  const target = attackInitialTargetHole(state, subject);
  const rollHole = attackRollHoleAfterTarget(state, target, subject, goblinId);
  return {
    subject,
    target,
    rollHole,
    fills: [
      attackTargetFill(
        target,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(rollHole, roll),
    ],
  };
}

function damageUseDecision(state: BattleState): {
  readonly hit: ReturnType<typeof hitFillsFor>;
  readonly decision: Extract<
    BattleHole,
    { readonly kind: "triggeredUseDecision" }
  >;
} {
  const hit = hitFillsFor(state, { total: 15, naturalD20: 10 });
  const decision = requireHole(
    resolveBattleSubject({ state, subject: hit.subject, fills: hit.fills }),
    "triggeredUseDecision",
  );
  return { hit, decision };
}

describe("battle runtime: attack damage rider of a chosen damage type", () => {
  test("admits a weapon hit rider whose damage type its owner chooses", () => {
    expect(
      battleAttackDamageRiderSupportForUnit(chosenTypeStrikeRecord()),
    ).toBe("attackDamageRider");
    expect(
      syntheticClassFeatureForTest(chosenTypeStrikeRecord(), [
        { className: "cleric", level: 7 },
      ]).unitRef.supportProfiles,
    ).toContain(ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE);
  });

  test("rejects a choice of one damage type, a repeated type, or a trigger beyond a weapon hit on a creature on its owner's turn", () => {
    for (const record of [
      chosenTypeStrikeRecord({ options: ["radiant"] }),
      chosenTypeStrikeRecord({ options: ["radiant", "radiant"] }),
      chosenTypeStrikeRecord({
        filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
      }),
      chosenTypeStrikeRecord({
        filter: { anyOf: [{ attackSource: "weapon" }] },
      }),
      chosenTypeStrikeRecord({ filter: { anyOf: [{ target: "creature" }] } }),
    ]) {
      expect(battleAttackDamageRiderSupportForUnit(record)).toBe("unsupported");
    }
    expect(() => chosenTypeStrikeRecord({ options: [] })).toThrow();
  });

  test("offers the damage types as the use's choices, and the damage takes the one chosen", () => {
    const state = chosenTypeStrikeState();
    const { hit, decision } = damageUseDecision(state);
    expect(decision).toMatchObject({
      actorId: fighterId,
      point: { attackRollHoleId: hit.rollHole.holeId, outcome: "attackHit" },
      choices: ["necrotic", "radiant", "decline"],
    });
    const radiant = [
      ...hit.fills,
      triggeredUseDecisionFill(decision, "radiant"),
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject: hit.subject, fills: radiant }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      damageDice: {
        groups: [
          { dice: 1, dieSize: 8 },
          { dice: 1, dieSize: 8 },
        ],
      },
      attackDamageRiders: [
        {
          attackerId: fighterId,
          procedureRef: decision.useRef,
          damage: { dice: 1, dieSize: 8, damageType: "radiant" },
        },
      ],
    });
    const rolled = [...radiant, damageRollFillWithGroups(damage, [[3], [5]])];
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [
          ...rolled,
          attackDamageDispositionFill(
            attackDamageDispositionHoleAfterFills(state, hit.subject, rolled),
            { kind: "ordinaryDamage" },
          ),
        ],
      }),
    );
    expect(
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([{ attackerId: fighterId, procedureRef: decision.useRef }]);

    // Once its owner has dealt it this turn, the next hit doesn't offer it.
    const usedState: BattleState = {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        attackDamageRidersUsedThisTurn:
          resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
      },
    };
    const used = hitFillsFor(usedState, { total: 15, naturalD20: 10 });
    expect(
      attackDamageHoleAfterHit(
        usedState,
        used.target,
        used.rollHole,
        { total: 15, naturalD20: 10 },
        used.subject,
      ),
    ).not.toHaveProperty("attackDamageRiders");
  });

  test("counts every type its owner may choose among the hit's potential damage types", () => {
    const state = chosenTypeStrikeState();
    const { decision } = damageUseDecision(state);
    const fighter = state.combatants.get(fighterId);
    if (
      fighter?.origin.kind !== "character" ||
      fighter.origin.attack === null
    ) {
      throw new Error("Expected a character weapon attack.");
    }
    const roll: AttackRollResult = {
      total: 15,
      d20TestRoll: { tag: "single", naturalD20: DieRollResult(10) },
    };
    expect(
      attackPotentialDamageTypes(fighter.origin.attack, false, roll, [
        {
          attackerId: fighterId,
          procedureRef: decision.useRef,
          optional: true,
          damage: { dice: 1, dieSize: 8 },
          damageTypeOptions: ["necrotic", "radiant"],
        },
      ]),
    ).toEqual(["slashing", "necrotic", "radiant"]);
  });

  test("declined, or taken without a damage type, the rider adds nothing", () => {
    const state = chosenTypeStrikeState();
    const { hit, decision } = damageUseDecision(state);
    const declined = requireHole(
      resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [...hit.fills, triggeredUseDecisionFill(decision, "decline")],
      }),
      "rolledDice",
    );
    expect(declined).not.toHaveProperty("attackDamageRiders");
    for (const choice of ["use", "fire"] as const) {
      expect(
        resolveBattleSubject({
          state,
          subject: hit.subject,
          fills: [...hit.fills, triggeredUseDecisionFill(decision, choice)],
        }),
      ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    }
  });

  test("doubles the rider's dice on a Critical Hit and reads its class level table", () => {
    const state = chosenTypeStrikeState({ level: 14 });
    const hit = hitFillsFor(state, { total: 25, naturalD20: 20 });
    const decision = requireHole(
      resolveBattleSubject({ state, subject: hit.subject, fills: hit.fills }),
      "triggeredUseDecision",
    );
    expect(
      requireHole(
        resolveBattleSubject({
          state,
          subject: hit.subject,
          fills: [...hit.fills, triggeredUseDecisionFill(decision, "necrotic")],
        }),
        "rolledDice",
      ),
    ).toMatchObject({
      damageDice: {
        groups: [
          { dice: 2, dieSize: 8 },
          { dice: 4, dieSize: 8 },
        ],
      },
      attackDamageRiders: [
        { damage: { dice: 2, dieSize: 8, damageType: "necrotic" } },
      ],
    });
  });

  test("keeps the damage type chosen at a follow-up attack's hit once its damage is dealt", () => {
    const state = chosenTypeStrikeState({ withHordeBreaker: true });
    const { hit, decision } = damageUseDecision(state);
    // Declined at the first hit, the rider is still there for the next one.
    const declined = [
      ...hit.fills,
      triggeredUseDecisionFill(decision, "decline"),
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject: hit.subject, fills: declined }),
      "rolledDice",
    );
    const dealt = [...declined, damageRollFillWithGroups(damage, [[1]])];
    const hordeDecision = requireHole(
      resolveBattleSubject({ state, subject: hit.subject, fills: dealt }),
      "unitFeatureDecision",
    );
    const hordeTarget = requireHole(
      resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [...dealt, unitFeatureDecisionFill(hordeDecision, "use")],
      }),
      "targetChoice",
    );
    const hordeFills = [
      ...dealt,
      unitFeatureDecisionFill(hordeDecision, "use"),
      targetFill(hordeTarget, skeletonId, [
        attackTargetSpatialFact(
          fighterId,
          skeletonId,
          attackExecutionSelectionForSubjectForTest(hit.subject),
        ),
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(hordeTarget),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]),
    ];
    const hordeRoll = requireHole(
      resolveBattleSubject({ state, subject: hit.subject, fills: hordeFills }),
      "attackRoll",
    );
    const hordeHit = [
      ...hordeFills,
      attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
    ];
    const hordeUse = requireHole(
      resolveBattleSubject({ state, subject: hit.subject, fills: hordeHit }),
      "triggeredUseDecision",
    );
    expect(hordeUse).toMatchObject({
      useRef: decision.useRef,
      point: { attackRollHoleId: hordeRoll.holeId, outcome: "attackHit" },
      choices: ["necrotic", "radiant", "decline"],
    });
    const radiant = [
      ...hordeHit,
      triggeredUseDecisionFill(hordeUse, "radiant"),
    ];
    const hordeDamage = requireHole(
      resolveBattleSubject({ state, subject: hit.subject, fills: radiant }),
      "rolledDice",
    );
    expect(hordeDamage).toMatchObject({
      attackDamageRiders: [{ damage: { dice: 1, damageType: "radiant" } }],
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject: hit.subject,
        fills: [...radiant, damageRollFillWithGroups(hordeDamage, [[1], [1]])],
      }),
    );
    // 10 Hit Points, less the Longsword's 1, Strength's 3 and the rider's 1.
    expect(state.combatants.get(skeletonId)?.hp).toBe(10);
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(5);
    expect(
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([{ attackerId: fighterId, procedureRef: decision.useRef }]);
  });
});
