// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { attackRollModeForTest } from "./attack-roll-spatial.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import { battleStateWithMagicResistanceForTest } from "./magic-resistance.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleResolutionHolesForTest,
  withSimultaneousEffectOrder,
} from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.stunning-strike
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.CONDITION_ROLL_MODE
import {
  characterLevel,
  classLevel,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import { characterExecutionWithSpellInvocations } from "./character-execution-admission.ts";
import {
  battleStunningStrikeSupportForUnit,
  parseSupportedUnitFeatureProfile,
} from "./unit-feature-support.ts";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { statBlockId } from "@dnd/shared/game-facts";
import { statBlockCatalog } from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  battleId,
  battleProcedureExecutionRefForTest,
  characterSeed,
  discoverBattleActCandidates,
  endTurn,
  fighterId,
  goblinId,
  hasCondition,
  monksFocusResource,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  spellRecord,
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  testCharacterD20Statistics,
  testLongswordAttack,
  testShortswordAttack,
  triggeredUseDecisionFill,
  unitLibrary,
  wizardSpellcasting,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";

const STUNNING_STRIKE_MONK_CLASS_LEVEL = {
  className: "monk",
  level: classLevel(5),
} as const;
const STUNNING_STRIKE_SPELLCASTING_CLASS_LEVEL = {
  className: "wizard",
  level: classLevel(1),
} as const;

describe("battle runtime: Stunning Strike", () => {
  test("offers the parsed Unit Feature rider alongside available and unavailable spell bindings", () => {
    const availableSpellWindow = stunningStrikeHitWindow(
      stunningStrikeUnitFeatureBattle(),
    );
    const unavailableSpellWindow = stunningStrikeHitWindow(
      stateWithUnavailableSpellBindings(stunningStrikeUnitFeatureBattle()),
    );

    for (const window of [availableSpellWindow, unavailableSpellWindow]) {
      expect(window.decision).toMatchObject({
        kind: "triggeredUseDecision",
        label: "Stunning Strike",
        choices: ["use", "decline"],
        actorId: fighterId,
        useRef: stunningStrikeProcedureRef(availableSpellWindow.state),
        point: { outcome: "attackHit" },
      });
    }
  });

  // ASSUMPTIONS.md A136: no rule labels Stunning Strike magical.
  test("Magic Resistance doesn't reach its saving throw", () => {
    const window = stunningStrikeHitWindow(
      battleStateWithMagicResistanceForTest(stunningStrikeBattle(), goblinId),
    );
    expect(
      requireHole(
        resolveBattleSubject({
          state: window.state,
          subject: window.subject,
          fills: [
            ...window.hitFills,
            triggeredUseDecisionFill(window.decision, "use"),
          ],
        }),
        "savingThrowOutcome",
      ).targetRollModes,
    ).toEqual([]);
  });

  test("failed save spends Focus and Stuns until the start of the Monk's next turn", () => {
    const window = stunningStrikeHitWindow();
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
        ],
      }),
      "savingThrowOutcome",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
          stunningStrikeSavingThrowFill(save, false),
        ],
      }),
    );
    const target = resolved.state.combatants.get(goblinId);
    const actor = resolved.state.combatants.get(fighterId);

    if (target === undefined) {
      throw new Error("Expected Stunning Strike target.");
    }
    const targetBefore = window.state.combatants.get(goblinId);
    const failedEffectRefs = target.activeEffects.flatMap((effect) =>
      effect.kind === "condition" && "effectRef" in effect
        ? [effect.effectRef]
        : [],
    );
    expect(new Set(failedEffectRefs).size).toBe(1);
    expect(Number(target.nextEffectOrdinal)).toBe(
      Number(targetBefore?.nextEffectOrdinal) + 1,
    );
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "stunned",
      ),
    ).toBe(true);
    expect(target?.activeEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: stunningStrikeProcedureRef(window.state),
          sourceCombatantId: fighterId,
          conditions: ["stunned"],
          expiresAt: { kind: "startOfTurn", combatantId: fighterId },
        }),
      ]),
    );
    expect(
      actor?.origin.kind === "character" ? actor.origin.resources : [],
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          resourcePoolRef: stunningStrikeBinding(window.state).execution.spends
            .resourcePoolRef,
          usesRemaining: 1,
        }),
      ]),
    );
    expect(
      resolved.state.currentTurnResources.stunningStrikesUsedThisTurn,
    ).toEqual([
      {
        attackerId: fighterId,
        procedureRef: stunningStrikeProcedureRef(window.state),
      },
    ]);

    const goblinTurn = requireResolved(
      endTurn({ state: resolved.state, actorId: fighterId }),
    ).state;
    const goblinTurnTarget = goblinTurn.combatants.get(goblinId);
    if (goblinTurnTarget === undefined) {
      throw new Error("Expected Stunning Strike target after Monk turn.");
    }
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, goblinTurnTarget),
        "stunned",
      ),
    ).toBe(true);
    // RAW rules-glossary.md#Stunned: "Attack rolls against you have
    // Advantage." The Stunned condition supplies it however it was imposed.
    expect(
      attackRollModeForTest(
        resolved.state,
        fighterId,
        requireCombatant(resolved.state, goblinId),
        undefined,
        [],
      ),
    ).toBe("advantage");
    const monkTurn = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;
    const monkTurnTarget = monkTurn.combatants.get(goblinId);
    if (monkTurnTarget === undefined) {
      throw new Error("Expected Stunning Strike target after target turn.");
    }
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, monkTurnTarget),
        "stunned",
      ),
    ).toBe(false);
    expect(
      attackRollModeForTest(
        monkTurn,
        fighterId,
        requireCombatant(monkTurn, goblinId),
        undefined,
        [],
      ),
    ).toBeUndefined();
  });

  test("successful save halves Speed and gives the next attack roll against the target Advantage", () => {
    const window = stunningStrikeHitWindow();
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
        ],
      }),
      "savingThrowOutcome",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
          stunningStrikeSavingThrowFill(save, true),
        ],
      }),
    );
    const target = resolved.state.combatants.get(goblinId);

    if (target === undefined) {
      throw new Error("Expected Stunning Strike target.");
    }
    const targetBefore = window.state.combatants.get(goblinId);
    const successfulEffectRefs = target.activeEffects.flatMap((effect) =>
      (effect.kind === "speedModifier" ||
        effect.kind === "nextAttackRollAgainstSelf") &&
      "effectRef" in effect
        ? [effect.effectRef]
        : [],
    );
    expect(new Set(successfulEffectRefs).size).toBe(2);
    expect(Number(target.nextEffectOrdinal)).toBe(
      Number(targetBefore?.nextEffectOrdinal) + 2,
    );
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "stunned",
      ),
    ).toBe(false);
    expect(effectiveWalkSpeed(resolved.state, target)).toBe(15);
    expect(
      attackRollModeForTest(
        resolved.state,
        fighterId,
        requireCombatant(resolved.state, goblinId),
        undefined,
        [],
      ),
    ).toBe("advantage");

    const goblinTurn = requireResolved(
      endTurn({ state: resolved.state, actorId: fighterId }),
    );
    const nextMonkTurn = requireResolved(
      endTurn({ state: goblinTurn.state, actorId: goblinId }),
    );
    const targetAtNextMonkTurn = nextMonkTurn.state.combatants.get(goblinId);
    if (targetAtNextMonkTurn === undefined) {
      throw new Error("Expected Stunning Strike target on the next Monk turn.");
    }
    expect(effectiveWalkSpeed(nextMonkTurn.state, targetAtNextMonkTurn)).toBe(
      30,
    );
    expect(
      attackRollModeForTest(
        nextMonkTurn.state,
        fighterId,
        requireCombatant(nextMonkTurn.state, goblinId),
        undefined,
        [],
      ),
    ).toBeUndefined();
  });

  // RAW rules-glossary.md, "Stunned": "You have the Incapacitated condition."
  // "Concentration": it ends "if you have the Incapacitated condition".
  test("failed save ends the target's Concentration, so the damage asks for no Concentration save", () => {
    const window = stunningStrikeHitWindow(
      stateWithConcentratingGoblin(stunningStrikeBattle()),
    );
    const resolved = requireResolved(resolveStunningStrike(window, false));

    const target = requireCombatant(resolved.state, goblinId);
    expect(target.concentration).toBeNull();
    expect(target.hp).toBeLessThan(requireCombatant(window.state, goblinId).hp);
  });

  test("successful save keeps the target's Concentration, so the damage asks for the Concentration save", () => {
    const window = stunningStrikeHitWindow(
      stateWithConcentratingGoblin(stunningStrikeBattle()),
    );

    expect(
      requireHole(
        resolveStunningStrike(window, true),
        "concentrationSavingThrow",
      ),
    ).toMatchObject({ combatantId: goblinId });
  });

  test("declining Stunning Strike rejects a Saving Throw from the replaced attempt", () => {
    const window = stunningStrikeHitWindow();
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
        ],
      }),
      "savingThrowOutcome",
    );

    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "decline"),
          stunningStrikeSavingThrowFill(save, false),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A fill names a triggered use step the attackHit outcome did not ask for.",
    });
  });

  // RAW rules-glossary.md, "Immunity": a condition you have Immunity to
  // "doesn't affect you in any way."
  test.each([
    {
      source: "Stat Block",
      state: () =>
        stunningStrikeBattle({
          targetStatBlock: assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_hydra"),
          ),
        }),
    },
    {
      source: "active effect",
      state: () =>
        battleStateWithAllocatedEffectForTest({
          state: stunningStrikeBattle(),
          ownerId: goblinId,
          effect: {
            kind: "conditionImmunity",
            condition: "stunned",
            expiresAt: { kind: "untilDispelled" },
            sourceCombatantId: goblinId,
            sourceProcedureRef: battleProcedureExecutionRefForTest(
              "stunning-strike-target-immunity",
            ),
          },
        }),
    },
  ])(
    "failed save spends Focus but doesn't Stun a creature with Immunity to Stunned from its $source",
    ({ state }) => {
      const window = stunningStrikeHitWindow(state());
      const used = [
        ...window.hitFills,
        triggeredUseDecisionFill(window.decision, "use"),
      ];
      const save = requireHole(
        resolveBattleSubject({
          state: window.state,
          subject: window.subject,
          fills: used,
        }),
        "savingThrowOutcome",
      );
      const resolved = requireResolved(
        resolveBattleSubject({
          state: window.state,
          subject: window.subject,
          fills: [...used, stunningStrikeSavingThrowFill(save, false)],
        }),
      ).state;
      const { origin } = requireCombatant(resolved, fighterId);

      expect(requireCombatant(resolved, goblinId).activeEffects).toEqual(
        requireCombatant(window.state, goblinId).activeEffects,
      );
      expect(origin.kind === "character" ? origin.resources : []).toEqual([
        expect.objectContaining({
          resourcePoolRef: stunningStrikeBinding(window.state).execution.spends
            .resourcePoolRef,
          usesRemaining: 1,
        }),
      ]);
      expect(resolved.currentTurnResources.stunningStrikesUsedThisTurn).toEqual(
        [
          {
            attackerId: fighterId,
            procedureRef: stunningStrikeProcedureRef(window.state),
          },
        ],
      );
    },
  );

  test("a stored hit replay is rejected after the last Focus Point is spent", () => {
    const window = stunningStrikeHitWindow(
      stunningStrikeBattle({ focusUsesRemaining: 1 }),
    );
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
        ],
      }),
      "savingThrowOutcome",
    );
    const spent = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
          stunningStrikeSavingThrowFill(save, true),
        ],
      }),
    );
    const goblinTurn = requireResolved(
      endTurn({ state: spent.state, actorId: fighterId }),
    );
    const nextMonkTurn = requireResolved(
      endTurn({ state: goblinTurn.state, actorId: goblinId }),
    );

    expect(
      resolveBattleSubject({
        state: nextMonkTurn.state,
        subject: window.subject,
        fills: [
          ...window.hitFills,
          triggeredUseDecisionFill(window.decision, "use"),
          stunningStrikeSavingThrowFill(save, false),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      // The stored order put Stunning Strike before the damage; with no
      // Focus left, the damage is the only thing at the hit.
      message:
        "A simultaneous effect order names the attackHit outcome, where the things that happen come in only one order.",
    });
    const actor = nextMonkTurn.state.combatants.get(fighterId);
    expect(
      actor?.origin.kind === "character" ? actor.origin.resources : [],
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          resourcePoolRef: stunningStrikeBinding(window.state).execution.spends
            .resourcePoolRef,
          usesRemaining: 0,
        }),
      ]),
    );
  });

  test("does not offer the rider after one Stunning Strike use in the same turn", () => {
    const state = stunningStrikeBattle();
    const usedState = {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        stunningStrikesUsedThisTurn: [
          {
            attackerId: fighterId,
            procedureRef: stunningStrikeProcedureRef(state),
          },
        ],
      },
    };
    const target = requireHole(
      resolveBattleSubject({
        state: usedState,
        subject: attackSubject(usedState),
        fills: [],
      }),
      "targetChoice",
    );
    const roll = requireHole(
      resolveBattleSubject({
        state: usedState,
        subject: attackSubject(usedState),
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );
    const result = resolveBattleSubject({
      state: usedState,
      subject: attackSubject(usedState),
      fills: [
        targetFill(target, goblinId),
        attackRollFill(roll, { total: 20, naturalD20: 15 }),
      ],
    });

    expect(result.tag).toBe("resolved");
  });

  test("does not offer the rider without an available Focus Point or on non-Monk weapon hits", () => {
    expect(
      resolveBattleSubjectAfterHit(
        stunningStrikeBattle({ focusUsesRemaining: 0 }),
      ).tag,
    ).toBe("resolved");
    const nonMonkWeaponResult = resolveBattleSubjectAfterHit(
      stunningStrikeBattle({ attack: testLongswordAttack() }),
    );

    expect(nonMonkWeaponResult.tag).toBe("needsHoles");
    if (nonMonkWeaponResult.tag === "needsHoles") {
      expect(
        battleResolutionHolesForTest(nonMonkWeaponResult)[0]?.kind,
      ).not.toBe("triggeredUseDecision");
    }
  });

  // A shortsword is a Martial Melee weapon with the Light property, so a Monk
  // weapon; its properties reach the trigger's weaponProperties facet.
  test("offers the rider on a Martial Melee weapon hit with the Light property", () => {
    const result = resolveBattleSubjectAfterHit(
      stunningStrikeBattle({ attack: testShortswordAttack() }),
    );

    expect(result.tag).toBe("needsHoles");
    if (result.tag === "needsHoles") {
      expect(battleResolutionHolesForTest(result)[0]?.kind).toBe(
        "triggeredUseDecision",
      );
    }
  });

  test("offers the rider only for an attack its trigger's filter matches", () => {
    const unit = unitLibrary.requireUnit("monk_stunning_strike");
    if (
      unit.kind !== "class_feature" ||
      unit.mechanics.family !== "stunning_strike"
    ) {
      throw new Error("Expected Stunning Strike mechanics.");
    }
    const monkWeaponsOnly = decodeUnitRecordSync({
      ...unit,
      id: "synthetic_stunning_strike_monk_weapons",
      mechanics: {
        ...unit.mechanics,
        trigger: {
          ...unit.mechanics.trigger,
          filter: {
            anyOf: [
              {
                weaponCategory: "simple",
                weaponUsage: "melee",
                target: "creature",
              },
            ],
          },
        },
      },
    });
    const support = battleStunningStrikeSupportForUnit(monkWeaponsOnly);
    if (support === null || support === "unsupported") {
      throw new Error("Expected Stunning Strike support profile.");
    }
    const result = resolveBattleSubjectAfterHit(
      stunningStrikeBattleWithAdmission({
        admission: {
          kind: "supportProfile",
          characterUnitRef: {
            unit: monkWeaponsOnly,
            supportProfiles: [support],
          },
        },
      }),
    );

    // The trigger names only Simple Melee weapons, so the Unarmed Strike hit
    // resolves with no Stunning Strike choice.
    expect(result.tag).toBe("resolved");
  });
});

