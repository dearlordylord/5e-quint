// The model decides what is asked, of whom and what each answer costs; the
// Battle Runtime plays the same answers through its transactions.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintSet,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { interruptChoiceResponderId } from "./battle-state-execution.ts";
import {
  battleId,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";
import {
  B,
  C,
  D,
  huntTable,
  longsword,
  person,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";

const watcher = { who: mbtPickSchemas.stringLiteral("C", "D") };
const attack = { ...watcher, hits: mbtPickSchemas.bool };
const holding = mbtPickSchemas.stringLiteral("nothing", "step", "attack");
const preparation = {
  saved: mbtPickSchemas.bool,
  hitPoints: mbtPickSchemas.int,
  cHolds: holding,
  dHolds: holding,
};
const actions = {
  init: {},
  prepare: preparation,
  prepareHeld: preparation,
  walks: {},
  strikes: {},
  reports: watcher,
  ignoresTrigger: {},
  takesStep: watcher,
  releasesAttack: attack,
  passes: watcher,
  opportunityAttack: attack,
  rebukes: {},
  endsTurn: {},
} as const;

type Holding = "nothing" | "step" | "attack";
type Preparation = {
  readonly saved: boolean;
  readonly hitPoints: number;
  readonly cHolds: Holding;
  readonly dHolds: Holding;
};
type Watcher = { readonly who: "C" | "D" };
type Attack = Watcher & { readonly hits: boolean };

const idOf = { C, D } as const;

function createDriver() {
  let table: HuntTable | undefined;
  const t = () => {
    if (table === undefined) throw new Error("The battle hasn't begun.");
    return table;
  };
  const strikeRoll = (hits: boolean) => {
    t().roll(hits ? 18 : 5);
    if (!hits) return;
    t().damage([5]);
    if (t().asks() === "attackDamageDisposition") t().ordinaryDamage();
  };
  const begin = ({ saved, hitPoints, cHolds, dHolds }: Preparation) => {
    // Without the table's own probe: here the model finds what goes wrong.
    table = huntTable(
      startBattleSessionRight({
        battleId: battleId("ready-in-open-window"),
        combatants: [
          person(C, 40, 20, { ...spells(["hellish_rebuke"]), ...longsword }),
          person(D, 35, 20, longsword),
          person(B, 30, hitPoints, longsword),
        ],
      }),
      saved,
      false,
    );
    for (const [id, holds] of [
      [C, cHolds],
      [D, dHolds],
    ] as const) {
      if (holds !== "nothing")
        table.ready(
          id,
          ({ kind }) => kind === (holds === "step" ? "movement" : "attack"),
        );
      table.endTurn(id);
    }
  };
  return {
    init() {
      table = undefined;
    },
    prepare: begin,
    prepareHeld: begin,
    walks: () =>
      t().walk(
        B,
        10,
        ...[C, D].filter((id) => t().creature(id).reactionAvailable),
      ),
    strikes() {
      t().attack(B, "Longsword", C, 18);
      t().damage([5]);
    },
    reports: ({ who }: Watcher) => t().trigger(B, idOf[who]),
    ignoresTrigger: () =>
      t().pass(interruptChoiceResponderId(t().window().choices[0])),
    takesStep({ who }: Watcher) {
      t().take(idOf[who], "releaseReadiedMovement");
      t().go(5);
    },
    releasesAttack({ who, hits }: Attack) {
      t().take(idOf[who], "releaseReadiedAttack", { targetId: B });
      strikeRoll(hits);
    },
    passes: ({ who }: Watcher) => t().pass(idOf[who]),
    opportunityAttack({ who, hits }: Attack) {
      t().take(idOf[who], "opportunityAttack");
      strikeRoll(hits);
    },
    rebukes() {
      t().take(C, "castTriggeredReactionSpell");
      t().save(B);
      t().damage([5, 5]);
    },
    endsTurn: () => t().endTurn(B),
    getState() {
      if (table === undefined) return { actor: "" };
      const state = t().state();
      const asks = t().asks();
      const window = asks === "nothing" ? null : t().window();
      const holding = (kind: "movement" | "attack") =>
        [C, D].filter(
          (id) => state.readiedResponses.get(id)?.response.kind === kind,
        );
      return {
        actor: String(currentActorId(state)),
        question: window === null ? "acts" : window.decisionHole.trigger,
        asked:
          window === null
            ? []
            : [
                ...new Set(window.choices.map(interruptChoiceResponderId)),
              ].sort(),
        walkerHp: t().hp(B),
        struckHp: t().hp(C),
        feetSpent: currentActorId(state) === B ? t().feetSpent(B) : 0,
        reactions: [C, D].filter((id) => t().creature(id).reactionAvailable),
        steps: holding("movement"),
        attacks: holding("attack"),
      };
    },
  };
}

function quintBattle(raw: unknown) {
  const battle = quintRecordField(quintStateRecord(raw), "battle");
  const count = (key: string) => numberFromQuintInt(battle[key], key);
  const people = (key: string) => quintSet(battle[key], key).map(String).sort();
  if (battle.actor === "") return { actor: "" };
  return {
    actor: battle.actor,
    question: battle.question,
    asked: people("asked"),
    walkerHp: count("walkerHp"),
    struckHp: count("struckHp"),
    feetSpent: count("feetSpent"),
    reactions: people("reactions"),
    steps: people("steps"),
    attacks: people("attacks"),
  };
}

it.each([
  ["every answer the rules allow", "step"],
  ["questions that only readied responses empty", "stepOnlyReleases"],
])(
  "Ready in an open window: %s",
  async (_what, step) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-ready-in-open-window.mbt.qnt",
      ),
      init: "init",
      step,
      driver: defineDriver(actions, createDriver),
      maxSteps: 16,
      stateCheck: stateCheck(quintBattle, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
