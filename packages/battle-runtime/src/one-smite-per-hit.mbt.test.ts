// The model decides which uses of a hit are still asked about; the Battle
// Runtime plays the same answers, and its questions are compared each time.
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
import { smiteHit } from "./smite-hit.test-support.ts";

const spell = ["divine_smite", "searing_smite", "ensnaring_strike"] as const;
const use = [...spell, "feat_savage_attacker"] as const;
const actions = {
  init: {},
  hits: { saved: mbtPickSchemas.bool, bonusActionLeft: mbtPickSchemas.bool },
  putsInOrder: { damageFirst: mbtPickSchemas.bool },
  usesSpell: { name: mbtPickSchemas.stringLiteral(...spell) },
  declines: { name: mbtPickSchemas.stringLiteral(...use) },
  failsSave: {},
  rollsDamage: {},
} as const;

/** The model's name for each question that isn't about a use. */
const QUESTIONS: Readonly<Record<string, string>> = {
  simultaneousEffectOrder: "order",
  savingThrowOutcome: "save",
  rolledDice: "damage",
};

function createDriver() {
  let hit: ReturnType<typeof smiteHit> | undefined;
  const h = () => {
    if (hit === undefined) throw new Error("Nothing has hit yet.");
    return hit;
  };
  return {
    init() {
      hit = undefined;
    },
    hits(options: {
      readonly saved: boolean;
      readonly bonusActionLeft: boolean;
    }) {
      hit = smiteHit(options);
    },
    putsInOrder: ({ damageFirst }: { readonly damageFirst: boolean }) =>
      h().order(!damageFirst),
    usesSpell: ({ name }: { readonly name: (typeof spell)[number] }) =>
      h().decide(name, "use"),
    declines: ({ name }: { readonly name: (typeof use)[number] }) =>
      h().decide(name, "decline"),
    failsSave: () => h().failsSave(),
    rollsDamage: () => h().damage(),
    getState() {
      if (hit === undefined)
        return { asked: ["attack"], spent: { bonusAction: false, slots: 0 } };
      const asked = hit.asks().map((asks) => QUESTIONS[asks] ?? asks);
      return {
        asked: asked.sort(),
        spent:
          asked.length === 0
            ? { bonusAction: !hit.bonusActionLeft(), slots: hit.slotsSpent() }
            : { bonusAction: false, slots: 0 },
      };
    },
  };
}

function quintHit(raw: unknown) {
  const state = quintStateRecord(raw);
  const spent = quintRecordField(state, "spent");
  return {
    asked: quintSet(state.asked, "asked").map(String).sort(),
    spent: {
      bonusAction: spent.bonusAction,
      slots: numberFromQuintInt(spent.slots, "slots"),
    },
  };
}

it(
  "a hit asks about its spells until one takes the Bonus Action",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-one-smite-per-hit.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: defineDriver(actions, createDriver),
      maxSteps: 12,
      stateCheck: stateCheck(quintHit, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
