import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { afterEach, expect, test, vi } from "vitest";
import * as core from "../battle-core-wait.ts";
import { currentInterruptCheckpoint } from "../battle-reducer/battle-snapshot.ts";
import { interruptCheckpointIdentity } from "../battle-reducer/interrupt-checkpoint-identity.ts";
import {
  admittedWeaponMasteryUnitRef,
  attackTargetFill,
  readyDeclarationFillForTest,
  testLibraryWeaponAttack,
  triggeredUseDecisionFill,
} from "../battle-runtime.test-support.ts";
import {
  A, B, C, battleOf, damageFacts, huntTable, longsword, person, slotsSpent, spells,
} from "../hunt-reactions-table.test-support.ts";
import { selected } from "./readied-weapon.test-support.ts";

afterEach(() => vi.restoreAllMocks());

function laterReady(saved: boolean, reportChild = true) {
  const initial = battleOf(false,
    person(C, 50, 30, longsword),
    person(A, 40, 30, {
      attack: testLibraryWeaponAttack("weapon_club"),
      characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
      weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
    }),
    person(B, 30, 30, spells(["hellish_rebuke"])),
  );
  const table = huntTable(initial.session(), saved, false);
  table.begin({ tag: "action", actorId: C, action: "ready" });
  const declaration = table.hole("readyDeclaration");
  const attack = declaration.responseChoices.find(({ kind }) => kind === "attack");
  if (attack === undefined) throw new Error("Expected a Ready attack.");
  table.answer(readyDeclarationFillForTest(declaration, "B takes damage from A", attack));
  table.endTurn(C);
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", { targetId: B, askTargetFacts: true });
  const target = table.hole("targetChoice");
  table.answer(attackTargetFill(target, A, B, undefined, damageFacts(target), movementFeet(5)));
  table.roll(14, 9);
  table.damage([2]);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([30, 25, 0]);
  if (!reportChild) return table;
  expect(table.acts()).toContainEqual(expect.objectContaining({
    subject: expect.objectContaining({
      tag: "runtimeCommand", actorId: B, command: "reportReadyTrigger", readiedActorId: C,
    }),
  }));
  table.trigger(B, C);
  expect(table.window().choices).toContainEqual(expect.objectContaining({
    subject: expect.objectContaining({ command: "releaseReadiedAttack", reactorId: C }),
  }));
  return table;
}

test.each([false, true])("native later Ready child returns to Slow but retains the parent Ready (saved=%s)", (saved) => {
  const table = laterReady(saved);
  table.take(C, "releaseReadiedAttack", { targetId: A });
  table.roll(14, 9);
  table.damage([4]);
  expect(table.window().decisionHole.trigger).toBe("afterDamage");
  expect([table.hp(A), table.hp(B), slotsSpent(table, B)]).toEqual([23, 25, 0]);
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  table.damage([5, 6]);
  expect([table.asks(), table.hp(A), table.hp(B), table.hp(C), slotsSpent(table, B)])
    .toEqual(["triggeredUseDecision", 12, 25, 30, 1]);
  const slow = table.hole("triggeredUseDecision");
  expect(slow.label).toBe("Use Slow");
  table.answer(triggeredUseDecisionFill(slow, "use"));
  expect(table.asks()).toBe("nothing");
  expect(table.creature(B).activeEffects.filter((effect) =>
    effect.kind === "speedModifier" && effect.sourceCombatantId === A)).toHaveLength(1);
  // Characterize the observed cleanup defect; this is not the frozen lawful result.
  expect(table.state().readiedResponses.has(A)).toBe(true);
  expect(table.state().readiedResponses.has(C)).toBe(false);
  for (const id of [A, B, C]) expect(table.creature(id).reactionAvailable).toBe(false);
  table.endTurn(B);
});

test.each([false, true])("selected later Ready child exposes admission limit (saved=%s)", (saved) => {
  const latest = selected();
  const bindings: core.CoreWaitBinding[] = [];
  const readControl = core.coreControl;
  vi.spyOn(core, "coreControl").mockImplementation((result) => {
    const control = readControl(result);
    if (control?.kind === "boundCorePause") bindings.push(control.binding);
    return control;
  });
  const table = laterReady(saved);
  const checkpoint = currentInterruptCheckpoint(table.state());
  if (checkpoint === null) throw new Error("Expected the offered later Ready checkpoint.");
  const call = bindings.findLast((binding) => binding.window === "call");
  if (call === undefined) throw new Error("Expected the original Core call binding.");
  expect(interruptCheckpointIdentity(checkpoint)).not.toBe(call.nativeCheckpoint);
  const before = table.state();
  expect(() => table.take(C, "releaseReadiedAttack", { targetId: A }))
    .toThrow(/foreignTransaction/);
  expect(latest()).toMatchObject({ tag: "defect", issue: { tag: "foreignTransaction" },
    resolution: { message: expect.stringContaining("outside the waiting Core call") } });
  expect(table.state()).toBe(before);
  expect(table.creature(C).reactionAvailable).toBe(true);
  expect(table.state().readiedResponses.has(C)).toBe(true);
  console.info({ saved, originalNative: call.nativeCheckpoint,
    laterOffered: interruptCheckpointIdentity(checkpoint), refused: latest()?.tag });
});


test.each([false, true])("native without the later child also retains the parent Ready (saved=%s)", (saved) => {
  const table = laterReady(saved, false);
  table.take(B, "castTriggeredReactionSpell");
  table.save(A);
  table.damage([5, 6]);
  expect(table.hole("triggeredUseDecision").label).toBe("Use Slow");
  table.answer(triggeredUseDecisionFill(table.hole("triggeredUseDecision"), "use"));
  expect([table.asks(), table.hp(A), table.hp(B), slotsSpent(table, B)])
    .toEqual(["nothing", 19, 25, 1]);
  expect(table.state().readiedResponses.has(A)).toBe(true);
  expect(table.state().readiedResponses.has(C)).toBe(true);
  expect(table.creature(C).reactionAvailable).toBe(true);
  table.endTurn(B);
});
