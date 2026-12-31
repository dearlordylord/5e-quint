import type {
  BattleEffectExecutionRef,
  BattleProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";

export type BattleActiveEffectSource = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
};

/** Whether both come from the same procedure of the same creature. */
export function activeEffectSourceMatches(
  effect: BattleActiveEffectSource,
  source: BattleActiveEffectSource,
): boolean {
  return (
    effect.sourceProcedureRef === source.sourceProcedureRef &&
    effect.sourceCombatantId === source.sourceCombatantId
  );
}

/**
 * Marks an effect that by its own rule doesn't depend on the creature that
 * caused it, so it goes on after that creature has left the battle: a wound, a
 * fire, a magic item's condition, what a potion gives. Whatever asks the table
 * about such an effect must not name its source, which may be gone:
 * `activeEffectName` names the effect itself.
 */
export type OutlivesSource = { readonly outlivesSource: true };

export function activeEffectOutlivesSource(effect: object): boolean {
  return "outlivesSource" in effect && effect.outlivesSource === true;
}

/** A question about an effect that outlives its source names no source. */
export type NoEffectSource = {
  readonly sourceProcedureRef?: never;
  readonly sourceCombatantId?: never;
};
/** The name of an effect that outlives its source. */
export type EffectNamedByItself = NoEffectSource & {
  readonly effectRef: BattleEffectExecutionRef;
};
/** How a question names the effect it is about. */
export type BattleActiveEffectName =
  | (BattleActiveEffectSource & { readonly effectRef?: never })
  | EffectNamedByItself;

export function activeEffectName(
  effect: BattleActiveEffectSource & {
    readonly effectRef: BattleEffectExecutionRef;
  },
): BattleActiveEffectName {
  return activeEffectOutlivesSource(effect)
    ? { effectRef: effect.effectRef }
    : {
        sourceProcedureRef: effect.sourceProcedureRef,
        sourceCombatantId: effect.sourceCombatantId,
      };
}

export function sameActiveEffectName(
  left: BattleActiveEffectName,
  right: BattleActiveEffectName,
): boolean {
  return (
    left.effectRef === right.effectRef &&
    left.sourceProcedureRef === right.sourceProcedureRef &&
    left.sourceCombatantId === right.sourceCombatantId
  );
}
