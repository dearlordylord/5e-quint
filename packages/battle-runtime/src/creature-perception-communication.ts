// KERNEL-COVERAGE: runtime-owner BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
import {
  combatantConditions,
  type CombatantConditionsBattle,
} from "./battle-reducer/combatant-conditions.ts";
import { isIncapacitated } from "@dnd/shared-algebras/conditions-algebra";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { Language } from "@dnd/shared/game-facts";
import type {
  CoverType,
  MovementFeet,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { StatBlockCommunication } from "@dnd/surface/surface/types";

import type {
  BattleCreatureState,
  BattleState,
} from "./battle-state-execution.ts";
import { collectedAbilityCheckRollMode } from "./battle-reducer/ability-check-roll-mode-collector.ts";
import { passivePerceptionModifierDelta } from "./battle-reducer/hole-helpers.ts";
import {
  combatantStateSenses,
  grantedSense,
} from "./battle-reducer/observer-senses.ts";
import {
  blindsightPerceivesAt,
  gatherObserverFacts,
  gatherObserverSightFacts,
  resolveObserverLocation,
  type BattleObserverSense,
  type BattleObserverSenses,
  type ObserverLocationDecision,
  type ObserverLocationSpatialFacts,
} from "./battle-reducer/observer-sight.ts";
import { combatantStatBlockPresentation } from "./battle-runtime-context.ts";
import type {
  BattleRuntimeContext,
  BattleRuntimeSession,
  SummonedCreatureCommunication,
} from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
import {
  findCharacterClassLevel,
  type CharacterBattleClassLevel,
} from "./character-class-level.ts";
import {
  battleUnitPassiveGrants,
  type BattleSpeciesLineageId,
  type BattleUnitSupportSource,
} from "./unit-feature-support.ts";
import {
  activeDruidWildShapeForm,
  combatantSkillModifier,
} from "./battle-reducer/druid-wild-shape.ts";

/** A special sense as a creature's perception projection lists it. */
export type BattleCreatureSpecialSense = BattleObserverSense;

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
  state: BattleState,
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): BattleCreaturePerceptionCommunicationProjection {
  return {
    specialSenses: combatantSpecialSenses(state, combatant, context),
    passivePerception: combatantPassivePerception(state, combatant),
    communication: combatantCommunicationProjection(state, combatant, context),
  };
}

const PASSIVE_PERCEPTION_ROLL_MODE_DELTAS = {
  advantage: 5,
  normal: 0,
  disadvantage: -5,
} as const satisfies Record<AttackRollMode, number>;

/**
 * SRD 5.2.1 rules-glossary.md "Passive Perception": it "equals 10 plus the
 * creature's Wisdom (Perception) check bonus. If the creature has Advantage on
 * such checks, increase the score by 5. If the creature has Disadvantage on
 * them, decrease the score by 5." A Stat Block prints the score its own
 * modifier gives.
 */
function combatantPassivePerception(
  state: BattleState,
  combatant: BattleCreatureState,
): number {
  const { combatantId, origin } = combatant;
  const ownScore =
    origin.kind === "statBlock"
      ? origin.mechanics.passivePerception
      : 10 + combatantSkillModifier(state, combatant, "perception");
  const rollMode =
    collectedAbilityCheckRollMode(state, combatantId, "wis", {
      skill: "perception",
    }) ?? "normal";
  return (
    ownScore +
    passivePerceptionModifierDelta(state, combatantId) +
    PASSIVE_PERCEPTION_ROLL_MODE_DELTAS[rollMode]
  );
}

export function combatantCanSeeWithBlindsight(input: {
  readonly session: BattleRuntimeSession;
  readonly observerId: CombatantId;
  readonly distanceFeet: MovementFeet;
  readonly cover: CoverType;
}): boolean {
  const { state, context } = input.session;
  const observer = state.combatants.get(input.observerId);
  return (
    observer !== undefined &&
    blindsightPerceivesAt(
      gatherObserverFacts(
        state,
        observer,
        combatantSpecialSenses(state, observer, context),
      ),
      input,
    )
  );
}

/**
 * Whether one combatant sees another in the session, from their conditions,
 * effects and senses, and the table's spatial facts when it has them.
 */
