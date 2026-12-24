import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";
import {
  abilityModifier,
  armorClassDelta,
  defaultArmorClassState,
} from "@dnd/shared-algebras/armor-class-algebra";
import {
  classLevel,
  movementDeltaFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
import type { SpellRecord, UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { expect } from "vitest";
import { unitId } from "@dnd/shared/game-facts";
import {
  ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE,
  ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE,
  battleId,
  battleUnitRefWithSupportProfiles,
  discoverBattleActCandidates,
  discoverBattleActs,
  resolveBattleSubject,
  startBattle,
  WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  type AvailableBattleAct,
  type CharacterBattleCombatantInit,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  type BattleProcedureExecutionRef,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  PASSIVE_SPEED_BONUS_SUPPORT_PROFILE,
  PASSIVE_SPEED_KIND_GRANTS_SUPPORT_PROFILE,
} from "./unit-feature-support.ts";
import type { PassiveFeatUnit } from "./unit-profile-admission-catalog.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  archerySupportProfile,
  archeryUnitId,
  barbarianExtraAttackUnitId,
  barbarianFastMovementUnitId,
  boonOfCombatProwessUnitId,
  combatProwessSupportProfile,
  extraAttackSupportProfile,
  fighterExtraAttackUnitId,
  greatWeaponFightingUnitId,
  monkExtraAttackUnitId,
  monkUnarmoredMovementUnitId,
  orcAdrenalineRushUnitId,
  orcRelentlessEnduranceUnitId,
  paladinExtraAttackUnitId,
  rangerExtraAttackUnitId,
  rangerRovingUnitId,
  rogueSneakAttackUnitId,
  savageAttackerUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackDamageDispositionFill,
  attackRollFill,
  attackTargetFill,
  characterCreature,
  damageRollFillWithGroups,
  requireHole,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";

export function archeryBattle(input: {
  readonly attack: NonNullable<
    Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["attack"]
  >;
  readonly characterUnitRefs?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["characterUnitRefs"];
}): BattleRuntimeSession {
  const characterUnitRefs = input.characterUnitRefs ?? [archeryBattleUnitRef()];
  const result = startBattle({
    battleId: battleId("unit-profile-archery-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Archer",
        initiative: 20,
        attack: input.attack,
        characterUnitRefs,
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function savageAttackerBattle(input: {
  readonly attack: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"];
  readonly characterUnitRefs?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["characterUnitRefs"];
  readonly classLevels?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["classLevels"];
  readonly currentHp?: number;
  readonly maxHp?: number;
  readonly tempHp?: number;
  readonly resources?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["resources"];
  readonly unitFeatures?: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["unitFeatures"];
}): BattleRuntimeSession {
  const savageAttackerUnitRef = savageAttackerBattleUnitRef();
  const result = startBattle({
    battleId: battleId("unit-profile-savage-attacker-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Savage Attacker",
        initiative: 20,
        attack: input.attack,
        characterUnitRefs: input.characterUnitRefs ?? [savageAttackerUnitRef],
        ...(input.classLevels === undefined
          ? {}
          : { classLevels: input.classLevels }),
        ...(input.unitFeatures === undefined
          ? {}
          : { unitFeatures: input.unitFeatures }),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function greatWeaponFightingBattle(input: {
  readonly attack: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"];
  readonly selectedLoadout: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["selectedLoadout"];
}): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("unit-profile-great-weapon-fighting-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Great Weapon Fighter",
        initiative: 20,
        attack: input.attack,
        characterUnitRefs: [greatWeaponFightingBattleUnitRef()],
        selectedLoadout: input.selectedLoadout,
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function combatProwessBattle(input: {
  readonly attack: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["attack"];
  readonly cantrips?: readonly SpellRecord[];
  readonly targetPreparedSpells?: readonly SpellRecord[];
}): BattleRuntimeSession {
  const result = startBattle({
    battleId: battleId("unit-profile-combat-prowess-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Peerless Aim User",
        initiative: 20,
        attack: input.attack,
        characterUnitRefs: [combatProwessBattleUnitRef()],
        ...(input.cantrips === undefined
          ? {}
          : {
              spellcasting: {
                spellcastingSource: {
                  tag: "classSpellcasting",
                  className: "wizard",
                  abilityModifier: abilityModifier(3),
                },
                proficiencyBonus: proficiencyBonus(2),
                canCastSpells: true,
                cantrips: input.cantrips,
                preparedSpells: [],
                featurePreparedSpells: [],
                spellAccesses: [],
                spellbookRitualSpellAccesses: [],
                invocationSpellAccesses: [],
                spellSlots: [],
              },
            }),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
        ...(input.targetPreparedSpells === undefined
          ? {}
          : {
              spellcasting: {
                spellcastingSource: {
                  tag: "classSpellcasting",
                  className: "wizard",
                  abilityModifier: abilityModifier(3),
                },
                proficiencyBonus: proficiencyBonus(2),
                canCastSpells: true,
                cantrips: [],
                preparedSpells: input.targetPreparedSpells,
                featurePreparedSpells: [],
                spellAccesses: [],
                spellbookRitualSpellAccesses: [],
                invocationSpellAccesses: [],
                spellSlots: [{ spellLevel: 1, count: 1 }],
              },
            }),
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function extraAttackBattle(
  characterUnitRefs: Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["characterUnitRefs"],
): BattleState {
  const result = startBattle({
    battleId: battleId("unit-profile-extra-attack-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Extra Attacker",
        initiative: 20,
        attack: zeroAbilityWeaponAttack("weapon_longsword"),
        characterUnitRefs,
        classLevels: [{ className: "fighter", level: classLevel(5) }],
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

export function fastMovementBattle(
  input: {
    readonly armorClass?: Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["armorClass"];
  } = {},
): BattleState {
  const result = startBattle({
    battleId: battleId("unit-profile-fast-movement-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Fast Barbarian",
        initiative: 20,
        characterUnitRefs: [fastMovementBattleUnitRef()],
        classLevels: [{ className: "barbarian", level: classLevel(5) }],
        ...(input.armorClass === undefined
          ? {}
          : { armorClass: input.armorClass }),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

export function rovingBattle(
  input: {
    readonly armorClass?: Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["armorClass"];
  } = {},
): BattleState {
  const result = startBattle({
    battleId: battleId("unit-profile-roving-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Roving Ranger",
        initiative: 20,
        characterUnitRefs: [rovingBattleUnitRef()],
        classLevels: [{ className: "ranger", level: classLevel(6) }],
        ...(input.armorClass === undefined
          ? {}
          : { armorClass: input.armorClass }),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

type CharacterClassLevels = NonNullable<
  Extract<
    CharacterBattleCombatantInit["creatureInit"],
    { readonly kind: "character" }
  >["classLevels"]
>;

export function monkUnarmoredMovementBattle(
  input: {
    readonly classLevels?: CharacterClassLevels;
    readonly speedBonusFeet?: number;
    readonly armorClass?: Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["armorClass"];
    readonly selectedLoadout?: Extract<
      CharacterBattleCombatantInit["creatureInit"],
      { readonly kind: "character" }
    >["selectedLoadout"];
  } = {},
): BattleState {
  const classLevels: CharacterClassLevels = input.classLevels ?? [
    { className: "monk", level: classLevel(2) },
  ];
  const result = startBattle({
    battleId: battleId("unit-profile-monk-unarmored-movement-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Mobile Monk",
        initiative: 20,
        characterUnitRefs: [
          monkUnarmoredMovementBattleUnitRef(
            classLevels,
            input.speedBonusFeet ?? 10,
          ),
        ],
        classLevels,
        ...(input.armorClass === undefined
          ? {}
          : { armorClass: input.armorClass }),
        ...(input.selectedLoadout === undefined
          ? {}
          : { selectedLoadout: input.selectedLoadout }),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

export function relentlessEnduranceBattle(input: {
  readonly targetHp: number;
  readonly targetMaxHp?: number;
  readonly usesRemaining?: number;
}): BattleRuntimeSession {
  const unit = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
  const result = startBattle({
    battleId: battleId("unit-profile-relentless-endurance-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Attacker",
        initiative: 20,
        attack: zeroAbilityWeaponAttack("weapon_longsword"),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Orc Target",
        initiative: 10,
        currentHp: input.targetHp,
        maxHp: input.targetMaxHp ?? 12,
        resources: [
          input.usesRemaining === undefined
            ? { unit }
            : { unit, usesRemaining: input.usesRemaining },
        ],
        characterUnitRefs: [
          {
            unit: unitLibrary.requireUnit(orcRelentlessEnduranceUnitId),
            supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
          },
        ],
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function adrenalineRushBattle(
  input: { readonly tempHp?: number } & (
    | { readonly resource?: never }
    | {
        readonly resource: { readonly usesRemaining: number } | null;
      }
  ) = {},
): BattleRuntimeSession {
  const unit = unitLibrary.requireUnit(orcAdrenalineRushUnitId);
  const result = startBattle({
    battleId: battleId("unit-profile-adrenaline-rush-admission"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Orc",
        initiative: 20,
        tempHp: input.tempHp ?? 0,
        classLevels: [{ className: "fighter", level: classLevel(5) }],
        resources:
          input.resource === null
            ? []
            : [
                input.resource === undefined
                  ? { unit }
                  : {
                      unit,
                      usesRemaining: input.resource.usesRemaining,
                    },
              ],
        characterUnitRefs: [adrenalineRushBattleUnitRef()],
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Target",
        initiative: 10,
      }),
    ],
  });
  expect(Result.isSuccess(result)).toBe(true);
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function adrenalineRushDashAct(
  session: BattleRuntimeSession,
): AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionStandardAction"; readonly action: "dash" }
  >;
} {
  const act = discoverBattleActs(session).find(isBonusActionWalkDashAct);
  expect(isBonusActionWalkDashAct(act)).toBe(true);
  if (!isBonusActionWalkDashAct(act)) {
    throw new Error("Expected Adrenaline Rush Bonus Action Dash act.");
  }
  return act;
}

function isBonusActionWalkDashAct(
  act: AvailableBattleAct | undefined,
): act is AvailableBattleAct & {
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "bonusActionStandardAction"; readonly action: "dash" }
  >;
} {
  return (
    act !== undefined &&
    act.subject.tag === "bonusActionStandardAction" &&
    act.subject.action === "dash" &&
    act.subject.speedKind === "walk" &&
    act.presentation.kind === "unit" &&
    act.presentation.unitId === orcAdrenalineRushUnitId
  );
}

export function adrenalineRushDashSubject(
  procedureRef: BattleProcedureExecutionRef,
): Extract<
  BattleSubject,
  { readonly tag: "bonusActionStandardAction"; readonly action: "dash" }
> {
  return {
    tag: "bonusActionStandardAction",
    actorId: spellCasterId,
    procedureRef,
    action: "dash",
    speedKind: "walk",
  };
}

export function relentlessEnduranceDisposition(
  session: BattleRuntimeSession,
  damageRoll: number,
): Extract<BattleHole, { readonly kind: "attackDamageDisposition" }> & {
  readonly prefixFills: readonly BattleFill[];
} {
  const state = session.state;
  const subject = weaponAttackSubject(session, "Longsword");
  const target = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
  const roll = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [targetFill] }),
    "attackRoll",
  );
  const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
  const damage = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [targetFill, rollFill] }),
    "rolledDice",
  );
  const damageFill = damageRollFillWithGroups(damage, [[damageRoll]]);
  const awaitingDisposition = resolveBattleSubject({
    state,
    subject,
    fills: [targetFill, rollFill, damageFill],
  });
  const disposition = requireResultHole(
    awaitingDisposition,
    "attackDamageDisposition",
  );
  return {
    ...disposition,
    prefixFills: [targetFill, rollFill, damageFill],
  };
}

export function relentlessEnduranceDamageResult(
  session: BattleRuntimeSession,
  damageRoll: number,
): ReturnType<typeof resolveBattleSubject> {
  const state = session.state;
  const subject = weaponAttackSubject(session, "Longsword");
  const target = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "targetChoice",
  );
  const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
  const roll = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [targetFill] }),
    "attackRoll",
  );
  const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
  const damage = requireResultHole(
    resolveBattleSubject({ state, subject, fills: [targetFill, rollFill] }),
    "rolledDice",
  );
  const damageFill = damageRollFillWithGroups(damage, [[damageRoll]]);
  const withoutDisposition = resolveBattleSubject({
    state,
    subject,
    fills: [targetFill, rollFill, damageFill],
  });
  if (
    withoutDisposition.tag !== "needsHoles" ||
    !battleResolutionHolesForTest(withoutDisposition).some(
      (hole) => hole.kind === "attackDamageDisposition",
    )
  ) {
    return withoutDisposition;
  }
  const disposition = requireResultHole(
    withoutDisposition,
    "attackDamageDisposition",
  );
  return resolveBattleSubject({
    state,
    subject,
    fills: [
      targetFill,
      rollFill,
      damageFill,
      attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
    ],
  });
}

export function extraAttackBattleUnitRef(
  unitId:
    | typeof barbarianExtraAttackUnitId
    | typeof fighterExtraAttackUnitId
    | typeof monkExtraAttackUnitId
    | typeof paladinExtraAttackUnitId
    | typeof rangerExtraAttackUnitId = fighterExtraAttackUnitId,
): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(unitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit,
      supportProfiles: [extraAttackSupportProfile],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function attackDamageRiderBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(rogueSneakAttackUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(rogueSneakAttackUnitId),
      supportProfiles: [ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

/** Savage Attacker: "when you hit a target with a weapon". */
export const savageAttackerSupportProfile = {
  kind: WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
  trigger: {
    on: "attackHit",
    filter: { anyOf: [{ attackSource: "weapon" }] },
  },
} as const;

export function savageAttackerBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(savageAttackerUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(savageAttackerUnitId),
      supportProfiles: [savageAttackerSupportProfile],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function greatWeaponFightingBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(greatWeaponFightingUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(greatWeaponFightingUnitId),
      supportProfiles: [ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function archeryBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = archeryFeatureUnit();
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(archeryUnitId),
      supportProfiles: [archerySupportProfile],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function combatProwessBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(boonOfCombatProwessUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(boonOfCombatProwessUnitId),
      supportProfiles: [combatProwessSupportProfile],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function fastMovementBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(barbarianFastMovementUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(barbarianFastMovementUnitId),
      supportProfiles: [fastMovementSupportProfile()],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function rovingBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(rangerRovingUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(rangerRovingUnitId),
      supportProfiles: [rovingSupportProfile()],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function monkUnarmoredMovementBattleUnitRef(
  classLevels: CharacterClassLevels,
  speedBonusFeet: number,
): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(monkUnarmoredMovementUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
    classLevels,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(monkUnarmoredMovementUnitId),
      supportProfiles: [monkUnarmoredMovementSupportProfile(speedBonusFeet)],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function adrenalineRushBattleUnitRef(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["characterUnitRefs"][number] {
  const unit = unitLibrary.requireUnit(orcAdrenalineRushUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(orcAdrenalineRushUnitId),
      supportProfiles: [adrenalineRushSupportProfile()],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

export function fastMovementSupportProfile() {
  return {
    kind: PASSIVE_SPEED_BONUS_SUPPORT_PROFILE,
    deltaFeet: movementDeltaFeet(10),
    condition: {
      kind: "notWearingArmor",
      categories: ["heavy"],
    },
  } as const;
}

export function monkUnarmoredMovementSupportProfile(speedBonusFeet = 10) {
  return {
    kind: PASSIVE_SPEED_BONUS_SUPPORT_PROFILE,
    deltaFeet: movementDeltaFeet(speedBonusFeet),
    condition: {
      kind: "unarmoredUnshielded",
    },
  } as const;
}

export function rovingSupportProfile() {
  return {
    kind: PASSIVE_SPEED_KIND_GRANTS_SUPPORT_PROFILE,
    speed: rovingSpeedBonusProfile(),
    grants: rovingSpeedKindGrants(),
  } as const;
}

export function adrenalineRushSupportProfile() {
  return {
    kind: BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
    dashTemporaryHitPoints: adrenalineRushProfilePayload(),
  } as const;
}

export function adrenalineRushProfilePayload() {
  return {
    activationCost: { kind: "bonusAction", action: "dash" },
    temporaryHitPoints: { amount: { kind: "proficiencyBonus" } },
    resource: {
      cap: { kind: "proficiencyBonus" },
      resetCadence: "shortOrLongRest",
    },
  } as const;
}

export function rovingSpeedBonusProfile() {
  return {
    deltaFeet: movementDeltaFeet(10),
    condition: {
      kind: "notWearingArmor",
      categories: ["heavy"],
    },
  } as const;
}

export function rovingSpeedKindGrants() {
  return [
    { speedKind: "climb", feet: { kind: "walkSpeed" } },
    { speedKind: "swim", feet: { kind: "walkSpeed" } },
  ] as const;
}

export function rovingMovementHole(
  state: BattleState,
): Extract<BattleHole, { readonly kind: "movement" }> {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.actorId === spellCasterId &&
      candidate.subject.command === "move",
  );
  if (act === undefined) {
    throw new Error("Expected Roving Movement act.");
  }
  return requireHole(act.initialHoles, "movement");
}

export function archeryFeatureUnit(): PassiveFeatUnit {
  const unit = unitLibrary.requireUnit(archeryUnitId);
  expect(isPassiveFeatUnit(unit)).toBe(true);
  if (!isPassiveFeatUnit(unit)) {
    throw new Error("Expected Archery passive feat Unit.");
  }
  return unit;
}

export function isPassiveFeatUnit(unit: UnitRecord): unit is PassiveFeatUnit {
  return unit.kind === "feat" && unit.mechanics.family === "passive";
}

export function heavyArmorClassState(): ReturnType<
  typeof defaultArmorClassState
> {
  return {
    ...defaultArmorClassState(),
    base: {
      kind: "armor",
      category: "heavy",
      formula: { kind: "heavy_fixed", ac: 16 },
    },
    armorTraining: new Set(["heavy"]),
  };
}

export function lightArmorClassState(): ReturnType<
  typeof defaultArmorClassState
> {
  return {
    ...defaultArmorClassState(),
    base: {
      kind: "armor",
      category: "light",
      formula: { kind: "light_dex", base: 11 },
    },
    armorTraining: new Set(["light"]),
  };
}

export function shieldArmorClassState(): ReturnType<
  typeof defaultArmorClassState
> {
  return {
    ...defaultArmorClassState(),
    bonuses: [
      {
        kind: "shield",
        bonus: armorClassDelta(2),
        handUse: "shield",
        trainingRequired: "shield",
      },
    ],
    armorTraining: new Set(["shield"]),
    leftHandUse: "shield",
  };
}

export function shieldLoadout(): Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>["selectedLoadout"] {
  return {
    shield: {
      itemId: battleObjectId("shield:equipment_shield"),
      unitId: unitId("equipment_shield"),
    },
  };
}
