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
  BattleConcentrationSavingThrowHole,
  BattleCreatureState,
  BattleFill,
  BattleHoleId,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageDispositionFillFor,
  damageDispositionHoleIdForTarget,
  damageDispositionFillsValidation,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import { concentrationSavingThrowFillThatStands } from "./d20-test-rolls-that-stand.ts";
import {
  breakBattleConcentration,
  concentrationSavingThrowModifiers,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
  fillsMatchingHoleIds,
  type SaveGatedConditionDamageRepeatSaveContext,
  type BattleHitPointDamageApplication,
} from "./damage-apply.ts";
import {
  resolveDamageRelationshipSequence,
  unreadDamageRelationshipFills,
  type DamageRelationshipApplicationResolution,
} from "./damage-relationship-decisions.ts";
import {
  checkSaveGatedConditionWithRepeatDamageRepeatSaveFills,
  saveGatedConditionDamageOccurrenceKeyForHoleTarget,
} from "./staged-condition-repeat-save.ts";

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
    readonly saveGatedConditionDamageRepeatSave: SaveGatedConditionDamageRepeatSaveContext;
  }) => BattleHitPointDamageApplication;
  readonly repeatSaveFills: readonly FillOf<"savingThrowOutcome">[];
  readonly dispositionFills: readonly DispositionFill[];
  readonly relationshipFills: readonly BattleFill[];
  readonly concentrationFills: readonly ConcentrationSavingThrowFill[];
};

type Pending =
  | Exclude<DamageRelationshipApplicationResolution, { readonly tag: "ok" }>
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<
        | BattleConcentrationSavingThrowHole
        | ReturnType<
            typeof damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles
          >[number]
      >;
    };

/**
 * Asks the repeat saves against conditions first. Then it deals the damage to
 * one creature after another, with every question that decides who drops to 0
 * Hit Points, asked on the state the damage before it left. Last it takes the
 * Concentration saves of the creatures that still concentrate. No answer to a
 * save changes a question about the damage.
 *
 * Each answer is checked as it is read, and one that no question has asked for
 * yet is refused: kept, it would make every later answer wrong.
 */
export function resolveOrderedDamage<Damage extends CreatureDamage>(
  input: OrderedDamage<Damage>,
): Pending | { readonly tag: "ok"; readonly state: BattleState } {
  const { dispositionFills, relationshipFills, concentrationFills } = input;
  const repeatSaves = checkRepeatSaves(input);
  if (repeatSaves.tag !== "ok")
    return pendingUnlessAhead(repeatSaves, [
      ...dispositionFills,
      ...relationshipFills,
      ...concentrationFills,
    ]);
  const dealt = dealOrderedDamage(input);
  return dealt.tag === "ok"
    ? concentrationAfterSaves(dealt.state, dealt.owedSaves, concentrationFills)
    : pendingUnlessAhead(dealt.pending, [
        ...dealt.unread,
        ...concentrationFills,
      ]);
}

function pendingUnlessAhead(
  pending: Pending,
  ahead: readonly BattleFill[],
): Pending {
  return pending.tag === "needsHoles" && ahead.length > 0
    ? {
        tag: "invalid",
        message:
          "No open question asks for one of these answers. Answer the current question.",
      }
    : pending;
}

const repeatSaveKey = (
  {
    damageEventHoleId,
  }: Pick<OrderedDamage<CreatureDamage>, "damageEventHoleId">,
  { combatantId: targetId }: BattleCreatureState,
) =>
  saveGatedConditionDamageOccurrenceKeyForHoleTarget({
    holeId: damageEventHoleId,
    targetId,
  });

/** The repeat saves that the whole damage asks for, on the state before it. */
function checkRepeatSaves<Damage extends CreatureDamage>(
  input: OrderedDamage<Damage>,
): Pending | { readonly tag: "ok" } {
  const { state, repeatSaveFills: fills } = input;
  const holes = input.damages.flatMap(({ target, damageAmount }) =>
    damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
      state,
      target,
      damageAmount,
      damageOccurrenceKey: repeatSaveKey(input, target),
    }),
  );
  return fillsMatchingHoleIds(fills, holes).length < fills.length
    ? {
        tag: "invalid",
        message:
          "damage-triggered repeat-save condition damage repeat save fill must match a requested damaged target.",
      }
    : checkSaveGatedConditionWithRepeatDamageRepeatSaveFills({ holes, fills });
}

type DealtDamage =
  | {
      readonly tag: "pending";
      readonly pending: Pending;
      /** The answers after the open question. */
      readonly unread: readonly BattleFill[];
    }
  | {
      readonly tag: "ok";
      readonly state: BattleState;
      readonly owedSaves: readonly BattleConcentrationSavingThrowHole[];
    };

