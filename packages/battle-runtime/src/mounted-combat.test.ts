// KERNEL-COVERAGE: parity-witness BATTLE.MOVEMENT.MOUNTED_COMBAT
//
// RAW: .references/srd-5.2.1/playing-the-game.md, "Mounted Combat", and
// spells.md, "Find Steed": "it functions as a controlled mount while you ride
// it".
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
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
import { battleTable } from "./battle-table.test-support.ts";
import { fallen, lands } from "./fall-damage.test-support.ts";
import {
  battleMovementBudgetForActor,
  halfCurrentSpeedMovementBudget,
} from "./battle-reducer/movement-speed.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  characterAttackSubjectForTest,
  heightenedStepOfTheWindCarryFillsForTest,
  monksFocusResource,
  savingThrowOutcomeFill,
  supportedBattleUnitRef,
  testMovementPath,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  requireHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  attacked,
  damaged,
  actOf,
  findSteedUnitId,
  has,
  snapshotOf,
  steedId,
  secondSteedId,
  withSteed,
} from "./find-steed.test-support.ts";
import {
  battleTablePositionId,
  discoverBattleActs,
  snapshotBattle,
  type BattleFill,
  type BattleHole,
  type CombatantId,
} from "./index.ts";
import {
  besideSteed,
  blinkingBesideSteedAndCaster,
  broughtAlong,
  dimensionDoorUnitId,
  commanded,
  commandedToHalt,
  creature,
  enclosed,
  givenOrder,
  isProne,
  isRiding,
  mountActed,
  mountActionAct,
  mountedAnswer,
  movementReadied,
  offered,
  readiedMovementOf,
  readiedMovementReleased,
  nextRound,
  onSteedBesideCaster,
  onSteed,
  riderId,
  thunderwaved,
  tryReadiedMovement,
  turnedToMist,
  withCondition,
  withCreature,
} from "./mounted-combat.test-support.ts";
import {
  gustOfWindUnitId,
  levitateUnitId,
  mistyStepUnitId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  bonusSpellAct,
  directionalPersistentAreaSavingThrowOutcomeFill,
  executeCompelledFleeMovementFill,
  knownWillingSpellTargetFill,
  spellAct,
  spellTargetFill,
  teleportDestinationFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const remaining = ({ session }: BattlePlay, id: CombatantId) =>
  Number(battleMovementBudgetForActor(session.state, id).remainingFeet);
const turnOf = ({ session }: BattlePlay) =>
  snapshotBattle(session.state).currentActorId;
const mountTakesAction = ({ session }: BattlePlay) =>
  discoverBattleActs(session).some(
    ({ subject }) => subject.tag === "action" && subject.actorId === steedId,
  );
const commandsOf = ({ session }: BattlePlay) =>
  new Set(
    discoverBattleActs(session).map(({ subject }) =>
      subject.tag === "runtimeCommand" ? subject.command : subject.tag,
    ),
  );
const monster = statBlockWithCreatureType("humanoid");
/** To the rider's next turn, past the steed's place and the target's turn. */
describe("mounting and dismounting", () => {
  // "it costs an amount of movement equal to half your Speed (round down)"
  test("mounting costs half the rider's Speed, and so does dismounting", () => {
    const mounted = onSteed();
    expect(isRiding(mounted)).toBe(true);
    expect(snapshotOf(mounted.session, riderId)).toMatchObject({
      mountId: steedId,
    });
    expect(remaining(mounted, riderId)).toBe(15);
    const onFoot = commanded(mounted, "dismount");
    expect(isRiding(onFoot)).toBe(false);
    expect(snapshotOf(onFoot.session, riderId).mountId).toBeUndefined();
    expect(remaining(onFoot, riderId)).toBe(0);
    expect(commandAct(onFoot, "mountCreature")).toBeUndefined();
  });

  test.each([0, 1, 2])(
    "seat changes distinguish Speed %i from its rounded half price",
    (speed) => {
      const beside = withCreature(besideSteed(), riderId, (rider) => {
        if (rider.origin.kind !== "character")
          throw new Error("Expected the character rider.");
        return {
          ...rider,
          origin: {
            ...rider.origin,
            speed: { ...rider.origin.speed, walkFeet: movementFeet(speed) },
          },
        };
      });
      if (speed === 0) {
        expect(commandAct(beside, "mountCreature")).toBeUndefined();
        return;
      }
      const mounted = commanded(beside, "mountCreature");
      expect(isRiding(mounted)).toBe(true);
      expect(remaining(mounted, riderId)).toBe(speed - Math.floor(speed / 2));
      const dismounted = commanded(mounted, "dismount");
      expect(isRiding(dismounted)).toBe(false);
      expect(remaining(dismounted, riderId)).toBe(
        speed - 2 * Math.floor(speed / 2),
      );
    },
  );

  test("asks whether the steed is within 5 feet, and refuses another creature", () => {
    const play = besideSteed();
    const asked = begun(play, offered(play, "mountCreature"));
    const hole = askedHole(asked, "targetSpatialFacts");
    expect(hole).toMatchObject({
      mountReachRequest: {
        kind: "mountWithin5Feet",
        actorId: riderId,
        targetId: steedId,
      },
    });
    for (const spatialFacts of [
      [],
      [
        // refused-fact: the question names the steed, not this creature.
        {
          kind: "mountWithin5Feet",
          actorId: riderId,
          targetId: spellTargetId,
        } as const,
      ],
    ])
      expect(
        tryAnswer(asked, {
          kind: "targetSpatialFacts",
          holeId: hole.holeId,
          spatialFacts,
        }).tag,
      ).toBe("refused");
    expect(isRiding(answered(asked, mountedAnswer(asked, hole)))).toBe(true);
  });

  test("a rider without the movement, or Prone, can't mount", () => {
    const beside = besideSteed();
    const moved = commanded(beside, "move", { feet: 20 });
    expect(commandAct(moved, "mountCreature")).toBeUndefined();
    expect(
      commandAct(withCondition(beside, riderId, "prone"), "mountCreature"),
    ).toBeUndefined();
  });

  // "a willing creature that is at least one size larger than a rider"
  test("only the caster can mount the steed, and only a larger one", () => {
    const beside = besideSteed();
    expect(
      commandAct(
        withCreature(beside, riderId, (rider) => ({ ...rider, size: "large" })),
        "mountCreature",
      ),
    ).toBeUndefined();
    const targetsTurn = commanded(commanded(beside, "endTurn"), "endTurn");
    expect(turnOf(targetsTurn)).toBe(spellTargetId);
    expect(commandAct(targetsTurn, "mountCreature")).toBeUndefined();
  });
});

describe("a controlled mount", () => {
  // "It moves on your turn as you direct it"; "even on the turn that you mount
  // it".
  test("moves by its own Speed on the turn it is mounted", () => {
    const mounted = onSteed();
    expect(commandAct(mounted, "move")).toBeUndefined();
    const moved = commanded(mounted, "moveMount", { feet: 40 });
    expect(remaining(moved, steedId)).toBe(20);
    expect(remaining(moved, riderId)).toBe(15);
    expect(isRiding(moved)).toBe(true);
    const spent = commanded(moved, "moveMount", { feet: 20 });
    expect(commandAct(spent, "moveMount")).toBeUndefined();
  });

  // "it has only three action options during that turn: Dash, Disengage, and
  // Dodge."
  test.each([
    ["dash", { dashMovementBonusFeet: movementFeet(60), disengaged: false }],
    ["disengage", { dashMovementBonusFeet: movementFeet(0), disengaged: true }],
    ["dodge", { dashMovementBonusFeet: movementFeet(0), disengaged: false }],
  ] as const)("takes one action: %s", (mountAction, turn) => {
    const acted = mountActed(onSteed(), mountAction);
    expect(creature(acted, steedId)).toMatchObject({
      dodging: mountAction === "dodge",
      turnAsMount: { used: true, actionTaken: true, ...turn },
    });
    expect(remaining(acted, steedId)).toBe(mountAction === "dash" ? 120 : 60);
    expect(commandAct(acted, "directMount")).toBeUndefined();
    // The rider's own action and Disengage are untouched.
    expect(acted.session.state.currentTurnResources.disengaged).toBe(false);
  });

  // "if the mount provokes an Opportunity Attack while you're on it"; a rider
  // doesn't, since the mount moves it.
  const leavesReach = (play: BattlePlay) => {
    const { subject } = offered(play, "moveMount");
    const table = battleTable(play.session);
    const hole = table.hole(table.answer(subject), "movement");
    const fill = mountedAnswer(begun(play, offered(play, "moveMount")), hole, {
      feet: 30,
    });
    if (fill.kind !== "movement") throw new Error("Expected a movement.");
    return table.tryAnswer(subject, {
      ...fill,
      value: {
        ...fill.value,
        provokedOpportunityAttacks: [
          {
            reactorId: spellTargetId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              characterAttackSubjectForTest(
                play.session.state,
                spellTargetId,
                "Unarmed Strike",
              ),
            ),
          },
        ],
      },
    });
  };

  test("provokes an Opportunity Attack against itself as it leaves a reach", () => {
    const left = leavesReach(onSteed());
    if (left.tag !== "needsHoles") throw new Error(`Got ${left.tag}.`);
    const [frame, ...others] = left.resolution.session.state.interruptStack;
    expect(others).toEqual([]);
    expect(frame).toMatchObject({
      frame: { trigger: "opportunityAttack", moverId: steedId },
    });
  });

  test("provokes none once it has Disengaged", () => {
    const disengaged = mountActed(onSteed(), "disengage");
    expect(leavesReach(disengaged)).toMatchObject({
      tag: "invalid",
      resolution: {
        message: expect.stringContaining(
          "doesn't ask for an Opportunity Attack",
        ),
      },
    });
    const moved = commanded(disengaged, "moveMount", { feet: 30 });
    expect(remaining(moved, steedId)).toBe(30);
  });

  test("has nothing left to do at its own place, and its Dodge lasts", () => {
    const steedsPlace = commanded(mountActed(onSteed(), "dodge"), "endTurn");
    expect(turnOf(steedsPlace)).toBe(steedId);
    expect([...commandsOf(steedsPlace)]).toEqual(["endTurn"]);
    const targetsTurn = commanded(steedsPlace, "endTurn");
    expect(creature(targetsTurn, steedId).dodging).toBe(true);
    const ridersTurn = commanded(targetsTurn, "endTurn");
    expect(creature(ridersTurn, steedId).dodging).toBe(false);
    expect(mountActionAct(ridersTurn, "dodge")).toBeDefined();
    expect(remaining(ridersTurn, steedId)).toBe(60);
  });

  test("has its own turn when the rider got off without directing it", () => {
    const steedsTurn = commanded(commanded(onSteed(), "dismount"), "endTurn");
    expect(turnOf(steedsTurn)).toBe(steedId);
    expect(commandsOf(steedsTurn)).toContain("move");
    expect(commandsOf(steedsTurn)).toContain("action");
  });

  test("has had its turn when the rider got off after directing it", () => {
    const steedsPlace = commanded(
      commanded(commanded(onSteed(), "moveMount", { feet: 5 }), "dismount"),
      "endTurn",
    );
    expect([...commandsOf(steedsPlace)]).toEqual(["endTurn"]);
  });

  // "If you have the Incapacitated condition, the steed takes its turn
  // immediately after yours and acts independently".
  test("acts for itself while its rider is Incapacitated", () => {
    const ridersTurn = withCondition(
      nextRound(onSteed()),
      riderId,
      "incapacitated",
    );
    expect(commandAct(ridersTurn, "moveMount")).toBeUndefined();
    const steedsTurn = commanded(ridersTurn, "endTurn");
    expect(turnOf(steedsTurn)).toBe(steedId);
    expect(commandsOf(steedsTurn)).toContain("action");
    const moved = commanded(steedsTurn, "move", { feet: 30 });
    expect(isRiding(moved)).toBe(true);
  });

  // "Command": it must "follow the command on its next turn", and "[o]n its
  // turn, the target doesn't move and takes no action or Bonus Action".
  test("follows a spell's command and not its rider", () => {
    const foesTurn = commanded(
      commanded(onSteedBesideCaster(), "endTurn"),
      "endTurn",
    );
    const halted = commanded(commandedToHalt(foesTurn, steedId), "endTurn");
    expect(turnOf(halted)).toBe(riderId);
    expect(isRiding(halted)).toBe(true);
    expect(commandAct(halted, "moveMount")).toBeUndefined();
    expect(commandAct(halted, "directMount")).toBeUndefined();
    const steedsTurn = commanded(halted, "endTurn");
    expect(commandsOf(steedsTurn)).not.toContain("move");
    expect(commandsOf(steedsTurn)).not.toContain("action");
    const freed = commanded(commanded(steedsTurn, "endTurn"), "endTurn");
    expect(commandAct(freed, "moveMount")).toBeDefined();
  });

  test("a Prone steed stands up for half of its Speed", () => {
    const mounted = nextRound(onSteed());
    const prone = withCreature(
      withCondition(mounted, steedId, "prone"),
      riderId,
      (rider) => ({
        ...rider,
        ...(rider.riding === undefined
          ? {}
          : { riding: { ...rider.riding, mountProneSettled: true } }),
      }),
    );
    const stood = commanded(prone, "standMountFromProne");
    expect(isProne(stood, steedId)).toBe(false);
    expect(remaining(stood, steedId)).toBe(30);
  });
});

