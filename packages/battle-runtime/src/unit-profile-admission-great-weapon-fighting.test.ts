import { battleObjectId } from "./identity.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3-FOLLOWUP-GREAT-WEAPON-FIGHTING-RUNTIME feat_great_weapon_fighting
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-FOLLOWUP-GREAT-WEAPON-FIGHTING-RUNTIME feat_great_weapon_fighting
// UNIT-IDENTITY-REPLAY: L3-FOLLOWUP-GREAT-WEAPON-FIGHTING-RUNTIME feat_great_weapon_fighting doReplayGreatWeaponFightingAttackDamageDieFloor
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-damage-die-floor
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  requireCharacterUnitProcedureRefForTest,
  thrownWeaponLandingFactsForTest,
} from "./battle-runtime.test-support.ts";
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import {
  greatWeaponFightingUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
  unitMechanicsVariant,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { greatWeaponFightingBattle } from "./unit-profile-admission-feature-fixture.test-support.ts";
import {
  ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE,
  battleAttackDamageDieFloorSupportForUnit,
  battleUnitRefWithSupportProfiles,
  elapsedTimeTicks,
  parseSupportedUnitFeatureProfile,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import type { CharacterBattleCreatureInit } from "./battle-init.ts";
import type {
  BattleFill,
  BattleRuntimeSession,
  UnitRecord,
} from "./unit-profile-admission.test-support.ts";

describe("L3-FOLLOWUP-GREAT-WEAPON-FIGHTING-RUNTIME deterministic profile slice", () => {
  test("Great Weapon Fighting is admitted as an optional attack damage die floor", () => {
    const unit = unitLibrary.requireUnit(greatWeaponFightingUnitId);
    const profile = parseSupportedUnitFeatureProfile(unit, []);

    expect(
      battleUnitRefWithSupportProfiles({ unitRef: { unitId: unit.id }, unit }),
    ).toEqual(
      Result.succeed({
        unit: unitLibrary.requireUnit(greatWeaponFightingUnitId),
        supportProfiles: [ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE],
      }),
    );
    expect(battleAttackDamageDieFloorSupportForUnit(unit)).toBe(
      "attackDamageDieFloor",
    );
    expect(profile).toEqual(
      expect.objectContaining({
        kind: "attackDamageDieFloor",
        unit,
        damageDieFloor: {
          optional: true,
          trigger: "attackDamageRoll",
          attackWeapon: {
            kind: "meleeWeaponHeldWithTwoHands",
            propertyGate: "twoHandedOrVersatile",
          },
          dieScope: "attackDamageDice",
          minimumResult: 3,
        },
      }),
    );
  });

  test("Great Weapon Fighting rejects a same-family near miss", () => {
    const unit = unitLibrary.requireUnit(greatWeaponFightingUnitId);
    if (unit.kind !== "feat" || unit.mechanics.family !== "damage_die_floor") {
      throw new Error("Expected Great Weapon Fighting mechanics.");
    }
    const nearMiss = unitMechanicsVariant(unit, {
      id: "synthetic_great_weapon_fighting_required",
      mechanics: { ...unit.mechanics, optional: false },
    });

    expect(battleAttackDamageDieFloorSupportForUnit(nearMiss)).toBe(
      "unsupported",
    );
  });

  test("two-handed Melee weapon attacks apply the selected floor before a low-level injected target resistance", () => {
    const attack = zeroAbilityWeaponAttack("weapon_greataxe");
    const state = withLowLevelInjectedTargetSlashingResistance(
      greatWeaponFightingBattle({
        attack,
        selectedLoadout: mainWeaponLoadout(
          parseSharedUnitId("weapon_greataxe"),
          "two_handed",
        ),
      }),
    );

    const resolved = resolveWeaponHit({
      state,
      attackName: "Greataxe",
      damageGroups: [[1]],
      attackDamageDieFloorChoice: { dice: [["apply"]] },
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 11 },
        ],
      },
    });
  });

  test("rejects a damage die floor choice from a procedure the damage hole did not offer", () => {
    const attack = zeroAbilityWeaponAttack("weapon_greataxe");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_greataxe"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({
        state,
        attackName: "Greataxe",
        damageGroups: [[1]],
        attackDamageDieFloorChoice: {
          procedureRef: battleProcedureExecutionRefForTest(
            "foreign-great-weapon-fighting-procedure",
          ),
          dice: [["apply"]],
        },
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack damage die floor choice is not eligible for this attack.",
    });
  });

  test("qualifying multi-die weapon attacks floor each attack damage die", () => {
    const attack =
      zeroAbilityWeaponAttackWithSyntheticMastery("weapon_greatsword");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_greatsword"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({
        state,
        attackName: "Greatsword",
        damageGroups: [[1, 2]],
        attackDamageDieFloorChoice: { dice: [["apply", "apply"]] },
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 6 },
        ],
      },
    });
  });

  test("qualifying weapon attacks can decline the attack damage die floor", () => {
    const attack =
      zeroAbilityWeaponAttackWithSyntheticMastery("weapon_greatsword");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_greatsword"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({
        state,
        attackName: "Greatsword",
        damageGroups: [[1, 2]],
        attackDamageDieFloorChoice: { dice: [["decline", "decline"]] },
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 9 },
        ],
      },
    });
  });

  test("Great Weapon Fighting is chosen die by die: one die treated as a 3, the other kept", () => {
    const attack =
      zeroAbilityWeaponAttackWithSyntheticMastery("weapon_greatsword");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_greatsword"),
        "two_handed",
      ),
    });

    // "You can treat any 1 or 2 on a damage die as a 3": [1, 2] becomes [3, 2].
    expect(
      resolveWeaponHit({
        state,
        attackName: "Greatsword",
        damageGroups: [[1, 2]],
        attackDamageDieFloorChoice: { dice: [["apply", "decline"]] },
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 7 },
        ],
      },
    });
  });

  test("Great Weapon Fighting refuses the floor on a die showing 3 or more, and a choice that skips a die", () => {
    const attack =
      zeroAbilityWeaponAttackWithSyntheticMastery("weapon_greatsword");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_greatsword"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({
        state,
        attackName: "Greatsword",
        damageGroups: [[1, 3]],
        attackDamageDieFloorChoice: { dice: [["apply", "apply"]] },
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack damage die floor applies only to a damage die showing 1 or 2.",
    });
    expect(
      resolveWeaponHit({
        state,
        attackName: "Greatsword",
        damageGroups: [[1, 2]],
        attackDamageDieFloorChoice: { dice: [["apply"]] },
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack damage die floor choice must select for each rolled damage die.",
    });
  });

  test("Great Weapon Fighting floors no die that takes damage away (Reduce's 1d4 less)", () => {
    const attack = zeroAbilityWeaponAttack("weapon_greataxe");
    const state = withAttackerReduced(
      greatWeaponFightingBattle({
        attack,
        selectedLoadout: mainWeaponLoadout(
          parseSharedUnitId("weapon_greataxe"),
          "two_handed",
        ),
      }),
    );

    expect(
      resolveWeaponHit({
        state,
        attackName: "Greataxe",
        damageGroups: [[1], [1]],
        attackDamageDieFloorChoice: { dice: [["apply"], ["apply"]] },
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack damage die floor applies only to a die that adds to the damage.",
    });
    // The Greataxe's 1 is treated as a 3; Reduce's 1 takes 1 away: 2 damage.
    expect(
      resolveWeaponHit({
        state,
        attackName: "Greataxe",
        damageGroups: [[1], [1]],
        attackDamageDieFloorChoice: { dice: [["apply"], ["decline"]] },
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 10 },
        ],
      },
    });
  });

  test("two-handed Versatile weapon attacks floor damage dice", () => {
    const attack = zeroAbilityWeaponAttack("weapon_longsword");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_longsword"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({
        state,
        attackName: "Longsword",
        damageGroups: [[1]],
        attackDamageDieFloorChoice: { dice: [["apply"]] },
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 9 },
        ],
      },
    });
  });

  test("qualifying attacks require an explicit attack damage die floor choice", () => {
    const attack = zeroAbilityWeaponAttack("weapon_greataxe");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_greataxe"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({
        state,
        attackName: "Greataxe",
        damageGroups: [[1]],
        expectsAttackDamageDieFloorChoice: true,
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Attack damage die floor choice is required for this attack.",
    });
  });

  test("one-handed Versatile weapon attacks do not floor damage dice", () => {
    const attack = zeroAbilityWeaponAttack("weapon_longsword");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_longsword"),
        "one_handed",
      ),
    });

    expect(
      resolveWeaponHit({ state, attackName: "Longsword", damageGroups: [[1]] }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 11 },
        ],
      },
    });
  });

  test("Ranged Two-Handed weapon attacks do not floor damage dice", () => {
    const attack =
      zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_shortbow"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({ state, attackName: "Shortbow", damageGroups: [[1]] }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 11 },
        ],
      },
    });
  });

  test("a thrown Versatile Spear does not floor damage dice, though its two-handed melee attack does", () => {
    const attack = zeroAbilityWeaponAttack("weapon_spear");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_spear"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({
        state,
        attackName: "Spear",
        damageGroups: [[1]],
        attackDamageDieFloorChoice: { dice: [["apply"]] },
      }),
    ).toMatchObject({ tag: "resolved" });
    expect(
      resolveWeaponHit({
        state,
        attackName: "Spear",
        weaponDelivery: "thrown",
        damageGroups: [[1]],
      }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 11 },
        ],
      },
    });
  });

  test("Melee weapons without Two-Handed or Versatile do not floor damage dice", () => {
    const attack = zeroAbilityWeaponAttackWithSyntheticMastery("weapon_dagger");
    const state = greatWeaponFightingBattle({
      attack,
      selectedLoadout: mainWeaponLoadout(
        parseSharedUnitId("weapon_dagger"),
        "two_handed",
      ),
    });

    expect(
      resolveWeaponHit({ state, attackName: "Dagger", damageGroups: [[1]] }),
    ).toMatchObject({
      tag: "resolved",
      snapshot: {
        combatants: [
          { combatantId: spellCasterId },
          { combatantId: spellTargetId, hp: 11 },
        ],
      },
    });
  });
});

