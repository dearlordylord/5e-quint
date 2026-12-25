import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { battleAmong } from "./attack-roll-after-reaction-battle.test-support.ts";
import { CANCEL_IMPOSSIBLE_ACTION } from "./battle-action-cancellation-guidance.ts";
import {
  bonds,
  casterAndOgre,
  clericWithWardingBond,
  druidAndSatyr,
  SECOND_CASTER,
  says,
  seesTheCasting,
  sorcererAndSatyr,
  standsApart,
  twoSorcerers,
} from "./cancelled-battle-action.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  FIREBALL_AREA,
  failsSave,
  hits,
  misses,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { berserkerAndOgre } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import { volunteering } from "./damage-reaction-prepared-answers.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Battle,
  CASTER,
  type Json,
  OGRE,
  SATYR,
  SURFACES,
  Table,
  casts,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { notTaken, placesForce } from "./nowhere-to-go-battle.test-support.ts";

const AvailableSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  tool: Schema.Literal("cancel_battle_action"),
  arguments: JsonSchema,
  instruction: Schema.Literal(CANCEL_IMPOSSIBLE_ACTION),
});
const ReadSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({ actionCancellation: JsonSchema }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({ cancellation: Schema.optionalKey(JsonSchema) }),
  ),
});

type Match = Parameters<Table["act"]>[0];
const named =
  (label: string): Match =>
  (act) =>
    act.label === label && !act.summary.startsWith("Ready");

/**
 * The attack that drops the weapon first. It comes after the one that changes
 * no weapon and the one that stows it, under the same name.
 */
const droppingFirst = (summary: string) => (): Match =>
  nthOf(3, (act) => act.summary === summary);

/** The first, second, ... of the acts that match, which are named alike. */
function nthOf(nth: number, match: Match): Match {
  let earlier = 0;
  return (act) => match(act) && ++earlier === nth;
}

/**
 * Everything the host can read about the battle, with what can be done in it.
 * The keys of the acts are new after each selection, against delayed calls.
 */
async function stateOf(table: Table): Promise<unknown> {
  const { text } = await table.call("read_battle_state", {});
  return JSON.parse(text.replaceAll(/"act:[0-9a-f]{32}"/gu, '"act"'));
}

const cancellationOf = async (table: Table) => {
  const { operation, chatGptBattleOperations: chatGpt } =
    Schema.decodeUnknownSync(ReadSchema)(await stateOf(table));
  return chatGpt?.cancellation ?? operation.result.actionCancellation;
};

type Open = Awaited<ReturnType<Table["played"]>>;

/** Takes the act and gives these answers, which leave a question open. */
async function leavesOpen(
  table: Table,
  act: Match,
  answers: readonly Answer[],
): Promise<Open> {
  await expect(table.act(act, answers)).rejects.toThrow("Nobody answers");
  return table.played("read_battle_state", {});
}

const offeredCancellation = async (table: Table) =>
  Schema.decodeUnknownSync(AvailableSchema)(await cancellationOf(table));

/** The act is offered to be cancelled, and the battle is as it was before it. */
async function cancels(table: Table, before: unknown) {
  const { tool, arguments: args } = await offeredCancellation(table);
  const { refused, text } = await table.call(tool, args);
  expect(refused, text).toBe(false);
  expect(await stateOf(table)).toEqual(before);
}

type Cancellation = Pick<typeof AvailableSchema.Type, "tool" | "arguments">;
/** The cancellation of the first, second, ... act that was selected. */
const selection = (nth: number): Cancellation => ({
  tool: "cancel_battle_action",
  arguments: { expectedSelectionId: `battle-action-selection:${nth}` },
});
const FIRST_SELECTION = selection(1);

/** The act can't be cancelled any more, and trying changes nothing. */
async function refusesToCancel(
  table: Table,
  { tool, arguments: args }: Cancellation,
  reason: string,
) {
  const before = await stateOf(table);
  const { refused, text } = await table.call(tool, args);
  expect(refused).toBe(true);
  expect(text).toContain(`"reason":"${reason}"`);
  expect(await stateOf(table)).toEqual(before);
}

