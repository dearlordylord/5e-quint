import type { StatBlockRecord } from "@dnd/surface/surface/stat-block-types";
import type { BattleDruidWildShapeKnownFormSupportProfile } from "./druid-wild-shape-support-execution.ts";
export {
  creatureActionSectionIsSupported,
  creatureAttackRollMechanicsAreSupported,
  creatureNamedAttackRollIsSupported,
  statBlockTraitsAreSupported,
  supportedStatBlockTraitAttackRollModes,
} from "./statblock-action-execution-support.ts";
declare const WILD_SHAPE_FORM_EXECUTABLE_ACTION_SURFACE_CATEGORIES: readonly [
  "simpleLiteralAttackSingleDamage",
  "multiDamageComponentsOnHit",
  "traitDerivedConditionalAttackRollAdvantage",
  "attackHitTargetSizeConditionRider",
];
declare const WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORIES: readonly [
  "attackHitConditionRider",
  "attackHitForcedMovementRider",
  "attackHitOtherRider",
  "statBlockActionMultiattack",
  "statBlockActionSaveGate",
  "statBlockActionSupport",
  "statBlockActionOption",
  "statBlockSpecialAction",
  "statBlockBonusActionSection",
  "statBlockReactionSection",
  "statBlockLegendaryActionSection",
  "tableOrProseOnlyTrait",
];
export declare const WILD_SHAPE_FORM_ACTION_SURFACE_CATEGORIES: readonly [
  "simpleLiteralAttackSingleDamage",
  "multiDamageComponentsOnHit",
  "traitDerivedConditionalAttackRollAdvantage",
  "attackHitTargetSizeConditionRider",
  "attackHitConditionRider",
  "attackHitForcedMovementRider",
  "attackHitOtherRider",
  "statBlockActionMultiattack",
  "statBlockActionSaveGate",
  "statBlockActionSupport",
  "statBlockActionOption",
  "statBlockSpecialAction",
  "statBlockBonusActionSection",
  "statBlockReactionSection",
  "statBlockLegendaryActionSection",
  "tableOrProseOnlyTrait",
];
type WildShapeFormExecutableActionSurfaceCategory =
  (typeof WILD_SHAPE_FORM_EXECUTABLE_ACTION_SURFACE_CATEGORIES)[number];
type WildShapeFormClosedActionSurfaceCategory =
  (typeof WILD_SHAPE_FORM_CLOSED_ACTION_SURFACE_CATEGORIES)[number];
export type WildShapeFormActionSurfaceCategory =
  (typeof WILD_SHAPE_FORM_ACTION_SURFACE_CATEGORIES)[number];
type WildShapeFormClosedSurfaceBoundary = {
  readonly owner: string;
  readonly reason: string;
};
export type WildShapeFormActionSurfaceInventoryEntry =
  | {
      readonly category: WildShapeFormExecutableActionSurfaceCategory;
      readonly exampleStatBlockIds: readonly StatBlockRecord["id"][];
    }
  | {
      readonly category: WildShapeFormClosedActionSurfaceCategory;
      readonly exampleStatBlockIds: readonly StatBlockRecord["id"][];
      readonly closedBoundary: WildShapeFormClosedSurfaceBoundary;
    };
export declare function wildShapeFormActionSurfaceInventory(input: {
  readonly forms: readonly StatBlockRecord[];
  readonly profile: BattleDruidWildShapeKnownFormSupportProfile;
}): readonly WildShapeFormActionSurfaceInventoryEntry[];
