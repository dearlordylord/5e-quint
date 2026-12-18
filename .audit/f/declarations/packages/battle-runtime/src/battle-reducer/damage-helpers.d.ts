import {
  type AttackGrant,
  type AttackTargetKind,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { type DamageType, type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { type AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import type {
  CharacterUnarmedStrikeActionOption,
  CharacterWeaponAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { type OngoingFeatureDamageModifier } from "../unit-feature-execution-constants.ts";
import {
  type AttackDamageRider,
  type OfferedAttackDamageRider,
  type BattleCreatureState,
  type BattleState,
  type BattleFill,
  type BattleOrdinaryHole,
  type BattleRolledDiceFill,
  type BattleSpellDamageReductionRollHole,
  type BattleSourceDamageRollPenaltyRollHole,
  type SpellDamageReductionRoll,
  type SpellMarkedDamageRider,
  type SpellTargetDamageRider,
  type SpellAttackDamageComponent,
  type SourceDamageRollPenaltyRoll,
} from "../battle-state-execution.ts";
import type { ResolvedAttackDamageAbilityModifierChoice } from "./attack-damage-ability-modifier-choice.ts";
export type DamageAmountByTypeEntry = {
  readonly damageType: DamageType;
  readonly amount: number;
};
export declare function fixedAttackDamageAmount(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  target: BattleCreatureState,
  attack: SupportedAttackActionOption,
  attackRoll?: AttackRollResult,
): number | null;
export declare function fixedAttackDamageByTypeEntries(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackRoll?: AttackRollResult,
): readonly DamageAmountByTypeEntry[] | null;
export declare function prospectiveAttackDamageTypes(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  critical: boolean,
  attackRoll: AttackRollResult,
  eligibleAttackDamageRiders: readonly OfferedAttackDamageRider[],
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): readonly DamageType[];
export declare function attackDamageByTypeEntries(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
  damageRoll: BattleRolledDiceFill,
  abilityModifierChoice: ResolvedAttackDamageAbilityModifierChoice,
  critical: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders?: readonly AttackDamageRider[],
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): readonly DamageAmountByTypeEntry[];
export declare function attackDamageByType(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
  attackProcedureRef: BattleProcedureExecutionRef,
  damageRoll: BattleRolledDiceFill,
  abilityModifierChoice: ResolvedAttackDamageAbilityModifierChoice,
  critical: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders?: readonly AttackDamageRider[],
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
): ReadonlyMap<DamageType, number>;
export declare function damageAmountByTypeEntriesToMap(
  entries: readonly DamageAmountByTypeEntry[],
): ReadonlyMap<DamageType, number>;
export declare function damageAmountByTypeMapEntries(
  damageByType: ReadonlyMap<DamageType, number>,
): readonly DamageAmountByTypeEntry[];
export declare function isSpellDamageReductionRollFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
): boolean;
export declare function isSourceDamageRollPenaltyRollFill(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
): boolean;
export declare function sourceDamageRollPenaltyRollFillMatchesDamageRoll(
  fill: Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
): boolean;
export type SpellDamageReductionIdentity = Omit<
  SpellDamageReductionRoll,
  "amount"
>;
export declare function spellDamageReductionRollProtocolId(
  reduction: SpellDamageReductionIdentity,
): string;
export declare function spellDamageReductionRollHole(
  reduction: SpellDamageReductionRoll,
): BattleSpellDamageReductionRollHole;
export declare function sourceDamageRollPenaltyRollProtocolId(
  penalty: Omit<SourceDamageRollPenaltyRoll, "amount">,
): string;
export declare function sourceDamageRollPenaltyRollHole(
  penalty: SourceDamageRollPenaltyRoll,
): BattleSourceDamageRollPenaltyRollHole;
export declare function availableSpellDamageReduction(
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
): SpellDamageReductionRoll | null;
export type SpellDamageReductionConsumption =
  | {
      readonly kind: "none";
    }
  | {
      readonly kind: "spellDamageReduction";
      readonly identity: SpellDamageReductionIdentity;
    };
export declare function applySpellDamageReductionConsumption(
  target: BattleCreatureState,
  consumption: SpellDamageReductionConsumption,
): BattleCreatureState;
export declare function availableSourceDamageRollPenalty(
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
): SourceDamageRollPenaltyRoll | null;
export declare function spellDamageReductionRollForTarget(
  rolls: readonly Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >[],
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
):
  | Extract<
      BattleFill,
      {
        readonly kind: "rolledDice";
      }
    >
  | undefined;
export declare function sourceDamageRollPenaltyRollForDamageRoll(
  rolls: readonly Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >[],
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
):
  | Extract<
      BattleFill,
      {
        readonly kind: "rolledDice";
      }
    >
  | undefined;
export declare function sourceDamageRollPenaltyRollHoleForDamageRoll(
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
): BattleSourceDamageRollPenaltyRollHole | null;
export declare function unexpectedSourceDamageRollPenaltyRoll(
  rolls: readonly Extract<
    BattleFill,
    {
      readonly kind: "rolledDice";
    }
  >[],
  expectedHoles: readonly BattleSourceDamageRollPenaltyRollHole[],
):
  | Extract<
      BattleFill,
      {
        readonly kind: "rolledDice";
      }
    >
  | undefined;
export declare function applyAvailableSpellDamageReduction(
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
  roll:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined,
  rollHoleForReduction?: (
    reduction: SpellDamageReductionRoll,
  ) => BattleSpellDamageReductionRollHole,
):
  | {
      readonly tag: "ok";
      readonly target: BattleCreatureState;
      readonly damageByType: ReadonlyMap<DamageType, number>;
      readonly consumption: SpellDamageReductionConsumption;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | {
      readonly tag: "invalid";
    };
export declare function applyAvailableSourceDamageRollPenalty(
  source: BattleCreatureState | undefined,
  damageByType: ReadonlyMap<DamageType, number>,
  damageRollHoleId: SourceDamageRollPenaltyRoll["damageRollHoleId"],
  roll:
    | Extract<
        BattleFill,
        {
          readonly kind: "rolledDice";
        }
      >
    | undefined,
  rollHoleForPenalty?: (
    penalty: SourceDamageRollPenaltyRoll,
  ) => BattleSourceDamageRollPenaltyRollHole,
):
  | {
      readonly tag: "ok";
      readonly damageByType: ReadonlyMap<DamageType, number>;
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
    }
  | {
      readonly tag: "invalid";
    };
export declare function entriesAfterProportionalDamageReduction(
  entries: readonly DamageAmountByTypeEntry[],
  reduction: number,
): readonly DamageAmountByTypeEntry[];
export declare function ongoingFeatureDamageModifier(
  state: BattleState,
  attacker: BattleCreatureState | undefined,
  attack: SupportedAttackActionOption,
): number;
/**
 * The extra damage the attacker's active effects add to this hit: each spell
 * damage rider whose trigger fires for the hit (Divine Favor's "your attacks
 * with weapons"), and a size change's extra weapon damage.
 */
export declare function activeSpellWeaponDamageRiders(
  state: BattleState,
  attackerId: CombatantId,
  attack: SupportedAttackActionOption,
  target: AttackTargetKind,
  grantedBy: AttackGrant,
): readonly SpellAttackDamageComponent[];
export declare function activeMarkedDamageRiderEffect(
  attacker: BattleCreatureState | undefined,
  effectRef: BattleEffectExecutionRef,
): SpellMarkedDamageRider | null;
export declare function activeMarkedDamageRiders(
  attacker: BattleCreatureState | undefined,
  targetId: CombatantId,
): readonly SpellMarkedDamageRider[];
export declare function ongoingFeatureDamageModifierApplies(
  modifier: OngoingFeatureDamageModifier,
  attack:
    | CharacterWeaponAttackActionOption
    | CharacterUnarmedStrikeActionOption,
): boolean;
export declare function addDamageAmountForType(
  totals: ReadonlyMap<DamageType, number>,
  damageType: DamageType,
  amount: number,
): ReadonlyMap<DamageType, number>;
export declare function damageAmountByTypeAfterTargetAdjustments(
  state: BattleState,
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
): number;
/** The same adjusted components supply both HP damage and a hit's linked effects. */
export declare function adjustedDamageAmounts(
  state: BattleState,
  target: BattleCreatureState,
  damageByType: ReadonlyMap<DamageType, number>,
  linkedType?: DamageType,
): {
  readonly total: number;
  readonly linked: number;
};
export declare function damageAmountAfterTargetAdjustments(
  state: BattleState,
  target: BattleCreatureState,
  amount: number,
  damageType: DamageType,
): number;
export declare function combatantHasDamageResistance(
  state: BattleState,
  target: BattleCreatureState,
  damageType: DamageType,
): boolean;
