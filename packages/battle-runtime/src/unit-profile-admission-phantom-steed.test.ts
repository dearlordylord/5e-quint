// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPELLS-L3-PHANTOM-STEED phantom_steed
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-creature-summoning
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_SUMMONING
//
// RAW: .references/srd-5.2.1/spells.md, "Phantom Steed"; animals.md, "Riding
// Horse". Rulings: ASSUMPTIONS.md A223 and A213.

import { d20Roll, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { atNextTurnOf, longCastingAct } from "./animate-dead.test-support.ts";
import { battleMovementBudgetForActor } from "./battle-reducer/movement-speed.ts";
import {
  commandAct,
  openedPlay,
  type BattlePlay,
} from "./battle-play.test-support.ts";
import { wizardSpellcasting } from "./battle-runtime.test-support.ts";
import {
  castSteed,
  has,
  order,
  settled,
  snapshotOf,
  steedBattle,
  turnEnded,
} from "./find-steed.test-support.ts";
import {
  commanded,
  mountActed,
  mountActionAct,
  offered,
} from "./mounted-combat.test-support.ts";
import { discoverBattleActs } from "./index.ts";
import {
  appeared,
  currentActorOf,
  otherId,
  phantomBattle,
  phantomId,
  phantomSteedUnitId,
  readyToAppear,
  untilTurnOf,
  withPhantom,
} from "./phantom-steed.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  maybeSpellAct,
  spellAct,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { combatantId } from "./unit-profile-admission.test-support.ts";

const ready = readyToAppear();
const steed = settled(appeared(ready));

describe("Phantom Steed's casting", () => {
  test("takes ten turns, and asks for the steed's Initiative roll", () => {
    const session = phantomBattle();
    expect(
      maybeSpellAct({ session, spellId: phantomSteedUnitId }),
    ).toBeUndefined();
    expect(
      longCastingAct(session, "startSpellCasting", 3, phantomSteedUnitId),
    ).toBeDefined();
    expect(
      spellAct({ session: ready, spellId: phantomSteedUnitId, slotLevel: 3 })
        .initialHoles,
    ).toEqual([
      expect.objectContaining({
        kind: "summonedCreaturePlacement",
        summonerId: spellCasterId,
        rangeFeet: 30,
        // animals.md, "Riding Horse": "Initiative +1".
        forms: [
          {
            formOrdinal: 1,
            creatureType: "beast",
            size: "large",
            initiativeModifier: 1,
          },
        ],
      }),
    ]);
  });

  test("isn't offered to a caster whose battle has no Riding Horse", () => {
    expect(
      longCastingAct(
        phantomBattle({ casterSummonableStatBlocks: [] }),
        "startSpellCasting",
        3,
        phantomSteedUnitId,
      ),
    ).toBeUndefined();
  });

  // animals.md, "Riding Horse": "AC 11", "HP 13"; spells.md: "except it has a
  // Speed of 100 feet".
  test("brings a Riding Horse with a Speed of 100 feet", () => {
    expect(snapshotOf(steed, phantomId)).toMatchObject({
      armorClass: 11,
      hp: 13,
      maxHp: 13,
      summonerId: spellCasterId,
    });
    expect(
      Number(
        battleMovementBudgetForActor(steed.state, phantomId).remainingFeet,
      ),
    ).toBe(100);
  });

  test.each([
    ["its roll beats the caster's", 20, [phantomId, spellCasterId, otherId]],
    ["its roll is between the two", 10, [spellCasterId, phantomId, otherId]],
    ["it ties with the other", 9, [spellCasterId, otherId, phantomId]],
  ])("gives the steed a turn of its own when %s", (_name, d20, turnOrder) => {
    const session = settled(appeared(ready, { initiativeD20: d20Roll(d20) }));
    expect(order(session)).toEqual(turnOrder);
    expect(requireCombatant(session.state, phantomId).initiative).toBe(d20 + 1);
  });

  test("needs the Initiative roll, which Find Steed refuses", () => {
    expect(appeared(ready, {}, false)).toMatchObject({
      tag: "invalid",
      resolution: { reason: "invalidFill" },
    });
    expect(
      castSteed(steedBattle(), { initiativeD20: d20Roll(10) }),
    ).toMatchObject({ tag: "invalid", resolution: { reason: "invalidFill" } });
  });

  // Each of the ten Magic actions could be answered, so the last opens nothing.
  test("can't be stopped with Counterspell once it is complete", () => {
    const watched = readyToAppear(
      phantomBattle({
        targetSpellcasting: wizardSpellcasting({
          preparedSpells: [spellRecord("counterspell")],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }),
      }),
    );
    expect(appeared(watched)).toMatchObject({ tag: "settled" });
  });

  test("needs a space within 30 feet", () => {
    expect(appeared(ready, { distanceFeet: movementFeet(30) })).toMatchObject({
      tag: "settled",
    });
    expect(appeared(ready, { distanceFeet: movementFeet(35) })).toMatchObject({
      tag: "invalid",
    });
  });

  test("again leaves the first steed where it is", () => {
    const secondId = combatantId("second-phantom-steed");
    const session = withPhantom(atNextTurnOf(steed, spellCasterId), {
      combatantId: secondId,
    });
    expect(has(session, phantomId)).toBe(true);
    expect(has(session, secondId)).toBe(true);
    // What the acts say tells the two apart.
    expect(
      discoverBattleActs(session).flatMap(({ label, summary }) =>
        label === "Mount" ? [summary] : [],
      ),
    ).toEqual([`Mount ${phantomId}.`, `Mount ${secondId}.`]);
  });
});

describe("Phantom Steed's rider", () => {
  test.each([20, 10, 9])(
    "takes a steed that rolled %d to its own Initiative count",
    (d20) => {
      const mounted = commanded(
        openedPlay(settled(appeared(ready, { initiativeD20: d20Roll(d20) }))),
        "mountCreature",
      );
      const riders = [spellCasterId, phantomId, otherId];
      expect(order(mounted.session)).toEqual(riders);
      expect(
        requireCombatant(mounted.session.state, phantomId).initiative,
      ).toBe(20);
      expect(order(commanded(mounted, "dismount").session)).toEqual(riders);
    },
  );

  // playing-the-game.md, "The Order of Combat": "each participant in a battle
  // takes a turn", and "Controlling a Mount": "can move and act even on the turn
  // that you mount it".
  describe("on a steed that had its turn before the rider's", () => {
    const quick = openedPlay(
      settled(appeared(ready, { initiativeD20: d20Roll(20) })),
    );
    const ordinaryActs = ({ session }: BattlePlay) =>
      discoverBattleActs(session).flatMap(({ subject }) =>
        subject.tag === "action" && subject.actorId === phantomId
          ? [subject.action]
          : [],
      );
    const steedsTurn = untilTurnOf(quick, phantomId);
    const ridersTurn = commanded(steedsTurn, "endTurn");

    test("directs it, and leaves it no second turn of its own", () => {
      expect(ordinaryActs(steedsTurn)).toContain("dash");
      const mounted = commanded(ridersTurn, "mountCreature");
      expect(mountActionAct(mounted, "dash")).toBeDefined();
      const steedsPlace = commanded(commanded(mounted, "dismount"), "endTurn");
      expect(currentActorOf(steedsPlace)).toBe(phantomId);
      expect(ordinaryActs(steedsPlace)).toEqual([]);
      expect(commandAct(steedsPlace, "move")).toBeUndefined();
      const nextRound = untilTurnOf(steedsPlace, phantomId);
      expect(ordinaryActs(nextRound)).toContain("dash");
    });
  });

  // Both act on 10, and the steed's 10 comes after them.
  test("of two on one count gets the steed's whole turn, one after the other", () => {
    const secondId = combatantId("second-rider");
    const battle = readyToAppear(
      phantomBattle({
        statBlockTargets: [
          {
            combatantId: secondId,
            statBlock: statBlockWithCreatureType("humanoid"),
            initiative: 10,
          },
        ],
      }),
    );
    const first = untilTurnOf(
      openedPlay(settled(appeared(battle, { initiativeD20: d20Roll(9) }))),
      otherId,
    );
    const off = commanded(
      mountActed(commanded(first, "mountCreature"), "dodge"),
      "dismount",
    );
    expect(order(off.session)).toEqual([
      spellCasterId,
      otherId,
      phantomId,
      secondId,
    ]);
    const second = commanded(untilTurnOf(off, secondId), "mountCreature");
    expect(mountActionAct(second, "dash")).toBeDefined();
    expect(
      Number(
        battleMovementBudgetForActor(second.session.state, phantomId)
          .remainingFeet,
      ),
    ).toBe(100);
  });

  test("can be another creature that the caster chose", () => {
    const onOthersTurn = openedPlay(turnEnded(turnEnded(steed)));
    const act = offered(onOthersTurn, "mountCreature");
    expect(act.initialHoles).toEqual([
      expect.objectContaining({
        mountReachRequest: {
          kind: "mountWithin5Feet",
          actorId: otherId,
          targetId: phantomId,
          chosenBySummonerId: spellCasterId,
        },
      }),
    ]);
    const mounted = commanded(onOthersTurn, "mountCreature");
    expect(order(mounted.session)).toEqual([spellCasterId, otherId, phantomId]);
    expect(
      requireCombatant(mounted.session.state, otherId).riding?.mountId,
    ).toBe(phantomId);
  });
});
