// Punch and Grab after a use that moved its target asks how far the target is now.
// .references/srd-5.2.1/feats.md:77 (Grappler): "When you hit a creature with an
// Unarmed Strike as part of the Attack action on your turn, you can use both the
// Damage and the Grapple option." classes.md:310 (Forceful Blow): "The target
// is pushed 15 feet straight away from you."
import { combatantId } from "@dnd/battle-runtime";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  hitsRecklessly,
  noting,
  rollsTwos,
  usesBrutalStrike,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Json,
  OGRE,
  SURFACES,
  Table,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";

const GRAPPLER_CHOICES: Readonly<Record<string, string>> = {
  [CLASS_FEATURE_FEAT_CHOICE_KEY]: "feat_grappler",
  [CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY]:
    "ability_score:str:+1:max20",
};

/** A Barbarian 10 who took Grappler at level 4, on its turn before an Ogre's. */
const grapplerAndOgre = () =>
  battleOf({
    battleIdText: "battle:punch-and-grab",
    characters: [
      characterSheet({
        characterIdText: "character:barbarian",
        combatantId: combatantId(BARBARIAN),
        build: createClassLevelPathBuild(
          {
            ...barbarianLevelPathScenario,
            levels: {
              ...barbarianLevelPathScenario.levels,
              8: {
                choices: barbarianLevelPathScenario.levels[8].choices.map(
                  (choice) => {
                    const chosen =
                      choice.unitId ===
                        "barbarian_ability_score_improvement_l4" &&
                      choice.grantLevel === undefined
                        ? GRAPPLER_CHOICES[choice.choiceKey]
                        : undefined;
                    return chosen === undefined
                      ? choice
                      : { ...choice, optionIds: [chosen] };
                  },
                ),
              },
            },
          },
          unitLibrary,
          10,
        ),
        initiative: 20,
        unitLibrary,
      }),
    ],
    monsters: [ogre(OGRE, 10)],
  });

const OrderHoleSchema = Schema.Struct({
  kind: Schema.Literal("simultaneousEffectOrder"),
  effects: Schema.Array(
    Schema.Struct({
      kind: Schema.String,
      label: Schema.String,
      useRef: Schema.optionalKey(Schema.String),
    }),
  ),
});

/** Brutal Strike's push comes before everything else at the hit. */
const pushesFirst: Answer = (hole) => {
  if (!Schema.is(OrderHoleSchema)(hole)) return undefined;
  const isPush = ({ label }: { readonly label: string }) =>
    label === "Brutal Strike";
  return {
    value: {
      effects: [
        ...hole.effects.filter(isPush),
        ...hole.effects.filter((effect) => !isPush(effect)),
      ].map(({ kind, useRef }) =>
        useRef === undefined ? { kind } : { kind, useRef },
      ),
    },
  };
};

const usesForcefulBlow: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" &&
  Array.isArray(hole.choices) &&
  hole.choices.includes("forceful_blow")
    ? { value: "forceful_blow" }
    : undefined;

const usesPunchAndGrab: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" && hole.label === "Punch and Grab"
    ? { value: "use" }
    : undefined;

/** The Barbarian doesn't follow the pushed Ogre. */
const staysPut: Answer = (hole) =>
  hole.kind === "unitFeatureDecision" ? { value: "decline" } : undefined;

const AskedAgainSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});

const isNowAt =
  (distanceFeet: number): Answer =>
  (hole) =>
    Schema.is(AskedAgainSchema)(hole)
      ? {
          value: OGRE,
          spatialFacts: [
            { ...hole.targetSpatialFactRequest, targetId: OGRE, distanceFeet },
          ],
        }
      : undefined;

const isGrappled: Answer = (hole) =>
  hole.kind === "grappleOutcome"
    ? { value: { succeeded: false, withoutRoll: true } }
    : undefined;

describe.each(SURFACES)(
  "Punch and Grab after a push on the %s surface",
  (surface) => {
    it.each([
      { stands: "15 feet farther away", distanceFeet: 20, grappled: false },
      {
        stands: "against a wall within reach",
        distanceFeet: 5,
        grappled: true,
      },
    ])(
      "grapples a target $stands: $grappled",
      async ({ distanceFeet, grappled }) => {
        await Table.play(surface, grapplerAndOgre(), async (table) => {
          const questions: Json[] = [];
          const struck = await table.act(
            ({ summary }) => summary.includes("with Unarmed Strike"),
            [
              noting(questions),
              isNowAt(distanceFeet),
              attacksFrom(OGRE, 5),
              usesBrutalStrike,
              hitsRecklessly("normal"),
              pushesFirst,
              usesForcefulBlow,
              usesPunchAndGrab,
              staysPut,
              ...(grappled ? [isGrappled] : []),
              ifAsked(rollsTwos),
            ],
          );
          expect(questions.some(({ kind }) => kind === "grappleOutcome")).toBe(
            grappled,
          );
          const { combatants } = struck.operation.result.envelope.checkpoint;
          expect(
            combatants
              .find(({ combatantId: id }) => id === OGRE)
              ?.conditions.includes("grappled"),
          ).toBe(grappled);
          await table.goesOn();
        });
      },
    );
  },
);
