// .references/srd-5.2.1/spells.md:2293, Find Familiar: "when you cast a spell
// with a range of touch, your familiar can deliver the touch." The caster still
// casts it, so Reactions to its damage answer the caster. spells.md:3129,
// Hellish Rebuke: "Reaction, which you take in response to taking damage from a
// creature that you can see within 60 feet of yourself".
// character-origins.md:273, Storm's Thunder: "When you take damage from a
// creature within 60 feet of you, you can take a Reaction to deal 1d8 Thunder
// damage to that creature." spells.md:4709, Sanctuary: the attacker "must
// succeed on a Wisdom saving throw or either choose a new target or lose the
// attack or spell."
// A Wizard 1 who is also a Cleric 3 knows Find Familiar, Chill Touch and
// Inflict Wounds. Its cat delivers them, and the game is saved and opened again
// at each Reaction window.
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import {
  GIANT_ANCESTRY_CHOICE_KEY,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "../../character-creation-runtime/src/index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { fixedProgressionForClassPath } from "../../character-creation-runtime/src/support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testUnitChoiceSourceKey,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import {
  hits,
  reportsAsAsked,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  WARLOCK,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  TOUCH_REFUSAL,
  connects,
  familiarTouchRequestOf,
  touchesThroughFamiliar,
} from "./familiar-touch-answers.test-support.ts";
import { withFamiliarOf } from "./impossible-spell-battle.test-support.ts";
import {
  newFamiliarTouchTarget,
  openQuestion,
  refusal,
  turnsTouchTo,
  wards,
} from "./sanctuary-answers.test-support.ts";
import {
  CLERIC,
  preparing,
  sheet,
} from "./sanctuary-second-target-battle.test-support.ts";

const CASTER = "caster";
const FAMILIAR = "familiar";
const GOLIATH = "goliath";
const CHILL_TOUCH = "Familiar Delivery: Chill Touch";
const INFLICT_WOUNDS = "Familiar Delivery: Inflict Wounds";
const REBUKE = "castTriggeredReactionSpell";
const THUNDER = "retaliationDamage";

type DraftInput = Parameters<typeof completeSupportedProgressionDraft>[0];

function finalized(
  input: Omit<DraftInput, "unitLibrary" | "fixtureOptionIds">,
) {
  const result = finalizeCharacterDraft({
    unitLibrary,
    draft: completeSupportedProgressionDraft({
      ...input,
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
    }),
  });
  if (result.tag !== "ready") throw new Error(`No legal ${input.draftId}.`);
  return result.build;
}

const options = (...ids: readonly string[]) => ids.map(creationChoiceOptionId);

/** A Wizard 1 / Cleric 3 with Find Familiar, Chill Touch and Inflict Wounds. */
function caster() {
  const wizard = classUnitId(unitId("class_wizard"));
  const cleric = classUnitId(unitId("class_cleric"));
  const wizardSpells = ["find_familiar", "mage_armor", "sleep", "shield"];
  return finalized({
    draftId: "draft:familiar-caster",
    progression: fixedProgressionForClassPath([wizard, cleric, cleric, cleric]),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(wizard, CLASS_CANTRIP_CHOICE_KEY)]: options(
        "chill_touch",
        "light",
        "mage_hand",
      ),
      [testUnitChoiceSourceKey(wizard, WIZARD_SPELLBOOK_CHOICE_KEY)]: options(
        ...wizardSpells,
        "magic_missile",
        "feather_fall",
      ),
      [testUnitChoiceSourceKey(wizard, WIZARD_PREPARED_SPELL_CHOICE_KEY)]:
        options(...wizardSpells),
      [testUnitChoiceSourceKey(cleric, CLASS_PREPARED_SPELL_CHOICE_KEY)]:
        options(
          "inflict_wounds",
          "cure_wounds",
          "bless",
          "guiding_bolt",
          "hold_person",
          "aid",
        ),
      [testUnitChoiceSourceKey(cleric, CLASS_SKILL_PROFICIENCY_CHOICE_KEY)]:
        options("history", "religion"),
    },
  });
}

function goliath() {
  const fighter = classUnitId(unitId("class_fighter"));
  return finalized({
    draftId: "draft:familiar-goliath",
    speciesUnitId: unitId("species_goliath"),
    progression: fixedProgressionForClassPath([fighter, fighter]),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(
        unitId("species_goliath_giant_ancestry"),
        GIANT_ANCESTRY_CHOICE_KEY,
      )]: options("storms_thunder"),
    },
  });
}

const battle = () =>
  withFamiliarOf(
    CASTER,
    battleOf({
      battleIdText: "battle:familiar-touch-rebuke",
      characters: [
        sheet(
          CLERIC,
          createClassLevelPathBuild(
            preparing(clericLevelPathScenario, "sanctuary", "command"),
            unitLibrary,
            9,
          ),
          30,
        ),
        sheet(CASTER, caster(), 20),
        sheet(
          WARLOCK,
          createClassLevelPathBuild(
            preparing(
              warlockLevelPathScenario,
              "hellish_rebuke",
              "charm_person",
            ),
            unitLibrary,
            9,
          ),
          7,
        ),
        sheet(GOLIATH, goliath(), 6),
      ],
      monsters: [ogre(OGRE, 10), ogre(SECOND_OGRE, 9)],
    }),
  );

