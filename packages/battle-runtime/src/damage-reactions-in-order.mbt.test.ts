// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.REACTION.OFFER_DECLINE_RESUME
//
// The model decides whom the battle asks for Hellish Rebuke after one Burning
// Hands, and what the Rebukes leave of its caster. The Battle Runtime plays the
// same answers through its transactions.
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
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { interruptChoiceResponderId } from "./battle-state-execution.ts";
import {
  A,
  B,
  C,
  D,
  battleOf,
  person,
  slotsSpent,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";

const WARLOCKS = [B, C, D] as const;
const WARLOCK_HIT_POINTS = 40;
const WARLOCK_SLOTS = 2;
const FULL_REBUKE = [10, 10] as const;

const actions = {
  init: { hitPoints: mbtPickSchemas.unknown },
  casts: { count: mbtPickSchemas.int, casterToo: mbtPickSchemas.bool },
  rebukes: { saveSucceeded: mbtPickSchemas.bool },
  passes: {},
  another: { hitPoints: mbtPickSchemas.unknown },
} as const;

type Cast = { readonly count: number; readonly casterToo: boolean };

function createDriver(saved: boolean) {
  let table: HuntTable | undefined;
  const t = () => {
    if (table === undefined) throw new Error("The battle hasn't begun.");
    return table;
  };
  const begin = ({ hitPoints }: { readonly hitPoints: unknown }) => {
    const [current, maximum] = hitPointPair(hitPoints);
    table = battleOf(
      saved,
      person(A, 40, current, {
        ...spells(["burning_hands"]),
        maxHp: maximum,
      }),
      ...WARLOCKS.map((id, index) =>
        person(
          id,
          30 - index,
          WARLOCK_HIT_POINTS,
          spells(["hellish_rebuke"], 1, [], WARLOCK_SLOTS),
        ),
      ),
    );
  };
  const responder = () => {
    const [choice] = t().window().choices;
    return interruptChoiceResponderId(choice);
  };
  return {
    init: begin,
    another: begin,
    casts({ count, casterToo }: Cast) {
      t().cast("burning_hands");
      t().save(
        new Map(
          [...(casterToo ? [A] : []), ...WARLOCKS.slice(0, count)].map(
            (id) => [id, false] as const,
          ),
        ),
        false,
        A,
      );
      t().damage([2, 2, 2]);
    },
    rebukes({ saveSucceeded }: { readonly saveSucceeded: boolean }) {
      t().take(responder(), "castTriggeredReactionSpell");
      t().save(A, saveSucceeded);
      t().damage(FULL_REBUKE);
    },
    passes: () => t().pass(responder()),
    getState: () => {
      const caster = t().creature(A);
      const { zeroHpLifecycle } = caster;
      if (zeroHpLifecycle.policy !== "usesDeathSavingThrows")
        throw new Error("Expected a character.");
      const { deathSaves } = zeroHpLifecycle;
      return {
        asked: t().asks() === "nothing" ? null : String(responder()),
        casterHitPoints: Number(caster.hp),
        casterIsDead: deathSaves.tag === "dead",
        failures:
          deathSaves.tag === "dying" ? deathSaves.deathSaves.failures : null,
        warlocks: WARLOCKS.map((id) => ({
          hitPoints: t().hp(id),
          reactionAvailable: t().creature(id).reactionAvailable,
          slotsLeft: WARLOCK_SLOTS - slotsSpent(t(), id),
        })),
      };
    },
  };
}

function hitPointPair(raw: unknown): readonly [number, number] {
  if (!Array.isArray(raw) || raw.length !== 2)
    throw new Error(`Expected the caster's Hit Points: ${JSON.stringify(raw)}`);
  return [
    numberFromQuintInt(raw[0], "hit points"),
    numberFromQuintInt(raw[1], "maximum"),
  ];
}

function quintBattle(raw: unknown) {
  const state = quintStateRecord(raw);
  const caster = quintRecordField(state, "qCaster");
  const vitals = quintRecordField(caster, "vitals");
  const lifecycle = quintField(caster, "deathSavingThrows");
  const warlocks = quintField(state, "qWarlocks");
  const hurt = quintField(state, "qHurt");
  if (!(warlocks instanceof Map) || !Array.isArray(hurt))
    throw new Error("Expected the Warlocks and whom the spell hurt.");
  return {
    asked: hurt[0] ?? null,
    casterHitPoints: numberFromQuintInt(vitals["hitPoints"], "hitPoints"),
    casterIsDead: vitals["dead"],
    failures:
      quintVariantTag(lifecycle, "deathSavingThrows") === "Dying"
        ? numberFromQuintInt(
            quintStateRecord(quintVariantValue(lifecycle, "Dying"))["failures"],
            "failures",
          )
        : null,
    warlocks: WARLOCKS.map((id) => {
      const warlock = quintStateRecord(warlocks.get(String(id)));
      return {
        hitPoints: numberFromQuintInt(warlock["hitPoints"], "hitPoints"),
        reactionAvailable: warlock["reactionAvailable"],
        slotsLeft: numberFromQuintInt(warlock["slotsLeft"], "slotsLeft"),
      };
    }),
  };
}

it.each([
  ["played through", false],
  ["saved and loaded at every pause", true],
])(
  "Rebukes in order after one Burning Hands, %s",
  async (_play, saved) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-damage-reactions-in-order.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: defineDriver(actions, () => createDriver(saved)),
      maxSteps: 16,
      stateCheck: stateCheck(quintBattle, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