describe("falling off", () => {
  // "If an effect is about to move your mount against its will while you're on
  // it, you must succeed on a DC 10 Dexterity saving throw or fall off".
  const knocked = (id: CombatantId) => withCondition(onSteed(), id, "prone");

  test.each([riderId, steedId])(
    "a rider or steed knocked Prone asks for a DC 10 Dexterity save first",
    (id) => {
      const play = knocked(id);
      expect([...commandsOf(play)]).toEqual(["saveToStayMounted"]);
      const asked = begun(play, offered(play, "saveToStayMounted"));
      expect(askedHole(asked, "savingThrowOutcome")).toMatchObject({
        ability: "dex",
        dc: { kind: "fixed", dc: 10 },
        targetIds: [riderId],
      });
      const stayed = commanded(play, "saveToStayMounted");
      expect(isRiding(stayed)).toBe(true);
      expect(commandAct(stayed, "saveToStayMounted")).toBeUndefined();
      // "landing with the Prone condition".
      const fell = commanded(play, "saveToStayMounted", { total: 9 });
      expect(isRiding(fell)).toBe(false);
      expect(isProne(fell, riderId)).toBe(true);
    },
  );

  test("two riders have distinct saving-throw summaries and correctly bound targets", () => {
    const first = onSteed({
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: [spellRecord(findSteedUnitId)],
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const secondTurn = commanded(commanded(first, "endTurn"), "endTurn");
    expect(turnOf(secondTurn)).toBe(spellTargetId);
    const second = commanded(
      openedPlay(
        withSteed(secondTurn.session, {
          combatantId: secondSteedId,
          positionId: battleTablePositionId("second-steed-space"),
        }),
      ),
      "mountCreature",
    );
    expect(creature(second, riderId).riding?.mountId).toBe(steedId);
    expect(creature(second, spellTargetId).riding?.mountId).toBe(secondSteedId);
    const bothProne = withCondition(
      withCondition(second, steedId, "prone"),
      secondSteedId,
      "prone",
    );
    const acts = discoverBattleActs(bothProne.session);
    expect(acts).toHaveLength(2);
    expect(new Set(acts.map(({ subject }) => subject.actorId))).toEqual(
      new Set([riderId, spellTargetId]),
    );
    expect(
      new Set(acts.map(({ label, summary }) => `${label}\n${summary}`)).size,
    ).toBe(2);
    for (const act of acts) {
      expect(act.subject).toMatchObject({
        tag: "runtimeCommand",
        command: "saveToStayMounted",
      });
      expect(act.label).toBe("Stay Mounted Saving Throw");
      expect(act.summary).toBe(
        `Resolve ${act.subject.actorId}'s Dexterity saving throw to stay mounted.`,
      );
      expect(act.initialHoles).toMatchObject([
        { kind: "savingThrowOutcome", targetIds: [act.subject.actorId] },
      ]);
    }
  });

  test("a rider that drops Prone by itself makes no save", () => {
    const dropped = commanded(onSteed(), "dropProne");
    expect(isProne(dropped, riderId)).toBe(true);
    expect(isRiding(dropped)).toBe(true);
    expect(commandAct(dropped, "saveToStayMounted")).toBeUndefined();
  });

  test("nor does the rider of a steed that drops Prone by itself", () => {
    const helpless = withCondition(
      nextRound(onSteed()),
      riderId,
      "incapacitated",
    );
    const dropped = commanded(commanded(helpless, "endTurn"), "dropProne");
    expect(isProne(dropped, steedId)).toBe(true);
    expect(isRiding(dropped)).toBe(true);
    expect(commandAct(dropped, "saveToStayMounted")).toBeUndefined();
  });

  test("refuses each wrong answer to the save, and then takes the right one", () => {
    const asked = begun(
      knocked(steedId),
      offered(knocked(steedId), "saveToStayMounted"),
    );
    const hole = askedHole(asked, "savingThrowOutcome");
    const wrong = [
      savingThrowOutcomeFill(hole, [
        { targetId: spellTargetId, succeeded: true },
      ]),
      savingThrowOutcomeFill(hole, [
        { targetId: riderId, succeeded: true },
        { targetId: steedId, succeeded: true },
      ]),
      {
        kind: "targetSpatialFacts",
        holeId: hole.holeId,
        spatialFacts: [],
      } as const,
    ];
    for (const fill of wrong)
      expect(tryAnswer(asked, fill).tag).toBe("refused");
    expect(isRiding(answered(asked, mountedAnswer(asked, hole)))).toBe(true);
  });

  // "When the creature lands, it has the Prone condition unless it avoids taking
  // any damage from the fall" (Falling).
  test("a steed that falls and lands Prone asks for the save", () => {
    const landed = lands(fallen(onSteed().session, steedId), 7);
    expect(isProne(landed, steedId)).toBe(true);
    expect([...commandsOf(landed)]).toEqual(["saveToStayMounted"]);
  });

  // "appropriate anatomy"; "the target's only method of movement is a Fly Speed
  // of 10 feet" (Gaseous Form).
  test.each([riderId, steedId])(
    "a steed can't carry its rider once either is a misty cloud",
    (id) => {
      const cast = turnedToMist(besideFoe(), id);
      expect(isRiding(cast)).toBe(false);
      expect(isProne(cast, riderId)).toBe(false);
      const ridersTurn = commanded(cast, "endTurn");
      expect(turnOf(ridersTurn)).toBe(riderId);
      expect(commandAct(ridersTurn, "mountCreature")).toBeUndefined();
    },
  );

  // "Nothing ... can pass through the barrier, in or out" (Resilient Sphere).
  test.each([riderId, steedId])(
    "a barrier around the rider or its steed parts them without a save",
    (id) => {
      const cast = enclosed(besideFoe(), id);
      expect(isRiding(cast)).toBe(false);
      expect(isProne(cast, riderId)).toBe(false);
      expect(commandAct(cast, "saveToStayMounted")).toBeUndefined();
      const ridersTurn = commanded(cast, "endTurn");
      expect(turnOf(ridersTurn)).toBe(riderId);
      expect(commandAct(ridersTurn, "mountCreature")).toBeUndefined();
      const over = commanded(commanded(cast, "endConcentration"), "endTurn");
      expect(isRiding(commanded(over, "mountCreature"))).toBe(true);
    },
  );

  // "During your move, you can ... dismount. Doing so costs an amount of movement
  // equal to half your Speed (round down)."
  describe("a rider that moves by itself outside its own move", () => {
    const readied = () =>
      commanded(
        commanded(
          movementReadied(commanded(besideFoe(), "endTurn")),
          "endTurn",
        ),
        "endTurn",
      );
    const budgetOf = (play: BattlePlay) =>
      readiedMovementOf(play)?.movement.movementBudgetFeet;

    test("pays for getting off with its Readied movement", () => {
      const foesTurn = readied();
      expect(isRiding(foesTurn)).toBe(true);
      expect(budgetOf(foesTurn)).toBe(15);
      expect(tryReadiedMovement(foesTurn, 20).tag).toBe("invalid");
      const moved = readiedMovementReleased(foesTurn, 15);
      expect(isRiding(moved)).toBe(false);
      expect(commandAct(moved, "saveToStayMounted")).toBeUndefined();
    });

    test("can't while it is Prone", () => {
      expect(
        readiedMovementOf(withCondition(readied(), riderId, "prone")),
      ).toBeNull();
    });

    test("has none left when a feature gives it half its Speed", () => {
      const play = besideFoe();
      const feet = ({ session }: BattlePlay) =>
        halfCurrentSpeedMovementBudget(session.state, riderId)
          .movementBudgetFeet;
      expect(feet(play)).toBe(0);
      expect(feet(thunderwaved(play, [riderId]))).toBe(15);
    });
  });

  const besideFoe = () =>
    commanded(commanded(onSteedBesideCaster(), "endTurn"), "endTurn");

  test("a push moves the steed from under its rider unless it saves", () => {
    const pushed = thunderwaved(besideFoe(), [steedId]);
    expect(turnOf(pushed)).toBe(spellTargetId);
    expect([...commandsOf(pushed)]).toEqual(["saveToStayMounted"]);
    expect(isRiding(commanded(pushed, "saveToStayMounted"))).toBe(true);
    expect(isRiding(commanded(pushed, "saveToStayMounted", { total: 9 }))).toBe(
      false,
    );
  });

  test("a push that moves only the rider takes it off without a save", () => {
    const pushed = thunderwaved(besideFoe(), [riderId]);
    expect(isRiding(pushed)).toBe(false);
    expect(isProne(pushed, riderId)).toBe(false);
    expect(commandAct(pushed, "saveToStayMounted")).toBeUndefined();
  });

  // "If an effect is about to move your mount against its will while you're on
  // it".
  test("a push that moves both asks for the save", () => {
    const pushed = thunderwaved(besideFoe(), [riderId, steedId]);
    expect([...commandsOf(pushed)]).toEqual(["saveToStayMounted"]);
    expect(isRiding(commanded(pushed, "saveToStayMounted"))).toBe(true);
  });

  test("a push that everybody resists changes nothing", () => {
    const resisted = thunderwaved(besideFoe(), []);
    expect(isRiding(resisted)).toBe(true);
    expect(commandAct(resisted, "saveToStayMounted")).toBeUndefined();
  });

  test("a rider that teleports is off its steed", () => {
    const play = nextRound(
      onSteed({
        preparedSpells: [findSteedUnitId, mistyStepUnitId].map((unitId) =>
          spellRecord(unitId),
        ),
      }),
    );
    const away = playedThrough(
      play,
      bonusSpellAct({ session: play.session, spellId: mistyStepUnitId }),
      (hole) =>
        teleportDestinationFill({
          hole: requireHole([hole], "teleportDestination"),
        }),
    );
    expect(isRiding(away)).toBe(false);
    expect(commandAct(away, "saveToStayMounted")).toBeUndefined();
  });

  // "You can also teleport one willing creature ... to a space within 5 feet of
  // your destination space" (Dimension Door).
  test.each([riderId, steedId])(
    "a teleport that takes the rider or its steed along parts them",
    (id) => {
      const gone = broughtAlong(besideFoe(), id);
      expect(isRiding(gone)).toBe(false);
      expect(isProne(gone, riderId)).toBe(false);
      expect(commandAct(gone, "saveToStayMounted")).toBeUndefined();
    },
  );

  test("a rider that brings its own steed arrives beside it, not on it", () => {
    const ridersTurn = nextRound(
      onSteed({
        preparedSpells: [findSteedUnitId, dimensionDoorUnitId].map((unitId) =>
          spellRecord(unitId),
        ),
      }),
    );
    expect(isRiding(ridersTurn)).toBe(true);
    const gone = broughtAlong(ridersTurn, steedId);
    expect(turnOf(gone)).toBe(riderId);
    expect(isRiding(gone)).toBe(false);
    expect(commandAct(gone, "saveToStayMounted")).toBeUndefined();
  });

  // "You can choose a willing creature within 5 feet of yourself that is Large or
  // smaller. You move the creature with you until the end of your turn." (Step of
  // the Wind, Heightened Focus)
  test.each([
    { carriedId: riderId, ridesOn: false },
    { carriedId: steedId, ridesOn: true },
  ])(
    "a Monk that carries $carriedId along leaves the rider on its steed: $ridesOn",
    ({ carriedId, ridesOn }) => {
      const focus = monksFocusResource({ usesRemaining: 10 });
      const monksTurn = commanded(
        commanded(
          onSteed({
            targetClassLevels: [{ className: "monk", level: 10 }],
            targetResources: [focus],
            targetUnitRefs: [supportedBattleUnitRef(focus.unit)],
          }),
          "endTurn",
        ),
        "endTurn",
      );
      const step = actOf(
        monksTurn.session,
        ({ subject }) =>
          subject.tag === "monkFocusOption" &&
          subject.option === "stepOfTheWind" &&
          subject.mode === "focusDisengageDash" &&
          subject.speedKind === "walk",
      );
      if (step.subject.tag !== "monkFocusOption")
        throw new Error("Expected Step of the Wind.");
      const { procedureRef } = step.subject;
      const carry = heightenedStepOfTheWindCarryFillsForTest(
        { state: monksTurn.session.state, subject: step.subject },
        carriedId,
      );
      const stepped = carry.reduce(answered, begun(monksTurn, step));
      expect(isRiding(stepped)).toBe(true);
      const moved = playedThrough(
        stepped,
        offered(stepped, "move"),
        (hole) => ({
          kind: "movement",
          holeId: hole.holeId,
          value: {
            speedKind: "walk",
            path: testMovementPath({ distanceFeet: 10 }),
            provokedOpportunityAttacks: [],
            carriedCreaturePlacement: {
              combatantId: carriedId,
              sourceProcedureRef: procedureRef,
              destinationId: battleTablePositionId("carried"),
              areaCrossing: "none",
            },
          },
        }),
      );
      expect(isRiding(moved)).toBe(ridesOn);
      expect(commandAct(moved, "saveToStayMounted")).toBeUndefined();
    },
  );

  // "On a roll of 4–6, you vanish from your current plane of existence" (Blink).
  describe("a rider that vanishes as its turn ends", () => {
    const ridersTurn = () =>
      commanded(blinkingBesideSteedAndCaster(), "mountCreature");

    test("leaves its steed, which has its own turn", () => {
      const vanished = commanded(ridersTurn(), "endTurn", { vanishes: true });
      expect(turnOf(vanished)).toBe(steedId);
      expect(isRiding(vanished)).toBe(false);
      expect(commandAct(vanished, "saveToStayMounted")).toBeUndefined();
      expect(mountTakesAction(vanished)).toBe(true);
      const back = commanded(commanded(vanished, "endTurn"), "endTurn");
      expect(turnOf(back)).toBe(riderId);
      expect(isRiding(back)).toBe(false);
      expect(isProne(back, riderId)).toBe(false);
      expect(isRiding(commanded(back, "mountCreature"))).toBe(true);
    });

    test("leaves it no turn when it has directed it", () => {
      const directed = mountActed(ridersTurn(), "dash");
      expect(
        mountTakesAction(commanded(directed, "endTurn", { vanishes: true })),
      ).toBe(false);
    });

    test("rides on when it stays", () => {
      expect(isRiding(commanded(ridersTurn(), "endTurn"))).toBe(true);
    });
  });

  test("a rider that a spell makes move by itself is off its steed", () => {
    const ridersTurn = commanded(
      givenOrder(besideFoe(), riderId, "flee"),
      "endTurn",
    );
    const fled = playedThrough(
      ridersTurn,
      offered(ridersTurn, "executeCompelledFlee"),
      (hole) =>
        executeCompelledFleeMovementFill(requireHole([hole], "movement"), {
          distanceFeet: 30,
          provokedOpportunityAttacks: [],
        }),
    );
    expect(isRiding(fled)).toBe(false);
    expect(isProne(fled, riderId)).toBe(false);
    expect(turnOf(fled)).toBe(steedId);
    // It wasn't directed, so it has its own turn.
    expect(mountTakesAction(fled)).toBe(true);
  });

  // "Gust of Wind": "Each creature in the Line must succeed on a Strength saving
  // throw or be pushed 15 feet away from you ... A creature that ends its turn in
  // the Line must make the same save."
  describe("in the Line of Gust of Wind", () => {
    const gustOutcome = (
      hole: BattleHole,
      ids: readonly CombatantId[],
      pushed: readonly CombatantId[],
    ): BattleFill => {
      const fill = directionalPersistentAreaSavingThrowOutcomeFill(
        requireHole([hole], "savingThrowOutcome"),
        ids.map((targetId) => ({
          targetId,
          succeeded: !pushed.includes(targetId),
          withoutRoll: true as const,
        })),
      );
      const { value } = fill;
      if (
        !("area" in value) ||
        value.area?.kind !== "directionalPersistentAreaArea"
      )
        throw new Error("Expected the Line of the spell.");
      return {
        ...fill,
        value: {
          ...value,
          area: { ...value.area, originAnchorId: spellTargetId },
        },
      };
    };
    const inGust = (pushed: readonly CombatantId[]) => {
      const foesTurn = commanded(
        commanded(
          onSteed({
            targetSpellcasting: wizardSpellcasting({
              preparedSpells: [spellRecord(gustOfWindUnitId)],
              spellSlots: [{ spellLevel: 2, count: 1 }],
            }),
          }),
          "endTurn",
        ),
        "endTurn",
      );
      return playedThrough(
        foesTurn,
        spellAct({ session: foesTurn.session, spellId: gustOfWindUnitId }),
        (hole) => gustOutcome(hole, [riderId, steedId], pushed),
      );
    };

    test("the cast that pushes the steed asks for the save", () => {
      expect([...commandsOf(inGust([steedId]))]).toEqual(["saveToStayMounted"]);
    });

    test("a rider pushed off as its turn ends leaves the steed its own turn", () => {
      const ridersTurn = commanded(inGust([]), "endTurn");
      const pushed = playedThrough(
        ridersTurn,
        offered(ridersTurn, "directionalPersistentAreaSave"),
        (hole) => gustOutcome(hole, [riderId], [riderId]),
      );
      expect(isRiding(pushed)).toBe(false);
      expect(turnOf(pushed)).toBe(steedId);
      expect(mountTakesAction(pushed)).toBe(true);
    });
  });

  // "Levitate": "One creature or loose object of your choice ... rises
  // vertically".
  const levitated = (
    casterId: CombatantId,
    {
      targetId = steedId,
      willing = false,
      riseFeet = 20,
    }: {
      readonly targetId?: CombatantId;
      readonly willing?: boolean;
      readonly riseFeet?: number;
    } = {},
  ) => {
    const spells = [spellRecord(levitateUnitId)];
    const mounted = onSteed({
      preparedSpells: [spellRecord(findSteedUnitId), ...spells],
      targetSpellcasting: wizardSpellcasting({
        preparedSpells: spells,
        spellSlots: [{ spellLevel: 2, count: 1 }],
      }),
    });
    const play =
      casterId === riderId
        ? nextRound(mounted)
        : commanded(commanded(mounted, "endTurn"), "endTurn");
    return playedThrough(
      play,
      spellAct({ session: play.session, spellId: levitateUnitId }),
      (hole) => {
        if (hole.kind === "targetChoice")
          return (willing ? knownWillingSpellTargetFill : spellTargetFill)(
            hole,
            levitateUnitId,
            casterId,
            targetId,
          );
        if (hole.kind === "savingThrowOutcome")
          return savingThrowOutcomeFill(hole, [{ targetId, succeeded: false }]);
        const { holeId, kind } = requireHole(
          [hole],
          "controlledVerticalSuspensionInitialRise",
        );
        return {
          kind,
          holeId,
          value: { distanceFeet: movementFeet(riseFeet) },
        };
      },
    );
  };

  test("a spell that lifts the steed asks its rider for the save", () => {
    expect([...commandsOf(levitated(spellTargetId))]).toEqual([
      "saveToStayMounted",
    ]);
  });

  test("but not when the rider casts it", () => {
    const lifted = levitated(riderId);
    expect(isRiding(lifted)).toBe(true);
    expect(commandAct(lifted, "saveToStayMounted")).toBeUndefined();
  });

  // "you can change the target's altitude by up to 20 feet in either direction
  // on your turn".
  const lowered = (lifted: BattlePlay) => {
    const casterTurn = nextRound(lifted);
    return playedThrough(
      casterTurn,
      offered(casterTurn, "controlledVerticalSuspensionAltitudeControl"),
      (hole) => {
        const { holeId, kind, targetRangeFactRequest } = requireHole(
          [hole],
          "controlledVerticalSuspensionAltitudeChange",
        );
        return {
          kind,
          holeId,
          value: { direction: "down", distanceFeet: movementFeet(5) },
          spatialFacts: [targetRangeFactRequest],
        };
      },
    );
  };

  test("nor when the steed lets the spell lift it", () => {
    const lifted = levitated(spellTargetId, { willing: true });
    expect(isRiding(lifted)).toBe(true);
    expect(commandAct(lifted, "saveToStayMounted")).toBeUndefined();
    expect(commandAct(lowered(lifted), "saveToStayMounted")).toBeUndefined();
  });

  test("a steed that the spell holds against its will asks again when it moves", () => {
    const stayed = commanded(levitated(spellTargetId), "saveToStayMounted");
    expect([...commandsOf(lowered(stayed))]).toEqual(["saveToStayMounted"]);
  });

  test.each([steedId, riderId])(
    "a spell that lifts nobody off the ground moves nobody",
    (targetId) => {
      const still = levitated(spellTargetId, { targetId, riseFeet: 0 });
      expect(isRiding(still)).toBe(true);
      expect(commandAct(still, "saveToStayMounted")).toBeUndefined();
    },
  );

  test("a steed that disappears leaves its rider on foot", () => {
    const targetsTurn = commanded(
      commanded(onSteed({ targetStatBlock: monster }), "endTurn"),
      "endTurn",
    );
    const struck = attacked(
      damaged(targetsTurn.session, steedId, 1),
      spellTargetId,
      steedId,
      4,
      "ordinaryDamage",
    );
    expect(has(struck, steedId)).toBe(false);
    expect(isRiding(struck)).toBe(false);
    expect(isProne(openedPlay(struck), riderId)).toBe(false);
  });
});
