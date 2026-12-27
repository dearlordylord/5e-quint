// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning
// RAW trace: .references/srd-5.2.1/spells.md, "Find Steed". Two casters summon
// steeds in a fight with a monster. The model says who is in the battle and
// whose turn it is; the driver plays each step through the acts that the battle
// offers.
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
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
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
import { statBlockWithCreatureType } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  spellAct,
  summonedCreaturePlacementFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** More than a caster can use in the steps of one trace. */
const SPELL_SLOTS = [
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
] as const;
const secondCasterId = combatantId("summoned-creatures-second-caster");
/** The creatures by the names that the model gives them. */
const CREATURES = {
  "first caster": spellCasterId,
  monster: spellTargetId,
  "second caster": secondCasterId,
  steed: steedId,
  "second steed": secondSteedId,
} as const;

const driverSchema = {
  init: {},
  doCast: {
    creature: mbtPickSchemas.stringLiteral("steed", "second steed"),
    form: mbtPickSchemas.int,
    distanceFeet: mbtPickSchemas.int,
  },
  doStrikeDead: {
    target: mbtPickSchemas.stringLiteral(
      "first caster",
      "second caster",
      "steed",
      "second steed",
    ),
  },
  doEndTurn: {},
} as const;

/** One hit kills a caster outright: it has 1 Hit Point, also as its maximum. */
const openingPlay = (): BattlePlay =>
  openedPlay(
    steedBattle({
      targetStatBlock: statBlockWithCreatureType("humanoid"),
      spellSlots: SPELL_SLOTS,
      casterHp: 1,
      casterMaxHp: 1,
      extraTargetIds: [secondCasterId],
      extraTargetHp: 1,
      extraTargetMaxHp: 1,
      extraTargetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(findSteedUnitId)],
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

const createSummoningDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay();
    let refused = false;
    return {
      init: () => {
        play = openingPlay();
        refused = false;
      },
      doCast: ({ creature, form, distanceFeet }) => {
        const asked = begun(
          play,
          spellAct({
            session: play.session,
            spellId: findSteedUnitId,
          }),
        );
        const answer = tryAnswer(
          asked,
          summonedCreaturePlacementFill(
            askedHole(asked, "summonedCreaturePlacement"),
            {
              combatantId: CREATURES[creature],
              formOrdinal: form,
              distanceFeet: movementFeet(distanceFeet),
            },
          ),
        );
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
          ),
        );
        // A steed that disappears on its turn hands the turn on, unstarted.
        const startTurn = commandAct(struck, "startTurn");
        play = startTurn === undefined ? struck : begun(struck, startTurn);
        refused = false;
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

const projection = ({ session }: BattlePlay, refused: boolean) => ({
  order: order(session),
  turnOf: currentActorId(session.state),
  acted: !canSpendAction(session.state.currentTurnResources, "magic"),
  refused,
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
  };
}

it(
  "two casters and their steeds follow the summoning model",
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
