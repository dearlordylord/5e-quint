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
import { gaseousFormUnitId } from "./gaseous-form.test-support.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  characterAttackSubjectForTest,
  damageRollFillWithGroups,
  savingThrowOutcomeFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  requireHole,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  attacked,
  damaged,
  findSteedUnitId,
  has,
  snapshotOf,
  steedId,
} from "./find-steed.test-support.ts";
import {
  discoverBattleActs,
  snapshotBattle,
  type CombatantId,
} from "./index.ts";
import {
  besideSteed,
  commanded,
  commandedToHalt,
  creature,
  isProne,
  isRiding,
  mountActed,
  mountActionAct,
  mountedAnswer,
  offered,
  onCommandedSteed,
  onSteed,
  riderId,
  withCondition,
  withCreature,
} from "./mounted-combat.test-support.ts";
import {
  levitateUnitId,
  spellTargetId,
  thunderwaveUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  knownWillingSpellTargetFill,
  selfOriginCubePushArea,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const remaining = ({ session }: BattlePlay, id: CombatantId) =>
  Number(battleMovementBudgetForActor(session.state, id).remainingFeet);
const turnOf = ({ session }: BattlePlay) =>
  snapshotBattle(session.state).currentActorId;
const commandsOf = ({ session }: BattlePlay) =>
  new Set(
    discoverBattleActs(session).map(({ subject }) =>
      subject.tag === "runtimeCommand" ? subject.command : subject.tag,
    ),
  );
const monster = statBlockWithCreatureType("humanoid");
/** To the rider's next turn, past the steed's place and the target's turn. */
const nextRound = (play: BattlePlay) =>
  commanded(commanded(commanded(play, "endTurn"), "endTurn"), "endTurn");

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
      commanded(onCommandedSteed(), "endTurn"),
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
      const foesTurn = commanded(
        commanded(
          onSteed({
            targetSpellcasting: wizardSpellcasting({
              preparedSpells: [spellRecord(gaseousFormUnitId)],
              spellSlots: [{ spellLevel: 3, count: 1 }],
            }),
          }),
          "endTurn",
        ),
        "endTurn",
      );
      const cast = playedThrough(
        foesTurn,
        spellAct({
          session: foesTurn.session,
          spellId: gaseousFormUnitId,
          slotLevel: 3,
        }),
        (hole) =>
          knownWillingSpellTargetFill(
            requireHole([hole], "targetChoice"),
            gaseousFormUnitId,
            spellTargetId,
            id,
          ),
      );
      expect(isRiding(cast)).toBe(false);
      expect(isProne(cast, riderId)).toBe(false);
      const ridersTurn = commanded(cast, "endTurn");
      expect(turnOf(ridersTurn)).toBe(riderId);
      expect(commandAct(ridersTurn, "mountCreature")).toBeUndefined();
    },
  );

  const thunderwaved = (pushed: readonly CombatantId[]) => {
    const targetsTurn = commanded(
      commanded(
        onSteed({
          targetPreparedSpells: [spellRecord(thunderwaveUnitId)],
        }),
        "endTurn",
      ),
      "endTurn",
    );
    return playedThrough(
      targetsTurn,
      spellAct({ session: targetsTurn.session, spellId: thunderwaveUnitId }),
      (hole) => {
        if (hole.kind === "savingThrowOutcome") {
          const outcomes = [riderId, steedId].map((targetId) => ({
            targetId,
            succeeded: !pushed.includes(targetId),
            withoutRoll: true as const,
          }));
          return {
            kind: hole.kind,
            holeId: hole.holeId,
            value: {
              area: {
                ...selfOriginCubePushArea([riderId, steedId], pushed),
                originAnchorId: spellTargetId,
              },
              outcomes,
            },
          };
        }
        return damageRollFillWithGroups(hole, [[1, 1]]);
      },
    );
  };

  test("a push moves the steed from under its rider unless it saves", () => {
    const pushed = thunderwaved([steedId]);
    expect(turnOf(pushed)).toBe(spellTargetId);
    expect([...commandsOf(pushed)]).toEqual(["saveToStayMounted"]);
    expect(isRiding(commanded(pushed, "saveToStayMounted"))).toBe(true);
    expect(isRiding(commanded(pushed, "saveToStayMounted", { total: 9 }))).toBe(
      false,
    );
  });

  test.each([[[riderId]], [[riderId, steedId]]])(
    "a push that moves the rider takes it off without a save",
    (moved) => {
      const pushed = thunderwaved(moved);
      expect(isRiding(pushed)).toBe(false);
      expect(isProne(pushed, riderId)).toBe(false);
      expect(commandAct(pushed, "saveToStayMounted")).toBeUndefined();
    },
  );

  test("a push that everybody resists changes nothing", () => {
    const resisted = thunderwaved([]);
    expect(isRiding(resisted)).toBe(true);
    expect(commandAct(resisted, "saveToStayMounted")).toBeUndefined();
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
