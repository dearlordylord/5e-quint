// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-conjure-minor-elementals-emanation-aura
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.EMANATION_AURA_MEMBER_GRANTS
//
// The extra damage a spell's Emanation adds to its caster's hit on a creature
// the table reports in it, of the damage type the caster picks for the
// attack.
//
// RAW anchors:
//   - .references/srd-5.2.1/spells.md "Conjure Minor Elementals": "any
//     attack you make deals an extra 2d8 damage when you hit a creature in
//     the Emanation. This damage is Acid, Cold, Fire, or Lightning (your
//     choice when you make the attack)."
//
// The caster picks the type at the hit, before the damage roll: the choice
// changes nothing about the attack roll, so picking it then reads the same as
// picking it as the attack is made.
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";

import { Match } from "effect";

import type {
  BattleDamageTypeChoiceHole,
  BattleFill,
  BattleHoleId,
  BattleResolutionResult,
  BattleState,
  SpellEmanationTargetDamageRider,
  SpellTargetDamageRider,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  emanationAuraOriginAttackHitDamage,
  type SpellAuraGrantOccurrence,
} from "./emanation-aura-membership.ts";
import { activeMarkedDamageRiders } from "./damage-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult } from "./result-helpers.ts";
import { spellCurseDamageRiders } from "./spell-curse-damage.ts";

/** The extra damage the hit gets, or the damage types the caster must pick first. */
export type SpellEmanationTargetDamageDecision =
  | {
      readonly tag: "riders";
      readonly riders: readonly SpellEmanationTargetDamageRider[];
    }
  | {
      readonly tag: "decisionRequired";
      readonly holes: ReadonlyNonEmptyArray<BattleDamageTypeChoiceHole>;
    }
  | { readonly tag: "invalid"; readonly message: string };

/** No extra damage: a miss, or a hit on no creature in such an Emanation. */
export const NO_SPELL_EMANATION_TARGET_DAMAGE: SpellEmanationTargetDamageDecision =
  { tag: "riders", riders: [] };

/** The key of the one attack an act makes. */
export const SINGLE_ATTACK_KEY = "attack";

type OriginAttackHitDamage = SpellAuraGrantOccurrence<"originAttackHitDamage">;

const SPELL_EMANATION_TARGET_DAMAGE_TYPE_HOLE_PREFIX =
  "battle:spell-emanation:attack-damage-type:";

// One hole per aura and attack: `attackKey` tells apart the attacks one act
// makes, such as a spell's rays.
function spellEmanationTargetDamageTypeProtocolId(
  occurrence: OriginAttackHitDamage,
  targetId: CombatantId,
  attackKey: string,
): string {
  return `${SPELL_EMANATION_TARGET_DAMAGE_TYPE_HOLE_PREFIX}${occurrence.aura.auraRef}:${targetId}:${attackKey}`;
}

function spellEmanationTargetDamageTypeHole(
  occurrence: OriginAttackHitDamage,
  targetId: CombatantId,
  attackKey: string,
): BattleDamageTypeChoiceHole {
  const protocolId = spellEmanationTargetDamageTypeProtocolId(
    occurrence,
    targetId,
    attackKey,
  );
  return {
    kind: "damageTypeChoice",
    holeId: holeId(protocolId),
    holeInstanceKey: holeInstanceKey(protocolId),
    label: "Emanation attack damage type",
    sourceProcedureRef: occurrence.aura.auraRef,
    choices: occurrence.grant.damage.damageTypeChoices,
  };
}

type SpellEmanationTargetDamagePick =
  | { readonly tag: "picked"; readonly rider: SpellEmanationTargetDamageRider }
  | { readonly tag: "open"; readonly hole: BattleDamageTypeChoiceHole }
  | { readonly tag: "invalid"; readonly message: string };

function spellEmanationTargetDamagePick(
  occurrence: OriginAttackHitDamage,
  input: SpellEmanationTargetDamageInput,
): SpellEmanationTargetDamagePick {
  const hole = spellEmanationTargetDamageTypeHole(
    occurrence,
    input.targetId,
    input.attackKey,
  );
  const [fill, ...duplicates] = input.fills.filter(
    (candidate) =>
      candidate.kind === "damageTypeChoice" && candidate.holeId === hole.holeId,
  );
  if (fill?.kind !== "damageTypeChoice") return { tag: "open", hole };
  if (duplicates.length > 0) {
    return {
      tag: "invalid",
      message: "The Emanation's damage type was filled twice.",
    };
  }
  if (!hole.choices.includes(fill.value)) {
    return {
      tag: "invalid",
      message: `The Emanation's extra damage can't be ${fill.value}.`,
    };
  }
  return {
    tag: "picked",
    rider: {
      kind: "spellEmanationTargetDamageRider",
      sourceProcedureRef: occurrence.aura.auraRef,
      sourceCombatantId: occurrence.aura.originId,
      castOn: occurrence.source.castOn,
      targetCombatantId: input.targetId,
      damage: { expr: occurrence.grant.damage.expr, damageType: fill.value },
    },
  };
}

type SpellEmanationTargetDamageInput = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly fills: readonly BattleFill[];
  readonly attackKey: string;
};

