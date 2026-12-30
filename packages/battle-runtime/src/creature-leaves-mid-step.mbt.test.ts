// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
// RAW trace: .references/srd-5.2.1/spells.md, "Find Familiar", and
// .references/srd-5.2.1/playing-the-game.md, "Reactions". Two familiars drop in
// the middle of a hit, of their own move and of the end of their own turn. The
// model says what goes on without them; the driver plays each step through the
// host transaction, and saves and restores the battle at each pause if asked.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
import { discoverBattleActs } from "./battle-act-composition.ts";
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
  attackExecutionSelectionForSubjectForTest,
  characterAttackSubjectForTest,
  characterSeed,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  targetFill,
} from "./battle-runtime.test-support.ts";
import type { BattleRuntimeCommand } from "./battle-subjects.ts";
import {
  actorOf,
  allFail,
  attack,
  cast,
  dice,
  endTurn,
  failsAlone,
  hp,
  keeps,
  play,
  releasing,
  started,
  who,
  withCat,
  type Answers,
} from "./hunt-areas-table.test-support.ts";
import { combatantId, type CombatantId } from "./identity.ts";
import { snapshotBattle, type BattleRuntimeSession } from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { flamingSphereAreaFill } from "./unit-profile-admission-spell-fill.test-support.ts";

const wizard = combatantId("wizard");
const rival = combatantId("rival");
const target = combatantId("target");
const wizardsCat = combatantId("wizard's cat");
const targetsCat = combatantId("target's cat");

const driverSchema = {
  init: {},
  doReadyCone: {},
  doCastSphere: {},
  doFireBolt: { saved: mbtPickSchemas.bool, caught: mbtPickSchemas.unknown },
  doStruckWhileMoving: { saved: mbtPickSchemas.bool },
  doEndTurnBesideSphere: { saved: mbtPickSchemas.bool },
  doEndTurn: {},
} as const;

const opening = (): BattleRuntimeSession =>
  withCat(
    withCat(
      started(
        who(
          wizard,
          20,
          "wizard",
          ["flaming_sphere"],
          { currentHp: 100, maxHp: 100 },
          ["fire_bolt"],
        ),
        who(rival, 10, "wizard", ["burning_hands"]),
        characterSeed({
          combatantId: target,
          displayName: target,
          initiative: 5,
          currentHp: 100,
          maxHp: 100,
        }),
      ),
      wizard,
      wizardsCat,
      2,
    ),
    target,
    targetsCat,
    1,
  );

const command = (
  session: BattleRuntimeSession,
  wanted: BattleRuntimeCommand,
) => {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === wanted,
  );
  if (act === undefined) throw new Error(`Expected ${wanted}.`);
  return act.subject;
};

/** A turn that ended early hands the next one on, unstarted. */
const nextTurnStarted = (session: BattleRuntimeSession) =>
  session.state.currentTurnStart === "started"
    ? session
    : play(session, command(session, "startTurn"), {}).session;

const ordinaryDamage: Answers["attackDamageDisposition"] = (hole) => ({
  kind: hole.kind,
  holeId: hole.holeId,
  value: { kind: "ordinaryDamage" },
});

const fireBolt = (
  session: BattleRuntimeSession,
  caught: readonly CombatantId[],
  restore: boolean,
) =>
  play(
    session,
    cast(session, "fire_bolt"),
    {
      targetChoice: (hole) => targetFill(hole, target),
      attackRoll: (hole) => attack(hole, 15),
      savingThrowOutcome: allFail(rival, wizard, ...caught),
      // The cone, if the rival holds one, is rolled before the bolt's damage.
      rolledDice: (hole, nth) =>
        dice(
          hole,
          nth === 0 && session.state.readiedSpells.has(rival)
            ? [1, 1, 1]
            : [5, 5],
        ),
      concentrationSavingThrow: keeps,
    },
    { restore, onWindow: releasing(rival) },
  ).session;

