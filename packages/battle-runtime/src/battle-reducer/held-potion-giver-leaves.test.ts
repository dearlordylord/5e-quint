// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS BATTLE.ITEM.OWNED_CONSUMABLE_POISON
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects magic-item.owned-consumable-poison
// RAW: .references/srd-5.2.1/magic-items.md gives each potion's effect a time of
// its own, such as "Potion of Flying": "for 1 hour". Nothing ties it to whoever
// administered the potion (ASSUMPTIONS A123).
import { DieRollResult } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  removeBattleCombatantsRight,
  savingThrowOutcomeFill,
  snapshotBattle,
  turnStarted,
} from "../battle-runtime.test-support.ts";
import { battleDeparture } from "../battle-departure.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { spellActiveEffectExecutionRef } from "../effect-execution-ref.ts";
import type { BattleState } from "../battle-state-execution.ts";
import {
  offeredActsRoundTrip,
  snapshotRoundTrip,
} from "../stat-block-attack-rider.test-support.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import {
  heldPotion,
  potionBattleFixture,
  resolved,
  use,
  type Answer,
  type PotionBattle,
} from "./held-potion.test-support.ts";
import { tickDurationEffects } from "./turn-boundary-lifecycle.ts";

const RESISTANCE = "magic_item_potion_of_resistance";
const SPEED = "magic_item_potion_of_speed";
/** Every potion with an effect that lasts. */
const LASTING_POTIONS = [
  "magic_item_potion_of_climbing",
  "magic_item_potion_of_diminution",
  "magic_item_potion_of_flying",
  "magic_item_potion_of_gaseous_form",
  "magic_item_potion_of_giant_strength_cloud",
  "magic_item_potion_of_giant_strength_fire",
  "magic_item_potion_of_giant_strength_frost_or_stone",
  "magic_item_potion_of_giant_strength_hill",
  "magic_item_potion_of_giant_strength_storm",
  "magic_item_potion_of_growth",
  "magic_item_potion_of_heroism",
  "magic_item_potion_of_invisibility",
  "magic_item_potion_of_invulnerability",
  "magic_item_potion_of_poison",
  RESISTANCE,
  SPEED,
];

/** Rolls 1s: Diminution's hours, or the poison's damage, whose save fails. */
const rollsOnes: Answer = (hole) => {
  if (hole.kind === "savingThrowOutcome" && "targetIds" in hole)
    return savingThrowOutcomeFill(
      hole,
      hole.targetIds.map((targetId) => ({ targetId, succeeded: false })),
    );
  const dice = /\((\d+)d(\d+)/.exec(hole.label);
  if (hole.kind !== "rolledDice" || dice === null) return undefined;
  const [, count, dieSize] = dice.map(Number);
  return {
    kind: hole.kind,
    holeId: hole.holeId,
    value: [
      {
        dieSize: Number(dieSize),
        results: Array.from({ length: Number(count) }, () => DieRollResult(1)),
      },
    ],
  };
};

/** The holder gives the other creature the potion. */
function given(potion: string) {
  const fixture = potionBattleFixture(
    heldPotion(potion, potion === RESISTANCE ? "fire" : undefined),
    { currentHp: 20 },
    { currentHp: 20 },
  );
  const battle: PotionBattle = { ...fixture, state: fixture.session.state };
  return {
    ...battle,
    state: resolved(use(battle, "administer", rollsOnes)),
  };
}

const giverLeft = ({ state, actorId }: PotionBattle): BattleState =>
  removeBattleCombatantsRight({ state, combatantIds: [actorId] });

const effectsOn = (state: BattleState, { recipientId }: PotionBattle) =>
  requireCombatant(state, recipientId).activeEffects;

describe("a potion whose giver leaves the battle", () => {
  test.each(LASTING_POTIONS)("%s goes on for its own time", (potion) => {
    const battle = given(potion);
    const before = effectsOn(battle.state, battle);
    const left = giverLeft(battle);

    expect(left.combatants.has(battle.actorId)).toBe(false);
    expect(before).not.toEqual([]);
    expect(effectsOn(left, battle)).toEqual(before);
    expect(snapshotRoundTrip(left)).toEqual(snapshotBattle(left));
    expect(offeredActsRoundTrip(left)).not.toEqual([]);

    const [effect] = before;
    if (effect?.expiresAt.kind !== "duration")
      throw new Error("Expected the potion to last a set time.");
    let { combatants } = left;
    for (let tick = 1; tick < Number(effect.expiresAt.durationTicks); tick += 1)
      combatants = tickDurationEffects(combatants).value;
    expect(effectsOn({ ...left, combatants }, battle)).toHaveLength(
      before.length,
    );
    expect(
      effectsOn(
        { ...left, combatants: tickDurationEffects(combatants).value },
        battle,
      ),
    ).toEqual([]);
  });

  test("Speed's additional action is there when the giver leaves on its own turn", () => {
    const battle = given(SPEED);
    const granted = ({ currentTurnResources }: BattleState) =>
      currentTurnResources.actionResources.filter(
        ({ source }) => source === "spellEffect",
      );

    const [actionEffect] = effectsOn(battle.state, battle).flatMap((effect) =>
      effect.kind === "spellGrantedActionResource" ? [effect] : [],
    );
    if (actionEffect === undefined)
      throw new Error("Expected Speed to add an action.");

    expect(granted(battle.state)).toEqual([]);
    expect(granted(turnStarted(giverLeft(battle)))).toEqual([
      expect.objectContaining({
        sourceEffectRef: spellActiveEffectExecutionRef(actionEffect),
      }),
    ]);
  });

  test("the table is told all that the potion still does", () => {
    const battle = given("magic_item_potion_of_invulnerability");
    const state = giverLeft(battle);
    const { lastingEffects } = battleDeparture({
      session: battleRuntimeSessionWithState(battle.session, state),
      itemName: () => undefined,
    });

    expect(lastingEffects).toHaveLength(1);
    const [{ name = "", timeLeft } = {}] = lastingEffects;
    expect(timeLeft).toBe("1 minute");
    expect(name.split(", ")).toHaveLength(effectsOn(state, battle).length);
    expect(name).toContain("resistance to psychic damage");
  });
});