/**
 * The extra damage the attacker's spell Emanations add to its hit on the
 * target, once the caster picks each one's damage type: until then, the
 * holes for the picks.
 */
export function spellEmanationTargetDamageRiders(
  input: SpellEmanationTargetDamageInput,
): SpellEmanationTargetDamageDecision {
  const picks = emanationAuraOriginAttackHitDamage(
    input.state,
    input.attackerId,
    input.targetId,
  ).map((occurrence) => spellEmanationTargetDamagePick(occurrence, input));
  if (picks.length === 0) return NO_SPELL_EMANATION_TARGET_DAMAGE;
  const invalid = picks.find((pick) => pick.tag === "invalid");
  if (invalid?.tag === "invalid") return invalid;
  const [firstHole, ...otherHoles] = picks.flatMap((pick) =>
    pick.tag === "open" ? [pick.hole] : [],
  );
  if (firstHole !== undefined) {
    return { tag: "decisionRequired", holes: [firstHole, ...otherHoles] };
  }
  return {
    tag: "riders",
    riders: picks.flatMap((pick) =>
      pick.tag === "picked" ? [pick.rider] : [],
    ),
  };
}

/** Whether the fill picks an Emanation's extra damage type. */
export function isSpellEmanationTargetDamageTypeHoleId(
  id: BattleHoleId,
): boolean {
  return id.startsWith(SPELL_EMANATION_TARGET_DAMAGE_TYPE_HOLE_PREFIX);
}

/**
 * The attacker's spells' extra damage on its hit on the target: the marks it
 * put on the target (Hunter's Mark), its Emanations the target is in, once the
 * attacker picks each Emanation's damage type, and its curses on the target
 * (Bestow Curse); or the picks it must make first. A miss gets none.
 */
export type SpellTargetDamageDecision =
  | {
      readonly tag: "riders";
      readonly riders: readonly SpellTargetDamageRider[];
    }
  | Exclude<SpellEmanationTargetDamageDecision, { readonly tag: "riders" }>;

export function spellTargetDamageDecision(
  input: SpellEmanationTargetDamageInput & { readonly hit: boolean },
): SpellTargetDamageDecision {
  if (!input.hit) return { tag: "riders", riders: [] };
  const emanation = spellEmanationTargetDamageRiders(input);
  if (emanation.tag !== "riders") return emanation;
  return {
    tag: "riders",
    riders: spellDamageRidersOnHit(
      input.state,
      input.attackerId,
      input.targetId,
      emanation.riders,
    ),
  };
}

/** A mark adds damage on a hit. Curses are rolled last and require damage dealt. */
export function spellDamageRidersOnHit(
  state: BattleState,
  attackerId: CombatantId,
  targetId: CombatantId,
  emanationRiders: readonly SpellEmanationTargetDamageRider[] = [],
): readonly SpellTargetDamageRider[] {
  return [
    ...activeMarkedDamageRiders(state.combatants.get(attackerId), targetId),
    ...emanationRiders,
    ...spellCurseDamageRiders(state, attackerId, targetId),
  ];
}

/** The spells' extra damage on a spell attack's hit, or the result asking for picks first. */
export type SpellHitTargetDamage =
  | {
      readonly tag: "riders";
      readonly riders: readonly SpellTargetDamageRider[];
    }
  | {
      readonly tag: "result";
      readonly result: Exclude<
        BattleResolutionResult,
        { readonly tag: "resolved" }
      >;
    };

/**
 * spellTargetDamageDecision for a spell attack: the picks it asks become a
 * result for the spell's subject. A miss that damages the creature anyway
 * (Acid Arrow, Potent Cantrip) is still the spell's damage, so its curse
 * applies; a miss without damage asks for no damage roll.
 */
export function spellHitTargetDamageRiders(input: {
  readonly resolution: {
    readonly state: BattleState;
    readonly fills: readonly BattleFill[];
    readonly subject: BattleSubject;
  };
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly hit: boolean;
  readonly attackKey: string;
}): SpellHitTargetDamage {
  if (!input.hit) {
    return {
      tag: "riders",
      riders: spellCurseDamageRiders(
        input.state,
        input.attackerId,
        input.targetId,
      ),
    };
  }
  const decision = spellTargetDamageDecision({
    ...input,
    fills: input.resolution.fills,
  });
  return Match.value(decision).pipe(
    Match.discriminatorsExhaustive("tag")({
      riders: (riders): SpellHitTargetDamage => riders,
      decisionRequired: ({ holes }): SpellHitTargetDamage => ({
        tag: "result",
        result: needsHolesResult(input.state, input.resolution.subject, holes),
      }),
      invalid: ({ message }): SpellHitTargetDamage => ({
        tag: "result",
        result: invalidResult(input.resolution.state, "invalidFill", message),
      }),
    }),
  );
}

/**
 * The fills other than the picks of Emanations' extra damage types, which
 * each hit reads from the fills itself.
 */
export function withoutSpellEmanationTargetDamageTypeFills<
  Fill extends BattleFill,
>(fills: readonly Fill[]): readonly Fill[] {
  return fills.filter(
    (fill) =>
      fill.kind !== "damageTypeChoice" ||
      !isSpellEmanationTargetDamageTypeHoleId(fill.holeId),
  );
}
