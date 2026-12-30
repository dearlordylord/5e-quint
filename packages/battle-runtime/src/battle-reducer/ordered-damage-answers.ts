// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.MARKED_SECONDARY_DAMAGE BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.marked-secondary-damage magic-item.worn-thrown-detonation
// The questions one creature's damage still asks before it is dealt, each read
// in turn from the answers given so far. `damage-lifecycle-answers.ts` finds
// the answers to the only damage a subject deals by their own Holes instead.
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleFill,
  BattleHoleId,
  BattleOrdinaryHole,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  damageDispositionFillsValidation,
  zeroHitPointReplacementDispositionHole,
} from "./attack-damage-apply.ts";
import {
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowHoles,
  damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles,
  resolveSaveGatedConditionDamageRepeatSave,
  type BattleHitPointDamageApplication,
} from "./damage-apply.ts";
import {
  damageRollAdjustmentRefusal,
  type DamageRollAdjustmentInvalid,
} from "./damage-helpers.ts";
import { saveGatedConditionDamageOccurrenceKeyForHoleTarget } from "./staged-condition-repeat-save.ts";

type InvalidDamageAnswer = {
  readonly tag: "invalid";
  readonly message: string;
};

export type PendingDamageAnswer =
  | InvalidDamageAnswer
  | {
      readonly tag: "needsHoles";
      readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
    };

/**
 * Answers in the order their holes come up. Each hole is emitted under its
 * damage occurrence, so two occurrences can ask the same creature for the same
 * save.
 */
export class OrderedDamageAnswers {
  #index = 0;
  readonly #holePrefix: string;
  readonly #fills: readonly BattleFill[];
  constructor(holePrefix: string, fills: readonly BattleFill[]) {
    this.#holePrefix = holePrefix;
    this.#fills = fills;
  }

  read(
    occurrenceId: BattleHoleId,
    hole: BattleOrdinaryHole,
  ):
    | { readonly tag: "answered"; readonly fill: BattleFill }
    | PendingDamageAnswer {
    const scope =
      this.#holePrefix + JSON.stringify([occurrenceId, hole.holeInstanceKey]);
    const emitted = {
      ...hole,
      holeId: holeId(scope),
      holeInstanceKey: holeInstanceKey(scope),
    };
    const answer = this.#fills[this.#index];
    if (answer === undefined) return { tag: "needsHoles", holes: [emitted] };
    if (answer.kind !== hole.kind || answer.holeId !== emitted.holeId)
      return invalidDamageAnswer();
    this.#index++;
    return { tag: "answered", fill: { ...answer, holeId: hole.holeId } };
  }

  get complete(): boolean {
    return this.#index === this.#fills.length;
  }
}

/** One occurrence of damage to one creature, and the answers it reads. */
export type DamageOccurrence = {
  readonly answers: OrderedDamageAnswers;
  readonly occurrenceId: BattleHoleId;
  readonly damageSourceId: CombatantId;
};

type OccurrenceDamage = Pick<
  BattleHitPointDamageApplication,
  "state" | "target" | "damageAmount" | "damageTypes"
>;

/** What the answers make the damage do besides reducing Hit Points. */
type DamageConsequences = Pick<
  BattleHitPointDamageApplication,
  | "concentrationSavingThrow"
  | "damageDisposition"
  | "linkedDefenseResistanceDamageShareConcentrationSavingThrows"
  | "saveGatedConditionDamageRepeatSave"
>;

/** The saves and choices that an amount of damage to one creature asks for. */
export function readDamageConsequences(
  occurrence: DamageOccurrence,
  damage: OccurrenceDamage,
):
  | PendingDamageAnswer
  | { readonly tag: "ok"; readonly consequences: DamageConsequences } {
  const repeat = readDamageRepeatSaves(occurrence, damage);
  if (repeat.tag !== "ok") return repeat;
  const concentration = readDamageConcentration(occurrence, damage);
  if (concentration.tag !== "ok") return concentration;
  const disposition = readDamageDisposition(occurrence, damage);
  if (disposition.tag !== "ok") return disposition;
  const { concentrationFills } = concentration;
  const direct = concentrationSavingThrowHole(
    damage.state,
    damage.target,
    damage.damageAmount,
  );
  return {
    tag: "ok",
    consequences: {
      saveGatedConditionDamageRepeatSave: repeat.context,
      concentrationSavingThrow: concentrationFills.find(
        (fill) => fill.holeId === direct?.holeId,
      ),
      linkedDefenseResistanceDamageShareConcentrationSavingThrows:
        concentrationFills,
      damageDisposition: disposition.damageDisposition,
    },
  };
}

