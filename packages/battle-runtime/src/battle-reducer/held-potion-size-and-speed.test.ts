// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.owned-consumable-effects
// RAW: .references/srd-5.2.1/magic-items.md, "Potion of Growth" ("you gain the
// 'enlarge' effect of the Enlarge/Reduce spell for 10 minutes (no Concentration
// required)"), "Potion of Diminution" ("you gain the 'reduce' effect of the
// Enlarge/Reduce spell for 1d4 hours (no Concentration required)") and "Potion
// of Speed" ("you gain the effect of the Haste spell for 1 minute (no
// Concentration required) without suffering the wave of lethargy that typically
// occurs when the effect ends").
import {
  ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION,
  canSpendAction,
  type RuntimeActionResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  ELAPSED_TIME_TICKS_PER_HOUR,
  ELAPSED_TIME_TICKS_PER_MINUTE,
  elapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import type { Ability } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import {
  battleProcedureExecutionRefForTest,
  damageRollFillWithGroups,
  resolveBattleSubject,
} from "../battle-runtime.test-support.ts";
import type { BattleState } from "../battle-state-execution.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { SpellCombiningKeySchema } from "../procedure-execution/spell-combining-key.ts";
import { requireCombatant } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { abilityCheckRoll } from "./ability-check-roll-mode-collector.ts";
import { collectedArmorClass } from "./armor-class-collector.ts";
import { attackActionOptionsForActor } from "./attack-damage-apply.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import { activeSpellWeaponDamageRiders } from "./damage-helpers.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import {
  potionBattle,
  resolved,
  use,
  withEffect,
  type Answer,
  type PotionBattle,
} from "./held-potion.test-support.ts";
import { effectiveWalkSpeed } from "./movement-speed-facts.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
} from "./saving-throw-modifier-collector.ts";
import { spellGrantedActionResourceTurnResources } from "./spell-granted-action-resource.ts";
import { CREATURE_ATTACK_TARGET } from "./statblock-attacks.ts";
import { tickDurationEffects } from "./turn-boundary-lifecycle.ts";

const GROWTH = "magic_item_potion_of_growth";
const DIMINUTION = "magic_item_potion_of_diminution";
const SPEED = "magic_item_potion_of_speed";

const TEN_MINUTES = 10 * ELAPSED_TIME_TICKS_PER_MINUTE;

const rolls =
  (face: number): Answer =>
  (hole) =>
    hole.kind === "rolledDice"
      ? damageRollFillWithGroups(hole, [[face]])
      : undefined;

function ticked(state: BattleState, ticks: number): BattleState {
  let { combatants } = state;
  for (let tick = 0; tick < ticks; tick += 1)
    combatants = tickDurationEffects(combatants).value;
  return { ...state, combatants };
}

const saveRollMode = (
  state: BattleState,
  targetId: CombatantId,
  ability: Ability,
) =>
  savingThrowTargetModifiers(
    state,
    { ability, against: AGAINST_NONMAGICAL_EFFECT },
    [targetId],
  ).targetRollModes.map(({ rollMode }) => rollMode);

/** What a size change touches: size, Strength rolls and attack damage. */
function sizeFacts(state: BattleState, id: CombatantId) {
  const damage = attackActionOptionsForActor(state, id).flatMap((attack) =>
    attack.kind === "weapon" || attack.kind === "unarmedStrike"
      ? activeSpellWeaponDamageRiders(
          state,
          id,
          attack,
          CREATURE_ATTACK_TARGET,
          "attackAction",
        ).map(({ operation, damage: { expr } }) => ({ operation, ...expr }))
      : [],
  );
  return {
    size: combatantEffectiveSize(state, requireCombatant(state, id)),
    strengthCheck: abilityCheckRoll(state, id, {
      ability: "str",
      skill: "athletics",
    }).rollMode,
    strengthSave: saveRollMode(state, id, "str"),
    damage: damage[0],
  };
}

