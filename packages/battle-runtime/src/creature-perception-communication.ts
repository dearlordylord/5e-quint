// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
import { combatantConditions } from "./active-effect/condition-ledger.ts";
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
  BattleState,
  BattleCreatureState,
} from "./battle-state-execution.ts";
import type {
  BattleRuntimeContext,
  BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
import type { CharacterBattleClassLevel } from "./character-class-level.ts";
import {
  findCharacterClassLevel,
  type BattleUnitSupportSource,
} from "./unit-feature-support.ts";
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
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): BattleCreaturePerceptionCommunicationProjection {
  return {
    specialSenses: combatantSpecialSenses(combatant),
    passivePerception: combatantPassivePerception(combatant),
    communication: combatantCommunicationProjection(combatant, context),
  };
}

function combatantPassivePerception(combatant: BattleCreatureState): number {
  const activeForm = activeDruidWildShapeForm(combatant);
  if (activeForm !== null) return activeForm.statBlock.passivePerception;
  if (combatant.origin.kind === "statBlock") {
    return combatant.origin.mechanics.passivePerception;
  }
  return 10 + combatantSkillModifier(combatant, "perception");
}

export function combatantCanSeeWithBlindsight(input: {
  readonly session: BattleRuntimeSession;
  readonly observerId: CombatantId;
  readonly distanceFeet: MovementFeet;
  readonly cover: CoverType;
}): boolean {
  return observerCanSeeWithBlindsight(
    input.session.state,
    input.observerId,
    input,
  );
}

export function observerCanSeeWithBlindsight(
  state: BattleState,
  observerId: CombatantId,
  {
    cover,
    distanceFeet,
  }: { readonly cover: CoverType; readonly distanceFeet: MovementFeet },
): boolean {
  const observer = state.combatants.get(observerId);
  return (
    observer !== undefined &&
    cover !== "total" &&
    combatantSpecialSenses(observer).some(
      (sense) => sense.kind === "blindsight" && distanceFeet <= sense.rangeFeet,
    )
  );
}

function combatantSpecialSenses(
  combatant: BattleCreatureState,
): readonly BattleCreatureSpecialSense[] {
  if (combatant.origin.kind === "statBlock")
    return combatant.origin.mechanics.specialSenses;
  const activeForm = activeDruidWildShapeForm(combatant);
  return [
    ...(activeForm?.statBlock.senses ?? []),
    ...combatant.origin.classFeatureSenses,
  ];
}

export function characterClassFeatureSenses(
  sources: readonly import("./battle-init.ts").BattleUnitRef[],
  classLevels: readonly CharacterBattleClassLevel[],
): readonly CreatureSense[] {
  return sources.flatMap(({ unit }) =>
    passiveClassFeatureSenses(unit, classLevels),
  );
}

function passiveClassFeatureSenses(
  unit: BattleUnitSupportSource,
  classLevels: readonly CharacterBattleClassLevel[],
): readonly CreatureSense[] {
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
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): BattleCreatureCommunicationProjection {
  if (combatant.origin.kind === "character") {
    return {
      kind: "characterRetainedCommunication",
      knownLanguages: combatant.origin.knownLanguages,
      speech: {
        kind: "retainedCharacterSpeech",
        blockedByCondition: isIncapacitated(combatantConditions(combatant)),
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