function readDamageRepeatSaves(
  { answers, occurrenceId }: DamageOccurrence,
  damage: OccurrenceDamage,
) {
  const damageOccurrenceKey =
    saveGatedConditionDamageOccurrenceKeyForHoleTarget({
      holeId: occurrenceId,
      targetId: damage.target.combatantId,
    });
  const repeatFills: Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[] = [];
  for (const hole of damageLifecycleSaveGatedConditionWithRepeatDamageRepeatSaveHoles(
    { ...damage, damageOccurrenceKey },
  )) {
    const answer = answers.read(occurrenceId, hole);
    if (answer.tag !== "answered") return answer;
    if (answer.fill.kind !== "savingThrowOutcome") return invalidDamageAnswer();
    repeatFills.push(answer.fill);
  }
  const repeat = resolveSaveGatedConditionDamageRepeatSave({
    ...damage,
    damageOccurrenceKey,
    fills: repeatFills,
  });
  if (repeat.tag !== "ok")
    return repeat.tag === "invalid" ? repeat : invalidDamageAnswer();
  return repeat;
}

function readDamageConcentration(
  { answers, occurrenceId }: DamageOccurrence,
  damage: OccurrenceDamage,
) {
  const concentrationFills: Extract<
    BattleFill,
    { readonly kind: "concentrationSavingThrow" }
  >[] = [];
  for (const hole of damageLifecycleConcentrationSavingThrowHoles(damage)) {
    const answer = answers.read(occurrenceId, hole);
    if (answer.tag !== "answered") return answer;
    if (answer.fill.kind !== "concentrationSavingThrow")
      return invalidDamageAnswer();
    concentrationFills.push(answer.fill);
  }
  return { tag: "ok", concentrationFills } as const;
}

function readDamageDisposition(
  { answers, occurrenceId, damageSourceId }: DamageOccurrence,
  damage: OccurrenceDamage,
):
  | PendingDamageAnswer
  | ({ readonly tag: "ok" } & Pick<DamageConsequences, "damageDisposition">) {
  const dispositionHole = zeroHitPointReplacementDispositionHole({
    ...damage,
    damageSourceId,
  });
  if (dispositionHole === null)
    return { tag: "ok", damageDisposition: undefined };
  const answer = answers.read(occurrenceId, dispositionHole);
  if (answer.tag !== "answered") return answer;
  return answer.fill.kind !== "attackDamageDisposition" ||
    damageDispositionFillsValidation({
      holes: [dispositionHole],
      fills: [answer.fill],
    }) !== null
    ? invalidDamageAnswer()
    : { tag: "ok", damageDisposition: answer.fill.value };
}

/**
 * Resolves again with one more answer each time `resolve` needs one, until it
 * settles or an answer is missing.
 */
export function readUntilSettled<Settled extends { readonly tag: "ok" }>(
  { answers, occurrenceId }: DamageOccurrence,
  resolve: (fills: readonly BattleFill[]) => Settled | PendingDamageAnswer,
): Settled | PendingDamageAnswer {
  const fills: BattleFill[] = [];
  for (;;) {
    const resolved = resolve(fills);
    if (resolved.tag !== "needsHoles") return resolved;
    const answer = answers.read(occurrenceId, resolved.holes[0]);
    if (answer.tag !== "answered") return answer;
    fills.push(answer.fill);
  }
}

/** A die that changes the damage, asked for only when there is one. */
export function readDamageRollAdjustment<T extends { readonly tag: "ok" }>(
  { answers, occurrenceId }: DamageOccurrence,
  resolve: (roll?: Extract<BattleFill, { readonly kind: "rolledDice" }>) =>
    | T
    | DamageRollAdjustmentInvalid
    | {
        readonly tag: "needsHoles";
        readonly holes: readonly [BattleOrdinaryHole, ...BattleOrdinaryHole[]];
      },
): T | PendingDamageAnswer {
  const first = resolve();
  if (first.tag === "ok") return first;
  if (first.tag === "invalid") return refusedRollAdjustment(first);
  const answer = answers.read(occurrenceId, first.holes[0]);
  if (answer.tag !== "answered") return answer;
  if (answer.fill.kind !== "rolledDice") return invalidDamageAnswer();
  const resolved = resolve(answer.fill);
  return resolved.tag === "ok" ? resolved : refusedRollAdjustment(resolved);
}

/** Says what is wrong with the dice, if that is why the roll was refused. */
function refusedRollAdjustment(
  issue: Parameters<typeof damageRollAdjustmentRefusal>[0],
): InvalidDamageAnswer {
  const { tag, message } = invalidDamageAnswer();
  return { tag, message: damageRollAdjustmentRefusal(issue, message) };
}

export function invalidDamageAnswer(): InvalidDamageAnswer {
  return {
    tag: "invalid",
    message: "The answer does not settle the offered damage lifecycle.",
  };
}
