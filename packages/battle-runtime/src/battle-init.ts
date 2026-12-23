import type { HeldConsumableInit } from "./held-consumable.ts";
import type { HeldItemChargePoolInit } from "./held-item-charge-pool.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.hunters-prey
import { optionalProperty } from "./optional-property.ts";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { BattleExhaustionConditionLevel } from "./battle-reducer/exhaustion.ts";
import {
  statBlockSpellInvocationAdmissionPlan,
  type StatBlockSpellInvocationAdmissionPlan,
} from "./stat-block-spell-invocation-admission-plan.ts";
import type { ArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import type {
  AbilityModifier,
  AttackBonus,
  Condition,
  DamageType,
  Hp,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import { Hp as toHp } from "@dnd/shared/types";
import type { HeroicInspiration, Language } from "@dnd/shared/game-facts";
import type {
  Ability,
  Size,
  WeaponProficiency,
} from "@dnd/surface/surface/types";
import type {
  StatBlockId,
  StatBlockRecord,
} from "@dnd/surface/surface/stat-block-types";
import { Match, Result } from "effect";
import type {
  AttackDamageAbilityModifierChoice,
  CharacterUnarmedStrikeActionOption,
  CharacterWeaponAttackAbilityChoice,
  CharacterWeaponAttackDamageTypeChoices,
  CharacterWeaponAttackExecutionWeapon,
} from "./battle-action-options.ts";
import type {
  CharacterBattleFeatureInit,
  CharacterBattleActivationAlternateCostInit,
  CharacterBattleSpellSlotForFeatureUseExchangeInit,
  CharacterBattleMetamagicInit,
  CharacterBattleResourceInit,
  CharacterBattleSpellcastingInit,
} from "./character-battle-resources.ts";
import type { CharacterBattleClassLevelInits } from "./character-class-level.ts";
import type {
  BattleObjectId,
  CharacterId,
  CombatantId,
  InitiativeScore,
} from "./identity.ts";
import type {
  BattleDruidWildShapeKnownFormSupportProfile,
  BattleSpeciesLineageId,
  BattleUnitSupportSource,
  BattleUnitSupportProfile,
} from "./unit-feature-support.ts";
import type { BattleStatBlockPresentationSource } from "./battle-runtime-context.ts";
import {
  projectAuthoredStatBlock,
  resolveAuthoredStatBlockChoices,
  resolveAuthoredStatBlockLairPresence,
  type AuthoredStatBlockProjection,
} from "./stat-block-authored-projection.ts";
import { battleStatBlockProjectionFailureMessage } from "./stat-block-projection-failure.ts";
import type {
  BattleStatBlockInvalidResourceDeclaration,
  BattleStatBlockProjectionFailure,
} from "./stat-block-projection-failure.ts";
import {
  admitStatBlockResourceGraph,
  type StatBlockResourceGraphAdmissionFailure,
} from "./stat-block-execution-state.ts";
import type {
  BattleDruidWildShapeKnownForm,
  BattleDruidWildShapeKnownFormProjection,
} from "./druid-wild-shape-known-form-execution.ts";
import type {
  BattleDruidWildShapeFormSpeeds,
  LiteralStatBlockSpeed,
  LiteralWalkStatBlockSpeed,
} from "./druid-wild-shape-known-form-runtime.ts";
export type { BattleDruidWildShapeKnownForm } from "./druid-wild-shape-known-form-execution.ts";
import type {
  BattleAmmunitionStock,
  BattleStateInitLeafIssue,
  CharacterBattleUnarmoredArmorClassBases,
} from "./battle-state-execution.ts";
import { battleStateInitIssueMessage } from "./battle-reducer/domain-helpers.ts";
import {
  battleStatBlockCombatantSource,
  statBlockInitialConditionImmunityIssue,
  type BattleStatBlockCombatantSource,
  type StatBlockResourceGraphCombatantAdmissionIssue,
} from "./stat-block-combatant-admission.ts";
import type { CharacterZeroHpLifecycleInit } from "./zero-hp-lifecycle.ts";
import { statBlockTraitsAreSupported } from "./statblock-action-support.ts";
import {
  wildShapeKnownFormEligibilityIssue,
  type WildShapeKnownFormEligibilityIssueCode,
} from "./druid-wild-shape-form-eligibility.ts";

export type BattleUnitRef = {
  readonly unit: BattleUnitSupportSource;
  readonly supportProfiles: readonly BattleUnitSupportProfile[];
};

// Init-time weapon attack facts omit the execution references and derived
// mastery flag; those are computed from the selected loadout and mastery
// selections so the init contract cannot carry mismatched derived state.
export type CharacterBattleCreatureInitWeaponAttack = {
  readonly kind: "weapon";
  readonly weapon: CharacterWeaponAttackExecutionWeapon;
  readonly ability: Ability;
  readonly abilityModifier: AbilityModifier;
  readonly attackBonus?: AttackBonus;
  readonly damageAbilityModifier?: AbilityModifier;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoice;
  readonly damageBonus?: number;
  readonly damageTypeChoices?: CharacterWeaponAttackDamageTypeChoices;
  readonly alternateAbilityChoices?: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>;
};

/**
 * A weapon the character owns outside its selected loadout, carried (sheathed
 * or stowed) when the battle starts. Battle binds its attack at the start, so
 * the character can equip it during the battle.
 */
export type CharacterBattleOtherOwnedWeaponInit = {
  /** The battle object for this one weapon; each copy has its own. */
  readonly itemId: BattleObjectId;
  readonly attack: CharacterBattleCreatureInitWeaponAttack;
};

export function characterBattleCreatureInitWeaponAttack(
  fields: CharacterBattleCreatureInitWeaponAttack,
): CharacterBattleCreatureInitWeaponAttack {
  return {
    kind: fields.kind,
    weapon: fields.weapon,
    ability: fields.ability,
    abilityModifier: fields.abilityModifier,
    ...optionalProperty("attackBonus", fields.attackBonus),
    ...optionalProperty("damageAbilityModifier", fields.damageAbilityModifier),
    ...(fields.attackDamageAbilityModifierChoice === undefined
      ? {}
      : {
          attackDamageAbilityModifierChoice:
            fields.attackDamageAbilityModifierChoice,
        }),
    ...optionalProperty("damageBonus", fields.damageBonus),
    ...optionalProperty("damageTypeChoices", fields.damageTypeChoices),
    ...optionalProperty(
      "alternateAbilityChoices",
      fields.alternateAbilityChoices,
    ),
  };
}

import type {
  BattleWalkSpeed,
  CharacterBattleD20Statistics,
  CharacterBattleInvocationFeature,
  CharacterBattleLoadoutRef,
  CharacterBattleWeaponMasterySelection,
} from "./character-creature-execution-facts.ts";
export type {
  BattleWalkSpeed,
  CharacterBattleD20Statistics,
  CharacterBattleInvocationFeature,
  CharacterBattleLoadoutRef,
  CharacterBattleWeaponMasterySelection,
} from "./character-creature-execution-facts.ts";

export type BattleDruidWildShapeKnownFormIssue =
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "duplicateFormIdentity";
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "ineligible";
      readonly eligibilityIssue: WildShapeKnownFormEligibilityIssueCode;
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason:
        | "nonLiteralSize"
        | "unresolvedDamageTypeChoice"
        | "unresolvedGmSpeedChoice"
        | "unsupportedFormRestrictedSpeed"
        | "unsupportedQualifiedConditionImmunity"
        | "unresolvedLairPresence"
        | "missingWalkSpeed";
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "invalidResourceLimit";
      readonly issues: ReadonlyNonEmptyArray<BattleStatBlockInvalidResourceDeclaration>;
    }
  | {
      readonly tag: "battleDruidWildShapeKnownFormIssue";
      readonly statBlockId: StatBlockId;
      readonly reason: "resourceGraph";
      readonly issues: ReadonlyNonEmptyArray<StatBlockResourceGraphAdmissionFailure>;
    };

export type BattleDruidWildShapeKnownFormsIssue = {
  readonly tag: "battleDruidWildShapeKnownFormsIssue";
  readonly issues: ReadonlyNonEmptyArray<BattleDruidWildShapeKnownFormIssue>;
};

const WILD_SHAPE_KNOWN_FORM_ELIGIBILITY_MESSAGES = {
  creatureType:
    "Druid Wild Shape battle forms require eligible Beast Stat Blocks.",
  challengeRating:
    "Druid Wild Shape battle forms cannot exceed the Druid's maximum Challenge Rating.",
  flySpeed:
    "Druid Wild Shape battle forms cannot have a Fly Speed at this Druid level.",
} as const satisfies Record<WildShapeKnownFormEligibilityIssueCode, string>;

type WildShapeKnownFormScalarProjectionFailureReason = Exclude<
  BattleStatBlockProjectionFailure["reason"],
  | "unsupportedProcedureBinding"
  | "invalidSizeSelection"
  | "inapplicableSizeSelection"
  | "invalidDamageTypeSelection"
  | "inapplicableDamageTypeSelection"
>;

const WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES = {
  nonLiteralSize: "Druid Wild Shape battle forms require literal Size.",
  unresolvedDamageTypeChoice:
    "Druid Wild Shape battle forms require settled Resistances.",
  unresolvedLairPresence:
    "Druid Wild Shape battle forms cannot have uses that depend on the form being in its lair.",
  unsupportedFormRestrictedSpeed:
    "Druid Wild Shape battle forms require an active form before selecting form-restricted Speeds.",
  unresolvedGmSpeedChoice:
    "Druid Wild Shape battle forms require the GM's Table Decision selecting one authored Speed alternative.",
  unsupportedQualifiedConditionImmunity:
    "Druid Wild Shape battle forms cannot apply a qualified condition Immunity without its qualifying state.",
  invalidResourceLimit:
    "Druid Wild Shape battle forms require valid Stat Block resource limits.",
} as const satisfies Record<
  WildShapeKnownFormScalarProjectionFailureReason,
  string
>;

type DruidWildShapeKnownFormDisposition =
  | { readonly kind: "skip" }
  | {
      readonly kind: "issue";
      readonly issue: BattleDruidWildShapeKnownFormIssue;
    }
  | {
      readonly kind: "admitted";
      readonly form: BattleDruidWildShapeKnownForm;
    };

export function battleAvailableDruidWildShapeKnownForms(input: {
  readonly forms: readonly StatBlockRecord[];
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): Result.Result<
  readonly BattleDruidWildShapeKnownForm[],
  BattleDruidWildShapeKnownFormsIssue
> {
  const issues = duplicateWildShapeKnownFormIssues(input.forms);
  const parsed: BattleDruidWildShapeKnownForm[] = [];
  for (const form of input.forms) {
    const disposition = admitDruidWildShapeKnownForm(form, input.profile);
    Match.value(disposition).pipe(
      Match.when({ kind: "skip" }, () => undefined),
      Match.when({ kind: "issue" }, ({ issue }) => issues.push(issue)),
      Match.when({ kind: "admitted" }, ({ form: admittedForm }) =>
        parsed.push(admittedForm),
      ),
      Match.exhaustive,
    );
  }
  const [firstIssue, ...remainingIssues] = issues;
  return firstIssue === undefined
    ? Result.succeed(parsed)
    : Result.fail({
        tag: "battleDruidWildShapeKnownFormsIssue",
        issues: [firstIssue, ...remainingIssues],
      });
}

function duplicateWildShapeKnownFormIssues(
  forms: readonly StatBlockRecord[],
): BattleDruidWildShapeKnownFormIssue[] {
  const seenIds = new Set<StatBlockId>();
  const duplicateIssues: BattleDruidWildShapeKnownFormIssue[] = [];
  const duplicateIds = new Set<StatBlockId>();
  for (const form of forms) {
    if (seenIds.has(form.id) && !duplicateIds.has(form.id)) {
      duplicateIds.add(form.id);
      duplicateIssues.push({
        tag: "battleDruidWildShapeKnownFormIssue",
        statBlockId: form.id,
        reason: "duplicateFormIdentity",
      });
    }
    seenIds.add(form.id);
  }
  return duplicateIssues;
}

function admitDruidWildShapeKnownForm(
  form: StatBlockRecord,
  profile: BattleDruidWildShapeKnownFormSupportProfile,
): DruidWildShapeKnownFormDisposition {
  const eligibilityIssue = wildShapeKnownFormEligibilityIssue({
    form,
    profile,
  });
  if (eligibilityIssue !== undefined) {
    return {
      kind: "issue",
      issue: {
        tag: "battleDruidWildShapeKnownFormIssue",
        statBlockId: form.id,
        reason: "ineligible",
        eligibilityIssue: eligibilityIssue.code,
      },
    };
  }
  if (!statBlockTraitsAreSupported(form.statBlock.traits)) {
    return { kind: "skip" };
  }
  const projected = projectAuthoredStatBlock(form);
  if (Result.isFailure(projected)) {
    return wildShapeProjectionDisposition(form.id, projected.failure);
  }
  const formProjection = battleDruidWildShapeFormProjectionStatBlock(
    projected.success,
  );
  if (Result.isFailure(formProjection)) {
    return { kind: "issue", issue: formProjection.failure };
  }
  const resourceGraph = admitStatBlockResourceGraph(formProjection.success);
  if (Result.isFailure(resourceGraph)) {
    return {
      kind: "issue",
      issue: {
        tag: "battleDruidWildShapeKnownFormIssue",
        statBlockId: form.id,
        reason: "resourceGraph",
        issues: resourceGraph.failure,
      },
    };
  }
  return {
    kind: "admitted",
    form: battleDruidWildShapeKnownForm(resourceGraph.success),
  };
}

function wildShapeProjectionDisposition(
  statBlockId: StatBlockId,
  failure: BattleStatBlockProjectionFailure,
): DruidWildShapeKnownFormDisposition {
  return Match.value(failure).pipe(
    Match.when({ reason: "unsupportedProcedureBinding" }, () => ({
      kind: "skip" as const,
    })),
    Match.when({ reason: "nonLiteralSize" }, ({ reason }) => ({
      kind: "issue" as const,
      issue: {
        tag: "battleDruidWildShapeKnownFormIssue" as const,
        statBlockId,
        reason,
      },
    })),
    Match.when({ reason: "unresolvedDamageTypeChoice" }, ({ reason }) => ({
      kind: "issue" as const,
      issue: {
        tag: "battleDruidWildShapeKnownFormIssue" as const,
        statBlockId,
        reason,
      },
    })),
    Match.when({ reason: "unresolvedLairPresence" }, ({ reason }) => ({
      kind: "issue" as const,
      issue: {
        tag: "battleDruidWildShapeKnownFormIssue" as const,
        statBlockId,
        reason,
      },
    })),
    Match.when({ reason: "unsupportedFormRestrictedSpeed" }, ({ reason }) => ({
      kind: "issue" as const,
      issue: {
        tag: "battleDruidWildShapeKnownFormIssue" as const,
        statBlockId,
        reason,
      },
    })),
    Match.when({ reason: "unresolvedGmSpeedChoice" }, ({ reason }) => ({
      kind: "issue" as const,
      issue: {
        tag: "battleDruidWildShapeKnownFormIssue" as const,
        statBlockId,
        reason,
      },
    })),
    Match.when(
      { reason: "unsupportedQualifiedConditionImmunity" },
      ({ reason }) => ({
        kind: "issue" as const,
        issue: {
          tag: "battleDruidWildShapeKnownFormIssue" as const,
          statBlockId,
          reason,
        },
      }),
    ),
    Match.when(
      { reason: "invalidResourceLimit" },
      ({ issues: resourceIssues }) => ({
        kind: "issue" as const,
        issue: {
          tag: "battleDruidWildShapeKnownFormIssue" as const,
          statBlockId,
          reason: "invalidResourceLimit" as const,
          issues: resourceIssues,
        },
      }),
    ),
    // Wild Shape projects each authored form without a caller Size or
    // Resistance choice; these admission-only branches are therefore
    // unreachable here.
    Match.when({ reason: "invalidSizeSelection" }, () => ({
      kind: "skip" as const,
    })),
    Match.when({ reason: "inapplicableSizeSelection" }, () => ({
      kind: "skip" as const,
    })),
    Match.when({ reason: "invalidDamageTypeSelection" }, () => ({
      kind: "skip" as const,
    })),
    Match.when({ reason: "inapplicableDamageTypeSelection" }, () => ({
      kind: "skip" as const,
    })),
    Match.exhaustive,
  );
}

function battleDruidWildShapeKnownForm(
  form: BattleDruidWildShapeKnownFormProjection,
): BattleDruidWildShapeKnownForm {
  // Brands are erased at runtime; the parser applies this brand only after
  // proving roster eligibility, projection facts, supported actions, and the
  // closed procedure/resource graph.
  return form as BattleDruidWildShapeKnownForm;
}

export function wildShapeKnownFormsIssueMessage(
  issues: ReadonlyNonEmptyArray<BattleDruidWildShapeKnownFormIssue>,
): string {
  return issues
    .map((issue) =>
      Match.value(issue).pipe(
        Match.when(
          { reason: "duplicateFormIdentity" },
          () =>
            "Druid Wild Shape battle initialization requires distinct available known forms.",
        ),
        Match.when(
          { reason: "ineligible" },
          ({ eligibilityIssue }) =>
            WILD_SHAPE_KNOWN_FORM_ELIGIBILITY_MESSAGES[eligibilityIssue],
        ),
        Match.when(
          { reason: "nonLiteralSize" },
          () =>
            WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES.nonLiteralSize,
        ),
        Match.when(
          { reason: "unresolvedDamageTypeChoice" },
          () =>
            WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES.unresolvedDamageTypeChoice,
        ),
        Match.when(
          { reason: "unresolvedLairPresence" },
          () =>
            WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES.unresolvedLairPresence,
        ),
        Match.when(
          { reason: "unsupportedFormRestrictedSpeed" },
          () =>
            WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES.unsupportedFormRestrictedSpeed,
        ),
        Match.when(
          { reason: "unresolvedGmSpeedChoice" },
          () =>
            WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES.unresolvedGmSpeedChoice,
        ),
        Match.when(
          { reason: "unsupportedQualifiedConditionImmunity" },
          () =>
            WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES.unsupportedQualifiedConditionImmunity,
        ),
        Match.when(
          { reason: "missingWalkSpeed" },
          () => "Druid Wild Shape battle forms require literal Walk Speed.",
        ),
        Match.when(
          { reason: "invalidResourceLimit" },
          () =>
            WILD_SHAPE_KNOWN_FORM_PROJECTION_FAILURE_MESSAGES.invalidResourceLimit,
        ),
        Match.when({ reason: "resourceGraph" }, ({ issues: resourceIssues }) =>
          resourceIssues
            .map((resourceIssue) =>
              Match.value(resourceIssue).pipe(
                Match.when(
                  { kind: "duplicateResourceOrdinal" },
                  ({ ordinal }) =>
                    `resource declaration ordinal ${String(ordinal)} is duplicated`,
                ),
                Match.when(
                  { kind: "missingResourceDeclaration" },
                  ({ ordinal }) =>
                    `resource reference ${String(ordinal)} is missing`,
                ),
                Match.when(
                  { kind: "invalidSpellcastingResourceOwnership" },
                  ({ ordinal }) =>
                    `spellcasting resource ${String(ordinal)} has invalid ownership`,
                ),
                Match.exhaustive,
              ),
            )
            .join(", "),
        ),
        Match.exhaustive,
      ),
    )
    .join("; ");
}

function battleDruidWildShapeFormProjectionStatBlock(
  projection: AuthoredStatBlockProjection,
): Result.Result<
  BattleDruidWildShapeKnownFormProjection,
  BattleDruidWildShapeKnownFormIssue
> {
  const speeds = battleDruidWildShapeFormProjectionSpeeds(
    projection.runtime.statBlock.speeds,
  );
  if (Result.isFailure(speeds)) {
    return Result.fail({
      tag: "battleDruidWildShapeKnownFormIssue",
      statBlockId: projection.runtime.id,
      reason: "missingWalkSpeed",
    });
  }
  return Result.succeed({
    ...projection.runtime,
    presentation: projection.presentation,
    statBlock: {
      ...projection.runtime.statBlock,
      speeds: speeds.success,
    },
  });
}

function battleDruidWildShapeFormProjectionSpeeds(
  speeds: AuthoredStatBlockProjection["runtime"]["statBlock"]["speeds"],
): Result.Result<BattleDruidWildShapeFormSpeeds, "missingWalkSpeed"> {
  const literalSpeeds: LiteralStatBlockSpeed[] = speeds.map((speed) => ({
    kind: speed.kind,
    feet: speed.feet,
  }));
  const walkSpeed = literalSpeeds.find(
    (speed): speed is LiteralWalkStatBlockSpeed => speed.kind === "walk",
  );
  if (walkSpeed === undefined) {
    return Result.fail("missingWalkSpeed");
  }
  return Result.succeed([
    walkSpeed,
    ...literalSpeeds.filter((speed) => speed !== walkSpeed),
  ]);
}

// SRD 5.2.1 "Knocking Out a Creature": a knocked-out creature is left at 1 HP
// with the Unconscious condition. That condition ends when the Short Rest
// started by Knock Out completes, when it regains HP, or after successful
// DC 10 Wisdom (Medicine) first aid. Battle runtime executes the HP-healing
// ending path; rest completion and first aid are carried for session workflows.
import type { BattlePositiveHpUnconscious } from "./positive-hp-unconscious.ts";
export {
  KNOCKED_OUT_UNCONSCIOUS,
  type BattlePositiveHpUnconscious,
} from "./positive-hp-unconscious.ts";

/** Static facts compiled from this same character without any Attunement. */
export type CharacterBattleAttunementEndInit = Pick<
  CharacterBattleCreatureInit,
  | "armorClass"
  | "unarmoredArmorClassBases"
  | "speed"
  | "maxHp"
  | "selectedLoadout"
  | "heldItemChargePool"
  | "attack"
  | "unarmedStrike"
  | "offHandAttack"
  | "otherOwnedWeapons"
  | "unitFeatures"
  | "resources"
  | "spellcasting"
>;

export type CharacterBattleCreatureInit = {
  readonly attunementEnd?: CharacterBattleAttunementEndInit;
  readonly kind: "character";
  readonly characterId: CharacterId;
  readonly characterUnitRefs: readonly BattleUnitRef[];
  readonly classLevels: CharacterBattleClassLevelInits;
  readonly knownLanguages: ReadonlyNonEmptyArray<Language>;
  readonly d20Statistics: CharacterBattleD20Statistics;
  readonly druidWildShapeAvailableForms?: readonly BattleDruidWildShapeKnownForm[];
  readonly weaponProficiencies?: readonly WeaponProficiency[];
  readonly armorClass: ArmorClassState;
  /**
   * Omission has one precise meaning for synthetic/direct fixtures: use the
   * selected ability-sum base when already unarmored, otherwise use the default
   * 10 + Dexterity base for both Shield states.
   */
  readonly unarmoredArmorClassBases?: CharacterBattleUnarmoredArmorClassBases;
  readonly size: Size;
  readonly speed: BattleWalkSpeed;
  readonly currentHp: Hp;
  readonly maxHp: Hp;
  readonly tempHp: Hp;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly conditions?: readonly CharacterInitialCondition[];
  readonly positiveHpUnconscious?: BattlePositiveHpUnconscious;
  readonly zeroHpLifecycle?: CharacterZeroHpLifecycleInit;
  readonly selectedLoadout: CharacterBattleLoadoutRef;
  readonly heldItemChargePool?: HeldItemChargePoolInit;
  readonly heldConsumable?: HeldConsumableInit;
  readonly weaponMasteries: readonly CharacterBattleWeaponMasterySelection[];
  readonly attack: CharacterBattleCreatureInitWeaponAttack | null;
  readonly unarmedStrike: CharacterUnarmedStrikeActionOption;
  readonly offHandAttack?: CharacterBattleCreatureInitWeaponAttack | undefined;
  /** Omission means the character owns no weapon outside its selected loadout. */
  readonly otherOwnedWeapons?: ReadonlyNonEmptyArray<CharacterBattleOtherOwnedWeaponInit>;
  readonly unitFeatures?: readonly CharacterBattleFeatureInit[];
  readonly invocationFeatures?: readonly CharacterBattleInvocationFeature[];
  /** The species lineage the character chose. Omission means it has none. */
  readonly speciesLineageId?: BattleSpeciesLineageId;
  readonly resources?: readonly CharacterBattleResourceInit[];
  /** The Character Sheet's Heroic Inspiration. Omission means the character has none. */
  readonly heroicInspiration?: HeroicInspiration;
  /** The Exhaustion level the character starts with. Omission means none. */
  readonly exhaustionLevel?: BattleExhaustionConditionLevel;
  readonly metamagic?: CharacterBattleMetamagicInit;
  /** Other ways to pay for activating a feature. Omission means none. */
  readonly activationAlternateCosts?: readonly CharacterBattleActivationAlternateCostInit[];
  /** Spell Slot exchanges that restore a feature's use. Omission means none. */
  readonly spellSlotForFeatureUseExchanges?: readonly CharacterBattleSpellSlotForFeatureUseExchangeInit[];
  readonly spellcasting?: CharacterBattleSpellcastingInit;
};

/** Authored Stat Block input accepted by the public battle initializer. */
export type AuthoredStatBlockBattleInitInput = {
  readonly combatantId: CombatantId;
  readonly statBlock: StatBlockRecord;
  /** Caller-owned canonical Spell Definitions, consumed only at admission. */
  readonly unitCatalog: UnitCatalog;
  readonly initiative: InitiativeScore;
  /** Required only when the authored Stat Block declares alternative Sizes. */
  readonly size?: Size;
  /**
   * Required only when the authored Stat Block offers alternative Resistances
   * (the Half-Dragon's Draconic Origin). Attacks that deal damage of the
   * chosen type deal this one.
   */
  readonly chosenDamageType?: DamageType;
  /**
   * Whether the creature is in its lair. Required only when the Stat Block has
   * more uses of something there.
   */
  readonly inLair?: boolean;
  // defaults to max
  readonly currentHp?: Hp;
  readonly tempHp?: Hp;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly conditions: readonly StatBlockInitialCondition[];
  /** The Exhaustion level the creature starts with. Omission means none. */
  readonly exhaustionLevel?: BattleExhaustionConditionLevel;
};

export type AuthoredStatBlockBattleInitIssue =
  | StatBlockBattleInitIssue
  | StatBlockResourceGraphCombatantAdmissionIssue
  | {
      readonly tag: "statBlockProjectionFailure";
      readonly failure: BattleStatBlockProjectionFailure;
    };

export type StatBlockBattleInitIssue = Extract<
  BattleStateInitLeafIssue,
  { readonly tag: "battleStateInitIssue" }
>;

type RuntimeStatBlockBattleInitInput = {
  readonly combatantId: CombatantId;
  readonly statBlock: BattleStatBlockCombatantSource;
  readonly initiative: InitiativeScore;
  readonly currentHp?: Hp;
  readonly tempHp?: Hp;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly conditions: readonly StatBlockInitialCondition[];
  readonly exhaustionLevel?: BattleExhaustionConditionLevel;
  readonly presentation: BattleStatBlockPresentationSource;
  readonly spellInvocationAdmissionPlan: StatBlockSpellInvocationAdmissionPlan;
};

/**
 * Conditions a character can start a battle with. Grappled is left out: it
 * needs its grappler and escape DC, so a battle starts with it only through
 * `BattleStartInput.initialHandGrapples`.
 */
export type CharacterInitialCondition = Exclude<Condition, "grappled">;

export const STAT_BLOCK_INITIAL_CONDITIONS = ["prone"] as const;
export type StatBlockInitialCondition =
  (typeof STAT_BLOCK_INITIAL_CONDITIONS)[number];

type StatBlockBattleCreatureInit = {
  readonly kind: "statBlock";
  readonly source: BattleStatBlockCombatantSource;
  readonly currentHp: Hp;
  readonly tempHp: Hp;
  readonly ammunitionStocks: readonly BattleAmmunitionStock[];
  readonly conditions: readonly StatBlockInitialCondition[];
  readonly exhaustionLevel?: BattleExhaustionConditionLevel;
  readonly presentation: BattleStatBlockPresentationSource;
  readonly spellInvocationAdmissionPlan: StatBlockSpellInvocationAdmissionPlan;
};

type BattleCreatureInitCommon = {
  readonly combatantId: CombatantId;
  readonly initiative: InitiativeScore;
};

export type CharacterBattleCombatantInit = BattleCreatureInitCommon & {
  // The creature init kind is the zero-HP lifecycle authority:
  // characters use death saves; stat block creatures die at 0 HP.
  readonly creatureInit: CharacterBattleCreatureInit;
  /** Character presentation is owned by the character combatant branch. */
  readonly displayName: string;
};

type StatBlockBattleCombatantInit = BattleCreatureInitCommon & {
  // The creature init kind is the zero-HP lifecycle authority:
  // characters use death saves; stat block creatures die at 0 HP.
  readonly creatureInit: StatBlockBattleCreatureInit;
};

/** Public combatant input. Stat Blocks remain authored until lifecycle admission. */
export type BattleCreatureInit =
  | (CharacterBattleCombatantInit & {
      readonly statBlock?: never;
    })
  | (AuthoredStatBlockBattleInitInput & {
      readonly creatureInit?: never;
      readonly displayName?: never;
    });

/** Runtime-paired input available only after the lifecycle projection boundary. */
export type BattleCreatureAdmissionInit =
  | CharacterBattleCombatantInit
  | StatBlockBattleCombatantInit;

export function projectAuthoredStatBlockBattleInit(
  input: AuthoredStatBlockBattleInitInput,
): Result.Result<
  StatBlockBattleCombatantInit,
  AuthoredStatBlockBattleInitIssue
> {
  const resolvedStatBlock = resolveAuthoredStatBlockChoices(
    input.statBlock,
    input,
  );
  if (Result.isFailure(resolvedStatBlock)) {
    return Result.fail({
      tag: "statBlockProjectionFailure",
      failure: resolvedStatBlock.failure,
    });
  }
  const statBlock = resolveAuthoredStatBlockLairPresence(
    resolvedStatBlock.success,
    input.inLair,
  );
  const projected = projectAuthoredStatBlock(statBlock);
  if (Result.isFailure(projected)) {
    return Result.fail({
      tag: "statBlockProjectionFailure",
      failure: projected.failure,
    });
  }
  const source = battleStatBlockCombatantSource(projected.success.runtime);
  if (Result.isFailure(source)) return Result.fail(source.failure);
  return battleCreatureInitFromRuntimeStatBlock({
    ...input,
    statBlock: source.success,
    presentation: projected.success.presentation,
    spellInvocationAdmissionPlan: statBlockSpellInvocationAdmissionPlan(
      statBlock,
      input.unitCatalog,
    ),
  });
}

function battleCreatureInitFromRuntimeStatBlock(
  input: RuntimeStatBlockBattleInitInput,
): Result.Result<StatBlockBattleCombatantInit, StatBlockBattleInitIssue> {
  const initialConditionImmunityIssue = statBlockInitialConditionImmunityIssue(
    input.statBlock,
    [
      ...input.conditions,
      ...(input.exhaustionLevel === undefined ? [] : (["exhaustion"] as const)),
    ],
    input.combatantId,
  );
  if (initialConditionImmunityIssue !== null) {
    return Result.fail(initialConditionImmunityIssue);
  }
  const maxHp = toHp(input.statBlock.statBlock.hp.value);
  return Result.succeed({
    combatantId: input.combatantId,
    initiative: input.initiative,
    creatureInit: {
      kind: "statBlock",
      source: input.statBlock,
      currentHp: input.currentHp ?? maxHp,
      tempHp: input.tempHp ?? toHp(0),
      ammunitionStocks: input.ammunitionStocks,
      conditions: input.conditions,
      ...(input.exhaustionLevel === undefined
        ? {}
        : { exhaustionLevel: input.exhaustionLevel }),
      presentation: input.presentation,
      spellInvocationAdmissionPlan: input.spellInvocationAdmissionPlan,
    },
  });
}

export function authoredStatBlockBattleInitIssueMessage(
  issue: AuthoredStatBlockBattleInitIssue,
): string {
  return Match.value(issue).pipe(
    Match.when({ tag: "battleStateInitIssue" }, ({ message }) => message),
    Match.when({ tag: "statBlockResourceGraphIssue" }, (resourceGraphIssue) =>
      battleStateInitIssueMessage(resourceGraphIssue),
    ),
    Match.when({ tag: "statBlockProjectionFailure" }, ({ failure }) =>
      battleStatBlockProjectionFailureMessage(failure),
    ),
    Match.exhaustive,
  );
}
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE
