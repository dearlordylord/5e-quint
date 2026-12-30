// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
//
// The model decides after which ray each Warlock is asked for Hellish Rebuke, and
// that the rays left still strike. The Battle Runtime plays the same answers.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { interruptChoiceResponderId } from "./battle-state-execution.ts";
import {
  characterVitals,
  hitPointPair,
  quintCharacterVitals,
} from "./damage-reactions-model.test-support.ts";
import {
  A,
  B,
  C,
  battleOf,
  person,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";

const WARLOCKS = { B, C } as const;
const target = mbtPickSchemas.stringLiteral("B", "C");
const actions = {
  init: { hitPoints: mbtPickSchemas.unknown },
  aims: { first: target, second: target, third: target },
  rolls: { hits: mbtPickSchemas.bool },
  dealsDamage: {},
  rebukes: { saveSucceeded: mbtPickSchemas.bool },
  passes: {},
  another: { hitPoints: mbtPickSchemas.unknown },
} as const;
type Target = keyof typeof WARLOCKS;

function createDriver(saved: boolean) {
  let table: HuntTable | undefined;
  const t = () => {
    if (table === undefined) throw new Error("The battle hasn't begun.");
    return table;
  };
  const begin = ({ hitPoints }: { readonly hitPoints: unknown }) => {
    const [current, maxHp] = hitPointPair(hitPoints);
    table = battleOf(
      saved,
      person(A, 40, current, { ...spells(["scorching_ray"], 2), maxHp }),
      person(B, 30, 60, spells(["hellish_rebuke"])),
      person(C, 20, 60, spells(["hellish_rebuke"])),
    );
  };
  const responder = () => interruptChoiceResponderId(t().window().choices[0]);
  return {
    init: begin,
    another: begin,
    aims(aimed: {
      readonly first: Target;
      readonly second: Target;
      readonly third: Target;
    }) {
      t().cast("scorching_ray");
      for (const name of [aimed.first, aimed.second, aimed.third])
        t().spellTarget(A, WARLOCKS[name]);
    },
    rolls: ({ hits }: { readonly hits: boolean }) => t().roll(hits ? 14 : 5),
    dealsDamage: () => t().damage([3, 3]),
    rebukes({ saveSucceeded }: { readonly saveSucceeded: boolean }) {
      t().take(responder(), "castTriggeredReactionSpell");
      t().save(A, saveSucceeded);
      t().damage([10, 10]);
    },
    passes: () => t().pass(responder()),
    getState: () => {
      const asks = t().asks();
      const isWindow = asks.startsWith("afterDamage");
      const caster = characterVitals(t().creature(A));
      return {
        question: asks === "nothing" ? "acts" : isWindow ? "afterDamage" : asks,
        asked: isWindow ? String(responder()) : null,
        // Whether the dead are Prone changes nothing here, so nobody compares it.
        hasDisadvantage:
          asks === "attackRoll" && !caster.isDead
            ? t().hole("attackRoll").rollMode === "disadvantage"
            : null,
        caster,
        warlocks: [B, C].map((id) => ({
          hitPoints: t().hp(id),
          reactionAvailable: t().creature(id).reactionAvailable,
        })),
      };
    },
  };
}

function quintBattle(raw: unknown) {
  const state = quintStateRecord(raw);
  const question = quintRecordField(state, "qQuestion");
  const beam = quintRecordField(state, "qCaster");
  const caster = quintCharacterVitals(beam);
  const warlocks = quintField(state, "qWarlocks");
  if (!(warlocks instanceof Map)) throw new Error("Expected the Warlocks.");
  return {
    question: question["kind"],
    asked: question["kind"] === "afterDamage" ? question["target"] : null,
    hasDisadvantage:
      question["kind"] === "attackRoll" && !caster.isDead
        ? booleanField(beam, "prone")
        : null,
    caster,
    warlocks: ["B", "C"].map((name) => {
      const warlock = quintStateRecord(warlocks.get(name));
      return {
        hitPoints: numberFromQuintInt(warlock["hitPoints"], "hitPoints"),
        reactionAvailable: booleanField(warlock, "reactionAvailable"),
      };
    }),
  };
}

it.each([
  ["played through", false],
  ["saved and loaded at every pause", true],
])(
  "Rebukes between the rays of Scorching Ray, %s",
  async (_play, saved) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-damage-reactions-between-rays.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: defineDriver(actions, () => createDriver(saved)),
      maxSteps: 24,
      stateCheck: stateCheck(quintBattle, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
