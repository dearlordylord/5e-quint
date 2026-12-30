// One damage to several creatures: all of it first, in the order of the damage,
// and then the Concentration saves it asks for (ASSUMPTIONS.md A229).
//
// RAW: .references/srd-5.2.1/rules-glossary.md, "Simultaneous Effects" and
// "Concentration": "Your Concentration ends if you have the Incapacitated
// condition or you die."
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleAttackDamageDisposition,
  BattleAttackDamageDispositionHole,
  BattleConcentrationSavingThrowHole,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageDispositionFillFor,
  damageDispositionFillsValidation,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import { concentrationSavingThrowFillThatStands } from "./d20-test-rolls-that-stand.ts";
import {
  breakBattleConcentration,
  concentrationSavingThrowModifiers,
  damageLifecycleConcentrationSavingThrowHoles,
  type BattleHitPointDamageApplication,
} from "./damage-apply.ts";
import {
  resolveDamageRelationshipSequence,
  type DamageRelationshipApplicationResolution,
} from "./damage-relationship-decisions.ts";

type FillOf<Kind extends BattleFill["kind"]> = Extract<
  BattleFill,
  { readonly kind: Kind }
>;
type ConcentrationSavingThrowFill = FillOf<"concentrationSavingThrow">;
type DispositionFill = FillOf<"attackDamageDisposition">;

type CreatureDamage = {
  readonly target: BattleCreatureState;
  readonly damageAmount: number;
};

type OrderedDamage<Damage extends CreatureDamage> = {
  readonly state: BattleState;
  readonly damages: readonly Damage[];
  readonly damageSourceId: CombatantId;
  /** The hole that tells this damage from any other: its roll's. */
  readonly damageEventHoleId: BattleHoleId;
  /** The damage as it is dealt, without the answers to the Concentration saves. */
  readonly application: (dealing: {
    readonly state: BattleState;
    readonly target: BattleCreatureState;
    readonly damage: Damage;
    readonly damageDisposition: BattleAttackDamageDisposition;
  }) => BattleHitPointDamageApplication;
  readonly dispositionFills: readonly DispositionFill[];
  readonly relationshipFills: readonly BattleFill[];
  readonly concentrationFills: readonly ConcentrationSavingThrowFill[];
};

type Pending =
  | Exclude<DamageRelationshipApplicationResolution, { readonly tag: "ok" }>
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleConcentrationSavingThrowHole>;
    };

/**
 * Deals the damage to one creature after another, with every question that
 * decides who drops to 0 Hit Points, asked on the state the damage before it
 * left. Then it takes the Concentration saves of the creatures that still
 * concentrate. No answer to a save changes a question about the damage.
 */
export function resolveOrderedDamage<Damage extends CreatureDamage>(
  input: OrderedDamage<Damage>,
): Pending | { readonly tag: "ok"; readonly state: BattleState } {
  const { damageSourceId, damageEventHoleId, dispositionFills } = input;
  const owedSaves: BattleConcentrationSavingThrowHole[] = [];
  const dispositionHoles: BattleAttackDamageDispositionHole[] = [];
  const dealt = resolveDamageRelationshipSequence({
    state: input.state,
    items: input.damages,
    application: (state, damage) => {
      const target = state.combatants.get(damage.target.combatantId);
      if (target === undefined) return undefined;
      const { damageAmount } = damage;
      owedSaves.push(
        ...damageLifecycleConcentrationSavingThrowHoles({
          state,
          target,
          damageAmount,
        }),
      );
      const deal = (damageDisposition: BattleAttackDamageDisposition) =>
        input.application({ state, target, damage, damageDisposition });
      const hole = zeroHitPointReplacementDispositionHole({
        state,
        damageSourceId,
        target,
        damageAmount,
      });
      if (hole === null) return deal({ kind: "ordinaryDamage" });
      dispositionHoles.push(hole);
      const fill = damageDispositionFillFor(dispositionFills, hole);
      return fill === undefined
        ? { tag: "needsHoles", holes: [hole] }
        : deal(fill.value);
    },
    damageEventHoleId,
    fills: input.relationshipFills,
    scope: {
      kind: "targets",
      targetIds: input.damages.map(({ target }) => target.combatantId),
    },
  });
  if (dealt.tag !== "ok") return dealt;
  const message = damageDispositionFillsValidation({
    holes: dispositionHoles,
    fills: dispositionFills,
  });
  return message === null
    ? concentrationAfterSaves(dealt.state, owedSaves, input.concentrationFills)
    : { tag: "invalid", message };
}

/**
 * Takes the saves in order. A failed save ends Concentration, and what ends
 * with it, before the later saves. A save waits while an earlier save without
 * an answer could change it.
 */
function concentrationAfterSaves(
  damaged: BattleState,
  owedSaves: readonly BattleConcentrationSavingThrowHole[],
  fills: readonly ConcentrationSavingThrowFill[],
): ReturnType<typeof resolveOrderedDamage> {
  let state = damaged;
  const unanswered: CombatantId[] = [];
  const asked: BattleConcentrationSavingThrowHole[] = [];
  const answered = new Set<BattleHoleId>();
  for (const owed of owedSaves) {
    const save = saveIn(state, owed);
    if (save === undefined) continue;
    const fill = fills.find(({ holeId }) => holeId === save.holeId);
    if (fill === undefined) {
      // Ending Concentration only takes effects away, so a save that is the
      // same after every earlier open save fails is the same after some do.
      const last = saveIn(
        unanswered.reduce(breakBattleConcentration, state),
        owed,
      );
      if (sameModifiers(save, last)) asked.push(save);
      unanswered.push(save.combatantId);
      continue;
    }
    answered.add(fill.holeId);
    if (!concentrationSavingThrowFillThatStands(fill).value.succeeded)
      state = breakBattleConcentration(state, save.combatantId);
  }
  if (isReadonlyArrayNonEmpty(asked))
    return { tag: "needsHoles", holes: asked };
  return fills.every(({ holeId }) => answered.has(holeId))
    ? { tag: "ok", state }
    : {
        tag: "invalid",
        message:
          "Concentration Saving Throw fill is only valid for a concentrating damaged target.",
      };
}

/** The save as this state modifies it, if the creature still concentrates. */
function saveIn(
  state: BattleState,
  owed: BattleConcentrationSavingThrowHole,
): BattleConcentrationSavingThrowHole | undefined {
  const { rollMode: _rollMode, ...save } = owed;
  const creature = state.combatants.get(owed.combatantId);
  return creature === undefined || creature.concentration === null
    ? undefined
    : {
        ...save,
        ...concentrationSavingThrowModifiers(
          state,
          creature,
          creature.concentration,
        ),
      };
}

function sameModifiers(
  save: BattleConcentrationSavingThrowHole,
  other: BattleConcentrationSavingThrowHole | undefined,
): boolean {
  return (
    other !== undefined &&
    save.rollMode === other.rollMode &&
    JSON.stringify(save.targetBonuses) === JSON.stringify(other.targetBonuses)
  );
}
