// A spell that needs "a creature you can see", played through the tools on both
// surfaces: what the question says, what is refused, and that the question
// stays open for another target, also in a saved game. The rule itself is in
// battle-runtime/src/spell-target-sight.test.ts.
import {
  BattleProcedureExecutionRef,
  CombatantId,
  combatantId,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { MovementFeet, movementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { withSightConditions } from "../../battle-runtime/src/creature-sight-cases.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import { rollsSpellDamage } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Battle,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";
import { spellTargetFact } from "./spell-dialogue/target-facts.test-support.ts";

const WIZARD = "wizard";
const SKELETON = "skeleton";
const UNSEEN = "unseen-skeleton";

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

/** A created Wizard 8, a Skeleton and an Invisible Skeleton. */
function wizardAndUnseenSkeleton(wizard: { blinded?: true } = {}): Battle {
  const caster = characterSheet({
    characterIdText: "character:wizard",
    combatantId: combatantId(WIZARD),
    build: createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 8),
    initiative: 20,
    unitLibrary,
  });
  const skeleton = srdStatBlock(statBlockId("stat_block_skeleton"));
  return {
    session: withSightConditions(
      battleSessionFromSheets({
        battleIdText: "battle:spell-target-sight",
        characters: [caster],
        monsters: [
          monsterBattleInput(combatantId(SKELETON), 10, skeleton),
          monsterBattleInput(combatantId(UNSEEN), 8, skeleton),
        ],
      }),
      { ...wizard, targetInvisible: true },
      { observerId: combatantId(WIZARD), targetId: combatantId(UNSEEN) },
    ),
    sheets: hasCreationHistory(caster.sheet) ? [caster.sheet] : [],
  };
}

const LIT = { hasSightLine: true, illumination: "brightLight" } as const;
const FOG = { ...LIT, obscuredBy: "heavyObscurement" } as const;

const OpenedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({ holes: Schema.Array(JsonSchema) }),
      }),
    }),
  }),
});

type Place = Parameters<typeof spellTargetFact>[2];
const DartsSchema = Schema.Struct({
  holeId: Schema.String,
  allocationCount: Schema.Finite,
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: CombatantId,
    sourceProcedureRef: BattleProcedureExecutionRef,
    rangeFeet: MovementFeet,
    visibility: Schema.Literal("requiresSight"),
  }),
});

/** Casts Magic Missile at level 1 and returns how to aim its three darts. */
async function aimsMagicMissile(
  table: Table,
  surface: (typeof SURFACES)[number],
) {
  const missile = (await table.acts()).find(casts("Magic Missile"));
  if (missile === undefined) throw new Error("Expected Magic Missile.");
  const [ready] = missile.readyCalls ?? [];
  let questions = missile.initialHoles ?? [];
  if (surface === "chatgpt") {
    const opened = await table.call(
      ready?.tool ?? "cast_spell",
      ready?.arguments ?? {},
    );
    expect(opened.text).toContain(
      "The acting creature must see each chosen target. When distance, cover, the sight line, light or obscurement could stop it, state the table's targetSightFacts, with distanceFeet, for the target on that target's own spatialFacts entry.",
    );
    questions = Schema.decodeUnknownSync(OpenedSchema)(opened.json).operation
      .result.envelope.frontier.holes;
  }
  const darts = questions.find(({ kind }) => kind === "spellTargetAllocation");
  expect(darts).toMatchObject({
    choices: [WIZARD, SKELETON],
    spellTargetSpatialFactRequest: { visibility: "requiresSight" },
    targetSightRequest: {
      kind: "actorSeesTarget",
      actorId: WIZARD,
      sightFactsRequiredFor: [],
    },
  });
  const { holeId, allocationCount, spellTargetSpatialFactRequest } =
    Schema.decodeUnknownSync(DartsSchema)(darts);
  return (targetId: string, facts: Place = {}) =>
    table.answer(missile.subject, {
      kind: "spellTargetAllocation",
      holeId,
      value: { allocations: [{ targetId, count: allocationCount }] },
      spatialFacts: [
        spellTargetFact(
          spellTargetSpatialFactRequest,
          combatantId(targetId),
          facts,
        ),
      ],
    });
}

const refusal = (
  played: Awaited<ReturnType<Awaited<ReturnType<typeof aimsMagicMissile>>>>,
) => {
  const { result } = played.operation.result;
  return result !== undefined && "message" in result ? result.message : result;
};

// spells.md, "Magic Missile": "Each dart strikes a creature of your choice that
// you can see within range." Its range is 120 feet.
describe.each(SURFACES)("Magic Missile on the %s surface", (surface) => {
  it("strikes only what the Wizard sees, and asks again after each refusal", async () => {
    await Table.playSaved(surface, wizardAndUnseenSkeleton(), async (table) => {
      const aims = await aimsMagicMissile(table, surface);
      expect(refusal(await aims(UNSEEN))).toMatch(
        /can't see unseen-skeleton.*no fact of the table changes that/,
      );
      expect(
        refusal(
          await aims(SKELETON, {
            distanceFeet: movementFeet(30),
            targetSightFacts: FOG,
          }),
        ),
      ).toMatch(/can't see skeleton.*targetSightFacts/);
      await table.reopen();
      expect(
        refusal(
          await aims(SKELETON, {
            distanceFeet: movementFeet(125),
            targetSightFacts: LIT,
          }),
        ),
      ).toMatch(/125 feet, past the spell's supported range of 120 feet/);
      const struck = await table.settle(
        await aims(SKELETON, {
          distanceFeet: movementFeet(30),
          targetSightFacts: LIT,
        }),
        [rollsSpellDamage(1, 1, 1)],
      );
      expect(struck.operation.result.result?.tag).toBe("resolved");
      await table.goesOn();
    });
  });

  it("is only offered to a Blinded Wizard to ready", async () => {
    await Table.play(
      surface,
      wizardAndUnseenSkeleton({ blinded: true }),
      async (table) => {
        // Readying it names no target yet.
        const offered = (await table.acts()).filter(casts("Magic Missile"));
        expect(offered).not.toEqual([]);
        for (const { label } of offered)
          expect(label).toBe("Ready Magic Missile");
        await table.goesOn();
      },
    );
  });
});
