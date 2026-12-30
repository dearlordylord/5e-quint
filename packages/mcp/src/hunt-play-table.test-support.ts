// A table that plays whole battles through the public tools: characters made
// with the creation tools against Stat Blocks, answers given one question at a
// time in the order the rules ask them, and the state read back after each act.
import { Schema } from "effect";
import { expect } from "vitest";
import {
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import { inTurn } from "./damage-reaction-answers.test-support.ts";
import type {
  Answer,
  Json,
  Table,
} from "./damage-reaction-table.test-support.ts";

export const WHOLE_BATTLE_TIMEOUT = 300_000;

export type Monster = {
  readonly id: string;
  readonly statBlock: string;
  readonly ammunition?: "arrow" | "bolt";
  readonly size?: string;
};
type Seat = { readonly initiative: number } & (
  | { readonly hero: CharacterWishes }
  | { readonly monster: Monster }
);

async function combatant(table: Table, seat: Seat): Promise<Json> {
  if ("hero" in seat)
    return {
      kind: "characterSession",
      characterId: await createsCharacter(table, seat.hero),
      combatantId: seat.hero.name,
      initiative: seat.initiative,
      ammunitionStocks: [],
    };
  const { id, statBlock, ammunition, size } = seat.monster;
  return {
    kind: "statBlock",
    statBlockId: `stat_block_${statBlock}`,
    combatantId: id,
    initiative: seat.initiative,
    ammunitionStocks:
      ammunition === undefined ? [] : [{ ammunition, remaining: 10 }],
    admissionSource: { kind: "encounterParticipant" },
    ...(size === undefined ? {} : { size }),
  };
}

/** The table makes its characters and starts the battle. */
export async function sitsDown(
  table: Table,
  seats: readonly Seat[],
): Promise<void> {
  const initialCombatants: Json[] = [];
  for (const seat of seats)
    initialCombatants.push(await combatant(table, seat));
  await table.played("start_battle", {
    battleId: "battle:public-play",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants,
  });
}

const StateSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          kind: Schema.String,
          holes: Schema.optionalKey(
            Schema.Array(Schema.Struct({ kind: Schema.String })),
          ),
          decisionHole: Schema.optionalKey(
            Schema.Struct({
              trigger: Schema.String,
              eligibleResponders: Schema.Array(Schema.String),
            }),
          ),
        }),
        checkpoint: Schema.Struct({
          round: Schema.Number,
          currentActorId: Schema.String,
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              hp: Schema.Number,
              armorClass: Schema.Number,
              conditions: Schema.Array(Schema.String),
              concentrating: Schema.Boolean,
              reactionAvailable: Schema.Boolean,
              movement: Schema.Struct({
                speedFeet: Schema.Number,
                spentFeet: Schema.Number,
              }),
              origin: Schema.Struct({
                spellcasting: Schema.optionalKey(
                  Schema.NullOr(
                    Schema.Struct({
                      spellSlots: Schema.Array(
                        Schema.Struct({
                          spellLevel: Schema.Number,
                          count: Schema.Number,
                          expended: Schema.Number,
                        }),
                      ),
                    }),
                  ),
                ),
              }),
            }),
          ),
        }),
      }),
    }),
  }),
});

type Standing = {
  readonly hp?: number;
  readonly ac?: number;
  readonly conditions?: readonly string[];
  readonly reaction?: boolean;
  readonly concentrating?: boolean;
  readonly spentFeet?: number;
  readonly speedFeet?: number;
  /** Spell slots left, from level 1 up. */
  readonly slots?: readonly number[];
};
type Expected = {
  readonly turn?: string;
  readonly round?: number;
  /** What comes next: `acts`, the kind of the open question, or who may react to what. */
  readonly next?: string;
} & { readonly [id: string]: Standing | string | number | undefined };

const nextOf = ({
  kind,
  holes,
  decisionHole,
}: (typeof StateSchema.Type)["operation"]["result"]["envelope"]["frontier"]) =>
  decisionHole === undefined
    ? (holes?.[0]?.kind ?? kind)
    : `${decisionHole.eligibleResponders.join()} on ${decisionHole.trigger}`;

