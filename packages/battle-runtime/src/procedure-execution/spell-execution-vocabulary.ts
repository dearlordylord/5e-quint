// This module contains only TypeScript type vocabulary, which is erased before
// runtime and therefore has no executable behavior for tests to cover.
/* v8 ignore file -- @preserve */

// Authored-free mechanical vocabulary shared by spell admission and execution.

import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { CreatureType } from "@dnd/shared/game-facts";
import type {
  AttackBonus,
  Condition,
  DifficultyClass,
  MovementDeltaFeet,
  MovementFeet,
  PositiveInteger,
  ProficiencyBonus,
  ReadonlyNonEmptyArray,
  Size,
  SpellSlotLevel,
} from "@dnd/shared/types";
import type {
  Ability,
  DamageType,
  DiceExpr,
  ReanimatedRemains,
} from "@dnd/surface/surface/types";
import type {
  BattleActiveEffect,
  BattleSpellActiveEffectTemplate,
  MarkedDamageRiderFindingAdvantage,
  MistCloudFormOfCasting,
  SpellConditionEscape,
  SpellDemiplaneTransport,
  SpellTurnStartDamage,
  UnhinderedMovementEffect,
} from "../active-effect/types.ts";
import type {
  SpellAttackKind,
  SpellConditionRepeatSave,
} from "../active-effect/execution-vocabulary.ts";
import type {
  MultiBeamSpellAttackBeamCount,
  MultiRaySpellAttackRayCount,
} from "../battle-reducer/domain-constants.ts";
import type { SpellTargeting } from "./spell-invocation-vocabulary.ts";

/** What takes a creature that a spell brought into the battle out of it. */
export type SummonedCreatureDeparture = {
  /** It disappears when it drops to 0 Hit Points, and leaves no body. */
  readonly atZeroHitPoints: boolean;
  readonly whenSummonerDies: boolean;
  /** Its summoner has one at a time: another casting replaces it. */
  readonly whenSummonedAgain: boolean;
  readonly whenSpellEnds: boolean;
  /** How long it takes to disappear from then on; absent when it does at once. */
  readonly fadeTicks?: ElapsedTimeTicks;
  readonly spellEndsWhenDamaged: boolean;
};

/** How long a spell with a creature that disappears when it ends can last. */
export const SUMMONED_CREATURE_STAY_KINDS = [
  "concentration",
  "duration",
] as const;
type StayOfKind<Kind extends string> = Kind extends string
  ? { readonly kind: Kind; readonly durationTicks: ElapsedTimeTicks }
  : never;
export type SummonedCreatureStay = StayOfKind<
  (typeof SUMMONED_CREATURE_STAY_KINDS)[number]
>;

/**
 * What one casting gives the Stat Block a spell prints in its own text: the
 * spell's level in that casting, and the caster's numbers.
 */
export type SummoningCast = {
  readonly spellLevel: SpellSlotLevel;
  readonly spellAttackBonus: AttackBonus;
  readonly spellSaveDc: DifficultyClass;
  readonly proficiencyBonus: ProficiencyBonus;
};

/**
 * Whose Initiative count a creature that a spell brings into the battle takes
 * its turn on: its summoner's, or one it rolls when it appears.
 */
export const SUMMONED_CREATURE_INITIATIVES = ["summoners", "own"] as const;
export type SummonedCreatureInitiative =
  (typeof SUMMONED_CREATURE_INITIATIVES)[number];

/** Whom a creature that a spell brought into the battle carries as its mount. */
export const SUMMONED_MOUNT_RIDERS = [
  "nobody",
  "summoner",
  "summonerOrChosenCreature",
] as const;
export type SummonedMountRiders = (typeof SUMMONED_MOUNT_RIDERS)[number];

