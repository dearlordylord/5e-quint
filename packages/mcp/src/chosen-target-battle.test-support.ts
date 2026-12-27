// Battles in which a feature or an action chooses a creature that the table places,
// and the answer of a host that knows only what the question says.
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import {
  type ClassLevelPathScenario,
  type ComparedClassLevel,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { fighterLevelPathScenario } from "../../character-creation-runtime/src/fighter-level-path-scenario.test-support.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { sorcererLevelPathScenario } from "../../character-creation-runtime/src/sorcerer-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  type Table,
} from "./damage-reaction-table.test-support.ts";

const SCENARIOS = {
  bard: bardLevelPathScenario,
  cleric: clericLevelPathScenario,
  fighter: fighterLevelPathScenario,
  monk: monkLevelPathScenario,
  sorcerer: sorcererLevelPathScenario,
  wizard: wizardLevelPathScenario,
} as const satisfies Record<string, ClassLevelPathScenario>;
type Hero = keyof typeof SCENARIOS;

/** Created characters of level 9 or 10, who act in this order, and an Ogre who acts last. */
export const createdBattle = (
  order: readonly Hero[],
  {
    level = 10,
    currentHp = {},
  }: {
    readonly level?: ComparedClassLevel;
    readonly currentHp?: Partial<Record<Hero, number>>;
  } = {},
) =>
  battleOf({
    battleIdText: "battle:chosen-target",
    characters: order.map((name, index) => {
      const hitPoints = currentHp[name];
      return characterSheet({
        characterIdText: `character:${name}`,
        combatantId: combatantId(name),
        build: createClassLevelPathBuild(SCENARIOS[name], unitLibrary, level),
        initiative: 20 - index,
        ...(hitPoints === undefined ? {} : { currentHp: hitPoints }),
        unitLibrary,
      });
    }),
    monsters: [ogre(OGRE, 1)],
  });

const isFact = (request: unknown): request is Json =>
  typeof request === "object" && request !== null;

/**
 * Chooses the creature and gives back the facts that the question names, with
 * the creature's id. It answers no question that names none.
 */
export const choosesAsAsked =
  (
    targetId: string,
    {
      hears = true,
      idField = "targetId",
    }: { readonly hears?: boolean; readonly idField?: string } = {},
  ): Answer =>
  (hole) => {
    const {
      targetSpatialFactRequest: place,
      targetHearingFactRequest: hearing,
    } = hole;
    if (hole.kind !== "targetChoice" || !isFact(place)) return undefined;
    return {
      value: targetId,
      spatialFacts: [place, ...(hears && isFact(hearing) ? [hearing] : [])].map(
        (fact) => ({ ...fact, [idField]: targetId }),
      ),
    };
  };

const ConditionsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.String),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The conditions the battle shows on this creature. */
export const conditionsOf = async (table: Table, id: string) =>
  Schema.decodeUnknownSync(ConditionsSchema)(
    (await table.call("read_battle_state", {})).json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.conditions;