const UNCHANGED = {
  size: "medium",
  strengthCheck: undefined,
  strengthSave: [],
  damage: undefined,
};
const ENLARGED = {
  size: "large",
  strengthCheck: "advantage",
  strengthSave: ["advantage"],
  damage: { operation: "add", dice: 1, dieSize: 4 },
};
const REDUCED = {
  size: "small",
  strengthCheck: "disadvantage",
  strengthSave: ["disadvantage"],
  damage: { operation: "subtract", dice: 1, dieSize: 4 },
};

/** Another creature's casting that the potion's drinker is under. */
function withCasting(
  battle: PotionBattle,
  effects: readonly BattleActiveEffectOccurrenceTemplate[],
): PotionBattle {
  return effects.reduce(
    (current, effect) => withEffect(current, battle.actorId, effect),
    battle,
  );
}

/** The potion's other creature concentrates on the casting. */
function withConcentration(battle: PotionBattle): PotionBattle {
  const { state, recipientId } = battle;
  const caster = requireCombatant(state, recipientId);
  return {
    ...battle,
    state: {
      ...state,
      combatants: new Map(state.combatants).set(recipientId, {
        ...caster,
        concentration: {
          sourceProcedureRef: castingFields(battle).sourceProcedureRef,
          effectKind: "spellEffect",
        },
      }),
    },
  };
}

const castingFields = ({ recipientId }: PotionBattle) => ({
  sourceCombatantId: recipientId,
  sourceProcedureRef: battleProcedureExecutionRefForTest("casting"),
  expiresAt: {
    kind: "concentration" as const,
    combatantId: recipientId,
    durationTicks: elapsedTimeTicks(TEN_MINUTES),
  },
});

describe("a Potion of Growth", () => {
  test.each(["drink", "administer"] as const)(
    "enlarges the creature that swallows it for 10 minutes (%s)",
    (method) => {
      const battle = potionBattle(GROWTH);
      const { actorId, recipientId } = battle;
      const [id, otherId] =
        method === "drink" ? [actorId, recipientId] : [recipientId, actorId];
      expect(sizeFacts(battle.state, id)).toEqual(UNCHANGED);
      const outcome = use(battle, method);
      expect(outcome.asked.map(({ kind }) => kind)).toEqual([
        "consumableRecipient",
      ]);
      const after = resolved(outcome);
      expect(sizeFacts(after, id)).toEqual(ENLARGED);
      expect(sizeFacts(after, otherId)).toEqual(UNCHANGED);
      expect(requireCombatant(after, actorId).concentration).toBeNull();
      expect(sizeFacts(ticked(after, TEN_MINUTES - 1), id)).toEqual(ENLARGED);
      expect(sizeFacts(ticked(after, TEN_MINUTES), id)).toEqual(UNCHANGED);
    },
  );

  // ASSUMPTIONS A49, A123: the potion counts as one more casting.
  test("replaces a casting of Reduce and ends its Concentration", () => {
    const opening = potionBattle(GROWTH);
    const { actorId, recipientId } = opening;
    const battle = withConcentration(
      withCasting(opening, [
        {
          kind: "spellCreatureSizeChange",
          direction: "decrease",
          ...castingFields(opening),
        },
      ]),
    );
    expect(sizeFacts(battle.state, actorId)).toEqual(REDUCED);
    const after = resolved(use(battle, "drink"));
    expect(sizeFacts(after, actorId)).toEqual(ENLARGED);
    expect(requireCombatant(after, recipientId).concentration).toBeNull();
  });
});

