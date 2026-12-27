// SRD 5.2.1 spells.md:3129, Hellish Rebuke: "Reaction, which you take in
// response to taking damage from a creature that you can see within 60 feet of
// yourself". rules-glossary.md:1206, Ready: "When the trigger occurs, you can
// either take your Reaction right after the trigger finishes or ignore the
// trigger." ASSUMPTIONS.md A190: "a spell being released is no longer held".
// The tools make the characters and start a battle with an Ogre. A caster
// readies a spell for an attack hit, and the Ogre's hit on a Warlock sets it
// off. The released spell's damage opens a Reaction window: the Warlock's
// Hellish Rebuke, or a second readied spell that waits for damage. The game is
// saved and opened again at that window, and the battle goes on to its end.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  castsAt,
  failsSave,
  hits,
  inTurn,
  leapsTo,
  reportsAsAsked,
  reportsAsUnseen,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import { dealsDamageOfType } from "./lowering-dice-play.test-support.ts";
import { sendsOneDartAt } from "./magic-missile-split-answers.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const CASTER = "caster";
const WARLOCK = "warlock";
const OGRE = "ogre";
const REBUKE = "castTriggeredReactionSpell";

const COMMON = ["background_soldier", "species_human", "option_b"];

const CLERIC: CharacterWishes = {
  name: CASTER,
  classPath: ["class_cleric"],
  abilityScores: { str: 8, dex: 12, con: 14, int: 10, wis: 15, cha: 13 },
  options: [...COMMON, "two_and_one:wis:con", "sacred_flame"],
};
const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: ["class_sorcerer"],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [
    ...COMMON,
    "two_and_one:cha:con",
    "fire_bolt",
    "acid_splash",
    "chromatic_orb",
    "magic_missile",
  ],
};
const WARLOCK_WISHES: CharacterWishes = {
  name: WARLOCK,
  classPath: ["class_warlock"],
  abilityScores: { str: 8, dex: 13, con: 14, int: 10, wis: 12, cha: 15 },
  options: [...COMMON, "two_and_one:cha:con", "hellish_rebuke"],
};

const SECOND_WARLOCK: CharacterWishes = {
  ...WARLOCK_WISHES,
  name: "second-warlock",
};

const WIZARD: CharacterWishes = {
  name: "wizard",
  classPath: ["class_wizard"],
  abilityScores: { str: 8, dex: 13, con: 14, int: 15, wis: 12, cha: 10 },
  options: [...COMMON, "two_and_one:int:con", "ray_of_frost"],
};

type Member = { readonly wishes: CharacterWishes; readonly initiative: number };

/** The tools make the characters, and the battle starts with them and an Ogre. */
async function startsBattle(table: Table, members: readonly Member[]) {
  const characters = [];
  for (const { wishes, initiative } of members)
    characters.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes),
      combatantId: wishes.name,
      initiative,
      ammunitionStocks: [],
    });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:released-spell-rebuke",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...characters,
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 15,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

/** The Warlock is near the caster, and sees it. */
const atWarlock = castsAt(WARLOCK, reportsAsAsked, { distanceFeet: 10 });

/** Who may answer the open Reaction window. */
const eligibleIn = (played: Played) =>
  played.operation.result.envelope.frontier.decisionHole?.eligibleResponders;

/** The first creature's dart and the second's two each deal 2 damage. */
const rollsDartDamage: Answer = (hole) =>
  rollsSpellDamage()(hole) && {
    value: [{ results: [1] }, { results: [1, 1] }],
  };

const DiceSchema = Schema.Struct({
  damageDice: Schema.Struct({
    groups: Schema.Array(Schema.Struct({ dice: Schema.Number })),
  }),
});

/** The Ogre's damage dice all come up 1, so the Warlock stays up. */
const rollsOnes: Answer = (hole) =>
  hole.kind === "rolledDice" && hole.damageDice !== undefined
    ? {
        value: Schema.decodeUnknownSync(DiceSchema)(hole).damageDice.groups.map(
          ({ dice }) => ({ results: Array<number>(dice).fill(1) }),
        ),
      }
    : undefined;

type Spell = {
  readonly name: string;
  readonly caster: CharacterWishes;
  readonly release: readonly Answer[];
  readonly afterReaction?: readonly Answer[];
};

const SPELLS: readonly Spell[] = [
  {
    name: "Sacred Flame",
    caster: CLERIC,
    release: [atWarlock, failsSave(WARLOCK), rollsSpellDamage(2)],
  },
  {
    name: "Chromatic Orb",
    caster: SORCERER,
    release: [
      atWarlock,
      hits,
      dealsDamageOfType("fire"),
      rollsSpellDamage(1, 1, 1),
    ],
    afterReaction: [leapsTo(OGRE, 10), hits, rollsSpellDamage(1, 1, 1)],
  },
  {
    name: "Fire Bolt",
    caster: SORCERER,
    release: [atWarlock, hits, rollsSpellDamage(2)],
  },
  {
    name: "Magic Missile",
    caster: SORCERER,
    release: [sendsOneDartAt(WARLOCK, OGRE, reportsAsAsked), rollsDartDamage],
  },
];

const ConcentrationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              concentrating: Schema.Boolean,
            }),
          ),
        }),
      }),
    }),
  }),
});
/** Whether the creature concentrates, as the table sees it now. */
async function concentrates(table: Table, id: string) {
  const { json } = await table.call("discover_battle_acts", {});
  return Schema.decodeUnknownSync(ConcentrationSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.concentrating;
}

/** The creature readies the spell, concentrates on it, and ends its turn. */
async function readies(table: Table, id: string, act: string) {
  await table.act(({ summary }) => summary === act, []);
  expect(await concentrates(table, id)).toBe(true);
  await table.endTurn();
}

/** The Ogre's hit on the Warlock sets off the caster's readied spell. */
async function ogreHitReleases(table: Table, release: readonly Answer[]) {
  const hit = await table.act(
    ({ summary }) =>
      summary === "Take the Attack action with Greatclub (roll damage).",
    [attacksFrom(WARLOCK, 5), hits],
  );
  return table.react(hit, "releaseReadiedSpell", release);
}

async function releases(table: Table, { name, caster, release }: Spell) {
  await startsBattle(table, [
    { wishes: caster, initiative: 20 },
    { wishes: WARLOCK_WISHES, initiative: 10 },
  ]);
  await readies(table, CASTER, `Ready ${name} for an attack hit.`);
  return ogreHitReleases(table, release);
}

describe.each(SURFACES)(
  "a released readied spell on the %s surface",
  (surface) => {
    it.each(
      SPELLS.flatMap((spell) => [
        { ...spell, rebukes: true },
        { ...spell, rebukes: false },
      ]),
    )(
      "$name: Hellish Rebuke is offered after its damage (taken: $rebukes)",
      { timeout: 300_000 },
      async (spell) => {
        await Table.openSaved(surface, async (table) => {
          const offered = await releases(table, spell);
          expect(offeredCommands(offered)).toContain(REBUKE);
          await table.reopen();
          const window = await table.played("read_battle_state", {});
          expect(offeredCommands(window)).toContain(REBUKE);
          const casterHp = Number(hitPointsOf(window, CASTER));
          const warlockHp = Number(hitPointsOf(window, WARLOCK));
          const after = spell.rebukes
            ? await table.react(window, REBUKE, [
                failsSave(CASTER),
                inTurn(rollsSpellDamage(5, 5)),
                ...(spell.afterReaction ?? []),
                rollsOnes,
              ])
            : await table.passesOnce(window, [
                ...(spell.afterReaction ?? []),
                rollsOnes,
              ]);
          // The caster drops from 10 Fire damage; its released spell still finishes.
          expect(Number(hitPointsOf(after, CASTER))).toBe(
            spell.rebukes ? 0 : casterHp,
          );
          expect(Number(hitPointsOf(after, WARLOCK))).toBe(warlockHp - 6);
          if (spell.name === "Chromatic Orb")
            expect(hitPointsOf(after, OGRE)).toBe(68 - 3);
          // The release has ended: the caster holds no spell.
          expect(await concentrates(table, CASTER)).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);

/** Fire Bolt is released at the Warlock, with this answer to its target. */
async function releasesFireBolt(
  table: Table,
  target: Answer,
  ...after: readonly Answer[]
) {
  await startsBattle(table, [
    { wishes: SORCERER, initiative: 20 },
    { wishes: WARLOCK_WISHES, initiative: 10 },
  ]);
  await readies(table, CASTER, "Ready Fire Bolt for an attack hit.");
  return ogreHitReleases(table, [target, hits, rollsSpellDamage(2), ...after]);
}

const RefusedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      details: Schema.Struct({ code: Schema.String }),
    }),
  }),
});

/** The code with which a tool refuses this call. */
async function refusalOf(
  table: Table,
  tool: string,
  args: Json,
): Promise<string> {
  const { refused, json } = await table.call(tool, args);
  expect(refused).toBe(true);
  return Schema.decodeUnknownSync(RefusedSchema)(json).operation.result.details
    .code;
}

const ActsSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    acts: Schema.optional(
      Schema.Array(Schema.Struct({ label: Schema.String })),
    ),
  }),
});

/** The acts that a ChatGPT host is offered now. */
async function actLabels(table: Table): Promise<readonly string[]> {
  const { json } = await table.call("discover_battle_acts", {});
  const { acts = [] } =
    Schema.decodeUnknownSync(ActsSchema)(json).chatGptBattleOperations;
  return acts.map((act) => act.label);
}

/** Why the open act can't be cancelled, as the tools say. */
async function cancellationOf(table: Table): Promise<string | undefined> {
  // A regular host reads it with the battle state, a ChatGPT host with the
  // play session.
  const text = [
    (await table.call("read_play_session", {})).text,
    (await table.call("read_battle_state", {})).text,
  ].join("\n");
  expect(text).not.toContain("expectedSelectionId");
  return /"kind":"unavailable","reason":"([A-Za-z]+)"/u.exec(text)?.[1];
}

