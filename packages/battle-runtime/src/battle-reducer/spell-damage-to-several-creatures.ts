// What one damage roll of a casting does to several creatures.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
import type { DamageType } from "@dnd/surface/surface/types";

import type {
  BattleDamageResult,
  BattleFill,
  BattleHoleId,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { HitPointMaximumDecrease } from "../procedure-execution/spell-execution-vocabulary.ts";
import {
  dealDamageEvent,
  type DamageEvent,
  type DealtDamage,
} from "./damage-event.ts";
import {
  applySpellDamageReductionFromRolls,
  damageByTypeWithCurseDamage,
  damageRollAdjustmentRefusal,
  damageTakenByTarget,
} from "./damage-helpers.ts";
import {
  damageApplicationAnswers,
  fillsOfKind,
  type DamageQuestionKeys,
} from "./damage-lifecycle-answers.ts";
import {
  resolveDamageRelationshipApplication,
  type UnansweredDamage,
} from "./damage-relationship-decisions.ts";
import {
  spellCurseDamageTo,
  type SpellCurseDamage,
} from "./spell-curse-damage.ts";
import { resolvedSpellDamageApplication } from "./spells-damage-fills.ts";
import type { SpellFillSet } from "./spells-resolve-fill-set.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";

/** What the roll deals to one creature, before what that creature resists. */
export type SpellDamageToCreature = {
  readonly targetId: CombatantId;
  readonly damageByType: ReadonlyMap<DamageType, number>;
  readonly hitPointMaximumDecrease?: HitPointMaximumDecrease | undefined;
};

type SpellDamageToSeveralCreatures = Pick<
  DamageEvent<SpellDamageToCreature, BattleDamageResult>,
  "state" | "damageRollHoleId" | "sourceProcedureRef" | "creatures"
> & {
  readonly casterId: CombatantId;
  readonly curseDamage: readonly SpellCurseDamage[];
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  /** A casting with two damage rolls tells their questions apart. */
  readonly questionKeys?: (targetId: CombatantId) => DamageQuestionKeys;
};

/** Gives one damage roll of a casting to the owner of damage events. */
export function dealSpellDamageToSeveralCreatures(
  input: SpellDamageToSeveralCreatures,
): ReturnType<
  typeof dealDamageEvent<SpellDamageToCreature, BattleDamageResult>
> {
  const { fillSet } = input;
  const { state, damageRollHoleId, sourceProcedureRef, creatures } = input;
  return dealDamageEvent({
    state,
    damageRollHoleId,
    sourceProcedureRef,
    creatures,
    fills: [
      ...fillSet.simultaneousDamageOrders,
      ...fillSet.spellDamageReductionRolls,
      ...fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
      ...fillSet.concentrationSavingThrows,
      ...fillSet.damageDispositions,
      ...fillSet.damageRelationshipDecisions.fillsForEvent(damageRollHoleId),
    ],
    damage: (battle, creature, fills) =>
      damageCreatureWithSpell(
        {
          damageRollHoleId,
          damageSourceId: input.casterId,
          curseDamage: input.curseDamage,
          spatialFacts: fillSet.targetSpatialFacts,
          targetIds: creatures.map(({ targetId }) => targetId),
          questionKeys: input.questionKeys,
        },
        battle,
        creature,
        fills,
      ),
  });
}

/** What the damage of one roll has in common for every creature that takes it. */
type SpellDamage = {
  readonly damageRollHoleId: BattleHoleId;
  /** The caster, or the creature that breathes the caster's spell. */
  readonly damageSourceId: CombatantId;
  readonly curseDamage: readonly SpellCurseDamage[];
  readonly spatialFacts: readonly BattleTargetSpatialFact[];
  readonly targetIds: readonly CombatantId[];
  readonly questionKeys?:
    | SpellDamageToSeveralCreatures["questionKeys"]
    | undefined;
};

/** The damage that one creature takes on this battle, with what it answers. */
export function damageCreatureWithSpell(
  spell: SpellDamage,
  state: BattleState,
  { targetId, damageByType, hitPointMaximumDecrease }: SpellDamageToCreature,
  fills: readonly BattleFill[],
): DealtDamage<BattleDamageResult> | UnansweredDamage {
  const { damageSourceId, damageRollHoleId } = spell;
  // The table lists creatures of this battle, and one that drops leaves it only
  // when the step is complete.
  const target = state.combatants.get(targetId)!;
  const { roll, result: reduced } = applySpellDamageReductionFromRolls(
    target,
    damageByTypeWithCurseDamage(
      state,
      damageByType,
      spellCurseDamageTo(spell.curseDamage, targetId),
    ),
    fillsOfKind(fills, "rolledDice"),
  );
  if (reduced.tag === "needsHoles") return reduced;
  /* v8 ignore start -- @preserve -- Malformed resolution input: the fill set accepts a reduction die only by the identity of its hole, and dice of the wrong size contradict that hole. */
  if (reduced.tag === "invalid")
    return {
      tag: "invalid",
      message: damageRollAdjustmentRefusal(
        reduced,
        "Spell damage reduction roll is only valid for an available target-side damage reduction.",
      ),
    };
  /* v8 ignore stop -- @preserve */
  const taken = damageTakenByTarget(
    state,
    reduced.target,
    reduced.damageByType,
  );
  const asked = damageApplicationAnswers({
    state,
    target: reduced.target,
    damageAmount: taken.damageAmount,
    damageSourceId,
    fills,
    ...(spell.questionKeys?.(targetId) ?? {
      damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
        holeId: damageRollHoleId,
        targetId,
      }),
    }),
  });
  if (asked.tag !== "ok") return asked;
  const applied = resolveDamageRelationshipApplication({
    application: resolvedSpellDamageApplication(
      state,
      {
        ...taken,
        targetId,
        spellDamageReductionConsumption: reduced.consumption,
      },
      false,
      {
        ...asked.answers,
        damageSourceId,
        spatialFacts: spell.spatialFacts,
        hitPointMaximumDecrease,
      },
    ),
    damageEventHoleId: damageRollHoleId,
    fills,
    scope: { kind: "targets", targetIds: spell.targetIds },
  });
  if (applied.tag !== "ok") return applied;
  return {
    tag: "ok",
    state: applied.state,
    result: applied.damageResult,
    holeIds: [
      ...(roll === undefined ? [] : [roll.holeId]),
      ...asked.holeIds,
      ...applied.consumedFills.map(({ holeId }) => holeId),
    ],
  };
}