/** Reads the game back and compares it with what the rules say it is now. */
export async function stands(table: Table, expected: Expected): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const { frontier, checkpoint } =
    Schema.decodeUnknownSync(StateSchema)(json).operation.result.envelope;
  const { turn, round, next, ...creatures } = expected;
  const real: Record<string, unknown> = {};
  const wanted: Record<string, unknown> = { ...creatures };
  for (const [name, value, now] of [
    ["turn", turn, checkpoint.currentActorId],
    ["round", round, checkpoint.round],
    ["next", next, nextOf(frontier)],
  ] as const) {
    if (value === undefined) continue;
    real[name] = now;
    wanted[name] = value;
  }
  for (const [id, standing] of Object.entries(creatures)) {
    const creature = checkpoint.combatants.find(
      ({ combatantId }) => combatantId === id,
    );
    if (creature === undefined || typeof standing !== "object")
      throw new Error(`Nobody is called ${id}.`);
    const now = {
      hp: creature.hp,
      ac: creature.armorClass,
      conditions: [...creature.conditions].sort(),
      reaction: creature.reactionAvailable,
      concentrating: creature.concentrating,
      spentFeet: creature.movement.spentFeet,
      speedFeet: creature.movement.speedFeet,
      slots: (creature.origin.spellcasting?.spellSlots ?? []).map(
        ({ count, expended }) => count - expended,
      ),
    };
    real[id] = Object.fromEntries(
      Object.entries(now).filter(([field]) => field in standing),
    );
  }
  expect(real).toEqual(wanted);
}

/** Takes the act whose label or summary says this, and answers what it asks, in this order and nothing else. */
export const takes = (
  table: Table,
  says: string,
  ...answers: readonly Answer[]
): Promise<Played> =>
  table.act(
    ({ label, summary }) => summary === says || label === says,
    answers.length === 0 ? [] : [inTurn(...answers)],
  );

/** Nobody is offered this act now. */
export async function isNotOffered(table: Table, says: string): Promise<void> {
  expect(
    (await table.acts())
      .map(({ summary }) => summary)
      .filter((summary) => summary.includes(says)),
  ).toEqual([]);
}

/**
 * Takes the act and gives a wrong answer after `before`. The tools say why, the
 * question stays open or nothing has begun, and the right answers go on.
 */
export async function corrects(
  table: Table,
  says: string,
  {
    before = [],
    wrong,
    why,
    after,
  }: {
    readonly before?: readonly Answer[];
    readonly wrong: Answer;
    readonly why: string;
    readonly after: readonly Answer[];
  },
): Promise<Played> {
  await expect(takes(table, says, ...before, wrong)).rejects.toThrow(why);
  const now = await table.played("read_battle_state", {});
  return now.operation.result.envelope.frontier.kind === "holes"
    ? table.settle(now, [inTurn(...after)])
    : takes(table, says, ...before, ...after);
}

/** The offer of one of several Reactions that differ only in their target. */
export function offersAt(offered: Played, targetId: string): Played {
  const { result } = offered.operation;
  const { frontier } = result.envelope;
  const calls = offered.chatGptBattleOperations?.readyCalls;
  return {
    ...offered,
    operation: {
      ...offered.operation,
      result: {
        ...result,
        envelope: {
          ...result.envelope,
          frontier: {
            ...frontier,
            choices: (frontier.choices ?? []).filter(
              ({ choice }) => choice?.subject?.targetId === targetId,
            ),
          },
        },
      },
    },
    ...(calls === undefined
      ? {}
      : {
          chatGptBattleOperations: {
            readyCalls: calls.filter((call) =>
              JSON.stringify(call.arguments).includes(
                `"targetId":"${targetId}"`,
              ),
            ),
          },
        }),
  };
}

/** The server stops at the open Reaction, and a new one opens the saved game there. */
export async function reopensAt(table: Table): Promise<Played> {
  const { json: before } = await table.call("read_battle_state", {});
  await table.reopen();
  const { json: after } = await table.call("read_battle_state", {});
  expect(after).toEqual(before);
  return table.played("read_battle_state", {});
}

