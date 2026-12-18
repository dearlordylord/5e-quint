import { Brand, Result, Schema } from "effect";
import { Initiative, NonNegativeInteger } from "@dnd/shared/types";
export declare const StatBlockSpellcastingGroupOrdinal: Schema.brand<
  Schema.Number,
  "StatBlockSpellcastingGroupOrdinal"
>;
export type StatBlockSpellcastingGroupOrdinal =
  typeof StatBlockSpellcastingGroupOrdinal.Type;
export declare const statBlockSpellcastingGroupOrdinal: (
  value: number,
) => StatBlockSpellcastingGroupOrdinal;
export declare const StatBlockSpellcastingInvocationOrdinal: Schema.brand<
  Schema.Number,
  "StatBlockSpellcastingInvocationOrdinal"
>;
export type StatBlockSpellcastingInvocationOrdinal =
  typeof StatBlockSpellcastingInvocationOrdinal.Type;
export declare const statBlockSpellcastingInvocationOrdinal: (
  value: number,
) => StatBlockSpellcastingInvocationOrdinal;
export declare const CombatantId: Schema.brand<
  Schema.brand<Schema.Trimmed, "CreatureId">,
  "CombatantId"
>;
export type CombatantId = typeof CombatantId.Type;
export declare const combatantId: (value: string) => CombatantId;
export { BattleObjectId, battleObjectId } from "@dnd/shared/types";
export declare const BattleAreaId: Schema.brand<Schema.Trimmed, "BattleAreaId">;
export type BattleAreaId = typeof BattleAreaId.Type;
export declare const battleAreaId: (value: string) => BattleAreaId;
export declare const BattleTablePositionId: Schema.brand<
  Schema.Trimmed,
  "BattleTablePositionId"
>;
export type BattleTablePositionId = typeof BattleTablePositionId.Type;
export declare const battleTablePositionId: (
  value: string,
) => BattleTablePositionId;
export declare const BattleCompanionFormId: Schema.brand<
  Schema.Trimmed,
  "BattleCompanionFormId"
>;
export type BattleCompanionFormId = typeof BattleCompanionFormId.Type;
export declare const battleCompanionFormId: (
  value: string,
) => BattleCompanionFormId;
export declare const BattleLineDirectionId: Schema.brand<
  Schema.Trimmed,
  "BattleLineDirectionId"
>;
export type BattleLineDirectionId = typeof BattleLineDirectionId.Type;
export declare const battleLineDirectionId: (
  value: string,
) => BattleLineDirectionId;
export declare const BattleMovableLightId: Schema.brand<
  Schema.Trimmed,
  "BattleMovableLightId"
>;
export type BattleMovableLightId = typeof BattleMovableLightId.Type;
export declare const battleMovableLightId: (
  value: string,
) => BattleMovableLightId;
export declare const BattleSpellEffectOccurrenceId: Schema.brand<
  Schema.Trimmed,
  "BattleSpellEffectOccurrenceId"
>;
export type BattleSpellEffectOccurrenceId =
  typeof BattleSpellEffectOccurrenceId.Type;
export declare const BattleStartTurnOccurrenceId: Schema.brand<
  Schema.Trimmed,
  "BattleStartTurnOccurrenceId"
>;
export type BattleStartTurnOccurrenceId =
  typeof BattleStartTurnOccurrenceId.Type;
export declare const battleStartTurnOccurrenceId: (
  value: string,
) => BattleStartTurnOccurrenceId;
export declare const BattleEffectExecutionRef: Schema.brand<
  Schema.Trimmed,
  "BattleEffectExecutionRef"
>;
export type BattleEffectExecutionRef = typeof BattleEffectExecutionRef.Type;
export declare const battleEffectExecutionRef: (
  value: string,
) => BattleEffectExecutionRef;
export declare const BattleEffectExecutionOrdinal: Schema.brand<
  Schema.Number,
  "BattleEffectExecutionOrdinal"
>;
export type BattleEffectExecutionOrdinal =
  typeof BattleEffectExecutionOrdinal.Type;