/** A spell that brings a creature with a Stat Block into the battle. */
export type SpellCreatureSummoning = {
  readonly rangeFeet: MovementFeet;
  /** The caster must see the space that the creature appears in. */
  readonly requiresCasterSight?: true;
  /** The creatures the caster chooses from, in the order the spell lists them. */
  readonly forms: ReadonlyNonEmptyArray<{
    readonly formOrdinal: PositiveInteger;
    /** The spell's name for the choice, where it gives one. */
    readonly optionId?: string;
    readonly creatureType: CreatureType;
    readonly size: Size;
  }>;
  readonly initiative: SummonedCreatureInitiative;
  readonly departure: SummonedCreatureDeparture;
  /** How long it stays at most; absent for an Instantaneous spell. */
  readonly stay?: SummonedCreatureStay;
  /** Who can ride the creature, as a controlled mount. */
  readonly riders: SummonedMountRiders;
};

/** A spell that makes creatures with a Stat Block out of the remains of others. */
export type SpellCreatureReanimation = {
  /** How far from the caster the remains can lie. */
  readonly rangeFeet: MovementFeet;
  /** How many creatures one casting makes at most, each from its own remains. */
  readonly maxCreatures: PositiveInteger;
  /** What becomes of each kind of remains, in the order the spell lists them. */
  readonly forms: ReadonlyNonEmptyArray<{
    readonly formOrdinal: PositiveInteger;
    readonly remains: ReanimatedRemains;
  }>;
  /** How near its summoner has to be to give such a creature orders. */
  readonly ordersWithinFeet: MovementFeet;
};

export type BattleLightEmission =
  | {
      readonly kind: "dim";
      readonly radiusFeet: MovementFeet;
    }
  | {
      readonly kind: "bright";
      readonly radiusFeet: MovementFeet;
    }
  | {
      readonly kind: "brightAndDim";
      readonly brightRadiusFeet: MovementFeet;
      readonly dimAdditionalFeet: MovementFeet;
      /** The Bright Light is sunlight; the Dim Light beyond it isn't. */
      readonly sunlight?: true;
    };

export type BattleLightEmitterOpaqueCoverInteraction =
  | { readonly kind: "blocksEmission" }
  | { readonly kind: "doesNotBlockEmission" };

export type BattleIlluminationEmissionFacts = {
  readonly emission: BattleLightEmission;
  readonly opaqueCoverInteraction: BattleLightEmitterOpaqueCoverInteraction;
};

export type DimIlluminationEmissionFacts = Omit<
  BattleIlluminationEmissionFacts,
  "emission"
> & {
  readonly emission: Extract<BattleLightEmission, { readonly kind: "dim" }>;
};

export type BrightAndDimIlluminationEmissionFacts = Omit<
  BattleIlluminationEmissionFacts,
  "emission"
> & {
  readonly emission: Extract<
    BattleLightEmission,
    { readonly kind: "brightAndDim" }
  >;
};

export type BrightIlluminationEmissionFacts = Omit<
  BattleIlluminationEmissionFacts,
  "emission"
> & {
  readonly emission: Extract<BattleLightEmission, { readonly kind: "bright" }>;
};

export type BrightRadiusIlluminationEmissionFacts = Omit<
  BattleIlluminationEmissionFacts,
  "emission"
> & {
  readonly emission:
    | BrightIlluminationEmissionFacts["emission"]
    | BrightAndDimIlluminationEmissionFacts["emission"];
};

export type SpellComponent = "V" | "S" | "M";

export type BattleImmediateAreaAudibleBoom = {
  readonly sound: "thunderous boom";
  readonly audibleRadiusFeet: MovementFeet;
};

export type HealingSpellActionCost = "magicAction" | "bonusAction";

export type SpellObjectHitEffect =
  | { readonly kind: "none" }
  | { readonly kind: "igniteFlammableUnattended" };

export type SpellPostDamageRider =
  | {
      readonly kind: "speedDelta";
      readonly deltaFeet: MovementDeltaFeet;
    }
  | {
      readonly kind: "condition";
      readonly condition: Condition;
      readonly expiresAt: "endOfCasterNextTurn";
    }
  | {
      readonly kind: "opportunityAttackDenied";
      readonly expiresAt: "startOfTargetNextTurn";
    }
  | {
      readonly kind: "nextAttackRollAgainstTarget";
      readonly mode: "advantage";
      readonly expiresAt: "endOfCasterNextTurn";
    }
  | {
      readonly kind: "hitPointRegainPrevented";
      readonly expiresAt: "endOfCasterNextTurn";
    }
  | {
      readonly kind: "invisibleBenefitDenied";
      readonly expiresAt: "endOfCasterNextTurn";
    }
  | {
      readonly kind: "lightEmission";
      readonly emission: Extract<BattleLightEmission, { readonly kind: "dim" }>;
      readonly expiresAt: "endOfCasterNextTurn";
    };