/** What the question asks about this creature's Reactions: it is near, and sees. */
const reportsOf = (targetId: string) => (hole: Json) =>
  reportsAsAsked(hole).filter(({ reactorId }) => reactorId === targetId);

/** The familiar touches the creature, which the table says can react. */
const touches = (targetId: string) =>
  touchesThroughFamiliar(targetId, reportsOf(targetId));

/** The save fails, and its roller adds no die to it if the battle asks. */
const failsSaveOf =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "savingThrowOutcome") return undefined;
    const [die] = Array.isArray(hole.d20TestFeatureDice)
      ? hole.d20TestFeatureDice
      : [];
    return {
      value: {
        outcomes: [
          {
            targetId,
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 2 },
            ...(die === undefined
              ? {}
              : {
                  d20TestAddedDice: [
                    {
                      kind: "decline",
                      effectKind: die.effectKind,
                      procedureRef: die.procedureRef,
                    },
                  ],
                }),
          },
        ],
      },
    };
  };

/** Saves the game, opens it again, and reads what it waits for. */
async function reopened(table: Table): Promise<Played> {
  await table.reopen();
  return table.played("read_battle_state", {});
}

const lost = (before: Played, after: Played, id: string) =>
  Number(hitPointsOf(before, id)) - Number(hitPointsOf(after, id));

describe.each(SURFACES)(
  "Reactions to a familiar's Touch spell, on the %s surface",
  (surface) => {
    it("Inflict Wounds turns from the warded Ogre to a Warlock, who rebukes the caster", async () => {
      await Table.playSaved(surface, battle(), async (table) => {
        const before = await table.played("read_battle_state", {});
        await table.act(casts("Sanctuary"), [wards(OGRE)]);
        await table.endTurn();
        await expect(
          table.act(casts(INFLICT_WOUNDS), [
            connects,
            touchesThroughFamiliar(OGRE),
          ]),
        ).rejects.toThrow("Nobody answers");
        const ward = await openQuestion(table);
        const { sourceProcedureRef } = familiarTouchRequestOf(ward);
        const wrong = [
          [],
          [
            // refused-fact: the caster's own fact, not the familiar's.
            {
              kind: "spellTarget",
              casterId: CASTER,
              targetId: WARLOCK,
              sourceProcedureRef,
            },
          ],
        ];
        for (const facts of wrong)
          expect(
            await refusal(
              table,
              newFamiliarTouchTarget(ward, WARLOCK, () => facts),
            ),
          ).toContain(TOUCH_REFUSAL);
        const damaged = await table.settle(await reopened(table), [
          turnsTouchTo(WARLOCK, reportsOf(WARLOCK)),
          failsSaveOf(WARLOCK),
          rollsSpellDamage(2, 2),
        ]);
        expect(offeredCommands(damaged)).toContain(REBUKE);
        const rebuked = await table.react(await reopened(table), REBUKE, [
          failsSaveOf(CASTER),
          // "2d10 Fire damage", and 1d10 more for each slot level above 1.
          rollsSpellDamage(1, 1, 1, 1, 1, 1),
        ]);
        expect(lost(before, rebuked, OGRE)).toBe(0);
        // "2d10 Necrotic damage", both dice 2.
        expect(lost(before, rebuked, WARLOCK)).toBe(4);
        expect(lost(before, rebuked, CASTER)).toBe(6);
        expect(reactionIsAvailable(rebuked, FAMILIAR)).toBe(false);
        expect(reactionIsAvailable(rebuked, WARLOCK)).toBe(false);
        await table.goesOn();
      });
    });

    it("Chill Touch damages a Goliath, who answers with Storm's Thunder", async () => {
      await Table.playSaved(surface, battle(), async (table) => {
        await table.endTurn();
        const before = await table.played("read_battle_state", {});
        const damaged = await table.act(casts(CHILL_TOUCH), [
          connects,
          touches(GOLIATH),
          hits,
          rollsSpellDamage(2),
        ]);
        expect(offeredCommands(damaged)).toContain(THUNDER);
        const thundered = await table.react(await reopened(table), THUNDER, [
          rollsSpellDamage(5),
        ]);
        expect(lost(before, thundered, CASTER)).toBe(5);
        expect(reactionIsAvailable(thundered, GOLIATH)).toBe(false);
        await table.goesOn();
      });
    });

    it("a creature that declines lets the battle go on", async () => {
      await Table.playSaved(surface, battle(), async (table) => {
        await table.endTurn();
        const before = await table.played("read_battle_state", {});
        await table.act(casts(INFLICT_WOUNDS), [
          connects,
          touches(WARLOCK),
          failsSaveOf(WARLOCK),
          rollsSpellDamage(2, 2),
        ]);
        const declined = await table.passes(await reopened(table), []);
        expect(lost(before, declined, CASTER)).toBe(0);
        expect(reactionIsAvailable(declined, WARLOCK)).toBe(true);
        await table.goesOn();
      });
    });
  },
);
