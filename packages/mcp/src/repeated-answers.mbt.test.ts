// The MCP tools against repeated-answers.mbt.qnt: two Fists of an Ape ask a
// concentrating Wizard alike, and the host sends earlier answers again.
import { combatantId } from "@dnd/battle-runtime";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { Result, Schema } from "effect";
import { expect, it } from "vitest";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "../../battle-runtime/src/battle-runtime-mbt-driver-kit.test-support.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import {
  attacksFrom,
  castsAtWilling,
} from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
} from "./damage-reaction-table.test-support.ts";
import { wizardAndApe } from "./repeated-answers-battle.test-support.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";

const FrontierSchema = Schema.Struct({
  kind: Schema.String,
  acts: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        label: Schema.String,
        summary: Schema.String,
        subject: JsonSchema,
        initialHoles: Schema.Array(JsonSchema),
      }),
    ),
  ),
  holes: Schema.optionalKey(Schema.Array(JsonSchema)),
  decisionHole: Schema.optionalKey(Schema.Struct({ holeId: Schema.String })),
  choices: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        choice: Schema.Struct({
          subject: Schema.Struct({
            command: Schema.String,
            procedureRef: Schema.String,
          }),
        }),
      }),
    ),
  ),
});
const ReplySchema = Schema.Struct({
  envelope: Schema.Struct({
    frontier: FrontierSchema,
    checkpoint: Schema.Struct({
      combatants: Schema.Array(
        Schema.Struct({
          combatantId: Schema.String,
          hp: Schema.Number,
          armorClass: Schema.Number,
          concentrating: Schema.Boolean,
          reactionAvailable: Schema.Boolean,
        }),
      ),
    }),
  }),
});

const QUESTION_OF_HOLE: Readonly<Record<string, string>> = {
  attackRoll: "AttackRoll",
  rolledDice: "DamageDice",
  concentrationSavingThrow: "ConcentrationSave",
};
const SHIELD_BONUS = 5;
const MISSES_EVERYBODY = 5;