/**
 * The least Hit Point maximum a drain leaves: 1 where the effect says it
 * can't reduce it below 1 (Harm), else 0, where the creature dies.
 */
export const HIT_POINT_MAXIMUM_DECREASE_FLOORS = [0, 1] as const;
export type HitPointMaximumDecreaseFloor =
  (typeof HIT_POINT_MAXIMUM_DECREASE_FLOORS)[number];

/**
 * A reduction of the Hit Point maximum by the damage the creature takes
 * (SRD 5.2.1 spells.md, "Harm": "its Hit Point maximum is reduced by an
 * amount equal to the Necrotic damage it took").
 */
export type HitPointMaximumDecrease = {
  readonly amount: "damageTaken";
  readonly floor: HitPointMaximumDecreaseFloor;
};

/** A drain at the damage it measures: how much the creature took of it. */
export type SettledHitPointMaximumDecrease = Pick<
  HitPointMaximumDecrease,
  "floor"
> & {
  readonly damageTaken: number;
};

export type SpellFailedSavePostDamageRider =
  | ({ readonly kind: "hitPointMaximumDecrease" } & HitPointMaximumDecrease)
  | {
      readonly kind: "nextAttackRollByTarget";
      readonly mode: "disadvantage";
      readonly expiresAt: "endOfTargetNextTurn";
    }
  | {
      /**
       * The creature's attack rolls and ability checks take the mode, and it
       * repeats the save at the end of each of its turns, taking the spell's
       * damage again on a failure.
       */
      readonly kind: "attackAndAbilityCheckRollModeEndTurnSave";
      readonly mode: "disadvantage";
      readonly durationTicks: ElapsedTimeTicks;
    }
  | {
      readonly kind: "forcedReactionMovement";
      readonly direction: "awayFromCaster";
      readonly route: "safest";
      readonly distance: "asFarAsPossible";
      readonly cost: "targetReactionIfAvailable";
    }
  | {
      // "another 5d4 Acid damage at the end of its next turn" (Vitriolic
      // Sphere): damage the failed-save target takes when its next turn ends.
      readonly kind: "targetTurnEndDamage";
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
    };

export type SpellPostSaveAreaEffect =
  | {
      readonly kind: "areaObjectIgnition";
    }
  | {
      // The area's ground is Difficult Terrain until the end of the caster's
      // next turn (Ice Storm). The table owns the ground, so it prices moves
      // across it as tableTerrain; battle keeps no area state for it.
      readonly kind: "areaDifficultTerrain";
      readonly until: "endOfCasterNextTurn";
    }
  | {
      readonly kind: "areaObjectDamage";
    }
  | {
      readonly kind: "selfOriginCubePush";
      readonly creaturePush: {
        readonly distanceFeet: MovementFeet;
        readonly originDirection: "away_from_caster";
      };
      readonly unsecuredObjectPush: {
        readonly distanceFeet: MovementFeet;
        readonly originDirection: "away_from_caster";
        readonly objectLocation: "entirely_within_area";
      };
      readonly audibleBoom: BattleImmediateAreaAudibleBoom;
    };

export type SpellFailedSaveConditionExpiration =
  | "endOfCasterNextTurn"
  | "concentration"
  | {
      readonly kind: "concentration";
      readonly durationTicks: ElapsedTimeTicks;
    }
  | {
      readonly kind: "duration";
      readonly durationTicks: ElapsedTimeTicks;
    };

