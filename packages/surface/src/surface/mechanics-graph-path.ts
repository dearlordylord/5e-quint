import type { PositiveInteger } from "@dnd/shared/types";
import type { SpeciesLineageChoiceMechanics } from "./types.ts";

export const MECHANICS_GRAPH_NODE_ROLES = [
  "recordMechanics",
  "generalFact",
  "trait",
  "resource",
  "action",
  "bonusAction",
  "reaction",
  "legendaryAction",
  "procedure",
  "effect",
  "dependency",
  "extension",
  "reference",
] as const;

export type MechanicsGraphNodeRole =
  (typeof MECHANICS_GRAPH_NODE_ROLES)[number];

export type MechanicsGraphPathNode =
  | {
      readonly kind: "singleton";
      readonly role: MechanicsGraphNodeRole;
    }
  | {
      readonly kind: "occurrence";
      readonly role: MechanicsGraphNodeRole;
      readonly ordinal: PositiveInteger;
    };

type MechanicsGraphPath<Family extends "unit" | "statBlock"> = {
  readonly family: Family;
  readonly nodes: readonly [
    MechanicsGraphPathNode,
    ...MechanicsGraphPathNode[],
  ];
};

export type UnitMechanicsPath = MechanicsGraphPath<"unit">;
export type StatBlockMechanicsPath = MechanicsGraphPath<"statBlock">;

export function unitMechanicsPath(
  nodes: UnitMechanicsPath["nodes"],
): UnitMechanicsPath {
  return { family: "unit", nodes };
}

export function statBlockMechanicsPath(
  nodes: StatBlockMechanicsPath["nodes"],
): StatBlockMechanicsPath {
  return { family: "statBlock", nodes };
}

/**
 * The effect ordinals of a species lineage's character-level grant tiers. The
 * mechanics graph numbers one effect per option for its level 1 grants, then
 * every option's tiers in order.
 */
export function speciesLineageCharacterLevelGrantEffectOrdinals(
  mechanics: Pick<SpeciesLineageChoiceMechanics, "options">,
): readonly number[] {
  return mechanics.options
    .flatMap((option) =>
      "characterLevelGrants" in option ? option.characterLevelGrants : [],
    )
    .map((_, index) => mechanics.options.length + index + 1);
}