const struckWhileMoving = (session: BattleRuntimeSession, restore: boolean) =>
  play(
    session,
    command(session, "move"),
    {
      movement: (hole) =>
        movementFill(hole, {
          distanceFeet: 10,
          provokedOpportunityAttacks: [
            {
              reactorId: target,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(
                  session.state,
                  target,
                  "Longsword",
                ),
              ),
            },
          ],
        }),
      attackRoll: (hole) => attack(hole, 15),
      rolledDice: (hole) => dice(hole, [4]),
      attackDamageDisposition: ordinaryDamage,
    },
    {
      restore,
      onWindow: ({ choices }) => {
        // The rival may be asked about the hit that follows, and keeps its cone.
        const strike = choices.find(
          (choice) =>
            choice.kind === "nestedProcedure" &&
            choice.subject.command === "opportunityAttack",
        );
        return strike === undefined
          ? undefined
          : {
              kind: "resolve",
              responderId: target,
              choice: opportunityAttackProcedureSelectionForTest(strike),
            };
      },
    },
  ).session;

const endTurnBesideSphere = (session: BattleRuntimeSession, restore: boolean) =>
  play(
    session,
    command(session, "movableZoneSave"),
    {
      savingThrowOutcome: failsAlone(actorOf(session)),
      rolledDice: (hole) => dice(hole, [4, 4]),
    },
    { restore },
  ).session;

const createLeavingDriver = () =>
  defineDriver(driverSchema, () => {
    let session = opening();
    return {
      init: () => {
        session = opening();
      },
      doReadyCone: () => {
        session = play(
          session,
          cast(session, "burning_hands", "attackHit"),
          {},
        ).session;
      },
      doCastSphere: () => {
        session = play(session, cast(session, "flaming_sphere"), {
          spellAreaChoice: (hole) => flamingSphereAreaFill(hole),
        }).session;
      },
      doFireBolt: ({ saved, caught }) => {
        session = fireBolt(
          session,
          quintSet(caught, "caught").map((id) => combatantId(String(id))),
          saved,
        );
      },
      doStruckWhileMoving: ({ saved }) => {
        session = nextTurnStarted(struckWhileMoving(session, saved));
      },
      doEndTurnBesideSphere: ({ saved }) => {
        session = nextTurnStarted(endTurnBesideSphere(session, saved));
      },
      doEndTurn: () => {
        session = endTurn(session).session;
      },
      getState: () => projection(session),
    };
  });

const projection = (session: BattleRuntimeSession) => {
  const { state } = session;
  const { turnOrder, round } = snapshotBattle(state);
  return {
    order: turnOrder.map(String),
    turnOf: String(actorOf(session)),
    round: Number(round),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    coneHeld: state.readiedSpells.has(rival),
    sphere: requireCombatant(state, wizard).concentration !== null,
    targetReaction: requireCombatant(state, target).reactionAvailable,
    wizardHp: hp(session, wizard),
    targetHp: hp(session, target),
    nothingIsOpen:
      state.interruptStack.length === 0 &&
      state.subjectResolutionPhase.kind === "subjectSelection",
  };
};

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  return {
    order: quintList(state["qOrder"], "qOrder").map((creature) =>
      String(quintStateRecord(creature)["id"]),
    ),
    turnOf: String(state["qTurnOf"]),
    round: numberFromQuintInt(state["qRound"], "qRound"),
    acted: booleanField(state, "qActed"),
    coneHeld: booleanField(state, "qConeHeld"),
    sphere: booleanField(state, "qSphere"),
    targetReaction: booleanField(state, "qTargetReaction"),
    wizardHp: numberFromQuintInt(state["qWizardHp"], "qWizardHp"),
    targetHp: numberFromQuintInt(state["qTargetHp"], "qTargetHp"),
    // Each step of the model is complete.
    nothingIsOpen: true,
  };
}

it(
  "a familiar that drops leaves everybody else's step and turn",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-creature-leaves-mid-step.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createLeavingDriver(),
      maxSteps: 24,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
