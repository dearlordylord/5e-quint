// A battle where Warding Bond and Slow are on a Fighter, and what the table
// answers to their questions.
import { combatantId } from "@dnd/battle-runtime";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import {
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import { BattleActionCancellationGuidanceSchema } from "./battle-action-cancellation-guidance.ts";
import type {
  Answer,
  Battle,
  Table,
} from "./damage-reaction-table.test-support.ts";

export const CLERIC = "cleric";
export const WIZARD = "wizard";
export const FIGHTER = "fighter";
export const SKELETON = "skeleton";

/** A created Cleric 5 who has prepared Warding Bond. */
function wardingBondCleric() {
  const classId = classUnitId(unitId("class_cleric"));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:warding-bond-cleric",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: testProgression(unitLibrary, classId, 5),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(classId, CLASS_CANTRIP_CHOICE_KEY)]: [
          "guidance",
          "sacred_flame",
          "light",
          "thaumaturgy",
        ].map(creationChoiceOptionId),
        [testUnitChoiceSourceKey(classId, CLASS_PREPARED_SPELL_CHOICE_KEY)]: [
          "warding_bond",
          "bless",
          "cure_wounds",
          "healing_word",
          "guiding_bolt",
          "command",
          "sanctuary",
          "spiritual_weapon",
          "revivify",
        ].map(creationChoiceOptionId),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Cleric.");
  return finalized.build;
}

/** A Cleric with Warding Bond, a Wizard with Slow, a Skeleton and a Fighter 5. */
export const bondedAndSlowedFighter = (): Battle =>
  battleOf({
    battleIdText: "battle:offered-acts",
    characters: [
      characterSheet({
        characterIdText: "character:cleric",
        combatantId: combatantId(CLERIC),
        build: wardingBondCleric(),
        initiative: 25,
        unitLibrary,
      }),
      characterSheet({
        characterIdText: "character:wizard",
        combatantId: combatantId(WIZARD),
        build: levelFiveWizardBuild({ preparedSpells: [unitId("slow")] }),
        initiative: 20,
      }),
      characterSheet({
        characterIdText: "character:fighter",
        combatantId: combatantId(FIGHTER),
        build: legalFighterBuild(5),
        initiative: 10,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(SKELETON),
        15,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });

const SpellTargetSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/**
 * The Cleric touches the willing Fighter, and both wear the matching rings. The
 * question doesn't ask for the rings or the distance (#1359).
 */
export const bondsTheFighter: Answer = (hole) => {
  if (hole.kind !== "targetChoice" || hole.attack !== undefined)
    return undefined;
  const { casterId, sourceProcedureRef } =
    Schema.decodeUnknownSync(SpellTargetSchema)(
      hole,
    ).spellTargetSpatialFactRequest;
  const pair = { casterId, targetId: FIGHTER, sourceProcedureRef };
  return {
    value: FIGHTER,
    spatialFacts: [
      { kind: "spellTarget", ...pair },
      { kind: "spellTargetKnownWilling", ...pair },
      { kind: "linkedEffectPairedWornComponents", ...pair },
      { kind: "linkedEffectCreaturesDistance", ...pair, distanceFeet: 5 },
    ],
  };
};

const SeparationSchema = Schema.Struct({
  linkedEffectSeparation: Schema.Struct({
    sourceCombatantId: Schema.String,
    targetId: Schema.String,
    sourceProcedureRef: Schema.String,
    rangeFeet: Schema.Number,
  }),
});

/** The bonded creatures are farther apart than the bond reaches. */
export const areSeparated: Answer = (hole) => {
  if (hole.kind !== "targetSpatialFacts" || !("linkedEffectSeparation" in hole))
    return undefined;
  const { sourceCombatantId, targetId, sourceProcedureRef, rangeFeet } =
    Schema.decodeUnknownSync(SeparationSchema)(hole).linkedEffectSeparation;
  return {
    spatialFacts: [
      {
        kind: "linkedEffectCreaturesDistance",
        casterId: sourceCombatantId,
        targetId,
        sourceProcedureRef,
        distanceFeet: rangeFeet + 5,
      },
    ],
  };
};

/** Slow's 40-foot Cube holds only the Fighter, who fails the save. */
export const slowsTheFighter: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          area: {
            kind: "saveGatedTurnConstraintBundleArea",
            originAnchorId: WIZARD,
            affectedTargetIds: [FIGHTER],
            cubeSideFeet: 40,
            affectedCreatureWitnesses: [
              { targetId: FIGHTER, inCube: true, chosenByCaster: true },
            ],
          },
          outcomes: [
            { targetId: FIGHTER, succeeded: false, d20TestRoll: rolled(3) },
          ],
        },
      }
    : undefined;

/** The Fighter fails Slow's save at the end of its turn. */
export const failsSlowAgain: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          outcomes: [
            { targetId: FIGHTER, succeeded: false, d20TestRoll: rolled(3) },
          ],
        },
      }
    : undefined;

