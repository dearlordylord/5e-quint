// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.activation-alternate-cost unit-feature.spell-slot-feature-use-exchange
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-check-bonus magic-item.initiative-perception-advantage-template
// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS BATTLE.ITEM.ARMOR_MAGIC_TEMPLATE
import { givesInitiativeAndPerceptionAdvantage } from "@dnd/shared-algebras/armor-magic-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { wornItemAbilityCheckBonuses } from "@dnd/shared-algebras/worn-item-algebra";
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-initiative-roll-mode
// UNIT-PROFILE-COVERAGE: runtime-owner battle.spell-access-source-scoped-casting
import {
  admitHeldConsumable,
  battleAmmunitionStock,
  heldConsumableAdmissionIssueMessage,
  battleAvailableDruidWildShapeKnownForms,
  wildShapeKnownFormsIssueMessage,
  characterBattleResourceMaxPointsForExecutionFacts,
  characterBattleResourceMaxUsesForExecutionFacts,
  classFeatureSpellFreeCastGrantsForUnit,
  projectDruidWildShapeAtClassLevels,
  resourceFeatureExecutionFacts,
  parseCharacterBattleClassLevels,
  parseSupportedUnitFeatureProfile,
  INITIATIVE_PROFICIENCY_AND_SWAP_SUPPORT_PROFILE,
  scoreModifier,
  initiativeScore,
  type BattleUnitSupportProfileSourceFacts,
  type CharacterBattleFeatureInit,
  type CharacterBattleMetamagicInit,
  type CharacterBattleResourceInit,
  type CharacterBattleSpellSlotState,
  type CharacterBattleSpellSlotForFeatureUseExchangeInit,
  type CharacterBattleBookOfShadowsPresence,
  type CharacterBattleClassLevels,
  type CharacterBattleClassLevelInit,
  type CharacterBattleWeaponMasterySelection,
  type CharacterBattleCreatureInit,
  type CharacterBattleOtherOwnedWeaponInit,
  type CharacterZeroHpLifecycleInit,
  type CharacterId,
  type CombatantId,
  type BattleAmmunitionStock,
  type BattleCreatureInit,
  type BattleDruidWildShapeKnownForm,
  type InitiativeScore,
  type CharacterBattleResourceExecutionFacts,
} from "@dnd/battle-runtime/consumer-protocol";
import {
  characterBuildAbilityScoresInEffect,
  characterBuildDruidWildShapeFacts,
  characterBuildFeatureUnitIds,
  characterBuildHitPoints,
  characterBuildProficiencies,
  ownedItemChargePoolInHand,
  ownedConsumableDefinition,
  ownedConsumableIsIntact,
  characterBuildSorcererFontOfMagicFacts,
  characterBuildSorcererMetamagicFacts,
  characterBuildSpeciesLineageTraitProjection,
  characterBuildUnitRefs,
  computeTotalLevel,
  progressionClassLevels,
  type CharacterBuildProjection,
  type CharacterBuildOwnedItemInstance,
  type CharacterBuildDruidWildShapeFacts,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  characterSheetArmorClassState,
  characterSheetSpeciesTraitSpellFreeCastResources,
  type CharacterSheet,
  type CharacterSheetArmorClassBaseChoice,
  type CharacterSheetDruidCircleLand,
  type CharacterSheetFiendishResilience,
  type CharacterSheetResourceExpenditure,
} from "@dnd/character-sheet-runtime/battle-init-protocol";
import {
  Hp,
  abilityModifier,
  characterLevel,
  movementFeet,
  proficiencyBonusForCharacterLevel,
  resourceCount,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { Language } from "@dnd/shared/game-facts";
import type {
  ResourceExchange,
  RestChoiceResistanceFacts,
  SpeciesRecord,
  UnitRecord,
  WeaponProficiency,
} from "@dnd/surface/surface/types";
import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import { Array as EffectArray, Equal, Match, Option, Result } from "effect";
import {
  ammunitionMagicForBattle,
  battleCreatureInitIssue,
  battleCreatureInitIssueFromLeaves,
  battleCreatureInitIssueLeaves,
  battleCreatureInitIssueMessage,
  battleCreatureInitIssuesFromCharacterBuildProjection,
  battleCreatureInitIssuesFromMessages,
  battleSupportProfileIssueLeaves,
  battleSupportProfileIssuesToBattleCreatureInitIssue,
  characterUnarmoredArmorClassBases,
  characterBattleWeaponAttackInitProjectionFromWeaponProficiencies,
  characterWeaponProficiencies,
  characterBaseUnarmedStrikeActionOption,
  characterBattleLoadoutFromBuild,
  characterInvocationFeatures,
  characterPactBladeBondedWeaponItemId,
  characterBattleBuildCastsSpells,
  characterSpellcasting,
  getRequiredUnit,
  type BattleCreatureInitIssue,
  type CharacterBattleWeaponAttackInitProjection,
} from "./battle-character-build-projection.ts";
import {
  characterBattleSupportAdmission,
  characterBattleWeaponMasterySelections,
  restChoiceResistanceFacts,
  type CharacterBattleSupportAdmission,
} from "./battle-support-profiles.ts";

// KERNEL-COVERAGE: runtime-owner CHARACTER.BATTLE.HANDOFF.INIT_PROJECTION
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.initiative-proficiency-and-swap unit-feature.monk-focus-battle-options character-sheet.metamagic-battle-resource-bridge unit-feature.attack-action-area-save-damage-replacement

// MCP owns cross-runtime wiring. Character creation finalizes a CharacterBuild;
// battle accepts battle-owned creature-init inputs. This mapper is where
// selected Unit refs are read into the creature combat view, so neither runtime
// has to import the other or grow an intermediate executable content model.

export type BattleSheetHistory =
  | CharacterSheet["build"]["development"]
  | undefined;

/**
 * The ammunition a character carries into a battle. Magic ammunition names its
 * template variant, such as `magic_item_ammunition_plus_1`; the variant's
 * mechanics come from the Unit catalog.
 */
export type CharacterBattleAmmunitionStockInput = Omit<
  BattleAmmunitionStock,
  "magic"
> & {
  /** Omission means nonmagical ammunition. */
  readonly magicVariantId?: string;
};

export type CharacterBuildCreatureInput = {
  readonly combatantId: CombatantId;
  readonly characterId: CharacterId;
  readonly displayName: string;
  readonly build: CharacterBuildProjection;
  readonly initiative: InitiativeScore;
  readonly hitPointMaximum?: Hp;
  readonly currentHp?: Hp;
  readonly tempHp?: Hp;
  readonly conditions?: CharacterBattleCreatureInit["conditions"];
  readonly positiveHpUnconscious?: CharacterBattleCreatureInit["positiveHpUnconscious"];
  readonly zeroHpLifecycle?: CharacterZeroHpLifecycleInit;
  readonly spellSlots?: readonly CharacterBattleSpellSlotState[];
  readonly bookOfShadowsPresence?: CharacterBattleBookOfShadowsPresence;
  readonly druidCircleLand?: CharacterSheetDruidCircleLand;
  readonly fiendishResilience?: CharacterSheetFiendishResilience;
  readonly resourceExpenditures: readonly CharacterSheetResourceExpenditure[];
  readonly heroicInspiration?: CharacterBattleCreatureInit["heroicInspiration"];
  readonly exhaustionLevel?: CharacterBattleCreatureInit["exhaustionLevel"];
  readonly druidWildShapeAvailableForms?: readonly StatBlockRecord[];
  /**
   * Where the Stat Blocks are that the character's spells name for the creatures
   * they make, or whose forms they can give a creature. Without it such a spell
   * isn't offered in battle.
   */
  readonly statBlockCatalog?: StatBlockCatalog;
  readonly ammunitionStocks: readonly CharacterBattleAmmunitionStockInput[];
  readonly armorClassBaseChoices?:
    | {
        readonly kind: "currentEquipment";
        readonly choice: CharacterSheetArmorClassBaseChoice;
      }
    | {
        readonly kind: "byShieldUse";
        readonly shielded: CharacterSheetArmorClassBaseChoice;
        readonly unshielded: CharacterSheetArmorClassBaseChoice;
      };
  readonly pactBladeBondedWeaponItemId?:
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["weapon"]
      >["itemId"]
    | NonNullable<
        CharacterBuildProjection["equipment"]["loadout"]["offHandWeapon"]
      >["itemId"];
};

/** Character-build projection cannot admit a Stat Block creature. */
export type CharacterBattleCreatureInitResult = Extract<
  BattleCreatureInit,
  { readonly creatureInit: { readonly kind: "character" } }
>;

export type CharacterSheetBattleInitInput = Omit<
  CharacterBuildCreatureInput,
  | "build"
  | "characterId"
  | "hitPointMaximum"
  | "currentHp"
  | "tempHp"
  | "conditions"
  | "positiveHpUnconscious"
  | "zeroHpLifecycle"
  | "spellSlots"
  | "bookOfShadowsPresence"
  | "druidCircleLand"
  | "fiendishResilience"
  | "resourceExpenditures"
  | "heroicInspiration"
  | "exhaustionLevel"
  | "druidWildShapeAvailableForms"
  | "statBlockCatalog"
> & {
  readonly sheet: CharacterSheet<BattleSheetHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly statBlockCatalog: StatBlockCatalog;
};

export type CharacterSheetBattleInit = (
  input: CharacterSheetBattleInitInput,
) => Result.Result<CharacterBattleCreatureInitResult, BattleCreatureInitIssue>;

export const CHARACTER_BATTLE_INIT_MAX_HP_EXCEEDS_BUILD_MAX_MESSAGE =
  "Character battle initialization max HP exceeds build-derived max HP.";

export type CharacterBattleInitiativeProficiencyChoice = "add" | "omit";

/**
 * Query the passive Initiative facts, a feature's or a held Shield's, before
 * the caller rolls and fixes turn order. This reads the build alone, before the
 * character is in a battle, so it can't see the character's conditions or
 * effects. Once the
 * character is admitted, `requiredInitiativeRollModeForCombatant` gives the
 * whole roll mode from the ability check collector, Poisoned included.
 */
export function characterBattleInitiativeRollMode(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  Exclude<AttackRollMode, "disadvantage">,
  BattleCreatureInitIssue
> {
  const classLevels = characterBattleClassLevels(
    input.build,
    input.unitLibrary,
  );
  if (Result.isFailure(classLevels)) return Result.fail(classLevels.failure);
  const projection = characterBattleSupportAdmission(
    input.build,
    input.unitLibrary,
    undefined,
    classLevels.success,
  );
  if (Result.isFailure(projection))
    return battleSupportProfileIssuesToBattleCreatureInitIssue(
      projection.failure,
    );
  return Result.map(characterBattleLoadoutFromBuild(input), ({ shield }) =>
    givesInitiativeAndPerceptionAdvantage(shield?.magic) ||
    projection.success.unitAdmissions.some(({ battleUnitRef }) =>
      battleUnitRef.supportProfiles.some(
        (profile) =>
          typeof profile !== "string" &&
          profile.kind === "passiveInitiativeRollMode",
      ),
    )
      ? "advantage"
      : "normal",
  );
}

/**
 * What the magic items the character wears add to their Initiative, a
 * Dexterity check (Stone of Good Luck). The table includes it in the
 * `rollTotal` it gives `characterBattleInitiativeScore`. Like
 * `characterBattleInitiativeRollMode`, this reads the build alone.
 */
export function characterBattleInitiativeItemBonus(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<number, BattleCreatureInitIssue> {
  return Result.map(characterBattleLoadoutFromBuild(input), ({ wornItems }) =>
    (wornItems ?? [])
      .flatMap(wornItemAbilityCheckBonuses)
      .reduce<number>((total, bonus) => total + bonus, 0),
  );
}

export function characterBattleInitiativeScore(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly rollTotal: number;
  readonly proficiencyBonusChoice: CharacterBattleInitiativeProficiencyChoice;
}): Result.Result<InitiativeScore, BattleCreatureInitIssue> {
  if (!Number.isInteger(input.rollTotal)) {
    return battleCreatureInitIssue(
      "Character battle Initiative roll total must be an integer.",
    );
  }
  if (input.proficiencyBonusChoice === "omit") {
    return Result.succeed(initiativeScore(input.rollTotal));
  }

  const classLevels = characterBattleClassLevels(
    input.build,
    input.unitLibrary,
  );
  if (Result.isFailure(classLevels)) {
    return battleCreatureInitIssue(
      battleCreatureInitIssueMessage(classLevels.failure),
    );
  }
  const supportProjection = characterBattleSupportAdmission(
    input.build,
    input.unitLibrary,
    undefined,
    classLevels.success,
  );
  if (Result.isFailure(supportProjection)) {
    return battleSupportProfileIssuesToBattleCreatureInitIssue(
      supportProjection.failure,
    );
  }
  const hasInitiativeProficiency =
    supportProjection.success.unitAdmissions.some(({ battleUnitRef }) =>
      battleUnitRef.supportProfiles.some(
        (profile) =>
          typeof profile !== "string" &&
          profile.kind === INITIATIVE_PROFICIENCY_AND_SWAP_SUPPORT_PROFILE,
      ),
    );
  if (!hasInitiativeProficiency) {
    return battleCreatureInitIssue(
      "Character battle Initiative Proficiency Bonus requires an admitted Initiative support profile.",
    );
  }

  const totalLevel = computeTotalLevel(input.build.progression);
  const proficiencyBonus = proficiencyBonusForCharacterLevel(
    characterLevel(totalLevel),
  );
  return Result.succeed(initiativeScore(input.rollTotal + proficiencyBonus));
}

function characterWeaponAndSupportAdmission(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly weaponMasteries: readonly CharacterBattleWeaponMasterySelection[];
  readonly classLevels: ReadonlyNonEmptyArray<CharacterBattleClassLevelInit>;
  readonly restChoices: RestChoiceResistanceFacts;
  readonly pactBladeBondedWeaponItemId: CharacterBuildCreatureInput["pactBladeBondedWeaponItemId"];
  readonly weaponProficiencies: readonly WeaponProficiency[];
}): Result.Result<
  {
    readonly support: CharacterBattleSupportAdmission;
    readonly weaponAttackOptions: CharacterBattleWeaponAttackInitProjection;
  },
  BattleCreatureInitIssue
> {
  const support = characterBattleSupportAdmission(
    input.build,
    input.unitLibrary,
    input.weaponMasteries,
    input.classLevels,
    input.restChoices,
  );
  const weaponAttackOptions = characterBattleWeaponAttackOptions(input);
  if (Result.isFailure(support) && Result.isFailure(weaponAttackOptions)) {
    const supportIssues = battleSupportProfileIssueLeaves(support.failure);
    const [firstSupportIssue, ...remainingSupportIssues] = supportIssues;
    // A held weapon whose selected Weapon Mastery Battle refuses fails both
    // routes with the same issue; report it once.
    return battleCreatureInitIssueFromLeaves([
      firstSupportIssue,
      ...remainingSupportIssues,
      ...battleCreatureInitIssueLeaves(weaponAttackOptions.failure).filter(
        (issue) =>
          !supportIssues.some((supportIssue) =>
            Equal.equals(supportIssue, issue),
          ),
      ),
    ]);
  }
  if (Result.isFailure(support)) {
    return battleSupportProfileIssuesToBattleCreatureInitIssue(support.failure);
  }
  if (Result.isFailure(weaponAttackOptions)) {
    return Result.fail(weaponAttackOptions.failure);
  }
  return Result.succeed({
    support: support.success,
    weaponAttackOptions: weaponAttackOptions.success,
  });
}

function heldItemExecutionInitFromBuild(
  input: Pick<CharacterBuildCreatureInput, "build"> & {
    readonly unitLibrary: UnitCatalog;
  },
  held: CharacterBattleCreatureInit["selectedLoadout"]["heldItem"],
): Result.Result<
  Pick<CharacterBattleCreatureInit, "heldItemChargePool" | "heldConsumable">,
  BattleCreatureInitIssue
> {
  if (held === undefined) return Result.succeed({});

  const owned = input.build.equipment.owned.find(
    (item): item is CharacterBuildOwnedItemInstance =>
      item.kind === "itemInstance" && item.instanceId === held.instanceId,
  );
  if (owned === undefined) {
    return battleCreatureInitIssue(
      `Held item instance ${held.instanceId} is not owned.`,
    );
  }
  const definition = input.unitLibrary.getUnit(owned.definitionId);
  if (Option.isNone(definition)) {
    return battleCreatureInitIssue(`Unknown Unit: ${owned.definitionId}.`);
  }
  const consumable = ownedConsumableDefinition(definition.value);
  if (consumable !== undefined) {
    if (!ownedConsumableIsIntact(owned))
      return battleCreatureInitIssue(
        `Held consumable ${held.instanceId} must be intact and has no dawn recharge.`,
      );
    return admitHeldConsumable(
      { ...consumable, damageType: owned.damageType },
      input.unitLibrary,
    ).pipe(
      Result.map((heldConsumable) => ({ heldConsumable })),
      Result.orElse((issue) =>
        battleCreatureInitIssue(
          `Held consumable ${held.instanceId} cannot be used in Battle: ${heldConsumableAdmissionIssueMessage(issue)}.`,
        ),
      ),
    );
  }
  const admitted = ownedItemChargePoolInHand({
    unit: definition.value,
    instanceId: held.instanceId,
    equipment: input.build.equipment,
  });
  if (
    admitted === undefined ||
    owned.remaining > admitted.mechanics.pool.cap.uses
  ) {
    return battleCreatureInitIssue(
      `Held item instance ${held.instanceId} has no supported charge pool.`,
    );
  }
  return Result.succeed({
    heldItemChargePool: {
      ...admitted,
      remaining: resourceCount(owned.remaining),
    },
  });
}

function characterBattleAmmunitionStocks(input: {
  readonly ammunitionStocks: readonly CharacterBattleAmmunitionStockInput[];
  readonly unitLibrary: UnitCatalog;
}): Result.Result<readonly BattleAmmunitionStock[], BattleCreatureInitIssue> {
  return Result.all(
    input.ammunitionStocks.map(({ ammunition, remaining, magicVariantId }) =>
      Result.map(
        ammunitionMagicForBattle(magicVariantId, input.unitLibrary),
        (magic) => battleAmmunitionStock(ammunition, remaining, magic),
      ),
    ),
  );
}

function withAttunementEndInit(
  creature: CharacterBuildCreatureInput & { readonly unitLibrary: UnitCatalog },
  projected: CharacterBattleCreatureInitResult,
): Result.Result<CharacterBattleCreatureInitResult, BattleCreatureInitIssue> {
  return Result.gen(function* () {
    if ((creature.build.equipment.attunements?.length ?? 0) === 0)
      return projected;
    const { attunements: _ended, ...equipment } = creature.build.equipment;
    const { hitPointMaximum: _maximum, ...withoutMaximum } = creature;
    const without = yield* battleCreatureInitFromCharacterBuild({
      ...withoutMaximum,
      build: { ...creature.build, equipment },
      currentHp: Hp(0),
      resourceExpenditures: [],
    });
    const facts = without.creatureInit;
    const openingHitPoints = characterBuildHitPoints(
      creature.build,
      creature.unitLibrary,
    );
    if (Result.isFailure(openingHitPoints))
      return yield* battleCreatureInitIssuesFromCharacterBuildProjection(
        openingHitPoints.failure,
        "hitPoints",
      );
    const maximumLoss = Math.max(
      0,
      openingHitPoints.success.maximum - Number(facts.maxHp),
    );
    return {
      ...projected,
      creatureInit: {
        ...projected.creatureInit,
        attunementEnd: {
          ...attunementEndLoadoutInit(facts),
          ...attunementEndExecutionInit(facts),
          maxHp: Hp(
            Math.max(0, Number(projected.creatureInit.maxHp) - maximumLoss),
          ),
        },
      },
    };
  });
}

function attunementEndLoadoutInit(facts: CharacterBattleCreatureInit) {
  return {
    armorClass: facts.armorClass,
    ...(facts.unarmoredArmorClassBases === undefined
      ? {}
      : { unarmoredArmorClassBases: facts.unarmoredArmorClassBases }),
    speed: facts.speed,
    selectedLoadout: facts.selectedLoadout,
    ...(facts.heldItemChargePool === undefined
      ? {}
      : { heldItemChargePool: facts.heldItemChargePool }),
    attack: facts.attack,
    unarmedStrike: facts.unarmedStrike,
    ...(facts.offHandAttack === undefined
      ? {}
      : { offHandAttack: facts.offHandAttack }),
    ...(facts.otherOwnedWeapons === undefined
      ? {}
      : { otherOwnedWeapons: facts.otherOwnedWeapons }),
  };
}

function attunementEndExecutionInit(facts: CharacterBattleCreatureInit) {
  return {
    ...(facts.unitFeatures === undefined
      ? {}
      : { unitFeatures: facts.unitFeatures }),
    ...(facts.resources === undefined ? {} : { resources: facts.resources }),
    ...(facts.spellcasting === undefined
      ? {}
      : { spellcasting: facts.spellcasting }),
  };
}

export function battleCreatureInitFromCharacterBuild(
  creature: CharacterBuildCreatureInput & {
    readonly unitLibrary: UnitCatalog;
  },
): Result.Result<CharacterBattleCreatureInitResult, BattleCreatureInitIssue> {
  // Every bonus, DC and capacity below comes from the scores with the magic
  // items the character wears. Battle keeps the character's own scores beside
  // the items, since an item that merges with a Wild Shape form sets nothing.
  const input = {
    ...creature,
    build: {
      ...creature.build,
      abilityScores: characterBuildAbilityScoresInEffect(
        creature.build,
        creature.unitLibrary,
      ),
    },
  };
  const hitPoints = characterBuildHitPoints(creature.build, input.unitLibrary);
  if (Result.isFailure(hitPoints)) {
    return battleCreatureInitIssuesFromCharacterBuildProjection(
      hitPoints.failure,
      "hitPoints",
    );
  }
  const buildMaximumHp = Hp(hitPoints.success.maximum);
  const maxHp = input.hitPointMaximum ?? buildMaximumHp;
  if (maxHp > buildMaximumHp) {
    return battleCreatureInitIssue(
      CHARACTER_BATTLE_INIT_MAX_HP_EXCEEDS_BUILD_MAX_MESSAGE,
    );
  }
  if (maxHp < Hp(1)) {
    return battleCreatureInitIssue(
      "Character battle initialization max HP must be positive.",
    );
  }
  const weaponMasteries = characterBattleWeaponMasterySelections(
    input.build,
    input.unitLibrary,
  );
  if (Result.isFailure(weaponMasteries)) {
    return battleCreatureInitIssuesFromMessages(
      weaponMasteries.failure.map((issue) => issue.message),
      () => ({
        kind: "characterBuildProjection",
        phase: "equipment",
      }),
    );
  }
  const currentHp = input.currentHp ?? maxHp;
  if (currentHp > maxHp) {
    return battleCreatureInitIssue(
      "Character battle initialization current HP exceeds max HP.",
    );
  }

  return Result.gen(function* () {
    const species = yield* getRequiredUnit(
      input.unitLibrary,
      input.build.species,
    );
    if (species.kind !== "species") {
      return yield* battleCreatureInitIssue(
        `Expected species Unit: ${input.build.species}`,
      );
    }
    const characterSize = yield* characterBattleSpeciesSize(
      input.build,
      species,
    );
    const walkFeet = yield* characterBattleWalkFeet(
      input.build,
      input.unitLibrary,
      species,
    );

    const currentLoadoutUsesShield =
      input.build.equipment.loadout.shield !== undefined;
    const currentArmorClassBaseChoice =
      input.armorClassBaseChoices?.kind === "currentEquipment"
        ? input.armorClassBaseChoices.choice
        : input.armorClassBaseChoices?.kind === "byShieldUse"
          ? currentLoadoutUsesShield
            ? input.armorClassBaseChoices.shielded
            : input.armorClassBaseChoices.unshielded
          : undefined;
    const armorClass = yield* Result.orElse(
      characterSheetArmorClassState({
        build: input.build,
        unitLibrary: input.unitLibrary,
        ...(currentArmorClassBaseChoice === undefined
          ? {}
          : { baseChoice: currentArmorClassBaseChoice }),
      }),
      ({ message }) => battleCreatureInitIssue(message),
    );
    const shieldedBaseChoice =
      input.armorClassBaseChoices?.kind === "byShieldUse"
        ? input.armorClassBaseChoices.shielded
        : currentLoadoutUsesShield
          ? currentArmorClassBaseChoice
          : undefined;
    const unshieldedBaseChoice =
      input.armorClassBaseChoices?.kind === "byShieldUse"
        ? input.armorClassBaseChoices.unshielded
        : currentLoadoutUsesShield
          ? undefined
          : currentArmorClassBaseChoice;
    const unarmoredArmorClassBases = yield* characterUnarmoredArmorClassBases({
      build: input.build,
      unitLibrary: input.unitLibrary,
      ...(shieldedBaseChoice === undefined ? {} : { shieldedBaseChoice }),
      ...(unshieldedBaseChoice === undefined ? {} : { unshieldedBaseChoice }),
    });
    const classLevels = yield* characterBattleClassLevels(
      input.build,
      input.unitLibrary,
    );
    const parsedClassLevels = parseCharacterBattleClassLevels(classLevels);
    if (Result.isFailure(parsedClassLevels)) {
      return yield* battleCreatureInitIssuesFromMessages(
        parsedClassLevels.failure.messages,
        (issueIndex) => ({
          kind: "characterBattleClassLevelsProjection",
          issueIndex,
        }),
      );
    }
    const proficiencies = characterBuildProficiencies(
      input.build,
      input.unitLibrary,
    );
    if (Result.isFailure(proficiencies)) {
      return yield* battleCreatureInitIssuesFromCharacterBuildProjection(
        proficiencies.failure,
        "proficiencies",
      );
    }
    const weaponProficiencies = characterWeaponProficiencies(
      proficiencies.success,
    );
    const weaponAdmission = yield* characterWeaponAndSupportAdmission({
      build: input.build,
      unitLibrary: input.unitLibrary,
      weaponMasteries: weaponMasteries.success,
      classLevels,
      restChoices: restChoiceResistanceFacts(input),
      pactBladeBondedWeaponItemId: input.pactBladeBondedWeaponItemId,
      weaponProficiencies,
    });
    const supportProjection = weaponAdmission.support;
    const weaponAttackOptions = weaponAdmission.weaponAttackOptions;
    const selectedLoadout = yield* characterBattleLoadoutFromBuild({
      build: input.build,
      unitLibrary: input.unitLibrary,
    });
    const heldItemExecutionInit = yield* heldItemExecutionInitFromBuild(
      input,
      selectedLoadout.heldItem,
    );
    const unitFeatures = yield* characterBattleFeatures(
      input.build,
      input.unitLibrary,
      supportProjection.unitAdmissions,
      parsedClassLevels.success,
      supportProjection.sourceFacts,
    );
    const resourceProjectionFacts = characterBattleResourceProjectionFacts(
      input.build,
      input.unitLibrary,
      supportProjection,
    );
    if (Result.isFailure(resourceProjectionFacts)) {
      return yield* Result.fail(resourceProjectionFacts.failure);
    }
    const { admittedSupportProjection, druidWildShapeFacts } =
      resourceProjectionFacts.success;
    const resources = yield* characterBattleResourceInits(
      input.build,
      input.unitLibrary,
      input.resourceExpenditures,
      parsedClassLevels.success,
      druidWildShapeFacts,
      admittedSupportProjection.unitAdmissions,
    );
    const metamagic = yield* characterBattleMetamagicFromBuild(
      input.build,
      input.unitLibrary,
    );
    const castsSpells = yield* characterBattleBuildCastsSpells(input);
    const spellcasting = !castsSpells
      ? undefined
      : yield* characterSpellcasting(input);
    const unarmedStrike = yield* characterBaseUnarmedStrikeActionOption(
      input.build,
      input.unitLibrary,
      classLevels,
    );
    const druidWildShapeProjection =
      yield* characterBattleDruidWildShapeProjection(
        admittedSupportProjection.unitAdmissions,
        parsedClassLevels.success,
      );
    const druidWildShapeAvailableForms =
      yield* battleDruidWildShapeAvailableFormsFromInput(
        input.druidWildShapeAvailableForms,
        druidWildShapeProjection,
      );

    const ammunitionStocks = yield* characterBattleAmmunitionStocks(input);

    return yield* withAttunementEndInit(creature, {
      combatantId: input.combatantId,
      displayName: input.displayName,
      initiative: input.initiative,
      creatureInit: {
        kind: "character",
        characterId: input.characterId,
        characterUnitRefs: admittedSupportProjection.unitAdmissions.map(
          ({ battleUnitRef }) => battleUnitRef,
        ),
        classLevels,
        knownLanguages: characterBattleKnownLanguages(input.build),
        d20Statistics: {
          abilityScores: creature.build.abilityScores,
          savingThrowProficiencies: proficiencies.success.savingThrows,
          skillProficiencies: proficiencies.success.skills,
          skillExpertise: proficiencies.success.expertise,
        },
        weaponProficiencies,
        armorClass,
        unarmoredArmorClassBases,
        size: characterSize,
        speed: { walkFeet: movementFeet(walkFeet) },
        currentHp,
        maxHp,
        tempHp: input.tempHp ?? Hp(0),
        ammunitionStocks,
        ...(input.conditions === undefined
          ? {}
          : { conditions: input.conditions }),
        ...(input.positiveHpUnconscious === undefined
          ? {}
          : { positiveHpUnconscious: input.positiveHpUnconscious }),
        ...(input.zeroHpLifecycle === undefined
          ? {}
          : { zeroHpLifecycle: input.zeroHpLifecycle }),
        selectedLoadout,
        ...heldItemExecutionInit,
        weaponMasteries: weaponMasteries.success,
        invocationFeatures: characterInvocationFeatures(input.build),
        ...speciesLineageInit(supportProjection.sourceFacts),
        attack: weaponAttackOptions.attack,
        unarmedStrike,
        ...(weaponAttackOptions.offHandAttack === undefined
          ? {}
          : { offHandAttack: weaponAttackOptions.offHandAttack }),
        ...otherOwnedWeaponsInit(weaponAttackOptions.otherOwnedWeapons),
        unitFeatures,
        resources,
        ...heroicInspirationInit(input.heroicInspiration),
        ...exhaustionLevelInit(input.exhaustionLevel),
        ...(metamagic === undefined ? {} : { metamagic }),
        ...characterBattleActivationAlternateCostsInit(
          input.build,
          input.unitLibrary,
        ),
        ...characterBattleSpellSlotForFeatureUseExchangesInit(
          input.build,
          input.unitLibrary,
        ),
        ...(spellcasting === undefined ? {} : { spellcasting }),
        ...(druidWildShapeAvailableForms === undefined
          ? {}
          : { druidWildShapeAvailableForms }),
      },
    });
  });
}

function characterBattleWeaponAttackOptions(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly weaponMasteries: CharacterBattleCreatureInit["weaponMasteries"];
  readonly classLevels: CharacterBattleCreatureInit["classLevels"];
  readonly pactBladeBondedWeaponItemId: CharacterBuildCreatureInput["pactBladeBondedWeaponItemId"];
  readonly weaponProficiencies: readonly WeaponProficiency[];
}) {
  return Result.gen(function* () {
    const pactBladeBondedWeaponItemId =
      yield* characterPactBladeBondedWeaponItemId({
        build: input.build,
        unitLibrary: input.unitLibrary,
        itemId: input.pactBladeBondedWeaponItemId,
      });
    return yield* characterBattleWeaponAttackInitProjectionFromWeaponProficiencies(
      {
        build: input.build,
        unitLibrary: input.unitLibrary,
        weaponMasteries: input.weaponMasteries,
        classLevels: input.classLevels,
        ...(pactBladeBondedWeaponItemId === undefined
          ? {}
          : { pactBladeBondedWeaponItemId }),
      },
      input.weaponProficiencies,
    );
  });
}

