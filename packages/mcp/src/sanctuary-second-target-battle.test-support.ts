// A Cleric with Sanctuary, a Wizard with Shield or a Warlock with Hellish
// Rebuke, and the Ogres that a Cleave or a Horde Breaker attack strikes. The
// Cleric acts first.
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  type ClassLevelPathScenario,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { CLASS_PREPARED_SPELL_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  greataxeBarbarian,
  hordeBreakerRanger,
} from "./attack-sequence-battle.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";
import {
  OGRE,
  SECOND_OGRE,
  WARLOCK,
} from "./damage-reaction-table.test-support.ts";

export const CLERIC = "cleric";
export const WIZARD = "wizard";

/** The path with this spell prepared, or chosen, in place of that one. */
export const preparing = (
  scenario: ClassLevelPathScenario,
  spell: string,
  inPlaceOf: string,
  choiceKey: string = CLASS_PREPARED_SPELL_CHOICE_KEY,
): ClassLevelPathScenario => ({
  ...scenario,
  levels: {
    ...scenario.levels,
    8: {
      choices: scenario.levels[8].choices.map((choice) =>
        choice.choiceKey === choiceKey
          ? {
              ...choice,
              optionIds: choice.optionIds.map((id) =>
                id === inPlaceOf ? spell : id,
              ),
            }
          : choice,
      ),
    },
  },
});

export const sheet = (
  id: string,
  build: Parameters<typeof characterSheet>[0]["build"],
  initiative: number,
) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build,
    initiative,
    unitLibrary,
  });

const BYSTANDERS = {
  [WIZARD]: wizardLevelPathScenario,
  [WARLOCK]: preparing(
    warlockLevelPathScenario,
    "hellish_rebuke",
    "charm_person",
  ),
};

/**
 * The Cleric 9, then the attacker, then a Wizard 9 who prepared Shield or a
 * Warlock 9 who prepared Hellish Rebuke, then the Ogre that the attacker
 * strikes first and the Ogre beside it.
 */
export const sanctuaryAndSecondTarget = (
  use: "Cleave" | "Horde Breaker",
  bystander: keyof typeof BYSTANDERS = WIZARD,
) =>
  battleOf({
    battleIdText: "battle:sanctuary-second-target",
    characters: [
      sheet(
        CLERIC,
        createClassLevelPathBuild(
          preparing(clericLevelPathScenario, "sanctuary", "command"),
          unitLibrary,
          9,
        ),
        30,
      ),
      use === "Cleave" ? greataxeBarbarian() : hordeBreakerRanger(),
      sheet(
        bystander,
        createClassLevelPathBuild(BYSTANDERS[bystander], unitLibrary, 9),
        15,
      ),
    ],
    monsters: [ogre(OGRE, 10), ogre(SECOND_OGRE, 9)],
  });

const WardSchema = Schema.Struct({
  kind: Schema.Literal("targetingSaveInterdictionOutcome"),
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: Schema.Record(Schema.String, Schema.Unknown),
  }),
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});

/**
 * The save fails, and the attacker turns its second attack to this creature,
 * 5 feet away. With `beside`, the table says it stands where the use's second
 * target must. Reports what `reports` says.
 */
export const secondTargetTurnsTo = (
  hole: Json,
  targetId: string,
  beside = true,
  reports: (hole: Json) => readonly Json[] = () => [],
): Json => {
  const { attack, targetSpatialFactRequest } =
    Schema.decodeUnknownSync(WardSchema)(hole);
  return {
    value: {
      succeeded: false,
      d20TestRoll: { tag: "single", naturalD20: 2 },
      failedOutcome: {
        kind: "newTarget",
        replacementTargetKind: "attackRoll",
        targetId,
        spatialFacts: [
          {
            kind: "attackTargetDistance",
            actorId: attack.actorId,
            targetId,
            distanceFeet: 5,
            ...attack.selection,
          },
          ...(beside
            ? [{ ...targetSpatialFactRequest, secondTargetId: targetId }]
            : []),
          ...reports(hole),
        ],
      },
    },
  };
};

export const turnsSecondTo =
  (targetId: string, reports?: (hole: Json) => readonly Json[]): Answer =>
  (hole) =>
    Schema.is(WardSchema)(hole)
      ? secondTargetTurnsTo(hole, targetId, true, reports)
      : undefined;
