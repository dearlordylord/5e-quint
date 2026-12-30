// The casters and checks of the plays where a creature under the Resistance
// cantrip takes damage (spells.md:4632).
import { combatantId } from "@dnd/battle-runtime";
import { expect } from "vitest";
import { characterSheet } from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  type SECOND_CASTER,
  casterSheet,
} from "./cancelled-battle-action.test-support.ts";
import { CASTER, type Table } from "./damage-reaction-table.test-support.ts";
import {
  RESISTANCE_DIE,
  WRONG_D4,
  cannotCancel,
  openQuestion,
  refusals,
} from "./lowering-dice-play.test-support.ts";

export const CLERIC = "cleric";

/** A Cleric 8 who knows the Resistance cantrip. */
export const cleric = (initiative: number) =>
  characterSheet({
    characterIdText: `character:${CLERIC}`,
    combatantId: combatantId(CLERIC),
    build: createClassLevelPathBuild(clericLevelPathScenario, unitLibrary, 8),
    initiative,
    unitLibrary,
  });

/** A Sorcerer 5 with Fire Bolt, Chromatic Orb and Ice Knife, and no Counterspell. */
export const sorcerer = (
  initiative: number,
  id: typeof CASTER | typeof SECOND_CASTER = CASTER,
) =>
  casterSheet("class_sorcerer", id, initiative, [
    "chromatic_orb",
    "scorching_ray",
    "blindness_deafness",
    "levitate",
    "ice_knife",
    "magic_missile",
    "shield",
    "fireball",
    "misty_step",
  ]);

/**
 * The die is asked, wrong ones are refused, the act can't be cancelled, and
 * the question survives a reopen.
 */
export async function asksForTheDie(
  table: Table,
  label: string,
  cancel: Parameters<typeof cannotCancel>[1],
) {
  expect(label).toBe(RESISTANCE_DIE);
  expect(await refusals(table, WRONG_D4)).toEqual([
    "filled die roll 5 is outside d4",
    "filled dice count does not match current phase",
  ]);
  await cannotCancel(table, cancel);
  await table.reopen();
  expect((await openQuestion(table)).label).toBe(RESISTANCE_DIE);
}
