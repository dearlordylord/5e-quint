// An attack asks the table for what its roll and its hit turn on and the engine
// can't know: an ally beside the target, and who sees whom. The table answers
// only what a question asks; the wrong answers at the end are answers to it too.
// .references/srd-5.2.1/classes.md:7043 (Sneak Attack): "You don't need
// Advantage on the attack roll if at least one of your allies is within 5 feet of
// the target, the ally doesn't have the Incapacitated condition, and you don't
// have Disadvantage on the attack roll."
// .references/srd-5.2.1/animals.md:1287 (Pack Tactics): "The wolf has Advantage on
// an attack roll against a creature if at least one of the wolf's allies is within
// 5 feet of the creature and the ally doesn't have the Incapacitated condition."
// .references/srd-5.2.1/playing-the-game.md:1031 and 1033 (Unseen Attackers and
// Targets): "When you make an attack roll against a target you can't see, you have
// Disadvantage on the roll." "When a creature can't see you, you have Advantage on
// attack rolls against it."
import { combatantId } from "@dnd/battle-runtime";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { statBlockId } from "@dnd/shared/game-facts";
import { PositiveInteger } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { battleRuntimeSessionWithState } from "../../battle-runtime/src/battle-runtime-context.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "../../battle-runtime/src/battle-reducer/creature-hit-point-state.ts";
import {
  characterSheet,
  equipmentItemIdForTest,
  legalFighterBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { rogueLevelPathScenario } from "../../character-creation-runtime/src/rogue-level-path-scenario.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  type Around,
  AskingAttackSchema,
  FactsSchema,
  attacks,
  kindsAsked,
} from "./attack-facts-answers.test-support.ts";
import { hordeBreakerRangerAndOgres } from "./attack-sequence-battle.test-support.ts";
import {
  castsAt,
  declines,
  hits,
  inTurn,
  keepsListedOrder,
  misses,
  noting,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Builder,
  battleOf,
  ogre,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  FIGHTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";

const ROGUE = "rogue";
const WOLF = "wolf";
const BAT = "bat";
const GOBLIN = "goblin";
const RAT = "rat";

const hero = (id: string, build: Builder, initiative: number) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build,
    initiative,
    unitLibrary,
  });

/** A Wizard 9, who has Shield prepared. */
const wizard = (initiative = 10) =>
  hero(
    CASTER,
    createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 9),
    initiative,
  );

/** A Thief 9 with a Shortsword and a Dagger. */
function rogue() {
  const build = createClassLevelPathBuild(
    rogueLevelPathScenario,
    unitLibrary,
    9,
  );
  const main = equipmentItemIdForTest("main", "weapon_shortsword");
  const off = equipmentItemIdForTest("off", "weapon_dagger");
  return hero(
    ROGUE,
    {
      ...build,
      equipment: {
        ...build.equipment,
        owned: [main, off].map((itemId) => ({
          kind: "catalogItem" as const,
          itemId,
          quantity: PositiveInteger(1),
        })),
        loadout: {
          weapon: { itemId: main, grip: "one_handed" as const },
          offHandWeapon: { itemId: off },
        },
      },
    },
    20,
  );
}

const wolf = () =>
  monsterBattleInput(
    combatantId(WOLF),
    20,
    srdStatBlock(statBlockId("stat_block_wolf")),
  );

const rogueWizardAndOgre = () =>
  battleOf({
    battleIdText: "battle:attack-facts",
    characters: [rogue(), wizard()],
    monsters: [ogre(OGRE, 5)],
  });

const wolfWizardAnd = (...ogres: readonly string[]) =>
  battleOf({
    battleIdText: "battle:attack-facts",
    characters: [wizard()],
    monsters: [wolf(), ...ogres.map((id) => ogre(id, 5))],
  });

const ogreAndWizard = () =>
  battleOf({
    battleIdText: "battle:attack-facts",
    characters: [wizard()],
    monsters: [ogre(OGRE, 20)],
  });

/** The Ogre and a Giant Bat, which has Blindsight 120 feet. */
const ogreAndBat = () =>
  battleOf({
    battleIdText: "battle:attack-facts",
    characters: [],
    monsters: [
      ogre(OGRE, 20),
      monsterBattleInput(
        combatantId(BAT),
        10,
        srdStatBlock(statBlockId("stat_block_giant_bat")),
      ),
    ],
  });

