import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleCantripDamageTemporaryHitPointsRecipientFill,
  BattleFill,
  BattleResolutionResult,
  BattleState,
  BattleTemporaryHitPointChoiceFill,
} from "../battle-state-execution.ts";
import type { RuntimeSpellProcedureExecution } from "../character-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { SpellRuleExecutionFacts } from "../procedure-execution/spell-rule-facts.ts";
/** The fills a cast received for its cantrip damage Temporary Hit Points. */
export type CantripDamageTemporaryHitPointsFills = {
  readonly recipients: readonly BattleCantripDamageTemporaryHitPointsRecipientFill[];
  readonly choices: readonly BattleTemporaryHitPointChoiceFill[];
};
/** No fills for cantrip damage Temporary Hit Points. */
export declare const NO_CANTRIP_DAMAGE_TEMPORARY_HIT_POINTS_FILLS: CantripDamageTemporaryHitPointsFills;
/**
 * Takes the cantrip damage Temporary Hit Point fills out of a cast's fills,
 * leaving the others for the spell's own procedure.
 */
export declare function partitionCantripDamageTemporaryHitPointsFills(
  fills: readonly BattleFill[],
  caster: CantripDamageTemporaryHitPointsCaster,
): {
  readonly ordinaryFills: readonly BattleFill[];
  readonly cantripDamageTemporaryHitPoints: CantripDamageTemporaryHitPointsFills;
};
/** Whether the cast received any fill for cantrip damage Temporary Hit Points. */
export declare function cantripDamageTemporaryHitPointsFillsReceived(
  fills: CantripDamageTemporaryHitPointsFills,
): boolean;
/** The creatures a cast dealt more than 0 damage to. */
export declare function creaturesDealtDamage(
  damages: readonly {
    readonly targetId: CombatantId;
    readonly damageAmount: number;
  }[],
): readonly CombatantId[];
/** The caster and spell of a cast whose damage may grant Temporary Hit Points. */
export type CantripDamageTemporaryHitPointsCaster = {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly procedure: RuntimeSpellProcedureExecution["procedure"];
  readonly spellRuleFacts: Pick<
    SpellRuleExecutionFacts,
    "castingSource" | "level"
  >;
};
/** The cast whose damage may grant Temporary Hit Points. */
export type CantripDamageTemporaryHitPointsCast =
  CantripDamageTemporaryHitPointsCaster & {
    /**
     * The state the cast's resolution started from. A hole or a rejection hands
     * it back, so the cast replays from it with the answer.
     */
    readonly checkpointState: BattleState;
    readonly subject: BattleSubject;
    /** The creatures the cast dealt more than 0 damage to. */
    readonly damagedCreatureIds: readonly CombatantId[];
    readonly fills: CantripDamageTemporaryHitPointsFills;
  };
export type CantripDamageTemporaryHitPointsSettlement =
  | {
      readonly tag: "settled";
      readonly state: BattleState;
    }
  | {
      readonly tag: "result";
      readonly result: BattleResolutionResult;
    };
/**
 * Grants the Temporary Hit Points the caster's features give for the cast's
 * damage, asking the caster whether and to whom to give each, and whether the
 * recipient keeps Temporary Hit Points they already have.
 */
export declare function settleCantripDamageTemporaryHitPoints(
  cast: CantripDamageTemporaryHitPointsCast,
): CantripDamageTemporaryHitPointsSettlement;