export type SpellConditionCountedRepeatSave = {
  readonly kind: "counted";
  readonly save: SpellConditionRepeatSave;
  readonly successThreshold: number;
  readonly failureThreshold: number;
  readonly savingThrowDisadvantageAbilities: readonly [Ability, ...Ability[]];
};

/** The save a target repeats each time it takes damage. */
export type SpellConditionDamageRepeatSave = {
  readonly kind: "onDamage";
  readonly commandReactionCost?: "controllerReaction";
  readonly save: SpellConditionRepeatSave;
};

export type SpellConditionDirectedMoveSave = {
  readonly kind: "afterDirectedMove";
  readonly save: SpellConditionRepeatSave;
};

export type SpellFailedSaveConditionEffectBase = {
  readonly expiresAt: SpellFailedSaveConditionExpiration;
};

export type SpellFailedSaveConditionNoRepeatLifecycle = {
  readonly escape: SpellConditionEscape | null;
  readonly turnStartDamage: SpellTurnStartDamage | null;
  readonly repeatSave: null;
};

export type SpellFailedSaveConditionRepeatSaveLifecycle = {
  readonly escape: null;
  readonly turnStartDamage: null;
  readonly repeatSave:
    | SpellConditionRepeatSave
    | SpellConditionDamageRepeatSave
    | SpellConditionCountedRepeatSave
    | SpellConditionDirectedMoveSave;
};

/** Only a fixed condition comes with a transport (Banishment's Incapacitated). */
export type SpellFailedSaveFixedConditionNoRepeatLifecycle =
  SpellFailedSaveConditionNoRepeatLifecycle & {
    readonly transport?: SpellDemiplaneTransport;
  };

export type SpellFailedSaveFixedConditionEffect =
  SpellFailedSaveConditionEffectBase &
    (
      | SpellFailedSaveFixedConditionNoRepeatLifecycle
      | SpellFailedSaveConditionRepeatSaveLifecycle
    ) & {
      readonly kind: "fixed";
      readonly condition: Condition;
    };

export type SpellFailedSaveConditionChoiceEffect =
  SpellFailedSaveConditionEffectBase &
    (
      | SpellFailedSaveConditionNoRepeatLifecycle
      | SpellFailedSaveConditionRepeatSaveLifecycle
    ) & {
      readonly kind: "choice";
      readonly choices: readonly [Condition, ...Condition[]];
    };

export type SpellFailedSaveConditionEffect =
  | SpellFailedSaveFixedConditionEffect
  | SpellFailedSaveConditionChoiceEffect;

/**
 * A failed save makes the creature drop whatever it is holding, and gives it a
 * condition under which it Dashes away from the caster on each of its turns.
 * Its save at the end of its turn is only made out of the caster's line of
 * sight (Fear).
 */
export type SpellFailedSaveDropAndDashAwayEffect =
  SpellFailedSaveConditionEffectBase & {
    readonly kind: "dropHeldAndDashAway";
    readonly condition: Condition;
    readonly escape: null;
    readonly turnStartDamage: null;
    readonly repeatSave: SpellConditionRepeatSave;
  };

export type SaveGatedConditionSpellEffect =
  | SpellFailedSaveConditionEffect
  | SpellFailedSaveDropAndDashAwayEffect;

/**
 * A spell that speaks to its target: "one creature you can see within range
 * that can hear and understand you" (SRD 5.2.1 "Suggestion").
 */
export type SpellAddresseeRequirement = "casterSeesAndIsUnderstoodBy";

/**
 * What a spell's own text says about its saving throw for some targets:
 * Advantage for a hostile target (Charm Person), Disadvantage for a creature
 * type (Shatter's Constructs), or an automatic failure for a creature type
 * (Blight's Plants).
 */
export type SpellSavingThrowRollModeRule =
  | {
      readonly kind: "hostileTarget";
      readonly mode: "advantage";
    }
  | {
      readonly kind: "creatureType";
      readonly creatureType: CreatureType;
      readonly mode: "disadvantage" | "automaticFailure";
    };

export type SpellTargetListTargeting = {
  readonly kind: "targetList";
  readonly minTargets: 1;
  readonly maxTargets: number;
};

