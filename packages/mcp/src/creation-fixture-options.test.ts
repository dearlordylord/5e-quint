import { expect, test } from "vitest";
import { ordinaryFixtureChoiceOptions } from "../test-support/creation-fixture-options.ts";

const purchase = "cc:unit-source:u:13:class_fighter:c:equipment_purchase";
test("ordinary fallback retains the previous offered gear order without buying a newly offered potion", () => {
  const offered = Object.freeze([
    "potion_of_healing",
    "weapon_dagger",
    "weapon_greatclub",
    "weapon_handaxe",
  ]);
  expect(ordinaryFixtureChoiceOptions(purchase, offered)).toEqual([
    "weapon_dagger",
    "weapon_greatclub",
    "weapon_handaxe",
  ]);
  expect(offered[0]).toBe("potion_of_healing");
});
test("a different choice keeps all offered options, including the same item id", () => {
  const offered = ["potion_of_healing", "weapon_dagger"];
  expect(ordinaryFixtureChoiceOptions("cc:draft:draft.other", offered)).toBe(
    offered,
  );
});
test("an ordinary gear catalog without a potion keeps its exact order", () => {
  expect(
    ordinaryFixtureChoiceOptions(purchase, ["weapon_dagger", "weapon_handaxe"]),
  ).toEqual(["weapon_dagger", "weapon_handaxe"]);
});
test("the fallback never invents an unoffered ordinary purchase", () => {
  expect(ordinaryFixtureChoiceOptions(purchase, ["potion_of_healing"])).toEqual(
    [],
  );
});