/** Gives the answer to the first question it fits, and then no more. */
function once(answer: Answer): Answer {
  let given = false;
  return (hole) => {
    const fill = given ? undefined : answer(hole);
    given ||= fill !== undefined;
    return fill;
  };
}

/** Gives these answers, which leave a question of the act open. */
async function goesOnTo(table: Table, open: Open, answers: readonly Answer[]) {
  await expect(table.settle(open, answers)).rejects.toThrow("Nobody answers");
  return table.played("read_battle_state", {});
}

const kindsOf = (open: Open) =>
  open.operation.result.envelope.frontier.holes?.map(({ kind }) => kind);

const spellTargets = (hole: Json, targetId: string, place: Json) => [
  {
    kind: "spellTarget",
    casterId: CASTER,
    targetId,
    sourceProcedureRef: Schema.decodeUnknownSync(
      Schema.Struct({
        spellTargetSpatialFactRequest: Schema.Struct({
          sourceProcedureRef: Schema.String,
        }),
      }),
    )(hole).spellTargetSpatialFactRequest.sourceProcedureRef,
    ...place,
  },
];

const listed =
  (targetId: string, place: Json = {}): Answer =>
  (hole) =>
    hole.kind === "spellTargetList"
      ? {
          value: { targetIds: [targetId] },
          spatialFacts: spellTargets(hole, targetId, place),
        }
      : undefined;

/** The caster of Dispel Magic aims at a magical effect within its range. */
const dispelsEffect: Answer = (hole) => {
  if (hole.kind !== "ongoingSpellTargetChoice") return undefined;
  const { choices, targetSpatialFactRequest } = Schema.decodeUnknownSync(
    Schema.Struct({
      choices: Schema.Array(JsonSchema),
      targetSpatialFactRequest: JsonSchema,
    }),
  )(hole);
  const target = choices.find(({ kind }) => kind === "magicalEffect");
  return {
    value: target,
    spatialFacts: [{ ...targetSpatialFactRequest, target }],
  };
};

/** All darts of Magic Missile at one creature. */
const dartsAt =
  (targetId: string): Answer =>
  (hole) =>
    hole.kind === "spellTargetAllocation"
      ? {
          value: {
            allocations: [{ targetId, count: hole.allocationCount }],
          },
          spatialFacts: spellTargets(hole, targetId, {}),
        }
      : undefined;

/** The creature the Reaction was offered to doesn't take it. */
function declinesReaction(
  surface: (typeof SURFACES)[number],
  table: Table,
  offered: Open,
) {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole?.holeId,
    value: { kind: "decline", responderId: SECOND_CASTER },
  };
  return surface === "chatgpt"
    ? table.played("decline_reaction", { fill })
    : table.answer(replaySubject, fill);
}

const IN_RANGE = { distanceFeet: 30 };
/** The Ogre without the reach fact its question asks for, which would be false. */
const OUT_OF_REACH = says("targetChoice", OGRE, { spatialFacts: [] });
const BEHIND_TOTAL_COVER = { distanceFeet: 30, cover: "total" };

type Play = {
  readonly play: string;
  readonly battle: () => Battle;
  readonly act: () => Match;
  readonly chosen: Answer;
  /** The true facts about the only target, which rule it out. */
  readonly impossible: readonly Answer[];
  /** ChatGPT asks for the target before the choice. */
  readonly targetFirst?: true;
};

const sorcererPlay = (
  spell: string,
  chosen: Answer,
  impossible: readonly Answer[],
): Omit<Play, "play"> => ({
  battle: () => casterAndOgre("class_sorcerer"),
  act: () => named(spell),
  chosen,
  impossible,
});