/** What a spell that returns a dead creature to life requires and does. */
export type SpellRevival = {
  /** How long ago the creature can have died. */
  readonly deathWindowTicks: ElapsedTimeTicks;
  readonly hitPoints: PositiveInteger;
  readonly exhaustionReduction: PositiveInteger;
};

/** The one willing creature a teleport can bring with its caster. */
export type SpellTeleportationCompanion = {
  readonly withinFeet: MovementFeet;
  /** How far from the caster's destination the creature can arrive. */
  readonly arrivesWithinFeet: MovementFeet;
};

/** A teleport that can bring a creature, and fails if its arrival is blocked. */
export type SpellAccompaniedTeleportation = {
  readonly maxDistanceFeet: MovementFeet;
  readonly companion: SpellTeleportationCompanion;
  /** What each traveller takes when the arrival is blocked. */
  readonly blockedArrivalDamage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
};

/** What each target of a spell that frees its movement gets. */
export type UnhinderedMovementEffectTemplates = {
  readonly unhinderedMovement: BattleSpellActiveEffectTemplate<UnhinderedMovementEffect>;
  readonly swimSpeed: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      {
        readonly kind: "specialSpeedGrant";
        readonly speed: { readonly kind: "equalToSpeed" };
      }
    > & {
      readonly speedKind: "swim";
      readonly expiresAt: UnhinderedMovementEffect["expiresAt"];
    }
  >;
};

type WhileMistCloudForm = {
  readonly expiresAt: Extract<
    MistCloudFormOfCasting["expiresAt"],
    { readonly kind: "concentration" }
  >;
};

/** What each target of a spell that turns it into a misty cloud gets. */
export type MistCloudFormEffectTemplates = {
  readonly form: BattleSpellActiveEffectTemplate<
    Omit<MistCloudFormOfCasting, "sourceSpellLevel">
  >;
  readonly flySpeed: BattleSpellActiveEffectTemplate<
    Extract<
      BattleActiveEffect,
      { readonly kind: "specialSpeedGrant"; readonly speedKind: "fly" }
    > &
      WhileMistCloudForm & {
        readonly speed: { readonly kind: "fixed" };
        readonly hover: true;
      }
  >;
  readonly damageResistances: ReadonlyNonEmptyArray<
    BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "damageResistance" }> &
        WhileMistCloudForm
    >
  >;
  readonly conditionImmunities: ReadonlyNonEmptyArray<
    BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "conditionImmunity" }> &
        WhileMistCloudForm
    >
  >;
  readonly savingThrowAdvantages: ReadonlyNonEmptyArray<
    BattleSpellActiveEffectTemplate<
      Extract<BattleActiveEffect, { readonly kind: "savingThrowRollMode" }> &
        WhileMistCloudForm
    >
  >;
};

/** "Choose any number of creatures within range" (Beacon of Hope). */
export type SpellAnyNumberOfTargetsTargeting = {
  readonly kind: "targetList";
  readonly minTargets: 1;
  readonly maxTargets: "allLegalTargets";
};

/** What each target of the spell gets while the caster concentrates. */
export type SavingThrowAdvantageAndMaximizedHealingEffectTemplates = {
  readonly savingThrowAdvantage: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "savingThrowRollMode" }>
  >;
  readonly deathSavingThrowAdvantage: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "deathSavingThrowAdvantage" }>
  >;
  readonly maximizedHealing: BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "hitPointRegainMaximized" }>
  >;
};

export type CreatureTypeProtectionSpellTargeting =
  | { readonly kind: "self" }
  | (SpellTargetListTargeting & {
      readonly requiredTargetDisposition: "willing";
    });

export type ScalarBuffSpellTargeting =
  | {
      readonly kind: "self";
    }
  | (SpellTargetListTargeting & {
      readonly requiredTargetDisposition: "unrestricted" | "willing";
    });