function stunningStrikeHitWindow(state = stunningStrikeBattle()): {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly hitFills: readonly BattleFill[];
  readonly decision: BattleHole;
} {
  const subject = attackSubject(state);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "attackRoll",
  );
  const rolled = [
    targetFill(target, goblinId),
    attackRollFill(roll, { total: 20, naturalD20: 15 }),
  ];
  const hitFills = withSimultaneousEffectOrder(
    resolveBattleSubject({ state, subject, fills: rolled }),
    rolled,
  );
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: hitFills }),
    "triggeredUseDecision",
  );
  return { state, subject, hitFills, decision };
}

/** The hit resolved with Stunning Strike used and the target's save answered. */
function resolveStunningStrike(
  window: ReturnType<typeof stunningStrikeHitWindow>,
  succeeded: boolean,
) {
  const used = [
    ...window.hitFills,
    triggeredUseDecisionFill(window.decision, "use"),
  ];
  const save = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: used,
    }),
    "savingThrowOutcome",
  );
  return resolveBattleSubject({
    state: window.state,
    subject: window.subject,
    fills: [...used, stunningStrikeSavingThrowFill(save, succeeded)],
  });
}

function stateWithConcentratingGoblin(state: BattleState): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(goblinId, {
      ...requireCombatant(state, goblinId),
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "stunning-strike-target-concentration",
        ),
        effectKind: "spellEffect",
      },
    }),
  };
}

