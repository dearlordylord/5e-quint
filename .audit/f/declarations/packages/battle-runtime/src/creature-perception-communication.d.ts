import { type CombatantConditionsBattle } from "./battle-reducer/combatant-conditions.ts";
import type { Language } from "@dnd/shared/game-facts";
import type {
  CoverType,
  MovementFeet,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { CreatureSense } from "@dnd/surface/surface/types";
import type {
  BattleBlindsight,
  BattleCreatureState,
} from "./battle-state-execution.ts";
import type {
  BattleRuntimeContext,
  BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
export type BattleCreatureSpecialSense = CreatureSense & {
  readonly qualifier?: "unimpeded_by_magical_darkness";
};
export type BattleStatBlockCommunicationText =
  | {
      readonly kind: "absentStatBlockLanguages";
    }
  | {
      readonly kind: "casterLanguagesReference";
    }
  | {
      readonly kind: "authoredStatBlockLanguageEntries";
      readonly entries: ReadonlyNonEmptyArray<string>;
    };
export type BattleCharacterSpeechProjection = {
  readonly kind: "retainedCharacterSpeech";
  readonly blockedByCondition: boolean;
};
export type BattleCreatureCommunicationProjection =
  | {
      readonly kind: "characterRetainedCommunication";
      readonly knownLanguages: ReadonlyNonEmptyArray<Language>;
      readonly speech: BattleCharacterSpeechProjection;
    }
  | {
      readonly kind: "statBlockCommunicationText";
      readonly languages: BattleStatBlockCommunicationText;
    };
export type BattleCreaturePerceptionCommunicationProjection = {
  readonly specialSenses: readonly BattleCreatureSpecialSense[];
  readonly passivePerception: number;
  readonly communication: BattleCreatureCommunicationProjection;
};
export declare function combatantPerceptionCommunicationProjection(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): BattleCreaturePerceptionCommunicationProjection;
export declare function combatantCanSeeWithBlindsight(input: {
  readonly session: BattleRuntimeSession;
  readonly observerId: CombatantId;
  readonly distanceFeet: MovementFeet;
  readonly cover: CoverType;
}): boolean;
export declare function battleBlindsightForContext(
  context: BattleRuntimeContext,
): BattleBlindsight;
