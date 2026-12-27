// What the table is told when a combatant leaves a battle that goes on, or when
// the battle is over (ASSUMPTIONS.md A183).
import { describe, expect, test } from "vitest";
import {
  battleDeparture,
  battleWithCharacterAfterBattle,
  type BattleDeparture,
} from "./battle-departure.ts";
import {
  at,
  barbarianId,
  endTurns,
  grappled,
  raging,
  rageBattle,
} from "./rage-strength-advantage.test-support.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  findHole,
  goblinId,
  wizardId,
  removeBattleCombatantsRight,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  endCasterTurnAndReadyTargetRayOfFrost,
  spellBattle,
  spellBattleWithTargetRayOfFrost,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission.test-support.ts";

/** A spell cast on a list of targets, such as Aid. */
function castOn(
  spellId: string,
  slotLevel: 1 | 2,
  targetIds: readonly CombatantId[],
): BattleRuntimeSession {
  const session = spellBattle({
    preparedSpells: [spellRecord(spellId)],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
    casterClassLevels: [{ className: "cleric", level: 3 }],
  });
  const act = spellAct({ session, spellId, slotLevel });
  const list = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
    "spellTargetList",
  );
  return battleRuntimeSessionWithState(
    session,
    requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [spellTargetListFill(list, spellCasterId, spellId, targetIds)],
      }),
    ).state,
  );
}

/** What leaves with these combatants, or with the whole battle. */
const departureOf = (
  session: BattleRuntimeSession,
  ...leaving: readonly CombatantId[]
): BattleDeparture =>
  battleDeparture({
    session,
    ...(leaving.length === 0
      ? {}
      : {
          remaining: removeBattleCombatantsRight({
            state: session.state,
            combatantIds: leaving,
          }),
        }),
    itemName: () => undefined,
  });

const onTarget = { combatantId: spellTargetId, displayName: "Target" };
const fromCaster = { combatantId: spellCasterId, displayName: "Spellcaster" };

describe("Aid ends with the battle", () => {
  const aided = castOn("aid", 2, [spellTargetId]);
  const { hp } = requireCombatant(aided.state, spellTargetId);

  test.each([
    ["its target leaves", [spellTargetId]],
    ["the battle is over", []],
  ])("its Hit Points are cut when %s", (_when, leaving) => {
    const departure = departureOf(aided, ...leaving);
    expect(departure.hitPointsCut).toEqual([
      { on: onTarget, from: hp, to: hp - 5 },
    ]);
    expect(departure.lastingEffects).toMatchObject([
      { name: "Aid", on: onTarget, from: fromCaster, timeLeft: "8 hours" },
    ]);
  });

  test("a character taken out of it has nothing left to lose", () => {
    const after = battleWithCharacterAfterBattle(aided, spellTargetId);
    expect(requireCombatant(after.state, spellTargetId).hp).toBe(hp - 5);
    expect(departureOf(after)).toMatchObject({
      lastingEffects: [],
      hitPointsCut: [],
    });
    expect(battleWithCharacterAfterBattle(aided, barbarianId).state).toBe(
      aided.state,
    );
  });

  test("its caster's leaving ends it on those who stay", () => {
    expect(departureOf(aided, spellCasterId)).toMatchObject({
      lastingEffects: [{ name: "Aid", on: onTarget }],
      hitPointsCut: [{ on: onTarget, from: hp, to: hp - 5 }],
    });
  });
});

describe("Bless, which its caster concentrates on", () => {
  const blessed = castOn("bless", 1, [spellCasterId, spellTargetId]);

  test("ends on those who stay when its caster leaves", () => {
    const { lastingEffects } = departureOf(blessed, spellCasterId);
    expect(lastingEffects).toMatchObject([
      {
        name: "Bless",
        on: fromCaster,
        concentration: true,
        timeLeft: "up to 1 minute, while Concentration lasts",
      },
      { name: "Bless", on: onTarget, from: { combatantId: spellCasterId } },
    ]);
    expect(lastingEffects).toHaveLength(2);
  });

  test("goes on for the caster when only the target leaves", () => {
    expect(departureOf(blessed, spellTargetId).lastingEffects).toMatchObject([
      { name: "Bless", on: onTarget },
    ]);
  });
});

describe("ammunition, which no sheet counts", () => {
  const session = spellBattle({
    casterAmmunitionStocks: [battleAmmunitionStock("arrow", 4)],
  });
  const left = [{ on: fromCaster, ammunition: "arrow", remaining: 4 }];

  test.each([
    ["its owner leaves", [spellCasterId], left],
    ["another creature leaves", [spellTargetId], []],
    ["the battle is over", [], left],
  ])("when %s", (_when, leaving, expected) => {
    expect(departureOf(session, ...leaving).ammunitionLeft).toEqual(expected);
  });
});

test("a Rage is listed with the turns it has left", () => {
  const battle = rageBattle();
  const session = raging(at(battle, battle.state));
  expect(departureOf(session, barbarianId).lastingEffects).toMatchObject([
    {
      name: "Rage",
      timeLeft:
        "until the end of Barbarian's next turn, or up to 10 minutes if it is extended each turn",
    },
  ]);
});

// Nothing but the hand names an Unarmed Strike's grapple.
test("a grapple is listed when the grappler leaves", () => {
  const battle = rageBattle();
  const session = grappled(endTurns(battle, barbarianId, wizardId));
  expect(departureOf(session, goblinId).lastingEffects).toMatchObject([
    {
      name: "Grapple",
      on: { combatantId: barbarianId },
      from: { combatantId: goblinId },
      conditions: ["grappled"],
      timeLeft: "until the grapple ends",
    },
  ]);
});

test("Starry Wisp's light leaves with the creature that glows", () => {
  const session = spellBattle({ cantrips: [spellRecord("starry_wisp")] });
  const { subject, initialHoles } = spellAct({
    session,
    spellId: "starry_wisp",
  });
  const target = targetFill(
    findHole(initialHoles, "targetChoice"),
    spellTargetId,
  );
  const answer = (fills: Parameters<typeof resolveBattleSubject>[0]["fills"]) =>
    resolveBattleSubject({ state: session.state, subject, fills });
  const roll = attackRollFill(requireHole(answer([target]), "attackRoll"), {
    total: 18,
    naturalD20: 12,
  });
  const damage = requireHole(answer([target, roll]), "rolledDice");
  const lit = battleRuntimeSessionWithState(
    session,
    requireResolved(
      answer([target, roll, damageRollFillWithGroups(damage, [[2]])]),
    ).state,
  );
  expect(departureOf(lit, spellTargetId).lastingEffects).toMatchObject([
    {
      name: "Starry Wisp",
      on: onTarget,
      from: fromCaster,
      timeLeft: "until the end of Spellcaster's next turn",
    },
  ]);
});

test("a Readied spell is listed as one", () => {
  const session = endCasterTurnAndReadyTargetRayOfFrost({
    session: spellBattleWithTargetRayOfFrost(),
    casterId: spellCasterId,
  });
  expect(departureOf(session, spellTargetId).lastingEffects).toEqual([
    {
      name: "Readied Ray of Frost",
      on: onTarget,
      from: onTarget,
      concentration: true,
      timeLeft: "until the start of its caster's next turn",
    },
  ]);
});
