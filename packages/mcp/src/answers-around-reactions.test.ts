import { combatantId } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { attackExecutionSelectionForSubjectForTest } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  attackSubject,
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { barbarianLevelPathScenario } from "../../character-creation-runtime/src/barbarian-level-path-scenario.test-support.ts";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import {
  classChoice,
  type ClassLevelPathScenario,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import { monkLevelPathScenario } from "../../character-creation-runtime/src/monk-level-path-scenario.test-support.ts";
import {
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  HUNTERS_PREY_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { rangerLevelPathScenario } from "../../character-creation-runtime/src/ranger-level-path-scenario.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { rogueLevelPathScenario } from "../../character-creation-runtime/src/rogue-level-path-scenario.test-support.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  hits,
  keepsConcentration,
  misses,
  noting,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  type Battle,
  type Json,
  JsonSchema,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  WARLOCK,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";

const ROGUE = "rogue";
const MONK = "monk";
const RANGER = "ranger";
const HUNTED = "hunted";
const BARD = "bard";

type Build = Parameters<typeof characterSheet>[0]["build"];

/** A battle whose creatures act in the order given. */
function battleOf(
  characters: readonly (readonly [id: string, build: Build])[],
  ogres: readonly string[],
): Battle {
  const fixtures = characters.map(([id, build], index) =>
    characterSheet({
      characterIdText: `character:${id}`,
      combatantId: combatantId(id),
      build,
      initiative: 20 - index,
      unitLibrary,
    }),
  );
  return {
    session: battleSessionFromSheets({
      battleIdText: "battle:answers",
      characters: fixtures,
      monsters: ogres.map((id, index) =>
        monsterBattleInput(
          combatantId(id),
          10 - index,
          srdStatBlock(statBlockId("stat_block_ogre")),
        ),
      ),
    }),
    sheets: fixtures.flatMap(({ sheet }) =>
      sheet.build.development === undefined ? [] : [sheet as CharacterSheet],
    ),
  };
}

const levelTen = (scenario: ClassLevelPathScenario) =>
  createClassLevelPathBuild(scenario, unitLibrary, 10);

/** The scenario's character of level 10, with these choices in place of its own. */
function levelTenWith(
  scenario: ClassLevelPathScenario,
  own: readonly ReturnType<ReturnType<typeof classChoice>>[],
): Build {
  const replaced = new Set(own.map(({ choiceKey }) => choiceKey));
  const { choices } = scenario.levels[8];
  return levelTen({
    ...scenario,
    levels: {
      ...scenario.levels,
      8: {
        choices: [
          ...choices.filter(({ choiceKey }) => !replaced.has(choiceKey)),
          ...own,
        ],
      },
    },
  });
}

/** A Hunter with a Flail in hand and a Quarterstaff. */
const hordeBreaker = () =>
  levelTenWith(rangerLevelPathScenario, [
    classChoice(
      unitId("ranger_hunters_prey"),
      HUNTERS_PREY_CHOICE_KEY,
    )(["horde_breaker"]),
    classChoice(
      unitId("class_ranger"),
      EQUIPMENT_PURCHASE_CHOICE_KEY,
    )(["weapon_flail", "weapon_quarterstaff"]),
  ]);

/** A Fiend Warlock 6, whose saves Dark One's Own Luck can help. */
function fiendWarlock(): Build {
  const warlock = classUnitId(unitId("class_warlock"));
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:fiend-warlock",
      unitLibrary,
      progression: testProgression(unitLibrary, warlock, 6),
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error("Expected a legal Warlock.");
  return finalized.build;
}

/** Walks 10 feet out of reach of each Ogre, whose Greatclubs can answer it. */
const leaves =
  (ogres: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "movement"
      ? {
          value: {
            speedKind: "walk",
            path: [
              {
                distanceFeet: 10,
                activity: "ordinary",
                difficultTerrain: "none",
                movesCloserThroughDirectionalArea: false,
                draggedGrappledTargetIds: [],
              },
            ],
            provokedOpportunityAttacks: ogres.map((reactorId) => ({
              reactorId,
              distanceFeet: 5,
              ...greatclubOf(reactorId),
            })),
          },
        }
      : undefined;

/** How this Ogre attacks with its Greatclub, read from a turn of its own. */
const greatclubOf = (ogre: string) =>
  attackExecutionSelectionForSubjectForTest(
    attackSubject(battleOf([], [ogre]).session, combatantId(ogre), "Greatclub"),
  );

const DecisionSchema = Schema.Struct({
  d20TestFeatureDice: Schema.NonEmptyArray(
    Schema.Struct({ effectKind: Schema.String, procedureRef: Schema.String }),
  ),
});

/** Keeps the roll as it is when Dark One's Own Luck is offered after it. */
const keepsConcentrationWithoutLuck: Answer = (hole) => {
  const kept = keepsConcentration(hole);
  if (kept === undefined || !Schema.is(DecisionSchema)(hole)) return kept;
  const [{ effectKind, procedureRef }] = hole.d20TestFeatureDice;
  return {
    value: {
      ...(kept.value as Json),
      d20TestAddedDice: [{ kind: "decline", effectKind, procedureRef }],
    },
  };
};

const choosesFirstAbility: Answer = (hole) =>
  hole.kind === "abilityChoice" && Array.isArray(hole.choices)
    ? { value: hole.choices[0] }
    : undefined;

const landsBesideTheTarget: Answer = (hole) =>
  hole.kind === "weaponDropPosition"
    ? { value: { positionId: "beside-the-target" } }
    : undefined;

const EffectsSchema = Schema.Struct({
  effects: Schema.Array(
    Schema.Struct({
      kind: Schema.String,
      useRef: Schema.optionalKey(Schema.String),
    }),
  ),
});

/**
 * The attack with this weapon that first makes this change of weapons. Both
 * surfaces list a weapon's attacks in one order: as it is held, stowing,
 * dropping, equipping. Only the regular one says which is which.
 */
function attacksWith(weapon: string, change: "drop" | "equip") {
  const place = { drop: 2, equip: 3 }[change];
  let seen = 0;
  return ({ summary, subject }: Act): boolean => {
    if (!summary.includes(`with ${weapon}.`) || seen++ !== place) return false;
    if (subject !== undefined)
      expect(subject.weaponChange).toMatchObject({ kind: change });
    return true;
  };
}

/** Deals the attack's damage before anything the hit offers. */
const dealsDamageFirst: Answer = (hole) => {
  if (hole.kind !== "simultaneousEffectOrder") return undefined;
  const { effects } = Schema.decodeUnknownSync(EffectsSchema)(hole);
  return {
    value: {
      effects: [...effects].sort(
        (one, other) =>
          Number(one.kind === "triggeredUse") -
          Number(other.kind === "triggeredUse"),
      ),
    },
  };
};

const ReductionsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          decisionHole: Schema.Struct({ holeId: Schema.String }),
          choices: Schema.Tuple([
            Schema.Struct({
              choice: Schema.Struct({
                responderId: Schema.String,
                modifier: Schema.Struct({
                  kind: Schema.String,
                  procedureRef: Schema.String,
                }),
              }),
            }),
          ]),
        }),
      }),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(JsonSchema),
});

