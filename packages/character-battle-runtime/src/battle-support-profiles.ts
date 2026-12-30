import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  admitCharacterBattleResourceForUnit,
  battleUnitForSelectedFeatureOption,
  battleUnitRefWithSupportProfiles,
  passiveDamageResistanceProfileForUnit,
  TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE,
  type CharacterBattleCreatureInit,
  type BattleUnitRef,
  type BattleUnitSupportProfileSourceFacts,
  type CharacterBattleResourceExecutionFacts,
  type ResourceFeatureAdmission,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  characterBuildUnitRefs,
  type CharacterBuildProjection,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { traverseValidation } from "@dnd/shared/validation";
import type { DamageType, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  DRUID_CIRCLE_LAND_HOLE_ID,
  FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
  type DragonbornSpeciesRecord,
  type RestChoiceResistanceFacts,
  type AuthoredUnitFacts,
  type UnitRecord,
  type WeaponMasteryName,
} from "@dnd/surface/surface/types";
import type {
  CharacterSheetDruidCircleLand,
  CharacterSheetFiendishResilience,
} from "@dnd/character-sheet-runtime/battle-init-protocol";
import { type UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Match, Option, Result } from "effect";
import { omitRuntimeDetachedClassSpellChoices } from "./class-spell-choice-projection.ts";
import { admitWeaponDefinition } from "@dnd/battle-runtime/weapon-definition-admission";
import type { UnitMechanicsAdmissionIssueDraft } from "@dnd/surface/surface/mechanics-admission";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";

// KERNEL-COVERAGE: runtime-owner CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.hunters-prey unit-feature.passive-damage-resistance unit-feature.fighter-tactical-master unit-feature.weapon-mastery-push unit-feature.weapon-mastery-slow

type CharacterBattleWeaponMasterySelection = NonNullable<
  CharacterBattleCreatureInit["weaponMasteries"]
>[number];

type AuthoredBattleUnitRef = Omit<BattleUnitRef, "unit"> & {
  readonly unit: AuthoredUnitFacts;
};

const BATTLE_SUPPORTED_WEAPON_MASTERY_UNIT_ID_BY_PROPERTY = {
  cleave: authoredUnitId("mastery_cleave"),
  push: authoredUnitId("mastery_push"),
  sap: authoredUnitId("mastery_sap"),
  slow: authoredUnitId("mastery_slow"),
  topple: authoredUnitId("mastery_topple"),
} as const satisfies Readonly<
  Partial<Record<WeaponMasteryName, UnitRecord["id"]>>
>;

const TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE_MASTERY_UNIT_IDS = [
  BATTLE_SUPPORTED_WEAPON_MASTERY_UNIT_ID_BY_PROPERTY.push,
  BATTLE_SUPPORTED_WEAPON_MASTERY_UNIT_ID_BY_PROPERTY.sap,
  BATTLE_SUPPORTED_WEAPON_MASTERY_UNIT_ID_BY_PROPERTY.slow,
] as const satisfies ReadonlyArray<UnitRecord["id"]>;

export type CharacterBattleSupportProjection = {
  readonly unitRefs: readonly AuthoredBattleUnitRef[];
  readonly sourceFacts: BattleUnitSupportProfileSourceFacts | undefined;
};

type CharacterBattleAdmittedResourceFeature = {
  readonly tag: "admitted";
  readonly procedure: Extract<
    ResourceFeatureAdmission,
    { readonly tag: "admitted" }
  >["procedure"];
};

export type CharacterBattleSupportUnitAdmission = {
  readonly battleUnitRef: AuthoredBattleUnitRef;
  readonly battleResourceAdmission:
    | CharacterBattleAdmittedResourceFeature
    | {
        readonly tag: "battleResource";
        readonly executionFacts: CharacterBattleResourceExecutionFacts;
      }
    | { readonly tag: "notBattleOwned" };
};

export type CharacterBattleSupportAdmission = {
  readonly unitAdmissions: readonly CharacterBattleSupportUnitAdmission[];
  readonly sourceFacts: BattleUnitSupportProfileSourceFacts | undefined;
};