// .references/srd-5.2.1/spells.md:228: "To target something with a spell, a
// caster must have a clear path to it, so it can't be behind Total Cover." The
// player learns that, or the distance, only from the question about the target,
// after a first choice.
const IMPOSSIBLE: readonly Play[] = [
  {
    play: "Chromatic Orb, Fire, and the only target out of range or behind Total Cover",
    ...sorcererPlay("Chromatic Orb", says("damageTypeChoice", "fire"), [
      castsAt(OGRE, undefined, { distanceFeet: 95 }),
      castsAt(OGRE, undefined, BEHIND_TOTAL_COVER),
    ]),
  },
  {
    play: "Sorcerous Burst, Fire, and the only target out of range or behind Total Cover",
    ...sorcererPlay("Sorcerous Burst", says("damageTypeChoice", "fire"), [
      castsAt(OGRE, undefined, { distanceFeet: 125 }),
      castsAt(OGRE, undefined, BEHIND_TOTAL_COVER),
    ]),
  },
  {
    play: "Blindness/Deafness, Blinded, and the only target behind Total Cover",
    ...sorcererPlay("Blindness/Deafness", says("conditionChoice", "blinded"), [
      volunteering("spellTarget.cover", listed(OGRE, { cover: "total" })),
    ]),
    targetFirst: true,
  },
  {
    play: "Hex, Strength, and the only target behind Total Cover",
    battle: () => casterAndOgre("class_warlock"),
    act: () => named("Hex"),
    chosen: says("abilityChoice", "str"),
    impossible: [
      volunteering(
        "spellTarget.cover",
        castsAt(OGRE, undefined, { cover: "total" }),
      ),
    ],
    targetFirst: true,
  },
  {
    play: "Spiritual Weapon, a place for the force, and nobody within its reach",
    battle: () => casterAndOgre("class_cleric"),
    act: () => named("Spiritual Weapon"),
    chosen: says("spatialMeleeSpellAttackProxyPosition", {
      mode: "cast",
      positionId: "force",
      distanceFromCasterFeet: 60,
    }),
    impossible: [OUT_OF_REACH],
  },
  // .references/srd-5.2.1/rules-glossary.md:239: "You can either equip or
  // unequip one weapon when you make an attack as part of this action."
  ...(
    [
      ["Take the Attack action with Unarmed Strike.", attacksFrom(OGRE, 30)],
      ["Use Unarmed Strike (Grapple).", OUT_OF_REACH],
      ["Use Unarmed Strike (Shove).", OUT_OF_REACH],
    ] as const
  ).map(
    ([attack, impossible]): Play => ({
      play: `${attack} The weapon is dropped first, and nobody is in reach`,
      battle: () => berserkerAndOgre("barbarian"),
      act: droppingFirst(attack),
      chosen: says("weaponDropPosition", { positionId: "at-its-feet" }),
      impossible: [impossible],
    }),
  ),
];

