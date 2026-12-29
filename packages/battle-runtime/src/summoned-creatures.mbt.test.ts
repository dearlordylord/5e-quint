// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning
// RAW trace: .references/srd-5.2.1/spells.md, "Find Steed" and "Giant Insect".
// Two casters summon steeds and insects in a fight with a monster. The model
// says who is in the battle, whose turn it is, who concentrates and whether a
// centipede's venom is on the monster; the driver plays each step through the acts
// that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  askedHole,
  begun,
  cancelled,
  commandAct,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  quintList,
  quintRecordField,
  quintSet,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  concentrationSavingThrowFill,
  transactionHoleForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  attacked,
  damaged,
  findSteedUnitId,
  order,
  secondSteedId,
  steedBattle,
  steedId,
} from "./find-steed.test-support.ts";
import { combatantId, type CombatantId } from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellAct,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  bonusActionAct,
  bonusActionAnswer,
  bonusActionBegun,
  isPoisoned,
} from "./steed-bonus-actions.test-support.ts";

/** More than a caster can use in the steps of one trace. */
const SPELL_SLOTS = [
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 6 },
] as const;
const giantInsectUnitId = "giant_insect";
const PREPARED_SPELLS = [
  spellRecord(findSteedUnitId),
  spellRecord(giantInsectUnitId),
];
const secondCasterId = combatantId("summoned-creatures-second-caster");
/** The creatures by the names that the model gives them. */
const CREATURES = {
  "first caster": spellCasterId,
  monster: spellTargetId,
  "second caster": secondCasterId,
  summoned: steedId,
  "second summoned": secondSteedId,
} as const;

const driverSchema = {
  init: { withCentipede: mbtPickSchemas.bool },
  doCast: {
    insect: mbtPickSchemas.bool,
    creature: mbtPickSchemas.stringLiteral("summoned", "second summoned"),
    form: mbtPickSchemas.int,
    distanceFeet: mbtPickSchemas.int,
    seen: mbtPickSchemas.bool,
  },
  doStrikeDead: {
    target: mbtPickSchemas.stringLiteral(
      "first caster",
      "second caster",
      "summoned",
      "second summoned",
    ),
  },
  doEndConcentration: {},
  doSpew: { succeeded: mbtPickSchemas.bool, inRange: mbtPickSchemas.bool },
  doEndTurn: {},
} as const;

/** One hit kills a caster outright: it has 1 Hit Point, also as its maximum. */
const openingPlay = (): BattlePlay =>
  openedPlay(
    steedBattle({
      preparedSpells: PREPARED_SPELLS,
      targetStatBlock: statBlockWithCreatureType("humanoid"),
      spellSlots: SPELL_SLOTS,
      casterHp: 1,
      casterMaxHp: 1,
      extraTargetIds: [secondCasterId],
      extraTargetHp: 1,
      extraTargetMaxHp: 1,
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells: PREPARED_SPELLS,
        spellSlots: SPELL_SLOTS,
      }),
    }),
  );

function creatureNamed(name: unknown): CombatantId {
  const creature = Object.entries(CREATURES).find(([known]) => known === name);
  if (creature === undefined)
    throw new Error(`The model names ${String(name)}.`);
  return creature[1];
}

type Casting = {
  readonly insect: boolean;
  readonly creature: "summoned" | "second summoned";
  readonly form: number;
  readonly distanceFeet: number;
  readonly seen: boolean;
};

function castAnswered(
  play: BattlePlay,
  { insect, creature, form, distanceFeet, seen }: Casting,
) {
  const asked = begun(
    play,
    spellAct({
      session: play.session,
      spellId: insect ? giantInsectUnitId : findSteedUnitId,
    }),
  );
  const placement = summonedCreaturePlacementFill(
    askedHole(asked, "summonedCreaturePlacement"),
    {
      combatantId: CREATURES[creature],
      formOrdinal: form,
      distanceFeet: movementFeet(distanceFeet),
    },
  );
  const { casterSightFacts } = placement.value;
  return tryAnswer(
    asked,
    // Only a spell that needs it asks for the caster's view of the space.
    casterSightFacts === undefined
      ? placement
      : {
          ...placement,
          value: {
            ...placement.value,
            casterSightFacts: { ...casterSightFacts, hasSightLine: seen },
          },
        },
  );
}

