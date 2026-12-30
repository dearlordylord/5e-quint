// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.DISPOSITION_AND_ZERO_HP
//
// RAW trace: battle-runtime-breath-weapon-damage.mbt.qnt names the SRD lines.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { classLevel } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";

import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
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
import {
  attackDamageDispositionFill,
  battleId,
  concentrationSavingThrowFill,
  deathSavingThrowFill,
  startBattleSessionRight,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  breathWeaponUnit,
  breathWeaponUnitRef,
} from "./dragonborn-breath-weapon.test-support.ts";
import {
  hitPointState,
  quintHitPointState,
  type HitPointState,
} from "./hit-point-state.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
} from "./index.ts";
import {
  orcRelentlessEnduranceUnitId,
  spellCasterId as casterId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  damageRollFillWithGroups,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  maybeSpellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE } from "./unit-profile-admission.test-support.ts";

const dragonbornId = combatantId("breath-dragonborn");
const orcId = combatantId("breath-orc");
const BLESS = "bless";
const CASTER_HIT_POINTS = 70;
/** Three breaths, each with two answers, and the rounds between them. */
const MAX_STEPS = 12;

type Opening = {
  readonly orcHitPoints: number;
  readonly orcHitPointMaximum: number;
  readonly orcTemporaryHitPoints: number;
  readonly orcUses: number;
  readonly casterConcentrates: boolean;
};

const driverSchema = {
  init: {
    orcHitPoints: mbtPickSchemas.int,
    orcHitPointMaximum: mbtPickSchemas.int,
    orcTemporaryHitPoints: mbtPickSchemas.int,
    orcUses: mbtPickSchemas.int,
    casterConcentrates: mbtPickSchemas.bool,
  },
  doBreathe: {
    face: mbtPickSchemas.int,
    orcSaves: mbtPickSchemas.bool,
    casterSaves: mbtPickSchemas.bool,
  },
  doOrcChooses: { endures: mbtPickSchemas.bool },
  doSaveConcentration: { succeeded: mbtPickSchemas.bool },
  doEndRound: { deathSaveD20: mbtPickSchemas.int },
} as const;

function createBreathDriver() {
  return defineDriver(driverSchema, () => {
    let play: BattlePlay | undefined;
    const current = () => {
      if (play === undefined) throw new Error("Expected an opened battle.");
      return play;
    };
    return {
      init: (opening) => {
        play = openedBattle(opening);
      },
      doBreathe: (breath) => {
        play = afterBreath(current(), breath);
      },
      doOrcChooses: ({ endures }) => {
        play = afterOrcsChoice(current(), endures);
      },
      doSaveConcentration: ({ succeeded }) => {
        const asking = current();
        const hole = askedHole(asking, "concentrationSavingThrow");
        play = answered(asking, concentrationSavingThrowFill(hole, succeeded));
      },
      doEndRound: ({ deathSaveD20 }) => {
        play = untilDragonbornsTurn(current(), deathSaveD20);
      },
      getState: () => projection(current()),
    };
  });
}

/** The Dragonborn's turn, after the caster's, who may have cast Bless. */
function openedBattle(opening: Opening): BattlePlay {
  const orcTrait = unitLibrary.requireUnit(orcRelentlessEnduranceUnitId);
  const battle = openedPlay(
    startBattleSessionRight({
      battleId: battleId("breath-weapon-damage"),
      combatants: [
        characterCreature({
          combatantId: casterId,
          displayName: "Caster",
          initiative: 30,
          currentHp: CASTER_HIT_POINTS,
          maxHp: CASTER_HIT_POINTS,
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord(BLESS)],
          }),
        }),
        characterCreature({
          combatantId: dragonbornId,
          displayName: "Dragonborn",
          initiative: 20,
          classLevels: [{ className: "fighter", level: classLevel(5) }],
          resources: [{ unit: breathWeaponUnit }],
          characterUnitRefs: [breathWeaponUnitRef()],
        }),
        characterCreature({
          combatantId: orcId,
          displayName: "Orc",
          initiative: 10,
          currentHp: opening.orcHitPoints,
          maxHp: opening.orcHitPointMaximum,
          tempHp: opening.orcTemporaryHitPoints,
          resources: [{ unit: orcTrait, usesRemaining: opening.orcUses }],
          characterUnitRefs: [
            {
              unit: orcTrait,
              supportProfiles: [ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE],
            },
          ],
        }),
      ],
    }),
  );
  return untilDragonbornsTurn(
    opening.casterConcentrates ? afterBless(battle) : battle,
  );
}