type CharacterSelectedLoadout = Extract<
  CharacterBattleCreatureInit,
  { readonly kind: "character" }
>["selectedLoadout"];

function mainWeaponLoadout(
  unitId: UnitRecord["id"],
  grip: "one_handed" | "two_handed",
): CharacterSelectedLoadout {
  return {
    weapon: {
      itemId: battleObjectId(`main:${unitId}`),
      unitId,
      grip,
    },
  };
}

function resolveWeaponHit(input: {
  readonly state: BattleRuntimeSession;
  readonly attackName: string;
  readonly weaponDelivery?: "thrown";
  readonly damageGroups: readonly (readonly number[])[];
  readonly expectsAttackDamageDieFloorChoice?: true;
  readonly attackDamageDieFloorChoice?: {
    readonly procedureRef?: ReturnType<
      typeof battleProcedureExecutionRefForTest
    >;
    readonly dice: NonNullable<
      Extract<
        BattleFill,
        { readonly kind: "rolledDice" }
      >["attackDamageDieFloorChoice"]
    >["dice"];
  };
}) {
  const subject = {
    ...weaponAttackSubject(input.state, input.attackName),
    ...(input.weaponDelivery === undefined
      ? {}
      : { weaponDelivery: input.weaponDelivery }),
  };
  const target = requireResultHole(
    resolveBattleSubject({ state: input.state.state, subject, fills: [] }),
    "targetChoice",
  );
  const targetChoice = attackTargetFill(
    target,
    spellCasterId,
    spellTargetId,
    thrownWeaponLandingFactsForTest(target),
  );
  const roll = requireResultHole(
    resolveBattleSubject({
      state: input.state.state,
      subject,
      fills: [targetChoice],
    }),
    "attackRoll",
  );
  const attackRoll = attackRollFill(roll, {
    total: 15,
    naturalD20: 10,
    rollMode: roll.rollMode ?? "normal",
  });
  const damage = requireResultHole(
    resolveBattleSubject({
      state: input.state.state,
      subject,
      fills: [targetChoice, attackRoll],
    }),
    "rolledDice",
  );
  if (
    input.expectsAttackDamageDieFloorChoice === true ||
    input.attackDamageDieFloorChoice !== undefined
  ) {
    expect(damage).toMatchObject({
      attackDamageDieFloorChoiceProcedureRefs: [
        requireCharacterUnitProcedureRefForTest(
          input.state,
          spellCasterId,
          greatWeaponFightingUnitId,
        ),
      ],
    });
  } else {
    expect(damage).not.toHaveProperty(
      "attackDamageDieFloorChoiceProcedureRefs",
    );
  }
  return resolveBattleSubject({
    state: input.state.state,
    subject,
    fills: [
      targetChoice,
      attackRoll,
      damageRollFillWithGroups(
        damage,
        input.damageGroups,
        undefined,
        input.attackDamageDieFloorChoice === undefined
          ? undefined
          : {
              procedureRef:
                input.attackDamageDieFloorChoice.procedureRef ??
                requireCharacterUnitProcedureRefForTest(
                  input.state,
                  spellCasterId,
                  greatWeaponFightingUnitId,
                ),
              dice: input.attackDamageDieFloorChoice.dice,
            },
      ),
    ],
  });
}

