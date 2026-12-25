// A spell's target question names the fact that the table must give. The table
// copies that request and adds the targets. Each wrong answer is refused, the
// act is cancelled, and the right answer is taken.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  KNOWN_WILLING_INSTRUCTION,
  SPHERE_TARGETS_INSTRUCTION,
} from "./battle-table-fact-instructions.ts";
import { createsCaster } from "./created-casters.test-support.ts";
import { noting } from "./damage-reaction-answers.test-support.ts";
import { touchesThroughFamiliar } from "./familiar-touch-answers.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  WIZARD,
  withFamiliarOf,
} from "./impossible-spell-battle.test-support.ts";

const CLERIC = "cleric";
const FAMILIAR = "familiar";
const ALLY = "apprentice";
const SPHERE_REFUSAL =
  "Area healing targets must share one selected point-origin Sphere.";
const TOUCH_REFUSAL =
  "Companion touch delivery requires a table fact that the familiar can deliver the Touch spell to the selected target.";

const CancellationSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  tool: Schema.Literal("cancel_battle_action"),
  arguments: Schema.Record(Schema.String, Schema.Unknown),
});
const ReadSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({ actionCancellation: Schema.Unknown }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({ cancellation: Schema.Unknown }),
  ),
});

/** The table takes back the act that it started. */
async function cancels(table: Table): Promise<void> {
  const { operation, chatGptBattleOperations } = Schema.decodeUnknownSync(
    ReadSchema,
  )((await table.call("read_battle_state", {})).json);
  const { tool, arguments: args } = Schema.decodeUnknownSync(
    CancellationSchema,
  )(
    chatGptBattleOperations?.cancellation ??
      operation.result.actionCancellation,
  );
  const { refused, text } = await table.call(tool, args);
  expect(refused, text).toBe(false);
}

/** Starts the act, answers these, and returns the question that comes next. */
async function questionAfter(
  table: Table,
  spell: string,
  answers: readonly Answer[],
  kind: string,
): Promise<Json> {
  const questions: Json[] = [];
  await expect(
    table.act(casts(spell), [noting(questions), ...answers]),
  ).rejects.toThrow("Nobody answers");
  const question = questions.find((asked) => asked.kind === kind);
  if (question === undefined) throw new Error(`${spell} asks no ${kind}.`);
  return question;
}

/** Each wrong answer is refused with this text. */
async function refuses(
  table: Table,
  question: Json,
  wrong: readonly (readonly [Json, string])[],
): Promise<void> {
  for (const [fill, text] of wrong) {
    const tried = await table.tries({
      kind: question.kind,
      holeId: question.holeId,
      ...fill,
    });
    expect(tried.text).toContain(text);
  }
}

const RequestSchema = (field: string) =>
  Schema.Struct({ [field]: Schema.Record(Schema.String, Schema.Unknown) });

/** A copy of the question's request for this field, with these facts added. */
const copyOf = (hole: Json, field: string, added: Json): Json => ({
  ...Schema.decodeUnknownSync(RequestSchema(field))(hole)[field],
  ...added,
});

const ProcedureSchema = Schema.Struct({ sourceProcedureRef: Schema.String });

/** The caster's own fact for a target, which these questions don't ask for. */
const casterTargets = (question: Json, targetId: string): Json => {
  const asked = Object.values(question).find(Schema.is(ProcedureSchema));
  // refused-fact: the question names the Sphere or the familiar instead.
  return {
    kind: "spellTarget",
    casterId: targetId === OGRE ? CLERIC : WIZARD,
    targetId,
    sourceProcedureRef: asked?.sourceProcedureRef,
  };
};

/** Each of the five healing dice rolls a 2. */
const healsTwos: Answer = (hole) =>
  hole.kind === "rolledDice"
    ? { value: [{ results: [2, 2, 2, 2, 2] }] }
    : undefined;