describe.each(SURFACES)("cancelling an act on the %s surface", (surface) => {
  it.each(IMPOSSIBLE)(
    "$play: the act is cancelled, and the turn and the battle end",
    async ({ battle, act, chosen, impossible, targetFirst }) => {
      await Table.play(surface, battle(), async (table) => {
        const before = await stateOf(table);
        const given: Json[] = [];
        const open = await leavesOpen(table, act(), [
          (hole) => {
            const fill = chosen(hole);
            if (fill !== undefined) given.push(fill);
            return fill;
          },
        ]);
        const asksTheTargetFirst =
          surface === "chatgpt" && targetFirst === true;
        expect(given).toHaveLength(asksTheTargetFirst ? 0 : 1);
        for (const answer of impossible) {
          await expect(table.settle(open, [answer])).rejects.toThrow("invalid");
        }
        await cancels(table, before);
        await table.goesOn();
      });
    },
  );

  // .references/srd-5.2.1/spells.md:3490: "you can take a Magic action to move
  // the target, which must remain within the spell's range."
  // .references/srd-5.2.1/spells.md:5882 (Warding Bond): "The spell ends if you
  // drop to 0 Hit Points or if you and the target become separated by more than
  // 60 feet." Within 60 feet the act has no true answer.
  it("the end of a Warding Bond is cancelled when the two are within 60 feet", async () => {
    await Table.play(surface, clericWithWardingBond(), async (table) => {
      await table.act(named("Warding Bond"), [bonds(SECOND_CASTER)]);
      const before = await stateOf(table);
      await expect(
        table.act(casts("End Warding Bond"), [standsApart(60)]),
      ).rejects.toThrow("beyond 60 feet");
      await cancels(table, before);
      await table.act(casts("End Warding Bond"), [standsApart(65)]);
      await table.goesOn();
    });
  });

  it("Levitate's Altitude Control is cancelled when the target is out of range", async () => {
    const battle = casterAndOgre("class_sorcerer");
    await Table.play(surface, battle, async (table) => {
      await table.act(named("Levitate"), [
        castsAt(OGRE),
        failsSave(OGRE),
        says("controlledVerticalSuspensionInitialRise", { distanceFeet: 20 }),
      ]);
      await table.endTurn();
      await table.endTurn();
      const before = await stateOf(table);
      await expect(
        table.act(casts("Altitude Control"), [
          says(
            "controlledVerticalSuspensionAltitudeChange",
            { direction: "down", distanceFeet: 5 },
            { spatialFacts: [] },
          ),
        ]),
      ).rejects.toThrow("invalid");
      await cancels(table, before);
      // Back within range, the caster lowers it.
      const lowered = await table.act(casts("Altitude Control"), [
        (hole) =>
          hole.kind === "controlledVerticalSuspensionAltitudeChange"
            ? {
                value: { direction: "down", distanceFeet: 5 },
                spatialFacts: [hole.targetRangeFactRequest],
              }
            : undefined,
      ]);
      expect(lowered.operation.result.result?.tag).toBe("resolved");
      await table.act(casts("End Concentration"), []);
      await table.goesOn();
    });
  });

  it("Scorching Ray is cancelled until its first attack roll, and not after it or its damage", async () => {
    const battle = casterAndOgre("class_sorcerer");
    await Table.play(surface, battle, async (table) => {
      const before = await stateOf(table);
      await leavesOpen(table, named("Scorching Ray"), [
        castsAt(OGRE, undefined, IN_RANGE),
      ]);
      await cancels(table, before);

      const aimed = await leavesOpen(table, named("Scorching Ray"), [
        castsAt(OGRE, undefined, IN_RANGE),
      ]);
      const cancellation = await offeredCancellation(table);
      const hit = await goesOnTo(table, aimed, [once(hits)]);
      expect(kindsOf(hit)).toContain("rolledDice");
      await refusesToCancel(table, cancellation, "acceptedOutcome");
      const damaged = await goesOnTo(table, hit, [rollsSpellDamage(2, 2)]);
      expect(kindsOf(damaged)).toContain("attackRoll");
      await refusesToCancel(table, cancellation, "acceptedOutcome");
      await table.settle(damaged, [misses]);
      await table.goesOn();
    });
  });

  // .references/srd-5.2.1/spells.md, "Fireball": "Each creature in a 20-foot-radius
  // Sphere centered on that point makes a Dexterity saving throw."
  it("Fireball can't be cancelled after its save", async () => {
    const battle = casterAndOgre("class_sorcerer");
    await Table.play(surface, battle, async (table) => {
      const saved = await leavesOpen(table, named("Fireball"), [
        failsSave(OGRE, {
          ...FIREBALL_AREA,
          originAnchor: { kind: "combatant", combatantId: OGRE },
          affectedTargetIds: [OGRE],
        }),
      ]);
      expect(kindsOf(saved)).toEqual(["rolledDice"]);
      await refusesToCancel(table, FIRST_SELECTION, "acceptedOutcome");
      await table.settle(saved, [rollsSpellDamage(1, 1, 1, 1, 1, 1, 1, 1)]);
      await table.goesOn();
    });
  });

  it("a weapon attack is cancelled until its attack roll, and not after it", async () => {
    const battle = berserkerAndOgre("barbarian");
    await Table.play(surface, battle, async (table) => {
      const before = await stateOf(table);
      const attack = casts("with Longsword");
      await leavesOpen(table, attack, [attacksFrom(OGRE, 5)]);
      await cancels(table, before);

      const aimed = await leavesOpen(table, attack, [attacksFrom(OGRE, 5)]);
      const cancellation = await offeredCancellation(table);
      const hit = await goesOnTo(table, aimed, [declines, hits]);
      expect(kindsOf(hit)).toContain("rolledDice");
      await refusesToCancel(table, cancellation, "acceptedOutcome");
      await table.settle(hit, [rollsTwos]);
      await table.goesOn();
    });
  });

  /** The Cleric defends itself with this act, and the Ogre then attacks it. */
  async function ogreAttacks(
    table: Table,
    defends: Match,
    answers: readonly Answer[],
  ) {
    await table.act(defends, answers);
    await table.endTurn();
    const aimed = await leavesOpen(table, casts("Greatclub"), [
      attacksFrom(CASTER, 5),
    ]);
    return { aimed, attack: selection(3) };
  }

  // .references/srd-5.2.1/spells.md:4709: "any creature who targets the warded
  // creature with an attack roll or a damaging spell must succeed on a Wisdom
  // saving throw or either choose a new target or lose the attack or spell."
  it("an attack on a creature under Sanctuary can't be cancelled to avoid the save", async () => {
    const battle = casterAndOgre("class_cleric");
    await Table.play(surface, battle, async (table) => {
      const { aimed, attack } = await ogreAttacks(table, named("Sanctuary"), [
        listed(CASTER, {}),
      ]);
      expect(kindsOf(aimed)).toEqual(["targetingSaveInterdictionOutcome"]);
      await refusesToCancel(table, attack, "revealedDefense");
      await table.settle(aimed, [
        says("targetingSaveInterdictionOutcome", {
          succeeded: false,
          d20TestRoll: { tag: "single", naturalD20: 2 },
          failedOutcome: { kind: "loseAttackOrSpell" },
        }),
      ]);
      await table.endTurn();
      // A spell of the Cleric's own ends the ward, which a battle can't end with.
      await table.act(named("Guiding Bolt"), [
        castsAt(OGRE, undefined, IN_RANGE),
        misses,
      ]);
      await table.goesOn();
    });
  });

  it("an attack can't be cancelled once its roll is asked with Disadvantage", async () => {
    const battle = casterAndOgre("class_cleric");
    await Table.play(surface, battle, async (table) => {
      const { aimed, attack } = await ogreAttacks(table, named("Dodge"), []);
      expect(aimed.operation.result.envelope.frontier.holes).toMatchObject([
        { kind: "attackRoll", rollMode: "disadvantage" },
      ]);
      await refusesToCancel(table, attack, "revealedDefense");
      await table.settle(aimed, [misses]);
      await table.goesOn();
    });
  });

  // .references/srd-5.2.1/monsters-A-Z.md:14724, "Magic Resistance": "The satyr
  // has Advantage on saving throws against spells and other magical effects."
  it("a spell can't be cancelled once its target's save is asked", async () => {
    await Table.play(surface, sorcererAndSatyr(), async (table) => {
      const saving = await leavesOpen(table, named("Blindness/Deafness"), [
        says("conditionChoice", "blinded"),
        listed(SATYR),
      ]);
      expect(saving.operation.result.envelope.frontier.holes).toMatchObject([
        {
          kind: "savingThrowOutcome",
          targetRollModes: [{ targetId: SATYR, rollMode: "advantage" }],
        },
      ]);
      await refusesToCancel(table, FIRST_SELECTION, "revealedDefense");
      await table.settle(saving, [failsSave(SATYR)]);
      await table.goesOn();
    });
  });

  // .references/srd-5.2.1/spells.md, "Flaming Sphere": "If you move the sphere
  // into a creature's space, that creature makes the save against the sphere".
  it("a ram of Flaming Sphere can't be cancelled once its target's save is asked", async () => {
    await Table.play(surface, druidAndSatyr(), async (table) => {
      await table.act(named("Flaming Sphere"), [
        says("spellAreaChoice", {
          kind: "pointOriginSphereDiameterArea",
          areaId: "sphere",
          originAnchor: { kind: "tableSelectedPoint" },
        }),
      ]);
      // The first ram is aimed at the Druid.
      const saving = await leavesOpen(table, nthOf(2, casts("Ram with")), [
        says("movableZoneRamMovement", { moveFeet: 10 }),
      ]);
      expect(saving.operation.result.envelope.frontier.holes).toMatchObject([
        {
          kind: "savingThrowOutcome",
          targetRollModes: [{ targetId: SATYR, rollMode: "advantage" }],
        },
      ]);
      await refusesToCancel(table, selection(2), "revealedDefense");
      await table.settle(saving, [failsSave(SATYR), rollsSpellDamage(2, 2)]);
      await table.act(casts("End Concentration"), []);
      await table.goesOn();
    });
  });

  // .references/srd-5.2.1/rules-glossary.md, "Unarmed Strike": "The target must
  // succeed on a Strength or Dexterity saving throw".
  it.each([
    ["Grapple", "grappleTargetWithinReach", "grapplerId"],
    ["Shove", "shoveTargetWithinReach", "shoverId"],
  ])(
    "a %s can't be cancelled once its target's save is asked",
    async (option, reach, strikerId) => {
      const kind = `${option.toLowerCase()}Outcome`;
      await Table.play(
        surface,
        berserkerAndOgre("barbarian"),
        async (table) => {
          const saving = await leavesOpen(
            table,
            casts(`Use Unarmed Strike (${option}).`),
            [
              says("targetChoice", OGRE, {
                spatialFacts: [
                  { kind: reach, [strikerId]: BARBARIAN, targetId: OGRE },
                ],
              }),
            ],
          );
          expect(kindsOf(saving)).toEqual([kind]);
          await refusesToCancel(table, FIRST_SELECTION, "revealedDefense");
          await table.settle(saving, [
            says(kind, {
              succeeded: true,
              d20TestRoll: { tag: "single", naturalD20: 15 },
            }),
          ]);
          await table.goesOn();
        },
      );
    },
  );

  // .references/srd-5.2.1/spells.md, "Dispel Magic": "For each ongoing spell of
  // level 4 or higher on the target, make an ability check using your
  // spellcasting ability (DC 10 plus that spell's level)."
  it("Dispel Magic can't be cancelled once its question tells the spell's level", async () => {
    const battle = battleAmong(["cleric", "bard"]);
    await Table.play(surface, battle, async (table) => {
      // With the third of the Spell Slots it can use, one of level 4.
      await table.act(nthOf(3, named("Spiritual Weapon")), [
        placesForce("force"),
        notTaken("targetChoice"),
      ]);
      await table.endTurn();
      const checking = await leavesOpen(table, named("Dispel Magic"), [
        dispelsEffect,
      ]);
      expect(checking.operation.result.envelope.frontier.holes).toMatchObject([
        { kind: "spellcastingAbilityCheck", dc: 14 },
      ]);
      await refusesToCancel(table, selection(3), "revealedDefense");
      const succeeded = await table.settle(checking, [
        ({ kind }) =>
          kind === "spellcastingAbilityCheck"
            ? {
                kind: "abilityCheck",
                value: {
                  total: 20,
                  d20TestRoll: { tag: "single", naturalD20: 12 },
                },
              }
            : undefined,
      ]);
      // The Bard could lower its own check with Cutting Words.
      await table.passes(succeeded, []);
      await table.goesOn();
    });
  });

  // .references/srd-5.2.1/spells.md:4909: a Reaction "which you take when you are
  // hit by an attack roll or targeted by the _Magic Missile_ spell".
  it("an act can't be cancelled once Shield is offered, and after it is declined", async () => {
    await Table.play(surface, twoSorcerers(), async (table) => {
      const offered = await table.act(named("Magic Missile"), [
        dartsAt(SECOND_CASTER),
      ]);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      await refusesToCancel(table, FIRST_SELECTION, "interruptDecision");
      const declined = await declinesReaction(surface, table, offered);
      expect(kindsOf(declined)).toEqual(["rolledDice"]);
      await refusesToCancel(table, FIRST_SELECTION, "checkpointProgress");
      await table.settle(declined, [rollsSpellDamage(2, 2, 2)]);
      await table.goesOn();
    });
  });
});