function speciesLineageInit(
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): Pick<CharacterBattleCreatureInit, "speciesLineageId"> {
  const speciesLineageId = sourceFacts?.speciesLineageId;
  return speciesLineageId === undefined ? {} : { speciesLineageId };
}

function characterBattleKnownLanguages(
  build: Pick<
    CharacterBuildProjection,
    "originLanguages" | "classFeatureLanguages"
  >,
): ReadonlyNonEmptyArray<Language> {
  const [firstLanguage, ...originLanguages] = build.originLanguages;
  const knownLanguages: [Language, ...Language[]] = [
    firstLanguage,
    ...originLanguages,
  ];
  for (const languageFact of build.classFeatureLanguages) {
    if (!knownLanguages.includes(languageFact.language)) {
      knownLanguages.push(languageFact.language);
    }
  }
  return knownLanguages;
}

type SupportedDruidWildShapeProfile = Extract<
  NonNullable<ReturnType<typeof parseSupportedUnitFeatureProfile>>,
  { readonly kind: "druidWildShapeKnownForm" }
>;

export type CharacterBattleDruidWildShapeProjection =
  | { readonly tag: "absent" }
  | {
      readonly tag: "present";
      readonly profile: SupportedDruidWildShapeProfile;
    };

export function characterBattleDruidWildShapeProjection(
  unitAdmissions: CharacterBattleSupportAdmission["unitAdmissions"],
  classLevels: CharacterBattleClassLevels,
): Result.Result<
  CharacterBattleDruidWildShapeProjection,
  BattleCreatureInitIssue
