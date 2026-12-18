// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./battle-reducer/combatant-conditions.ts";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { Language } from "@dnd/shared/game-facts";
import type {
  CoverType,
  MovementFeet,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { CreatureSense } from "@dnd/surface/surface/types";
import type { StatBlockCommunication } from "@dnd/surface/surface/types";

import type {
  BattleBlindsight,
  BattleCreatureState,
} from "./battle-state-execution.ts";
import type {
  BattleRuntimeContext,
  BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
import {
  findCharacterClassLevel,
  type CharacterBattleClassLevel,
} from "./character-class-level.ts";
import type { BattleUnitSupportSource } from "./unit-feature-support.ts";
import {
  activeDruidWildShapeForm,
  combatantSkillModifier,
} from "./battle-reducer/druid-wild-shape.ts";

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

export function combatantPerceptionCommunicationProjection(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): BattleCreaturePerceptionCommunicationProjection {
  return {
    specialSenses: combatantSpecialSenses(state, combatant, context),
    passivePerception: combatantPassivePerception(state, combatant),
    communication: combatantCommunicationProjection(state, combatant, context),
  };
}

function combatantPassivePerception(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): number {
  if (combatant.origin.kind === "statBlock") {
    return combatant.origin.mechanics.passivePerception;
  }
  return 10 + combatantSkillModifier(state, combatant, "perception");
}

export function combatantCanSeeWithBlindsight(input: {
  readonly session: BattleRuntimeSession;
  readonly observerId: CombatantId;
  readonly distanceFeet: MovementFeet;
  readonly cover: CoverType;
}): boolean {
  return battleBlindsightForContext(input.session.context)(
    input.session.state,
    input.observerId,
    input,
  );
}

export function battleBlindsightForContext(
  context: BattleRuntimeContext,
): BattleBlindsight {
  return (state, observerId, { cover, distanceFeet }) => {
    const observer = state.combatants.get(observerId);
    return (
      observer !== undefined &&
      cover !== "total" &&
      combatantSpecialSenses(state, observer, context).some(
        (sense) =>
          sense.kind === "blindsight" && distanceFeet <= sense.rangeFeet,
      )
    );
  };
}

function combatantSpecialSenses(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): readonly BattleCreatureSpecialSense[] {
  if (combatant.origin.kind === "statBlock") {
    return combatant.origin.mechanics.specialSenses;
  }
  const classLevels = combatant.origin.classLevels;
  const classSenses =
    context.characters
      .get(combatant.combatantId)
      ?.unitPresentationSources.flatMap(({ unit }) =>
        passiveClassFeatureSenses(unit, classLevels),
      ) ?? [];
  const activeForm = activeDruidWildShapeForm(state, combatant);
  return [...(activeForm?.statBlock.senses ?? []), ...classSenses];
}

function passiveClassFeatureSenses(
  unit: BattleUnitSupportSource,
  classLevels: readonly CharacterBattleClassLevel[],
): readonly BattleCreatureSpecialSense[] {
  if (
    unit.kind !== "class_feature" ||
    !("className" in unit) ||
    unit.mechanics.family !== "passive" ||
    unit.mechanics.condition !== undefined ||
    unit.mechanics.suppressedBy !== undefined
  ) {
    return [];
  }
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  if (classLevel === undefined || classLevel < unit.acquiredAtLevel) {
    return [];
  }
  return unit.mechanics.grants.flatMap((grant) =>
    grant.kind === "grant_sense" && grant.rangeFeet > 0
      ? [{ kind: grant.sense, rangeFeet: grant.rangeFeet }]
      : [],
  );
}

function combatantCommunicationProjection(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): BattleCreatureCommunicationProjection {
  if (combatant.origin.kind === "character") {
    return {
      kind: "characterRetainedCommunication",
      knownLanguages: combatant.origin.knownLanguages,
      speech: {
        kind: "retainedCharacterSpeech",
        blockedByCondition: isIncapacitated(
          combatantConditions(state, combatant),
        ),
      },
    };
  }
  const presentation = context.statBlocks.get(combatant.combatantId);
  if (presentation === undefined) {
    return {
      kind: "statBlockCommunicationText",
      languages: { kind: "absentStatBlockLanguages" },
    };
  }
  return {
    kind: "statBlockCommunicationText",
    languages: statBlockCommunicationText(presentation.communication),
  };
}

function statBlockCommunicationText(
  communication: StatBlockCommunication,
): BattleStatBlockCommunicationText {
  if (
    communication.kind !== "spoken_and_understood" &&
    communication.kind !== "understood_but_cannot_speak"
  ) {
    return { kind: "absentStatBlockLanguages" };
  }
  if (communication.languages.kind === "all") {
    return { kind: "casterLanguagesReference" };
  }
  if (communication.languages.kind === "named") {
    return {
      kind: "authoredStatBlockLanguageEntries",
      entries: communication.languages.languages,
    };
  }
  return {
    kind: "authoredStatBlockLanguageEntries",
    entries: [
      ...communication.languages.languages,
      `other languages (${communication.languages.additionalLanguages})`,
    ],
  };
}