describe("a Potion of Diminution", () => {
  test("asks for its 1d4 hours, and reduces the creature for that long", () => {
    const battle = potionBattle(DIMINUTION);
    const { actorId } = battle;
    const outcome = use(battle, "drink", rolls(2));
    expect(outcome.asked.map(({ label }) => label)).toEqual([
      expect.any(String),
      "Potion duration (1d4 hours)",
    ]);
    const after = resolved(outcome);
    expect(sizeFacts(after, actorId)).toEqual(REDUCED);
    const almost = ticked(after, 2 * ELAPSED_TIME_TICKS_PER_HOUR - 1);
    expect(sizeFacts(almost, actorId)).toEqual(REDUCED);
    expect(sizeFacts(ticked(almost, 1), actorId)).toEqual(UNCHANGED);
  });

  test("keeps the potion until its duration is rolled", () => {
    const battle = potionBattle(DIMINUTION);
    const { subject, state } = battle;
    const { asked, fills, result } = use(battle, "drink");
    expect(result.tag).toBe("needsHoles");
    const hole = asked[1];
    if (hole?.kind !== "rolledDice") throw new Error("Expected the roll.");
    const answered = (...answers: Parameters<typeof fills.concat>) =>
      resolveBattleSubject({ state, subject, fills: fills.concat(...answers) });
    const [recipient] = fills;
    if (recipient === undefined) throw new Error("Expected the recipient.");
    const roll = damageRollFillWithGroups(hole, [[4]]);
    expect(answered(roll).tag).toBe("resolved");
    for (const refused of [
      [damageRollFillWithGroups(hole, [[5]])],
      [damageRollFillWithGroups(hole, [[1, 2]])],
      [{ ...roll, holeId: recipient.holeId }],
      [recipient],
      [roll, roll],
    ])
      expect(answered(refused).tag).toBe("invalid");
  });
});

