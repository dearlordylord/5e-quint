// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-save-gated-shape-shift
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// RAW trace: .references/srd-5.2.1/spells.md, "Polymorph".
// The model says which Beasts a creature can become, its Hit Points while it is
// one, what it is offered and what turns it back; the driver plays each step
// through the acts that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp, movementFeet } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  commandAct,
  openedPlay,
  playedThrough,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  concentrationSavingThrowFill,
  statBlockCatalog,
} from "./battle-runtime.test-support.ts";
import {
  sessionWithState,
  settledSession,
} from "./gaseous-form.test-support.ts";
import {
  isBattleAttackProcedureExecutionRef,
  isBattleStatBlockProcedureExecutionRef,
  type BattleProcedureExecutionRef,
} from "./identity.ts";
import {
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type CombatantId,
} from "./index.ts";
import {
  creatureOf,
  formChoice,
  formOf,
  hitWith,
  POLYMORPH,
  polymorphBattle,
  polymorphCast,
  polymorphSave,
} from "./polymorph.test-support.ts";
import {
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  maybeSpellAct,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { potentSpellcastingCleric } from "./potent-spellcasting.test-support.ts";

const ogreId = combatantId("shape-shift-ogre");
/** In Initiative order, by the names the model gives them. */
const CREATURES = [
  ["caster", spellCasterId],
  ["fighter", spellTargetId],
  ["ogre", ogreId],
] as const;
const creatureNames = ["caster", "fighter", "ogre"] as const;
const beastNames = ["rat", "dire_wolf", "giant_scorpion", "mammoth"] as const;
const OGRE = "stat_block_ogre";
const RAT = "stat_block_rat";
/** More than the caster can cast in the steps of one trace. */
const CASTS = 6;
const HIT_POINTS = 100;
/**
 * The level from which Potent Spellcasting gives Temporary Hit Points. The
 * caster is only a cleric: a level 7 wizard too would be past level 20.
 */
const CLERIC_LEVEL = 14;
/** The caster's Wisdom modifier, which Sacred Flame's damage has added. */
const WISDOM_MODIFIER = 3;
const FIGHTERS_OWN_TEMPORARY_HIT_POINTS = 10;

const driverSchema = {
  init: {},
  doCast: {
    target: mbtPickSchemas.stringLiteral(...creatureNames),
    saved: mbtPickSchemas.bool,
    beast: mbtPickSchemas.unknown,
  },
  doSwordHit: {
    target: mbtPickSchemas.stringLiteral(...creatureNames),
    damage: mbtPickSchemas.int,
    keepsConcentration: mbtPickSchemas.bool,
  },
  doSacredFlame: {
    target: mbtPickSchemas.stringLiteral(...creatureNames),
    damage: mbtPickSchemas.int,
    recipient: mbtPickSchemas.stringLiteral(...creatureNames),
    takes: mbtPickSchemas.bool,
  },
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function openingPlay(): BattlePlay {
  const cleric = potentSpellcastingCleric(CLERIC_LEVEL);
  const sword = zeroAbilityWeaponAttack("weapon_longsword");
  const session = polymorphBattle({
    ...cleric,
    spellSlots: [{ spellLevel: 4, count: CASTS }],
    attack: sword,
    targetAttack: sword,
    casterHp: HIT_POINTS,
    casterMaxHp: HIT_POINTS,
    targetHp: HIT_POINTS,
    targetMaxHp: HIT_POINTS,
    statBlockTargets: [
      {
        combatantId: ogreId,
        statBlock: assertStatBlockForTest(statBlockCatalog, statBlockId(OGRE)),
        initiative: 1,
      },
    ],
  });
  const { state } = session;
  const fighter = {
    ...creatureOf(session),
    tempHp: Hp(FIGHTERS_OWN_TEMPORARY_HIT_POINTS),
  };
  return openedPlay(
    sessionWithState(session, {
      ...state,
      combatants: new Map(state.combatants).set(spellTargetId, fighter),
    }),
  );
}

const creatureNamed = (name: string): CombatantId => {
  const creature = CREATURES.find(([known]) => known === name);
  if (creature === undefined) throw new Error(`Unknown creature ${name}.`);
  return creature[1];
};

function required(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined)
    throw new Error("Expected the battle to offer the act.");
  return act;
}

function afterConcentrationSave(play: BattlePlay, keeps: boolean): BattlePlay {
  if (play.pending === null) return play;
  return answered(
    play,
    concentrationSavingThrowFill(
      askedHole(play, "concentrationSavingThrow"),
      keeps,
    ),
  );
}

const createShapeShiftDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay();
    let refused = false;
    const plays = (next: BattlePlay) => {
      settledSession(next);
      play = next;
      refused = false;
    };
    return {
      init: () => plays(openingPlay()),
      doCast: ({ target, saved, beast }) => {
        const targetId = creatureNamed(target);
        const cast = polymorphCast(play.session, targetId);
        const rolled = answered(cast, polymorphSave(cast, saved, targetId));
        if (saved) return plays(rolled);
        const name = String(quintStateRecord(beast)["name"]);
        const shaped = tryAnswer(
          rolled,
          formChoice(rolled, `stat_block_${name}`),
        );
        if (shaped.tag === "accepted") return plays(shaped.play);
        plays(answered(shaped.play, formChoice(shaped.play, RAT)));
        refused = true;
      },
      doSwordHit: ({ target, damage, keepsConcentration }) =>
        plays(
          afterConcentrationSave(
            hitWith(play.session, creatureNamed(target), [[Number(damage)]]),
            keepsConcentration,
          ),
        ),
      doSacredFlame: ({ target, damage, recipient, takes }) =>
        plays(
          sacredFlame(play, {
            targetId: creatureNamed(target),
            damage: Number(damage),
            recipientId: creatureNamed(recipient),
            takes,
          }),
        ),
      doEndConcentration: () =>
        plays(begun(play, required(commandAct(play, "endConcentration")))),
      doEndTurn: () =>
        plays(begun(play, required(commandAct(play, "endTurn")))),
      getState: () => projection(play, refused),
    };
  });

