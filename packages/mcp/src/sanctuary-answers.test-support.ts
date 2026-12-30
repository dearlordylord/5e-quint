// The table's answers to the Wisdom save that Sanctuary asks of a creature
// that targets the warded one with an attack roll.
import { Schema } from "effect";
import { expect } from "vitest";
import { createsCharacter } from "./character-over-tools.test-support.ts";
import { attacksFrom } from "./damage-reaction-answers.test-support.ts";
import { familiarTouchRequestOf } from "./familiar-touch-answers.test-support.ts";
import type {
  Answer,
  Json,
  Table,
} from "./damage-reaction-table.test-support.ts";

const SanctuaryQuestionSchema = Schema.Struct({
  kind: Schema.Literal("targetingSaveInterdictionOutcome"),
  choices: Schema.Array(Schema.String),
});
const WeaponWardSchema = Schema.Struct({
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: Schema.Record(Schema.String, Schema.Unknown),
  }),
});

/** The Sanctuary question, with the creatures it offers as new targets. */
export const sanctuaryQuestion = (hole: unknown) =>
  Schema.decodeUnknownSync(SanctuaryQuestionSchema)(hole);

const failsWith = (failedOutcome: Json): Json => ({
  value: {
    succeeded: false,
    d20TestRoll: { tag: "single", naturalD20: 2 },
    failedOutcome,
  },
});

/**
 * The save fails, and the attacker turns to this creature, which the table
 * places this many feet away.
 */
export const newTarget = (
  hole: unknown,
  targetId: string,
  distanceFeet: number,
): Json => {
  const { attack } = Schema.decodeUnknownSync(WeaponWardSchema)(hole);
  return failsWith({
    kind: "newTarget",
    replacementTargetKind: "attackRoll",
    targetId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId: attack.actorId,
        targetId,
        distanceFeet,
        ...attack.selection,
      },
    ],
  });
};

const SpellWardSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/**
 * The save fails, and the caster turns the spell attack to this creature,
 * which the table places this many feet away with no cover.
 */
export const newSpellTarget = (
  hole: unknown,
  targetId: string,
  distanceFeet: number,
): Json => {
  const { casterId, sourceProcedureRef } =
    Schema.decodeUnknownSync(SpellWardSchema)(
      hole,
    ).spellTargetSpatialFactRequest;
  return failsWith({
    kind: "newTarget",
    replacementTargetKind: "attackRoll",
    targetId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId,
        targetId,
        sourceProcedureRef,
        distanceFeet,
        cover: "none",
      },
      {
        kind: "rangedAttackEnemyProximity",
        attackerId: casterId,
        procedureRef: sourceProcedureRef,
        enemies: [],
      },
    ],
  });
};

const TouchWardSchema = Schema.Struct({
  replacementTargetKind: Schema.Literals(["attackRoll", "nonAttack"]),
});

/**
 * The save fails, and the familiar delivers the Touch spell to this creature
 * instead, with the facts that `facts` gives for the familiar's fact.
 */
export const newFamiliarTouchTarget = (
  hole: unknown,
  targetId: string,
  facts: (touch: Json) => readonly Json[] = (touch) => [touch],
): Json =>
  failsWith({
    kind: "newTarget",
    replacementTargetKind:
      Schema.decodeUnknownSync(TouchWardSchema)(hole).replacementTargetKind,
    targetId,
    spatialFacts: facts({ ...familiarTouchRequestOf(hole), targetId }),
  });

/**
 * The save fails, and the familiar touches this creature instead. Reports what
 * `reports` says.
 */
export const turnsTouchTo =
  (
    targetId: string,
    reports: (hole: Json) => readonly Json[] = () => [],
  ): Answer =>
  (hole) =>
    hole.kind === "targetingSaveInterdictionOutcome"
      ? newFamiliarTouchTarget(hole, targetId, (touch) => [
          touch,
          ...reports(hole),
        ])
      : undefined;

export const turnsSpellTo =
  (targetId: string, distanceFeet: number): Answer =>
  (hole) =>
    hole.kind === "targetingSaveInterdictionOutcome"
      ? newSpellTarget(hole, targetId, distanceFeet)
      : undefined;

/** A failed save with no word on what the attacker does then. */
export const FAILS_WITHOUT_OUTCOME: Json = {
  value: { succeeded: false, d20TestRoll: { tag: "single", naturalD20: 2 } },
};

export const turnsTo =
  (targetId: string, distanceFeet: number): Answer =>
  (hole) =>
    hole.kind === "targetingSaveInterdictionOutcome"
      ? newTarget(hole, targetId, distanceFeet)
      : undefined;

/** The save succeeds, and the attack goes on. */
export const passesTheSave: Answer = (hole) =>
  hole.kind === "targetingSaveInterdictionOutcome"
    ? {
        value: {
          succeeded: true,
          d20TestRoll: { tag: "single", naturalD20: 19 },
        },
      }
    : undefined;

export const losesTheAttack: Answer = (hole) =>
  hole.kind === "targetingSaveInterdictionOutcome"
    ? failsWith({ kind: "loseAttackOrSpell" })
    : undefined;

const SpellTargetListSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** The Cleric casts Sanctuary on this creature, within the spell's range. */
export const wards =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { casterId, sourceProcedureRef } = Schema.decodeUnknownSync(
      SpellTargetListSchema,
    )(hole).spellTargetSpatialFactRequest;
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellTarget", casterId, targetId, sourceProcedureRef },
      ],
    };
  };

const LandingSchema = Schema.Struct({
  attack: Schema.Struct({
    actorId: Schema.String,
    selection: Schema.Struct({ procedureRef: Schema.String }),
    requiresThrownWeaponLanding: Schema.Literal(true),
  }),
});
/** Throws at the creature; the weapon lands beside it. */
export const throwsAt = (targetId: string, distanceFeet: number): Answer =>
  attacksFrom(targetId, distanceFeet, (hole) => {
    const { attack } = Schema.decodeUnknownSync(LandingSchema)(hole);
    return [
      {
        kind: "thrownWeaponLanding",
        attackerId: attack.actorId,
        procedureRef: attack.selection.procedureRef,
        positionId: "beside-the-target",
      },
    ];
  });

const QuestionSchema = Schema.Struct({
  kind: Schema.String,
  holeId: Schema.String,
});
const OpenSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          holes: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
        }),
      }),
    }),
  }),
});
export async function openQuestion(table: Table): Promise<Json> {
  const { json } = await table.call("read_battle_state", {});
  const [hole] =
    Schema.decodeUnknownSync(OpenSchema)(json).operation.result.envelope
      .frontier.holes;
  if (!Schema.is(QuestionSchema)(hole)) throw new Error("No question is open.");
  return hole;
}

const InvalidSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.Struct({
        tag: Schema.Literal("invalid"),
        message: Schema.String,
      }),
    }),
  }),
});
const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ message: Schema.String }),
    }),
  }),
});

/** Gives a wrong answer to the open question; the question stays open. */
export async function refusal(table: Table, fill: Json): Promise<string> {
  const { kind, holeId } = Schema.decodeUnknownSync(QuestionSchema)(
    await openQuestion(table),
  );
  const { json, refused } = await table.tries({ kind, holeId, ...fill });
  expect(
    Schema.decodeUnknownSync(QuestionSchema)(await openQuestion(table)).holeId,
  ).toBe(holeId);
  return refused
    ? Schema.decodeUnknownSync(RefusedSchema)(json).operation.result.details
        .message
    : Schema.decodeUnknownSync(InvalidSchema)(json).operation.result.result
        .message;
}

/** A Cleric made with the creation tools, with Sanctuary prepared. */
export const createsSanctuaryCleric = (table: Table, name: string) =>
  createsCharacter(table, {
    name,
    classPath: ["class_cleric"],
    abilityScores: { str: 8, dex: 12, con: 14, int: 10, wis: 15, cha: 13 },
    options: [
      "background_acolyte",
      "species_human",
      "two_and_one:wis:cha",
      "sanctuary",
      "bless",
      "cure_wounds",
      "guiding_bolt",
    ],
  });

/** Starts a battle of a Sanctuary Cleric ("cleric") and an Ogre ("ogre"). */
export async function startsClericAndOgreBattle(
  table: Table,
  battleId: string,
): Promise<void> {
  const cleric = await createsSanctuaryCleric(table, "cleric");
  const { refused, text } = await table.call("start_battle", {
    battleId,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: cleric,
        combatantId: "cleric",
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: "ogre",
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

const ReadyHoleSchema = Schema.Struct({
  kind: Schema.Literal("readyDeclaration"),
  responseChoices: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});
/** Readies an attack for a trigger the table reports later. */
export const readiesAttack: Answer = (hole) =>
  Schema.is(ReadyHoleSchema)(hole)
    ? {
        value: {
          trigger: "The Cleric casts a spell",
          response: hole.responseChoices.find(({ kind }) => kind === "attack"),
        },
      }
    : undefined;

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.optional(Schema.Unknown),
    }),
  }),
  chatGptBattleOperations: Schema.optional(
    Schema.Struct({ cancellation: Schema.optional(Schema.Unknown) }),
  ),
});

/**
 * A Reaction's question can't be cancelled: the tools say that cancelling is
 * unavailable, and a call to cancel is refused.
 */
export async function cannotCancel(table: Table): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const offered = Schema.decodeUnknownSync(CancellationSchema)(json);
  const { chatGptBattleOperations } = offered;
  for (const cancellation of [
    offered.operation.result.actionCancellation,
    ...(chatGptBattleOperations === undefined
      ? []
      : [chatGptBattleOperations.cancellation]),
  ]) {
    expect(cancellation).toMatchObject({ kind: "unavailable" });
  }
  const cancelled = await table.call("cancel_battle_action", {
    expectedSelectionId: "battle-action-selection:1",
  });
  expect(cancelled.refused, cancelled.text).toBe(true);
}

/**
 * Nothing the tools say of the open question offers a new target: the attack
 * has no other creature to turn to.
 */
export async function offersNoNewTarget(table: Table): Promise<void> {
  const { text } = await table.call("read_battle_state", {});
  expect(text).not.toContain("newTarget");
}
