// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.failed-saving-throw-reaction-reroll
// RAW: .references/srd-5.2.1/classes.md:914-916, Level 7: Countercharm.
import { combatantId } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { bardCreationAtLevel } from "../../character-creation-runtime/src/bard-feature-sdk.test-support.ts";
import { CLASS_PREPARED_SPELL_CHOICE_KEY } from "../../character-creation-runtime/src/phase1-manifest.ts";
import {
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
} from "../../character-creation-runtime/src/index.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import {
  attacksFrom,
  castsAt,
  noting,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Battle,
  type Json,
  SURFACES,
  Table,
  casts,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";

const WIZARD = "wizard";
const BARD = "bard";
const FIGHTER = "fighter";
const SKELETON = "skeleton";
const SECOND_WIZARD = "second-wizard";
const SORCERER = "sorcerer";
const CURSER = "curser";
const REACTION_REROLL = "failed_saving_throw_reaction_reroll";

/** A Wizard 5 with Charm Person and Shield, or the spells named. */
const wizardAt = (
  id: string,
  initiative: number,
  spells: readonly string[] = ["charm_person", "shield"],
) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: levelFiveWizardBuild({
      preparedSpells: spells.map((spell) => unitId(spell)),
    }),
    initiative,
  });

/** A Sorcerer 3 with Charm Person and Heightened Spell. */
function heighteningSorcerer(initiative: number) {
  const sorcerer = classUnitId(unitId("class_sorcerer"));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:countercharm-sorcerer",
      unitLibrary,
      progression: testProgression(unitLibrary, sorcerer, 3),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(sorcerer, CLASS_PREPARED_SPELL_CHOICE_KEY)]: [
          "charm_person",
          "burning_hands",
          "chromatic_orb",
          "false_life",
          "mage_armor",
          "magic_missile",
        ].map(creationChoiceOptionId),
        [testUnitChoiceSourceKey(
          unitId("sorcerer_metamagic"),
          SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
        )]: ["sorcerer_heightened_spell", "sorcerer_empowered_spell"].map(
          creationChoiceOptionId,
        ),
      },
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Sorcerer.");
  return characterSheet({
    characterIdText: "character:sorcerer",
    combatantId: combatantId(SORCERER),
    build: finalized.build,
    initiative,
    unitLibrary,
  });
}

/**
 * A Wizard 5 with Charm Person and Shield, a Bard 7, a Fighter 5 and a
 * Skeleton, with anyone else who plays.
 */
function countercharmBattle({
  bardInitiative = 15,
  others = [],
}: {
  readonly bardInitiative?: number;
  readonly others?: readonly ReturnType<typeof characterSheet>[];
} = {}): Battle {
  const characters = [
    ...others,
    wizardAt(WIZARD, 20),
    characterSheet({
      characterIdText: "character:bard",
      combatantId: combatantId(BARD),
      build: bardCreationAtLevel(7, unitLibrary).build,
      initiative: bardInitiative,
    }),
    characterSheet({
      characterIdText: "character:fighter",
      combatantId: combatantId(FIGHTER),
      build: legalFighterBuild(5),
      initiative: 12,
    }),
  ];
  return {
    session: battleSessionFromSheets({
      battleIdText: "battle:countercharm-play",
      characters,
      monsters: [
        monsterBattleInput(
          combatantId(SKELETON),
          10,
          srdStatBlock(statBlockId("stat_block_skeleton")),
        ),
      ],
    }),
    sheets: characters.flatMap(({ sheet }) =>
      hasCreationHistory(sheet) ? [sheet] : [],
    ),
  };
}

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

const SpellTargetListHoleSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
  relationshipFactRequest: Schema.optionalKey(
    Schema.Struct({
      kind: Schema.String,
      casterId: Schema.String,
      sourceProcedureRef: Schema.String,
    }),
  ),
});