export function characterBattleSupportProjection(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  weaponMasteries?: readonly CharacterBattleWeaponMasterySelection[],
  classLevels?: CharacterBattleCreatureInit["classLevels"],
): Result.Result<
  CharacterBattleSupportProjection,
  ReadonlyNonEmptyArray<BattleSupportProfileIssue>
> {
  const admission = characterBattleSupportAdmission(
    build,
    unitLibrary,
    weaponMasteries,
    classLevels,
  );
  return Result.isFailure(admission)
    ? Result.fail(admission.failure)
    : Result.succeed({
        unitRefs: admission.success.unitAdmissions.map(
          ({ battleUnitRef }) => battleUnitRef,
        ),
        sourceFacts: admission.success.sourceFacts,
      });
}

export function characterBattleSupportAdmission(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  weaponMasteries?: readonly CharacterBattleWeaponMasterySelection[],
  classLevels?: CharacterBattleCreatureInit["classLevels"],
  restChoices?: RestChoiceResistanceFacts,
): Result.Result<
  CharacterBattleSupportAdmission,
  ReadonlyNonEmptyArray<BattleSupportProfileIssue>
> {
  const selectedWeaponMasteries =
    weaponMasteries === undefined
      ? characterBattleWeaponMasterySelections(build, unitLibrary)
      : Result.succeed(weaponMasteries);
  if (Result.isFailure(selectedWeaponMasteries)) {
    return Result.fail(selectedWeaponMasteries.failure);
  }
  const sourceFacts = battleSupportProfileSourceFactsForBuild(
    build,
    unitLibrary,
    restChoices,
  );
  if (Result.isFailure(sourceFacts)) {
    return Result.fail([
      sourceFacts.failure,
    ] as ReadonlyNonEmptyArray<BattleSupportProfileIssue>);
  }
  const buildUnitRefs = traverseValidation(
    characterBattleSupportUnitRefs(build, unitLibrary),
    (unitRef) =>
      withBattleSupportProfiles(
        unitRef,
        unitLibrary,
        classLevels,
        sourceFacts.success,
      ),
  );
  if (Result.isFailure(buildUnitRefs)) {
    return Result.fail(buildUnitRefs.failure);
  }

  const replacementMasteryUnitIds = buildUnitRefs.success.some(
    ({ battleUnitRef }) =>
      battleUnitRefHasTacticalMasterReplacementSupport(battleUnitRef),
  )
    ? TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE_MASTERY_UNIT_IDS
    : [];
  const selectedMasteryAdmissions =
    battleMasteryUnitAdmissionsForSelectedWeapons(
      selectedWeaponMasteries.success,
      unitLibrary,
    );
  if (Result.isFailure(selectedMasteryAdmissions)) {
    return Result.fail(selectedMasteryAdmissions.failure);
  }
  const battleMasteryUnitRefs = traverseValidation(
    replacementMasteryUnitIds.map((unitId) => ({ unitId })),
    (unitRef) =>
      withBattleSupportProfiles(
        unitRef,
        unitLibrary,
        classLevels,
        sourceFacts.success,
      ),
  );
  if (Result.isFailure(battleMasteryUnitRefs)) {
    return Result.fail(battleMasteryUnitRefs.failure);
  }

  return Result.succeed({
    unitAdmissions: uniqueBattleUnitAdmissions([
      ...buildUnitRefs.success,
      ...selectedMasteryAdmissions.success,
      ...battleMasteryUnitRefs.success,
    ]),
    sourceFacts: sourceFacts.success,
  });
}

