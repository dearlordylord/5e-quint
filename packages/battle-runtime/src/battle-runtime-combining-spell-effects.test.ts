// KERNEL-COVERAGE: parity-witness BATTLE.SPELL_EFFECTS.COMBINING
// RAW: .references/srd-5.2.1/spells.md, "Combining Spell Effects": "The
// effects of different spells add together while their durations overlap. In
// contrast, the effects of the same spell cast multiple times don't combine.
// Instead, the most potent effect—such as the highest bonus—from those
// castings applies while their durations overlap. The most recent effect
// applies if the castings are equally potent and their durations overlap."
import { ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION } from "@dnd/shared-algebras/action-economy-algebra";
import { describe, expect, test } from "vitest";
import { collectedArmorClass } from "./battle-reducer/armor-class-collector.ts";
import {
  appliedHitPointMaximumIncreaseAmount,
  effectiveHitPointMaximum,
} from "./battle-reducer/hit-point-maximum.ts";
import { effectiveWalkSpeed } from "./battle-reducer/movement-speed-facts.ts";
import { speedContributions } from "./battle-reducer/speed-collector.ts";
import { spellGrantedActionResourceTurnResources } from "./battle-reducer/spell-granted-action-resource.ts";
import type { BattleState } from "./battle-state-execution.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  movementDeltaFeet,
} from "./battle-runtime.test-support.ts";
import type { BattleActiveEffectOccurrenceTemplate } from "./effect-execution-ref.ts";
import type { CombatantId } from "./identity.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

type CastingFixture = {
  readonly name: string;
  readonly casterId: CombatantId;
};

const untilDispelled = { kind: "untilDispelled" } as const;

function sourceRef(name: string) {
  return battleProcedureExecutionRefForTest(`${name}-combining-fixture`);
}

function shieldOfFaith(
  casting: CastingFixture,
  bonus = 2,
  spell = "shield_of_faith",
): BattleActiveEffectOccurrenceTemplate {
  return {
    kind: "spellArmorClassBonus",
    spellCombiningKey: SpellCombiningKeySchema.make(spell),
    sourceProcedureRef: sourceRef(casting.name),
    sourceCombatantId: casting.casterId,
    bonus,
    negatesRepeatedDamageAllocation: false,
    expiresAt: untilDispelled,
  };
}

function speedDelta(
  casting: CastingFixture,
  feet: number,
  spell: string,
): BattleActiveEffectOccurrenceTemplate {
  return {
    kind: "speedModifier",
    change: { kind: "delta", deltaFeet: movementDeltaFeet(feet) },
    overlap: {
      kind: "sameSpell",
      spellCombiningKey: SpellCombiningKeySchema.make(spell),
    },
    sourceProcedureRef: sourceRef(casting.name),
    sourceCombatantId: casting.casterId,
    expiresAt: untilDispelled,
  };
}

function speedRatio(
  casting: CastingFixture,
  numerator: number,
  denominator: number,
  spell: string,
): BattleActiveEffectOccurrenceTemplate {
  return {
    kind: "speedModifier",
    change: { kind: "ratio", numerator: numerator, denominator: denominator },
    overlap: {
      kind: "sameSpell",
      spellCombiningKey: SpellCombiningKeySchema.make(spell),
    },
    sourceProcedureRef: sourceRef(casting.name),
    sourceCombatantId: casting.casterId,
    expiresAt: untilDispelled,
  };
}

function haste(casting: CastingFixture): BattleActiveEffectOccurrenceTemplate {
  return speedRatio(casting, 2, 1, "haste");
}

function hasteAction(
  casting: CastingFixture,
  spell = "haste",
): BattleActiveEffectOccurrenceTemplate {
  return {
    kind: "spellGrantedActionResource",
    spellCombiningKey: SpellCombiningKeySchema.make(spell),
    sourceProcedureRef: sourceRef(casting.name),
    sourceCombatantId: casting.casterId,
    restriction: ATTACK_ONCE_OR_DASH_DISENGAGE_HIDE_UTILIZE_ACTION_RESTRICTION,
    expiresAt: untilDispelled,
  };
}

function aid(
  casting: CastingFixture,
  amount: number,
): BattleActiveEffectOccurrenceTemplate {
  return {
    kind: "hitPointMaximumIncrease",
    spellCombiningKey: SpellCombiningKeySchema.make("aid"),
    sourceProcedureRef: sourceRef(casting.name),
    sourceCombatantId: casting.casterId,
    amount,
    expiresAt: untilDispelled,
  };
}

const fighterCasting = { name: "fighter", casterId: fighterId };
const goblinCasting = { name: "goblin", casterId: goblinId };

// The goblin with these effects on it, in the order they began.
function goblinWith(
  effects: readonly BattleActiveEffectOccurrenceTemplate[],
): BattleState {
  return battleStateWithAllocatedEffectOccurrencesForTest({
    state: fighterVsGoblinBattle(),
    occurrences: effects.map((effect) => ({
      kind: "activeEffect" as const,
      ownerId: goblinId,
      effect,
    })),
  }).state;
}

function goblinArmorClass(state: BattleState): number {
  return Number(collectedArmorClass(state, requireCombatant(state, goblinId)));
}

function goblinSpeed(state: BattleState): number {
  return Number(effectiveWalkSpeed(state, requireCombatant(state, goblinId)));
}

