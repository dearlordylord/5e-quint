import type { CreatureType } from "@dnd/shared/game-facts";
import { type MovementFeet, type SpellSlotLevel } from "@dnd/shared/types";
import type {
  Ability,
  Attachment,
  DcSource,
  DiceExpr,
  EffectAtom,
  OngoingEffect,
  SkillFilter,
  TopLevelSpellCastingTime,
  DiceAmount as SurfaceDiceAmount,
  TargetSelection,
} from "@dnd/surface/surface/types";
import type { BattleSpellAdmissionSource } from "../battle-state-execution.ts";
import {
  type BattleActiveEffectExpiration,
  type BattleD20RollModifierDelta,
  type BattleD20RollModifierSkillFilter,
  type AbilityCheckRollModeSpellEffect,
  type D20RollModifierSpellEffect,
  type HealingSpellActionCost,
  type RollModifierSpellTargeting,
  type ScalarBuffSpellEffect,
  type ScalarBuffSpellTargeting,
} from "../battle-state-execution.ts";
import { type BattleD20RollModifierKind } from "./domain-constants.ts";
import type { CombatantId } from "../identity.ts";
type D20RollModifierSpellProjection = {
  readonly effect: D20RollModifierSpellEffect;
  readonly rangeFeet: MovementFeet;
  readonly saveGate: {
    readonly ability: Ability;
    readonly dc: DcSource;
  } | null;
  readonly abilityChoices: null;
  readonly targeting: RollModifierSpellTargeting;
};
type AbilityCheckRollModeSpellProjection = {
  readonly effect: AbilityCheckRollModeSpellEffect;
  readonly rangeFeet: MovementFeet;
  readonly saveGate: null;
  readonly abilityChoices: readonly Ability[];
  readonly abilityChoiceApplication: "single" | "perTarget";
  readonly targeting: RollModifierSpellTargeting;
};
type RollModifierSpellProjection =
  | D20RollModifierSpellProjection
  | AbilityCheckRollModeSpellProjection;
export declare function isD20RollModifierSpellProjection(
  projection: RollModifierSpellProjection,
): projection is D20RollModifierSpellProjection;
export declare function sameCreatureTypeSet(
  left: readonly CreatureType[],
  right: readonly CreatureType[],
): boolean;
export declare function scalarBuffSpellActionCost(
  castingTime: TopLevelSpellCastingTime,
): HealingSpellActionCost | null;
export declare function scalarBuffSpellRangeFeet(
  range: BattleSpellAdmissionSource["mechanics"]["range"],
): MovementFeet | null;
export declare function scalarBuffSpellTargeting(
  attachment: Attachment,
  spellLevel: number,
  slotLevel: SpellSlotLevel,
): ScalarBuffSpellTargeting | null;
export declare function creatureTargetSelection(
  selection: TargetSelection,
): boolean;
export declare function willingCreatureTargetSelection(
  selection: TargetSelection,
): boolean;
export declare function scalarBuffSpellEffect(
  actorId: CombatantId,
  spell: BattleSpellAdmissionSource,
  effect: EffectAtom | OngoingEffect,
  duration: BattleSpellAdmissionSource["mechanics"]["duration"],
  spellLevel: number,
  slotLevel: SpellSlotLevel,
): ScalarBuffSpellEffect | null;
export declare function rollModifierSpellProjection(
  actorId: CombatantId,
  spell: BattleSpellAdmissionSource,
  slotLevel: SpellSlotLevel,
): RollModifierSpellProjection | null;
export declare function rollModifierSpellTargeting(
  attachment: Attachment,
  spellLevel: number,
  slotLevel: SpellSlotLevel,
): RollModifierSpellTargeting | null;
export declare function rollModifierActiveEffect(
  actorId: CombatantId,
  spell: BattleSpellAdmissionSource,
  effect: Extract<
    EffectAtom,
    {
      readonly kind: "modify_roll_numeric";
    }
  >,
  expiresAt: BattleActiveEffectExpiration,
): D20RollModifierSpellEffect | null;
export declare function rollModifierAbilityCheckRollModeEffect(
  actorId: CombatantId,
  _spell: BattleSpellAdmissionSource,
  effect: Extract<
    EffectAtom,
    {
      readonly kind: "modify_roll_advantage";
    }
  >,
  expiresAt: BattleActiveEffectExpiration,
): {
  readonly effect: AbilityCheckRollModeSpellEffect;
  readonly abilityChoices: readonly Ability[];
  readonly abilityChoiceApplication: "single" | "perTarget";
} | null;
export declare function rollModifierDelta(
  delta: Extract<
    EffectAtom,
    {
      readonly kind: "modify_roll_numeric";
    }
  >["delta"],
): BattleD20RollModifierDelta | null;
export declare function rollModifierKindsAreSupported(
  kinds: readonly string[],
): kinds is readonly BattleD20RollModifierKind[];
export declare function rollModifierSkillFilter(
  skillFilter: SkillFilter | undefined,
): BattleD20RollModifierSkillFilter | null;
export declare function scalarBuffActiveEffectExpiration(
  actorId: CombatantId,
  duration: BattleSpellAdmissionSource["mechanics"]["duration"],
): BattleActiveEffectExpiration | null;
export declare function supportedTemporaryHitPointsAmountExpr(
  amount: SurfaceDiceAmount,
  spellLevel: number,
  slotLevel: SpellSlotLevel,
): DiceExpr | null;
export {};
