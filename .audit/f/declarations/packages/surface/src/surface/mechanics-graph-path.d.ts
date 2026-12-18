import type { PositiveInteger } from "@dnd/shared/types";
import type { SpeciesLineageChoiceMechanics } from "./types.ts";
export declare const MECHANICS_GRAPH_NODE_ROLES: readonly [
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
];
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
export declare function unitMechanicsPath(
  nodes: UnitMechanicsPath["nodes"],
): UnitMechanicsPath;
export declare function statBlockMechanicsPath(
  nodes: StatBlockMechanicsPath["nodes"],
): StatBlockMechanicsPath;
/**
 * The effect ordinals of a species lineage's character-level grant tiers. The
 * mechanics graph numbers one effect per option for its level 1 grants, then
 * every option's tiers in order.
 */
export declare function speciesLineageCharacterLevelGrantEffectOrdinals(
  mechanics: Pick<SpeciesLineageChoiceMechanics, "options">,
): readonly number[];
export {};
