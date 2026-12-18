import { type AttackRollResult } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { HoleInstanceKey } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  type BattleObjectId,
  type BattleProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import type { AttackWeaponChange, BattleSubject } from "../battle-subjects.ts";
import type {
  BoundCharacterUnarmedStrikeActionOption,
  BoundCharacterWeaponAttackActionOption,
  BoundSupportedAttackActionOption,
  CharacterWeaponAttackActionOption,
  SupportedAttackActionOption,
} from "../battle-action-options.ts";
import {
  type AttackDamageRider,
  type BattleAttackDamageDisposition,
  type BattleAttackDamageDispositionHole,
  type BattleCreatureState,
  type BattleDamageRollHole,
  type BattleFill,
  type BattleHoleId,
  type BattleState,
  type WeaponAttackDamageEnhancementBonus,
  type SpellTargetDamageRider,
  type SpellAttackDamageComponent,
} from "../battle-state-execution.ts";
import { type AttackSpellDamageRollAbilityModifierOffer } from "./attack-spell-damage-roll-ability-modifier.ts";
export declare function attackDamageHole(
  attack: SupportedAttackActionOption,
  critical?: boolean,
  attackRoll?: AttackRollResult,
  attackDamageRiders?: readonly AttackDamageRider[],
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
  ongoingDamageModifier?: number,
  weaponDamageDiceRollChoiceProcedureRefs?: readonly BattleProcedureExecutionRef[],
  eligibleAttackDamageDieFloorChoiceProcedureRefs?: readonly BattleProcedureExecutionRef[],
  spellDamageRollAbilityModifierOffer?: AttackSpellDamageRollAbilityModifierOffer,
): BattleDamageRollHole;
export declare function attackDamageDispositionHole(input: {
  readonly state: BattleState;
  readonly attack: SupportedAttackActionOption;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
}): BattleAttackDamageDispositionHole | null;
export declare function zeroHitPointReplacementDispositionHole(input: {
  readonly state: BattleState;
  readonly damageSourceId: CombatantId;
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
  readonly holeKey?: {
    readonly holeId: BattleHoleId;
    readonly holeInstanceKey: HoleInstanceKey;
    readonly label: string;
  };
}): BattleAttackDamageDispositionHole | null;
export declare function attackBurstDamageDispositionHoleKey(
  part: "attack" | "burst",
  targetId: CombatantId,
): {
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: HoleInstanceKey;
  readonly label: string;
};
export declare function damageDispositionHoleIdForTarget(
  targetId: CombatantId,
): BattleHoleId;
export declare function damageDispositionHoleInstanceForTarget(
  targetId: CombatantId,
): HoleInstanceKey;
type BattleDamageDispositionFill = Extract<
  BattleFill,
  {
    readonly kind: "attackDamageDisposition";
  }
>;
export declare function damageDispositionFillFor(
  fills: readonly BattleDamageDispositionFill[],
  hole: BattleAttackDamageDispositionHole,
): BattleDamageDispositionFill | undefined;
export declare function damageDispositionFillsValidation(input: {
  readonly holes: readonly BattleAttackDamageDispositionHole[];
  readonly fills: readonly BattleDamageDispositionFill[];
}): string | null;
export declare function damageDispositionForTarget(
  holes: readonly BattleAttackDamageDispositionHole[],
  fills: readonly BattleDamageDispositionFill[],
  targetId: CombatantId,
): BattleAttackDamageDisposition;
export declare function damageDispositionFillValidation(input: {
  readonly hole: BattleAttackDamageDispositionHole | null;
  readonly filled: boolean;
  readonly value: BattleAttackDamageDisposition;
}): string | null;
export declare function damageDispositionChoicesEqual(
  a: BattleAttackDamageDisposition,
  b: BattleAttackDamageDisposition,
): boolean;
export declare function zeroHitPointReplacementChoices(
  state: BattleState,
  target: BattleCreatureState,
  damageAmount: number,
): readonly BattleAttackDamageDisposition[];
/**
 * Whether a fill answers a weapon attack's damage roll hole, the attack's own
 * or a follow-up attack's (Cleave's, Horde Breaker's): its spell rolls'
 * modifier uses are recorded for their own castings, not for a spell that
 * hosts the attack (True Strike).
 */
