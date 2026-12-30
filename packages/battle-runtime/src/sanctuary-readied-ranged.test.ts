// spells.md, "Sanctuary": "any creature who targets the warded creature with
// an attack roll or a damaging spell must succeed on a Wisdom saving throw or
// either choose a new target or lose the attack or spell."
// A Skeleton readies a shortbow shot at a Wizard that a Cleric's Sanctuary
// wards. The Skeleton fails the save and turns the shot to another creature
// (ASSUMPTIONS.md A226). The shot spends one arrow, as it would at the Wizard.
import { describe, expect, test } from "vitest";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import { attackActionOptionsForActor } from "./battle-reducer/attack-damage-apply.ts";
import { attackExecutionSelectionForOption } from "./battle-action-options.ts";
import { statBlockAttackDamageSelectionUsesOnlyComponentNotation } from "./stat-block-attack-damage-selection.ts";
import {
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleFrontierInterruptDecisionForState,
  characterSeed,
  damageRollFill,
  interruptDecisionFill,
  movementFeet,
  rangedAttackEnemyProximityFactsForTest,
  reactionModifierChoice,
  readyTriggerDescriptionForTest,
  skeletonCreatureInit,
  skeletonId,
  startBattleSessionRight,
  wizardId,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { battleId, type BattleHole } from "./index.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type { CombatantId } from "./identity.ts";
import {
  sanctuaryCleric,
  sanctuaryClericId,
  uncannyDodgeRogue,
  uncannyDodgeRogueId,
  wardSaveFill,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";

const HIT = { total: 25, naturalD20: 15 } as const;

const arrowsLeft = (state: BattleState) =>
  Number(state.combatants.get(skeletonId)?.ammunitionStocks[0]?.remaining);
const hpOf = (state: BattleState, id: CombatantId) =>
  Number(state.combatants.get(id)?.hp);

/**
 * The Skeleton's readied shot at the warded Wizard, released as the Wizard
 * reports the trigger, up to the ward's question.
 */
function readiedShotAtWardedWizard(arrows: number) {
  const session = startBattleSessionRight({
    battleId: battleId("sanctuary-readied-ranged"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
      }),
      {
        ...skeletonCreatureInit({ initiative: 10 }),
        ammunitionStocks: [battleAmmunitionStock("arrow", arrows)],
      },
      sanctuaryCleric(),
      uncannyDodgeRogue(),
    ],
  });
  const shortbow = attackActionOptionsForActor(session.state, skeletonId).find(
    (attack) =>
      attack.kind === "statBlockAttack" &&
      attack.attack.ammunition === "arrow" &&
      statBlockAttackDamageSelectionUsesOnlyComponentNotation(
        attackExecutionSelectionForOption(attack).statBlockDamageSelection,
        "rolled",
      ),
  );
  if (shortbow === undefined) throw new Error("Expected the shortbow.");
  const selection = attackExecutionSelectionForOption(shortbow);
  /** The shot's distance, and what the question asks about enemies near. */
  const factsAbout = (targetId: CombatantId, hole: BattleHole) => [
    attackTargetDistanceSpatialFact(
      skeletonId,
      targetId,
      selection,
      movementFeet(5),
    ),
    ...rangedAttackEnemyProximityFactsForTest(hole),
  ];
  const warded = withSanctuaryOn(session.state, wizardId);
  const state: BattleState = {
    ...warded,
    readiedResponses: new Map(warded.readiedResponses).set(skeletonId, {
      trigger: readyTriggerDescriptionForTest("the wizard moves"),
      response: { kind: "attack", selection },
      expiresAt: { kind: "startOfTurn", combatantId: skeletonId },
    }),
  };
  const table = battleTable(
    battleRuntimeSessionForTest({ state, context: session.context }),
  );
  table.answer({
    tag: "runtimeCommand",
    actorId: wizardId,
    command: "reportReadyTrigger",
    readiedActorId: skeletonId,
  });
  const release = battleFrontierInterruptDecisionForState(table.state());
  if (release === null) throw new Error("Expected the release.");
  const released = table.decide(
    interruptDecisionFill(release.decisionHole, {
      kind: "resolve",
      responderId: skeletonId,
      choice: {
        kind: "releaseReadiedAttack",
        targetId: wizardId,
        procedureRef: shortbow.procedureRef,
        fills: [],
      },
    }),
  );
  // The shot asks how far the Wizard is, then the ward asks for the save.
  if (released.kind !== "holes") throw new Error("Expected the shot's target.");
  const target = table.hole(released, "targetChoice");
  const started = table.answer(released.replaySubject, {
    kind: "targetSpatialFacts",
    holeId: target.holeId,
    spatialFacts: factsAbout(wizardId, target),
  });
  if (started.kind !== "holes") throw new Error("Expected the ward's save.");
  const ward = table.hole(started, "targetingSaveInterdictionOutcome");
  const subject = started.replaySubject;
  /** The failed save, and the shot's hit on its new target. */
  const hitsInstead = (targetId: CombatantId) => {
    const roll = table.hole(
      table.answer(
        subject,
        wardSaveFill(ward, {
          newTargetId: targetId,
          spatialFacts: factsAbout(targetId, ward),
        }),
      ),
      "attackRoll",
    );
    return table.answer(subject, attackRollFill(roll, HIT));
  };
  return { table, initial: state, subject, ward, hitsInstead };
}

