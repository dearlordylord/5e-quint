import type {
  ClassLevelChoiceCount,
  LinearPerLevel,
  ThresholdTiers,
} from "@dnd/surface/surface/types";
export type ClassLevelLinearPerLevel = LinearPerLevel<number> & {
  readonly axis: "class";
};
export type ClassLevelThresholdTiers = ThresholdTiers<number> & {
  readonly axis: "class";
};
export declare function isClassLevelLinearPerLevel(
  linear: LinearPerLevel<number>,
): linear is ClassLevelLinearPerLevel;
export declare function classLevelLinearValueAtClassLevel(
  linear: ClassLevelLinearPerLevel,
  classLevel: number,
): number;
export declare function isClassLevelThresholdTiers(
  threshold: ThresholdTiers<number>,
): threshold is ClassLevelThresholdTiers;
export declare function thresholdTierValueAtClassLevel(
  threshold: ClassLevelThresholdTiers,
  classLevel: number,
): number;
export declare function classLevelChoiceCountAtLevel(
  choiceCount: ClassLevelChoiceCount,
  classLevel: number,
): number;