describe("a Potion of Speed", () => {
  const spellActions = (state: BattleState): readonly RuntimeActionResource[] =>
    state.currentTurnResources.actionResources.filter(
      ({ source }) => source === "spellEffect",
    );
  const speedFacts = (state: BattleState, id: CombatantId) => {
    const creature = requireCombatant(state, id);
    return {
      speed: Number(effectiveWalkSpeed(state, creature)),
      armorClass: Number(collectedArmorClass(state, creature)),
      dexteritySave: saveRollMode(state, id, "dex"),
    };
  };
  const endTurn = (state: BattleState, actorId: CombatantId): BattleState => {
    const result = resolveBattleSubject({
      state,
      subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
      fills: [],
    });
    if (result.tag !== "resolved") throw new Error("Expected the turn to end.");
    return result.state;
  };

  /** The holder's turn, begun under another creature's casting of Haste. */
  function hasted(opening: PotionBattle): PotionBattle {
    const fields = castingFields(opening);
    const spellCombiningKey = SpellCombiningKeySchema.make("haste");
    const battle = withConcentration(
      withCasting(opening, [
        {
          kind: "speedModifier",
          change: { kind: "ratio", numerator: 2, denominator: 1 },
          overlap: { kind: "sameSpell", spellCombiningKey },
          ...fields,
        },
        {
          kind: "spellArmorClassBonus",
          spellCombiningKey,
          bonus: 2,
          negatesRepeatedDamageAllocation: false,
          ...fields,
        },
        {
          kind: "savingThrowRollMode",
          ability: "dex",
          mode: "advantage",
          ...fields,
        },
        {
          kind: "spellGrantedActionResource",
          spellCombiningKey,
          restriction:
            ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION,
          ...fields,
        },
        {
          kind: "spellEndTargetState",
          spellCombiningKey,
          condition: "incapacitated",
          ...fields,
        },
      ]),
    );
    const { state, actorId } = battle;
    return {
      ...battle,
      state: {
        ...state,
        currentTurnResources: spellGrantedActionResourceTurnResources(
          state.currentTurnResources,
          requireCombatant(state, actorId),
        ),
      },
    };
  }

  const isIncapacitated = (state: BattleState, id: CombatantId) =>
    hasCondition(
      combatantConditions(state, requireCombatant(state, id)),
      "incapacitated",
    );

  test("gives Haste's effects for a minute, and no lethargy after them", () => {
    const battle = potionBattle(SPEED);
    const { actorId } = battle;
    const before = speedFacts(battle.state, actorId);
    expect(before).toMatchObject({ speed: 30, dexteritySave: [] });
    const after = resolved(use(battle, "drink"));
    expect(speedFacts(after, actorId)).toEqual({
      speed: 60,
      armorClass: before.armorClass + 2,
      dexteritySave: ["advantage"],
    });
    expect(spellActions(after)).toHaveLength(1);
    expect(canSpendAction(after.currentTurnResources, "dash")).toBe(true);
    const later = ticked(after, ELAPSED_TIME_TICKS_PER_MINUTE);
    expect(speedFacts(later, actorId)).toEqual(before);
    const creature = requireCombatant(later, actorId);
    expect(creature.activeEffects).toEqual([]);
    expect(combatantConditions(later, creature)).toEqual(
      combatantConditions(
        battle.state,
        requireCombatant(battle.state, actorId),
      ),
    );
  });

  test("gives a creature it is administered to one more action each turn", () => {
    const battle = potionBattle(SPEED);
    const { actorId, recipientId } = battle;
    const after = resolved(use(battle, "administer"));
    expect(spellActions(after)).toEqual([]);
    const recipientTurn = endTurn(after, actorId);
    expect(spellActions(recipientTurn)).toHaveLength(1);
    expect(spellActions(endTurn(recipientTurn, recipientId))).toEqual([]);
  });

  // spells.md, "Combining Spell Effects"; ASSUMPTIONS A123.
  test("doesn't add up with a casting of Haste", () => {
    const opening = potionBattle(SPEED);
    const { actorId, recipientId } = opening;
    const battle = hasted(opening);
    const before = speedFacts(battle.state, actorId);
    expect(before).toMatchObject({ speed: 60, dexteritySave: ["advantage"] });
    const casting = spellActions(battle.state);
    expect(casting).toHaveLength(1);
    const after = resolved(use(battle, "drink"));
    expect(spellActions(after)).toEqual(casting);
    expect(speedFacts(after, actorId)).toEqual(before);
    const nextTurn = endTurn(endTurn(after, actorId), recipientId);
    expect(spellActions(nextTurn)).toHaveLength(1);
  });

  test("gives no second action to a turn that has spent Haste's", () => {
    const battle = hasted(potionBattle(SPEED));
    const { currentTurnResources } = battle.state;
    const spent = {
      ...battle,
      state: {
        ...battle.state,
        currentTurnResources: {
          ...currentTurnResources,
          actionResources: currentTurnResources.actionResources.filter(
            ({ source }) => source !== "spellEffect",
          ),
        },
      },
    };
    expect(spellActions(resolved(use(spent, "drink")))).toEqual([]);
  });

  // ASSUMPTIONS A123: "If the spell ends first, its lethargy still comes."
  test("doesn't stop the lethargy of a casting of Haste that ends first", () => {
    const battle = hasted(potionBattle(SPEED));
    const { actorId, recipientId } = battle;
    const after = resolved(use(battle, "drink"));
    expect(isIncapacitated(after, actorId)).toBe(false);
    const ended = breakBattleConcentration(after, recipientId);
    expect(isIncapacitated(ended, actorId)).toBe(true);
    expect(speedFacts(ended, actorId).speed).toBe(0);
    // The potion's own effects go on.
    expect(speedFacts(ended, actorId).armorClass).toBe(
      speedFacts(after, actorId).armorClass,
    );
  });

  test("ends without lethargy while a casting of Haste goes on", () => {
    const battle = hasted(potionBattle(SPEED));
    const { actorId } = battle;
    const after = resolved(use(battle, "drink"));
    const later = ticked(after, ELAPSED_TIME_TICKS_PER_MINUTE);
    expect(isIncapacitated(later, actorId)).toBe(false);
    expect(speedFacts(later, actorId)).toEqual(
      speedFacts(battle.state, actorId),
    );
    expect(requireCombatant(later, actorId).activeEffects).toHaveLength(
      requireCombatant(battle.state, actorId).activeEffects.length,
    );
  });
});