> {
  const profiles: SupportedDruidWildShapeProfile[] = [];
  for (const { battleUnitRef, battleResourceAdmission } of unitAdmissions) {
    const procedure = Match.value(battleResourceAdmission).pipe(
      Match.discriminatorsExhaustive("tag")({
        notBattleOwned: () => undefined,
        battleResource: () => undefined,
        admitted: ({ procedure }) =>
          Match.value(procedure).pipe(
            Match.discriminatorsExhaustive("kind")({
              failedSavingThrowReroll: () => undefined,
              monkFocus: () => undefined,
              druidWildShape: (wildShapeProcedure) => wildShapeProcedure,
            }),
          ),
      }),
    );
    if (procedure === undefined) continue;
    const projection = projectDruidWildShapeAtClassLevels(
      procedure.admitted,
      classLevels,
    );
    if (projection.tag === "rejected") {
      return battleCreatureInitIssue(projection.issue.message);
    }
    if (projection.tag === "projected") {
      profiles.push({ ...projection.execution, unit: battleUnitRef.unit });
    }
  }
  if (profiles.length > 1) {
    return battleCreatureInitIssue(
      "Druid Wild Shape battle initialization supports exactly one Druid Wild Shape resource.",
    );
  }
  const profile = profiles[0];
  return Result.succeed(
    profile === undefined ? { tag: "absent" } : { tag: "present", profile },
  );
}