/** Takes the only Reaction offered, which reduces the attack's damage. */
async function dodges(
  surface: (typeof SURFACES)[number],
  table: Table,
): Promise<Offered> {
  const { json } = await table.call("read_battle_state", {});
  const { operation } = Schema.decodeUnknownSync(ReductionsSchema)(json);
  const { decisionHole, choices } = operation.result.envelope.frontier;
  const [{ choice }] = choices;
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "resolve",
      responderId: choice.responderId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: choice.modifier.kind,
        fills: [],
        sightFacts: {
          distanceFeet: 5,
          hasSightLine: true,
          illumination: "brightLight",
          cover: "none",
        },
      },
    },
  };
  return surface === "chatgpt"
    ? table.played("reduce_attack_damage", { fill })
    : table.answer(undefined, fill);
}

const usesHordeBreaker: Answer = (hole) =>
  hole.label === "Use Horde Breaker" ? { value: "use" } : undefined;

const SecondTargetSchema = Schema.Struct({
  holeId: Schema.String.check(Schema.isPattern(/horde-breaker/)),
  procedureRef: Schema.String,
  attack: Schema.Struct({ actorId: Schema.String }),
});

/** Names Horde Breaker's second target, beside the Ogre struck first. */
const strikesSecond =
  (targetId: string): Answer =>
  (hole) =>
    Schema.is(SecondTargetSchema)(hole)
      ? attacksFrom(targetId, 5, () => [
          {
            kind: "hordeBreakerSecondTargetEligible",
            attackerId: hole.attack.actorId,
            sourceProcedureRef: hole.procedureRef,
            originalTargetId: OGRE,
            secondTargetId: targetId,
          },
        ])(hole)
      : undefined;

type Act = Parameters<Parameters<Table["act"]>[0]>[0];
type Offered = Awaited<ReturnType<Table["act"]>>;