/** Sacred Flame, whose target fails its save, and the vitality it gives. */
function sacredFlame(
  play: BattlePlay,
  {
    targetId,
    damage,
    recipientId,
    takes,
  }: {
    readonly targetId: CombatantId;
    readonly damage: number;
    readonly recipientId: CombatantId;
    /** Whether they replace what the creature has already. */
    readonly takes: boolean;
  },
): BattlePlay {
  const { session } = play;
  return playedThrough(
    play,
    spellAct({ session, spellId: sacredFlameUnitId }),
    (hole) => {
      const { holeId } = hole;
      if (hole.kind === "targetChoice") {
        return spellTargetFill(
          hole,
          sacredFlameUnitId,
          spellCasterId,
          targetId,
        );
      }
      if (hole.kind === "savingThrowOutcome") {
        return savingThrowOutcomeFill(hole, [
          { targetId, succeeded: false, withoutRoll: true },
        ]);
      }
      if (hole.kind === "rolledDice") {
        return damageRollFillWithGroups(hole, [
          [1, 1, damage - WISDOM_MODIFIER - 2],
        ]);
      }
      if (hole.kind === "cantripDamageTemporaryHitPointsRecipient") {
        return {
          kind: hole.kind,
          holeId,
          value:
            recipientId === spellCasterId
              ? { kind: "self" }
              : {
                  kind: "otherCreature",
                  targetId: recipientId,
                  distanceFeet: movementFeet(30),
                },
        };
      }
      if (hole.kind === "temporaryHitPointChoice") {
        return {
          kind: hole.kind,
          holeId,
          value: takes ? "replaceWithGranted" : "keepExisting",
        };
      }
      throw new Error(`Sacred Flame asked for ${hole.kind}.`);
    },
  );
}

/** Whether the battle offers an attack of this kind. */
const offersAttack = (
  { session }: BattlePlay,
  isOfKind: (procedureRef: BattleProcedureExecutionRef) => boolean,
): boolean =>
  discoverBattleActs(session).some(
    ({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      isOfKind(subject.procedureRef),
  );

const TRUE_FORM = "true form";

/** The Beast that the creature is, by the name that the model gives it. */
function shownForm(play: BattlePlay, id: CombatantId): string {
  const form = formOf(play.session, id);
  return form === null || form === OGRE
    ? TRUE_FORM
    : form.replace("stat_block_", "");
}

function projection(play: BattlePlay, refused: boolean) {
  const { session } = play;
  const { state } = session;
  return {
    turnOf: CREATURES.findIndex(([, id]) => id === currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    creatures: CREATURES.map(([, id]) => {
      const { hp, tempHp } = creatureOf(session, id);
      return {
        hp: Number(hp),
        tempHp: Number(tempHp),
        form: shownForm(play, id),
      };
    }),
    concentrating: creatureOf(session, spellCasterId).concentration !== null,
    refused,
    offersCast: maybeSpellAct({ session, spellId: POLYMORPH }) !== undefined,
    offersSword: offersAttack(play, isBattleAttackProcedureExecutionRef),
    offersStatBlockAttack: offersAttack(
      play,
      isBattleStatBlockProcedureExecutionRef,
    ),
  };
}

function normalizedForm(raw: unknown): string {
  if (quintVariantTag(raw, "form") === "TrueForm") return TRUE_FORM;
  const { name } = quintStateRecord(
    quintVariantValue(raw, "BeastForm", "form"),
  );
  const beast = beastNames.find((known) => known === name);
  if (beast === undefined) throw new Error(`Unknown Beast ${String(name)}.`);
  return beast;
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const creatures = state["qCreatures"];
  if (!(creatures instanceof Map))
    throw new Error("Expected Quint map field qCreatures.");
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    creatures: CREATURES.map(([name]) => {
      const creature = quintStateRecord(creatures.get(name));
      return {
        hp: numberFromQuintInt(creature["hp"], "hp"),
        tempHp: numberFromQuintInt(creature["tempHp"], "tempHp"),
        form: normalizedForm(creature["form"]),
      };
    }),
    concentrating: state["qConcentratesOn"] !== "nobody",
    refused: booleanField(state, "qRefused"),
    offersCast: booleanField(state, "qOffersCast"),
    offersSword: booleanField(state, "qOffersSword"),
    offersStatBlockAttack: booleanField(state, "qOffersStatBlockAttack"),
  };
}

it(
  "creatures become Beasts and turn back as the shape-shift model says",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-save-gated-shape-shift.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createShapeShiftDriver(),
      maxSteps: 20,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