function battleDruidWildShapeAvailableFormsFromInput(
  forms: readonly StatBlockRecord[] | undefined,
  projection: CharacterBattleDruidWildShapeProjection,
): Result.Result<
  readonly BattleDruidWildShapeKnownForm[] | undefined,
  BattleCreatureInitIssue
> {
  if (projection.tag === "absent") {
    return forms === undefined
      ? Result.succeed(undefined)
      : battleCreatureInitIssue(
          "Druid Wild Shape available forms require the Druid Wild Shape feature.",
        );
  }
  if (forms === undefined) {
    return battleCreatureInitIssue(
      "Druid Wild Shape battle initialization requires an available known-form subset.",
    );
  }
  const availableForms = battleAvailableDruidWildShapeKnownForms({
    forms,
    profile: projection.profile,
  });
  if (Result.isFailure(availableForms)) {
    return battleCreatureInitIssue(
      wildShapeKnownFormsIssueMessage(availableForms.failure.issues),
    );
  }
  return Result.succeed(availableForms.success);
}

function characterBattleSpeciesSize(
  build: Pick<CharacterBuildProjection, "species" | "speciesSize">,
  species: SpeciesRecord,
): Result.Result<CharacterBattleCreatureInit["size"], BattleCreatureInitIssue> {
  if (species.size.kind === "fixed") {
    return Result.succeed(species.size.size);
  }
  if (build.speciesSize === undefined) {
    return battleCreatureInitIssue(
      `Character battle initialization requires selected species size for ${build.species}.`,
    );
  }

  return Result.succeed(build.speciesSize);
}