/** Charm Person's targets, and whether they are hostile to the caster. */
const charms =
  (targetIds: readonly string[], targetIsHostileToCaster = true): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { spellTargetSpatialFactRequest: request, relationshipFactRequest } =
      Schema.decodeUnknownSync(SpellTargetListHoleSchema)(hole);
    return {
      value: { targetIds },
      ...(relationshipFactRequest === undefined
        ? {}
        : {
            relationshipFacts: targetIds.map((targetId) => ({
              kind: relationshipFactRequest.kind,
              casterId: relationshipFactRequest.casterId,
              targetId,
              sourceProcedureRef: relationshipFactRequest.sourceProcedureRef,
              targetIsHostileToCaster,
            })),
          }),
      spatialFacts: targetIds.map((targetId) => ({
        kind: "spellTarget",
        casterId: request.casterId,
        targetId,
        sourceProcedureRef: request.sourceProcedureRef,
      })),
    };
  };

/** Charm Person's one target, which the table says is hostile to the caster. */
const charmsOne = (targetId: string): Answer => charms([targetId]);

const twoD20s = (first: number, second: number) => ({
  tag: "multiple",
  first,
  second,
  rollMode: "advantage",
});

/** The Bard fails Charm Person's save, which has Advantage in a fight. */
const failedSave = {
  targetId: BARD,
  succeeded: false,
  d20TestRoll: twoD20s(3, 2),
};

const offersCountercharm = (hole: Json): boolean =>
  Array.isArray(hole.failedSavingThrowReactionRerolls);

/**
 * The Bard's save: failed at first, and once Countercharm is offered, the
 * reroll that this answer gives.
 */
const savesWith =
  (reroll: Json | undefined): Answer =>
  (hole) => {
    if (hole.kind !== "savingThrowOutcome") return undefined;
    const outcome =
      reroll !== undefined && offersCountercharm(hole)
        ? { ...failedSave, d20TestRerolls: [reroll] }
        : failedSave;
    return { value: { outcomes: [outcome] } };
  };

const countercharm = (d20TestRoll: Json, succeeded: boolean): Json => ({
  kind: "reroll",
  effectKind: REACTION_REROLL,
  reactorId: BARD,
  replacement: { succeeded, d20TestRoll },
});

const declinesCountercharm: Json = {
  kind: "decline",
  effectKind: REACTION_REROLL,
};

const OffersSchema = Schema.Struct({
  failedSavingThrowReactionRerolls: Schema.NonEmptyArray(
    Schema.Struct({ rollerId: Schema.String }),
  ),
});

/**
 * Both creatures fail Charm Person's save, and each one's Countercharm
 * question gets its decision.
 */
function bothFail(decisions: Readonly<Record<string, Json>>): Answer {
  const decided = new Map<string, Json>();
  return (hole) => {
    if (hole.kind !== "savingThrowOutcome") return undefined;
    if (offersCountercharm(hole)) {
      const [{ rollerId }] =
        Schema.decodeUnknownSync(OffersSchema)(
          hole,
        ).failedSavingThrowReactionRerolls;
      const decision = decisions[rollerId];
      if (decision !== undefined) decided.set(rollerId, decision);
    }
    return {
      value: {
        outcomes: Object.keys(decisions).map((targetId) => {
          const decision = decided.get(targetId);
          return {
            ...failedSave,
            targetId,
            ...(decision === undefined ? {} : { d20TestRerolls: [decision] }),
          };
        }),
      },
    };
  };
}

const rolledD20 = (naturalD20: number) => ({ tag: "single", naturalD20 });

const attackRolls =
  (total: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll"
      ? { value: { total, d20TestRoll: rolledD20(total - 4) } }
      : undefined;

type Played = Awaited<ReturnType<Table["act"]>>;

const ConditionsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.Unknown),
            }),
          ),
        }),
      }),
    }),
  }),
});

/** The creature's conditions, as read_battle_state reports them. */
async function conditionsOf(table: Table, id: string): Promise<string> {
  const { refused, text, json } = await table.call("read_battle_state", {});
  if (refused) throw new Error(`read_battle_state: ${text}`);
  const creature = Schema.decodeUnknownSync(ConditionsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  );
  if (creature === undefined) throw new Error(`No ${id} in the battle.`);
  return JSON.stringify(creature.conditions);
}

const hpOf = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.hp;

