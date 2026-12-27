// A wand's charges and what happens when its last one is spent. SRD 5.2.1
// magic-items.md, "Wand of Magic Missiles": "If you expend the wand's last
// charge, roll 1d20. On a 1, the wand crumbles into ashes and is destroyed."
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import { describe, expect, test } from "vitest";

import {
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  discoverBattleActs,
  endTurn,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  spellTargetAllocationFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import type { BattleState } from "./battle-state-execution.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const wand = unitLibrary.requireUnit("magic_item_wand_of_magic_missiles");
if (
  wand.kind !== "magic_item" ||
  !("mechanics" in wand) ||
  wand.mechanics.family !== "spellcasting_charge_pool"
)
  throw new Error("Expected the Wand of Magic Missiles.");

const casting = { id: wand.id, mechanics: wand.mechanics };

/** A character without spells of its own holds the wand, on its turn. */
const holding = (charges: number): BattleRuntimeSession => {
  const character = characterSeed({
    initiative: 20,
    attack: null,
    selectedLoadout: {
      heldItem: {
        instanceId: OwnedItemInstanceIdSchema.make("wand:held"),
        hand: "left",
      },
    },
    spellcasting: {
      ...wizardSpellcasting({ cantrips: [], preparedSpells: [] }),
      spellSlots: [],
      spellAccesses: [
        {
          source: { tag: "heldItem", sourceUnit: casting },
          spellcastingAbilityModifier: 0,
          spells: [spellRecord("magic_missile")],
        },
      ],
    },
  });
  return startBattleSessionRight({
    battleId: battleId("battle-wand-last-charge"),
    combatants: [
      {
        ...character,
        creatureInit: {
          ...character.creatureInit,
          heldItemChargePool: {
            definitionId: casting.id,
            mechanics: casting.mechanics,
            lastChargeDestruction: HELD_ITEM_LAST_CHARGE_DESTRUCTION,
            remaining: resourceCount(charges),
          },
        },
      },
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
};

const castActs = (session: BattleRuntimeSession, state: BattleState) =>
  discoverBattleActs(battleRuntimeSessionWithState(session, state)).filter(
    ({ subject }) => subject.tag === "actionSpell",
  );
const rollActs = (session: BattleRuntimeSession, state: BattleState) =>
  discoverBattleActs(battleRuntimeSessionWithState(session, state)).filter(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "rollHeldItemDestruction",
  );

/** The cheapest casting from the wand, its three darts at the Goblin. */
function castFrom(session: BattleRuntimeSession): BattleState {
  const [act] = castActs(session, session.state);
  if (act === undefined) throw new Error("Expected the wand's casting.");
  const { state } = session;
  const darts = spellTargetAllocationFill(
    requireHole(
      resolveBattleSubject({ state, subject: act.subject, fills: [] }),
      "spellTargetAllocation",
    ),
    [{ targetId: goblinId, count: 3 }],
    fighterId,
  );
  const damage = requireHole(
    resolveBattleSubject({ state, subject: act.subject, fills: [darts] }),
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [darts, damageRollFillWithGroups(damage, [[1, 1, 1]])],
    }),
  ).state;
}

describe("a wand's charges", () => {
  test("a casting that leaves charges owes no roll", () => {
    const session = holding(2);
    const after = castFrom(session);
    expect(rollActs(session, after)).toEqual([]);
    expect(endTurn({ state: after, actorId: fighterId }).tag).toBe("resolved");
  });

  test("without a charge it casts nothing", () => {
    const session = holding(0);
    expect(castActs(session, session.state)).toEqual([]);
  });

  test("the turn doesn't end before the last charge's roll is made", () => {
    const session = holding(1);
    const spent = castFrom(session);
    expect(rollActs(session, spent)).toHaveLength(1);
    expect(endTurn({ state: spent, actorId: fighterId })).toMatchObject({
      tag: "invalid",
      message:
        "A held item's last-charge destruction roll must be made before the turn ends.",
    });
  });

  test.each([
    [1, "destroyed"],
    [2, "live"],
  ] as const)("a roll of %i leaves it %s", (rolled, disposition) => {
    const session = holding(1);
    const spent = castFrom(session);
    const [act] = rollActs(session, spent);
    if (act === undefined) throw new Error("Expected the destruction roll.");
    const answer = (
      fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
    ) => resolveBattleSubject({ state: spent, subject: act.subject, fills });
    const die = requireHole(answer([]), "rolledDice");
    const fill = damageRollFillWithGroups(die, [[rolled]]);
    expect(answer([fill, fill])).toMatchObject({
      tag: "invalid",
      message: "Answer only the held item's destruction roll.",
    });
    const after = requireResolved(answer([fill])).state;
    const holder = after.combatants.get(fighterId);
    expect(holder).toMatchObject({
      origin: { heldItemChargePool: { disposition: { kind: disposition } } },
    });
    expect(rollActs(session, after)).toEqual([]);
    expect(endTurn({ state: after, actorId: fighterId }).tag).toBe("resolved");
    expect(
      resolveBattleSubject({
        state: after,
        subject: act.subject,
        fills: [fill],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The held item owes no destruction roll.",
    });
  });
});