function characterBattleSupportUnitRefs(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): ReturnType<typeof characterBuildUnitRefs> {
  const spellcasting = build.spellcasting;
  if (spellcasting === undefined) {
    return characterBuildUnitRefs(build, unitLibrary);
  }
  const projectSource = (
    source: (typeof spellcasting.sources)[number],
  ): (typeof spellcasting.sources)[number] => ({
    ...source,
    cantrips: omitRuntimeDetachedClassSpellChoices({
      unitLibrary,
      spellIds: source.cantrips,
      choiceKind: "cantrip",
    }),
    spellbook: omitRuntimeDetachedClassSpellChoices({
      unitLibrary,
      spellIds: source.spellbook,
      choiceKind: "leveledSpell",
    }),
    preparedSpells: omitRuntimeDetachedClassSpellChoices({
      unitLibrary,
      spellIds: source.preparedSpells,
      choiceKind: "leveledSpell",
    }),
  });
  return characterBuildUnitRefs(
    {
      ...build,
      spellcasting: {
        ...spellcasting,
        sources: [
          projectSource(spellcasting.sources[0]),
          ...spellcasting.sources.slice(1).map(projectSource),
        ],
      },
    },
    unitLibrary,
  );
}

export type BattleWeaponDefinitionAdmissionIssue = {
  readonly tag: "battleWeaponDefinitionAdmissionIssue";
  readonly root: { readonly kind: "unit"; readonly id: UnitRecord["id"] };
  readonly admissionReason: UnitMechanicsAdmissionIssueDraft["reason"];
  readonly mechanicsPath: UnitMechanicsPath;
  readonly message: string;
};

export type BattleSupportProfileIssue =
  | { readonly tag: "battleSupportProfileIssue"; readonly message: string }
  | BattleWeaponDefinitionAdmissionIssue;

export function battleWeaponDefinitionAdmissionIssues(
  weaponUnitId: UnitRecord["id"],
  issues: ReadonlyNonEmptyArray<
    UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>
  >,
): ReadonlyNonEmptyArray<BattleWeaponDefinitionAdmissionIssue> {
  const projectIssue = (
    issue: UnitMechanicsAdmissionIssueDraft<UnitMechanicsPath>,
  ): BattleWeaponDefinitionAdmissionIssue => ({
    tag: "battleWeaponDefinitionAdmissionIssue",
    root: { kind: "unit", id: weaponUnitId },
    admissionReason: issue.reason,
    mechanicsPath: issue.mechanicsPath,
    message: issue.message,
  });
  const [firstIssue, ...remainingIssues] = issues;
  return [projectIssue(firstIssue), ...remainingIssues.map(projectIssue)];
}

function battleSupportProfileIssue(
  message: string,
): Result.Result<never, BattleSupportProfileIssue> {
  return Result.fail({ tag: "battleSupportProfileIssue", message });
}

function withBattleSupportProfiles(
  unitRef: ReturnType<typeof characterBuildUnitRefs>[number],
  unitLibrary: UnitCatalog,
  classLevels: CharacterBattleCreatureInit["classLevels"] | undefined,
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): Result.Result<
  CharacterBattleSupportUnitAdmission,
  BattleSupportProfileIssue
> {
  const unitOption = unitLibrary.getUnit(unitRef.unitId);
  if (Option.isNone(unitOption)) {
    return battleSupportProfileIssue(
      `Unknown Character Build Unit for battle initialization: ${unitRef.unitId}.`,
    );
  }
  // The ref's Unit is the one the battle runs, a chosen on-hit option in place
  // of its acquisition choice, so its resources are admitted from that Unit.
  const battleUnitRef = battleUnitRefWithSupportProfiles({
    unitRef,
    unit: unitOption.value,
    ...(classLevels === undefined ? {} : { classLevels }),
    ...(sourceFacts === undefined ? {} : { sourceFacts }),
  });
  if (Result.isFailure(battleUnitRef)) {
    return battleSupportProfileIssue(battleUnitRef.failure.message);
  }
  const resourceAdmission = battleRunsChosenBenefit(battleUnitRef.success)
    ? characterBattleResourceAdmission(battleUnitRef.success.unit)
    : Result.succeed({ tag: "notBattleOwned" as const });
  return Result.isFailure(resourceAdmission)
    ? Result.fail(resourceAdmission.failure)
    : Result.succeed({
        battleUnitRef: battleUnitRef.success,
        battleResourceAdmission: resourceAdmission.success,
      });
}

/**
 * A choice of benefits gives the battle its uses only when the battle runs the
 * chosen one; otherwise the sheet keeps them.
 */
