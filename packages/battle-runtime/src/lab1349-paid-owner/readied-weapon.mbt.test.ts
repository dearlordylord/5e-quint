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

function driver(saved: boolean, counts: Record<string, number>) {
  return defineDriver(
    { init: {}, doRollHit: {}, doShield: {}, doDecline: {}, doDamage: {} },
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
        doShield: () => {
          counts["shield"] = (counts["shield"] ?? 0) + 1;
          table.take(B, "castTriggeredReactionSpell");
        },
        doDecline: () => {
          counts["decline"] = (counts["decline"] ?? 0) + 1;
          table.pass(B);
        },
        doDamage: () => {
          counts["damage"] = (counts["damage"] ?? 0) + 1;
          table.damage([4]);
        },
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

test.each([
  { saved: false, shield: true },
  { saved: true, shield: true },
  { saved: false, shield: false },
  { saved: true, shield: false },
])(
  "Quint holds the selected weapon to Shield/damage rules: %j",
  async ({ saved, shield }) => {
    selected();
    const counts: Record<string, number> = {};
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "../battle-runtime-readied-weapon-core.mbt.qnt",
      ),
      init: "init",
      step: shield ? "shieldStep" : "damageStep",
      driver: driver(saved, counts),
      maxSteps: shield ? 2 : 3,
      needsAllSteps: true,
      stateCheck: check,
    });
    expect(counts[shield ? "shield" : "damage"]).toBeGreaterThan(0);
    if (!shield) expect(counts["decline"]).toBeGreaterThan(0);
    console.info({ saved, shield, counts });
  },
  MBT_TEST_TIMEOUT_MS,
);