const rolled = (naturalD20: number) => ({ tag: "single", naturalD20 });

const OfferedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          acts: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                label: Schema.String,
                summary: Schema.String,
                subject: Schema.Unknown,
                initialHoles: Schema.optionalKey(Schema.Array(Schema.Unknown)),
              }),
            ),
          ),
        }),
      }),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      acts: Schema.Array(
        Schema.Struct({
          label: Schema.String,
          readyCalls: Schema.Array(
            Schema.Struct({ tool: Schema.String, arguments: Schema.Unknown }),
          ),
        }),
      ),
    }),
  ),
});

const StartedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
        }),
      ),
      envelope: Schema.Struct({
        frontier: Schema.Struct({ kind: Schema.String }),
      }),
    }),
  }),
});
const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: BattleActionCancellationGuidanceSchema,
    }),
  }),
});

type Offered = typeof OfferedSchema.Type;
type OfferedAct = NonNullable<
  Offered["operation"]["result"]["envelope"]["frontier"]["acts"]
>[number];

/** Each act's name, with its place among the acts of the same name. */
function namesOf(acts: readonly OfferedAct[]): readonly string[] {
  const seen = new Map<string, number>();
  return acts.map(({ label, summary }) => {
    const name = `${label}: ${summary}`;
    const nth = (seen.get(name) ?? 0) + 1;
    seen.set(name, nth);
    return `${name} #${nth}`;
  });
}

/** How the host starts an offered act, if it can start it with no answer. */
function startOf(
  offered: Offered,
  index: number,
): { readonly tool: string; readonly arguments: unknown } | undefined {
  if (offered.chatGptBattleOperations !== undefined)
    return offered.chatGptBattleOperations.acts[index]?.readyCalls[0];
  const act = offered.operation.result.envelope.frontier.acts?.[index];
  return act === undefined || (act.initialHoles ?? []).length > 0
    ? undefined
    : { tool: "resolve_battle_act", arguments: { subject: act.subject } };
}

/** The one act still to start: one that asks first, so it can be withdrawn. */
function nextToStart(offered: Offered, started: ReadonlySet<string>) {
  const acts = offered.operation.result.envelope.frontier.acts ?? [];
  const candidates = namesOf(acts)
    .map((name, index) => ({ name, index, act: acts[index] }))
    .filter(
      ({ name, act }) =>
        !started.has(name) && act !== undefined && act.label !== "End Turn",
    )
    .flatMap(({ name, index, act }) => {
      const start = startOf(offered, index);
      return start === undefined
        ? []
        : [{ name, start, asks: (act?.initialHoles ?? []).length > 0 }];
    });
  return candidates.find(({ asks }) => asks) ?? candidates[0];
}

/** Withdraws the act that is asking, as the tools offer it. */
async function withdraws(table: Table, name: string): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const guidance =
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result
      .actionCancellation;
  if (guidance.kind !== "available")
    throw new Error(`${name} can't be withdrawn: ${guidance.reason}.`);
  const { refused, text } = await table.call(guidance.tool, guidance.arguments);
  if (refused) throw new Error(`${name} wasn't withdrawn: ${text}`);
}

/**
 * Starts every act the battle offers on this turn, other than End Turn, as the
 * host would: an act that asks is withdrawn, and one that needs no answer is
 * done. The regular host can start only an act that asks nothing; ChatGPT has a
 * ready call for every act. Returns the names of the acts started.
 */
export async function startsEveryOfferedAct(
  table: Table,
): Promise<readonly string[]> {
  const started = new Set<string>();
  for (;;) {
    const offered = Schema.decodeUnknownSync(OfferedSchema)(
      (await table.call("discover_battle_acts", {})).json,
    );
    const next = nextToStart(offered, started);
    if (next === undefined) return [...started];
    started.add(next.name);
    const { refused, text, json } = await table.call(
      next.start.tool,
      Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Unknown))(
        next.start.arguments,
      ),
    );
    if (refused) throw new Error(`${next.name} was refused: ${text}`);
    const { result, envelope } =
      Schema.decodeUnknownSync(StartedSchema)(json).operation.result;
    if (result?.tag === "invalid")
      throw new Error(`${next.name} was refused: ${result.message}`);
    if (envelope.frontier.kind !== "acts") await withdraws(table, next.name);
  }
}
