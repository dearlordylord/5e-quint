// A spell's question names every fact without which its answer is refused. The
// table here answers only what a question asks, and a wrong answer is told what
// is missing.
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { casterAndOgre } from "./cancelled-battle-action.test-support.ts";
import { castsAt, noting } from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import { lightsUp } from "./heated-object-answers.test-support.ts";
import {
  type Answer,
  CASTER,
  FIGHTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";

/** A Wizard 5 with this spell on its turn, a Fighter 5 and an Ogre. */
const wizardWith = (...spells: readonly string[]) =>
  battleOf({
    battleIdText: "battle:spell-target-facts",
    characters: [
      {
        id: CASTER,
        initiative: 20,
        build: levelFiveWizardBuild({ preparedSpells: spells.map(unitId) }),
      },
      { id: FIGHTER, initiative: 10, build: legalFighterBuild(5) },
    ].map(({ id, ...character }) =>
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: combatantId(id),
        unitLibrary,
        ...character,
      }),
    ),
    monsters: [ogre(OGRE, 5)],
  });

/** Takes the act and leaves its question open, which it returns. */
async function questionOf(table: Table, spell: string): Promise<Json> {
  const questions: Json[] = [];
  await expect(table.act(casts(spell), [noting(questions)])).rejects.toThrow(
    "Nobody answers",
  );
  const [question] = questions;
  if (question === undefined) throw new Error(`${spell} asks nothing.`);
  return question;
}

/** What the tools say to an answer that leaves facts out. */
async function refusalOf(table: Table, hole: Json, fill: Json) {
  const { text } = await table.tries({
    kind: hole.kind,
    holeId: hole.holeId,
    ...fill,
  });
  return text;
}

/** The answer without the facts of this kind. */
const without =
  (kind: string, answer: Answer) =>
  (hole: Json): Json => {
    const fill = answer(hole);
    if (!Array.isArray(fill?.spatialFacts)) throw new Error("No facts.");
    return {
      ...fill,
      spatialFacts: fill.spatialFacts.filter(
        (fact: Json) => fact.kind !== kind,
      ),
    };
  };

describe.each(SURFACES)(
  "the facts of a spell's target on the %s surface",
  (surface) => {
    // .references/srd-5.2.1/spells.md:3081 (Haste): "Choose a willing creature
    // that you can see within range."
    it("asks whether the target of Haste is willing", async () => {
      await Table.play(surface, wizardWith("haste"), async (table) => {
        const question = await questionOf(table, "Haste");
        const hastes = castsAt(FIGHTER);
        expect(
          await refusalOf(
            table,
            question,
            without("spellTargetKnownWilling", hastes)(question),
          ),
        ).toContain("spellTargetKnownWilling");
        const cast = await table.settle(
          await table.played("read_battle_state", {}),
          [hastes],
        );
        expect(cast.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });

    // .references/srd-5.2.1/spells.md:3503 (Light): "You touch one Large or
    // smaller object that isn't being worn or carried by someone else."
    it("asks what Light is cast on", async () => {
      const battle = casterAndOgre("class_sorcerer");
      await Table.play(surface, battle, async (table) => {
        const question = await questionOf(table, "Light");
        expect(question).toMatchObject({
          targetSpatialFactRequest: {
            kind: "spellObjectLightTarget",
            maxSize: "large",
          },
        });
        const carried = lightsUp("club", {
          kind: "someoneElse",
          relation: "carried",
        })(question);
        expect(await refusalOf(table, question, carried ?? {})).toContain(
          "object targeting requirements",
        );
        const cast = await table.settle(
          await table.played("read_battle_state", {}),
          [lightsUp("stone")],
        );
        expect(cast.operation.result.result?.tag).toBe("resolved");
        await table.goesOn();
      });
    });
  },
);
