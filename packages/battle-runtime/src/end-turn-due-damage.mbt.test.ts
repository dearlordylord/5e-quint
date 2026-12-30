// RAW trace: .references/srd-5.2.1/spells.md, "Acid Arrow" and "Hideous
// Laughter"; rules-glossary.md, "Concentration"; character-origins.md,
// "Relentless Endurance". The model says what each damage due at the end of a
// turn asks; the driver ends the turn through the battle's own act.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  battleActSpellPresentation,
  discoverBattleActs,
} from "./battle-act-composition.ts";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  onlyHole,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import {
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackDamageDispositionFill,
  battleId,
  characterSeed,
  startBattleSessionRight,
  supportedBattleUnitRef,
  targetFill,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  hitPointState,
  type HitPointState,
} from "./hit-point-state.test-support.ts";
import {
  attack,
  concentrates,
  dice,
  endTurn,
  keeps,
  loses,
  play,
  saves,
} from "./hunt-concentration-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import type { BattleFill, BattleHole } from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetListFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

// In Initiative order.
const burning = combatantId("burning");
const jester = combatantId("jester");
const archers = [combatantId("first-archer"), combatantId("second-archer")];

type Affliction = "Unafflicted" | "Laughing" | "Concentrating";
type SceneStart = {
  readonly hitPoints: number;
  readonly canEndure: boolean;
  readonly arrows: number;
};

const ARROW_HIT = [1, 1, 1, 1];
const HIT_POINT_MAXIMUM = 40;

const caster = (
  id: CombatantId,
  initiative: number,
  spellId: string,
  rest: Partial<Parameters<typeof characterSeed>[0]> = {},
) =>
  characterSeed({
    combatantId: id,
    displayName: id,
    initiative,
    attack: null,
    currentHp: HIT_POINT_MAXIMUM,
    maxHp: HIT_POINT_MAXIMUM,
    classLevels: [{ className: "wizard", level: 3 }],
    spellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord(spellId)],
      spellSlots: [
        { spellLevel: 1, count: 2 },
        { spellLevel: 2, count: 2 },
      ],
    }),
    ...rest,
  });

const cast = (session: BattleRuntimeSession, spellId: string) => {
  const act = discoverBattleActs(session).find((candidate) => {
    const invocation = battleActSpellPresentation(candidate)?.invocation;
    return (
      invocation?.tag === "spellSlot" &&
      invocation.spellId === spellId &&
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast"
    );
  });
  if (act === undefined) throw new Error(`Expected ${spellId} to be offered.`);
  return act.subject;
};

/** A spell on the burning creature that asks at most for its save, failed. */
const castOnBurning = (
  session: BattleRuntimeSession,
  casterId: CombatantId,
  spellId: "bless" | "hideous_laughter",
) =>
  play(session, cast(session, spellId), {
    spellTargetList: (hole) =>
      spellTargetListFill(hole, casterId, spellId, [burning]),
    savingThrowOutcome: failed,
  }).session;

const failed = (hole: BattleHole) =>
  saves(hole, [{ targetId: burning, succeeded: false }]);

/** The burning creature about to end its turn, as the scene starts it. */
function openingPlay(
  startsWith: Affliction,
  { hitPoints, canEndure, arrows }: SceneStart,
): BattlePlay {
  const trait = unitLibrary.requireUnit("orc_relentless_endurance");
  let session = startBattleSessionRight({
    battleId: battleId("end-turn-due-damage"),
    combatants: [
      caster(burning, 30, "bless", {
        currentHp: hitPoints + arrows * ARROW_HIT.length,
        ...(canEndure
          ? {
              resources: [{ unit: trait }],
              characterUnitRefs: [supportedBattleUnitRef(trait)],
            }
          : {}),
      }),
      caster(jester, 25, "hideous_laughter"),
      ...archers.map((id, index) => caster(id, 20 - index, "acid_arrow")),
    ],
  });
  if (startsWith === "Concentrating")
    session = castOnBurning(session, burning, "bless");
  session = endTurn(session).session;
  if (startsWith === "Laughing")
    session = castOnBurning(session, jester, "hideous_laughter");
  session = endTurn(session).session;
  for (const index of archers.keys()) {
    if (index < arrows)
      session = play(session, cast(session, "acid_arrow"), {
        targetChoice: (hole) => targetFill(hole, burning),
        attackRoll: (hole) => attack(hole, 15),
        rolledDice: (hole) => dice(hole, ARROW_HIT),
        savingThrowOutcome: failed,
        concentrationSavingThrow: keeps,
      }).session;
    session = endTurn(session).session;
  }
  const opened = openedPlay(session);
  const act = commandAct(opened, "endTurn");
  if (act === undefined) throw new Error("Expected End Turn to be offered.");
  return begun(opened, act);
}

/** 2d4 that add up to the total. */
const twoDice = (total: number) => {
  const low = Math.max(1, total - 4);
  return [low, total - low];
};

