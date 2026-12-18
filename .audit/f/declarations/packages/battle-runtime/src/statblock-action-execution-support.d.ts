import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  CreatureActions,
  CreatureNamedAttackRoll,
  CreatureTrait,
  CreatureTraitEffect,
  CreatureStatBlock,
} from "@dnd/surface/surface/types";
import type { StandaloneStatBlock } from "@dnd/surface/surface/stat-block-types";
import type {
  StatBlockTraitAttackRollMode,
  SupportedCreatureAttackRollMechanics,
} from "./battle-action-options.ts";
export { creatureAttackRollMechanicsAreSupported } from "./statblock-attack-execution-mechanics.ts";
export declare function creatureActionSectionIsSupported(
  actions: CreatureActions | undefined,
): boolean;
export declare function creatureNamedAttackRollIsSupported(
  attack: CreatureNamedAttackRoll,
): attack is CreatureNamedAttackRoll & SupportedCreatureAttackRollMechanics;
export declare function statBlockTraitsAreSupported(
  traits: CreatureStatBlock["traits"] | StandaloneStatBlock["traits"],
): boolean;
/**
 * The typed boundary for Stat Block traits. Text-only traits are deliberately
 * distinct from typed effects: presentation may report them, while execution
 * can only consume a supported effect payload. Every CreatureTraitEffect kind
 * is listed below so widening the Surface union cannot silently discard a new
 * rule effect.
 */
export type StatBlockTraitSupport =
  | {
      readonly kind: "textOnly";
    }
  | {
      readonly kind: "supported";
      readonly attackRollMode: StatBlockTraitAttackRollMode;
    }
  | {
      readonly kind: "unsupported";
      readonly effect: CreatureTraitEffect;
    };
export declare function statBlockTraitSupport(
  trait: CreatureTrait,
): StatBlockTraitSupport;
export declare function supportedStatBlockTraitAttackRollModes(
  traits: CreatureStatBlock["traits"] | StandaloneStatBlock["traits"],
): ReadonlyNonEmptyArray<StatBlockTraitAttackRollMode> | undefined;