describe("a readied shot that Sanctuary turns to another creature", () => {
  test("spends one arrow once its damage is done", () => {
    const { table, initial, subject, hitsInstead } =
      readiedShotAtWardedWizard(5);
    const damage = table.hole(hitsInstead(sanctuaryClericId), "rolledDice");
    expect(arrowsLeft(table.state())).toBe(4);
    table.finish(subject, damageRollFill(damage, 4));
    const done = table.state();
    expect(arrowsLeft(done)).toBe(4);
    expect(hpOf(done, sanctuaryClericId)).toBeLessThan(
      hpOf(initial, sanctuaryClericId),
    );
    expect(hpOf(done, wizardId)).toBe(hpOf(initial, wizardId));
    expect(done.readiedResponses.has(skeletonId)).toBe(false);
  });

  test("finishes with its last arrow, and the new target takes the damage", () => {
    const { table, initial, subject, hitsInstead } =
      readiedShotAtWardedWizard(1);
    const damage = table.hole(hitsInstead(sanctuaryClericId), "rolledDice");
    table.finish(subject, damageRollFill(damage, 4));
    const done = table.state();
    expect(arrowsLeft(done)).toBe(0);
    expect(hpOf(done, sanctuaryClericId)).toBeLessThan(
      hpOf(initial, sanctuaryClericId),
    );
    expect(done.interruptStack).toEqual([]);
  });

  test("spends one arrow through the Rogue's Uncanny Dodge", () => {
    const { table, initial, subject, hitsInstead } =
      readiedShotAtWardedWizard(5);
    hitsInstead(uncannyDodgeRogueId);
    const dodge = battleFrontierInterruptDecisionForState(table.state());
    if (dodge === null) throw new Error("Expected the Rogue's Reaction.");
    const { modifier } = reactionModifierChoice(
      dodge.choices,
      "rogue_uncanny_dodge",
      "attackDamageReduction",
    );
    const damage = table.hole(
      table.decide(
        interruptDecisionFill(dodge.decisionHole, {
          kind: "resolve",
          responderId: uncannyDodgeRogueId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [],
          },
        }),
      ),
      "rolledDice",
    );
    table.finish(subject, damageRollFill(damage, 4));
    const done = table.state();
    expect(arrowsLeft(done)).toBe(4);
    expect(hpOf(done, uncannyDodgeRogueId)).toBeLessThan(
      hpOf(initial, uncannyDodgeRogueId),
    );
    expect(done.interruptStack).toEqual([]);
  });

  test("refuses a wrong answer about the moved shot", () => {
    const { table, subject, hitsInstead } = readiedShotAtWardedWizard(5);
    const damage = table.hole(hitsInstead(sanctuaryClericId), "rolledDice");
    expect(table.tryAnswer(subject, damageRollFill(damage, 99))).toMatchObject({
      tag: "invalid",
    });
  });
});