const goblinAndFighter = () =>
  battleOf({
    battleIdText: "battle:attack-facts",
    characters: [hero(FIGHTER, legalFighterBuild(5), 5)],
    monsters: [
      monsterBattleInput(
        combatantId(GOBLIN),
        20,
        srdStatBlock(statBlockId("stat_block_goblin_warrior")),
      ),
    ],
  });

const fighterAndWizard = () =>
  battleOf({
    battleIdText: "battle:attack-facts",
    characters: [hero(FIGHTER, legalFighterBuild(5), 20), wizard()],
    monsters: [],
  });

type Creature = Parameters<
  typeof battleCreatureStateWithKnockOutPreservedConditions
>[0];

/** The battle with this creature changed before the first turn. */
function whereCreature(
  { session, sheets }: Battle,
  id: string,
  change: (creature: Creature) => Creature,
): Battle {
  const { state } = session;
  const creature = state.combatants.get(combatantId(id));
  if (creature === undefined) throw new Error(`${id} isn't in the battle.`);
  return {
    sheets,
    session: battleRuntimeSessionWithState(session, {
      ...state,
      combatants: new Map(state.combatants).set(
        creature.combatantId,
        change(creature),
      ),
    }),
  };
}

const having =
  (condition: Parameters<typeof applyCondition>[1]) =>
  (creature: Creature): Creature =>
    battleCreatureStateWithKnockOutPreservedConditions(
      creature,
      applyCondition(creature.standaloneConditions, condition),
    );

/** Takes the first use the hit offers, which is Sneak Attack if it applies. */
const takesUse: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" ? { value: "use" } : undefined;
const addsNoCunningStrike: Answer = (hole) =>
  hole.kind === "cunningStrikeOption"
    ? { value: { kind: "decline" } }
    : undefined;

const ReadyHoleSchema = Schema.Struct({
  kind: Schema.Literal("readyDeclaration"),
  responseChoices: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});
const readiesAttack: Answer = (hole) =>
  Schema.is(ReadyHoleSchema)(hole)
    ? {
        value: {
          trigger: "The Wizard casts a spell",
          response: hole.responseChoices.find(({ kind }) => kind === "attack"),
        },
      }
    : undefined;

const withWeapon =
  (weapon: string) =>
  ({ summary }: { readonly summary: string }) =>
    summary.includes(`with ${weapon}`);

const rollModeIn = (questions: readonly Json[]) =>
  questions.find(({ kind }) => kind === "attackRoll")?.rollMode;
const attackAskedIn = (questions: readonly Json[]) =>
  Schema.decodeUnknownSync(AskingAttackSchema)(
    questions.find(({ kind }) => kind === "targetChoice"),
  ).attack;

const CancellationSchema = Schema.fromJsonString(
  Schema.Struct({ expectedSelectionId: Schema.String }),
);
async function cancels(table: Table): Promise<void> {
  const { text } = await table.call("read_battle_state", {});
  const [found] = /\{"expectedSelectionId":"[^"]+"\}/u.exec(text) ?? [];
  const cancelled = await table.call(
    "cancel_battle_action",
    Schema.decodeUnknownSync(CancellationSchema)(found),
  );
  expect(cancelled.text).toContain("battleActionCancelled");
}

