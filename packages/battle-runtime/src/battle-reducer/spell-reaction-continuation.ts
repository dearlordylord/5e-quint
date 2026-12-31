import type { BattleSubject } from "../battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type {
  ActionSpellBattleResolutionInput,
  BattleFill,
  BattleInterruptedProcedure,
  BattleSpatialMeleeSpellAttackProxyCommitCheckpoint,
  BattleSiphoningSpellCastCommitCheckpoint,
  BonusActionSpellBattleResolutionInput,
} from "../battle-state-execution.ts";
import { optionalProperty } from "../optional-property.ts";

type SpellReactionContinuation = {
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
};

type SpellReplayContinuationInput =
  | ActionSpellBattleResolutionInput
  | (BonusActionSpellBattleResolutionInput & {
      readonly glyphStoredSpellReleaseReplay?: never;
    })
  | {
      readonly subject: BattleSubject;
      readonly fills: readonly BattleFill[];
      readonly reactionContinuation?: SpellReactionContinuation;
      readonly glyphStoredSpellReleaseReplay?: never;
      readonly spatialMeleeSpellAttackProxyCommitCheckpoint?: BattleSpatialMeleeSpellAttackProxyCommitCheckpoint;
      readonly siphoningSpellCastCommitCheckpoint?: BattleSiphoningSpellCastCommitCheckpoint;
    };

/**
 * Whether the spell goes off by its caster's Reaction, as a readied spell's
 * release does. A Glyph of Warding's stored spell does not: its glyph ends only
 * once the spell is done.
 */
export function goesOffAsReaction(input: {
  readonly reactionContinuation?: SpellReactionContinuation | undefined;
}): boolean {
  return input.reactionContinuation !== undefined;
}

/**
 * The spell that a subject casts, or releases after it was readied. Its attacks
 * can be resumed one by one.
 */
export function spellAttackSequenceCast(subject: BattleSubject): {
  readonly casterId: CombatantId;
  readonly procedureRef: BattleProcedureExecutionRef;
} | null {
  if (
    (subject.tag === "actionSpell" || subject.tag === "bonusActionSpell") &&
    subject.mode.tag === "cast"
  )
    return { casterId: subject.actorId, procedureRef: subject.procedureRef };
  return subject.tag === "runtimeCommand" &&
    subject.command === "releaseReadiedSpell"
    ? {
        casterId: subject.readiedSpellCasterId,
        procedureRef: subject.procedureRef,
      }
    : null;
}

export function spellReplayContinuation(
  input: SpellReplayContinuationInput,
): Extract<BattleInterruptedProcedure, { readonly kind: "replay" }> {
  if (input.glyphStoredSpellReleaseReplay !== undefined) {
    const { fills, ...witness } = input.glyphStoredSpellReleaseReplay.witness;
    return {
      kind: "replay",
      subject: input.subject,
      fills,
      glyphStoredSpellReleaseReplay: {
        profile: input.glyphStoredSpellReleaseReplay.profile,
        witness,
      },
    };
  }
  return {
    kind: "replay",
    ...(input.reactionContinuation ?? {
      subject: input.subject,
      fills: input.fills,
    }),
    ...optionalProperty(
      "spatialMeleeSpellAttackProxyCommitCheckpoint",
      input.spatialMeleeSpellAttackProxyCommitCheckpoint,
    ),
    ...optionalProperty(
      "siphoningSpellCastCommitCheckpoint",
      input.siphoningSpellCastCommitCheckpoint,
    ),
  };
}