const withCentipede = (play: BattlePlay): BattlePlay => {
  const { tag, play: cast } = castAnswered(play, {
    insect: true,
    creature: "summoned",
    form: 1,
    distanceFeet: 5,
    seen: true,
  });
  if (tag === "refused") throw new Error("The centipede can't be summoned.");
  return cast;
};

const createSummoningDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay();
    let refused = false;
    return {
      init: (opening) => {
        play = opening.withCentipede
          ? withCentipede(openingPlay())
          : openingPlay();
        refused = false;
      },
      doCast: ({ insect, creature, form, distanceFeet, seen }) => {
        const answer = castAnswered(play, {
          insect,
          creature,
          form,
          distanceFeet,
          seen,
        });
        refused = answer.tag === "refused";
        play = answer.tag === "refused" ? cancelled(answer.play) : answer.play;
      },
      doStrikeDead: ({ target }) => {
        const targetId = CREATURES[target];
        const struck = openedPlay(
          attacked(
            damaged(play.session, targetId, 1),
            currentActorId(play.session.state),
            targetId,
            4,
            "ordinaryDamage",
            // The save comes first, and death ends Concentration anyway.
            requireCombatant(play.session.state, targetId).concentration ===
              null
              ? []
              : [
                  (result) =>
                    concentrationSavingThrowFill(
                      transactionHoleForTest(
                        result,
                        "concentrationSavingThrow",
                      ),
                      true,
                    ),
                ],
          ),
        );
        // A summoned creature that disappears on its turn hands the turn on, unstarted.
        const startTurn = commandAct(struck, "startTurn");
        play = startTurn === undefined ? struck : begun(struck, startTurn);
        refused = false;
      },
      doEndConcentration: () => {
        const endConcentration = commandAct(play, "endConcentration");
        if (endConcentration === undefined)
          throw new Error("The caster can't end its Concentration.");
        play = begun(play, endConcentration);
        refused = false;
      },
      doSpew: ({ succeeded, inRange }) => {
        const asked = bonusActionBegun(play);
        const saved = bonusActionAnswer(
          askedHole(asked, "savingThrowOutcome"),
          { succeeded },
        );
        const answer = tryAnswer(
          asked,
          // The table says that a target is in range, or nothing about it.
          inRange || saved.kind !== "savingThrowOutcome"
            ? saved
            : { ...saved, spatialFacts: [] },
        );
        refused = answer.tag === "refused";
        play = answer.tag === "refused" ? cancelled(answer.play) : answer.play;
      },
      doEndTurn: () => {
        const endTurn = commandAct(play, "endTurn");
        if (endTurn === undefined) throw new Error("The turn can't end.");
        play = begun(play, endTurn);
        refused = false;
      },
      getState: () => projection(play, refused),
    };
  });

const projection = (play: BattlePlay, refused: boolean) => ({
  ...battleProjection(play),
  // A steed has a Bonus Action of its own.
  offersSpew: bonusActionAct(play)?.label === "Venomous Spew",
  poisoned: isPoisoned(play, spellTargetId),
  refused,
});

const battleProjection = ({ session }: BattlePlay) => ({
  order: order(session),
  turnOf: currentActorId(session.state),
  acted: !canSpendAction(session.state.currentTurnResources, "magic"),
  concentrating: [spellCasterId, secondCasterId].filter(
    (casterId) =>
      requireCombatant(session.state, casterId).concentration !== null,
  ),
});

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  return {
    order: quintList(state["qBattle"], "qBattle").map((creature) =>
      creatureNamed(quintStateRecord(creature)["id"]),
    ),
    turnOf: creatureNamed(state["qTurnOf"]),
    acted: booleanField(state, "qActed"),
    refused: booleanField(state, "qRefused"),
    offersSpew: booleanField(state, "qOffersSpew"),
    poisoned: quintSet(state["qPoisoners"], "qPoisoners").length > 0,
    concentrating: [spellCasterId, secondCasterId].filter((casterId) =>
      quintSet(state["qConcentrating"], "qConcentrating").some(
        (name) => creatureNamed(name) === casterId,
      ),
    ),
  };
}

it(
  "two casters and their steeds and insects follow the summoning model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-summoned-creatures.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createSummoningDriver(),
      maxSteps: 16,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
