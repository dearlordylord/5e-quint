// The Breath Weapon battle shared by the ordinary tests and the marked damage
// replays.
import { abilityModifier, movementFeet } from "@dnd/shared/types";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { battleObjectId } from "./identity.ts";
import { syntheticMarkedDamageFeature } from "./marked-secondary-damage.test-support.ts";
import {
  classSpellListForSpellcastingClassRecord,
  resolveWeaponMasteryReference,
} from "@dnd/surface/surface/unit-catalog";
import {
  admitResolvedCharacterWeaponAttackExecutionWeapon,
  testGreataxeAttack,
  actionSurgeResource,
  cunningStrikeFeature,
  cunningStrikeUnitRefs,
  sneakAttackFeature,
  greataxeWeaponMasterySelections,
  masteryCleaveUnitRefs,
  spellRecord,
  wizardSpellcasting,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { expect } from "vitest";
import { DieRollResult } from "@dnd/shared/types";
import { Result } from "effect";
import type {
  BattleFill,
  BattleHole,
  BattleRuntimeSession,
  CombatantId,
} from "./index.ts";
import {
  characterCreature,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  speciesDragonbornBreathWeaponUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  battleId,
  battleAttackActionAreaSaveDamageReplacementSupportForUnit,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  startBattle,
} from "./unit-profile-admission.test-support.ts";
import { extraAttackBattleUnitRef } from "./unit-profile-admission-feature-fixture.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

export const breathWeaponUnit = unitLibrary.requireUnit(
  speciesDragonbornBreathWeaponUnitId,
);

export const secondTargetId = combatantId("dragonborn-breath-second-target");

export type TargetChoiceHole = Extract<
  BattleHole,
  { readonly kind: "targetChoice" }
>;

export type TargetFacts = NonNullable<
  Extract<BattleFill, { readonly kind: "targetChoice" }>["spatialFacts"]
>;

/** What Hellish Rebuke needs to know if this creature is the one damaged. */
export function reactionFacts(
  hole: TargetChoiceHole,
  reactorId: CombatantId,
): TargetFacts {
  return damageSourceFactsAsAsked(hole, {
    nearSourceId: spellCasterId,
    reactorIds: [spellTargetId, secondTargetId],
    reactorSeesSource: true,
  }).filter((fact) => fact.reactorId === reactorId);
}

/** The second creature takes the mark's extra damage at this distance. */
export function markedSecondaryTargetFill(
  hole: TargetChoiceHole,
  distanceFeet: number,
  extraFacts: TargetFacts = [],
) {
  const request = hole.visibleSecondaryDamageTargetRequest;
  if (request === undefined) {
    throw new Error("Expected a question about the second creature.");
  }
  const { rangeFromOriginalTargetFeet: _asked, ...fact } = request;
  return targetFill(hole, secondTargetId, [
    {
      ...fact,
      targetId: secondTargetId,
      distanceFromOriginalTargetFeet: movementFeet(distanceFeet),
    },
    ...extraFacts,
  ]);
}

export const earlyReadiedCasterId = combatantId("early-ready-caster");

export const lateReadiedCasterId = combatantId("late-ready-caster");

export const earlyReadiedVictimId = combatantId("early-ready-victim");

export const lateReadiedVictimId = combatantId("late-ready-victim");

export function clericMagicInitiateGuidingBolt() {
  const feat = unitLibrary.requireUnit("feat_magic_initiate_cleric");
  const cleric = unitLibrary.requireUnit("class_cleric");
  if (
    feat.kind !== "feat" ||
    feat.mechanics.family !== "magic_initiate" ||
    cleric.kind !== "class" ||
    cleric.className !== "cleric" ||
    cleric.spellcasting === undefined
  )
    throw new Error(
      "Expected Magic Initiate (Cleric) and its published spell list.",
    );
  const spell = spellRecord("guiding_bolt");
  return {
    resource: {
      unit: feat,
      spellAccessFreeCast: { spellId: spell.id, count: 1 },
      usesRemaining: 1,
    },
    access: {
      source: {
        tag: "feat",
        sourceUnit: feat,
        spellList: {
          className: cleric.className,
          ...classSpellListForSpellcastingClassRecord(cleric),
        },
      },
      spellcastingAbilityModifier: 3,
      cantrips: [spellRecord("light"), spellRecord("sacred_flame")],
      levelOneSpell: spell,
    },
  } as const;
}

export function zeroAbilityMasteredGreataxeAttack() {
  const unit = unitLibrary.requireUnit("weapon_greataxe");
  if (unit.kind !== "weapon") {
    throw new Error("Expected Greataxe weapon Unit.");
  }
  return {
    ...testGreataxeAttack(abilityModifier(0)),
    ...Result.getOrThrow(
      admitResolvedCharacterWeaponAttackExecutionWeapon(
        Result.getOrThrow(resolveWeaponMasteryReference(unit, unitLibrary)),
        battleObjectId(`main:${unit.id}`),
        greataxeWeaponMasterySelections(),
      ),
    ),
  };
}

export function breathWeaponBattle(
  input: {
    readonly markedSecondaryDamage?: true;
    readonly guidingBolt?: true;
    readonly concentratingTarget?: boolean;
    readonly damageReactions?: true | "primary";
    readonly readiedChildren?: true;
    readonly cleave?: true;
    readonly cunning?: true;
    readonly extraAttack?: boolean;
    readonly usesRemaining?: number;
  } = {},
): BattleRuntimeSession {
  const initiate = input.guidingBolt
    ? clericMagicInitiateGuidingBolt()
    : undefined;
  const result = startBattle({
    battleId: battleId("dragonborn-breath-weapon-runtime"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Dragonborn Fighter",
        initiative: 20,
        ...(input.markedSecondaryDamage
          ? {
              attack: input.cleave
                ? zeroAbilityMasteredGreataxeAttack()
                : zeroAbilityWeaponAttack(
                    input.cunning ? "weapon_shortsword" : "weapon_longsword",
                  ),
              ...(input.cleave
                ? {
                    weaponMasteries: greataxeWeaponMasterySelections(),
                    // Heavy weapons need Strength 13 (equipment.md:74).
                    d20Statistics: testCharacterD20Statistics({ str: 13 }),
                  }
                : {}),
              classLevels: [
                { className: "ranger" as const, level: classLevel(11) },
                { className: "fighter" as const, level: classLevel(2) },
                ...(input.cunning
                  ? [{ className: "rogue" as const, level: classLevel(5) }]
                  : []),
              ],
              ...(input.cunning
                ? {
                    unitFeatures: [
                      sneakAttackFeature({ classLevel: 5 }),
                      cunningStrikeFeature(),
                    ],
                  }
                : {}),
              spellcasting: {
                ...wizardSpellcasting({
                  cantrips:
                    initiate === undefined ? [spellRecord("ray_of_frost")] : [],
                  preparedSpells: [spellRecord("hunters_mark")],
                }),
                ...(initiate === undefined
                  ? {}
                  : { spellAccesses: [initiate.access] }),
                spellcastingSource: {
                  tag: "classSpellcasting" as const,
                  className: "ranger" as const,
                  abilityModifier: 3,
                },
              },
            }
          : {
              classLevels: [
                { className: "fighter" as const, level: classLevel(5) },
              ],
            }),
        characterUnitRefs: [
          breathWeaponUnitRef(),
          ...(input.cleave ? masteryCleaveUnitRefs() : []),
          ...(input.cunning ? cunningStrikeUnitRefs() : []),
          ...(input.markedSecondaryDamage
            ? [syntheticMarkedDamageFeature()]
            : []),
          ...(input.extraAttack === true ? [extraAttackBattleUnitRef()] : []),
        ],
        resources: [
          ...(input.markedSecondaryDamage ? [actionSurgeResource()] : []),
          ...(initiate === undefined ? [] : [initiate.resource]),
          {
            unit: breathWeaponUnit,
            ...(input.usesRemaining === undefined
              ? {}
              : { usesRemaining: input.usesRemaining }),
          },
        ],
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Failed Save Target",
        ...(input.damageReactions
          ? {
              ...(input.damageReactions === "primary"
                ? {
                    classLevels: [
                      { className: "warlock" as const, level: classLevel(3) },
                    ],
                  }
                : {}),
              spellcasting: {
                ...wizardSpellcasting({
                  cantrips: [],
                  preparedSpells: [spellRecord("hellish_rebuke")],
                  spellSlots: [{ spellLevel: 2, count: 1 }],
                }),
                ...(input.damageReactions === "primary"
                  ? {
                      spellcastingSource: {
                        tag: "classSpellcasting" as const,
                        className: "warlock" as const,
                        abilityModifier: 3,
                      },
                    }
                  : {}),
              },
            }
          : input.concentratingTarget
            ? {
                spellcasting: wizardSpellcasting({
                  cantrips: [],
                  preparedSpells: [spellRecord("hunters_mark")],
                }),
              }
            : {}),
        initiative: 10,
        currentHp: 20,
        maxHp: 20,
      }),
      characterCreature({
        combatantId: secondTargetId,
        displayName: "Successful Save Target",
        ...(input.damageReactions === true
          ? {
              spellcasting: wizardSpellcasting({
                cantrips: [],
                preparedSpells: [
                  spellRecord("hellish_rebuke"),
                  spellRecord("hunters_mark"),
                ],
                spellSlots: [
                  { spellLevel: 1, count: 1 },
                  { spellLevel: 2, count: 1 },
                ],
              }),
            }
          : {}),
        initiative: input.readiedChildren ? 40 : 9,
        currentHp: 20,
        maxHp: 20,
      }),
      ...(input.readiedChildren
        ? [
            characterCreature({
              combatantId: earlyReadiedCasterId,
              displayName: "Early Ready caster",
              initiative: 35,
              spellcasting: wizardSpellcasting({
                cantrips: [spellRecord("acid_splash")],
              }),
            }),
            characterCreature({
              combatantId: lateReadiedCasterId,
              displayName: "Late Ready caster",
              initiative: 30,
              spellcasting: wizardSpellcasting({
                cantrips: [spellRecord("ray_of_frost")],
              }),
            }),
            characterCreature({
              combatantId: earlyReadiedVictimId,
              displayName: "Early Ready target",
              initiative: 8,
              currentHp: 20,
              maxHp: 20,
            }),
            characterCreature({
              combatantId: lateReadiedVictimId,
              displayName: "Late Ready target",
              initiative: 7,
              currentHp: 20,
              maxHp: 20,
            }),
          ]
        : []),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

export function rolledDiceFill(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  rolls: readonly number[],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  const [first, ...rest] = rolls;
  if (first === undefined) {
    throw new Error("Expected at least one die roll.");
  }
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [
      {
        results: [DieRollResult(first), ...rest.map(DieRollResult)],
      },
    ],
  };
}

export function breathWeaponUnitRef() {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(speciesDragonbornBreathWeaponUnitId) },
    unit: breathWeaponUnit,
    sourceFacts: { draconicAncestryDamageType: "fire" },
  });
  const support = battleAttackActionAreaSaveDamageReplacementSupportForUnit({
    unit: breathWeaponUnit,
    draconicAncestryDamageType: "fire",
  });
  if (support === null || support === "unsupported") {
    throw new Error("Expected Breath Weapon support.");
  }
  expect(unitRef).toEqual(
    Result.succeed({
      unit: unitLibrary.requireUnit(speciesDragonbornBreathWeaponUnitId),
      supportProfiles: [support],
    }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}
