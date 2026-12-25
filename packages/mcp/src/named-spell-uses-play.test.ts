// SRD 5.2.1 classes.md, Paladin's Smite: "You always have the Divine Smite spell
// prepared. In addition, you can cast it without expending a spell slot, but you
// must finish a Long Rest before you can do so again in this way." So one hit of
// a Paladin 5 offers Divine Smite three times: free, and with a slot of level 1
// or 2. A Ranger 5's hit offers Ensnaring Strike with each of those slots.
import { describe, expect, it } from "vitest";
import { attacks } from "./attack-facts-answers.test-support.ts";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  declines,
  hits,
  keepsListedOrder,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";

const HERO = "hero";
const PALADIN = {
  name: "paladin",
  classPath: Array.from({ length: 5 }, () => "class_paladin") as [
    string,
    ...string[],
  ],
  abilityScores: { str: 15, dex: 10, con: 13, int: 8, wis: 12, cha: 14 },
  options: [
    "background_soldier",
    "species_orc",
    "two_and_one:str:con",
    "searing_smite",
  ],
} as const satisfies CharacterWishes;
const RANGER = {
  name: "ranger",
  classPath: Array.from({ length: 5 }, () => "class_ranger") as [
    string,
    ...string[],
  ],
  abilityScores: { str: 10, dex: 15, con: 13, int: 8, wis: 14, cha: 12 },
  options: [
    "background_soldier",
    "species_orc",
    "two_and_one:dex:con",
    "subclass_ranger_hunter",
    "colossus_slayer",
    "ensnaring_strike",
  ],
} as const satisfies CharacterWishes;

async function startsBattle(table: Table, wishes: CharacterWishes) {
  await table.played("start_battle", {
    battleId: `battle:named-spell-uses-${wishes.name}`,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: await createsCharacter(table, wishes),
        combatantId: HERO,
        initiative: 20,
      },
      {
        kind: "statBlock",
        ammunitionStocks: [],
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
}

const swings = ({ summary }: { readonly summary: string }) =>
  /^Take the Attack action with (Javelin|Longsword)\.$/.test(summary);

/** The labels of the uses the hit asks about, each question's once. */
const usesIn = (questions: readonly Json[]) =>
  [
    ...new Map(
      questions
        .filter(({ kind }) => kind === "triggeredUseDecision")
        .map(({ holeId, label }) => [holeId, label]),
    ).values(),
  ].sort();

describe.each(SURFACES)("a hit's spells on the %s surface", (surface) => {
  it.each([
    [
      PALADIN,
      [
        "Use Divine Smite (Free casting, no Spell Slot) with this hit's damage roll",
        "Use Divine Smite (Level 1 Spell Slot) with this hit's damage roll",
        "Use Divine Smite (Level 2 Spell Slot) with this hit's damage roll",
        "Use Savage Attacker with this hit's damage roll",
        "Use Searing Smite (Level 1 Spell Slot) with this hit's damage roll",
        "Use Searing Smite (Level 2 Spell Slot) with this hit's damage roll",
      ],
      [],
    ],
    [
      RANGER,
      [
        "Cast Ensnaring Strike (Level 1 Spell Slot) on the creature this hit struck",
        "Cast Ensnaring Strike (Level 2 Spell Slot) on the creature this hit struck",
        "Use Savage Attacker with this hit's damage roll",
      ],
      [
        "Cast Ensnaring Strike (Level 1 Spell Slot) on the creature this hit struck",
        "Cast Ensnaring Strike (Level 2 Spell Slot) on the creature this hit struck",
        "The attack's damage",
      ],
    ],
  ] as const)(
    "$name names each spell and its slot",
    { timeout: 300_000 },
    async (wishes, uses, ordered) => {
      await Table.open(surface, async (table) => {
        await startsBattle(table, wishes);
        const questions: Json[] = [];
        const answers: readonly Answer[] = [
          noting(questions),
          attacks(OGRE, {}),
          hits,
          ifAsked(keepsListedOrder),
          declines,
          rollsTwos,
        ];
        await table.act(swings, answers);
        expect(usesIn(questions)).toEqual(uses);
        const orders = questions.flatMap(({ effects }) =>
          Array.isArray(effects) ? effects : [],
        );
        expect(orders.map(({ label }: Json) => label)).toEqual(ordered);
        await table.goesOn();
      });
    },
  );
});