export declare const battleEffectExecutionOrdinal: (
  value: number,
) => BattleEffectExecutionOrdinal;
export declare const battleSpellEffectOccurrenceId: (
  value: string,
) => BattleSpellEffectOccurrenceId;
export declare const SpellId: Schema.brand<Schema.Trimmed, "SpellId">;
export type SpellId = typeof SpellId.Type;
export declare const spellId: (value: string) => SpellId;
export declare const BattleHoleIdSchema: Schema.brand<Schema.Trimmed, "HoleId">;
export declare const BattleId: Schema.brand<Schema.Trimmed, "BattleId">;
export type BattleId = typeof BattleId.Type;
export declare const battleId: (value: string) => BattleId;
export type CharacterId = string & Brand.Brand<"CharacterId">;
export declare const CharacterIdSchema: Schema.brand<
  Schema.String,
  "CharacterId"
>;
export declare const characterId: (value: string) => CharacterId;
export type InitiativeScore = Initiative & Brand.Brand<"InitiativeScore">;
export declare const initiativeScore: (value: number) => InitiativeScore;
export declare const BattleReplayStackDepth: Schema.brand<
  Schema.brand<Schema.Number, "ResourceCount">,
  "BattleReplayStackDepth"
>;
export type BattleReplayStackDepth = typeof BattleReplayStackDepth.Type;
export declare const battleReplayStackDepth: (
  value: number,
) => BattleReplayStackDepth;
export declare const BattleProcedureExecutionRef: Schema.brand<
  Schema.Trimmed,
  "BattleProcedureExecutionRef"
>;
export type BattleProcedureExecutionRef =
  typeof BattleProcedureExecutionRef.Type;
export declare const isBattleProcedureExecutionRef: <I>(
  input: I,
) => input is I & string & Brand.Brand<"BattleProcedureExecutionRef">;
export declare const BattleProcedureExecutionCursor: Schema.brand<
  Schema.Number,
  "BattleProcedureExecutionCursor"
>;
export type BattleProcedureExecutionCursor =
  typeof BattleProcedureExecutionCursor.Type;
export declare const battleProcedureExecutionCursor: (
  value: number,
) => BattleProcedureExecutionCursor;
export declare const BattleAttackProcedureExecutionRef: Schema.brand<
  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
  "BattleAttackProcedureExecutionRef"
>;
export type BattleAttackProcedureExecutionRef =
  typeof BattleAttackProcedureExecutionRef.Type;
export declare const isBattleAttackProcedureExecutionRef: <I>(
  input: I,
) => input is I &
  string &
  Brand.Brand<"BattleProcedureExecutionRef"> &
  Brand.Brand<"BattleAttackProcedureExecutionRef">;
export declare const BattleStatBlockProcedureExecutionRef: Schema.brand<
  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
  "BattleStatBlockProcedureExecutionRef"
>;
export type BattleStatBlockProcedureExecutionRef =
  typeof BattleStatBlockProcedureExecutionRef.Type;
export declare const isBattleStatBlockProcedureExecutionRef: <I>(
  input: I,
) => input is I &
  string &
  Brand.Brand<"BattleProcedureExecutionRef"> &
  Brand.Brand<"BattleStatBlockProcedureExecutionRef">;
/** Coordinates identify an admitted invocation without retaining authored identity. */
export declare const StatBlockSpellInvocationRefSchema: Schema.Struct<{
  readonly procedureRef: Schema.brand<
    Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
    "BattleStatBlockProcedureExecutionRef"
  >;
  readonly groupOrdinal: Schema.brand<
    Schema.Number,
    "StatBlockSpellcastingGroupOrdinal"
  >;
  readonly invocationOrdinal: Schema.brand<
    Schema.Number,
    "StatBlockSpellcastingInvocationOrdinal"
  >;
}>;
export type StatBlockSpellInvocationRef =
  typeof StatBlockSpellInvocationRefSchema.Type;
export declare function statBlockSpellInvocationProcedureRef(
  ref: StatBlockSpellInvocationRef,
  procedure: import("./character-execution.ts").BattleSpellProcedureKey,
): BattleProcedureExecutionRef;
export declare function spellEffectProcedureRef(
  sourceProcedureRef: BattleProcedureExecutionRef,
  activeEffectRef: BattleEffectExecutionRef,
): Result.Result<
  BattleProcedureExecutionRef,
  "invalidEffectProcedureSource" | "effectSourceScopeMismatch"
