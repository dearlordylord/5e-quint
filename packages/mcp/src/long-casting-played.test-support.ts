// A Wizard 9 that casts a spell over ten turns in a battle with an Ogre, played
// through the tools.
import { expect } from "vitest";
import { createsCaster } from "./created-casters.test-support.ts";
import { attacksFrom, rolls } from "./damage-reaction-answers.test-support.ts";
import {
  casts,
  hitPointsOf,
  OGRE,
  reactionIsAvailable,
  type Table,
} from "./damage-reaction-table.test-support.ts";

export const WIZARD = "wizard";
/** A Wizard 1, who acts after the Ogre. */
export const APPRENTICE = "apprentice";

/** The tools make the Wizard, and the battle starts with it and an Ogre. */
export async function startsWizardBattle(
  table: Table,
  prefers: readonly string[],
  { withApprentice = false } = {},
): Promise<void> {
  await createsCaster(table, "wizard9", {
    name: WIZARD,
    alsoPrefers: [...prefers, "shield"],
  });
  if (withApprentice)
    await createsCaster(table, "wizard", { name: APPRENTICE, alsoPrefers: [] });
  const character = (name: string, initiative: number) => ({
    kind: "characterSession",
    characterId: `character:draft%3A${name}`,
    combatantId: name,
    initiative,
    ammunitionStocks: [],
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:long-casting",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(WIZARD, 20),
      ...(withApprentice ? [character(APPRENTICE, 5)] : []),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

/** The Ogre's blow would hit the Wizard, whose Shield turns it. */
export async function turnsABlow(table: Table): Promise<void> {
  await untilOffered(table, "Greatclub");
  const hit = await table.act(casts("Greatclub"), [
    attacksFrom(WIZARD, 5),
    rolls(15),
  ]);
  const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
  expect(hitPointsOf(shielded, WIZARD)).toBe(hitPointsOf(hit, WIZARD));
  expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
}

/** What the acts of a casting of the spell say, from the first to the last. */
export const longCastingOf = (spell: string) => ({
  turn: (progress: "Start" | "Continue", level: number) =>
    `${progress} casting ${spell} at level ${level} with this turn's Magic action.`,
  finish: `Use ${spell}.`,
});

const summaries = async (table: Table) =>
  (await table.acts()).map(({ summary }) => summary);

/** Creatures end their turns, until the one whose turn it is is offered this. */
export async function untilOffered(table: Table, act: string): Promise<void> {
  do await table.endTurn();
  while (!(await summaries(table)).some((summary) => summary.includes(act)));
}

/**
 * The Magic actions of ten turns, after which the spell can be finished. What
 * `meanwhile` plays comes after the first.
 */
export async function castsForTenTurns(
  table: Table,
  { turn: castingAt, finish }: ReturnType<typeof longCastingOf>,
  level: number,
  meanwhile: (table: Table) => Promise<void> = async () => {},
): Promise<void> {
  await table.act(casts(castingAt("Start", level)), []);
  await meanwhile(table);
  for (let turn = 2; turn <= 10; turn += 1) {
    expect(await summaries(table)).not.toContain(finish);
    await untilOffered(table, castingAt("Continue", level));
    await table.act(casts(castingAt("Continue", level)), []);
  }
}