/** The reason an answer is refused, or "" when it is accepted. */
async function refusal(answered: Promise<Played>): Promise<string> {
  try {
    const { result } = (await answered).operation.result;
    return result?.tag === "invalid" ? (result.message ?? "invalid") : "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** Starts the act through its ready call and leaves its first question open. */
async function opens(
  table: Table,
  match: Parameters<Table["act"]>[0],
): Promise<void> {
  const act = (await table.acts()).find(match);
  const [ready] = act?.readyCalls ?? [];
  if (ready === undefined) throw new Error("The act has no ready call.");
  const opened = await table.played(ready.tool, ready.arguments);
  expect(opened.operation.result.envelope.frontier.kind).toBe("holes");
}

/**
 * What the session says about cancelling the pending action: the selection
 * cancel_battle_action names, or why it can't be cancelled.
 */
async function cancellationOf(
  table: Table,
): Promise<
  | { readonly kind: "available"; readonly expectedSelectionId: string }
  | { readonly kind: "unavailable"; readonly reason: string }
> {
  // A regular host reads it with the battle state, a ChatGPT host with the
  // play session.
  const text = [
    (await table.call("read_play_session", {})).text,
    (await table.call("read_battle_state", {})).text,
  ].join("\n");
  const available = /"expectedSelectionId":"([^"]+)"/u.exec(text)?.[1];
  if (available !== undefined)
    return { kind: "available", expectedSelectionId: available };
  const reason = /"kind":"unavailable","reason":"([A-Za-z]+)"/u.exec(text)?.[1];
  if (reason === undefined) throw new Error(`No cancellation in ${text}`);
  return { kind: "unavailable", reason };
}

const ReactionSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              reactionAvailable: Schema.Boolean,
            }),
          ),
        }),
      }),
    }),
  }),
});

async function reactionOf(
  table: Table,
  id: string,
): Promise<boolean | undefined> {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(ReactionSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.reactionAvailable;
}

/** The creature whose turn it is readies the spell for a failed save. */
async function readiesForFailedSave(
  table: Table,
  spell: string,
): Promise<void> {
  await table.act(
    ({ label, summary }) =>
      summary.includes(spell) && /failed save/iu.test(`${label} ${summary}`),
    [],
  );
  await table.endTurn();
}

/** Charm Person with a level 2 slot, which lets it charm two creatures. */
function castsAtLevelTwo(): Parameters<Table["act"]>[0] {
  let seen = 0;
  return (act) => act.summary.startsWith("Use Charm Person") && ++seen === 2;
}

/** The responder lets the Reaction window pass, as this surface does. */
async function declinesReaction(
  table: Table,
  surface: (typeof SURFACES)[number],
  offered: Played,
  responderId: string,
  answers: Parameters<Table["settle"]>[1] = [],
): Promise<Played> {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  if (decisionHole === undefined) throw new Error("No Reaction is offered.");
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: { kind: "decline", responderId },
  };
  const ready = offered.chatGptBattleOperations?.readyCalls?.find(
    ({ tool }) => tool === "decline_reaction",
  );
  if (surface === "chatgpt") {
    if (ready === undefined) throw new Error("decline_reaction isn't ready.");
    expect(ready.arguments).toEqual({ fill });
    return table.settle(
      await table.played(ready.tool, ready.arguments),
      answers,
    );
  }
  return table.settle(await table.answer(replaySubject, fill), answers);
}

