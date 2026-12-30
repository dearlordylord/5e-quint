// .references/srd-5.2.1/spells.md, "Find Familiar": "when you cast a spell
// with a range of touch, your familiar can deliver the touch." spells.md:4709
// (Sanctuary): the attacker "must succeed on a Wisdom saving throw or either
// choose a new target or lose the attack or spell."
// A Cleric wards an Ogre. A Wizard's familiar delivers Chill Touch to it, and
// the Wizard fails the save. The new target is one the familiar touches, so
// the question names the familiar's fact, not the Wizard's.
import { describe, expect, it } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import {
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "../../character-creation-runtime/src/phase1-manifest.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  hits,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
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
  cannotCancel,
  losesTheAttack,
  newFamiliarTouchTarget,
  openQuestion,
  refusal,
  sanctuaryQuestion,
  turnsTouchTo,
  wards,
} from "./sanctuary-answers.test-support.ts";
import {
  CLERIC,
  WIZARD,
  preparing,
  sheet,
} from "./sanctuary-second-target-battle.test-support.ts";

const FAMILIAR = "familiar";
const SPELL = "Familiar Delivery: Chill Touch";
const OGRE_HIT_POINTS = 68;

/** The Wizard 9's path, with Find Familiar in its spellbook and prepared. */
const wizardWithFindFamiliar = preparing(
  preparing(
    wizardLevelPathScenario,
    "find_familiar",
    "detect_magic",
    WIZARD_SPELLBOOK_CHOICE_KEY,
  ),
  "find_familiar",
  "mage_armor",
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
);

/** The Cleric 9 with Sanctuary, the Wizard 9 and its cat, and two Ogres. */
const battle = () =>
  withFamiliarOf(
    WIZARD,
    battleOf({
      battleIdText: "battle:familiar-touch-sanctuary",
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
        sheet(
          WIZARD,
          createClassLevelPathBuild(wizardWithFindFamiliar, unitLibrary, 9),
          20,
        ),
      ],
      monsters: [ogre(OGRE, 10), ogre(SECOND_OGRE, 9)],
    }),
  );

/** The Cleric wards the Ogre, and the familiar delivers Chill Touch to it. */
async function touchesTheWardedOgre(table: Table): Promise<Json> {
  await table.act(casts("Sanctuary"), [wards(OGRE)]);
  await table.endTurn();
  await expect(
    table.act(casts(SPELL), [connects, touchesThroughFamiliar(OGRE)]),
  ).rejects.toThrow("Nobody answers");
  return openQuestion(table);
}

describe.each(SURFACES)(
  "a familiar's Touch spell that Sanctuary stops, on the %s surface",
  (surface) => {
    it("turns to a creature that the familiar touches", async () => {
      await Table.play(surface, battle(), async (table) => {
        const ward = await touchesTheWardedOgre(table);
        expect(ward).toMatchObject({
          replacementTargetKind: "attackRoll",
          targetSpatialFactRequest: {
            kind: "spawnedCompanionTouchSpellTarget",
            ownerId: WIZARD,
            familiarId: FAMILIAR,
          },
        });
        expect(ward).not.toHaveProperty("spellTargetSpatialFactRequest");
        expect(sanctuaryQuestion(ward).choices).toContain(SECOND_OGRE);

        const { sourceProcedureRef } = familiarTouchRequestOf(ward);
        const wrong: readonly (readonly [Json, string])[] = [
          [newFamiliarTouchTarget(ward, SECOND_OGRE, () => []), TOUCH_REFUSAL],
          [
            newFamiliarTouchTarget(ward, SECOND_OGRE, () => [
              // refused-fact: the old question's fact, measured from the Wizard.
              {
                kind: "spellTarget",
                casterId: WIZARD,
                targetId: SECOND_OGRE,
                sourceProcedureRef,
                distanceFeet: 5,
                cover: "none",
              },
            ]),
            TOUCH_REFUSAL,
          ],
          [
            newFamiliarTouchTarget(ward, SECOND_OGRE, (touch) => [
              { ...touch, targetId: OGRE },
            ]),
            TOUCH_REFUSAL,
          ],
          [
            newFamiliarTouchTarget(ward, SECOND_OGRE, (touch) => [
              { ...touch, familiarId: "another-familiar" },
            ]),
            TOUCH_REFUSAL,
          ],
          [
            newFamiliarTouchTarget(ward, SECOND_OGRE, (touch) => [
              { ...touch, cover: "total" },
            ]),
            "Total Cover",
          ],
          [newFamiliarTouchTarget(ward, OGRE), "isn't one of the creatures"],
        ];
        for (const [fill, text] of wrong)
          expect(await refusal(table, fill)).toContain(text);
        // The ward's save is a revealed defense: the act can't be taken back.
        await cannotCancel(table);

        const turned = await table.settle(
          await table.played("read_battle_state", {}),
          [turnsTouchTo(SECOND_OGRE), hits, rollsSpellDamage(2, 2)],
        );
        expect(reactionIsAvailable(turned, FAMILIAR)).toBe(false);
        // Chill Touch's 2d10 Necrotic damage, both dice 2.
        expect(hitPointsOf(turned, OGRE)).toBe(OGRE_HIT_POINTS);
        expect(hitPointsOf(turned, SECOND_OGRE)).toBe(OGRE_HIT_POINTS - 4);
        await table.goesOn();
      });
    });

    it("can still lose the spell", async () => {
      await Table.play(surface, battle(), async (table) => {
        await touchesTheWardedOgre(table);
        const lost = await table.settle(
          await table.played("read_battle_state", {}),
          [losesTheAttack],
        );
        // The familiar takes its Reaction to deliver the touch, lost or not.
        expect(reactionIsAvailable(lost, FAMILIAR)).toBe(false);
        expect(hitPointsOf(lost, OGRE)).toBe(OGRE_HIT_POINTS);
        expect(hitPointsOf(lost, SECOND_OGRE)).toBe(OGRE_HIT_POINTS);
        await table.goesOn();
      });
    });
  },
);