export function combatantSightOfTarget(input: {
  readonly session: BattleRuntimeSession;
  readonly observerId: CombatantId;
  readonly targetId: CombatantId;
  readonly spatial?: ObserverLocationSpatialFacts;
}): ObserverLocationDecision {
  const { state } = input.session;
  const facts = gatherObserverSightFacts({
    state,
    observer: state.combatants.get(input.observerId),
    target: state.combatants.get(input.targetId),
    senses: battleObserverSensesForContext(input.session.context)(
      state,
      input.observerId,
    ),
    spatial: input.spatial,
  });
  return facts === undefined
    ? { tag: "notLocated" }
    : resolveObserverLocation(facts);
}

export function battleObserverSensesForContext(
  context: BattleRuntimeContext,
): BattleObserverSenses {
  return (state, observerId) => {
    const observer = state.combatants.get(observerId);
    return observer === undefined
      ? []
      : combatantSpecialSenses(state, observer, context);
  };
}

function combatantSpecialSenses(
  state: BattleState,
  combatant: BattleCreatureState,
  context: BattleRuntimeContext,
): readonly BattleCreatureSpecialSense[] {
  const stateSenses = combatantStateSenses(state, combatant);
  if (combatant.origin.kind === "statBlock") {
    return stateSenses;
  }
  const classLevels = combatant.origin.classLevels;
  // Wild Shape sets species traits aside and keeps class features (SRD
  // 5.2.1 classes.md, Wild Shape, "Game Statistics").
  const speciesTraitsSetAside =
    activeDruidWildShapeForm(state, combatant) !== null;
  const character = context.characters.get(combatant.combatantId);
  const featureSenses =
    character?.unitPresentationSources.flatMap(({ unit }) =>
      speciesTraitsSetAside && unit.kind === "species_trait"
        ? []
        : passiveFeatureSenses(unit, classLevels, character.speciesLineageId),
    ) ?? [];
  return longestSenses([...stateSenses, ...featureSenses]);
}

/**
 * Two sources of one sense don't add up: the longer range covers the shorter,
 * as when a Drow's lineage increases the range of an Elf's Darkvision.
 */
function longestSenses(
  senses: readonly BattleObserverSense[],
): readonly BattleObserverSense[] {
  return senses.filter(
    (sense, index) =>
      !senses.some(
        (other, otherIndex) =>
          other.kind === sense.kind &&
          other.qualifier === sense.qualifier &&
          other.requiresContactWith === sense.requiresContactWith &&
          (other.rangeFeet > sense.rangeFeet ||
            (other.rangeFeet === sense.rangeFeet && otherIndex < index)),
      ),
  );
}

/** A class feature counts once its class reaches the feature's level. */
function classFeatureAcquired(
  unit: BattleUnitSupportSource,
  classLevels: readonly CharacterBattleClassLevel[],
): boolean {
  if (unit.kind !== "class_feature") return true;
  if (!("className" in unit)) return false;
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  return classLevel !== undefined && classLevel >= unit.acquiredAtLevel;
}

/** A passive Unit whose own condition or suppressor limits it grants no sense. */
function passiveUnitIsLimited(
  unit: Extract<
    BattleUnitSupportSource,
    { readonly kind: "class_feature" | "species_trait" }
  >,
): boolean {
  return (
    unit.mechanics.family === "passive" &&
    (unit.mechanics.condition !== undefined ||
      unit.mechanics.suppressedBy !== undefined)
  );
}

function passiveFeatureSenses(
  unit: BattleUnitSupportSource,
  classLevels: readonly CharacterBattleClassLevel[],
  speciesLineageId: BattleSpeciesLineageId | undefined,
): readonly BattleCreatureSpecialSense[] {
  if (
    (unit.kind !== "class_feature" && unit.kind !== "species_trait") ||
    (unit.kind === "class_feature" && !("className" in unit)) ||
    passiveUnitIsLimited(unit) ||
    !classFeatureAcquired(unit, classLevels)
  ) {
    return [];
  }
  return battleUnitPassiveGrants({ unit, speciesLineageId }).flatMap((grant) =>
    grant.kind === "grant_sense" && grant.rangeFeet > 0
      ? [grantedSense(grant)]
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
  const presentation = combatantStatBlockPresentation(context, combatant);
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
  communication: StatBlockCommunication | SummonedCreatureCommunication,
): BattleStatBlockCommunicationText {
  if (communication.kind === "understands_caster_languages") {
    return { kind: "casterLanguagesReference" };
  }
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