function battleRunsChosenBenefit({
  unit,
  supportProfiles,
}: AuthoredBattleUnitRef): boolean {
  return (
    unit.kind !== "species_trait" ||
    unit.mechanics.family !== "species_ancestry_benefit_choice" ||
    supportProfiles.length > 0
  );
}

function characterBattleResourceAdmission(
  unit: AuthoredUnitFacts,
): Result.Result<
  CharacterBattleSupportUnitAdmission["battleResourceAdmission"],
  BattleSupportProfileIssue
> {
  return Match.value(admitCharacterBattleResourceForUnit(unit)).pipe(
    Match.discriminatorsExhaustive("tag")({
      rejected: ({ issues }) =>
        battleSupportProfileIssue(
          issues.map(({ message }) => message).join(" "),
        ),
      admitted: (admission) =>
        Result.succeed({
          tag: "admitted" as const,
          procedure: admission.procedure,
        }),
      battleResource: ({ executionFacts }) =>
        Result.succeed({ tag: "battleResource" as const, executionFacts }),
      notBattleOwned: () => Result.succeed({ tag: "notBattleOwned" as const }),
    }),
  );
}

export function battleSupportProfileSourceFactsForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  restChoices?: RestChoiceResistanceFacts,
): Result.Result<
  BattleUnitSupportProfileSourceFacts | undefined,
  BattleSupportProfileIssue
> {
  return Result.map(
    speciesChoiceSourceFactsForBuild(build, unitLibrary),
    (speciesFacts) =>
      restChoices === undefined
        ? speciesFacts
        : { ...speciesFacts, restChoices },
  );
}

export function restChoiceResistanceFacts(input: {
  readonly fiendishResilience?: CharacterSheetFiendishResilience | undefined;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand | undefined;
}): RestChoiceResistanceFacts {
  return {
    ...(input.fiendishResilience === undefined
      ? {}
      : {
          [FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID]:
            input.fiendishResilience.damageType,
        }),
    ...(input.druidCircleLand === undefined
      ? {}
      : { [DRUID_CIRCLE_LAND_HOLE_ID]: input.druidCircleLand.land }),
  };
}

/**
 * The damage types the character's species traits and class features make it
 * resist, as its battles read them. What it wears isn't among them.
 */
export function characterFeatureDamageResistances(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly fiendishResilience?: CharacterSheetFiendishResilience | undefined;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand | undefined;
}): Result.Result<readonly DamageType[], BattleSupportProfileIssue> {
  const { build, unitLibrary } = input;
  return Result.map(
    battleSupportProfileSourceFactsForBuild(
      build,
      unitLibrary,
      restChoiceResistanceFacts(input),
    ),
    (sourceFacts) => [
      ...new Set(
        characterBuildUnitRefs(build, unitLibrary).flatMap(
          ({ unitId, selectedOption }) =>
            Option.match(unitLibrary.getUnit(unitId), {
              onNone: () => [],
              onSome: (unit) => {
                const played = Result.getOrElse(
                  battleUnitForSelectedFeatureOption(unit, selectedOption),
                  () => unit,
                );
                const profile = passiveDamageResistanceProfileForUnit({
                  unit: played,
                  ...sourceFacts,
                });
                return profile === null ? [] : [profile.damageType.value];
              },
            }),
        ),
      ),
    ],
  );
}

/** The species lineage or the Giant Ancestry benefit the build chose. */
function chosenSpeciesSourceFacts(
  facts: CharacterBuildProjection["speciesChoiceFacts"],
): BattleUnitSupportProfileSourceFacts | undefined {
  if (facts?.speciesLineage !== undefined)
    return { speciesLineageId: facts.speciesLineage.lineageId };
  if (facts?.giantAncestry !== undefined)
    return { giantAncestryBenefitId: facts.giantAncestry.benefitId };
  return undefined;
}

function speciesChoiceSourceFactsForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  BattleUnitSupportProfileSourceFacts | undefined,
  BattleSupportProfileIssue