// .references/srd-5.2.1/spells.md, "Mass Cure Wounds": "A wave of healing
// energy washes out from a point you can see within range. Choose up to six
// creatures in a 30-foot-radius Sphere centered on that point."
const inSphere =
  (targetIds: readonly string[]): Answer =>
  (hole) =>
    hole.kind === "spellTargetList"
      ? {
          value: { targetIds },
          spatialFacts: [
            copyOf(hole, "sphereTargetsFactRequest", {
              areaId: "wave",
              targetIds,
            }),
          ],
        }
      : undefined;

async function startsClericBattle(table: Table): Promise<void> {
  await createsCaster(table, CLERIC, { alsoPrefers: ["mass_cure_wounds"] });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:mass-cure-wounds",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: `character:draft%3A${CLERIC}`,
        combatantId: CLERIC,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        currentHp: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

// .references/srd-5.2.1/spells.md, "Find Familiar": "when you cast a spell
// with a range of touch, your familiar can deliver the touch." "Mage Armor":
// "You touch a willing creature who isn't wearing armor."
const familiarBattle = () =>
  withFamiliarOf(
    WIZARD,
    battleOf({
      battleIdText: "battle:familiar-touch",
      characters: [
        { id: WIZARD, spells: ["find_familiar", "mage_armor"] },
        { id: ALLY, spells: [] },
      ].map(({ id, spells }, index) =>
        characterSheet({
          characterIdText: `character:${id}`,
          combatantId: combatantId(id),
          build: levelFiveWizardBuild({ preparedSpells: spells.map(unitId) }),
          initiative: 20 - index,
          unitLibrary,
        }),
      ),
      monsters: [
        monsterBattleInput(
          combatantId(OGRE),
          10,
          srdStatBlock(statBlockId("stat_block_ogre")),
        ),
      ],
    }),
  );

/** What a ChatGPT host is told to answer. */
const InputsSchema = Schema.Struct({
  chatGptBattleOperations: Schema.Struct({
    inputs: Schema.Tuple([
      Schema.Struct({
        instructions: Schema.Array(Schema.String),
        fillSchema: Schema.Unknown,
      }),
    ]),
  }),
});

const connects: Answer = (hole) =>
  hole.kind === "spawnedCompanionConnection"
    ? { value: { withinRange: true } }
    : undefined;

const ArmorClassSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              armorClass: Schema.Number,
            }),
          ),
        }),
      }),
    }),
  }),
});

