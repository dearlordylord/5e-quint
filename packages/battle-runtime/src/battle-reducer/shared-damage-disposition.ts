// A creature that takes the same damage as another (Warding Bond, a Cloaker,
// an Animated Rug) has its own say in what a drop to 0 Hit Points does to it.
//
// RAW: .references/srd-5.2.1/character-origins.md, "Relentless Endurance":
// "When you are reduced to 0 Hit Points but not killed outright, you can drop
// to 1 Hit Point instead."
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { isReadonlyArrayNonEmpty } from "effect/Array";

import type {
  BattleAttackDamageDispositionHole,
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
import {
  creaturesTakingTheSameDamage,
  type SharedDamageDispositions,
} from "./damage-apply.ts";

type SharedDamage = {
  readonly state: BattleState;
  /** The creature the damage is dealt to. */
  readonly target: BattleCreatureState;
  /** What it takes, and so what each creature that shares it takes. */
  readonly damageAmount: number;
  /** The hole that tells this damage from any other, its roll's for example. */
  readonly damageEventHoleId: BattleHoleId;
};

type DispositionFill = Extract<
  BattleFill,
  { readonly kind: "attackDamageDisposition" }
>;

const HOLE_PREFIX = "battle:shared-damage-disposition:";

export function sharedDamageDispositionEventPrefix(
  damageEventHoleId: BattleHoleId,
): string {
  return `${HOLE_PREFIX}${JSON.stringify(damageEventHoleId)}:`;
}

export function sharedDamageDispositionTargetPrefix(
  damageEventHoleId: BattleHoleId,
  targetId: CombatantId,
): string {
  return `${sharedDamageDispositionEventPrefix(damageEventHoleId)}${JSON.stringify(targetId)}:`;
}

export function answersSharedDamageDisposition({
  holeId,
}: Pick<BattleFill, "holeId">): boolean {
  return String(holeId).startsWith(HOLE_PREFIX);
}

/** One question for each creature sharing the damage that has a choice. */
export function sharedDamageDispositionHoles({
  state,
  target,
  damageAmount,
  damageEventHoleId,
}: SharedDamage): readonly BattleAttackDamageDispositionHole[] {
  if (damageAmount <= 0) return [];
  return creaturesTakingTheSameDamage(state, target).flatMap((sharer) => {
    const key =
      sharedDamageDispositionTargetPrefix(
        damageEventHoleId,
        target.combatantId,
      ) + JSON.stringify(sharer.combatantId);
    const hole = zeroHitPointReplacementDispositionHole({
      state,
      target: sharer,
      damageAmount,
      holeKey: {
        holeId: holeId(key),
        holeInstanceKey: holeInstanceKey(key),
        label: "Shared damage disposition",
      },
    });
    return hole === null ? [] : [hole];
  });
}

/** What each creature sharing the damage has answered. */
export function sharedDamageDispositions(
  input: SharedDamage & { readonly fills: readonly DispositionFill[] },
): SharedDamageDispositions {
  return new Map(
    sharedDamageDispositionHoles(input).flatMap((hole) => {
      const fill = damageDispositionFillFor(input.fills, hole);
      return fill === undefined ? [] : [[hole.targetId, fill.value] as const];
    }),
  );
}

/** Asks each creature sharing the damage its question, or reads the answers. */
export function checkSharedDamageDispositions(
  input: SharedDamage & { readonly fills: readonly BattleFill[] },
):
  | {
      readonly tag: "ok";
      readonly dispositions: SharedDamageDispositions;
      readonly fills: readonly DispositionFill[];
    }
  | {
      readonly tag: "needsHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleAttackDamageDispositionHole>;
    }
  | { readonly tag: "invalid"; readonly message: string } {
  const prefix = sharedDamageDispositionTargetPrefix(
    input.damageEventHoleId,
    input.target.combatantId,
  );
  const fills = input.fills.filter(
    (fill): fill is DispositionFill =>
      fill.kind === "attackDamageDisposition" &&
      String(fill.holeId).startsWith(prefix),
  );
  const holes = sharedDamageDispositionHoles(input);
  const issue = damageDispositionFillsValidation({ holes, fills });
  if (issue !== null) return { tag: "invalid", message: issue };
  const missing = holes.filter(
    (hole) => damageDispositionFillFor(fills, hole) === undefined,
  );
  return isReadonlyArrayNonEmpty(missing)
    ? { tag: "needsHoles", holes: missing }
    : {
        tag: "ok",
        dispositions: sharedDamageDispositions({ ...input, fills }),
        fills,
      };
}