> {
  const chosen = chosenSpeciesSourceFacts(build.speciesChoiceFacts);
  if (chosen !== undefined) return Result.succeed(chosen);
  const draconicAncestry = build.speciesChoiceFacts?.draconicAncestry;
  if (draconicAncestry === undefined) return Result.succeed(undefined);

  const speciesUnit = unitLibrary.getUnit(build.species);
  if (Option.isNone(speciesUnit)) {
    return battleSupportProfileIssue(
      `Unknown Character Build species Unit for battle initialization: ${build.species}.`,
    );
  }
  const source = draconicAncestryDamageTypeSource(speciesUnit.value);
  if (source === undefined) {
    return battleSupportProfileIssue(
      `Character Build Draconic Ancestry fact requires a species with a Draconic Ancestry source: ${build.species}.`,
    );
  }
  const selected = source.options.find(
    (option) => option.id === draconicAncestry.ancestorId,
  );
  if (selected === undefined) {
    return battleSupportProfileIssue(
      `Character Build Draconic Ancestry fact must reference the selected species source table: ${build.species}.`,
    );
  }
  return Result.succeed({ draconicAncestryDamageType: selected.damageType });
}

function draconicAncestryDamageTypeSource(
  unit: AuthoredUnitFacts,
): DragonbornSpeciesRecord["draconicAncestry"]["damageType"] | undefined {
  return unit.kind === "species" && "draconicAncestry" in unit
    ? unit.draconicAncestry.damageType
    : undefined;
}

