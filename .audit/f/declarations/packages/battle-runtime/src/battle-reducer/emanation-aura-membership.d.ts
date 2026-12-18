import type { Condition, DamageType } from "@dnd/shared/types";
import type { CreatureType } from "@dnd/shared/game-facts";
import type { MovementFeet, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { BattleTurnAnchor } from "../active-effect/types.ts";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  SpellEmanationAuraMemberGrant,
  SpellEmanationAuraOriginRole,
} from "../procedure-execution/spell-procedure-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SpellCombiningKey } from "../procedure-execution/spell-combining-key.ts";
import {
  type EmanationAura,
  type EmanationAuraMemberGrant,
} from "./procedure-execution-codecs.ts";
/**
 * The battle facts an aura's members and grants derive from: the creatures,
 * whose features give the auras, and the members the table reported.
 */
export type EmanationAuraBattle = Pick<
  BattleState,
  "combatants" | "emanationAuraMembers"
>;
/**
 * What a member of an Emanation gains: a feature aura's grants, what each
 * foot its members move costs under a spell's Emanation that slows them
 * (Spirit Guardians halves their Speed: each foot costs 2, ASSUMPTIONS A100),
 * or a spell aura's grants (Aura of Life). A spell's grants name the spell,
 * since castings of one spell don't combine.
 */
export type BattleEmanationAuraMemberGrant =
  | EmanationAuraMemberGrant
  | {
      readonly kind: "movementCostMultiplier";
      readonly multiplier: number;
      readonly spellCombiningKey: SpellCombiningKey;
    }
  | (SpellEmanationAuraMemberGrant & {
      readonly spellCombiningKey: SpellCombiningKey;
    });
/**
 * Where an Emanation comes from: a feature of its origin, whose origin is in
 * its own aura, or a spell its origin cast. A spell's Emanation affects its
 * origin only as the spell says, and never the creatures the caster
 * designated at casting.
 */
export type BattleEmanationAuraSource =
  | {
      readonly kind: "feature";
      readonly aura: EmanationAura;
    }
  | {
      readonly kind: "spellArea";
      readonly origin: SpellEmanationAuraOriginRole;
      readonly unaffectedCreatureIds: readonly CombatantId[];
      /** The turn the spell was cast on. */
      readonly castOn: BattleTurnAnchor;
    };
/**
 * One Emanation a creature has, at its current size, with what its members
 * gain: a feature aura's own grants and those its augments add, or a spell's.
 */
export type BattleEmanationAuraOccurrence = {
  readonly originId: CombatantId;
  readonly auraRef: BattleProcedureExecutionRef;
  readonly source: BattleEmanationAuraSource;
  readonly radiusFeet: MovementFeet;
  readonly memberGrants: ReadonlyNonEmptyArray<BattleEmanationAuraMemberGrant>;
};
/**
 * The creature's Emanations: its feature auras, each at the largest size its
 * features give it, with the grants its augments add, then the Emanations of
 * the spells it cast that move with it.
 */
export declare function emanationAurasOf(
  creature: BattleCreatureState,
): readonly BattleEmanationAuraOccurrence[];
/** Every Emanation aura in the battle. */
export declare function battleEmanationAuras(
  state: EmanationAuraBattle,
): readonly BattleEmanationAuraOccurrence[];
/** The aura with this origin and procedure, if the battle has it. */
export declare function battleEmanationAura(
  state: EmanationAuraBattle,
  originId: CombatantId,
  auraRef: BattleProcedureExecutionRef,
): BattleEmanationAuraOccurrence | undefined;
/** The members the table last reported for an aura: none until it reports. */
export declare function reportedEmanationAuraMemberIds(
  state: EmanationAuraBattle,
  aura: Pick<BattleEmanationAuraOccurrence, "originId" | "auraRef">,
): readonly CombatantId[];
/**
 * Whether the aura gives its grants now: its origin is in the battle and, for
 * a feature aura, doesn't have the condition that makes it inactive. A spell's
 * Emanation lasts as long as the spell.
 */
export declare function emanationAuraIsActive(
  state: EmanationAuraBattle,
  aura: BattleEmanationAuraOccurrence,
): boolean;
export declare function sameEmanationAuraFeature(
  first: BattleEmanationAuraOccurrence,
  second: BattleEmanationAuraOccurrence,
): boolean;
/**
 * Whether the table may report the aura's origin among its members: only the
 * caster of a spell whose Emanation affects the creatures the caster chooses
 * (Holy Aura), who may choose itself.
 */
export declare function emanationAuraOriginReportable(
  aura: BattleEmanationAuraOccurrence,
): boolean;
/**
 * The auras the creature benefits from: each aura the table reports it in,
 * and its own feature aura unless the table reports it in another aura of
 * that feature, or the Emanation of its own spell that includes it. The
 * table lists a creature in only the aura it chose (ASSUMPTIONS A97).
 */
