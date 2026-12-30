// The table's answers when the question lists them, or asks how things are.
import { DIRECTION } from "./areas.test-support.ts";
import {
  anything,
  eitherPlay,
  PICKED,
  type Asked,
} from "./facts.test-support.ts";
import type { Handling } from "./handling.test-support.ts";

export const damageTypeChoice = ({
  holeId,
  choices,
}: Asked<"damageTypeChoice">): Handling =>
  anything(
    choices.map((value) => ({ kind: "damageTypeChoice", holeId, value })),
  );
export const abilityChoice = ({
  holeId,
  choices,
}: Asked<"abilityChoice">): Handling =>
  anything(choices.map((value) => ({ kind: "abilityChoice", holeId, value })));
export const conditionChoice = ({
  holeId,
  choices,
}: Asked<"conditionChoice">): Handling =>
  anything(
    choices.map((value) => ({ kind: "conditionChoice", holeId, value })),
  );
export const skillChoice = ({
  holeId,
  choices,
}: Asked<"skillChoice">): Handling =>
  anything(choices.map((value) => ({ kind: "skillChoice", holeId, value })));

export const compelledBehaviorOptionChoice = ({
  holeId,
  choices,
}: Asked<"compelledBehaviorOptionChoice">): Handling =>
  eitherPlay(
    choices.map((value) => ({
      kind: "compelledBehaviorOptionChoice",
      holeId,
      value,
    })),
  );
export const spellCurseChoice = ({
  holeId,
  choices,
}: Asked<"spellCurseChoice">): Handling =>
  eitherPlay(
    choices.map((value) => ({ kind: "spellCurseChoice", holeId, value })),
  );
export const spellShapeShiftFormChoice = ({
  holeId,
  choices,
}: Asked<"spellShapeShiftFormChoice">): Handling =>
  eitherPlay(
    choices.map(({ statBlockId }) => ({
      kind: "spellShapeShiftFormChoice",
      holeId,
      value: statBlockId,
    })),
  );
export const selfTransformationModeChoice = ({
  holeId,
  choices,
}: Asked<"selfTransformationModeChoice">): Handling =>
  eitherPlay(
    choices.map((value) => ({
      kind: "selfTransformationModeChoice",
      holeId,
      value,
    })),
  );
export const targetAbilityChoices = ({
  holeId,
  choices,
}: Asked<"targetAbilityChoices">): Handling =>
  anything(
    choices.map((ability) => ({
      kind: "targetAbilityChoices",
      holeId,
      value: { choices: [{ targetId: PICKED, ability }] },
    })),
  );

export const areaWindStrength = ({
  holeId,
}: Asked<"areaWindStrength">): Handling =>
  anything(
    (["strong", "notStrong"] as const).map((kind) => ({
      kind: "areaWindStrength",
      holeId,
      value: { kind },
    })),
  );

export const temporaryAbilityCheckRollModeActiveEffectCount = ({
  holeId,
}: Asked<"temporaryAbilityCheckRollModeActiveEffectCount">): Handling =>
  anything([
    {
      kind: "temporaryAbilityCheckRollModeActiveEffectCount",
      holeId,
      value: { activeOneMinuteEffectCount: 0 },
    },
  ]);

export const directionalPersistentAreaDirectionChoice = ({
  holeId,
}: Asked<"directionalPersistentAreaDirectionChoice">): Handling =>
  anything([
    {
      kind: "directionalPersistentAreaDirectionChoice",
      holeId,
      value: { directionId: DIRECTION },
    },
  ]);
export const directedMoveDirectionChoice = ({
  holeId,
}: Asked<"directedMoveDirectionChoice">): Handling =>
  anything([
    {
      kind: "directedMoveDirectionChoice",
      holeId,
      value: { directionId: DIRECTION },
    },
  ]);
export const persistentAreaSourceTurnStrike = ({
  holeId,
  candidateTargetIds,
}: Asked<"persistentAreaSourceTurnStrike">): Handling =>
  anything([
    ...candidateTargetIds.map((targetId) => ({
      kind: "persistentAreaSourceTurnStrike" as const,
      holeId,
      value: { kind: "strikesEnemyWithinReach" as const, targetId },
    })),
    ...(["noEnemyWithinReach", "casterTooFarAway"] as const).map((kind) => ({
      kind: "persistentAreaSourceTurnStrike" as const,
      holeId,
      value: { kind },
    })),
  ]);
export const persistentAreaSourceTurnTranslation = ({
  holeId,
}: Asked<"persistentAreaSourceTurnTranslation">): Handling =>
  anything([
    {
      kind: "persistentAreaSourceTurnTranslation",
      holeId,
      value: { affectedCombatantIdsInResolutionOrder: [] },
    },
  ]);

export const helpAbilityCheckDecision = ({
  holeId,
  allyChoices: [allyId],
  skillChoices: [skill],
}: Asked<"helpAbilityCheckDecision">): Handling =>
  anything([
    {
      kind: "helpAbilityCheckDecision",
      holeId,
      allyId,
      skill,
      allyCanBeAssisted: true,
    },
  ]);
