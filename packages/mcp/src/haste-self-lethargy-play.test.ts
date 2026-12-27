// .references/srd-5.2.1/spells.md, "Haste": "When the spell ends, the target is
// Incapacitated and has a Speed of 0 until the end of its next turn, as a wave
// of lethargy washes over it." A Wizard hastes itself, an Ogre drops it to 0
// Hit Points, which ends its Concentration, and a Cleric heals it with Cure
// Wounds. The lethargy holds it on its next turn, and ends with that turn.
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  levelFiveWizardBuild,
  lifeDomainClericBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  castsAt,
  dealsOrdinaryDamage,
  keepsConcentration,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

const WIZARD = "wizard";
const CLERIC = "cleric";

/** A hurt Wizard 5 with Haste, an Ogre, and a Life Domain Cleric 5. */
const battle = () =>
  battleOf({
    battleIdText: "battle:haste-self-lethargy",
    characters: [
      characterSheet({
        characterIdText: `character:${WIZARD}`,
        combatantId: combatantId(WIZARD),
        build: levelFiveWizardBuild({ preparedSpells: [unitId("haste")] }),
        initiative: 20,
        currentHp: 5,
        unitLibrary,
      }),
      characterSheet({
        characterIdText: `character:${CLERIC}`,
        combatantId: combatantId(CLERIC),
        build: lifeDomainClericBuild(5),
        initiative: 5,
        unitLibrary,
      }),
    ],
    monsters: [ogre(OGRE, 10)],
  });

const CombatantsSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              hp: Schema.Number,
              conditions: Schema.Array(Schema.String),
            }),
          ),
        }),
      }),
    }),
  }),
});

async function wizard(table: Table) {
  const { json } = await table.call("read_battle_state", {});
  const found = Schema.decodeUnknownSync(CombatantsSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: id }) => id === WIZARD,
  );
  if (found === undefined) throw new Error("Expected the Wizard.");
  return found;
}

/** Cure Wounds' 2d8 roll 2s. */
const healsTwos: Answer = (hole) =>
  hole.kind === "rolledDice" ? { value: [{ results: [2, 2] }] } : undefined;

describe.each(SURFACES)(
  "Haste on the caster itself, on the %s surface",
  (surface) => {
    it("leaves the lethargy when the caster drops to 0 Hit Points", async () => {
      await Table.play(surface, battle(), async (table) => {
        const labels = async () =>
          (await table.acts()).map(({ label }) => label);
        expect(await labels()).toContain("Move");
        await table.act(casts("Haste"), [castsAt(WIZARD)]);
        await table.endTurn();

        // Nobody takes a Reaction to the hit. The Wizard passes its save, but
        // the drop to 0 Hit Points ends its Concentration anyway.
        const hit = await table.passes(
          await table.act(
            ({ summary }) => summary.includes("Greatclub"),
            [attacksFrom(WIZARD, 5), rolls(20)],
          ),
          [rollsTwos, dealsOrdinaryDamage, keepsConcentration],
        );
        expect(hitPointsOf(hit, WIZARD)).toBe(0);
        await table.endTurn();

        await table.act(casts("Cure Wounds"), [castsAt(WIZARD), healsTwos]);
        await table.endTurn();

        // On its next turn the Wizard is up, and the lethargy holds it.
        const up = await wizard(table);
        expect(up.hp).toBeGreaterThan(0);
        expect(up.conditions).toContain("incapacitated");
        expect(up.conditions).not.toContain("unconscious");
        // Incapacitated, it takes no action, and with a Speed of 0 it can't move.
        expect(await labels()).toEqual(["End Turn"]);

        await table.endTurn();
        expect((await wizard(table)).conditions).not.toContain("incapacitated");
        const { refused, text } = await table.call("end_battle", {});
        expect(refused, text).toBe(false);
      });
    });
  },
);