describe("Combining Spell Effects on additional actions", () => {
  const actionsAtTurnStart = (
    effects: readonly BattleActiveEffectOccurrenceTemplate[],
  ) => {
    const state = goblinWith(effects);
    return spellGrantedActionResourceTurnResources(
      state.currentTurnResources,
      requireCombatant(state, goblinId),
    ).actionResources.filter(({ source }) => source === "spellEffect").length;
  };

  test("two casters' Haste give one action a turn, while another spell's still counts", () => {
    const both = [hasteAction(fighterCasting), hasteAction(goblinCasting)];
    expect(actionsAtTurnStart([])).toBe(0);
    expect(actionsAtTurnStart([hasteAction(fighterCasting)])).toBe(1);
    expect(actionsAtTurnStart(both)).toBe(1);
    expect(
      actionsAtTurnStart([
        ...both,
        hasteAction(fighterCasting, "synthetic-additional-action"),
      ]),
    ).toBe(2);
  });
});

describe("Combining Spell Effects on numeric spell effects", () => {
  const baseArmorClass = goblinArmorClass(goblinWith([]));
  const baseSpeed = goblinSpeed(goblinWith([]));

  test("two casters' Shield of Faith add +2, while another spell's bonus still adds", () => {
    expect(
      goblinArmorClass(
        goblinWith([
          shieldOfFaith(fighterCasting),
          shieldOfFaith(goblinCasting),
        ]),
      ),
    ).toBe(baseArmorClass + 2);
    expect(
      goblinArmorClass(
        goblinWith([
          shieldOfFaith(fighterCasting),
          shieldOfFaith(goblinCasting),
          shieldOfFaith(
            { name: "other-spell", casterId: fighterId },
            1,
            "synthetic-armor-class-bonus",
          ),
        ]),
      ),
    ).toBe(baseArmorClass + 3);
  });

  test("the highest bonus applies whichever casting began first", () => {
    for (const effects of [
      [shieldOfFaith(fighterCasting, 3), shieldOfFaith(goblinCasting, 2)],
      [shieldOfFaith(goblinCasting, 2), shieldOfFaith(fighterCasting, 3)],
    ]) {
      expect(goblinArmorClass(goblinWith(effects))).toBe(baseArmorClass + 3);
    }
  });

  test("two casters' Longstrider add 10 feet, and a Speed change of another spell still applies", () => {
    const state = goblinWith([
      speedDelta(fighterCasting, 10, "longstrider"),
      speedDelta(goblinCasting, 10, "longstrider"),
      speedDelta(
        { name: "ray-of-frost", casterId: fighterId },
        -10,
        "ray_of_frost",
      ),
    ]);

    expect(
      speedContributions(state, requireCombatant(state, goblinId)),
    ).toEqual([
      {
        role: "delta",
        source: "spellEffect",
        deltaFeet: movementDeltaFeet(10),
      },
      {
        role: "delta",
        source: "spellEffect",
        deltaFeet: movementDeltaFeet(-10),
      },
    ]);
    expect(goblinSpeed(state)).toBe(baseSpeed);
  });

  test("two casters' Ray of Frost reduce Speed by 10 feet", () => {
    expect(
      goblinSpeed(
        goblinWith([
          speedDelta(fighterCasting, -10, "ray_of_frost"),
          speedDelta(goblinCasting, -10, "ray_of_frost"),
        ]),
      ),
    ).toBe(baseSpeed - 10);
  });

  test("two casters' Haste double Speed once", () => {
    expect(
      goblinSpeed(goblinWith([haste(fighterCasting), haste(goblinCasting)])),
    ).toBe(baseSpeed * 2);
  });

  test("doubling and halving Speed are equally potent, so the most recent applies", () => {
    const doubling = speedRatio(fighterCasting, 2, 1, "synthetic-speed-ratio");
    const halving = speedRatio(goblinCasting, 1, 2, "synthetic-speed-ratio");

    expect(goblinSpeed(goblinWith([doubling, halving]))).toBe(baseSpeed / 2);
    expect(goblinSpeed(goblinWith([halving, doubling]))).toBe(baseSpeed * 2);
  });

  test("two casters' Aid raise the hit point maximum by the larger increase", () => {
    const goblin = requireCombatant(goblinWith([]), goblinId);
    const aided = requireCombatant(
      goblinWith([aid(fighterCasting, 10), aid(goblinCasting, 5)]),
      goblinId,
    );

    expect(appliedHitPointMaximumIncreaseAmount(aided.activeEffects)).toBe(10);
    expect(Number(effectiveHitPointMaximum(aided))).toBe(
      Number(goblin.maxHp) + 10,
    );
  });

  test("once the casting that applies ends, the other casting applies", () => {
    const state = goblinWith([
      shieldOfFaith(fighterCasting, 3),
      shieldOfFaith(goblinCasting, 2),
    ]);
    const goblin = requireCombatant(state, goblinId);
    const strongerRef = sourceRef(fighterCasting.name);
    const afterItEnds: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(goblinId, {
        ...goblin,
        activeEffects: goblin.activeEffects.filter(
          (effect) =>
            !("sourceProcedureRef" in effect) ||
            effect.sourceProcedureRef !== strongerRef,
        ),
      }),
    };

    expect(goblinArmorClass(afterItEnds)).toBe(baseArmorClass + 2);
  });
});