>;
export declare function spellEffectProcedureSource(
  procedureRef: BattleProcedureExecutionRef,
):
  | {
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly effectRef: BattleEffectExecutionRef;
    }
  | undefined;
export declare const BattleResourcePoolExecutionRef: Schema.brand<
  Schema.Trimmed,
  "BattleResourcePoolExecutionRef"
>;
export type BattleResourcePoolExecutionRef =
  typeof BattleResourcePoolExecutionRef.Type;
export declare const BattleSpellAccessExecutionRef: Schema.brand<
  Schema.Trimmed,
  "BattleSpellAccessExecutionRef"
>;
export type BattleSpellAccessExecutionRef =
  typeof BattleSpellAccessExecutionRef.Type;
export type BattleResourceOwningExecutionScopeRef =
  | BattleStatBlockExecutionScopeRef
  | BattleCharacterExecutionScopeRef;
export declare const BattleStatBlockExecutionScopeRef: Schema.brand<
  Schema.Trimmed,
  "BattleStatBlockExecutionScopeRef"
>;
export type BattleStatBlockExecutionScopeRef =
  typeof BattleStatBlockExecutionScopeRef.Type;
export declare const BattleCharacterExecutionScopeRef: Schema.brand<
  Schema.Trimmed,
  "BattleCharacterExecutionScopeRef"
>;
export type BattleCharacterExecutionScopeRef =
  typeof BattleCharacterExecutionScopeRef.Type;
export declare const BattleAttackExecutionScopeRef: Schema.brand<
  Schema.Trimmed,
  "BattleAttackExecutionScopeRef"
>;
export type BattleAttackExecutionScopeRef =
  typeof BattleAttackExecutionScopeRef.Type;
export type BattleExecutionScopeRef =
  | BattleStatBlockExecutionScopeRef
  | BattleCharacterExecutionScopeRef
  | BattleAttackExecutionScopeRef;
export declare const BattleExecutionScopeOrdinal: Schema.brand<
  Schema.Number,
  "BattleExecutionScopeOrdinal"
>;
export type BattleExecutionScopeOrdinal =
  typeof BattleExecutionScopeOrdinal.Type;
export declare const battleExecutionScopeOrdinal: (
  value: number,
) => BattleExecutionScopeOrdinal;
export declare function battleExecutionScopeInitialOrNextOrdinal(
  nextScopeOrdinal: BattleExecutionScopeOrdinal | undefined,
): BattleExecutionScopeOrdinal;
export declare const BattleExecutionScopeCursor: Schema.brand<
  Schema.brand<Schema.Number, "BattleExecutionScopeOrdinal">,
  "BattleExecutionScopeCursor"