describe.each(SURFACES)("Countercharm on the %s surface", (surface) => {
  it("rerolls the Bard's failed save against Charm Person, through Shield, until the battle ends", async () => {
    await Table.play(surface, countercharmBattle(), async (table) => {
      // The Bard fails the save, and the save is asked again with Countercharm.
      const questions: Json[] = [];
      await expect(
        table.act(casts("Charm Person"), [
          noting(questions),
          charmsOne(BARD),
          savesWith(countercharm(rolledD20(18), true)),
        ]),
      ).rejects.toThrow(
        "A failed saving throw Reaction reroll's new roll must have the mode the hole states",
      );
      const reasked = questions.filter(
        (hole) =>
          hole.kind === "savingThrowOutcome" && offersCountercharm(hole),
      );
      expect(reasked.at(-1)?.failedSavingThrowReactionRerolls).toEqual([
        expect.objectContaining({
          effectKind: REACTION_REROLL,
          reactorId: BARD,
          rollerId: BARD,
          rangeFeet: 30,
          reactorWithinRangeFact: "notRequired",
          newRollMode: "advantage",
        }),
      ]);
      const save = reasked.at(-1);
      if (save === undefined) throw new Error("Countercharm wasn't offered.");

      // The new roll with Advantage succeeds: the Bard isn't Charmed, and its
      // Reaction is spent.
      const rerolled = await table.settle(
        await table.answer(undefined, {
          kind: "savingThrowOutcome",
          holeId: save.holeId,
          value: {
            outcomes: [
              {
                ...failedSave,
                d20TestRerolls: [countercharm(twoD20s(17, 9), true)],
              },
            ],
          },
        }),
        [],
      );
      expect(rerolled.operation.result.result?.tag).toBe("resolved");
      expect(reactionIsAvailable(rerolled, BARD)).toBe(false);
      expect(await conditionsOf(table, BARD)).not.toContain("charmed");
      await table.endTurn();
      await table.endTurn();
      await table.endTurn();

      // The Skeleton's 14 hits the Wizard; with Shield it misses.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Shortsword"),
        [attacksFrom(WIZARD, 5), attackRolls(14)],
      );
      expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
      // The Bard has its Reaction again since its turn, and lets the hit be.
      const declined = await declinesReaction(table, surface, shielded, BARD);
      expect(declined.operation.result.result?.tag).toBe("resolved");
      expect(hpOf(declined, WIZARD)).toBe(hpOf(hit, WIZARD));
      await table.goesOn();
    });
  });

  it("leaves the Bard Charmed when the Bard declines Countercharm", async () => {
    await Table.play(surface, countercharmBattle(), async (table) => {
      const questions: Json[] = [];
      const declined = await table.act(casts("Charm Person"), [
        noting(questions),
        charmsOne(BARD),
        savesWith(declinesCountercharm),
      ]);
      expect(questions.some(offersCountercharm)).toBe(true);
      expect(declined.operation.result.result?.tag).toBe("resolved");
      expect(reactionIsAvailable(declined, BARD)).toBe(true);
      expect(await conditionsOf(table, BARD)).toContain("charmed");
      await table.goesOn();
    });
  });

  it("keeps the Bard's decline when the Bard spends the Reaction on a readied spell after it", async () => {
    await Table.play(
      surface,
      countercharmBattle({ bardInitiative: 25 }),
      async (table) => {
        await readiesForFailedSave(table, "Dissonant Whispers");
        const offered = await table.act(casts("Charm Person"), [
          charmsOne(BARD),
          savesWith(declinesCountercharm),
        ]);
        const released = await table.react(offered, "releaseReadiedSpell", [
          castsAt(SKELETON),
          (hole) =>
            hole.kind === "savingThrowOutcome"
              ? {
                  value: {
                    outcomes: [
                      {
                        targetId: SKELETON,
                        succeeded: true,
                        d20TestRoll: rolledD20(18),
                      },
                    ],
                  },
                }
              : undefined,
          rollsSpellDamage(1, 1, 1),
        ]);
        expect(released.operation.result.result?.tag).toBe("resolved");
        expect(reactionIsAvailable(released, BARD)).toBe(false);
        expect(await conditionsOf(table, BARD)).toContain("charmed");
        await table.goesOn();
      },
    );
  });

  it("keeps the Bard's decline for itself when its Reaction rerolls the Fighter's save", async () => {
    await Table.play(
      surface,
      countercharmBattle({ others: [wizardAt(SECOND_WIZARD, 25)] }),
      async (table) => {
        await readiesForFailedSave(table, "Ray of Frost");
        const offered = await table.act(castsAtLevelTwo(), [
          charms([BARD, FIGHTER]),
          bothFail({
            [BARD]: declinesCountercharm,
            [FIGHTER]: {
              ...countercharm(twoD20s(4, 2), false),
              reactorWithinRange: true,
            },
          }),
        ]);
        expect(offeredCommands(offered)).toContain("releaseReadiedSpell");
        const passed = await declinesReaction(
          table,
          surface,
          offered,
          SECOND_WIZARD,
        );
        expect(passed.operation.result.result?.tag).toBe("resolved");
        expect(reactionIsAvailable(passed, BARD)).toBe(false);
        expect(await conditionsOf(table, BARD)).toContain("charmed");
        expect(await conditionsOf(table, FIGHTER)).toContain("charmed");
        await table.goesOn();
      },
    );
  });

  // Bestow Curse gives the Fighter Disadvantage on Wisdom saves while its
  // caster concentrates, so Countercharm's new roll is one d20.
  it("keeps the new roll when the save's Disadvantage ends in the Reaction window", async () => {
    await Table.play(
      surface,
      countercharmBattle({
        others: [
          wizardAt(CURSER, 26, ["bestow_curse"]),
          wizardAt(SECOND_WIZARD, 25),
        ],
      }),
      async (table) => {
        await table.act(casts("Bestow Curse"), [
          castsAt(FIGHTER),
          (hole) =>
            hole.kind === "savingThrowOutcome"
              ? {
                  value: {
                    outcomes: [
                      {
                        targetId: FIGHTER,
                        succeeded: false,
                        d20TestRoll: rolledD20(3),
                      },
                    ],
                  },
                }
              : undefined,
          (hole) =>
            hole.kind === "spellCurseChoice"
              ? { value: { kind: "abilityDisadvantage", ability: "wis" } }
              : undefined,
        ]);
        await table.endTurn();
        await readiesForFailedSave(table, "Ray of Frost");
        const fails = {
          targetId: FIGHTER,
          succeeded: false,
          d20TestRoll: { ...twoD20s(3, 2), rollMode: "disadvantage" },
        };
        const reroll = {
          ...countercharm(rolledD20(4), false),
          reactorWithinRange: true,
        };
        const offered = await table.act(casts("Charm Person"), [
          charms([FIGHTER], false),
          (hole) =>
            hole.kind === "savingThrowOutcome"
              ? {
                  value: {
                    outcomes: [
                      offersCountercharm(hole)
                        ? { ...fails, d20TestRerolls: [reroll] }
                        : fails,
                    ],
                  },
                }
              : undefined,
        ]);
        const hit = await table.react(offered, "releaseReadiedSpell", [
          castsAt(CURSER, undefined, { distanceFeet: 30 }),
          attackRolls(19),
        ]);
        // The second Wizard's released Ray hits, which offers its target Shield.
        expect(hit.operation.result.envelope.frontier.decisionHole).toEqual(
          expect.objectContaining({
            trigger: "attackHit",
            eligibleResponders: [CURSER],
          }),
        );
        expect(reactionIsAvailable(hit, SECOND_WIZARD)).toBe(false);
        expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
        const released = await declinesReaction(table, surface, hit, CURSER, [
          (hole) =>
            hole.kind === "rolledDice"
              ? { value: [{ results: [8, 8] }] }
              : undefined,
          (hole) =>
            hole.kind === "concentrationSavingThrow"
              ? { value: { succeeded: false, d20TestRoll: rolledD20(2) } }
              : undefined,
        ]);
        expect(released.operation.result.result?.tag).toBe("resolved");
        expect(reactionIsAvailable(released, BARD)).toBe(false);
        expect(await conditionsOf(table, FIGHTER)).toContain("charmed");
        await table.goesOn();
      },
    );
  });

  // playing-the-game.md:409: a roll with both Advantage and Disadvantage has
  // neither, "and you roll one d20."
  it("rerolls a save with Disadvantage on one d20", async () => {
    await Table.play(
      surface,
      countercharmBattle({ others: [heighteningSorcerer(25)] }),
      async (table) => {
        const fails = {
          targetId: FIGHTER,
          succeeded: false,
          d20TestRoll: { ...twoD20s(3, 2), rollMode: "disadvantage" },
        };
        const reroll = {
          ...countercharm(rolledD20(17), true),
          reactorWithinRange: true,
        };
        const rerolled = await table.act(
          ({ label }) => label === "Charm Person — Heightened Spell",
          [
            charms([FIGHTER], false),
            (hole) =>
              hole.kind === "targetChoice" ? { value: FIGHTER } : undefined,
            (hole) =>
              hole.kind === "savingThrowOutcome"
                ? {
                    value: {
                      outcomes: [
                        offersCountercharm(hole)
                          ? { ...fails, d20TestRerolls: [reroll] }
                          : fails,
                      ],
                    },
                  }
                : undefined,
          ],
        );
        expect(rerolled.operation.result.result?.tag).toBe("resolved");
        expect(reactionIsAvailable(rerolled, BARD)).toBe(false);
        expect(await conditionsOf(table, FIGHTER)).not.toContain("charmed");
        await table.goesOn();
      },
    );
  });

  // classes.md:916: "If you or a creature within 30 feet of you fails a
  // saving throw ..., you can take a Reaction to cause the save to be rerolled,
  // and the new roll has Advantage."
  it("refuses each wrong answer to the Fighter's Countercharm question, and the battle still ends", async () => {
    await Table.play(surface, countercharmBattle(), async (table) => {
      const fighterFails = {
        targetId: FIGHTER,
        succeeded: false,
        d20TestRoll: twoD20s(3, 2),
      };
      // On the ChatGPT surface, Charm Person's first question can be
      // cancelled, and the spell cast again. A regular host has nothing
      // pending before its first answer.
      if (surface === "chatgpt") {
        await opens(table, casts("Charm Person"));
        const pending = await cancellationOf(table);
        if (pending.kind !== "available") throw new Error(pending.reason);
        const cancelled = await table.call("cancel_battle_action", {
          expectedSelectionId: pending.expectedSelectionId,
        });
        expect(cancelled.refused).toBe(false);
        expect(cancelled.text).toContain("battleActionCancelled");
      }

      const questions: Json[] = [];
      await expect(
        table.act(casts("Charm Person"), [
          noting(questions),
          charmsOne(FIGHTER),
          (hole) =>
            hole.kind === "savingThrowOutcome" && !offersCountercharm(hole)
              ? { value: { outcomes: [fighterFails] } }
              : undefined,
        ]),
      ).rejects.toThrow("Nobody answers");
      const save = questions.find(
        (hole) =>
          hole.kind === "savingThrowOutcome" && offersCountercharm(hole),
      );
      if (save === undefined) throw new Error("Countercharm wasn't offered.");
      expect(save.failedSavingThrowReactionRerolls).toEqual([
        expect.objectContaining({
          reactorId: BARD,
          rollerId: FIGHTER,
          reactorWithinRangeFact: "required",
        }),
      ]);
      const answer = (outcome: Json) =>
        refusal(
          table.answer(undefined, {
            kind: "savingThrowOutcome",
            holeId: save.holeId,
            value: { outcomes: [outcome] },
          }),
        );
      const reroll: Json = {
        ...countercharm(twoD20s(17, 9), true),
        reactorWithinRange: true,
      };
      const { reactorWithinRange: _range, ...withoutRange } = reroll;
      // The Fighter's save needs the table's word that it is within 30 feet.
      expect(
        await answer({ ...fighterFails, d20TestRerolls: [withoutRange] }),
      ).toContain("must state that the roller is within its range");
      expect(
        await answer({
          ...fighterFails,
          d20TestRerolls: [
            {
              ...reroll,
              replacement: { succeeded: true, d20TestRoll: rolledD20(17) },
            },
          ],
        }),
      ).toContain("new roll must have the mode the hole states");
      expect(
        await answer({
          ...fighterFails,
          succeeded: true,
          d20TestRerolls: [reroll],
        }),
      ).toContain("A hole asked again keeps its accepted fill");
      expect(
        await answer({
          ...fighterFails,
          d20TestRerolls: [{ ...reroll, reactorId: WIZARD }],
        }),
      ).toContain("needs a reactor the hole offers it to");
      const { replacement: _replacement, ...withoutRoll } = reroll;
      expect(
        await answer({ ...fighterFails, d20TestRerolls: [withoutRoll] }),
      ).not.toBe("");

      // A save that was rolled stays: the cast can't be cancelled now. The
      // Bard takes Countercharm with the range fact, and the battle ends.
      expect(await cancellationOf(table)).toEqual({
        kind: "unavailable",
        reason: "acceptedOutcome",
      });
      expect(await answer({ ...fighterFails, d20TestRerolls: [reroll] })).toBe(
        "",
      );
      expect(await conditionsOf(table, FIGHTER)).not.toContain("charmed");
      expect(await reactionOf(table, BARD)).toBe(false);
      await table.goesOn();
    });
  });
});