describe.each(SURFACES)(
  "a released spell's Reaction window on the %s surface",
  (surface) => {
    it(
      "refuses a wrong answer and every way out, then goes on",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          const offered = await releasesFireBolt(table, atWarlock);
          const { decisionHole } = offered.operation.result.envelope.frontier;
          // The Ogre can't decline the Warlock's Reaction.
          const fill = {
            kind: "interruptDecision",
            holeId: decisionHole?.holeId,
            value: { kind: "decline", responderId: OGRE },
          };
          const wrong =
            surface === "chatgpt"
              ? await table.call("decline_reaction", { fill })
              : await table.tries(fill);
          expect(wrong.text).toContain(
            "Interrupt decision responder is not eligible",
          );
          expect(await cancellationOf(table)).toBe("nestedProcedure");
          expect(await refusalOf(table, "end_battle", {})).toBe(
            "BATTLE_FILLS_PENDING",
          );
          if (surface === "regular")
            expect(await refusalOf(table, "end_turn", { actorId: OGRE })).toBe(
              "BATTLE_FILLS_PENDING",
            );
          else expect(await actLabels(table)).not.toContain("End Turn");
          const window = await table.played("read_battle_state", {});
          expect(offeredCommands(window)).toContain(REBUKE);
          await table.passesOnce(window, [rollsOnes]);
          await table.goesOn();
        });
      },
    );

    // spells.md:3129: "a creature that you can see within 60 feet of yourself".
    it.each([
      {
        how: "from 70 feet away",
        target: castsAt(WARLOCK, undefined, { distanceFeet: 70 }),
      },
      {
        how: "by a caster the Warlock doesn't see",
        target: castsAt(WARLOCK, reportsAsUnseen, { distanceFeet: 10 }),
      },
    ])(
      "offers no Hellish Rebuke to damage $how",
      { timeout: 300_000 },
      async ({ target }) => {
        await Table.openSaved(surface, async (table) => {
          // No window opens: the Ogre's damage is the next question.
          const struck = await releasesFireBolt(table, target, rollsOnes);
          expect(offeredCommands(struck)).not.toContain(REBUKE);
          expect(await concentrates(table, CASTER)).toBe(false);
          await table.goesOn();
        });
      },
    );

    it(
      "asks each Warlock that a dart hit, in turn",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          await startsBattle(table, [
            { wishes: SORCERER, initiative: 20 },
            { wishes: WARLOCK_WISHES, initiative: 10 },
            { wishes: SECOND_WARLOCK, initiative: 9 },
          ]);
          await readies(
            table,
            CASTER,
            "Ready Magic Missile for an attack hit.",
          );
          const first = await ogreHitReleases(table, [
            sendsOneDartAt(WARLOCK, SECOND_WARLOCK.name, reportsAsAsked),
            rollsDartDamage,
          ]);
          expect(eligibleIn(first)).toEqual([WARLOCK]);
          const second = await table.declinesFor(first, WARLOCK);
          expect(eligibleIn(second)).toEqual([SECOND_WARLOCK.name]);
          await table.reopen();
          const window = await table.played("read_battle_state", {});
          expect(offeredCommands(window)).toContain(REBUKE);
          const after = await table.react(window, REBUKE, [
            failsSave(CASTER),
            rollsSpellDamage(5, 5),
            rollsOnes,
          ]);
          expect(Number(hitPointsOf(after, CASTER))).toBe(0);
          expect(await concentrates(table, CASTER)).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);

describe.each(SURFACES)(
  "a released spell's damage on the %s surface",
  (surface) => {
    it(
      "sets off a second readied spell, which goes on",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          await startsBattle(table, [
            { wishes: SORCERER, initiative: 20 },
            { wishes: WIZARD, initiative: 18 },
            { wishes: WARLOCK_WISHES, initiative: 10 },
          ]);
          await readies(table, CASTER, "Ready Acid Splash for an attack hit.");
          await readies(table, WIZARD.name, "Ready Ray of Frost for damage.");
          // Acid Splash's damage to the Ogre sets off the Ray of Frost.
          const offered = await ogreHitReleases(table, [
            failsSave(OGRE, {
              originAnchorId: OGRE,
              affectedTargetIds: [OGRE],
            }),
            rollsSpellDamage(1),
          ]);
          expect(offeredCommands(offered)).toContain("releaseReadiedSpell");
          expect(await concentrates(table, CASTER)).toBe(false);
          await table.reopen();
          const window = await table.played("read_battle_state", {});
          const ogreHp = Number(hitPointsOf(window, OGRE));
          const rayed = await table.react(window, "releaseReadiedSpell", [
            castsAt(OGRE, undefined, { distanceFeet: 10 }),
            hits,
            rollsSpellDamage(1),
            rollsOnes,
          ]);
          expect(Number(hitPointsOf(rayed, OGRE))).toBe(ogreHp - 1);
          expect(await concentrates(table, WIZARD.name)).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);

playsGoOnRecord(import.meta.filename);
