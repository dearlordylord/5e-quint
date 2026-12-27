// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-web-restraint-hazard
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE
//
// Plays Web in production battles. The rules and their lines in the SRD stand in
// battle-runtime-web-battle.qnt, with what is left out.
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import { onlyHole, openedPlay } from "./battle-play.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { discoverBattleActs, type AvailableBattleAct } from "./index.ts";
import {
  afterCast,
  answered,
  begun,
  begunCommand,
  casterConcentrates,
  castLevelsOffered,
  commandActs,
  CREATURE_IDS,
  creatureOf,
  quintSaveRoll,
  type Creature,
  type ZonePlay,
} from "./movable-zone-play.test-support.ts";
import {
  afterDodge,
  afterMovement,
  afterReport,
  afterSavingThrow,
  afterTurns,
  areaDurations,
  dodgeAct,
  movementOffer,
  obscuredAreas,
  offeredReports,
  quintCreature,
  quintLevels,
  quintObscurement,
  quintReport,
  quintReports,
  quintTrigger,
  savingThrowQuestion,
  TOO_LITTLE_MOVEMENT,
  unexpectedQuestion,
  type AreaTrigger,
  type MovementOffer,
  type SavingThrowQuestion,
} from "./standing-area-play.test-support.ts";
import { webUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  abilityCheckFill,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { webAreaFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const MAX_STEPS = 24;
const TIMEOUT = { timeout: MBT_TEST_TIMEOUT_MS };
const SLOT_LEVELS = [1, 2, 3, 9] as const;
const CREATURES = ["caster", "first", "second"] as const;
/** spells.md:5917: "a 20-foot Cube", "Lightly Obscured". */
const WEB_AREA = {
  obscurement: "lightlyObscured",
  kind: "pointOriginCube",
  sideFeet: 20,
} as const;

const LEAVES_WEBS = "endPersistentAreaSaveConditionEscapeForDeparture";
const WEBS_COLLAPSE = "endPersistentAreaSaveConditionEscapeForAreaRemoval";

const driverSchema = {
  init: { calm: mbtPickSchemas.bool },
  doCast: { slotLevel: mbtPickSchemas.int },
  doDodge: {},
  doReport: { report: mbtPickSchemas.unknown },
  doAnswerSavingThrow: { succeeded: mbtPickSchemas.bool },
  doEscape: {},
  doAnswerEscape: { total: mbtPickSchemas.int },
  doLeave: {},
  doMove: { areaFeet: mbtPickSchemas.int, openFeet: mbtPickSchemas.int },
  doCollapse: {},
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function createWebDriver() {
  return defineDriver(driverSchema, () => {
    let play: ZonePlay | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: () => {
        play = openedBattle();
      },
      doCast: ({ slotLevel }) => {
        play = afterWeb(current(), slotLevel);
      },
      doDodge: () => {
        play = afterDodge(current());
      },
      doReport: ({ report }) => {
        play = afterReport(current(), quintReport(report));
      },
      doAnswerSavingThrow: ({ succeeded }) => {
        play = afterSavingThrow(current(), succeeded);
      },
      doEscape: () => {
        play = begunEscape(current());
      },
      doAnswerEscape: ({ total }) => {
        play = afterEscapeCheck(current(), total);
      },
      doLeave: () => {
        play = begunCommand(current(), LEAVES_WEBS);
      },
      doMove: ({ areaFeet, openFeet }) => {
        play = afterMovement(current(), { areaFeet, openFeet, crawls: false });
      },
      doCollapse: () => {
        play = begunCommand(current(), WEBS_COLLAPSE);
      },
      doEndConcentration: () => {
        play = begunCommand(current(), "endConcentration");
      },
      doEndTurn: () => {
        play = begunCommand(current(), "endTurn");
      },
      getState: () => projection(current()),
    };
  });
}

const openedBattle = (): ZonePlay => ({
  battle: openedPlay(
    spellBattle({
      preparedSpells: [spellRecord(webUnitId)],
      spellSlots: SLOT_LEVELS.map((spellLevel) => ({ spellLevel, count: 1 })),
      extraTargetIds: [CREATURE_IDS.second],
    }),
  ),
  refusal: null,
});

const afterWeb = (play: ZonePlay, slotLevel: number) =>
  afterCast(play, webUnitId, slotLevel, webAreaFill);

const escapeActs = ({ battle }: ZonePlay): readonly AvailableBattleAct[] =>
  discoverBattleActs(battle.session).filter(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "escapeSpellRestraint",
  );

const begunEscape = (play: ZonePlay) =>
  begun(play, escapeActs(play)[0], "escape the webs");

function afterEscapeCheck(play: ZonePlay, total: number): ZonePlay {
  const hole = onlyHole(play.battle);
  if (hole.kind !== "abilityCheck") throw unexpectedQuestion(hole);
  return answered(play, abilityCheckFill(hole, total));
}

const isRestrained = ({ battle }: ZonePlay, creature: Creature): boolean =>
  combatantConditions(
    BATTLE_WITHOUT_AURAS,
    requireCombatant(battle.session.state, CREATURE_IDS[creature]),
  ).restrained;

type EscapeQuestion = {
  readonly kind: "escape";
  readonly check: string;
  readonly dc: number;
  readonly rollMode: string;
};

type Projection = {
  readonly restrained: readonly Creature[];
  readonly casterConcentrates: boolean;
  /** The rounds that each casting's webs still last. */
  readonly webs: readonly (number | string)[];
  readonly obscuredAreas: readonly unknown[];
  readonly question: SavingThrowQuestion | EscapeQuestion | null;
  /** Whose turn it is, and what is offered. Null at a question. */
  readonly turn: {
    readonly acting: Creature;
    readonly castLevels: readonly number[];
    readonly dodge: boolean;
    readonly escapes: number;
    readonly leave: boolean;
    readonly reports: readonly string[];
    readonly movement: MovementOffer;
  } | null;
  readonly refusal: ZonePlay["refusal"];
};

function projection(play: ZonePlay): Projection {
  const question = askedQuestion(play);
  return {
    restrained: CREATURES.filter((creature) => isRestrained(play, creature)),
    casterConcentrates: casterConcentrates(play),
    webs: areaDurations(play, "persistentAreaSaveConditionEscape"),
    obscuredAreas: obscuredAreas(play),
    question,
    turn:
      question === null
        ? {
            acting: creatureOf(currentActorId(play.battle.session.state)),
            castLevels: castLevelsOffered(play, webUnitId, SLOT_LEVELS),
            dodge: dodgeAct(play) !== undefined,
            escapes: escapeActs(play).length,
            leave: commandActs(play, LEAVES_WEBS).length > 0,
            reports: offeredReports(play),
            movement: movementOffer(play),
          }
        : null,
    refusal: play.refusal,
  };
}

function askedQuestion({ battle }: ZonePlay): Projection["question"] {
  if (battle.pending === null) return null;
  const hole = onlyHole(battle);
  if (hole.kind === "savingThrowOutcome") return savingThrowQuestion(hole);
  if (hole.kind !== "abilityCheck") throw unexpectedQuestion(hole);
  return {
    kind: "escape",
    check: `${hole.ability} ${hole.skill ?? "without a skill"}`,
    dc: Number(hole.dc),
    rollMode: hole.rollMode ?? "normal",
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const obscurement = quintObscurement(state);
  const battle = quintRecordField(state, "qBattle");
  const webs = quintField(battle, "webs");
  const fill = quintVariantTag(webs) !== "NoWebs";
  const question = quintQuestion(quintField(battle, "question"));
  const leftFeet = numberFromQuintInt(state["qMovementLeft"], "qMovementLeft");
  const restrained = quintSet(battle["restrained"], "restrained").map(
    quintCreature,
  );
  return {
    restrained: CREATURES.filter((creature) => restrained.includes(creature)),
    casterConcentrates: fill,
    webs: fill
      ? [
          numberFromQuintInt(
            quintStateRecord(quintVariantValue(webs, "WebsFill"))[
              "durationTicks"
            ],
            "durationTicks",
          ),
        ]
      : [],
    obscuredAreas:
      obscurement === "unobscured" ? [] : [{ ...WEB_AREA, obscurement }],
    question,
    turn:
      question === null
        ? {
            acting: quintCreature(quintRecordField(battle, "turn")["acting"]),
            castLevels: quintLevels(state["qCastLevels"]),
            dodge: booleanField(state, "qCanDodge"),
            escapes: booleanField(state, "qCanEscape") ? 1 : 0,
            leave: booleanField(state, "qCanLeave"),
            reports: quintReports(state["qSavesDue"]),
            movement: { leftFeet, asksForAreaTerrain: leftFeet > 0 && fill },
          }
        : null,
    refusal: booleanField(state, "qRefusedMove") ? TOO_LITTLE_MOVEMENT : null,
  };
}

function quintQuestion(raw: unknown): Projection["question"] {
  const tag = quintVariantTag(raw, "question");
  if (tag === "NoWebQuestion") return null;
  const asked = quintStateRecord(quintVariantValue(raw, tag));
  const dc = numberFromQuintInt(asked["dc"], "dc");
  if (tag === "WebEscapeQuestion")
    return {
      kind: "escape",
      check: quintVariantMappedValue(
        asked["check"],
        "check",
        { WebStrengthAthleticsCheck: "str athletics" },
        "ability check",
      ),
      dc,
      rollMode: quintVariantMappedValue(
        asked["rollMode"],
        "rollMode",
        { NormalD20TestRoll: "normal" },
        "roll mode",
      ),
    };
  return {
    kind: "savingThrow",
    creature: quintCreature(asked["creature"]),
    trigger: quintTrigger(asked["trigger"]),
    ability: quintVariantMappedValue(
      asked["ability"],
      "ability",
      { WebDexteritySave: "dex" },
      "saving throw ability",
    ),
    dc,
    roll: quintSaveRoll(asked["roll"]),
  };
}

const saved = (
  play: ZonePlay,
  creature: Creature,
  trigger: AreaTrigger,
  succeeded: boolean,
) => afterSavingThrow(afterReport(play, { creature, trigger }), succeeded);

const websOnFirstTurn = () => afterTurns(afterWeb(openedBattle(), 2), 1);

/** The webs caught the first creature on their caster's turn. */
const heldOnItsTurn = () =>
  afterTurns(saved(afterWeb(openedBattle(), 2), "first", "enters", false), 1);

describe("Web restraint hazard MBT parity", TIMEOUT, () => {
  // spells.md:5921: "while in the webs or until it breaks free".
  it("doesn't free a creature that succeeds on a later save", () => {
    expect(
      projection(saved(heldOnItsTurn(), "first", "startsTurn", true)),
    ).toMatchObject({
      restrained: ["first"],
      turn: { escapes: 1, leave: true, movement: { leftFeet: 0 } },
    });
  });

  // rules-glossary.md:754 to 756 and 1222.
  it.each([
    ["dodges", () => afterDodge(websOnFirstTurn()), "advantage"],
    ["is Restrained", heldOnItsTurn, "disadvantage"],
    [
      "dodged and is Restrained",
      () =>
        afterTurns(
          saved(afterDodge(websOnFirstTurn()), "first", "enters", false),
          1,
        ),
      "disadvantage",
    ],
    ["does neither", websOnFirstTurn, "normal"],
  ])("rolls the save of a creature that %s", (_, play, rollMode) => {
    const asked = afterReport(play(), { creature: "first", trigger: "enters" });
    expect(projection(asked).question).toMatchObject({ roll: { rollMode } });
  });

  // spells.md:5923 and playing-the-game.md:190: against a DC of 13.
  it.each([
    [12, ["first"], 0],
    [13, [], 30],
  ])(
    "takes the action for a check of %i to break free",
    (total, restrained, leftFeet) => {
      const tried = afterEscapeCheck(begunEscape(heldOnItsTurn()), total);
      expect(projection(tried)).toMatchObject({
        restrained,
        webs: [600],
        turn: {
          dodge: false,
          escapes: 0,
          leave: total === 12,
          movement: { leftFeet },
        },
      });
    },
  );

  // spells.md:5921, "while in the webs", and rules-glossary.md:453 to 455.
  it.each([
    [
      "the creature is out of the webs",
      () => begunCommand(heldOnItsTurn(), LEAVES_WEBS),
      [600],
    ],
    [
      "nothing holds the webs",
      () => begunCommand(afterTurns(heldOnItsTurn(), 2), WEBS_COLLAPSE),
      [],
    ],
    [
      "the caster ends Concentration",
      () => begunCommand(afterTurns(heldOnItsTurn(), 2), "endConcentration"),
      [],
    ],
    [
      "the caster casts Web again",
      () => afterWeb(afterTurns(heldOnItsTurn(), 2), 3),
      [600],
    ],
  ])("frees a creature when %s", (_, freed, webs) => {
    expect(projection(freed())).toMatchObject({
      restrained: [],
      casterConcentrates: webs.length > 0,
      webs,
    });
  });

  // spells.md:5915 and playing-the-game.md:877. Too long for a random trace.
  it("ends after an hour, and frees who it holds", () => {
    const held = saved(afterWeb(openedBattle(), 2), "second", "enters", false);
    const lastRound = afterTurns(held, 1797);
    expect(projection(lastRound)).toMatchObject({
      restrained: ["second"],
      webs: [1],
      casterConcentrates: true,
    });
    expect(projection(afterTurns(lastRound, 3))).toMatchObject({
      restrained: [],
      webs: [],
      obscuredAreas: [],
      casterConcentrates: false,
      turn: { acting: "caster", reports: [] },
    });
  });

  it("matches production battles against bounded random MBT traces", async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-web-restraint-hazard.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createWebDriver(),
      maxSteps: MAX_STEPS,
      stateCheck: stateCheck(quintProjection, (spec, runtime) => {
        expect(runtime).toEqual(spec);
        return true;
      }),
    });
  });
});
