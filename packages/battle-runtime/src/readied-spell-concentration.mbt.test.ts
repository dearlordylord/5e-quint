// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN
// RAW trace: battle-runtime-readied-spell-concentration.qnt names the SRD lines.
// The driver releases the spell through the host's transactions, saves and
// reopens the battle in the Reaction window, and reports what the battle shows.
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
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type { BattleConcentration, BattleState } from "./index.ts";
import {
  afterWatcher,
  battleBeforeRelease,
  releaseOutcome,
  released,
  type ReleasedSpell,
  type ReleasePlay,
} from "./readied-spell-release.test-support.ts";

const SPELL_BY_QUINT_TAG = {
  MindSpike: "mindSpike",
  PhantasmalKiller: "phantasmalKiller",
  SacredFlame: "sacredFlame",
} as const satisfies Readonly<Record<string, ReleasedSpell>>;

const CONCENTRATION_BY_QUINT_TAG = {
  HoldsReadiedSpell: "readiedSpell",
  SustainsReleasedSpell: "spellEffect",
  NoConcentration: null,
} as const satisfies Readonly<
  Record<string, BattleConcentration["effectKind"] | null>
>;

function named<Named extends Readonly<Record<string, unknown>>>(
  names: Named,
  raw: unknown,
): Named[keyof Named] {
  const tag = quintVariantTag(raw);
  if (!Object.hasOwn(names, tag)) throw new Error(`Unknown variant ${tag}.`);
  return names[tag as keyof Named];
}

const newBattle = {
  spell: mbtPickSchemas.unknown,
  casterHp: mbtPickSchemas.int,
};
const driverSchema = {
  init: newBattle,
  doRelease: { saved: mbtPickSchemas.bool },
  doDecline: {},
  doHitCaster: { saves: mbtPickSchemas.bool },
  doNewBattle: newBattle,
} as const;

function createReleaseDriver() {
  return defineDriver(driverSchema, () => {
    let session: ReturnType<typeof battleBeforeRelease> | undefined;
    let play: ReleasePlay | undefined;
    const readies = ({
      spell,
      casterHp,
    }: {
      readonly spell: unknown;
      readonly casterHp: number;
    }) => {
      session = battleBeforeRelease({
        spell: named(SPELL_BY_QUINT_TAG, spell),
        casterHp,
      });
      play = undefined;
    };
    const window = () => {
      if (play === undefined) throw new Error("Expected a released spell.");
      return play;
    };
    return {
      init: readies,
      doRelease: ({ saved }) => {
        if (session === undefined) throw new Error("Expected a battle.");
        play = released(session, {}, saved);
      },
      doDecline: () => {
        play = afterWatcher(window(), "declines", true);
      },
      doHitCaster: ({ saves }) => {
        play = afterWatcher(window(), "hits", saves);
      },
      doNewBattle: readies,
      getState: () => {
        const state = play?.state ?? session?.state;
        if (state === undefined) throw new Error("Expected a battle.");
        return projection(state, play !== undefined && play.window !== null);
      },
    };
  });
}

function projection(state: BattleState, inWindow: boolean) {
  const { concentration, lastingEffects, holdsSpell, ...hitPoints } =
    releaseOutcome(state);
  return {
    ...hitPoints,
    concentration,
    spellLasts: lastingEffects > 0,
    holdsSpell,
    inWindow,
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const int = (field: string) =>
    numberFromQuintInt(quintField(state, field), field);
  const stage = quintVariantTag(quintField(state, "qStage"));
  const concentration = named(
    CONCENTRATION_BY_QUINT_TAG,
    quintField(state, "qConcentration"),
  );
  return {
    casterHp: int("qCasterHp"),
    targetHp: int("qTargetHp"),
    concentration,
    spellLasts: concentration === "spellEffect",
    holdsSpell: stage !== "Released",
    inWindow: stage === "InReactionWindow",
  };
}

it(
  "a released readied spell follows the model of its caster's Concentration",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-readied-spell-concentration.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createReleaseDriver(),
      // A battle takes two or three steps, and about one in five loses the
      // Concentration of a spell that would last.
      maxSteps: 24,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