async function armorClassOf(table: Table, id: string) {
  const { json } = await table.call("read_battle_state", {});
  return Schema.decodeUnknownSync(ArmorClassSchema)(
    json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.armorClass;
}

describe.each(SURFACES)(
  "a spell's target request on the %s surface",
  (surface) => {
    it("takes the creatures of Mass Cure Wounds in one Sphere", async () => {
      await Table.open(surface, async (table) => {
        await startsClericBattle(table);
        const question = await questionAfter(
          table,
          "Mass Cure Wounds",
          [],
          "spellTargetList",
        );
        expect(question).toMatchObject({
          sphereTargetsFactRequest: {
            kind: "spellTargetsInPointOriginSphere",
            casterId: CLERIC,
            radiusFeet: 30,
          },
        });
        if (surface === "chatgpt") {
          const [input] = Schema.decodeUnknownSync(InputsSchema)(
            (await table.call("read_battle_state", {})).json,
          ).chatGptBattleOperations.inputs;
          expect(input.instructions).toContain(SPHERE_TARGETS_INSTRUCTION);
          expect(input.fillSchema).toMatchObject({
            anyOf: [
              { properties: { spatialFacts: { minItems: 1, maxItems: 1 } } },
            ],
          });
        }
        const both = [CLERIC, OGRE];
        const sphere = (targetIds: readonly string[]) =>
          copyOf(question, "sphereTargetsFactRequest", {
            areaId: "wave",
            targetIds,
          });
        await refuses(table, question, [
          [{ value: { targetIds: both } }, '"code":"INVALID_ARGUMENTS"'],
          [
            { value: { targetIds: both }, spatialFacts: [sphere([CLERIC])] },
            SPHERE_REFUSAL,
          ],
          [
            {
              value: { targetIds: both },
              spatialFacts: [sphere([CLERIC]), sphere([OGRE])],
            },
            SPHERE_REFUSAL,
          ],
          [
            {
              value: { targetIds: both },
              spatialFacts: [sphere(both), casterTargets(question, OGRE)],
            },
            'The question \\"Spell targets\\" doesn\'t ask for spellTarget.',
          ],
        ]);
        await cancels(table);

        const before = hitPointsOf(
          await table.played("read_battle_state", {}),
          OGRE,
        );
        const cast = await table.act(casts("Mass Cure Wounds"), [
          inSphere(both),
          healsTwos,
        ]);
        expect(cast.operation.result.result?.tag).toBe("resolved");
        // "5d8 plus your spellcasting ability modifier": the Cleric's Wisdom is
        // 15. .references/srd-5.2.1/classes.md, "Disciple of Life": "The
        // additional Hit Points equal 2 plus the spell slot's level."
        expect(Number(hitPointsOf(cast, OGRE)) - Number(before)).toBe(
          5 * 2 + 2 + (2 + 5),
        );
        await table.goesOn();
      });
    });

    it("takes the familiar's touch of Mage Armor on a willing ally", async () => {
      await Table.play(surface, familiarBattle(), async (table) => {
        const spell = "Familiar Delivery: Mage Armor";
        const question = await questionAfter(
          table,
          spell,
          [connects],
          "targetChoice",
        );
        expect(question).toMatchObject({
          requiresKnownWillingTarget: true,
          targetSpatialFactRequest: {
            kind: "spawnedCompanionTouchSpellTarget",
            ownerId: WIZARD,
            familiarId: FAMILIAR,
          },
        });
        if (surface === "chatgpt") {
          const [input] = Schema.decodeUnknownSync(InputsSchema)(
            (await table.call("read_battle_state", {})).json,
          ).chatGptBattleOperations.inputs;
          expect(input.instructions).toContain(KNOWN_WILLING_INSTRUCTION);
          expect(JSON.stringify(input.fillSchema)).toContain(
            '"spellTargetKnownWilling"',
          );
        }
        const touch = (targetId: string) =>
          copyOf(question, "targetSpatialFactRequest", { targetId });
        // refused-fact: the ally is willing, but the touch fact names the Wizard.
        const willing = {
          kind: "spellTargetKnownWilling",
          casterId: WIZARD,
          targetId: ALLY,
          sourceProcedureRef: touch(ALLY).sourceProcedureRef,
        };
        await refuses(table, question, [
          [{ value: ALLY }, TOUCH_REFUSAL],
          [
            { value: ALLY, spatialFacts: [touch(ALLY)] },
            "Spell target must be willing: its answer needs a spellTargetKnownWilling fact.",
          ],
          [
            {
              value: ALLY,
              spatialFacts: [
                // refused-fact: the ally stands behind Total Cover.
                { ...touch(ALLY), cover: "total" },
                willing,
              ],
            },
            "Spell target must be a combatant within the selected spell's supported range.",
          ],
          [
            { value: ALLY, spatialFacts: [touch(WIZARD), willing] },
            TOUCH_REFUSAL,
          ],
          [
            {
              value: ALLY,
              spatialFacts: [
                touch(ALLY),
                willing,
                casterTargets(question, ALLY),
              ],
            },
            'The question \\"Familiar touch delivery target\\" doesn\'t ask for spellTarget.',
          ],
        ]);
        await cancels(table);

        const before = await armorClassOf(table, ALLY);
        const cast = await table.act(casts(spell), [
          connects,
          touchesThroughFamiliar(ALLY),
        ]);
        expect(cast.operation.result.result?.tag).toBe("resolved");
        expect(reactionIsAvailable(cast, FAMILIAR)).toBe(false);
        // "the target's base AC becomes 13 plus its Dexterity modifier": the
        // apprentice's Dexterity is 14, and it wears no armor.
        expect(before).toBe(10 + 2);
        expect(await armorClassOf(table, ALLY)).toBe(13 + 2);
        await table.goesOn();
      });
    });
  },
);