function afterBless(play: BattlePlay): BattlePlay {
  const act = maybeSpellAct({ session: play.session, spellId: BLESS });
  if (act === undefined) throw new Error("Expected Bless.");
  const asked = begun(play, act);
  const hole = askedHole(asked, "spellTargetList");
  return answered(
    asked,
    spellTargetListFill(hole, casterId, BLESS, [casterId]),
  );
}

const breathAct = ({ session }: BattlePlay) =>
  discoverBattleActs(session).find(
    ({ subject }) => subject.tag === "unitFeature",
  );

function afterBreath(
  play: BattlePlay,
  {
    face,
    orcSaves,
    casterSaves,
  }: {
    readonly face: number;
    readonly orcSaves: boolean;
    readonly casterSaves: boolean;
  },
): BattlePlay {
  const act = breathAct(play);
  if (act === undefined) throw new Error("Expected the Breath Weapon.");
  const asked = begun(play, act);
  const saving = askedHole(asked, "savingThrowOutcome");
  const orcFails = saving.targetAutomaticFailures.some(
    ({ targetId }) => targetId === orcId,
  );
  const saves: BattleFill = {
    kind: saving.kind,
    holeId: saving.holeId,
    value: {
      area: {
        originAnchorId: dragonbornId,
        affectedTargetIds: [orcId, casterId],
      },
      outcomes: [
        { targetId: orcId, succeeded: orcSaves && !orcFails },
        { targetId: casterId, succeeded: casterSaves },
      ].map((outcome) => ({ ...outcome, withoutRoll: true as const })),
    },
  };
  const rolling = answered(asked, saves);
  return answered(
    rolling,
    damageRollFillWithGroups(askedHole(rolling, "rolledDice"), [[face, face]]),
  );
}

function afterOrcsChoice(play: BattlePlay, endures: boolean): BattlePlay {
  const hole = askedHole(play, "attackDamageDisposition");
  const wanted = endures ? "zeroHitPointReplacement" : "ordinaryDamage";
  const choice = hole.choices.find(({ kind }) => kind === wanted);
  if (choice === undefined) throw new Error(`Expected ${wanted}.`);
  return answered(play, attackDamageDispositionFill(hole, choice));
}

/** Rolls the Orc's Death Saving Throw if the battle asks for one. */
function untilDragonbornsTurn(
  play: BattlePlay,
  deathSaveD20?: number,
): BattlePlay {
  let current = play;
  do {
    const act = commandAct(current, "endTurn");
    if (act === undefined) throw new Error("Expected End Turn.");
    current = begun(current, act);
    if (current.pending !== null) {
      if (deathSaveD20 === undefined) throw unexpected(current.pending.holes);
      current = answered(
        current,
        deathSavingThrowFill(
          askedHole(current, "deathSavingThrow"),
          deathSaveD20,
        ),
      );
    }
  } while (currentActorId(current.session.state) !== dragonbornId);
  return current;
}

const unexpected = (holes: readonly BattleHole[]) =>
  new Error(
    `Unexpected questions: ${holes.map(({ kind }) => kind).join(", ") || "none"}.`,
  );

