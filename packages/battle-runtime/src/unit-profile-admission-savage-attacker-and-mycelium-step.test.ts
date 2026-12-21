// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-damage-dice-roll-choice
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection QMBT31 feat_savage_attacker
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection QMBT21 mycelium_step
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import {
  attackDamageUseDecisionFill,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  battleProcedureExecutionRefForTest,
  requireCharacterUnitProcedureRefForTest,
  requireResolved,
} from "./battle-runtime.test-support.ts";
import {
  rogueSneakAttackUnitId,
  savageAttackerUnitId,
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
import {
  attackDamageRiderBattleUnitRef,
  savageAttackerBattle,
  savageAttackerBattleUnitRef,
  savageAttackerSupportProfile,
} from "./unit-profile-admission-feature-fixture.test-support.ts";
import {
  battleUnitRefWithSupportProfiles,
  classLevel,
  DieRollResult,
  mechanicsOnlyMyceliumStepUnit,
  myceliumStepInput,
  parseSupportedUnitFeatureProfile,
  resolveBattleSubject,
} from "./unit-profile-admission.test-support.ts";
import { battleWeaponDamageDiceRollChoiceSupportForUnit } from "./unit-feature-support.ts";
import { WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE } from "./unit-feature-execution-constants.ts";
import {
  ATTACK_ACTION_GRANT,
  eligibleWeaponDamageDiceRollChoiceProcedureRefs,
} from "./battle-reducer/statblock-attacks.ts";
import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { BattleState } from "./unit-profile-admission.test-support.ts";

describe("QMBT31 deterministic Savage Attacker profile slice", () => {
  test("savage attacker is admitted and projected as a weapon damage dice roll choice", () => {
    const unit = unitLibrary.requireUnit(savageAttackerUnitId);
    const profile = parseSupportedUnitFeatureProfile(unit, []);

    expect(
      battleUnitRefWithSupportProfiles({ unitRef: { unitId: unit.id }, unit }),
    ).toEqual(
      Result.succeed({
        unit,
        supportProfiles: [savageAttackerSupportProfile],
      }),
    );
    expect(profile).toEqual(
      expect.objectContaining({
        kind: "weaponDamageDiceRollChoice",
        unit,
        damageDiceChoice: {
          optional: true,
          usageLimit: "oncePerTurn",
          diceScope: "weaponDamageDice",
          choose: "eitherRoll",
        },
      }),
    );
  });

  test("savage attacker support rejects a same-family near miss", () => {
    const unit = unitLibrary.requireUnit(savageAttackerUnitId);
    if (unit.kind !== "feat" || unit.mechanics.family !== "on_hit_trigger") {
      throw new Error("Expected Savage Attacker mechanics.");
    }
    const nearMiss = unitMechanicsVariant(unit, {
      id: "synthetic_savage_attacker_required",
      mechanics: { ...unit.mechanics, optional: false },
    });

    expect(battleWeaponDamageDiceRollChoiceSupportForUnit(nearMiss)).toBe(
      "unsupported",
    );
  });

  // The choice rerolls a weapon's damage dice, so Battle admits only a trigger
  // that fires on a hit, and only for weapon attacks.
  test.each([
    {
      name: "fires on a miss",
      trigger: {
        kind: "attack_outcome",
        on: "attack_missed",
        filter: { anyOf: [{ attackSource: "weapon" }] },
      },
    },
    {
      name: "fires for an unarmed strike",
      trigger: {
        kind: "attack_outcome",
        on: "attack_hit",
        filter: {
          anyOf: [
            { attackSource: "weapon" },
            { attackSource: "unarmed_strike" },
          ],
        },
      },
    },
    {
      name: "fires for any attack source",
      trigger: {
        kind: "attack_outcome",
        on: "attack_hit",
      },
    },
  ] as const)(
    "savage attacker support rejects a trigger that $name",
    ({ trigger }) => {
      const unit = unitLibrary.requireUnit(savageAttackerUnitId);
      if (unit.kind !== "feat" || unit.mechanics.family !== "on_hit_trigger") {
        throw new Error("Expected Savage Attacker mechanics.");
      }
      const nearMiss = unitMechanicsVariant(unit, {
        id: "synthetic_savage_attacker_trigger",
        mechanics: { ...unit.mechanics, trigger },
      });

      expect(battleWeaponDamageDiceRollChoiceSupportForUnit(nearMiss)).toBe(
        "unsupported",
      );
    },
  );

  test("savage attacker support projection chooses either weapon damage dice candidate on a weapon hit", () => {
    const session = savageAttackerBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const state = session.state;
    const subject = weaponAttackSubject(session, "Longsword");
    const target = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [attackTargetFill(target, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
          takeSavageAttacker(session, roll),
        ],
      }),
      "rolledDice",
    );

    expect(damage).toMatchObject({
      kind: "rolledDice",
      weaponDamageDiceRollChoiceProcedureRefs: [
        requireCharacterUnitProcedureRefForTest(
          session,
          spellCasterId,
          savageAttackerUnitId,
        ),
      ],
    });

    const procedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      savageAttackerUnitId,
    );
    const resolvedFirst = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
          takeSavageAttacker(session, roll),
          damageRollFillWithGroups(damage, [[2]], {
            procedureRef,
            selection: "first",
            candidates: [
              { results: [DieRollResult(2)] },
              { results: [DieRollResult(8)] },
            ],
          }),
        ],
      }),
    );
    expect(Number(resolvedFirst.state.combatants.get(spellTargetId)?.hp)).toBe(
      10,
    );

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
          takeSavageAttacker(session, roll),
          damageRollFillWithGroups(damage, [[8]], {
            procedureRef,
            selection: "second",
            candidates: [
              { results: [DieRollResult(2)] },
              { results: [DieRollResult(8)] },
            ],
          }),
        ],
      }),
    );
    expect(Number(resolved.state.combatants.get(spellTargetId)?.hp)).toBe(4);
    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: {
          weaponDamageDiceRollChoicesUsedThisTurn: [
            {
              attackerId: spellCasterId,
              procedureRef: requireCharacterUnitProcedureRefForTest(
                session,
                spellCasterId,
                savageAttackerUnitId,
              ),
            },
          ],
        },
      },
    });
  });

  test("savage attacker is a use the hit offers, decided before the damage roll", () => {
    const session = savageAttackerBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const state = session.state;
    const subject = weaponAttackSubject(session, "Longsword");
    const procedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      savageAttackerUnitId,
    );
    const target = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [attackTargetFill(target, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const hitFills = [
      attackTargetFill(target, spellCasterId, spellTargetId),
      attackRollFill(roll, { total: 15, naturalD20: 10 }),
    ];
    expect(
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: hitFills }),
        "triggeredUseDecision",
      ),
    ).toMatchObject({
      useRef: procedureRef,
      actorId: spellCasterId,
      point: { attackRollHoleId: roll.holeId, outcome: "attackHit" },
      choices: ["use", "decline"],
    });
    const choice = {
      procedureRef,
      selection: "second",
      candidates: [
        { results: [DieRollResult(2)] },
        { results: [DieRollResult(8)] },
      ],
    } as const;

    // Declined, the damage roll offers no choice and refuses one.
    const declinedFills = [
      ...hitFills,
      attackDamageUseDecisionFill(roll.holeId, procedureRef, "decline"),
    ];
    const declinedDamage = requireResultHole(
      resolveBattleSubject({ state, subject, fills: declinedFills }),
      "rolledDice",
    );
    expect(declinedDamage).not.toHaveProperty(
      "weaponDamageDiceRollChoiceProcedureRefs",
    );
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...declinedFills,
          damageRollFillWithGroups(declinedDamage, [[8]], choice),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A weapon damage dice roll choice needs its use taken at the hit.",
    });
    const declined = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...declinedFills,
          damageRollFillWithGroups(declinedDamage, [[8]]),
        ],
      }),
    );
    expect(
      declined.state.currentTurnResources
        .weaponDamageDiceRollChoicesUsedThisTurn,
    ).toEqual([]);

    // Taken, the damage roll needs the two rolls and the roll chosen.
    const takenFills = [...hitFills, takeSavageAttacker(session, roll)];
    const takenDamage = requireResultHole(
      resolveBattleSubject({ state, subject, fills: takenFills }),
      "rolledDice",
    );
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [...takenFills, damageRollFillWithGroups(takenDamage, [[8]])],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A weapon damage dice roll choice taken at the hit needs its two rolls and the roll chosen.",
    });
  });

  test("rejects a weapon dice roll choice from a procedure the damage hole did not offer", () => {
    const session = savageAttackerBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const state = session.state;
    const subject = weaponAttackSubject(session, "Longsword");
    const target = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [attackTargetFill(target, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
          takeSavageAttacker(session, roll),
        ],
      }),
      "rolledDice",
    );

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
          takeSavageAttacker(session, roll),
          damageRollFillWithGroups(damage, [[8]], {
            procedureRef: battleProcedureExecutionRefForTest(
              "foreign-savage-attacker-procedure",
            ),
            selection: "second",
            candidates: [
              { results: [DieRollResult(2)] },
              { results: [DieRollResult(8)] },
            ],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "A weapon damage dice roll choice needs its use taken at the hit.",
    });
  });

  test("savage attacker critical-hit candidates are full doubled weapon dice pools", () => {
    const session = savageAttackerBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const state = session.state;
    const subject = weaponAttackSubject(session, "Longsword");
    const target = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [attackTargetFill(target, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 20, naturalD20: 20 }),
          takeSavageAttacker(session, roll),
        ],
      }),
      "rolledDice",
    );

    expect(damage).toMatchObject({
      kind: "rolledDice",
      weaponDamageDiceRollChoiceProcedureRefs: [
        requireCharacterUnitProcedureRefForTest(
          session,
          spellCasterId,
          savageAttackerUnitId,
        ),
      ],
    });

    const resolved = resolveBattleSubject({
      state,
      subject,
      fills: [
        attackTargetFill(target, spellCasterId, spellTargetId),
        attackRollFill(roll, { total: 20, naturalD20: 20 }),
        takeSavageAttacker(session, roll),
        damageRollFillWithGroups(damage, [[2, 3]], {
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            spellCasterId,
            savageAttackerUnitId,
          ),
          selection: "second",
          candidates: [
            { results: [DieRollResult(1), DieRollResult(2)] },
            { results: [DieRollResult(2), DieRollResult(3)] },
          ],
        }),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: {
          weaponDamageDiceRollChoicesUsedThisTurn: [
            {
              attackerId: spellCasterId,
              procedureRef: requireCharacterUnitProcedureRefForTest(
                session,
                spellCasterId,
                savageAttackerUnitId,
              ),
            },
          ],
        },
      },
    });
  });

  test("savage attacker rerolls only weapon dice when the hit has an attack damage rider", () => {
    const session = savageAttackerBattle({
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
      classLevels: [{ className: "rogue", level: classLevel(1) }],
      characterUnitRefs: [
        savageAttackerBattleUnitRef(),
        attackDamageRiderBattleUnitRef(),
      ],
      unitFeatures: [
        characterBattleFeatureInitForTest(
          unitLibrary.requireUnit(rogueSneakAttackUnitId),
          [{ className: "rogue", level: classLevel(1) }],
        ),
      ],
    });
    const state = session.state;
    const subject = weaponAttackSubject(session, "Shortbow");
    const target = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [attackTargetFill(target, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const hitFills = [
      attackTargetFill(target, spellCasterId, spellTargetId),
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
      }),
      attackDamageUseDecisionFill(
        roll.holeId,
        requireCharacterUnitProcedureRefForTest(
          session,
          spellCasterId,
          rogueSneakAttackUnitId,
        ),
      ),
      takeSavageAttacker(session, roll),
    ];
    const damage = requireResultHole(
      resolveBattleSubject({ state, subject, fills: hitFills }),
      "rolledDice",
    );

    expect(damage).toMatchObject({
      kind: "rolledDice",
      attackDamageRiders: [
        {
          attackerId: spellCasterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            spellCasterId,
            rogueSneakAttackUnitId,
          ),
          optional: true,
          damage: { dice: 1, dieSize: 6, damageType: "piercing" },
        },
      ],
      weaponDamageDiceRollChoiceProcedureRefs: [
        requireCharacterUnitProcedureRefForTest(
          session,
          spellCasterId,
          savageAttackerUnitId,
        ),
      ],
    });

    const resolved = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...hitFills,
        damageRollFillWithGroups(damage, [[5], [6]], {
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            spellCasterId,
            savageAttackerUnitId,
          ),
          selection: "second",
          candidates: [
            { results: [DieRollResult(2)] },
            { results: [DieRollResult(5)] },
          ],
        }),
      ],
    });

    expect(resolved).toMatchObject({
      tag: "resolved",
      snapshot: {
        turn: {
          attackDamageRidersUsedThisTurn: [
            {
              attackerId: spellCasterId,
              procedureRef: requireCharacterUnitProcedureRefForTest(
                session,
                spellCasterId,
                rogueSneakAttackUnitId,
              ),
            },
          ],
          weaponDamageDiceRollChoicesUsedThisTurn: [
            {
              attackerId: spellCasterId,
              procedureRef: requireCharacterUnitProcedureRefForTest(
                session,
                spellCasterId,
                savageAttackerUnitId,
              ),
            },
          ],
        },
      },
    });
  });

  // An object attack has no Savage Attacker outcome yet, so the Attack action
  // offers an object target only when no Savage Attacker fires against one.
  test("savage attacker hides the object target only when its trigger fires against objects", () => {
    const session = savageAttackerBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const subject = weaponAttackSubject(session, "Longsword");
    const objectTargetOffered = (state: BattleState) =>
      requireResultHole(
        resolveBattleSubject({ state, subject, fills: [] }),
        "targetChoice",
      ).attack?.acceptsObjectTarget;

    expect(objectTargetOffered(session.state)).toBeUndefined();
    expect(
      objectTargetOffered(
        withSavageAttackerTrigger(session.state, {
          on: "attackHit",
          filter: { anyOf: [{ attackSource: "weapon", target: "creature" }] },
        }),
      ),
    ).toBe(true);
  });

  test("savage attacker cannot be used after a miss or on non-weapon damage", () => {
    const weaponSession = savageAttackerBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const weaponState = weaponSession.state;
    const subject = weaponAttackSubject(weaponSession, "Longsword");
    const target = requireResultHole(
      resolveBattleSubject({ state: weaponState, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state: weaponState,
        subject,
        fills: [attackTargetFill(target, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const hitDamage = requireResultHole(
      resolveBattleSubject({
        state: weaponState,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
          takeSavageAttacker(weaponSession, roll),
        ],
      }),
      "rolledDice",
    );

    expect(
      resolveBattleSubject({
        state: weaponState,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 1, naturalD20: 2 }),
          damageRollFillWithGroups(hitDamage, [[8]], {
            procedureRef: requireCharacterUnitProcedureRefForTest(
              weaponSession,
              spellCasterId,
              savageAttackerUnitId,
            ),
            selection: "second",
            candidates: [
              { results: [DieRollResult(2)] },
              { results: [DieRollResult(8)] },
            ],
          }),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });

    const unarmedSession = savageAttackerBattle({ attack: null });
    const unarmedState = unarmedSession.state;
    const unarmedSubject = characterAttackSubjectForTest(
      unarmedState,
      spellCasterId,
      "Unarmed Strike",
    );
    const unarmedTarget = requireResultHole(
      resolveBattleSubject({
        state: unarmedState,
        subject: unarmedSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const unarmedRoll = requireResultHole(
      resolveBattleSubject({
        state: unarmedState,
        subject: unarmedSubject,
        fills: [attackTargetFill(unarmedTarget, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const unarmedDamage = resolveBattleSubject({
      state: unarmedState,
      subject: unarmedSubject,
      fills: [
        attackTargetFill(unarmedTarget, spellCasterId, spellTargetId),
        attackRollFill(unarmedRoll, { total: 15, naturalD20: 10 }),
      ],
    });

    expect(unarmedDamage).not.toMatchObject({
      holes: [
        expect.objectContaining({
          weaponDamageDiceRollChoiceProcedureRefs: [
            requireCharacterUnitProcedureRefForTest(
              weaponSession,
              spellCasterId,
              savageAttackerUnitId,
            ),
          ],
        }),
      ],
    });
  });

  // SRD 5.2.1 Savage Attacker rolls "the weapon's damage dice" twice. The
  // Blowgun deals a flat "1 Piercing", so its hit offers no use, even when a
  // rider's dice make the hit roll damage.
  test("savage attacker is not offered on a flat-damage Blowgun hit", () => {
    const eligibleRefs = (weapon: "weapon_blowgun" | "weapon_longsword") => {
      const session = savageAttackerBattle({
        attack: zeroAbilityWeaponAttack(weapon),
      });
      const attacker = session.state.combatants.get(spellCasterId);
      if (
        attacker?.origin.kind !== "character" ||
        attacker.origin.attack === null
      ) {
        throw new Error("Expected the character's weapon attack.");
      }
      return {
        session,
        refs: eligibleWeaponDamageDiceRollChoiceProcedureRefs(
          session.state,
          spellCasterId,
          attacker.origin.attack,
          "creature",
          ATTACK_ACTION_GRANT,
        ),
      };
    };
    const longsword = eligibleRefs("weapon_longsword");
    expect(longsword.refs).toEqual([
      requireCharacterUnitProcedureRefForTest(
        longsword.session,
        spellCasterId,
        savageAttackerUnitId,
      ),
    ]);
    expect(eligibleRefs("weapon_blowgun").refs).toEqual([]);
  });

  test("savage attacker is unavailable after one use in the same turn", () => {
    const baseSession = savageAttackerBattle({
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const base = baseSession.state;
    const state: BattleState = {
      ...base,
      currentTurnResources: {
        ...base.currentTurnResources,
        weaponDamageDiceRollChoicesUsedThisTurn: [
          {
            attackerId: spellCasterId,
            procedureRef: requireCharacterUnitProcedureRefForTest(
              baseSession,
              spellCasterId,
              savageAttackerUnitId,
            ),
          },
        ],
      },
    };
    const subject = weaponAttackSubject(
      battleRuntimeSessionForTest({ state, context: baseSession.context }),
      "Longsword",
    );
    const target = requireResultHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "targetChoice",
    );
    const roll = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [attackTargetFill(target, spellCasterId, spellTargetId)],
      }),
      "attackRoll",
    );
    const damage = requireResultHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          attackTargetFill(target, spellCasterId, spellTargetId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );

    expect(damage).not.toHaveProperty(
      "weaponDamageDiceRollChoiceProcedureRefs",
    );
  });
});

describe("QMBT21 Classic non-SRD deterministic feature profile slice", () => {
  test("mycelium_step is admitted and projected through production alternate action cost support", () => {
    const unit = mechanicsOnlyMyceliumStepUnit(myceliumStepInput);

    expect(
      battleUnitRefWithSupportProfiles({ unitRef: { unitId: unit.id }, unit }),
    ).toEqual(
      Result.succeed({
        unit,
        supportProfiles: [
          {
            kind: "alternateActionCost",
            from: {
              kind: "standardAction",
              actions: ["dash"],
            },
            to: { kind: "bonusAction" },
          },
        ],
      }),
    );
  });
});

function withSavageAttackerTrigger(
  state: BattleState,
  trigger: AttackOutcomeTrigger,
): BattleState {
  const attacker = state.combatants.get(spellCasterId);
  if (attacker?.origin.kind !== "character") {
    throw new Error("Expected the Savage Attacker character.");
  }
  const origin = attacker.origin;
  const procedureBindings = origin.execution.procedureBindings.map((binding) =>
    binding.procedure.kind === "unitSupportProfile" &&
    typeof binding.procedure.execution === "object" &&
    binding.procedure.execution.kind ===
      WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE
      ? {
          ...binding,
          procedure: {
            ...binding.procedure,
            execution: { ...binding.procedure.execution, trigger },
          },
        }
      : binding,
  );
  return {
    ...state,
    combatants: new Map(state.combatants).set(spellCasterId, {
      ...attacker,
      origin: {
        ...origin,
        execution: { ...origin.execution, procedureBindings },
      },
    }),
  };
}

/** The fill that takes Savage Attacker at the hit of the attack roll `roll`. */
function takeSavageAttacker(
  session: Parameters<typeof requireCharacterUnitProcedureRefForTest>[0],
  roll: Parameters<typeof attackRollFill>[0],
): ReturnType<typeof attackDamageUseDecisionFill> {
  return attackDamageUseDecisionFill(
    roll.holeId,
    requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      savageAttackerUnitId,
    ),
  );
}
