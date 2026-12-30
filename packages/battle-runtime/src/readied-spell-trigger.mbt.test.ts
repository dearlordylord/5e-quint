// The model decides when the held spell can be let go; the Battle Runtime
// plays the same answers through its transactions, and the release it offers,
// as an act or in a Reaction window, is compared at every step.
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
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  battleId,
  startBattleSessionRight,
} from "./battle-runtime.test-support.ts";
import type { BattleSubject } from "./index.ts";
import {
  A,
  B,
  C,
  huntTable,
  longsword,
  person,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";

const RELEASE = "releaseReadiedSpell";
const hits = { hits: mbtPickSchemas.bool };
const actions = {
  init: {},
  readies: {
    saved: mbtPickSchemas.bool,
    waitsFor: mbtPickSchemas.stringLiteral("attackHit", "afterDamage"),
  },
  attacks: hits,
  rollsDamage: {},
  releases: { target: mbtPickSchemas.stringLiteral("B", "C"), ...hits },
  ignores: {},
  endsTurn: {},
} as const;
const idOf = { B, C } as const;
const HIT = 18;
const MISS = 5;

function createDriver() {
  let table: HuntTable | undefined;
  const t = () => {
    if (table === undefined) throw new Error("The battle hasn't begun.");
    return table;
  };
  const actor = () => currentActorId(t().state());
  const isRelease = (subject: BattleSubject) =>
    subject.tag === "runtimeCommand" && subject.command === RELEASE;
  /** Whether the battle offers the release, as an act or in a window. */
  const releaseOffered = () =>
    t()
      .acts()
      .some(({ subject }) => isRelease(subject)) ||
    (t().asks().includes("?") &&
      t()
        .window()
        .choices.some(
          (choice) =>
            choice.kind === "nestedProcedure" && isRelease(choice.subject),
        ));
  const question = () => {
    const asks = t().asks();
    if (asks === "nothing") return "acts";
    return asks.includes("?") ? t().window().decisionHole.trigger : asks;
  };
  return {
    init() {
      table = undefined;
    },
    readies({
      saved,
      waitsFor,
    }: {
      readonly saved: boolean;
      readonly waitsFor: "attackHit" | "afterDamage";
    }) {
      // Without the table's own probe: here the model finds what goes wrong.
      table = huntTable(
        startBattleSessionRight({
          battleId: battleId("readied-spell-trigger"),
          combatants: [
            person(A, 40, 20, spells([], 1, ["ray_of_frost"])),
            person(B, 30, 60, longsword),
            person(C, 20, 60, longsword),
          ],
        }),
        saved,
        false,
      );
      table.cast("ray_of_frost", "ready", waitsFor);
    },
    attacks: ({ hits: lands }: { readonly hits: boolean }) =>
      t().attack(
        actor(),
        "Longsword",
        actor() === B ? C : B,
        lands ? HIT : MISS,
      ),
    rollsDamage: () => t().damage([5]),
    releases({
      target,
      hits: lands,
    }: {
      readonly target: "B" | "C";
      readonly hits: boolean;
    }) {
      t().take(A, RELEASE);
      t().spellTarget(A, idOf[target]);
      t().roll(lands ? HIT : MISS);
      if (lands) t().damage([4]);
    },
    ignores: () => t().pass(A),
    endsTurn: () => t().endTurn(actor()),
    getState() {
      if (table === undefined) return { actor: "" };
      const caster = t().creature(A);
      return {
        actor: String(actor()),
        question: question(),
        releaseOffered: releaseOffered(),
        held: t().state().readiedSpells.has(A),
        reaction: caster.reactionAvailable,
        concentrates: caster.concentration !== null,
        bHitPoints: t().hp(B),
        cHitPoints: t().hp(C),
      };
    },
  };
}

function quintTable(raw: unknown) {
  const table = quintRecordField(quintStateRecord(raw), "table");
  if (table.actor === "") return { actor: "" };
  return {
    actor: table.actor,
    question: table.question,
    releaseOffered: table.releaseOffered,
    held: table.held,
    reaction: table.reaction,
    concentrates: table.concentrates,
    bHitPoints: numberFromQuintInt(table.bHitPoints, "bHitPoints"),
    cHitPoints: numberFromQuintInt(table.cHitPoints, "cHitPoints"),
  };
}

it(
  "a readied spell is offered at its trigger and at no other moment",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-readied-spell-trigger.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: defineDriver(actions, createDriver),
      maxSteps: 14,
      stateCheck: stateCheck(quintTable, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