type Projection =
  | {
      readonly question: "attackDamageDisposition";
      readonly choices: readonly string[];
    }
  | { readonly question: "concentrationSavingThrow"; readonly dc: number }
  | {
      readonly question: null;
      readonly orc: ReturnType<typeof withoutConditionOfTheDead>;
      readonly orcTemporaryHitPoints: number;
      readonly orcUses: number;
      readonly casterHitPoints: number;
      readonly casterConcentrates: boolean;
      readonly breathOffered: boolean;
    };

/**
 * The battle keeps a creature that damage kills outright Unconscious, and the
 * model doesn't: playing-the-game.md:1229 gives the condition to those who
 * "don't die instantly". As in rule-core-hit-point-damage.mbt.test.ts, only the
 * living are compared.
 */
function withoutConditionOfTheDead(
  state: HitPointState,
): HitPointState | Pick<HitPointState, "hitPoints" | "deathSaves"> {
  const { hitPoints, deathSaves } = state;
  return deathSaves === "dead" ? { hitPoints, deathSaves } : state;
}

/** Until every creature has answered, the battle shows only its question. */
function projection(play: BattlePlay): Projection {
  const { pending, session } = play;
  if (pending !== null) {
    const [hole, second] = pending.holes;
    if (hole === undefined || second !== undefined)
      throw unexpected(pending.holes);
    if (hole.kind === "attackDamageDisposition" && hole.targetId === orcId)
      return {
        question: hole.kind,
        choices: hole.choices.map(({ kind }) => kind),
      };
    if (hole.kind === "concentrationSavingThrow")
      return { question: hole.kind, dc: Number(hole.dc) };
    throw unexpected(pending.holes);
  }
  const orc = requireCombatant(session.state, orcId);
  const caster = requireCombatant(session.state, casterId);
  return {
    question: null,
    orc: withoutConditionOfTheDead(hitPointState(orc)),
    orcTemporaryHitPoints: Number(orc.tempHp),
    orcUses: usesLeft(orc),
    casterHitPoints: Number(caster.hp),
    casterConcentrates: caster.concentration !== null,
    breathOffered: breathAct(play) !== undefined,
  };
}

function usesLeft({ origin }: ReturnType<typeof requireCombatant>): number {
  if (origin.kind !== "character") throw new Error("Expected a character.");
  const [trait, other] = origin.resources;
  if (trait?.usesRemaining === undefined || other !== undefined)
    throw new Error("Expected the Orc's one trait with uses.");
  return Number(trait.usesRemaining);
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const question = quintField(state, "qQuestion");
  const tag = quintVariantTag(question, "qQuestion");
  if (tag === "OrcDropsToZero")
    return {
      question: "attackDamageDisposition",
      choices: ["ordinaryDamage", "zeroHitPointReplacement"],
    };
  if (tag === "CasterConcentrationSave") {
    const { dc } = quintStateRecord(quintVariantValue(question, tag));
    return {
      question: "concentrationSavingThrow",
      dc: numberFromQuintInt(dc, "dc"),
    };
  }
  const orc = quintRecordField(state, "qOrc");
  const int = (record: Readonly<Record<string, unknown>>, field: string) =>
    numberFromQuintInt(record[field], field);
  return {
    question: null,
    orc: withoutConditionOfTheDead(quintHitPointState(orc)),
    orcTemporaryHitPoints: int(
      quintRecordField(orc, "vitals"),
      "temporaryHitPoints",
    ),
    orcUses: int(quintRecordField(orc, "pool"), "usesRemaining"),
    casterHitPoints: int(quintRecordField(state, "qCasterVitals"), "hitPoints"),
    casterConcentrates: booleanField(state, "qCasterConcentrates"),
    breathOffered:
      !booleanField(state, "qHasBreathed") && int(state, "qBreathsLeft") > 0,
  };
}

describe("Breath Weapon damage MBT parity", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-breath-weapon-damage.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createBreathDriver(),
        maxSteps: MAX_STEPS,
        stateCheck: stateCheck(quintProjection, (spec, runtime) => {
          expect(runtime).toEqual(spec);
          return true;
        }),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