function dealOrderedDamage<Damage extends CreatureDamage>(
  input: OrderedDamage<Damage>,
): DealtDamage {
  const { damageSourceId, damageEventHoleId } = input;
  const owedSaves: BattleConcentrationSavingThrowHole[] = [];
  const reached: CombatantId[] = [];
  const unreadDispositions = new Set(input.dispositionFills);
  const dealt = resolveDamageRelationshipSequence({
    state: input.state,
    items: input.damages,
    application: (state, damage) => {
      const target = state.combatants.get(damage.target.combatantId);
      if (target === undefined) return undefined;
      reached.push(target.combatantId);
      const { damageAmount } = damage;
      const taken = { state, target, damageAmount };
      owedSaves.push(...damageLifecycleConcentrationSavingThrowHoles(taken));
      const damageOccurrenceKey = repeatSaveKey(input, target);
      const deal = (damageDisposition: BattleAttackDamageDisposition) =>
        input.application({
          state,
          target,
          damage,
          damageDisposition,
          saveGatedConditionDamageRepeatSave: {
            kind: "repeatSave",
            occurrenceKey: damageOccurrenceKey,
            fills: fillsMatchingHoleIds(
              input.repeatSaveFills,
              damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles({
                ...taken,
                damageOccurrenceKey,
              }),
            ),
          },
        });
      const hole = zeroHitPointReplacementDispositionHole({
        ...taken,
        damageSourceId,
      });
      if (hole === null) return deal({ kind: "ordinaryDamage" });
      const fill = damageDispositionFillFor(input.dispositionFills, hole);
      if (fill === undefined) return { tag: "needsHoles", holes: [hole] };
      unreadDispositions.delete(fill);
      const message = damageDispositionFillsValidation({
        holes: [hole],
        fills: [fill],
      });
      return message === null ? deal(fill.value) : { tag: "invalid", message };
    },
    damageEventHoleId,
    fills: input.relationshipFills,
    scope: {
      kind: "targets",
      targetIds: input.damages.map(({ target }) => target.combatantId),
    },
  });
  if (dealt.tag === "ok")
    return unreadDispositions.size === 0
      ? { tag: "ok", state: dealt.state, owedSaves }
      : {
          tag: "pending",
          pending: {
            tag: "invalid",
            message:
              "Damage disposition is only valid when damage offers a disposition choice.",
          },
          unread: [],
        };
  return {
    tag: "pending",
    pending: dealt,
    unread: [
      ...unreadDispositions,
      ...unreadRelationshipFills(input, reached, dealt),
    ],
  };
}

function unreadRelationshipFills(
  {
    relationshipFills,
    damageEventHoleId,
  }: Pick<
    OrderedDamage<CreatureDamage>,
    "relationshipFills" | "damageEventHoleId"
  >,
  reached: readonly CombatantId[],
  pending: Exclude<
    DamageRelationshipApplicationResolution,
    { readonly tag: "ok" }
  >,
): readonly BattleFill[] {
  const openTargetId = reached.at(-1);
  if (pending.tag === "invalid" || openTargetId === undefined) return [];
  const [open] = pending.holes;
  const isOwnDrop =
    open.kind === "attackDamageDisposition" &&
    open.holeId === damageDispositionHoleIdForTarget(openTargetId);
  return unreadDamageRelationshipFills({
    fills: relationshipFills,
    damageEventHoleId,
    settledTargetIds: reached.slice(0, -1),
    openTargetId,
    openKind: isOwnDrop ? null : open.kind,
  });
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
  const unread = new Set(fills);
  for (const owed of owedSaves) {
    const save = saveIn(state, owed);
    if (save === undefined) continue;
    const fill = fills.find(({ holeId }) => holeId === save.holeId);
    // Ending Concentration only takes effects away, so a save that is the same
    // after every earlier open save fails is the same after some do.
    const isOpen = sameModifiers(
      save,
      saveIn(unanswered.reduce(breakBattleConcentration, state), owed),
    );
    if (fill === undefined) {
      if (isOpen) asked.push(save);
      unanswered.push(save.combatantId);
      continue;
    }
    if (isOpen) unread.delete(fill);
    if (!concentrationSavingThrowFillThatStands(fill).value.succeeded)
      state = breakBattleConcentration(state, save.combatantId);
  }
  return openSavesOr({ tag: "ok", state }, asked, unread);
}

/** The saves still to ask, unless an answer was for none that was asked. */
function openSavesOr(
  settled: { readonly tag: "ok"; readonly state: BattleState },
  asked: readonly BattleConcentrationSavingThrowHole[],
  unread: ReadonlySet<ConcentrationSavingThrowFill>,
): ReturnType<typeof resolveOrderedDamage> {
  if (unread.size > 0)
    return {
      tag: "invalid",
      message:
        "Concentration Saving Throw fill is only valid for a concentrating damaged target.",
    };
  return isReadonlyArrayNonEmpty(asked)
    ? { tag: "needsHoles", holes: asked }
    : settled;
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
