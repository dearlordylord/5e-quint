// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.ENCLOSING_BARRIER
// RAW trace: .references/srd-5.2.1/spells.md, "Resilient Sphere".
// The model says whom each creature can reach past the barriers, how far it can
// go, and what ends a barrier with its spell; the driver plays each step through
// the acts that the battle offers.
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { expect, it } from "vitest";
import {
  answered,
  askedHole,
  begun,
  cancelled,
  openedPlay,
  tryAnswer,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { combatantIsEnclosed } from "./battle-reducer/enclosing-barrier.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintRecordField,
  quintSet,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  abilityCheckFill,
  savingThrowOutcomeFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  discoverBattleActs,
  type AvailableBattleAct,
  type BattleHole,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  resilientSphereCast,
  resilientSphereUnitId,
  sphereAllyId,
  sphereBattle,
  takes,
  turnEnded,
} from "./resilient-sphere.test-support.ts";
import {
  dispelMagicUnitId,
  mistyStepUnitId,
  spellCasterId,
  spellTargetId,
  webUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  movementFill,
  requireCombatant,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  bonusSpellAct,
  knownWillingSpellTargetFill,
  maybeSpellAct,
  spellAct,
  spellTargetFill,
  teleportDestinationFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

/** In Initiative order, by the names the model gives them. */
const CREATURES = [
  ["wizard", spellCasterId],
  ["sorcerer", spellTargetId],
  ["ally", sphereAllyId],
] as const;
/** More than a creature can cast in the steps of one trace. */
const SPELL_SLOTS = ([2, 3, 4] as const).map((spellLevel) => ({
  spellLevel,
  count: 6,
}));

const driverSchema = {
  init: { allyIsEnclosed: mbtPickSchemas.bool },
  doCast: {
    target: mbtPickSchemas.stringLiteral("wizard", "sorcerer", "ally"),
    willing: mbtPickSchemas.bool,
    succeeds: mbtPickSchemas.bool,
  },
  doResistedRecast: {
    target: mbtPickSchemas.stringLiteral("wizard", "sorcerer", "ally"),
  },
  doRoll: {},
  doTeleport: {},
  doDispel: {
    creature: mbtPickSchemas.stringLiteral("wizard", "sorcerer", "ally"),
    slotLevel: mbtPickSchemas.int,
    checkBeatsDc: mbtPickSchemas.bool,
  },
  doEndConcentration: {},
  doEndTurn: {},
} as const;

/** The wizard's turn, after a round if its barrier is around the ally. */
function openingPlay(allyIsEnclosed: boolean): BattlePlay {
  const longsword = zeroAbilityWeaponAttack("weapon_longsword");
  const session = sphereBattle({
    preparedSpells: [
      spellRecord(mistyStepUnitId),
      spellRecord(dispelMagicUnitId),
      spellRecord(webUnitId),
    ],
    spellSlots: SPELL_SLOTS,
    attack: longsword,
    targetAttack: longsword,
    targetSpellcasting: wizardSpellcasting({
      preparedSpells: [
        spellRecord(resilientSphereUnitId),
        spellRecord(mistyStepUnitId),
        spellRecord(dispelMagicUnitId),
        spellRecord(webUnitId),
      ],
      spellSlots: SPELL_SLOTS,
    }),
  });
  return openedPlay(
    allyIsEnclosed
      ? CREATURES.reduce(
          (battle) => turnEnded(battle),
          resilientSphereCast(session, sphereAllyId, "willing"),
        )
      : session,
  );
}

const creatureNamed = (name: string): CombatantId => {
  const creature = CREATURES.find(([known]) => known === name);
  if (creature === undefined) throw new Error(`Unknown creature ${name}.`);
  return creature[1];
};

/** The model's names of the creatures for which this holds. */
const namesOf = (holds: (id: CombatantId) => boolean): readonly string[] =>
  CREATURES.flatMap(([name, id]) => (holds(id) ? [name] : []));

const isCommand = (command: string) => (subject: BattleSubject) =>
  subject.tag === "runtimeCommand" && subject.command === command;
const isRoll = (subject: BattleSubject) =>
  subject.tag === "action" && subject.action === "rollEnclosingBarrier";

function firstHole<Kind extends BattleHole["kind"]>(
  act: AvailableBattleAct | undefined,
  kind: Kind,
) {
  return act?.initialHoles.find(
    (hole): hole is Extract<BattleHole, { readonly kind: Kind }> =>
      hole.kind === kind,
  );
}

const createEnclosingBarrierDriver = () =>
  defineDriver(driverSchema, () => {
    let play = openingPlay(false);
    let refused = false;
    const plays = (next: BattlePlay) => {
      play = next;
      refused = false;
    };
    return {
      init: ({ allyIsEnclosed }) => plays(openingPlay(allyIsEnclosed)),
      doCast: ({ target, willing, succeeds }) => {
        const casterId = currentActorId(play.session.state);
        const targetId = creatureNamed(target);
        const isWilling = willing || targetId === casterId;
        const asked = begun(
          play,
          spellAct({
            session: play.session,
            spellId: resilientSphereUnitId,
            slotLevel: 4,
          }),
        );
        const fill = isWilling ? knownWillingSpellTargetFill : spellTargetFill;
        const aimed = tryAnswer(
          asked,
          fill(
            askedHole(asked, "targetChoice"),
            resilientSphereUnitId,
            casterId,
            targetId,
          ),
        );
        if (aimed.tag === "refused") {
          play = cancelled(aimed.play);
          refused = true;
          return;
        }
        plays(
          isWilling
            ? aimed.play
            : answered(
                aimed.play,
                savingThrowOutcomeFill(
                  askedHole(aimed.play, "savingThrowOutcome"),
                  [{ targetId, succeeded: succeeds }],
                ),
              ),
        );
      },
      doResistedRecast: ({ target }) =>
        plays(
          openedPlay(
            resilientSphereCast(
              play.session,
              creatureNamed(target),
              "succeeded",
              currentActorId(play.session.state),
            ),
          ),
        ),
      doRoll: () => {
        const asked = takes(play.session, isRoll);
        const hole = askedHole(asked, "movement");
        plays(
          answered(
            asked,
            movementFill(hole, {
              distanceFeet: Number(hole.movementBudgetFeet),
              provokedOpportunityAttacks: [],
            }),
          ),
        );
      },
      doTeleport: () => {
        const asked = begun(
          play,
          bonusSpellAct({ session: play.session, spellId: mistyStepUnitId }),
        );
        plays(
          answered(
            asked,
            teleportDestinationFill({
              hole: askedHole(asked, "teleportDestination"),
            }),
          ),
        );
      },
      doDispel: ({ creature, slotLevel, checkBeatsDc }) => {
        const asked = begun(
          play,
          spellAct({
            session: play.session,
            spellId: dispelMagicUnitId,
            slotLevel,
          }),
        );
        const hole = askedHole(asked, "ongoingSpellTargetChoice");
        const target = hole.choices.find(
          (choice) =>
            choice.kind === "magicalEffect" &&
            barrierOwner(play, choice.effect.effectRef) ===
              creatureNamed(creature),
        );
        if (target === undefined) throw new Error("Expected the barrier.");
        const aimed = answered(asked, {
          kind: hole.kind,
          holeId: hole.holeId,
          value: target,
          spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
        });
        if (aimed.pending === null) return plays(aimed);
        const check = askedHole(aimed, "spellcastingAbilityCheck");
        plays(
          answered(
            aimed,
            abilityCheckFill(check, checkBeatsDc ? check.dc : check.dc - 1),
          ),
        );
      },
      doEndConcentration: () =>
        plays(takes(play.session, isCommand("endConcentration"))),
      doEndTurn: () => plays(takes(play.session, isCommand("endTurn"))),
      getState: () => projection(play, refused),
    };
  });

/** Around whom the barrier with this effect is. */
const barrierOwner = (
  { session }: BattlePlay,
  effectRef: unknown,
): CombatantId | undefined =>
  CREATURES.map(([, id]) => id).find((id) =>
    requireCombatant(session.state, id).activeEffects.some(
      (effect) =>
        effect.kind === "enclosingBarrier" && effect.effectRef === effectRef,
    ),
  );

function projection(play: BattlePlay, refused: boolean) {
  const { session } = play;
  const { state } = session;
  const actorId = currentActorId(state);
  const acts = discoverBattleActs(session);
  const castTargets =
    firstHole(
      maybeSpellAct({ session, spellId: resilientSphereUnitId }),
      "targetChoice",
    )?.choices ?? [];
  const attackTargets = acts.flatMap(({ subject, initialHoles }) =>
    subject.tag === "action" && subject.action === "attack"
      ? initialHoles.flatMap((hole) =>
          hole.kind === "targetChoice" ? hole.choices : [],
        )
      : [],
  );
  const dispelTargets =
    firstHole(
      maybeSpellAct({ session, spellId: dispelMagicUnitId }),
      "ongoingSpellTargetChoice",
    )?.choices ?? [];
  return {
    turnOf: CREATURES.findIndex(([, id]) => id === actorId),
    acted: !canSpendAction(state.currentTurnResources, "magic"),
    enclosed: namesOf((id) => combatantIsEnclosed(state, id)),
    concentrating: namesOf(
      (id) => requireCombatant(state, id).concentration !== null,
    ),
    refused,
    castTargets: namesOf((id) => castTargets.includes(id)),
    placesArea:
      maybeSpellAct({ session, spellId: webUnitId, slotLevel: 2 }) !==
      undefined,
    attackTargets: namesOf((id) => attackTargets.includes(id)),
    dispelBarriers: namesOf((id) =>
      dispelTargets.some(
        (choice) =>
          choice.kind === "magicalEffect" &&
          barrierOwner(play, choice.effect.effectRef) === id,
      ),
    ),
    dispelCreatures: namesOf((id) =>
      dispelTargets.some(
        (choice) => choice.kind === "combatant" && choice.combatantId === id,
      ),
    ),
    ownMovementFeet: Number(
      battleMovementBudgetForActor(state, actorId).remainingFeet,
    ),
    rollFeet: Number(
      firstHole(
        acts.find(({ subject }) => isRoll(subject)),
        "movement",
      )?.movementBudgetFeet ?? 0,
    ),
  };
}

function normalizeQuintState(raw: unknown): ReturnType<typeof projection> {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const names = (field: string) => {
    const listed = quintSet(state[field], field);
    return CREATURES.flatMap(([name]) => (listed.includes(name) ? [name] : []));
  };
  return {
    turnOf: numberFromQuintInt(state["qTurnOf"], "qTurnOf"),
    acted: booleanField(state, "qActed"),
    enclosed: names("qEnclosed"),
    concentrating: names("qConcentrating"),
    refused: booleanField(state, "qRefused"),
    castTargets: names("qCastTargets"),
    placesArea: booleanField(state, "qPlacesArea"),
    attackTargets: names("qAttackTargets"),
    dispelBarriers: names("qDispelBarriers"),
    dispelCreatures: names("qDispelCreatures"),
    ownMovementFeet: numberFromQuintInt(
      state["qOwnMovementFeet"],
      "qOwnMovementFeet",
    ),
    rollFeet: numberFromQuintInt(state["qRollFeet"], "qRollFeet"),
  };
}

it(
  "barriers around up to three creatures follow the enclosing barrier model",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-enclosing-barrier.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createEnclosingBarrierDriver(),
      maxSteps: 14,
      stateCheck: stateCheck(normalizeQuintState, (quint, runtime) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