/** The attack roll: this d20, or two of it, plus the bonus the question names. */
export const d20 =
  (face: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll" && typeof hole.attackBonus === "number"
      ? {
          value: {
            total: face + hole.attackBonus,
            d20TestRoll:
              hole.rollMode === "advantage" || hole.rollMode === "disadvantage"
                ? {
                    tag: "multiple",
                    first: face,
                    second: face,
                    rollMode: hole.rollMode,
                  }
                : { tag: "single", naturalD20: face },
          },
        }
      : undefined;

/** The damage or healing dice, a group for each kind of die the question lists. */
export const dice =
  (...groups: readonly (readonly number[])[]): Answer =>
  (hole) =>
    hole.kind === "rolledDice"
      ? { value: groups.map((results) => ({ results })) }
      : undefined;

const answersKind =
  (kind: string, fill: Json): Answer =>
  (hole) =>
    hole.kind === kind ? fill : undefined;

export const isOrdinaryDamage = answersKind("attackDamageDisposition", {
  value: { kind: "ordinaryDamage" },
});
export const rollsDeathSave = (face: number) =>
  answersKind("deathSavingThrow", { value: face });
/** Declines or takes a use that the hit's question offers by this name. */
export const decides =
  (name: string, value: "use" | "decline"): Answer =>
  (hole) =>
    hole.kind === "triggeredUseDecision" && String(hole.label).includes(name)
      ? { value }
      : undefined;

type Leaves = {
  readonly reactorId: string;
  readonly distanceFeet: number;
};
type Steps = {
  readonly distanceFeet: number;
  readonly difficultTerrain?: "tableTerrain";
};
/** Walks these stretches, out of these reaches. */
export const walksAlong = (
  steps: readonly Steps[],
  {
    leaves = [],
    drags = [],
  }: {
    readonly leaves?: readonly Leaves[];
    readonly drags?: readonly string[];
  } = {},
): Answer =>
  answersKind("movement", {
    value: {
      speedKind: "walk",
      path: steps.map((step) => ({
        activity: "ordinary",
        difficultTerrain: "none",
        movesCloserThroughDirectionalArea: false,
        draggedGrappledTargetIds: drags,
        ...step,
      })),
      provokedOpportunityAttacks: leaves,
    },
  });
/** Walks this far over open ground, out of these reaches. */
export const walks = (
  distanceFeet: number,
  options?: Parameters<typeof walksAlong>[1],
): Answer => walksAlong([{ distanceFeet }], options);

const SheetSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      detail: Schema.Struct({
        sheetProjection: Schema.Struct({
          currentHp: Schema.Number,
          spellSlots: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({ count: Schema.Number, expended: Schema.Number }),
            ),
          ),
          pactSlots: Schema.optionalKey(
            Schema.NullOr(
              Schema.Struct({ count: Schema.Number, expended: Schema.Number }),
            ),
          ),
        }),
      }),
    }),
  }),
});
/** The battle ends, and each sheet keeps these Hit Points and slots. */
export async function endsBattle(
  table: Table,
  sheets: Readonly<
    Record<string, { readonly hp: number; readonly slots?: readonly number[] }>
  >,
): Promise<void> {
  const { refused, text } = await table.call("end_battle", {});
  expect(refused, text).toBe(false);
  for (const [name, { hp, slots }] of Object.entries(sheets)) {
    const { json } = await table.call("inspect_character_session", {
      characterId: `character:draft%3A${name}`,
    });
    const { sheetProjection: sheet } =
      Schema.decodeUnknownSync(SheetSchema)(json).operation.result.detail;
    expect(sheet.currentHp, name).toBe(hp);
    if (slots !== undefined)
      expect(
        [...(sheet.spellSlots ?? []), sheet.pactSlots ?? []]
          .flat()
          .map(({ count, expended }) => count - expended),
        name,
      ).toEqual(slots);
  }
}