export declare function answersWeaponAttackDamageRollHole(
  fill: BattleFill,
): boolean;
export declare function attackDamageHoleId(
  attack: SupportedAttackActionOption,
  critical?: boolean,
  attackRoll?: AttackRollResult,
  spellWeaponDamageRiders?: readonly SpellAttackDamageComponent[],
  spellTargetDamageRiders?: readonly SpellTargetDamageRider[],
  ongoingDamageModifier?: number,
): BattleHoleId;
export declare function attackActionOptionForSubject(
  state: BattleState,
  subject: Extract<
    BattleSubject,
    {
      readonly tag: "action";
      readonly action: "attack";
    }
  >,
): BoundSupportedAttackActionOption | undefined;
export declare function attackActionOptionsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly BoundSupportedAttackActionOption[];
/** A prospective change needs custody and hands, not an invented landing fact. */
export declare function attackActionOptionsAfterWeaponChange(
  state: BattleState,
  actorId: CombatantId,
  change: AttackWeaponChange,
): readonly BoundSupportedAttackActionOption[];
export declare function offHandAttackActionOptionsForActor(
  state: BattleState,
  actorId: CombatantId,
): readonly BoundCharacterWeaponAttackActionOption[];
/**
 * The option for another attack with the weapon of a Light property extra
 * attack (Horde Breaker's "another attack with the same weapon", Cleave's
 * attack "with the weapon"). The Light property's rule on the ability modifier
 * belongs to its own extra attack, so the off-hand weapon's ordinary option for
 * the same delivery, ability and damage type takes its place.
 */
export declare function offHandWeaponOrdinaryAttackOption(
  state: BattleState,
  actorId: CombatantId,
  extraAttack: BoundCharacterWeaponAttackActionOption,
): BoundCharacterWeaponAttackActionOption | undefined;
export declare function weaponAttackUsesActiveSpellOverride(
  state: BattleState,
  actorId: CombatantId,
  attack: SupportedAttackActionOption,
): boolean;
type WeaponAttackDamageEnhancementExclusion = {
  readonly exceptSourceCombatantId?: CombatantId;
  readonly exceptSourceProcedureRef?: BattleProcedureExecutionRef;
};
export declare function battleWeaponItemHasWeaponAttackDamageEnhancement(
  state: BattleState,
  holderCombatantId: CombatantId,
  weaponItemId: BattleObjectId,
  exclusion?: WeaponAttackDamageEnhancementExclusion,
): boolean;
export declare function battleWeaponItemWeaponAttackDamageEnhancementBonus(
  state: BattleState,
  holderCombatantId: CombatantId,
  weaponItemId: BattleObjectId,
  exclusion?: WeaponAttackDamageEnhancementExclusion,
): WeaponAttackDamageEnhancementBonus | null;
export declare function martialArtsBonusUnarmedStrikeActionOptionForActor(
  state: BattleState,
  actorId: CombatantId,
): BoundCharacterUnarmedStrikeActionOption | undefined;
export declare function offHandAttackPrerequisiteMet(
  state: BattleState,
  actorId: CombatantId,
  offHand: CharacterWeaponAttackActionOption,
): boolean;
export declare function heldWeaponItemIdForAttack(
  state: BattleState,
  actorId: CombatantId,
  attack: CharacterWeaponAttackActionOption,
): BattleObjectId;
export declare function offHandWeaponItemIdForActor(
  state: BattleState,
  actorId: CombatantId,
  offHand: CharacterWeaponAttackActionOption,
): BattleObjectId | undefined;
export declare function isLightMeleeWeapon(
  weapon: CharacterWeaponAttackActionOption["weapon"],
): boolean;
export {};