function resolveBattleSubjectAfterHit(state: BattleState) {
  const subject = attackSubject(state);
  const target = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const roll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [targetFill(target, goblinId)],
    }),
    "attackRoll",
  );
  const rolled = [
    targetFill(target, goblinId),
    attackRollFill(roll, { total: 20, naturalD20: 15 }),
  ];
  return resolveBattleSubject({
    state,
    subject,
    fills: withSimultaneousEffectOrder(
      resolveBattleSubject({ state, subject, fills: rolled }),
      rolled,
    ),
  });
}

function stunningStrikeBattle(
  input: {
    readonly focusUsesRemaining?: number;
    readonly attack?: ReturnType<typeof testLongswordAttack> | null;
    readonly targetStatBlock?: StatBlockRecord;
  } = {},
): BattleState {
  return stunningStrikeBattleWithAdmission({
    ...input,
    admission: {
      kind: "supportProfile",
      characterUnitRef: stunningStrikeUnitRef(),
    },
  });
}

function stunningStrikeUnitFeatureBattle(): BattleState {
  return stunningStrikeBattleWithAdmission({
    admission: {
      kind: "unitFeature",
      unitFeature: stunningStrikeUnitFeature(),
    },
    spellcasting: {
      classLevel: STUNNING_STRIKE_SPELLCASTING_CLASS_LEVEL,
      facts: {
        ...wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("magic_missile")],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
        proficiencyBonus: proficiencyBonusForCharacterLevel(
          characterLevel(
            Number(STUNNING_STRIKE_MONK_CLASS_LEVEL.level) +
              Number(STUNNING_STRIKE_SPELLCASTING_CLASS_LEVEL.level),
          ),
        ),
      },
    },
  });
}