/**
 * The character's walk Speed. A chosen species lineage that sets the Speed
 * replaces the species Speed.
 */
function characterBattleWalkFeet(
  build: Pick<CharacterBuildProjection, "species" | "speciesChoiceFacts">,
  unitLibrary: UnitCatalog,
  species: SpeciesRecord,
): Result.Result<number, BattleCreatureInitIssue> {
  const lineage = characterBuildSpeciesLineageTraitProjection({
    build,
    unitLibrary,
  });
  /* v8 ignore start -- @preserve -- Finalization admitted the lineage from this installed species trait roster. */
  if (Result.isFailure(lineage)) {
    return battleCreatureInitIssue(lineage.failure.message);
  }
  /* v8 ignore stop -- @preserve */
  const setSpeed = lineage.success?.option.mechanics.grants.find(
    (grant) => grant.kind === "set_speed",
  );
  return Result.succeed(setSpeed?.feet ?? species.speed.walkFeet);
}

function characterBattleClassLevels(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterBattleCreatureInit["classLevels"],
  BattleCreatureInitIssue
> {
  type CharacterBattleClassLevelInits =
    CharacterBattleCreatureInit["classLevels"];
  const classLevels: CharacterBattleClassLevelInits[number][] = [];

  for (const entry of progressionClassLevels(build.progression)) {
    const classUnit = getRequiredUnit(unitLibrary, entry.classUnitId);
    if (Result.isFailure(classUnit)) {
      return battleCreatureInitIssue(
        battleCreatureInitIssueMessage(classUnit.failure),
      );
    }
    if (classUnit.success.kind !== "class") {
      return battleCreatureInitIssue(
        `Expected class Unit: ${entry.classUnitId}`,
      );
    }
    classLevels.push({
      className: classUnit.success.className,
      level: entry.classLevel,
    });
  }

  // progressionClassLevels is non-empty and every entry is projected exactly
  // once unless this function has already returned a typed projection issue.
  return Result.succeed([classLevels[0]!, ...classLevels.slice(1)]);
}

function characterBattleMetamagicFromBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Result.Result<
  CharacterBattleMetamagicInit | undefined,
  BattleCreatureInitIssue
> {
  const facts = characterBuildSorcererMetamagicFacts({ build, unitLibrary });
  if (Result.isFailure(facts)) {
    return battleCreatureInitIssue(facts.failure.message);
  }
  if (facts.success === undefined) {
    return Result.succeed(undefined);
  }
  return Result.succeed({
    sorceryPointResourceUnitId:
      facts.success.sorceryPointResource.resourceUnitId,
    spellUseLimit: facts.success.spellUseLimit,
    knownOptions: facts.success.knownOptions.map((option) => ({
      effectKind: option.effectKind,
      stackingMode: option.stackingMode,
      sorceryPointCost: option.sorceryPointCost,
    })),
  });
}

// An augment such as Sorcery Incarnate names another way to pay for
// activating an earned feature once its uses are gone.
function characterBattleActivationAlternateCostsInit(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Pick<CharacterBattleCreatureInit, "activationAlternateCosts"> {
  const featureUnitIds = characterBuildFeatureUnitIds(build, unitLibrary);
  const activationAlternateCosts = featureUnitIds.flatMap((unitId) => {
    const unit = unitLibrary.getUnit(unitId);
    if (
      Option.isNone(unit) ||
      unit.value.kind !== "class_feature" ||
      unit.value.mechanics.family !== "feature_augment" ||
      !featureUnitIds.includes(unit.value.mechanics.featureUnitId)
    ) {
      return [];
    }
    const { featureUnitId, additions } = unit.value.mechanics;
    return additions.flatMap((addition) =>
      addition.kind === "activation_alternate_cost"
        ? [
            {
              featureUnitId,
              pointResourceUnitId: addition.spend.resourceUnitId,
              points: resourceCount(addition.spend.points),
            },
          ]
        : [],
    );
  });
  return activationAlternateCosts.length === 0
    ? {}
    : { activationAlternateCosts };
}

// A feature such as Wild Resurgence lets the character, once on each of its
// own turns and with no action, spend a Spell Slot to give itself a use of a
// feature that has none left. Its other exchanges stay on the Character Sheet.
function characterBattleSpellSlotForFeatureUseExchangesInit(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): Pick<CharacterBattleCreatureInit, "spellSlotForFeatureUseExchanges"> {
  const featureUnitIds = characterBuildFeatureUnitIds(build, unitLibrary);
  const spellSlotForFeatureUseExchanges = featureUnitIds.flatMap((unitId) => {
    const unit = unitLibrary.getUnit(unitId);
    if (
      Option.isNone(unit) ||
      unit.value.kind !== "class_feature" ||
      unit.value.mechanics.family !== "resource_exchanges"
    ) {
      return [];
    }
    return unit.value.mechanics.exchanges.flatMap((exchange) =>
      ownTurnSpellSlotForFeatureUseExchange(exchange, featureUnitIds),
    );
  });
  return spellSlotForFeatureUseExchanges.length === 0
    ? {}
    : { spellSlotForFeatureUseExchanges };
}

function ownTurnSpellSlotForFeatureUseExchange(
  exchange: ResourceExchange,
  featureUnitIds: readonly UnitRecord["id"][],
): CharacterBattleSpellSlotForFeatureUseExchangeInit[] {
  const { gain } = exchange;
  return exchange.actionCost === "none" &&
    exchange.spend.kind === "spell_slot" &&
    exchange.limit?.kind === "once_per_own_turn" &&
    gain.kind === "one_expended_class_feature_use" &&
    gain.condition === "no_unexpended_uses" &&
    featureUnitIds.includes(gain.resourceUnitId)
    ? [{ resourceUnitId: gain.resourceUnitId }]
    : [];
}

type CharacterBattleResourceProjectionFacts = {
  readonly admittedSupportProjection: CharacterBattleSupportAdmission;
  readonly druidWildShapeFacts: CharacterBuildDruidWildShapeFacts | undefined;
};

function characterBattleResourceProjectionFacts(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  admittedSupportProjection: CharacterBattleSupportAdmission,
): Result.Result<
  CharacterBattleResourceProjectionFacts,
  BattleCreatureInitIssue
> {
  const druidWildShapeFacts = characterBuildDruidWildShapeFacts({
    build,
    unitLibrary,
  });
  if (Result.isFailure(druidWildShapeFacts)) {
    return battleCreatureInitIssue(druidWildShapeFacts.failure.message);
  }
  return Result.succeed({
    admittedSupportProjection,
    druidWildShapeFacts: druidWildShapeFacts.success,
  });
}

export function characterBattleResourceInitsFromBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  parsedClassLevels?: CharacterBattleClassLevels,
): Result.Result<
  readonly CharacterBattleResourceInit[],
  BattleCreatureInitIssue
> {
  const classLevels =
    parsedClassLevels === undefined
      ? characterBattleClassLevels(build, unitLibrary)
      : Result.succeed(parsedClassLevels);
  if (Result.isFailure(classLevels)) return Result.fail(classLevels.failure);
  const parsedLevelsResult =
    parsedClassLevels === undefined
      ? parseCharacterBattleClassLevels(classLevels.success)
      : Result.succeed(parsedClassLevels);
  if (Result.isFailure(parsedLevelsResult)) {
    return battleCreatureInitIssuesFromMessages(
      parsedLevelsResult.failure.messages,
      (issueIndex) => ({
        kind: "characterBattleClassLevelsProjection",
        issueIndex,
      }),
    );
  }
  const supportProjection = characterBattleSupportAdmission(
    build,
    unitLibrary,
    undefined,
    classLevels.success,
  );
  if (Result.isFailure(supportProjection)) {
    return battleSupportProfileIssuesToBattleCreatureInitIssue(
      supportProjection.failure,
    );
  }
  const resourceProjectionFacts = characterBattleResourceProjectionFacts(
    build,
    unitLibrary,
    supportProjection.success,
  );
  if (Result.isFailure(resourceProjectionFacts)) {
    return Result.fail(resourceProjectionFacts.failure);
  }
  const { admittedSupportProjection, druidWildShapeFacts } =
    resourceProjectionFacts.success;
  return characterBattleResourceInits(
    build,
    unitLibrary,
    resourceExpenditures,
    parsedLevelsResult.success,
    druidWildShapeFacts,
    admittedSupportProjection.unitAdmissions,
  );
}

function characterBattleResourceInits(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  classLevels: CharacterBattleClassLevels,
  druidWildShapeFacts: CharacterBuildDruidWildShapeFacts | undefined,
  admittedUnits: CharacterBattleSupportAdmission["unitAdmissions"],
): Result.Result<
  readonly CharacterBattleResourceInit[],
  BattleCreatureInitIssue
> {
  const admittedResourceProjection =
    characterBattleResourceInitsFromAdmittedUnits(
      build,
      unitLibrary,
      resourceExpenditures,
      classLevels,
      druidWildShapeFacts,
      admittedUnits,
    );
  const spellAccessResourceProjection =
    characterBattleResourceInitsFromSpellAccesses(
      build,
      unitLibrary,
      resourceExpenditures,
    );
  const issues = [
    ...admittedResourceProjection.issues,
    ...spellAccessResourceProjection.issues,
  ];
  if (issues.length > 0) {
    return battleCreatureInitIssuesFromMessages(issues, (issueIndex) => ({
      kind: "characterBattleResourceProjection",
      issueIndex,
    }));
  }
  return Result.succeed([
    ...admittedResourceProjection.resources,
    ...spellAccessResourceProjection.resources,
  ]);
}

type CharacterBattleResourceProjection = {
  readonly resources: readonly CharacterBattleResourceInit[];
  readonly issues: readonly string[];
};

function characterBattleResourceInitsFromAdmittedUnits(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  classLevels: CharacterBattleClassLevels,
  druidWildShapeFacts: CharacterBuildDruidWildShapeFacts | undefined,
  admittedUnits: CharacterBattleSupportAdmission["unitAdmissions"],
): CharacterBattleResourceProjection {
  const resources: CharacterBattleResourceInit[] = [];
  const issues: string[] = [];
  const buildUnitIds = new Set(
    characterBuildUnitRefs(build, unitLibrary).map(({ unitId }) => unitId),
  );
  for (const admission of admittedUnits) {
    const { unit } = admission.battleUnitRef;
    if (!buildUnitIds.has(unit.id)) continue;
    if (unit.kind !== "class_feature" && unit.kind !== "species_trait") {
      continue;
    }
    const resourceExecutionFacts = Match.value(
      admission.battleResourceAdmission,
    ).pipe(
      Match.discriminatorsExhaustive("tag")({
        admitted: ({ procedure }) => resourceFeatureExecutionFacts(procedure),
        battleResource: ({ executionFacts }) => executionFacts,
        notBattleOwned: () => undefined,
      }),
    );
    if (resourceExecutionFacts === undefined) continue;

    const init = characterBattleResourceInit(
      build,
      unit,
      unitLibrary,
      resourceExpenditures,
      classLevels,
      druidWildShapeFacts,
      resourceExecutionFacts,
    );
    if (Result.isFailure(init)) {
      issues.push(battleCreatureInitIssueMessage(init.failure));
    } else {
      resources.push(init.success);
    }
  }
  return { resources, issues };
}

function characterBattleResourceInitsFromSpellAccesses(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
): CharacterBattleResourceProjection {
  const resources: CharacterBattleResourceInit[] = [];
  const issues: string[] = [];
  const magicInitiateFreeCasts = build.magicInitiateSpellAccesses.map(
    (access) => ({
      sourceUnitId: access.featUnitId,
      spellId: access.levelOneSpell,
      count: 1,
    }),
  );
  const speciesTraitFreeCasts =
    characterSheetSpeciesTraitSpellFreeCastResources(build, unitLibrary);
  /* v8 ignore next 3 -- @preserve -- Finalization retained the species lineage fact only after matching the installed trait's rosters. */
  if (Result.isFailure(speciesTraitFreeCasts)) {
    return { resources, issues: [speciesTraitFreeCasts.failure.message] };
  }
  for (const freeCast of [
    ...magicInitiateFreeCasts,
    ...speciesTraitFreeCasts.success.map((resource) => ({
      sourceUnitId: resource.sourceUnitId,
      spellId: resource.spellId,
      count: Number(resource.count),
    })),
  ]) {
    const source = unitLibrary.getUnit(freeCast.sourceUnitId);
    if (Option.isNone(source)) {
      issues.push("Spell Access free-cast source Unit must exist.");
      continue;
    }
    const expended =
      resourceExpenditures.find(
        (candidate) =>
          candidate.tag === "spellAccessFreeCast" &&
          candidate.sourceUnitId === freeCast.sourceUnitId &&
          candidate.spellId === freeCast.spellId,
      )?.expended ?? resourceCount(0);
    if (expended > freeCast.count) {
      issues.push(
        "Spell Access free-cast expenditure exceeds its battle resource cap.",
      );
      continue;
    }
    resources.push({
      unit: source.value,
      spellAccessFreeCast: { spellId: freeCast.spellId, count: freeCast.count },
      usesRemaining: freeCast.count - Number(expended),
    });
  }
  return { resources, issues };
}

function characterBattleResourceInit(
  build: CharacterBuildProjection,
  unit: Extract<
    UnitRecord,
    { readonly kind: "class_feature" | "species_trait" }
  >,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  classLevels: CharacterBattleClassLevels,
  druidWildShapeFacts: CharacterBuildDruidWildShapeFacts | undefined,
  battleResource: CharacterBattleResourceExecutionFacts,
): Result.Result<CharacterBattleResourceInit, BattleCreatureInitIssue> {
  const pointCountInit = characterBattlePointCountResourceInit(
    build,
    unit,
    unitLibrary,
    resourceExpenditures,
    classLevels,
    battleResource,
  );
  if (pointCountInit !== null) return pointCountInit;
  const persistedUsesRemaining = characterBattlePersistedUsesRemaining(
    build,
    unit,
    resourceExpenditures,
    classLevels,
    druidWildShapeFacts,
    battleResource,
  );
  if (Result.isFailure(persistedUsesRemaining)) {
    return Result.fail(persistedUsesRemaining.failure);
  }
  // The cap is read from the resource the battle projected for the Unit: a
  // feature that spends its own uses keeps it beside its spend, not as the
  // Unit's activation resource.
  const init =
    battleResource.kind === "use_count" &&
    battleResource.cap.kind === "ability_modifier"
      ? {
          unit,
          capAbilityModifier: abilityModifier(
            scoreModifier(build.abilityScores[battleResource.cap.ability]),
          ),
        }
      : { unit };
  return Result.succeed({
    ...init,
    ...(persistedUsesRemaining.success === undefined
      ? {}
      : { usesRemaining: persistedUsesRemaining.success }),
  });
}

function characterBattlePersistedPointsRemaining(
  build: CharacterBuildProjection,
  unit: Extract<
    UnitRecord,
    { readonly kind: "class_feature" | "species_trait" }
  >,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  classLevels: CharacterBattleClassLevels,
  battleResource: CharacterBattleResourceExecutionFacts,
): Result.Result<number | undefined, BattleCreatureInitIssue> {
  const facts = characterBuildSorcererFontOfMagicFacts({ build, unitLibrary });
  if (Result.isFailure(facts)) {
    return battleCreatureInitIssue(facts.failure.message);
  }
  if (facts.success === undefined || unit.id !== facts.success.unitId) {
    return Result.succeed(undefined);
  }
  const expended =
    resourceExpenditures.find(
      (expenditure) =>
        expenditure.tag === "pointPoolResource" &&
        expenditure.unitId === facts.success?.unitId,
    )?.expended ?? resourceCount(0);
  const maxPoints = characterBattleResourceMaxPointsForExecutionFacts({
    unit,
    resource: battleResource,
    classLevels,
  });
  if (maxPoints === undefined) {
    return battleCreatureInitIssue(
      "Class feature point-pool expenditure requires a finite battle resource cap.",
    );
  }
  if (expended > maxPoints) {
    return battleCreatureInitIssue(
      "Class feature point-pool expenditure exceeds its battle resource cap.",
    );
  }
  return Result.succeed(Number(maxPoints) - Number(expended));
}

/** The points left in a resource the battle counts in points, or null for any other resource. */
function characterBattlePointCountResourceInit(
  build: CharacterBuildProjection,
  unit: Extract<
    UnitRecord,
    { readonly kind: "class_feature" | "species_trait" }
  >,
  unitLibrary: UnitCatalog,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  classLevels: CharacterBattleClassLevels,
  battleResource: CharacterBattleResourceExecutionFacts,
): Result.Result<CharacterBattleResourceInit, BattleCreatureInitIssue> | null {
  if (battleResource.kind === "charge_pool") {
    return Result.map(
      characterBattlePersistedHealingPoolPoints(
        unit,
        resourceExpenditures,
        classLevels,
        battleResource,
      ),
      (pointsRemaining) => ({ unit, pointsRemaining }),
    );
  }
  if (battleResource.kind !== "point_pool") return null;
  return Result.map(
    characterBattlePersistedPointsRemaining(
      build,
      unit,
      unitLibrary,
      resourceExpenditures,
      classLevels,
      battleResource,
    ),
    (pointsRemaining) =>
      pointsRemaining === undefined ? { unit } : { unit, pointsRemaining },
  );
}

/** The points left in the pool of healing (Lay On Hands) that the sheet records. */
function characterBattlePersistedHealingPoolPoints(
  unit: Extract<
    UnitRecord,
    { readonly kind: "class_feature" | "species_trait" }
  >,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  classLevels: CharacterBattleClassLevels,
  battleResource: CharacterBattleResourceExecutionFacts,
): Result.Result<number, BattleCreatureInitIssue> {
  if (
    unit.kind === "class_feature" &&
    !classLevels.some((level) => level.className === unit.className)
  ) {
    return battleCreatureInitIssue(
      `A pool of healing requires a ${unit.className} class level.`,
    );
  }
  const maxPoints = characterBattleResourceMaxPointsForExecutionFacts({
    unit,
    resource: battleResource,
    classLevels,
  });
  /* v8 ignore next 5 -- @preserve -- The one caller passes a charge pool, which counts points, and every cap kind of a point count has a value at every level. */
  if (maxPoints === undefined) {
    return battleCreatureInitIssue(
      "A pool of healing requires a finite battle resource cap.",
    );
  }
  const expended =
    resourceExpenditures.find(
      (expenditure) => expenditure.tag === "layOnHandsHealingPool",
    )?.expended ?? resourceCount(0);
  if (expended > maxPoints) {
    return battleCreatureInitIssue(
      "The pool of healing's expenditure exceeds its battle resource cap.",
    );
  }
  return Result.succeed(Number(maxPoints) - Number(expended));
}

function characterBattlePersistedUsesRemaining(
  build: CharacterBuildProjection,
  unit: Extract<
    UnitRecord,
    { readonly kind: "class_feature" | "species_trait" }
  >,
  resourceExpenditures: readonly CharacterSheetResourceExpenditure[],
  classLevels: CharacterBattleClassLevels,
  druidWildShapeFacts: CharacterBuildDruidWildShapeFacts | undefined,
  battleResource: CharacterBattleResourceExecutionFacts,
): Result.Result<number | undefined, BattleCreatureInitIssue> {
  if (
    druidWildShapeFacts !== undefined &&
    unit.id === druidWildShapeFacts.unitId
  ) {
    const expended =
      resourceExpenditures.find(
        (expenditure) =>
          expenditure.tag === "useCountResource" &&
          expenditure.unitId === druidWildShapeFacts.unitId,
      )?.expended ?? resourceCount(0);
    if (expended > druidWildShapeFacts.useCount.maximum) {
      return battleCreatureInitIssue(
        "Druid Wild Shape expenditure exceeds its character resource cap.",
      );
    }
    return Result.succeed(
      Number(druidWildShapeFacts.useCount.maximum) - Number(expended),
    );
  }

  const freeCastGrants = classFeatureSpellFreeCastGrantsForUnit(unit);
  if (freeCastGrants !== null) {
    return persistedSpellAccessFreeCastUsesRemaining({
      unit,
      resource: battleResource,
      classLevels,
      resourceExpenditures,
      spellId: freeCastGrants.freeCastGrant.spellId,
    });
  }
  const useCountExpenditure = resourceExpenditures.find(
    (expenditure) =>
      expenditure.tag === "useCountResource" && expenditure.unitId === unit.id,
  );
  if (useCountExpenditure === undefined) {
    return Result.succeed(undefined);
  }
  if (battleResource.kind !== "use_count") {
    return Result.succeed(undefined);
  }
  const capAbilityModifier =
    battleResource.cap.kind === "ability_modifier"
      ? abilityModifier(
          scoreModifier(build.abilityScores[battleResource.cap.ability]),
        )
      : undefined;
  const maxUses = characterBattleResourceMaxUsesForExecutionFacts({
    unit,
    resource: battleResource,
    classLevels,
    ...(capAbilityModifier === undefined ? {} : { capAbilityModifier }),
  });
  if (maxUses === undefined) {
    return battleCreatureInitIssue(
      "Use-count expenditure requires a finite battle resource cap.",
    );
  }
  if (useCountExpenditure.expended > maxUses) {
    return battleCreatureInitIssue(
      "Use-count expenditure exceeds its battle resource cap.",
    );
  }
  return Result.succeed(Number(maxUses) - Number(useCountExpenditure.expended));
}

function persistedSpellAccessFreeCastUsesRemaining(
  input: Parameters<
    typeof characterBattleResourceMaxUsesForExecutionFacts
  >[0] & {
    readonly resourceExpenditures: readonly CharacterSheetResourceExpenditure[];
    readonly spellId: UnitRecord["id"];
  },
): Result.Result<number, BattleCreatureInitIssue> {
  const expended =
    input.resourceExpenditures.find(
      (expenditure) =>
        expenditure.tag === "spellAccessFreeCast" &&
        expenditure.sourceUnitId === input.unit.id &&
        expenditure.spellId === input.spellId,
    )?.expended ?? 0;
  const maxUses = characterBattleResourceMaxUsesForExecutionFacts(input);
  return maxUses === undefined || expended > maxUses
    ? battleCreatureInitIssue(
        "Spell Access free-cast expenditure exceeds its battle resource cap.",
      )
    : Result.succeed(maxUses - expended);
}

function characterBattleFeatures(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
  admittedUnitRefs: CharacterBattleSupportAdmission["unitAdmissions"],
  classLevels: Parameters<typeof parseSupportedUnitFeatureProfile>[1],
  sourceFacts: Parameters<typeof parseSupportedUnitFeatureProfile>[2],
): Result.Result<
  readonly CharacterBattleFeatureInit[],
  BattleCreatureInitIssue
> {
  const features: CharacterBattleFeatureInit[] = [];
  const featureUnitIds = new Set(
    characterBuildFeatureUnitIds(build, unitLibrary),
  );
  for (const {
    battleUnitRef: { unit },
    battleResourceAdmission,
  } of admittedUnitRefs) {
    if (!featureUnitIds.has(unit.id)) continue;
    if (unit.kind !== "class_feature" && unit.kind !== "species_trait") {
      continue;
    }
    const initializesBattleResource = Match.value(battleResourceAdmission).pipe(
      Match.discriminatorsExhaustive("tag")({
        admitted: () => true,
        battleResource: () => true,
        notBattleOwned: () => false,
      }),
    );
    if (initializesBattleResource) {
      continue;
    }
    const profile = parseSupportedUnitFeatureProfile(
      unit,
      classLevels,
      sourceFacts,
    );
    if (profile !== null) {
      features.push(profile);
    }
  }
  return Result.succeed(features);
}

/** Omission alone means the character carries no weapon outside its loadout. */
function otherOwnedWeaponsInit(
  otherOwnedWeapons: readonly CharacterBattleOtherOwnedWeaponInit[],
): Pick<CharacterBattleCreatureInit, "otherOwnedWeapons"> {
  return EffectArray.isReadonlyArrayNonEmpty(otherOwnedWeapons)
    ? { otherOwnedWeapons }
    : {};
}

function exhaustionLevelInit(
  exhaustionLevel: CharacterBattleCreatureInit["exhaustionLevel"],
): Pick<CharacterBattleCreatureInit, "exhaustionLevel"> {
  return exhaustionLevel === undefined ? {} : { exhaustionLevel };
}

function heroicInspirationInit(
  heroicInspiration: CharacterBattleCreatureInit["heroicInspiration"],
): Pick<CharacterBattleCreatureInit, "heroicInspiration"> {
  return heroicInspiration === undefined ? {} : { heroicInspiration };
}
