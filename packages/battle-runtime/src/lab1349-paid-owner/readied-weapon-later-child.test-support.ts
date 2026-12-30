import { unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { expect } from "vitest";
import {
  admittedWeaponMasteryUnitRef,
  attackTargetFill,
  readyDeclarationFillForTest,
  testLibraryWeaponAttack,
} from "../battle-runtime.test-support.ts";
import {
  A, B, C, battleOf, damageFacts, huntTable, longsword, person, slotsSpent, spells,
} from "../hunt-reactions-table.test-support.ts";


export function laterReady(saved: boolean, reportChild = true) {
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