const start = {
  hitPoints: mbtPickSchemas.int,
  canEndure: mbtPickSchemas.bool,
  arrows: mbtPickSchemas.int,
};
const driverSchema = {
  initLaughing: start,
  initConcentrating: start,
  initUnafflicted: start,
  doNextScene: start,
  doTurnRolls: {
    succeeded: mbtPickSchemas.bool,
    first: mbtPickSchemas.int,
    second: mbtPickSchemas.int,
  },
  doAnswerSave: { succeeded: mbtPickSchemas.bool },
  doAnswerEndurance: { endures: mbtPickSchemas.bool },
} as const;

const createDriver = () =>
  defineDriver(driverSchema, () => {
    let startsWith: Affliction = "Unafflicted";
    let current: BattlePlay | undefined;
    const battle = () => {
      if (current === undefined) throw new Error("Expected an opened battle.");
      return current;
    };
    const opens = (affliction: Affliction) => (scene: SceneStart) => {
      startsWith = affliction;
      current = openingPlay(affliction, scene);
    };
    return {
      initLaughing: opens("Laughing"),
      initConcentrating: opens("Concentrating"),
      initUnafflicted: opens("Unafflicted"),
      doNextScene: (scene) => opens(startsWith)(scene),
      doTurnRolls: ({ succeeded, first, second }) => {
        const rolls = [first, second];
        for (const hole of battle().pending?.holes ?? [])
          current = answered(battle(), turnRoll(hole, succeeded, rolls));
      },
      doAnswerSave: ({ succeeded }) => {
        const hole = onlyHole(battle());
        current = answered(
          battle(),
          hole.kind === "savingThrowOutcome"
            ? saves(hole, [{ targetId: burning, succeeded }])
            : (succeeded ? keeps : loses)(hole),
        );
      },
      doAnswerEndurance: ({ endures }) => {
        const hole = askedHole(battle(), "attackDamageDisposition");
        const choice = hole.choices.find(
          ({ kind }) => (kind === "zeroHitPointReplacement") === endures,
        );
        if (choice === undefined)
          throw new Error("Expected the trait to be offered and declinable.");
        current = answered(battle(), attackDamageDispositionFill(hole, choice));
      },
      getState: () => projection(battle()),
    };
  });

/** Takes the next of the rolls for each damage. */
function turnRoll(
  hole: BattleHole,
  succeeded: boolean,
  rolls: number[],
): BattleFill {
  if (hole.kind === "savingThrowOutcome")
    return saves(hole, [{ targetId: burning, succeeded }]);
  const roll = rolls.shift();
  if (hole.kind !== "rolledDice" || roll === undefined)
    throw new Error(`Unexpected question at the turn's end: ${hole.kind}.`);
  return dice(hole, twoDice(roll));
}

type Projection =
  | { readonly asks: readonly string[] }
  | {
      readonly hitPoints: number;
      readonly deathSaves: HitPointState["deathSaves"];
      readonly laughs: boolean;
      readonly concentrates: boolean;
    };

function projection({ session, pending }: BattlePlay): Projection {
  if (pending !== null) return { asks: pending.holes.map(({ kind }) => kind) };
  const { hitPoints, deathSaves } = hitPointState(
    requireCombatant(session.state, burning),
  );
  return {
    hitPoints,
    deathSaves,
    laughs: concentrates(session, jester),
    concentrates: concentrates(session, burning),
  };
}

const HOLE_KIND_BY_QUESTION: Readonly<Record<string, BattleHole["kind"]>> = {
  LaughterSave: "savingThrowOutcome",
  ConcentrationSave: "concentrationSavingThrow",
  Endurance: "attackDamageDisposition",
};

function quintProjection(raw: unknown): Projection {
  const scene = quintRecordField(quintStateRecord(raw), "qScene");
  const creature = quintRecordField(scene, "creature");
  const int = (field: string) => numberFromQuintInt(creature[field], field);
  const affliction = quintVariantTag(creature["affliction"], "affliction");
  const question = quintVariantTag(scene["question"], "question");
  if (question === "TurnRolls")
    return {
      asks: [
        ...(affliction === "Laughing" ? ["savingThrowOutcome"] : []),
        ...Array.from(
          { length: numberFromQuintInt(scene["arrows"], "arrows") },
          () => "rolledDice",
        ),
      ],
    };
  if (question === "TurnOver")
    return {
      hitPoints: int("hitPoints"),
      deathSaves: { successes: 0, failures: int("deathFailures") },
      laughs: affliction === "Laughing",
      concentrates: affliction === "Concentrating",
    };
  const kind = HOLE_KIND_BY_QUESTION[question];
  if (kind === undefined) throw new Error(`Unknown question ${question}.`);
  return { asks: [kind] };
}

it.each([
  ["a creature under Hideous Laughter", "initLaughing"],
  ["a concentrating creature", "initConcentrating"],
  ["a creature with nothing to lose but Hit Points", "initUnafflicted"],
])(
  "each acid at the end of a turn follows the model for %s",
  async (_who, init) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-end-turn-due-damage.mbt.qnt",
      ),
      init,
      step: "step",
      driver: createDriver(),
      // Each scene takes 2 to 8 steps.
      maxSteps: 32,
      stateCheck: stateCheck(quintProjection, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
