// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-soundless-area
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOUNDLESS_AREA
//
// Plays Silence in production battles. The rules stand in
// spell-soundless-area-core.qnt, and battle-runtime-soundless-area.mbt.qnt says
// what is left out.
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Hp } from "@dnd/shared/types";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { describe, expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./battle-reducer/magic-suppression-membership.ts";
import { SUBTLE_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import { soundlessAreas } from "./battle-reducer/soundless-area.ts";
import {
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
import {
  concentrationSavingThrowFill,
  expendedSlotsForSpellLevel,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { battleAreaId } from "./identity.ts";
import { discoverBattleActs } from "./index.ts";
import {
  antimagicFieldFill,
  reportInsideArea,
  requireSettled,
  silenceBattle,
  silenceSpellId,
  subtleSorcerer,
} from "./soundless-area.test-support.ts";
import { damageRollFillWithGroups } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellInvocationForAvailableAct } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  requireCombatant,
  spellAct,
  spellCasterId,
  spellRecord,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

const MAX_STEPS = 20;
const CREATURES = ["sorcerer", "wizard"] as const;
type Creature = (typeof CREATURES)[number];
const CREATURE_IDS = {
  sorcerer: spellCasterId,
  wizard: spellTargetId,
} as const;
const HIT_POINTS = Hp(100);
const LEVEL_TWO_SLOTS = 4;
const CAST_NAMES: ReadonlyMap<string, string> = new Map([
  ["command", "command"],
  ["hypnotic_pattern", "hypnotic pattern"],
]);
const SPELL_IDS = ["shatter", ...CAST_NAMES.keys()];
const SPELL_SLOTS = [
  { spellLevel: 1, count: 1 },
  { spellLevel: 2, count: LEVEL_TWO_SLOTS },
  { spellLevel: 3, count: 1 },
] as const;
const ANTIMAGIC_FIELD = { spellId: "antimagic_field", slotLevel: 8 } as const;

const driverSchema = {
  init: {},
  doCastSilence: { inside: mbtPickSchemas.unknown },
  doCastShatter: { keepsConcentration: mbtPickSchemas.bool },
  doCastAntimagicField: { around: mbtPickSchemas.unknown },
  doReport: {
    areaCaster: mbtPickSchemas.stringLiteral(...CREATURES),
    inside: mbtPickSchemas.unknown,
  },
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function createSoundlessAreaDriver() {
  return defineDriver(driverSchema, () => {
    let play = openedBattle();
    let castings = 0;
    return {
      init: () => {
        play = openedBattle();
      },
      doCastSilence: ({ inside }) => {
        castings += 1;
        play = afterSilence(play, `area-${castings}`, creatures(inside));
      },
      doCastShatter: ({ keepsConcentration }) => {
        play = afterShatter(play, keepsConcentration);
      },
      doCastAntimagicField: ({ around }) => {
        play = afterAntimagicField(play, creatures(around));
      },
      doReport: ({ areaCaster, inside }) => {
        play = afterReport(play, areaCaster, creatures(inside));
      },
      doEndConcentration: () => {
        play = begunCommand(play, "endConcentration");
      },
      doEndTurn: () => {
        play = begunCommand(play, "endTurn");
      },
      getState: () => projection(play),
    };
  });
}

const openedBattle = (): BattlePlay =>
  openedPlay(
    silenceBattle(SPELL_IDS, {
      ...subtleSorcerer(1),
      spellSlots: SPELL_SLOTS,
      casterHp: HIT_POINTS,
      casterMaxHp: HIT_POINTS,
      targetHp: HIT_POINTS,
      targetMaxHp: HIT_POINTS,
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [
          silenceSpellId,
          ...SPELL_IDS,
          ANTIMAGIC_FIELD.spellId,
        ].map((id) => spellRecord(id)),
        spellSlots: [
          ...SPELL_SLOTS,
          { spellLevel: ANTIMAGIC_FIELD.slotLevel, count: 1 },
        ],
      }),
    }),
  );

const acting = ({ session }: BattlePlay): Creature =>
  creatureOf(currentActorId(session.state));

function creatureOf(id: string): Creature {
  const creature = CREATURES.find((name) => CREATURE_IDS[name] === id);
  if (creature === undefined) throw new Error(`Unexpected creature: ${id}.`);
  return creature;
}

const levelTwoCast = ({ session }: BattlePlay, spellId: string) =>
  spellAct({ session, spellId, slotLevel: 2 });

function begunCommand(
  play: BattlePlay,
  command: "endConcentration" | "endTurn",
): BattlePlay {
  const act = commandAct(play, command);
  if (act === undefined) throw new Error(`Expected the act: ${command}.`);
  return begun(play, act);
}

function afterSilence(
  play: BattlePlay,
  areaName: string,
  inside: readonly Creature[],
): BattlePlay {
  const asked = begun(play, levelTwoCast(play, silenceSpellId));
  return answered(asked, {
    kind: "spellAreaChoice",
    holeId: askedHole(asked, "spellAreaChoice").holeId,
    value: {
      kind: "soundlessArea",
      areaId: battleAreaId(areaName),
      insideIds: inside.map((creature) => CREATURE_IDS[creature]),
    },
  });
}

/** The other creature fails its save, and each die shows 3. */
function afterShatter(
  play: BattlePlay,
  keepsConcentration: boolean,
): BattlePlay {
  const targetId =
    acting(play) === "sorcerer" ? CREATURE_IDS.wizard : CREATURE_IDS.sorcerer;
  const cast = begun(play, levelTwoCast(play, "shatter"));
  const saved = answered(cast, {
    kind: "savingThrowOutcome",
    holeId: askedHole(cast, "savingThrowOutcome").holeId,
    value: {
      area: {
        kind: "pointOriginSphereObjectDamageArea",
        originAnchor: { kind: "combatant", combatantId: targetId },
        affectedTargetIds: [targetId],
        nonmagicalUnattendedObjectDamageFacts: [],
      },
      outcomes: [{ targetId, succeeded: false, withoutRoll: true }],
    },
  });
  const damaged = answered(
    saved,
    damageRollFillWithGroups(askedHole(saved, "rolledDice"), [[3, 3, 3]]),
  );
  return damaged.pending === null
    ? damaged
    : answered(
        damaged,
        concentrationSavingThrowFill(
          askedHole(damaged, "concentrationSavingThrow"),
          keepsConcentration,
        ),
      );
}

function afterAntimagicField(
  play: BattlePlay,
  around: readonly Creature[],
): BattlePlay {
  const { session } = play;
  const asked = begun(play, spellAct({ session, ...ANTIMAGIC_FIELD }));
  return answered(
    asked,
    antimagicFieldFill(
      askedHole(asked, "spellAreaChoice"),
      around.map((creature) => CREATURE_IDS[creature]),
    ),
  );
}

function afterReport(
  play: BattlePlay,
  areaCaster: Creature,
  inside: readonly Creature[],
): BattlePlay {
  const area = soundlessAreas(play.session.state).find(
    ({ sourceCombatantId }) => sourceCombatantId === CREATURE_IDS[areaCaster],
  );
  if (area === undefined) throw new Error(`Expected ${areaCaster}'s area.`);
  return openedPlay(
    requireSettled(
      reportInsideArea(
        play.session,
        area,
        inside.map((creature) => CREATURE_IDS[creature]),
      ),
    ).session,
  );
}

type Projection = {
  readonly areas: readonly {
    readonly caster: Creature;
    readonly inside: readonly Creature[];
    readonly roundsLeft: number;
  }[];
  readonly inAntimagic: readonly Creature[];
  readonly acting: Creature;
  readonly deafened: readonly Creature[];
  readonly hitPoints: readonly number[];
  readonly levelTwoSlots: readonly number[];
  readonly offered: readonly string[];
};

function projection(play: BattlePlay): Projection {
  const { state } = play.session;
  return {
    areas: soundlessAreas(state)
      .map((area) => ({
        caster: creatureOf(area.sourceCombatantId),
        inside: CREATURES.filter((creature) =>
          area.insideIds.includes(CREATURE_IDS[creature]),
        ),
        roundsLeft: Number(area.expiresAt.durationTicks),
      }))
      .sort(byCaster),
    inAntimagic: CREATURES.filter((creature) =>
      combatantInsideActiveMagicSuppressionEmanation(
        state,
        CREATURE_IDS[creature],
      ),
    ),
    acting: acting(play),
    deafened: CREATURES.filter((creature) =>
      hasCondition(
        combatantConditions(
          state,
          requireCombatant(state, CREATURE_IDS[creature]),
        ),
        "deafened",
      ),
    ),
    hitPoints: CREATURES.map((creature) =>
      Number(requireCombatant(state, CREATURE_IDS[creature]).hp),
    ),
    levelTwoSlots: CREATURES.map(
      (creature) =>
        LEVEL_TWO_SLOTS -
        expendedSlotsForSpellLevel(state, CREATURE_IDS[creature], 2),
    ),
    offered: offeredCasts(play),
  };
}

const byCaster = (
  left: { readonly caster: Creature },
  right: { readonly caster: Creature },
) => left.caster.localeCompare(right.caster);

/** The offered casts of Command and Hypnotic Pattern as Magic actions. */
function offeredCasts({ session }: BattlePlay): readonly string[] {
  return discoverBattleActs(session)
    .flatMap((act) => {
      const { subject } = act;
      const name = CAST_NAMES.get(
        spellInvocationForAvailableAct(session.state, act)?.spellId ?? "",
      );
      return subject.tag !== "actionSpell" ||
        subject.mode.tag !== "cast" ||
        name === undefined
        ? []
        : [
            subject.metamagic?.some(
              ({ effectKind }) => effectKind === SUBTLE_METAMAGIC_EFFECT_KIND,
            )
              ? `subtle ${name}`
              : name,
          ];
    })
    .filter((name, index, names) => names.indexOf(name) === index)
    .sort();
}

function quintProjection(raw: unknown): Projection {
  const state = quintStateRecord(raw);
  const perCreature = (field: string): readonly number[] => {
    const values = quintField(state, field);
    if (!(values instanceof Map)) throw new Error(`Expected the map ${field}.`);
    return CREATURES.map((creature) =>
      numberFromQuintInt(values.get(creature), field),
    );
  };
  return {
    areas: quintSet(quintField(state, "qAreas"), "qAreas")
      .map((area) => {
        const record = quintStateRecord(area);
        return {
          caster: stringLiteralField(record, "caster", CREATURES),
          inside: creatures(quintField(record, "inside")),
          roundsLeft: numberFromQuintInt(record["roundsLeft"], "roundsLeft"),
        };
      })
      .sort(byCaster),
    inAntimagic: creatures(quintField(state, "qInAntimagic")),
    acting: stringLiteralField(state, "qActing", CREATURES),
    deafened: creatures(quintField(state, "qDeafened")),
    hitPoints: perCreature("qHitPoints"),
    levelTwoSlots: perCreature("qLevelTwoSlots"),
    offered: quintSet(quintField(state, "qOffered"), "qOffered")
      .map(String)
      .sort(),
  };
}

function creatures(raw: unknown): readonly Creature[] {
  const names = quintSet(raw, "creatures").map((name) =>
    stringLiteralValue(name, "creature", CREATURES),
  );
  return CREATURES.filter((creature) => names.includes(creature));
}

describe("soundless area focused MBT", () => {
  it(
    "matches production battles against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-soundless-area.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSoundlessAreaDriver(),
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
