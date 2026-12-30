import { afterEach, expect, test, vi } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  booleanField,
  defineDriver,
  numberFromQuintInt,
  quintField,
  quintStateRecord,
  stateCheck,
  stringLiteralField,
} from "../battle-runtime-mbt-driver-kit.test-support.ts";
import { A, B, slotsSpent } from "../hunt-reactions-table.test-support.ts";
import { selected, weaponTable } from "./readied-weapon.test-support.ts";

const questions = ["attackRoll", "attackHit", "rolledDice", "done"] as const;
type Projection = {
  question: (typeof questions)[number];
  hp: number;
  slotsSpent: number;
  defenderReaction: boolean;
  readyHeld: boolean;
};
afterEach(() => vi.restoreAllMocks());

function driver(saved: boolean) {
  return defineDriver(
    { init: {}, doRollHit: {}, doShield: {}, doDecline: {} },
    () => {
      let table: ReturnType<typeof weaponTable>;
      return {
        init: () => {
          table = weaponTable(saved);
          table.ready(A, ({ kind }) => kind === "attack");
          table.endTurn(A);
          table.walk(B, 10);
          table.trigger(B, A);
          table.take(A, "releaseReadiedAttack", { targetId: B });
        },
        doRollHit: () => table.roll(14, 9),
        doShield: () => table.take(B, "castTriggeredReactionSpell"),
        doDecline: () => table.pass(B),
        getState: (): Projection => {
          const asks = table.asks();
          const question =
            asks === "nothing"
              ? "done"
              : asks.startsWith("attackHit?")
                ? "attackHit"
                : asks === "attackRoll"
                  ? "attackRoll"
                  : asks === "rolledDice"
                    ? "rolledDice"
                    : undefined;
          if (question === undefined)
            throw new Error(`Unexpected live question: ${asks}`);
          const defender = table.state().combatants.get(B);
          if (defender === undefined)
            throw new Error("The defender disappeared.");
          return {
            question,
            hp: table.hp(B),
            slotsSpent: slotsSpent(table, B),
            defenderReaction: defender.reactionAvailable,
            readyHeld: table.state().readiedResponses.has(A),
          };
        },
      };
    },
  );
}

const check = stateCheck(
  (raw: unknown): Projection => {
    const battle = quintStateRecord(
      quintField(quintStateRecord(raw), "battle"),
    );
    return {
      question: stringLiteralField(battle, "question", questions),
      hp: numberFromQuintInt(quintField(battle, "hp"), "hp"),
      slotsSpent: numberFromQuintInt(
        quintField(battle, "slotsSpent"),
        "slotsSpent",
      ),
      defenderReaction: booleanField(battle, "defenderReaction"),
      readyHeld: booleanField(battle, "readyHeld"),
    };
  },
  (expected: Projection, actual: Projection) => {
    expect(actual).toEqual(expected);
    return true;
  },
);

test.each([false, true])(
  "Quint holds the selected weapon to Shield rules, saved=%s",
  async (saved) => {
    selected();
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "../battle-runtime-readied-weapon-core.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: driver(saved),
      maxSteps: 2,
      stateCheck: check,
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