function stunningStrikeBattleWithAdmission(input: {
  readonly focusUsesRemaining?: number;
  readonly attack?: ReturnType<typeof testLongswordAttack> | null;
  readonly targetStatBlock?: StatBlockRecord;
  readonly admission:
    | {
        readonly kind: "supportProfile";
        readonly characterUnitRef: ReturnType<typeof stunningStrikeUnitRef>;
      }
    | {
        readonly kind: "unitFeature";
        readonly unitFeature: ReturnType<typeof stunningStrikeUnitFeature>;
      };
  readonly spellcasting?: {
    readonly classLevel: typeof STUNNING_STRIKE_SPELLCASTING_CLASS_LEVEL;
    readonly facts: ReturnType<typeof wizardSpellcasting>;
  };
}): BattleState {
  return startBattleRight({
    battleId: battleId("battle-stunning-strike"),
    combatants: [
      characterSeed({
        displayName: "Stunning Strike Monk",
        initiative: 20,
        attack: input.attack ?? null,
        classLevels: [
          STUNNING_STRIKE_MONK_CLASS_LEVEL,
          ...(input.spellcasting === undefined
            ? []
            : [input.spellcasting.classLevel]),
        ],
        knownLanguages: ["Common"],
        d20Statistics: testCharacterD20Statistics({
          str: 16,
          dex: 16,
          int: 16,
          wis: 16,
        }),
        resources: [
          monksFocusResource({ usesRemaining: input.focusUsesRemaining ?? 2 }),
        ],
        ...(input.admission.kind === "supportProfile"
          ? { characterUnitRefs: [input.admission.characterUnitRef] }
          : { unitFeatures: [input.admission.unitFeature] }),
        ...(input.spellcasting === undefined
          ? {}
          : { spellcasting: input.spellcasting.facts }),
      }),
      statBlockCreatureInit({
        initiative: 10,
        ...(input.targetStatBlock === undefined
          ? {}
          : { statBlock: input.targetStatBlock }),
      }),
    ],
  });
}