const moveOf = (actorId: string): Json => ({
  tag: "runtimeCommand",
  actorId,
  command: "move",
});

/** The offer, answered as part of what the Reaction interrupts. */
function offeredDuring(offered: Offered, replaySubject: Json): Offered {
  const { result } = offered.operation;
  const { envelope } = result;
  return {
    ...offered,
    operation: {
      result: {
        ...result,
        envelope: {
          ...envelope,
          frontier: { ...envelope.frontier, replaySubject },
        },
      },
    },
  };
}

/**
 * Nobody takes the Reactions to the attack, and the table answers what follows,
 * until another creature is offered its Opportunity Attack.
 */
async function passes(
  surface: (typeof SURFACES)[number],
  table: Table,
  offered: Offered,
  answers: readonly Answer[],
): Promise<Offered> {
  const { decisionHole, replaySubject } =
    offered.operation.result.envelope.frontier;
  if (
    decisionHole === undefined ||
    decisionHole.trigger === "opportunityAttack"
  )
    return offered;
  const fill = {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "decline",
      responderId: decisionHole.eligibleResponders[0],
    },
  };
  const declined =
    surface === "chatgpt"
      ? await table.played("decline_reaction", { fill })
      : await table.answer(replaySubject, fill);
  return passes(surface, table, await table.settle(declined, answers), answers);
}