function withAttackerReduced(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
    state: session.state,
    occurrences: [
      {
        kind: "activeEffect",
        ownerId: spellCasterId,
        effect: {
          kind: "spellCreatureSizeChange",
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "injected-reduce-size-change",
          ),
          sourceCombatantId: spellCasterId,
          direction: "decrease",
          expiresAt: {
            kind: "duration",
            durationTicks: elapsedTimeTicks(10),
          },
        },
      },
    ],
  });
  return battleRuntimeSessionForTest({
    ...session,
    state: allocated.state,
  });
}

function withLowLevelInjectedTargetSlashingResistance(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const allocated = battleStateWithAllocatedEffectOccurrencesForTest({
    state: session.state,
    occurrences: [
      {
        kind: "activeEffect",
        ownerId: spellTargetId,
        effect: {
          kind: "damageResistance",
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            "low-level-injected-slashing-resistance",
          ),
          sourceCombatantId: spellTargetId,
          damageType: "slashing",
          expiresAt: {
            kind: "duration",
            durationTicks: elapsedTimeTicks(10),
          },
        },
      },
    ],
  });
  return battleRuntimeSessionForTest({
    ...session,
    state: allocated.state,
  });
}

defineSelectedIdentityReplayWitness({
  describeLabel:
    "L3-FOLLOWUP-GREAT-WEAPON-FIGHTING-RUNTIME selected identity replay",
  taskId: "L3-FOLLOWUP-GREAT-WEAPON-FIGHTING-RUNTIME",
  initialProjection: {
    unitId: greatWeaponFightingUnitId,
    procedure: "initial",
    targetHp: 12,
  },
  units: [
    {
      unitId: greatWeaponFightingUnitId,
      procedures: [
        {
          actionName: "doReplayGreatWeaponFightingAttackDamageDieFloor",
          projectionAfter: {
            unitId: greatWeaponFightingUnitId,
            procedure: "attackDamageDieFloor",
            targetHp: 6,
          },
          discover: () => {
            const attack =
              zeroAbilityWeaponAttackWithSyntheticMastery("weapon_greatsword");
            const state = greatWeaponFightingBattle({
              attack,
              selectedLoadout: mainWeaponLoadout(
                parseSharedUnitId("weapon_greatsword"),
                "two_handed",
              ),
            });
            const resolved = resolveWeaponHit({
              state,
              attackName: "Greatsword",
              damageGroups: [[1, 2]],
              attackDamageDieFloorChoice: { dice: [["apply", "apply"]] },
            });
            if (resolved.tag !== "resolved") {
              throw new Error(
                "Expected selected Great Weapon Fighting replay.",
              );
            }
            return {
              unitId: greatWeaponFightingUnitId,
              procedure: "attackDamageDieFloor",
              targetHp: Number(
                resolved.state.combatants.get(spellTargetId)?.hp,
              ),
            };
          },
        },
      ],
    },
  ],
});