function stunningStrikeUnitFeature() {
  const profile = parseSupportedUnitFeatureProfile(
    unitLibrary.requireUnit("monk_stunning_strike"),
    [STUNNING_STRIKE_MONK_CLASS_LEVEL],
  );
  if (profile?.kind !== "stunningStrike") {
    throw new Error("Expected parsed Stunning Strike Unit Feature.");
  }
  return profile;
}

function stateWithUnavailableSpellBindings(state: BattleState): BattleState {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Stunning Strike Monk character.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(fighterId, {
      ...actor,
      origin: {
        ...actor.origin,
        execution: characterExecutionWithSpellInvocations(
          actor.origin.execution,
          [],
        ),
      },
    }),
  };
}

function stunningStrikeUnitRef() {
  const unit = unitLibrary.requireUnit("monk_stunning_strike");
  const support = battleStunningStrikeSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    throw new Error("Expected Stunning Strike support profile.");
  }
  return { unit, supportProfiles: [support] };
}

function attackSubject(state: BattleState): BattleSubject {
  const act = resolveAttackAct(state);
  return act.subject;
}

function resolveAttackAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "attack",
  );
  if (act === undefined) {
    throw new Error("Expected attack action.");
  }
  return act;
}

function stunningStrikeProcedureRef(state: BattleState) {
  return stunningStrikeBinding(state).procedureRef;
}

function stunningStrikeBinding(state: BattleState) {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Stunning Strike Monk character.");
  }
  const binding = actor.origin.execution.procedureBindings.find((candidate) => {
    const procedure = candidate.procedure;
    return (
      (procedure.kind === "unitFeature" ||
        procedure.kind === "unitSupportProfile") &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "stunningStrike"
    );
  });
  const procedure = binding?.procedure;
  if (
    binding === undefined ||
    procedure === undefined ||
    (procedure.kind !== "unitFeature" &&
      procedure.kind !== "unitSupportProfile") ||
    typeof procedure.execution !== "object" ||
    procedure.execution.kind !== "stunningStrike"
  ) {
    throw new Error("Expected mechanical Stunning Strike procedure binding.");
  }
  return {
    procedureRef: binding.procedureRef,
    execution: procedure.execution.stunningStrike,
  };
}

function stunningStrikeSavingThrowFill(
  hole: BattleHole,
  succeeded: boolean,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return savingThrowOutcomeFill(hole, [
    { targetId: goblinId, succeeded, withoutRoll: true as const },
  ]);
}
