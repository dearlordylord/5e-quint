// What one damage roll of a casting does to several creatures.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.LINKED_EFFECT_DAMAGE_SHARING
import type { DamageType } from "@dnd/surface/surface/types";

import type {
  BattleDamageResult,
  BattleHoleId,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { HitPointMaximumDecrease } from "../procedure-execution/spell-execution-vocabulary.ts";
import type { BattleHitPointDamageApplication } from "./damage-apply.ts";
import {
  applySpellDamageReductionFromRolls,
  damageByTypeWithCurseDamage,
  damageRollAdjustmentRefusal,
  damageTakenByTarget,
} from "./damage-helpers.ts";
import {
  damageApplicationAnswers,
  fillsAnswerDistinctHoles,
  type DamageQuestionKeys,
} from "./damage-lifecycle-answers.ts";
import {
  resolveDamageRelationshipSequence,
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

type SpellDamageToSeveralCreatures = {
  /** The battle that the first of them is damaged in. */
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly damageRollHoleId: BattleHoleId;
  /** In the order the table lists them. */
  readonly creatures: readonly SpellDamageToCreature[];
  readonly curseDamage: readonly SpellCurseDamage[];
  readonly fillSet: Extract<SpellFillSet, { readonly tag: "ok" }>;
  /** A casting with two damage rolls tells their questions apart. */
  readonly questionKeys?: (targetId: CombatantId) => DamageQuestionKeys;
};

/**
 * Damages each creature in turn, on what the damage before it left, and asks
 * what that damage asks. The roll is one for all, but the first damage can end
 * what protects the next creature, such as a Warding Bond, and a creature's own
 * damage and what it shares can drop it to 0 Hit Points only together.
 */
export function dealSpellDamageToSeveralCreatures(
  input: SpellDamageToSeveralCreatures,
):
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly damageResults: readonly BattleDamageResult[];
    }
  | UnansweredDamage {
  const { damageRollHoleId, creatures, fillSet } = input;
  const askedHoleIds: BattleHoleId[] = [];
  const dealt = resolveDamageRelationshipSequence({
    state: input.state,
    items: creatures,
    application: (state, creature) => {
      const asked = spellDamageToCreature(input, state, creature);
      if (asked === undefined || asked.tag !== "ok") return asked;
      askedHoleIds.push(...asked.holeIds);
      return asked.application;
    },
    damageEventHoleId: damageRollHoleId,
    fills: fillSet.damageRelationshipDecisions.fillsForEvent(damageRollHoleId),
    scope: {
      kind: "targets",
      targetIds: creatures.map(({ targetId }) => targetId),
    },
  });
  if (dealt.tag !== "ok") return dealt;
  return fillsAnswerDistinctHoles(
    [...fillSet.spellDamageReductionRolls, ...damageLifecycleFills(fillSet)],
    askedHoleIds,
  )
    ? dealt
    : {
        tag: "invalid",
        message:
          "Each answer to spell damage must match a question that the damage asks.",
      };
}

function damageLifecycleFills(
  fillSet: SpellDamageToSeveralCreatures["fillSet"],
) {
  return [
    ...fillSet.saveGatedConditionWithRepeatDamageRepeatSaves,
    ...fillSet.concentrationSavingThrows,
    ...fillSet.damageDispositions,
  ];
}

/** The damage that one creature takes now, with what it answers. */
function spellDamageToCreature(
  input: SpellDamageToSeveralCreatures,
  state: BattleState,
  { targetId, damageByType, hitPointMaximumDecrease }: SpellDamageToCreature,
):
  | {
      readonly tag: "ok";
      readonly application: BattleHitPointDamageApplication;
      readonly holeIds: readonly BattleHoleId[];
    }
  | UnansweredDamage
  | undefined {
  const { casterId, fillSet } = input;
  const target = state.combatants.get(targetId);
  /* v8 ignore start -- @preserve -- The table lists creatures of this battle, and one that drops leaves it only when the step is complete. */
  if (target === undefined) return undefined;
  /* v8 ignore stop -- @preserve */
  const { roll, result: reduced } = applySpellDamageReductionFromRolls(
    target,
    damageByTypeWithCurseDamage(
      state,
      damageByType,
      spellCurseDamageTo(input.curseDamage, targetId),
    ),
    fillSet.spellDamageReductionRolls,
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
    damageSourceId: casterId,
    fills: damageLifecycleFills(fillSet),
    ...(input.questionKeys?.(targetId) ?? {
      damageOccurrenceKey: saveGatedConditionDamageOccurrenceKeyForHoleTarget({
        holeId: input.damageRollHoleId,
        targetId,
      }),
    }),
  });
  if (asked.tag !== "ok") return asked;
  return {
    tag: "ok",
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
        damageSourceId: casterId,
        spatialFacts: fillSet.targetSpatialFacts,
        hitPointMaximumDecrease,
      },
    ),
    holeIds: [...(roll === undefined ? [] : [roll.holeId]), ...asked.holeIds],
  };
}