export type ScalarBuffSpellEffect =
  | {
      readonly kind: "temporaryHitPoints";
      readonly amount: { readonly expr: DiceExpr };
    }
  | {
      readonly kind: "activeEffect";
      readonly activeEffect: BattleSpellActiveEffectTemplate<
        Extract<
          BattleActiveEffect,
          {
            readonly kind:
              | "speedModifier"
              | "specialSpeedGrant"
              | "spellArmorClassBonus"
              | "spellArmorClassFloor";
          }
        >
      >;
    }
  | {
      /** One effect for each damage type the spell gives Resistance to. */
      readonly kind: "damageResistances";
      readonly activeEffects: ReadonlyNonEmptyArray<
        BattleSpellActiveEffectTemplate<
          Extract<BattleActiveEffect, { readonly kind: "damageResistance" }>
        >
      >;
    }
  | {
      readonly kind: "hitPointMaximumIncrease";
      readonly activeEffect: BattleSpellActiveEffectTemplate<
        Extract<
          BattleActiveEffect,
          { readonly kind: "hitPointMaximumIncrease" }
        >
      >;
    };

export type RollModifierSpellTargeting =
  | {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: number | "allLegalTargets";
      readonly requiredTargetDisposition: "unrestricted" | "willing";
    }
  | {
      readonly kind: "selfAndChosenLegalTargets";
      readonly minTargets: 1;
    };

export type AbilityCheckRollModeSpellEffect = Omit<
  BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "abilityCheckRollMode" }>
  >,
  "ability"
>;

export type ConditionImmunityActiveEffectTemplate =
  BattleSpellActiveEffectTemplate<
    Extract<BattleActiveEffect, { readonly kind: "conditionImmunity" }>
  >;

export type HeldLightHurlMechanicalFacts = {
  readonly targeting: Extract<
    SpellTargeting,
    { readonly kind: "singleCreatureOrObject" }
  >;
  readonly damage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
  readonly rangeFeet: MovementFeet;
  readonly attackKind: Extract<SpellAttackKind, "ranged_spell_attack">;
  readonly attackBonus: AttackBonus;
};

export type SpellAttackDamageTargeting = Extract<
  SpellTargeting,
  { readonly kind: "singleCombatant" | "singleCreatureOrObject" }
>;

export type SpellHostedWeaponAttackBonusDamageApplicability =
  | { readonly kind: "notApplicable" }
  | {
      readonly kind: "applicable";
      readonly damage: {
        readonly expr: DiceExpr;
        readonly damageType: DamageType;
      };
    };

export type CantripSpellAttackSequenceTargeting = {
  readonly kind: "spellAttackSequenceCreatureOrObject";
  readonly countSource: "characterLevel";
  readonly attackCount: MultiBeamSpellAttackBeamCount;
};

export type PreparedSpellAttackSequenceTargeting = {
  readonly kind: "spellAttackSequenceCreatureOrObject";
  readonly countSource: "spellSlotLevel";
  readonly attackCount: MultiRaySpellAttackRayCount;
};

export type SpellAttackDamagePayload =
  | {
      readonly kind: "fixedSpellAttackDamage";
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    }
  | {
      readonly kind: "spellAttackDamageTypeChoice";
      readonly expr: DiceExpr;
      readonly damageTypeChoices: readonly [DamageType, ...DamageType[]];
      readonly maxDieAdditionalDiceLimit: number;
    }
  | {
      readonly kind: "selectedSpellAttackDamage";
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
      readonly maxDieAdditionalDiceLimit: number;
    };

export type SpellAttackMissDamage = "none" | "halfInitialOnly";

export type HealingSpellTargeting =
  | {
      readonly kind: "targetList";
      readonly minTargets: 1;
      readonly maxTargets: number;
    }
  | {
      readonly kind: "pointOriginSphereTargetList";
      readonly minTargets: 1;
      readonly maxTargets: number;
      readonly area: {
        readonly kind: "pointOriginSphere";
        readonly radiusFeet: MovementFeet;
      };
    };

export type MarkedDamageRiderCastAbilityCheckBehavior =
  | { readonly kind: "none" }
  | {
      readonly kind: "chosenAbilityDisadvantage";
      readonly choices: readonly Ability[];
    }
  | MarkedDamageRiderFindingAdvantage;
