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
import { movementFeet } from "@dnd/shared/types";
import { attackTargetFill } from "../battle-runtime.test-support.ts";
import { afterEach, expect, test, vi } from "vitest";
import {
  A,
  B,
  battleOf,
  damageFacts,
  huntTable,
  longsword,
  person,
  spells,
  slotsSpent,
} from "../hunt-reactions-table.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";

afterEach(() => vi.restoreAllMocks());
function readiedAgainstRebuke(saved = false) {
  const initial = battleOf(
    false,
    person(A, 40, 30, longsword),
    person(B, 30, 30, spells(["hellish_rebuke"])),
  );
  const table = huntTable(initial.session(), saved, false);
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", {
    targetId: B,
    askTargetFacts: true,
  });
  const target = table.hole("targetChoice");
  expect(damageFacts(target)).not.toHaveLength(0);
  table.answer(
    attackTargetFill(
      target,
      A,
      B,
      undefined,
      damageFacts(target),
      movementFeet(5),
    ),
  );
  table.roll(14, 9);
  return table;
}

test("native readied weapon offers the existing Hellish Rebuke after damage", () => {
  const table = readiedAgainstRebuke();
  table.damage([5]);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  expect(table.hp(B)).toBe(22);
  table.pass(B);
  expect([table.asks(), table.hp(B)]).toEqual(["nothing", 22]);
  table.endTurn(B);
});

test.each([false, true])(
  "selected weapon completes the independent damage Reaction (saved=%s)",
  (saved) => {
    selected();
    const table = readiedAgainstRebuke(saved);
    table.damage([5]);
    expect(table.window().decisionHole.trigger).toBe("afterDamage");
    expect(table.hp(B)).toBe(22);
    table.pass(B);
    expect([table.asks(), table.hp(B)]).toEqual(["nothing", 22]);
    table.endTurn(B);
  },
);

test.each([false, true])(
  "selected weapon completes a taken Rebuke (saved=%s)",
  (saved) => {
    selected();
    const table = readiedAgainstRebuke(saved);
    table.damage([5]);
    table.take(B, "castTriggeredReactionSpell");
    table.save(A);
    table.damage([5, 6]);
    expect([
      table.asks(),
      table.hp(A),
      table.hp(B),
      slotsSpent(table, B),
    ]).toEqual(["nothing", 19, 22, 1]);
    expect(table.creature(B).reactionAvailable).toBe(false);
    table.endTurn(B);
  },
);

const questions = [
  "weaponDamage",
  "afterDamage",
  "savingThrow",
  "rebukeDamage",
  "done",
] as const;
type Projection = {
  question: (typeof questions)[number];
  attackerHp: number;
  defenderHp: number;
  slotsSpent: number;
  defenderReaction: boolean;
};

test.each([
  { saved: false, taken: false },
  { saved: true, taken: false },
  { saved: false, taken: true },
  { saved: true, taken: true },
])(
  "Quint holds the same weapon/Rebuke composition: %j",
  async ({ saved, taken }) => {
    selected();
    const counts: Record<string, number> = {};
    const driver = defineDriver(
      {
        init: {},
        doWeaponDamage: {},
        doDecline: {},
        doRebuke: {},
        doFailSave: {},
        doRebukeDamage: {},
      },
      () => {
        let table: ReturnType<typeof readiedAgainstRebuke>;
        let rebukeDamage = false;
        return {
          init: () => {
            table = readiedAgainstRebuke(saved);
          },
          doWeaponDamage: () => {
            table.damage([5]);
          },
          doDecline: () => {
            table.pass(B);
            counts["decline"] = (counts["decline"] ?? 0) + 1;
          },
          doRebuke: () => {
            table.take(B, "castTriggeredReactionSpell");
          },
          doFailSave: () => {
            table.save(A);
            rebukeDamage = true;
          },
          doRebukeDamage: () => {
            table.damage([5, 6]);
            counts["rebuke"] = (counts["rebuke"] ?? 0) + 1;
          },
          getState: (): Projection => {
            const asks = table.asks();
            const question =
              asks === "nothing"
                ? "done"
                : asks.startsWith("afterDamage?")
                  ? "afterDamage"
                  : asks === "savingThrowOutcome"
                    ? "savingThrow"
                    : asks === "rolledDice"
                      ? rebukeDamage
                        ? "rebukeDamage"
                        : "weaponDamage"
                      : undefined;
            if (question === undefined)
              throw new Error(`Unexpected actual question: ${asks}`);
            return {
              question,
              attackerHp: table.hp(A),
              defenderHp: table.hp(B),
              slotsSpent: slotsSpent(table, B),
              defenderReaction: table.creature(B).reactionAvailable,
            };
          },
        };
      },
    );
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "../battle-runtime-readied-weapon-rebuke.mbt.qnt",
      ),
      init: "init",
      step: taken ? "rebukeStep" : "declineStep",
      driver,
      maxSteps: taken ? 4 : 2,
      needsAllSteps: true,
      stateCheck: stateCheck(
        (raw: unknown): Projection => {
          const b = quintStateRecord(
            quintField(quintStateRecord(raw), "battle"),
          );
          return {
            question: stringLiteralField(b, "question", questions),
            attackerHp: numberFromQuintInt(
              quintField(b, "attackerHp"),
              "attackerHp",
            ),
            defenderHp: numberFromQuintInt(
              quintField(b, "defenderHp"),
              "defenderHp",
            ),
            slotsSpent: numberFromQuintInt(
              quintField(b, "slotsSpent"),
              "slotsSpent",
            ),
            defenderReaction: booleanField(b, "defenderReaction"),
          };
        },
        (expected, actual) => {
          expect(actual).toEqual(expected);
          return true;
        },
      ),
    });
    expect(counts[taken ? "rebuke" : "decline"]).toBeGreaterThan(0);
    console.info({ saved, taken, counts });
  },
  MBT_TEST_TIMEOUT_MS,
);