describe.each(SURFACES)(
  "the facts of an attack on the %s surface",
  (surface) => {
    it.each([
      ["an ally at 5 feet", [OGRE], true],
      ["no ally there", [], false],
    ] as const)(
      "Sneak Attack with %s, past the Wizard's Shield",
      async (_where, allies, sneaks) => {
        await Table.play(surface, rogueWizardAndOgre(), async (table) => {
          const questions: Json[] = [];
          const answers = [
            noting(questions),
            attacks(CASTER, { allies }),
            hits,
            ...(sneaks ? [inTurn(takesUse)] : []),
            addsNoCunningStrike,
            keepsListedOrder,
            rollsTwos,
            declines,
          ];
          const offered = await table.act(withWeapon("Shortsword"), answers);
          expect(offeredCommands(offered)).toContain(
            "castTriggeredReactionSpell",
          );
          const shielded = await table.react(
            offered,
            "castTriggeredReactionSpell",
            answers,
          );
          expect(shielded.operation.result.result?.tag).toBe("resolved");
          expect(rollModeIn(questions)).toBeUndefined();
          // The Soldier's Savage Attacker is the other use of the hit.
          const uses = questions
            .filter(({ kind }) => kind === "triggeredUseDecision")
            .map(({ holeId }) => holeId);
          expect(new Set(uses).size).toBe(sneaks ? 2 : 1);
          expect(
            questions.some(({ kind }) => kind === "cunningStrikeOption"),
          ).toBe(sneaks);
          // Five Sneak Attack dice, each a 2.
          const lost =
            Number(hitPointsOf(offered, CASTER)) -
            Number(hitPointsOf(shielded, CASTER));
          expect(lost).toBe(sneaks ? 2 + 4 + 5 * 2 : 2 + 4);
          await table.goesOn();
        });
      },
    );

    it.each([
      ["an ally at 5 feet", [OGRE], "advantage"],
      ["no ally there", [], undefined],
      ["only an Incapacitated ally there", [SECOND_OGRE], undefined],
      ["the attacker and the target named", [WOLF, CASTER], undefined],
    ] as const)("Pack Tactics with %s", async (_where, allies, rollMode) => {
      const battle = whereCreature(
        wolfWizardAnd(OGRE, SECOND_OGRE),
        SECOND_OGRE,
        having("incapacitated"),
      );
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        await table.act(withWeapon("Bite"), [
          noting(questions),
          attacks(CASTER, { allies }),
          misses,
        ]);
        expect(rollModeIn(questions)).toBe(rollMode);
        await table.goesOn();
      });
    });

    it.each([
      ["an attacker without the feature", ogreAndWizard, "Greatclub"],
      ["a wolf with nobody else in the battle", wolfWizardAnd, "Bite"],
    ] as const)("asks for no ally of %s", async (_whose, battle, weapon) => {
      await Table.play(surface, battle(), async (table) => {
        const questions: Json[] = [];
        await table.act(withWeapon(weapon), [
          noting(questions),
          attacks(CASTER, {}),
          misses,
        ]);
        expect(kindsAsked(attackAskedIn(questions))).toEqual([
          "attackTargetDistance",
          "attackTargetCannotSeeAttacker",
        ]);
        await table.goesOn();
      });
    });

    // A dead creature is nobody's ally, whether it is the only one or is named.
    it.each([
      ["the only other creature", [], false],
      ["named, with an Ogre further away", [OGRE], true],
    ] as const)(
      "Pack Tactics with a dead Rat, %s",
      async (_where, others, asksForAlly) => {
        const battle = battleOf({
          battleIdText: "battle:attack-facts",
          characters: [wizard(25)],
          monsters: [
            wolf(),
            ...others.map((id) => ogre(id, 5)),
            monsterBattleInput(
              combatantId(RAT),
              1,
              srdStatBlock(statBlockId("stat_block_rat")),
            ),
          ],
        });
        await Table.play(surface, battle, async (table) => {
          await table.act(casts("Fire Bolt"), [
            castsAt(RAT, undefined, { distanceFeet: 30 }),
            hits,
            rollsSpellDamage(8, 8),
          ]);
          await table.endTurn();
          const questions: Json[] = [];
          await table.act(withWeapon("Bite"), [
            noting(questions),
            attacks(CASTER, { allies: [RAT] }),
            misses,
          ]);
          expect(
            kindsAsked(attackAskedIn(questions)).includes(
              "attackerAllyWithin5FeetOfTarget",
            ),
          ).toBe(asksForAlly);
          expect(rollModeIn(questions)).toBeUndefined();
          await table.goesOn();
        });
      },
    );

    // The Ogre has Darkvision 60 feet, and heavy fog blinds that too.
    const sight = (illumination: string, obscuredBy?: string): Json => ({
      hasSightLine: true,
      illumination,
      ...(obscuredBy === undefined ? {} : { obscuredBy }),
    });
    it.each<readonly [string, Around, string | undefined]>([
      ["that sees it", { targetSeesAttacker: true }, undefined],
      ["that can't see it", { targetSeesAttacker: false }, "advantage"],
      ["in bright light", { sightLine: sight("brightLight") }, undefined],
      [
        "in heavy fog",
        { sightLine: sight("brightLight", "heavyObscurement") },
        "disadvantage",
      ],
      ["in Darkness", { sightLine: sight("darkness") }, undefined],
      [
        "in magical Darkness",
        { sightLine: sight("darkness", "magicalDarkness") },
        "disadvantage",
      ],
      [
        "in fog that hides both",
        {
          targetSeesAttacker: false,
          sightLine: sight("brightLight", "heavyObscurement"),
        },
        "normal",
      ],
    ])("the Ogre's attack on a target %s", async (_where, around, rollMode) => {
      await Table.play(surface, ogreAndWizard(), async (table) => {
        const questions: Json[] = [];
        const offered = await table.act(withWeapon("Greatclub"), [
          noting(questions),
          attacks(CASTER, around),
          hits,
          rollsTwos,
          declines,
        ]);
        expect(rollModeIn(questions)).toBe(rollMode);
        await table.react(offered, "castTriggeredReactionSpell", [
          rollsTwos,
          declines,
        ]);
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/rules-glossary.md:996 (Invisible): "If a creature can
    // somehow see you, you don't gain this benefit against that creature." And 265
    // (Blindsight): "in that range, you can see something that has the Invisible
    // condition."
    it.each<readonly [string, Around, string | undefined]>([
      ["that its Blindsight shows", { targetSeesAttacker: true }, undefined],
      ["that it can't see even so", { targetSeesAttacker: false }, "advantage"],
    ])(
      "a Giant Bat attacked by an Invisible Ogre %s",
      async (_which, around, rollMode) => {
        const battle = whereCreature(ogreAndBat(), OGRE, having("invisible"));
        await Table.play(surface, battle, async (table) => {
          const questions: Json[] = [];
          await table.act(withWeapon("Greatclub"), [
            noting(questions),
            attacks(BAT, around),
            misses,
          ]);
          expect(rollModeIn(questions)).toBe(rollMode);
          await table.goesOn();
        });
      },
    );

    // .references/srd-5.2.1/rules-glossary.md:754 (Dodge): "any attack roll made
    // against you has Disadvantage if you can see the attacker".
    it.each([
      ["sees", true, false, "disadvantage"],
      ["can't see", false, false, "advantage"],
      ["can't see because it is Invisible", true, true, "advantage"],
    ] as const)(
      "a Dodging target and an attacker that it %s",
      async (_how, targetSeesAttacker, invisible, rollMode) => {
        const dodged = whereCreature(ogreAndWizard(), CASTER, (creature) => ({
          ...creature,
          dodging: true,
        }));
        const battle = invisible
          ? whereCreature(dodged, OGRE, having("invisible"))
          : dodged;
        await Table.play(surface, battle, async (table) => {
          const questions: Json[] = [];
          await table.act(withWeapon("Greatclub"), [
            noting(questions),
            attacks(CASTER, { targetSeesAttacker }),
            misses,
          ]);
          expect(rollModeIn(questions)).toBe(rollMode);
          await table.goesOn();
        });
      },
    );

    it("each attack of Extra Attack asks again", async () => {
      await Table.play(surface, fighterAndWizard(), async (table) => {
        const rollModes: unknown[] = [];
        for (const targetSeesAttacker of [false, true]) {
          const questions: Json[] = [];
          await table.act(withWeapon("Longsword"), [
            noting(questions),
            attacks(CASTER, { targetSeesAttacker }),
            misses,
            declines,
          ]);
          rollModes.push(rollModeIn(questions));
        }
        expect(rollModes).toEqual(["advantage", undefined]);
        await table.goesOn();
      });
    });

    it.each([
      ["an ally at 5 feet", [OGRE], "advantage"],
      ["no ally there", [], undefined],
    ] as const)(
      "a readied Bite, released with %s",
      async (_where, allies, rollMode) => {
        await Table.play(surface, wolfWizardAnd(OGRE), async (table) => {
          await table.act(({ label }) => label === "Ready", [readiesAttack]);
          await table.endTurn();
          const offered = await table.act(
            ({ label }) => label === "Report Ready Trigger",
            [],
          );
          const questions: Json[] = [];
          await table.react(offered, "releaseReadiedAttack", [
            noting(questions),
            attacks(CASTER, { allies }),
            misses,
          ]);
          expect(rollModeIn(questions)).toBe(rollMode);
          await table.goesOn();
        });
      },
    );

    // .references/srd-5.2.1/classes.md:7041 (Sneak Attack): "Once per turn", so
    // an attack readied on the Rogue's own turn can use it on the Wizard's.
    it.each([
      ["an ally at 5 feet", [OGRE], true],
      ["no ally there", [], false],
    ] as const)(
      "a readied Sneak Attack with %s, past the Wizard's Shield",
      async (_where, allies, sneaks) => {
        await Table.play(surface, rogueWizardAndOgre(), async (table) => {
          await table.act(({ label }) => label === "Ready", [readiesAttack]);
          await table.endTurn();
          const offered = await table.act(
            ({ label }) => label === "Report Ready Trigger",
            [],
          );
          const questions: Json[] = [];
          const answers = [
            noting(questions),
            attacks(CASTER, { allies }),
            hits,
            ...(sneaks ? [inTurn(takesUse)] : []),
            addsNoCunningStrike,
            keepsListedOrder,
            rollsTwos,
            declines,
          ];
          const struck = await table.react(
            offered,
            "releaseReadiedAttack",
            answers,
          );
          const shielded = await table.react(
            struck,
            "castTriggeredReactionSpell",
            answers,
          );
          expect(
            questions.some(({ kind }) => kind === "cunningStrikeOption"),
          ).toBe(sneaks);
          // Five Sneak Attack dice, each a 2.
          const lost =
            Number(hitPointsOf(struck, CASTER)) -
            Number(hitPointsOf(shielded, CASTER));
          expect(lost).toBe(sneaks ? 2 + 4 + 5 * 2 : 2 + 4);
          await table.goesOn();
        });
      },
    );

    // No question names the fact that makes a second target eligible, so a table
    // that answers only what is asked can't name one: it declines.
    it("Horde Breaker's second target is asked for its own sight, and declined", async () => {
      const battle = hordeBreakerRangerAndOgres(OGRE, SECOND_OGRE);
      await Table.play(surface, battle, async (table) => {
        const questions: Json[] = [];
        const isSecondTarget = (hole: Json) =>
          hole.kind === "targetChoice" && hole.acceptsDecline === true;
        await table.act(withWeapon("Longsword"), [
          noting(questions),
          (hole) =>
            isSecondTarget(hole)
              ? { kind: "unitFeatureDecision", value: "decline" }
              : undefined,
          attacks(OGRE, { targetSeesAttacker: true }),
          (hole) =>
            hole.label === "Use Horde Breaker" ? { value: "use" } : undefined,
          hits,
          keepsListedOrder,
          rollsTwos,
          declines,
        ]);
        const { attack } = Schema.decodeUnknownSync(AskingAttackSchema)(
          questions.find(isSecondTarget),
        );
        expect(kindsAsked(attack)).toEqual([
          "attackTargetDistance",
          "attackTargetCannotSeeAttacker",
        ]);
        await table.goesOn();
      });
    });

    it.each([
      [
        "an ally who isn't in the battle",
        "attackerAllyWithin5FeetOfTarget",
        { allyId: "nobody" },
        "names allyId nobody, which isn't in this battle",
      ],
      [
        "another attacker's ally",
        "attackerAllyWithin5FeetOfTarget",
        { attackerId: OGRE },
        "names attackerId ogre, but the attacker is wolf",
      ],
      [
        "an ally beside another target",
        "attackerAllyWithin5FeetOfTarget",
        { targetId: OGRE },
        "names targetId ogre, but the chosen target is caster",
      ],
      [
        "another creature that can't see",
        "attackTargetCannotSeeAttacker",
        { targetId: OGRE },
        "names targetId ogre, but the chosen target is caster",
      ],
    ] as const)(
      "refuses %s by its name, and takes the right answer",
      async (_what, kind, wrongIds, message) => {
        await Table.play(surface, wolfWizardAnd(OGRE), async (table) => {
          const questions: Json[] = [];
          const answers = attacks(CASTER, {
            allies: [OGRE],
            targetSeesAttacker: false,
          });
          const withWrongId: Answer = (hole) => {
            const fill = answers(hole);
            if (fill === undefined) return undefined;
            const { spatialFacts } =
              Schema.decodeUnknownSync(FactsSchema)(fill);
            return {
              ...fill,
              spatialFacts: spatialFacts.map((fact) =>
                fact.kind === kind ? { ...fact, ...wrongIds } : fact,
              ),
            };
          };
          await expect(
            table.act(withWeapon("Bite"), [noting(questions), withWrongId]),
          ).rejects.toThrow(`${kind} ${message}`);
          const [asked] = questions;
          if (asked === undefined) throw new Error("Nothing was asked.");
          const { kind: holeKind, holeId } = asked;
          await table.settle(
            await table.answer(undefined, {
              kind: holeKind,
              holeId,
              ...answers(asked),
            }),
            [noting(questions), misses],
          );
          expect(rollModeIn(questions)).toBe("advantage");
          await table.goesOn();
        });
      },
    );

    it("refuses a no said in a field that the fact doesn't have, and names it", async () => {
      await Table.play(surface, ogreAndWizard(), async (table) => {
        const questions: Json[] = [];
        const saysNo: Answer = (hole) => {
          const fill = attacks(CASTER, { targetSeesAttacker: false })(hole);
          if (fill === undefined) return undefined;
          const { spatialFacts } = Schema.decodeUnknownSync(FactsSchema)(fill);
          const [distance, denied] = spatialFacts;
          return {
            ...fill,
            spatialFacts: [
              distance,
              // refused-fact: the fact has no field that says no
              { ...denied, value: false },
            ],
          };
        };
        await expect(
          table.act(withWeapon("Greatclub"), [noting(questions), saysNo]),
        ).rejects.toThrow(/spatialFacts\W+1\W+value/u);
        const [asked] = questions;
        if (asked === undefined) throw new Error("Nothing was asked.");
        const { kind, holeId } = asked;
        await table.settle(
          await table.answer(undefined, {
            kind,
            holeId,
            ...attacks(CASTER, { targetSeesAttacker: true })(asked),
          }),
          [noting(questions), misses],
        );
        expect(rollModeIn(questions)).toBeUndefined();
        await table.goesOn();
      });
    });

    it.each<
      readonly [
        string,
        () => Battle,
        string,
        string,
        (facts: readonly Json[]) => readonly Json[],
        string,
      ]
    >([
      [
        "the same sight fact twice",
        ogreAndWizard,
        "Greatclub",
        CASTER,
        (facts) => [...facts, ...facts.slice(-1)],
        "Attack sight facts must contain at most one witness",
      ],
      [
        "an enemy that both sees the attacker and can't",
        goblinAndFighter,
        "Shortbow",
        FIGHTER,
        (facts) =>
          facts.map((fact) =>
            fact.kind === "rangedAttackEnemyProximity"
              ? {
                  ...fact,
                  enemies: [
                    {
                      enemyId: FIGHTER,
                      distanceFeet: 5,
                      enemyCanSeeAttacker: true,
                    },
                  ],
                }
              : fact,
          ),
        "Attack sight facts contradict whether the same enemy can see",
      ],
    ])(
      "refuses %s, then cancels and the battle ends",
      async (_what, battle, weapon, targetId, wrong, message) => {
        await Table.play(surface, battle(), async (table) => {
          const wrongly: Answer = (hole) => {
            const fill = attacks(targetId, { targetSeesAttacker: false })(hole);
            if (fill === undefined) return undefined;
            const { spatialFacts } =
              Schema.decodeUnknownSync(FactsSchema)(fill);
            return { ...fill, spatialFacts: wrong(spatialFacts) };
          };
          await expect(
            table.act(withWeapon(weapon), [wrongly]),
          ).rejects.toThrow(message);
          await cancels(table);
          await table.goesOn();
        });
      },
    );
  },
);