export declare function emanationAurasBenefiting(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): readonly BattleEmanationAuraOccurrence[];
/**
 * The conditions the creature is immune to because it benefits from an active
 * aura that grants Immunity to them (Aura of Courage: Frightened; Aura of
 * Devotion: Charmed). RAW: classes.md, Paladin, "Aura of Courage": "You and
 * your allies have Immunity to the Frightened condition while in your Aura of
 * Protection. If a Frightened ally enters the aura, that condition has no
 * effect on that ally while there."
 */
export declare function emanationAuraConditionImmunities(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): readonly Condition[];
/**
 * What each foot the creature moves costs, in feet of its movement, under the
 * active Emanations it is a member of that slow it: of the Emanations of one
 * spell only the most potent applies ("Combining Spell Effects"). A Speed
 * halved in the Emanation makes each foot moved while a member cost 2 feet,
 * so the movement it has left halves on entering and doubles on leaving
 * (ASSUMPTIONS A100).
 */
export declare function emanationAuraMovementCostMultiplier(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): number;
type SpellAuraGrant<Kind extends SpellEmanationAuraMemberGrant["kind"]> =
  Extract<
    BattleEmanationAuraMemberGrant,
    {
      readonly kind: Kind;
    }
  >;
/** A spell aura's grant of one kind, with the aura that gives it. */
export type SpellAuraGrantOccurrence<
  Kind extends SpellEmanationAuraMemberGrant["kind"],
> = {
  readonly aura: BattleEmanationAuraOccurrence;
  /** The spell's Emanation the grant comes from. */
  readonly source: Extract<
    BattleEmanationAuraSource,
    {
      readonly kind: "spellArea";
    }
  >;
  readonly grant: SpellAuraGrant<Kind>;
};
/**
 * The extra damage the attacker's spells add to its hit on the creature: each
 * active Emanation of a spell the attacker cast that the creature benefits
 * from and that makes its caster's hits on its members deal more, with that
 * aura. RAW: spells.md, "Conjure Minor Elementals": "any attack you make
 * deals an extra 2d8 damage when you hit a creature in the Emanation".
 */
export declare function emanationAuraOriginAttackHitDamage(
  state: EmanationAuraBattle,
  attackerId: CombatantId,
  creatureId: CombatantId,
): readonly SpellAuraGrantOccurrence<"originAttackHitDamage">[];
/**
 * Whether an active spell aura the creature benefits from gives it Resistance
 * to the damage type. RAW: spells.md, "Aura of Life": "While in the aura, you
 * and your allies have Resistance to Necrotic damage".
 */
export declare function emanationAuraResistsDamageType(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  damageType: DamageType,
): boolean;
/**
 * Whether an active spell aura the creature benefits from gives it Advantage
 * on saving throws. RAW: spells.md, "Holy Aura": "While in the aura,
 * creatures of your choice have Advantage on all saving throws".
 */
export declare function emanationAuraGrantsSavingThrowAdvantage(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): boolean;
/**
 * Whether an attack roll by the attacker against the creature has
 * Disadvantage from an active spell aura the creature benefits from: only an
 * attacker that isn't a member of that same aura, which the caster didn't
 * choose, has it (ASSUMPTIONS A101). RAW: spells.md, "Holy Aura": "creatures
 * of your choice have Advantage on all saving throws, and other creatures
 * have Disadvantage on attack rolls against them."
 */
export declare function emanationAuraImposesAttackRollDisadvantage(
  state: EmanationAuraBattle,
  targetId: CombatantId,
  attackerId: CombatantId,
): boolean;
/** A spell aura's saving throw for an attacker that hits a member, with its aura. */
export type EmanationAuraMeleeHitAttackerSave =
  SpellAuraGrantOccurrence<"meleeHitAttackerSave">;
/**
 * The saving throws an attacker of a creature type the grant names makes
 * after hitting the creature with a melee attack roll, from the active spell
 * auras the creature benefits from: of the castings of one spell only one
 * applies ("Combining Spell Effects"). RAW: spells.md, "Holy Aura": "when a
 * Fiend or an Undead hits an affected creature with a melee attack roll, the
 * attacker must succeed on a Constitution saving throw or have the Blinded
 * condition until the end of its next turn."
 */
export declare function emanationAuraMeleeHitAttackerSaves(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
  attackerCreatureType: CreatureType,
): readonly EmanationAuraMeleeHitAttackerSave[];
/**
 * The Hit Points an ally with 0 Hit Points regains as it starts its turn in
 * the active spell auras it benefits from, none when it is in none: of the
 * castings of one spell only the most potent applies ("Combining Spell
 * Effects"). The aura's own caster is no ally of itself. RAW: spells.md,
 * "Aura of Life": "If an ally with 0 Hit Points starts its turn in the aura,
 * that ally regains 1 Hit Point."
 */
export declare function emanationAuraZeroHitPointTurnStartHitPoints(
  state: EmanationAuraBattle,
  creatureId: CombatantId,
): number;
export {};
