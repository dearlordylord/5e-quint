import { validateRolledDiceForDiceExpr } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { RolledDiceGroup } from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  DieRollResult,
  Index,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";

import type { AttackDamageComponent } from "./statblock-attacks.ts";

export type DamageDiePosition = {
  readonly groupIndex: Index;
  readonly dieIndex: Index;
};

type DamageDieReplacement =
  | {
      readonly tag: "accepted";
      readonly groups: ReadonlyNonEmptyArray<RolledDiceGroup>;
    }
  | { readonly tag: "invalidDiePosition" }
  | { readonly tag: "invalidReplacementFace"; readonly reason: string };

/** Replace one die in the already-admitted, ordered attack damage groups. */
export function replaceHeroicInspirationDamageDie(input: {
  readonly components: readonly AttackDamageComponent[];
  readonly groups: readonly RolledDiceGroup[];
  readonly position: DamageDiePosition;
  readonly replacement: DieRollResult;
}): DamageDieReplacement {
  const { components, groups, replacement } = input;
  const { groupIndex, dieIndex } = input.position;
  const component = components[groupIndex];
  const group = groups[groupIndex];
  const [first, ...rest] = groups;
  if (
    first === undefined ||
    component === undefined ||
    group?.results[dieIndex] === undefined
  ) {
    return { tag: "invalidDiePosition" };
  }

  const issue = validateRolledDiceForDiceExpr([{ results: [replacement] }], {
    dice: 1,
    dieSize: component.expr.dieSize,
  });
  if (issue !== null) {
    return { tag: "invalidReplacementFace", reason: issue.reason };
  }

  const effectiveGroups: [RolledDiceGroup, ...RolledDiceGroup[]] = [
    first,
    ...rest,
  ];
  effectiveGroups[groupIndex] = {
    results: group.results.map((face, currentDieIndex) =>
      currentDieIndex === dieIndex ? replacement : face,
    ),
  };
  return { tag: "accepted", groups: effectiveGroups };
}
