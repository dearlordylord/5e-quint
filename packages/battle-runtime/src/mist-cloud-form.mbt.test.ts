// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-mist-cloud-form magic-item.owned-consumable-effects
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MIST_CLOUD_FORM BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// RAW trace: .references/srd-5.2.1/spells.md, "Gaseous Form" and "Dispel Magic",
// and .references/srd-5.2.1/magic-items.md, "Potion of Gaseous Form".
// The model says whom a casting can turn to mist, what a misty creature is
// offered, how fast it is, and on whom each way back ends the form; the driver
// plays each step through the acts that the battle offers.
import { Result } from "effect";
import {
  canSpendAction,
  canSpendBonusAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import { movementFeet } from "@dnd/shared/types";
import { creatureIsMistCloud } from "./active-effect/mist-cloud-form.ts";
import {
  answered,
  askedHole,
  begun,
  cancelled,
  commandAct,
  onlyHole,
  openedPlay,
  tryAnswer,
  turnStarting,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import {
  applyBattleHitPointDamage,
  applyHpHealing,
} from "./battle-reducer/damage-apply.ts";
import { potionBattle } from "./battle-reducer/held-potion.test-support.ts";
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
  characterSeed,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  combatantId,
  discoverBattleActs,
  removeBattleRuntimeCombatants,
  type AvailableBattleAct,
  type CombatantId,
} from "./index.ts";
import {
  formTargetsFill,
  landed,
  moonbeamOn,
  sessionWithState,
  turnEnded,
} from "./gaseous-form.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  maybeSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const FORM_SPELL_ID = "gaseous_form";
const DISPEL_SPELL_ID = "dispel_magic";
const FORM_POTION_ID = "magic_item_potion_of_gaseous_form";
const BEAM_SPELL_ID = "moonbeam";
const DISPEL_CHECK_DC_BASE = 10;
const casterId = combatantId("potion-holder");
const dispellerId = combatantId("potion-recipient");
const allyId = combatantId("mist-cloud-form-ally");
/** In Initiative order, by the names the model gives them. */
const CREATURES = [
  ["caster", casterId],
  ["dispeller", dispellerId],
  ["ally", allyId],
] as const;
/** More than a creature can cast in the steps of one trace. */
const CASTS = 6;

const driverSchema = {
  init: {
    beamOn: mbtPickSchemas.stringLiteral(
      "caster",
      "dispeller",
      "ally",
      "nobody",
    ),
  },
  doCast: {
    slotLevel: mbtPickSchemas.int,
    targets: mbtPickSchemas.unknown,
    willing: mbtPickSchemas.unknown,
  },
  doEndOwnForm: {},
  doUsePotion: {
    recipient: mbtPickSchemas.stringLiteral("caster", "dispeller", "ally"),
    distanceFeet: mbtPickSchemas.int,
  },
  doEndPotionForm: {},
  doDispel: {
    creature: mbtPickSchemas.stringLiteral("caster", "dispeller", "ally"),
    checkBeatsDc: mbtPickSchemas.bool,
  },
  doDropToZeroHitPoints: {
    dropped: mbtPickSchemas.stringLiteral("caster", "dispeller", "ally"),
  },
  doEndConcentration: {},
  doCasterLeaves: {},
  doEndTurn: {},
} as const;

/** The caster's turn, with this creature in the dispeller's Moonbeam. */
function openingPlay(beamOn?: CombatantId): BattlePlay {
  const { session } = potionBattle(
    FORM_POTION_ID,
    {
      spellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(FORM_SPELL_ID)],
        spellSlots: ([3, 4, 5] as const).map((spellLevel) => ({
          spellLevel,
          count: CASTS,
        })),
      }),
    },
    {
      spellcasting: wizardSpellcasting({
        preparedSpells: [DISPEL_SPELL_ID, BEAM_SPELL_ID].map(spellRecord),
        spellSlots: [
          { spellLevel: 2, count: 1 },
          { spellLevel: 3, count: CASTS },
        ],
      }),
    },
    [characterSeed({ combatantId: allyId, initiative: 5 })],
  );
  if (beamOn === undefined) return openedPlay(session);
  const lit = moonbeamOn(turnEnded(session), dispellerId, beamOn);
  return openedPlay(turnEnded(turnEnded(lit)));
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

/** The act that a creature is offered to end a potion's form. */
const endPotionFormAct = (play: BattlePlay) =>
  commandAct(play, "endMistCloudFormWithBonusAction");

function required(act: AvailableBattleAct | undefined): AvailableBattleAct {
  if (act === undefined)
    throw new Error("Expected the battle to offer the act.");
  return act;
}

