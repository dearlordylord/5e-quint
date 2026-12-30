// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-mist-cloud-form
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MIST_CLOUD_FORM
// RAW trace: .references/srd-5.2.1/spells.md, "Gaseous Form" and "Dispel Magic".
// The model says whom a casting can turn to mist, what a misty creature is
// offered, how fast it is, and on whom each way back ends the form; the driver
// plays each step through the acts that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import { creatureIsMistCloud } from "./active-effect/mist-cloud-form.ts";
import {
  answered,
  askedHole,
  begun,
  cancelled,
  commandAct,
  onlyHole,
  openedPlay,
  playedThrough,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { representedMovementSpeedKinds } from "./battle-reducer/movement-speed-facts.ts";
import { effectiveMovementSpeed } from "./battle-reducer/movement-speed.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintList,
  quintRecordField,
  quintSet,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  abilityCheckFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  type AvailableBattleAct,
  type CombatantId,
} from "./index.ts";
import { formTargetsFill } from "./gaseous-form.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  maybeSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const FORM_SPELL_ID = "gaseous_form";
const DISPEL_SPELL_ID = "dispel_magic";
const DISPEL_CHECK_DC_BASE = 10;
const allyId = combatantId("mist-cloud-form-ally");
/** In Initiative order, by the names the model gives them. */
const CREATURES = [
  ["caster", spellCasterId],
  ["dispeller", spellTargetId],
  ["ally", allyId],
] as const;
/** More than a creature can cast in the steps of one trace. */
const CASTS = 6;

const driverSchema = {
  init: {},
  doCast: {
    slotLevel: mbtPickSchemas.int,
    targets: mbtPickSchemas.unknown,
    willing: mbtPickSchemas.unknown,
  },
  doEndOwnForm: {},
  doDispel: {
    creature: mbtPickSchemas.stringLiteral("caster", "dispeller", "ally"),
    checkBeatsDc: mbtPickSchemas.bool,
  },
  doEndConcentration: {},
  doEndTurn: {},
} as const;

function openingPlay(): BattlePlay {
  return openedPlay(
    spellBattle({
      preparedSpells: [spellRecord(FORM_SPELL_ID)],
      spellSlots: ([3, 4, 5] as const).map((spellLevel) => ({
        spellLevel,
        count: CASTS,
      })),
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(DISPEL_SPELL_ID)],
        spellSlots: [{ spellLevel: 3, count: CASTS }],
      }),
      extraTargetIds: [allyId],
    }),
  );
}

const creatureNamed = (name: string): CombatantId => {
  const creature = CREATURES.find(([known]) => known === name);
  if (creature === undefined) throw new Error(`Unknown creature ${name}.`);
  return creature[1];
};

const namedCreatures = (raw: unknown, field: string): readonly CombatantId[] =>
  quintSet(raw, field).map((name) => creatureNamed(String(name)));

/** The act that a misty creature is offered to end its form. */
const endFormAct = ({ session }: BattlePlay): AvailableBattleAct | undefined =>
  discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "endMistCloudForm",
  );

function required(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined)
    throw new Error("Expected the battle to offer the act.");
  return act;
}

/** Each creature that lost its Fly Speed stood on the ground. */
function landed(play: BattlePlay): BattlePlay {
  const act = commandAct(play, "resolveGrantedFlightEnd");
  return act === undefined
    ? play
    : landed(
        playedThrough(play, act, (hole) => {
          if (hole.kind !== "grantedFlightEndDisposition")
            throw new Error(`Unexpected question: ${hole.kind}.`);
          return {
            kind: hole.kind,
            holeId: hole.holeId,
            value: { kind: "notAloft" },
          };
        }),
      );
}

const createMistCloudFormDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay();
    let refused = false;
    const plays = (next: BattlePlay) => {
      play = landed(next);
      refused = false;
    };
    return {
      init: () => plays(openingPlay()),
      doCast: ({ slotLevel, targets, willing }) => {
        const asked = begun(
          play,
          spellAct({
            session: play.session,
            spellId: FORM_SPELL_ID,
            slotLevel,
          }),
        );
        const cast = tryAnswer(
          asked,
          formTargetsFill(
            onlyHole(asked),
            namedCreatures(targets, "targets"),
            namedCreatures(willing, "willing"),
          ),
        );
        if (cast.tag === "accepted") return plays(cast.play);
        play = cancelled(cast.play);
        refused = true;
      },
      doEndOwnForm: () => plays(begun(play, required(endFormAct(play)))),
      doDispel: ({ creature, checkBeatsDc }) => {
        const asked = begun(
          play,
          spellAct({ session: play.session, spellId: DISPEL_SPELL_ID }),
        );
        const hole = askedHole(asked, "ongoingSpellTargetChoice");
        const target = {
          kind: "combatant",
          combatantId: creatureNamed(creature),
        } as const;
        const aimed = answered(asked, {
          kind: hole.kind,
          holeId: hole.holeId,
          value: target,
          spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
        });
        if (aimed.pending === null) return plays(aimed);
        const check = askedHole(aimed, "spellcastingAbilityCheck");
        const dc =
          DISPEL_CHECK_DC_BASE +
          Number(check.spellcastingAbilityCheck.contestedSpellLevel);
        plays(
          answered(aimed, abilityCheckFill(check, checkBeatsDc ? dc : dc - 1)),
        );
      },
      doEndConcentration: () =>
        plays(begun(play, required(commandAct(play, "endConcentration")))),
      doEndTurn: () =>
        plays(begun(play, required(commandAct(play, "endTurn")))),
      getState: () => projection(play, refused),
    };
  });

function projection(play: BattlePlay, refused: boolean) {
  const { session } = play;
  const { state } = session;
  return {
    turnOf: CREATURES.findIndex(([, id]) => id === currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    misty: CREATURES.flatMap(([name, id]) =>
      creatureIsMistCloud(requireCombatant(state, id)) ? [name] : [],
    ),
    concentrating:
      requireCombatant(state, spellCasterId).concentration !== null,
    refused,
    offersCast:
      maybeSpellAct({ session, spellId: FORM_SPELL_ID }) !== undefined,
    offersDispel:
      maybeSpellAct({ session, spellId: DISPEL_SPELL_ID }) !== undefined,
    offersOwnEnd: endFormAct(play) !== undefined,
    speeds: CREATURES.map(([, id]) => {
      const creature = requireCombatant(state, id);
      const [kind, ...others] = representedMovementSpeedKinds(state, creature);
      if (kind === undefined || others.length > 0)
        throw new Error("Expected one way to move.");
      return Number(effectiveMovementSpeed(state, creature, kind));
    }),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const casting = quintRecordField(state, "qCasting");
  const misty = quintSet(casting["misty"], "misty");
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    misty: CREATURES.flatMap(([name]) => (misty.includes(name) ? [name] : [])),
    concentrating: booleanField(casting, "concentrating"),
    refused: booleanField(state, "qRefused"),
    offersCast: booleanField(state, "qOffersCast"),
    offersDispel: booleanField(state, "qOffersDispel"),
    offersOwnEnd: booleanField(state, "qOffersOwnEnd"),
    speeds: quintList(state["qSpeeds"], "qSpeeds").map((speed) =>
      numberFromQuintInt(speed, "qSpeeds"),
    ),
  };
}

it(
  "castings on up to three creatures follow the mist cloud form model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-mist-cloud-form.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createMistCloudFormDriver(),
      maxSteps: 14,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