export function characterBattleWeaponMasterySelections(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterBattleWeaponMasterySelection[],
  ReadonlyNonEmptyArray<BattleSupportProfileIssue>
> {
  const selections: CharacterBattleWeaponMasterySelection[] = [];
  const issues: BattleSupportProfileIssue[] = [];

  for (const feature of build.features) {
    if (feature.kind !== "selectedClassChoice") {
      continue;
    }
    const source = unitLibrary.getUnit(feature.selectedFromUnitId);
    if (Option.isNone(source)) {
      issues.push({
        tag: "battleSupportProfileIssue",
        message: `Unknown Character Build Unit for battle initialization: ${feature.selectedFromUnitId}.`,
      });
      continue;
    }
    if (
      source.value.kind !== "class_feature" ||
      source.value.mechanics.family !== "weapon_mastery_choice"
    ) {
      continue;
    }

    const selected = unitLibrary.getUnit(feature.unitId);
    if (Option.isNone(selected)) {
      issues.push({
        tag: "battleSupportProfileIssue",
        message: `Unknown selected Weapon Mastery Unit for battle initialization: ${feature.unitId}.`,
      });
      continue;
    }
    if (selected.value.kind !== "weapon") {
      issues.push({
        tag: "battleSupportProfileIssue",
        message: `Expected selected Weapon Mastery option to be a weapon Unit: ${feature.unitId}.`,
      });
      continue;
    }
    selections.push({ weaponUnitId: selected.value.id });
  }

  const firstIssue = issues[0];
  if (firstIssue !== undefined) {
    return Result.fail([
      firstIssue,
      ...issues.slice(1),
    ] as ReadonlyNonEmptyArray<BattleSupportProfileIssue>);
  }

  return Result.succeed(uniqueWeaponMasterySelections(selections));
}

function battleMasteryUnitAdmissionsForSelectedWeapons(
  weaponMasteries: readonly CharacterBattleWeaponMasterySelection[],
  unitLibrary: UnitCatalog,
): Result.Result<
  readonly CharacterBattleSupportUnitAdmission[],
  ReadonlyNonEmptyArray<BattleSupportProfileIssue>
> {
  const admissions = traverseValidation<
    CharacterBattleWeaponMasterySelection,
    CharacterBattleSupportUnitAdmission,
    ReadonlyNonEmptyArray<BattleSupportProfileIssue>
  >(weaponMasteries, (selection) => {
    const weapon = unitLibrary.getUnit(selection.weaponUnitId);
    if (Option.isNone(weapon)) {
      const issues: ReadonlyNonEmptyArray<BattleSupportProfileIssue> = [
        {
          tag: "battleSupportProfileIssue",
          message: `Unknown selected Weapon Mastery weapon Unit: ${selection.weaponUnitId}.`,
        },
      ];
      return Result.fail(issues);
    }
    if (weapon.value.kind !== "weapon") {
      const issues: ReadonlyNonEmptyArray<BattleSupportProfileIssue> = [
        {
          tag: "battleSupportProfileIssue",
          message: `Expected selected Weapon Mastery option to be a weapon Unit: ${selection.weaponUnitId}.`,
        },
      ];
      return Result.fail(issues);
    }
    const definition = admitWeaponDefinition({
      weapon: weapon.value,
      unitCatalog: unitLibrary,
    });
    if (definition.tag === "rejected") {
      return Result.fail(
        battleWeaponDefinitionAdmissionIssues(
          weapon.value.id,
          definition.issues,
        ),
      );
    }
    if (definition.masterySupport === "unsupported") {
      return Result.fail(
        battleWeaponDefinitionAdmissionIssues(
          weapon.value.id,
          definition.resolvedMastery.issues,
        ),
      );
    }
    return Result.succeed({
      battleUnitRef: {
        unit: definition.resolvedMastery.unit,
        supportProfiles: [definition.resolvedMastery.procedureFacts],
      },
      battleResourceAdmission: { tag: "notBattleOwned" as const },
    });
  });
  if (Result.isSuccess(admissions)) return Result.succeed(admissions.success);
  const [firstIssueGroup, ...remainingIssueGroups] = admissions.failure;
  const [firstIssue, ...remainingFirstGroupIssues] = firstIssueGroup;
  return Result.fail([
    firstIssue,
    ...remainingFirstGroupIssues,
    ...remainingIssueGroups.flatMap((issueGroup) => issueGroup),
  ]);
}

function uniqueBattleUnitAdmissions(
  refs: readonly CharacterBattleSupportUnitAdmission[],
): readonly CharacterBattleSupportUnitAdmission[] {
  return refs.reduce<CharacterBattleSupportUnitAdmission[]>(
    (uniqueRefs, ref) => {
      const existingIndex = uniqueRefs.findIndex(
        (candidate) =>
          candidate.battleUnitRef.unit.id === ref.battleUnitRef.unit.id,
      );
      if (existingIndex === -1) {
        uniqueRefs.push(ref);
        return uniqueRefs;
      }

      const existing = uniqueRefs[existingIndex];
      uniqueRefs[existingIndex] = {
        ...existing,
        battleUnitRef: {
          unit: existing.battleUnitRef.unit,
          supportProfiles: uniqueBattleSupportProfiles([
            ...existing.battleUnitRef.supportProfiles,
            ...ref.battleUnitRef.supportProfiles,
          ]),
        },
      };
      return uniqueRefs;
    },
    [],
  );
}

function uniqueWeaponMasterySelections(
  selections: readonly CharacterBattleWeaponMasterySelection[],
): readonly CharacterBattleWeaponMasterySelection[] {
  return selections.filter(
    (selection, index) =>
      selections.findIndex(
        (candidate) => candidate.weaponUnitId === selection.weaponUnitId,
      ) === index,
  );
}

function uniqueBattleSupportProfiles(
  profiles: readonly BattleUnitRef["supportProfiles"][number][],
): readonly BattleUnitRef["supportProfiles"][number][] {
  return profiles.filter(
    (profile, index) =>
      profiles.findIndex(
        (candidate) =>
          battleSupportProfileKey(candidate) ===
          battleSupportProfileKey(profile),
      ) === index,
  );
}

function battleSupportProfileKey(
  profile: BattleUnitRef["supportProfiles"][number],
): string {
  return typeof profile === "object" ? profile.kind : profile;
}

function battleUnitRefHasTacticalMasterReplacementSupport(
  unitRef: BattleUnitRef,
): boolean {
  return unitRef.supportProfiles.some(
    (profile) =>
      typeof profile === "object" &&
      profile.kind === TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE,
  );
}