/** Damage takes all its Hit Points, and healing gives them back. */
function droppedAndHealed(
  { session }: BattlePlay,
  id: CombatantId,
): BattlePlay {
  const target = requireCombatant(session.state, id);
  const state = applyBattleHitPointDamage({
    state: session.state,
    target,
    damageAmount: Number(target.hp),
    damageTypes: ["fire"],
    deathFailuresAtZeroHp: 1,
    saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
  });
  const down = requireCombatant(state, id);
  expect(Number(down.hp)).toBe(0);
  const healed = applyHpHealing(state, down, Number(target.hp));
  return openedPlay(
    sessionWithState(session, {
      ...state,
      combatants: new Map(state.combatants).set(id, healed),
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
      init: ({ beamOn }) =>
        plays(
          openingPlay(beamOn === "nobody" ? undefined : creatureNamed(beamOn)),
        ),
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
            casterId,
          ),
        );
        if (cast.tag === "accepted") return plays(cast.play);
        play = cancelled(cast.play);
        refused = true;
      },
      doEndOwnForm: () => plays(begun(play, required(endFormAct(play)))),
      doUsePotion: ({ recipient, distanceFeet }) => {
        const asked = begun(
          play,
          required(commandAct(play, "consumeHeldPotion")),
        );
        const hole = askedHole(asked, "consumableRecipient");
        const use = tryAnswer(asked, {
          kind: hole.kind,
          holeId: hole.holeId,
          value: {
            swallowed: true,
            recipient:
              recipient === "caster"
                ? { kind: "drink" }
                : {
                    kind: "administer",
                    targetId: creatureNamed(recipient),
                    distanceFeet: movementFeet(Number(distanceFeet)),
                  },
          },
        });
        if (use.tag === "accepted") return plays(use.play);
        play = cancelled(use.play);
        refused = true;
      },
      doEndPotionForm: () =>
        plays(begun(play, required(endPotionFormAct(play)))),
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
      doDropToZeroHitPoints: ({ dropped }) =>
        plays(droppedAndHealed(play, creatureNamed(dropped))),
      doEndConcentration: () =>
        plays(begun(play, required(commandAct(play, "endConcentration")))),
      doCasterLeaves: () => {
        const left = openedPlay(
          Result.getOrThrow(
            removeBattleRuntimeCombatants({
              session: play.session,
              combatantIds: [casterId],
            }),
          ),
        );
        // The model starts the next turn in the same step.
        plays(
          left.session.state.currentTurnStart === "started"
            ? left
            : turnStarting(left),
        );
      },
      doEndTurn: () =>
        plays(begun(play, required(commandAct(play, "endTurn")))),
      getState: () => projection(play, refused),
    };
  });

function projection(play: BattlePlay, refused: boolean) {
  const { session } = play;
  const { state } = session;
  const present = CREATURES.filter(([, id]) => state.combatants.has(id));
  return {
    turnOf: CREATURES.findIndex(([, id]) => id === currentActorId(state)),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    bonusActionSpent: !canSpendBonusAction(state.currentTurnResources),
    present: present.map(([name]) => name),
    misty: present.flatMap(([name, id]) =>
      creatureIsMistCloud(requireCombatant(state, id)) ? [name] : [],
    ),
    concentrating:
      (state.combatants.get(casterId)?.concentration ?? null) !== null,
    refused,
    offersCast:
      maybeSpellAct({ session, spellId: FORM_SPELL_ID }) !== undefined,
    offersDispel:
      maybeSpellAct({ session, spellId: DISPEL_SPELL_ID }) !== undefined,
    offersOwnEnd: endFormAct(play) !== undefined,
    offersPotion: commandAct(play, "consumeHeldPotion") !== undefined,
    offersPotionEnd: endPotionFormAct(play) !== undefined,
    speeds: CREATURES.map(([, id]) => {
      const creature = state.combatants.get(id);
      if (creature === undefined) return 0;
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
  const castOn = quintSet(casting["misty"], "misty");
  const potionOn = quintSet(state["qPotionMisty"], "qPotionMisty");
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    bonusActionSpent: booleanField(state, "qBonusActionSpent"),
    present: CREATURES.flatMap(([name]) =>
      name === "caster" && booleanField(state, "qCasterLeft") ? [] : [name],
    ),
    misty: CREATURES.flatMap(([name]) =>
      castOn.includes(name) || potionOn.includes(name) ? [name] : [],
    ),
    concentrating: booleanField(casting, "concentrating"),
    refused: booleanField(state, "qRefused"),
    offersCast: booleanField(state, "qOffersCast"),
    offersDispel: booleanField(state, "qOffersDispel"),
    offersOwnEnd: booleanField(state, "qOffersOwnEnd"),
    offersPotion: booleanField(state, "qOffersPotion"),
    offersPotionEnd: booleanField(state, "qOffersPotionEnd"),
    speeds: quintList(state["qSpeeds"], "qSpeeds").map((speed) =>
      numberFromQuintInt(speed, "qSpeeds"),
    ),
  };
}

it(
  "castings and a potion on up to three creatures follow the mist cloud form model",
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