>;
export type BattleExecutionScopeCursor = typeof BattleExecutionScopeCursor.Type;
export declare const battleExecutionScopeCursor: (
  value: BattleExecutionScopeOrdinal,
) => BattleExecutionScopeCursor;
export declare function battleStatBlockExecutionScopeRef(
  battleId: BattleId,
  combatantId: CombatantId,
  ordinal: BattleExecutionScopeOrdinal,
): BattleStatBlockExecutionScopeRef;
export declare function battleCharacterExecutionScopeRef(
  battleId: BattleId,
  combatantId: CombatantId,
  ordinal: BattleExecutionScopeOrdinal,
): BattleCharacterExecutionScopeRef;
export declare function battleAttackExecutionScopeRef(
  battleId: BattleId,
  combatantId: CombatantId,
  ordinal: BattleExecutionScopeOrdinal,
): BattleAttackExecutionScopeRef;
export declare function battleProcedureExecutionRef(
  scopeRef: BattleExecutionScopeRef,
  ordinal: NonNegativeInteger,
): BattleProcedureExecutionRef;
export declare function battleStatBlockProcedureExecutionRef(
  scopeRef: BattleStatBlockExecutionScopeRef,
  ordinal: NonNegativeInteger,
): BattleStatBlockProcedureExecutionRef;
export declare function battleAttackProcedureExecutionRef(
  scopeRef: BattleAttackExecutionScopeRef,
  ordinal: NonNegativeInteger,
): BattleAttackProcedureExecutionRef;
export declare function battleAttackExecutionScopeRefForProcedureRef(
  procedureRef: BattleAttackProcedureExecutionRef,
): BattleAttackExecutionScopeRef;
export declare function battleAttackExecutionScopeRefBelongsToCombatant(
  scopeRef: BattleAttackExecutionScopeRef,
  combatantId: CombatantId,
): boolean;
export declare function battleAttackExecutionScopeRefBelongsToBattle(
  scopeRef: BattleAttackExecutionScopeRef,
  battleId: BattleId,
): boolean;
export declare function battleAttackExecutionScopeRefOrdinalIsBefore(
  scopeRef: BattleAttackExecutionScopeRef,
  nextScopeOrdinal: BattleExecutionScopeCursor | undefined,
): boolean;
export declare function battleResourcePoolExecutionRef(
  scopeRef: BattleResourceOwningExecutionScopeRef,
  ordinal: NonNegativeInteger,
): BattleResourcePoolExecutionRef;
export declare function battleSpellAccessExecutionRef(
  scopeRef: BattleCharacterExecutionScopeRef,
  ordinal: NonNegativeInteger,
): BattleSpellAccessExecutionRef;
export declare function battleStatBlockExecutionScopeRefBelongsToCombatant(
  scopeRef: BattleStatBlockExecutionScopeRef,
  combatantId: CombatantId,
): boolean;
export declare function battleCharacterExecutionScopeRefBelongsToCombatant(
  scopeRef: BattleCharacterExecutionScopeRef,
  combatantId: CombatantId,
): boolean;
export declare function battleStatBlockExecutionScopeRefBelongsToBattle(
  scopeRef: BattleStatBlockExecutionScopeRef,
  battleId: BattleId,
): boolean;
export declare function battleCharacterExecutionScopeRefBelongsToBattle(
  scopeRef: BattleCharacterExecutionScopeRef,
  battleId: BattleId,
): boolean;
export declare function battleStatBlockExecutionScopeRefIsWellFormed(
  scopeRef: BattleStatBlockExecutionScopeRef,
): boolean;
export declare function battleStatBlockExecutionScopeRefOrdinalIsBefore(
  scopeRef: BattleStatBlockExecutionScopeRef,
  nextScopeOrdinal: BattleExecutionScopeCursor | undefined,
): boolean;
export declare function battleCharacterExecutionScopeRefOrdinalIsBefore(
  scopeRef: BattleCharacterExecutionScopeRef,
  nextScopeOrdinal: BattleExecutionScopeCursor | undefined,
): boolean;
export declare function battleProcedureExecutionRefBelongsToScope(
  procedureRef: BattleProcedureExecutionRef,
  scopeRef: BattleExecutionScopeRef,
): boolean;
export declare function battleProcedureExecutionRefBelongsToCombatant(
  procedureRef: BattleProcedureExecutionRef,
  combatantId: CombatantId,
): boolean;
export declare function battleProcedureExecutionRefIsAtOrdinal(
  procedureRef: BattleProcedureExecutionRef,
  scopeRef: BattleExecutionScopeRef,
  ordinal: number,
): boolean;
export declare function battleProcedureExecutionRefOrdinalIsBefore(
  procedureRef: BattleProcedureExecutionRef,
  scopeRef: BattleExecutionScopeRef,
  nextProcedureOrdinal: BattleProcedureExecutionCursor,
): boolean;
export declare function battleResourcePoolExecutionRefBelongsToScope(
  resourcePoolRef: BattleResourcePoolExecutionRef,
  scopeRef: BattleResourceOwningExecutionScopeRef,
): boolean;
export declare function battleEffectExecutionRefOrdinalIsBefore(
  effectRef: BattleEffectExecutionRef,
  scopeRef: BattleExecutionScopeRef,
  nextEffectOrdinal: BattleEffectExecutionOrdinal,
): boolean;
export declare function battleEffectExecutionRefImmediatelyPrecedes(
  earlierRef: BattleEffectExecutionRef,
  laterRef: BattleEffectExecutionRef,
  scopeRef: BattleExecutionScopeRef,
): boolean;
export declare function battleEffectExecutionRefBelongsToScope(
  effectRef: BattleEffectExecutionRef,
  scopeRef: BattleExecutionScopeRef,
): boolean;
export declare function battleOwnedExecutionScopeRefOrdinalIsBefore(
  scopeRef: BattleExecutionScopeRef,
  nextScopeOrdinal: BattleExecutionScopeCursor | undefined,
): boolean;