// ChatGPT lists the question of who sees a cast, but asks it only for Reaction
// spells, so only the regular surface offers Counterspell against these casts.
describe("cancelling an act that Counterspell can answer", () => {
  const orb = named("Chromatic Orb");
  const playSeen = async (
    game: (table: Table, seen: Open, before: unknown) => Promise<void>,
  ) => {
    await Table.play("regular", twoSorcerers(), async (table) => {
      const before = await stateOf(table);
      const seen = await leavesOpen(table, orb, [seesTheCasting]);
      await game(table, seen, before);
      await table.goesOn();
    });
  };

  it("is possible while Counterspell wasn't offered", async () => {
    await playSeen(async (table, seen, before) => {
      const chosen = await goesOnTo(table, seen, [
        says("damageTypeChoice", "fire"),
      ]);
      await expect(
        table.settle(chosen, [
          castsAt(SECOND_CASTER, undefined, { distanceFeet: 95 }),
        ]),
      ).rejects.toThrow("invalid");
      await cancels(table, before);
    });
  });

  /** Goes on until the second Sorcerer may cast Counterspell. */
  async function offersCounterspell(table: Table, seen: Open) {
    const cancellation = await offeredCancellation(table);
    const offered = await table.settle(seen, [
      says("damageTypeChoice", "fire"),
      castsAt(SECOND_CASTER, undefined, IN_RANGE),
    ]);
    expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
    await refusesToCancel(table, cancellation, "interruptDecision");
    return { offered, cancellation };
  }

  it("is refused once Counterspell is offered, and after it is declined", async () => {
    await playSeen(async (table, seen) => {
      const { offered, cancellation } = await offersCounterspell(table, seen);
      const declined = await declinesReaction("regular", table, offered);
      expect(kindsOf(declined)).toEqual(["attackRoll"]);
      await refusesToCancel(table, cancellation, "checkpointProgress");
      await table.settle(declined, [misses]);
    });
  });

  it("is refused while Counterspell is cast, and after it failed", async () => {
    await playSeen(async (table, seen) => {
      const { offered, cancellation } = await offersCounterspell(table, seen);
      const nobodyCounters: Answer = ({ kind }) =>
        kind === "targetSpatialFacts" ? { spatialFacts: [] } : undefined;
      await expect(
        table.react(offered, "castTriggeredReactionSpell", [nobodyCounters]),
      ).rejects.toThrow("Nobody answers");
      await refusesToCancel(table, cancellation, "nestedProcedure");
      const saving = await table.played("read_battle_state", {});
      const saved = await goesOnTo(table, saving, [
        says("savingThrowOutcome", {
          outcomes: [
            {
              targetId: CASTER,
              succeeded: true,
              d20TestRoll: { tag: "single", naturalD20: 18 },
            },
          ],
        }),
      ]);
      expect(kindsOf(saved)).toEqual(["attackRoll"]);
      await refusesToCancel(table, cancellation, "checkpointProgress");
      await table.settle(saved, [misses]);
    });
  });
});

// ChatGPT selects a flight before its first question is answered. The regular
// surface sends both together, so nothing is left to cancel.
// .references/srd-5.2.1/spells.md, "Command": "Flee. The target spends its turn
// moving away from you by the fastest available means."
it("the flight that Command compels can't be cancelled on the chatgpt surface", async () => {
  const battle = casterAndOgre("class_cleric");
  await Table.play("chatgpt", battle, async (table) => {
    await table.act(named("Command"), [
      says("compelledBehaviorOptionChoice", "flee"),
      listed(OGRE),
      failsSave(OGRE),
    ]);
    await table.endTurn();
    const fleeing = await leavesOpen(table, casts("Flee"), []);
    expect(kindsOf(fleeing)).toEqual(["movement"]);
    await refusesToCancel(table, selection(3), "runtimeProcedure");
    await table.settle(fleeing, [() => ({ kind: "notTaken" })]);
    await table.goesOn();
  });
});
