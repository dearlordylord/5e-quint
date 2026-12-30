// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-curse-removal
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CURSE_REMOVAL
//
// Plays Remove Curse in production battles. The rules stand in
// spell-curse-removal.qnt, and battle-runtime-curse-removal.mbt.qnt says what is
// left out.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import { openedPlay, type BattlePlay } from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintField,
  quintSet,
  quintStateRecord,
  stateCheck,
  stringLiteralField,
  stringLiteralValue,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { expendedSlotsForSpellLevel } from "./battle-runtime.test-support.ts";
import {
  CURSE_SPELL_SLOTS,
  curseRemovalBattle,
  laidSpells,
  lays,
  removesCurses,
  turnEnded,
  type LastingCast,
} from "./curse-removal.test-support.ts";
import {
  requireCombatant,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const MAX_STEPS = 20;
const CREATURES = ["cleric", "warlock"] as const;
type Creature = (typeof CREATURES)[number];
const CREATURE_IDS = { cleric: spellCasterId, warlock: spellTargetId } as const;

function creatureOf(id: string): Creature {
  const creature = CREATURES.find((name) => CREATURE_IDS[name] === id);
  if (creature === undefined) throw new Error(`Unexpected creature: ${id}.`);
  return creature;
}

const driverSchema = {
  init: {},
  doHex: {},
  doHuntersMark: {},
  doBestowCurse: {},
  doLongBestowCurse: {},
  doRemoveCurse: { touched: mbtPickSchemas.stringLiteral(...CREATURES) },
  doEndTurn: {},
} as const;

function createCurseRemovalDriver() {
  return defineDriver(driverSchema, () => {
    let play = openedBattle();
    const laysOnTheOther = (cast: LastingCast) => () => {
      play = lays(
        play,
        cast,
        acting(play) === "cleric" ? CREATURE_IDS.warlock : CREATURE_IDS.cleric,
      );
    };
    return {
      init: () => {
        play = openedBattle();
      },
      doHex: laysOnTheOther("hex"),
      doHuntersMark: laysOnTheOther("huntersMark"),
      doBestowCurse: laysOnTheOther("bestowCurse"),
      doLongBestowCurse: laysOnTheOther("longBestowCurse"),
      doRemoveCurse: ({ touched }) => {
        play = removesCurses(play, CREATURE_IDS[touched]);
      },
      doEndTurn: () => {
        play = turnEnded(play);
      },
      getState: () => projection(play),
    };
  });
}

const openedBattle = (): BattlePlay =>
  openedPlay(curseRemovalBattle({ extraTargetIds: [] }));

const acting = ({ session }: BattlePlay): Creature =>
  creatureOf(currentActorId(session.state));

type Projection = {
  /** Sorted, and castings that are alike count once, as in the model's set. */
  readonly laid: readonly string[];
  readonly acting: Creature;
  readonly concentrating: readonly Creature[];
  readonly spentSlots: readonly number[];
};

function laidSpellLine(spell: {
  readonly caster: Creature;
  readonly target: Creature;
  readonly isCurse: boolean;
  readonly concentration: boolean;
}): string {
  return [
    `${spell.caster} on ${spell.target}`,
    spell.isCurse ? "curse" : "no curse",
    spell.concentration ? "Concentration" : "no Concentration",
  ].join(", ");
}

const sortedOnce = (lines: readonly string[]) => [...new Set(lines)].sort();

function projection(play: BattlePlay): Projection {
  const { state } = play.session;
  return {
    laid: sortedOnce(
      laidSpells(state).map(({ casterId, targetId, ...spell }) =>
        laidSpellLine({
          ...spell,
          caster: creatureOf(casterId),
          target: creatureOf(targetId),
        }),
      ),
    ),
    acting: acting(play),
    concentrating: CREATURES.filter(
      (creature) =>
        requireCombatant(state, CREATURE_IDS[creature]).concentration !== null,
    ),
    spentSlots: CREATURES.flatMap((creature) =>
      CURSE_SPELL_SLOTS.map(({ spellLevel }) =>
        expendedSlotsForSpellLevel(state, CREATURE_IDS[creature], spellLevel),
      ),
    ),
  };
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const concentrating = quintSet(
    quintField(state, "qConcentrating"),
    "qConcentrating",
  ).map((name) => stringLiteralValue(name, "creature", CREATURES));
  return {
    laid: sortedOnce(
      quintSet(quintField(state, "qLaid"), "qLaid").map((spell) => {
        const record = quintStateRecord(spell);
        return laidSpellLine({
          caster: stringLiteralField(record, "caster", CREATURES),
          target: stringLiteralField(record, "target", CREATURES),
          isCurse: booleanField(record, "isCurse"),
          concentration: booleanField(record, "concentration"),
        });
      }),
    ),
    acting: stringLiteralField(state, "qActing", CREATURES),
    concentrating: CREATURES.filter((creature) =>
      concentrating.includes(creature),
    ),
    spentSlots: spentSlots(quintField(state, "qSpentSlots")),
  };
}

function spentSlots(raw: unknown): readonly number[] {
  if (!(raw instanceof Map)) throw new Error("Expected the spent slots.");
  const spent = new Map(
    [...raw].map(([key, value]) => [
      JSON.stringify(key, (_field, part: unknown) =>
        typeof part === "bigint" ? Number(part) : part,
      ),
      numberFromQuintInt(value, "qSpentSlots"),
    ]),
  );
  return CREATURES.flatMap((creature) =>
    CURSE_SPELL_SLOTS.map(({ spellLevel }) => {
      const count = spent.get(JSON.stringify([creature, spellLevel]));
      if (count === undefined)
        throw new Error(`Expected ${creature}'s level ${spellLevel} slots.`);
      return count;
    }),
  );
}

describe("curse removal focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-curse-removal.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createCurseRemovalDriver(),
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