describe.each(SURFACES)(
  "answers around a Reaction on the %s surface",
  (surface) => {
    // classes.md:7087 (Uncanny Dodge): "you can take a Reaction to halve the
    // attack's damage against you"; rules-glossary.md:1121: each creature whose
    // reach the Rogue leaves can make its Opportunity Attack.
    it("goes on to the second Opportunity Attack once the Rogue dodged the first one", async () => {
      const battle = battleOf(
        [[ROGUE, levelTen(rogueLevelPathScenario)]],
        [OGRE, SECOND_OGRE],
      );
      await Table.play(surface, battle, async (table) => {
        const strikes = [attacksFrom(ROGUE, 5), hits, rollsTwos, declines];
        const provoked = await table.act(
          ({ label }) => label === "Move",
          [leaves([OGRE, SECOND_OGRE])],
        );
        await table.react(provoked, "opportunityAttack", strikes);
        const dodged = await table.settle(
          await dodges(surface, table),
          strikes,
        );
        expect(offeredCommands(dodged)).toContain("opportunityAttack");
        const { frontier } = dodged.operation.result.envelope;
        const struck = await table.react(
          offeredDuring(dodged, moveOf(ROGUE)),
          "opportunityAttack",
          strikes,
        );
        expect(frontier.decisionHole?.eligibleResponders).toEqual([
          SECOND_OGRE,
        ]);
        expect(struck.operation.result.result?.tag).toBe("resolved");
        expect(Number(hitPointsOf(struck, ROGUE))).toBeLessThan(
          Number(hitPointsOf(dodged, ROGUE)),
        );
        await table.goesOn();
      });
    });

    // rules-glossary.md:457 (Concentration): the save at the damage is the last
    // thing the first Ogre's Reaction asks.
    it("ends an Opportunity Attack whose target saves for Concentration after a Reaction to the damage", async () => {
      const battle = battleOf(
        [
          [WARLOCK, fiendWarlock()],
          [
            BARD,
            createClassLevelPathBuild(bardLevelPathScenario, unitLibrary, 9),
          ],
        ],
        [OGRE, SECOND_OGRE],
      );
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Hex"), [castsAt(OGRE), choosesFirstAbility]);
        const provoked = await table.act(
          ({ label }) => label === "Move",
          [leaves([OGRE, SECOND_OGRE])],
        );
        const strikes = [
          attacksFrom(WARLOCK, 5),
          hits,
          rollsTwos,
          keepsConcentrationWithoutLuck,
          declines,
        ];
        const saved = await passes(
          surface,
          table,
          await table.react(provoked, "opportunityAttack", strikes),
          strikes,
        );
        const moved = await passes(
          surface,
          table,
          await table.react(
            offeredDuring(saved, moveOf(WARLOCK)),
            "opportunityAttack",
            strikes,
          ),
          strikes,
        );
        expect(moved.operation.result.result?.tag).toBe("resolved");
        await table.endTurn();
      });
    });

    // classes.md:9784 (Dark One's Own Luck): "You can do so after seeing the
    // roll", which asks the save again; rules-glossary.md:457 (Concentration)
    // asks for it at the damage, before Stunning Strike.
    it("asks what the Monk's hit still offers after a Concentration save with Dark One's Own Luck", async () => {
      const battle = battleOf(
        [
          [WARLOCK, fiendWarlock()],
          [MONK, levelTen(monkLevelPathScenario)],
        ],
        [OGRE],
      );
      await Table.play(surface, battle, async (table) => {
        await table.act(casts("Hex"), [castsAt(OGRE), choosesFirstAbility]);
        await table.endTurn();
        const questions: Json[] = [];
        const answers = [
          noting(questions),
          attacksFrom(WARLOCK, 5),
          hits,
          dealsDamageFirst,
          rollsTwos,
          keepsConcentrationWithoutLuck,
          declines,
        ];
        const struck = await passes(
          surface,
          table,
          await table.act(
            ({ summary }) => summary.includes("with Unarmed Strike"),
            answers,
          ),
          answers,
        );
        expect(struck.operation.result.result?.tag).toBe("resolved");
        const labels = questions.map(({ label }) => label);
        expect(
          labels.filter((label) => String(label).startsWith("Concentration")),
        ).toHaveLength(2);
        expect(labels.at(-1)).toBe("Stunning Strike");
        await table.endTurn();
      });
    });

    // rules-glossary.md:239: "You can either equip or unequip one weapon when you
    // make an attack". Where the weapon lands is asked before the attack.
    it("asks for Horde Breaker after a dropped weapon and a Retaliation", async () => {
      const battle = battleOf(
        [
          [RANGER, hordeBreaker()],
          [BARBARIAN, levelTen(barbarianLevelPathScenario)],
        ],
        [OGRE],
      );
      await Table.play(surface, battle, async (table) => {
        await table.act(attacksWith("Unarmed Strike", "equip"), [
          attacksFrom(OGRE, 5),
          misses,
        ]);
        const hit = await table.act(attacksWith("Flail", "drop"), [
          landsBesideTheTarget,
          attacksFrom(BARBARIAN, 5),
          hits,
          dealsDamageFirst,
          rollsTwos,
          declines,
        ]);
        const questions: Json[] = [];
        const done = await table.react(hit, "retaliationAttack", [
          noting(questions),
          attacksFrom(RANGER, 5),
          misses,
          declines,
        ]);
        expect(questions.at(-1)?.label).toBe("Use Horde Breaker");
        expect(done.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // classes.md:6830 (Multiattack Defense): "When a creature hits you with an
    // attack roll, that creature has Disadvantage on all other attack rolls
    // against you this turn." The roll that hit isn't one of them.
    it("keeps Horde Breaker's roll after a Reaction to its hit on a Ranger with Multiattack Defense", async () => {
      const battle = battleOf(
        [
          [RANGER, hordeBreaker()],
          [HUNTED, levelTen(rangerLevelPathScenario)],
          [
            BARD,
            createClassLevelPathBuild(bardLevelPathScenario, unitLibrary, 9),
          ],
        ],
        [OGRE],
      );
      await Table.play(surface, battle, async (table) => {
        const answers = [
          strikesSecond(HUNTED),
          attacksFrom(OGRE, 5),
          hits,
          dealsDamageFirst,
          rollsTwos,
          usesHordeBreaker,
          declines,
        ];
        const struck = await passes(
          surface,
          table,
          await table.act(
            ({ summary }) => summary.includes("with Flail"),
            answers,
          ),
          answers,
        );
        expect(struck.operation.result.result?.tag).toBe("resolved");
        expect(Number(hitPointsOf(struck, HUNTED))).toBeLessThan(84);
        await table.goesOn();
      });
    });

    it("keeps an Opportunity Attack's roll after a Reaction to its hit on the same Ranger", async () => {
      const battle = battleOf(
        [
          [HUNTED, levelTen(rangerLevelPathScenario)],
          [
            BARD,
            createClassLevelPathBuild(bardLevelPathScenario, unitLibrary, 9),
          ],
        ],
        [OGRE],
      );
      await Table.play(surface, battle, async (table) => {
        const strikes = [attacksFrom(HUNTED, 5), hits, rollsTwos, declines];
        const provoked = await table.act(
          ({ label }) => label === "Move",
          [leaves([OGRE])],
        );
        const struck = await passes(
          surface,
          table,
          await table.react(provoked, "opportunityAttack", strikes),
          strikes,
        );
        expect(struck.operation.result.result?.tag).toBe("resolved");
        expect(Number(hitPointsOf(struck, HUNTED))).toBeLessThan(84);
        await table.goesOn();
      });
    });
  },
);