const createTable = () => {
  const root = createMcpPlaySessionRoot();
  Result.getOrThrow(
    root.sessionStore.storeActiveBattle(wizardAndApe().session),
  );
  const sent: Json[] = [];
  let subject: Json = {};
  let lastWasRefused = false;

  const call = (name: string, args: Json) => {
    const content = handleToolCall(root, name, args);
    const json = jsonContentPayload(content);
    const refused =
      ("isError" in content && content.isError === true) ||
      JSON.stringify(json).startsWith('{"result":{"tag":"invalid"');
    return { refused, json };
  };
  const battle = () =>
    Schema.decodeUnknownSync(ReplySchema)(call("read_battle_state", {}).json)
      .envelope;
  const wizard = () => {
    const found = battle().checkpoint.combatants.find(
      (creature) => creature.combatantId === CASTER,
    );
    if (found === undefined) throw new Error("Expected the Wizard.");
    return found;
  };
  const act = (match: string) =>
    battle().frontier.acts?.find(
      ({ label, summary }) => label === match || summary.includes(match),
    );
  const requireAct = (match: string) => {
    const found = act(match);
    if (found === undefined) throw new Error(`Expected ${match}.`);
    return found;
  };
  const takes = (args: Json): void => {
    const { refused, json } = call("fill_battle_hole", args);
    if (refused) throw new Error(JSON.stringify(json));
    lastWasRefused = false;
  };
  const answers = (fill: Json): void => {
    const args = { subject, fill };
    takes(args);
    sent.push(args);
  };
  const answersHole = (kind: string, value: unknown): void => {
    const hole = battle().frontier.holes?.find((open) => open.kind === kind);
    if (hole === undefined) throw new Error(`Expected a ${kind} question.`);
    answers({ kind, holeId: hole.holeId, value });
  };
  const opens = (match: string, answer: Answer): Json => {
    const { initialHoles, subject: chosen } = requireAct(match);
    const [hole] = initialHoles;
    if (hole === undefined) throw new Error(`${match} asks nothing.`);
    subject = chosen;
    return { kind: hole.kind, holeId: hole.holeId, ...answer(hole) };
  };
  const resolves = (match: string): void => {
    const { refused, json } = call("resolve_battle_act", {
      subject: requireAct(match).subject,
    });
    if (refused) throw new Error(JSON.stringify(json));
  };

  const cast = opens("Haste", castsAtWilling(CASTER));
  takes({ subject, fill: cast });
  resolves("End Turn");
  resolves("Multiattack");
  const start = wizard();

  const openQuestion = (): string => {
    const { frontier } = battle();
    if (frontier.decisionHole !== undefined) return "ShieldDecision";
    const [hole] = frontier.holes ?? [];
    if (hole !== undefined) return String(QUESTION_OF_HOLE[String(hole.kind)]);
    return act("Fist") === undefined ? "NoQuestion" : "AttackTarget";
  };

  return {
    choosesTarget: () => {
      answers(opens("Fist", attacksFrom(CASTER, 5)));
    },
    rolls: (roll: string) => {
      // Losing Haste costs the Wizard 2 of its Armor Class, and Shield adds 5.
      const total = {
        Misses: MISSES_EVERYBODY,
        HitsUnlessShielded: start.armorClass,
        HitsThroughShield: start.armorClass + SHIELD_BONUS,
      }[roll];
      if (total === undefined) throw new Error(`Unknown roll ${roll}.`);
      answersHole("attackRoll", {
        total,
        d20TestRoll: { tag: "single", naturalD20: 10 },
      });
    },
    decidesShield: (casts: boolean) => {
      const { decisionHole, choices = [] } = battle().frontier;
      const shield = choices.find(
        ({ choice }) => choice.subject.command === "castTriggeredReactionSpell",
      );
      if (decisionHole === undefined || shield === undefined)
        throw new Error("Expected Shield.");
      const { command: kind, procedureRef } = shield.choice.subject;
      answers({
        kind: "interruptDecision",
        holeId: decisionHole.holeId,
        value: casts
          ? {
              kind: "resolve",
              responderId: CASTER,
              choice: { kind, procedureRef, fills: [] },
            }
          : { kind: "decline", responderId: CASTER },
      });
    },
    rollsDamage: (die: number) => {
      answersHole("rolledDice", [{ results: [die] }]);
    },
    saves: (succeeded: boolean) => {
      answersHole("concentrationSavingThrow", {
        succeeded,
        d20TestRoll: { tag: "single", naturalD20: succeeded ? 19 : 2 },
      });
    },
    sendsAgain: (earlier: number) => {
      const args = sent[earlier];
      if (args === undefined) throw new Error("Expected an earlier answer.");
      lastWasRefused = call("fill_battle_hole", args).refused;
    },
    view: () => {
      const { hp, concentrating, reactionAvailable } = wizard();
      return {
        open: openQuestion(),
        damageTaken: start.hp - hp,
        concentrating,
        reactionAvailable,
        lastWasRefused,
      };
    },
  };
};

const { bool, int, unknown } = mbtPickSchemas;
const actions = {
  init: {},
  chooseTarget: {},
  rollAttack: { roll: unknown },
  decideShield: { casts: bool },
  rollDamage: { die: int },
  saveConcentration: { succeeds: bool },
  sendAgain: { earlier: int },
  sendAgainForTheSameKind: { earlier: int },
} as const;

const driver = defineDriver(actions, () => {
  let table = createTable();
  const sendsAgain = ({ earlier }: { readonly earlier: number }) =>
    table.sendsAgain(earlier);
  return {
    init: () => {
      table = createTable();
    },
    chooseTarget: () => table.choosesTarget(),
    rollAttack: ({ roll }) => table.rolls(quintVariantTag(roll, "roll")),
    decideShield: ({ casts }) => table.decidesShield(casts),
    rollDamage: ({ die }) => table.rollsDamage(die),
    saveConcentration: ({ succeeds }) => table.saves(succeeds),
    sendAgain: sendsAgain,
    sendAgainForTheSameKind: sendsAgain,
    getState: () => table.view(),
  };
});

const quintView = (raw: unknown) => {
  const table = quintRecordField(quintStateRecord(raw), "table");
  return {
    open: quintVariantTag(
      quintField(quintRecordField(table, "open"), "question"),
      "question",
    ),
    damageTaken: numberFromQuintInt(
      quintField(table, "damageTaken"),
      "damageTaken",
    ),
    concentrating: booleanField(table, "concentrating"),
    reactionAvailable: booleanField(table, "reactionAvailable"),
    lastWasRefused: booleanField(table, "lastWasRefused"),
  };
};

it(
  "takes each answer for the question that it names, and refuses it when it comes again",
  async () => {
    await runMbt({
      spec: mbtSpecPath(import.meta.dirname, "repeated-answers.mbt.qnt"),
      init: "init",
      step: "step",
      driver,
      maxSteps: 24,
      stateCheck: stateCheck(quintView, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
