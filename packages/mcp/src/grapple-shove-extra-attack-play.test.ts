import { combatantId } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  legalFighterBuild,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { wizardLevelPathScenario } from "../../character-creation-runtime/src/wizard-level-path-scenario.test-support.ts";
import {
  attacksFrom,
  declines,
  misses,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Battle,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";

const FIGHTER = "fighter";
const WIZARD = "wizard";
const SKELETON = "skeleton";

/** Whether the sheet has the history of its creation, which a session keeps. */
const hasCreationHistory = (
  sheet: ReturnType<typeof characterSheet>["sheet"],
): sheet is CharacterSheet => sheet.build.development !== undefined;

/** A created Fighter 5 and Wizard 8 against a Skeleton. */
function fighterWizardAndSkeleton(): Battle {
  const characters = [
    characterSheet({
      characterIdText: "character:fighter",
      combatantId: combatantId(FIGHTER),
      build: legalFighterBuild(5),
      initiative: 20,
    }),
    characterSheet({
      characterIdText: "character:wizard",
      combatantId: combatantId(WIZARD),
      build: createClassLevelPathBuild(wizardLevelPathScenario, unitLibrary, 8),
      initiative: 15,
      unitLibrary,
    }),
  ];
  return {
    session: battleSessionFromSheets({
      battleIdText: "battle:grapple-shove-extra-attack",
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

/** The Skeleton is within the Fighter's reach for a Grapple or a Shove. */
const reaches: Answer = (hole) =>
  hole.kind !== "targetChoice" || hole.attack !== undefined
    ? undefined
    : hole.label === "Grapple target"
      ? {
          value: SKELETON,
          spatialFacts: [
            {
              kind: "grappleTargetWithinReach",
              grapplerId: FIGHTER,
              targetId: SKELETON,
            },
          ],
        }
      : hole.label === "Shove target"
        ? {
            value: SKELETON,
            spatialFacts: [
              {
                kind: "shoveTargetWithinReach",
                shoverId: FIGHTER,
                targetId: SKELETON,
              },
            ],
          }
        : undefined;

const RelationshipRequestSchema = Schema.Struct({
  relationshipFactRequest: Schema.optionalKey(
    Schema.Struct({ kind: Schema.String, actorId: Schema.String }),
  ),
});

/** The Skeleton is the Fighter's enemy, if the question asks. */
const enemyFacts = (hole: Unknown) => {
  const request = Schema.decodeUnknownSync(RelationshipRequestSchema)(
    hole,
  ).relationshipFactRequest;
  return request?.kind === "savingThrowTargetIsEnemy"
    ? {
        relationshipFacts: [
          {
            kind: "savingThrowTargetIsEnemy",
            actorId: request.actorId,
            targetId: SKELETON,
            targetIsEnemy: true,
          },
        ],
      }
    : {};
};
type Unknown = Parameters<Answer>[0];

/** The Skeleton fails its save against the Grapple, without a roll. */
const isGrappled: Answer = (hole) =>
  hole.kind === "grappleOutcome"
    ? {
        value: { succeeded: false, withoutRoll: true },
        ...enemyFacts(hole),
      }
    : undefined;

/** The Skeleton succeeds on its save against the Shove, without a roll. */
const resistsShove: Answer = (hole) =>
  hole.kind === "shoveOutcome"
    ? { value: { succeeded: true, withoutRoll: true }, ...enemyFacts(hole) }
    : undefined;

const missesThroughShield: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? { value: { total: 14, d20TestRoll: { tag: "single", naturalD20: 9 } } }
    : undefined;

const withLongsword = ({ summary }: { readonly summary: string }) =>
  summary.includes("with Longsword");
const UNARMED_STRIKE = "Take the Attack action with Unarmed Strike.";
const withUnarmedStrike = ({ summary }: { readonly summary: string }) =>
  summary === UNARMED_STRIKE;
const isAttack = ({ label }: { readonly label: string }) =>
  label === "Attack" || label.startsWith("Unarmed Strike");

async function attackSummaries(table: Table) {
  return (await table.acts()).filter(isAttack).map(({ summary }) => summary);
}

const AvailableCancellationSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  arguments: JsonSchema,
});
const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.optionalKey(AvailableCancellationSchema),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      cancellation: Schema.optionalKey(AvailableCancellationSchema),
    }),
  ),
});

// rules-glossary.md (Attack [Action]): "When you take the Attack action, you
// can make one attack roll with a weapon or an Unarmed Strike."
// classes.md (Fighter, Extra Attack): "You can attack twice instead of once
// whenever you take the Attack action on your turn."
describe.each(SURFACES)("a Fighter 5's battle on the %s surface", (surface) => {
  it("attacks with the Longsword after a Shove and after a Grapple, through Shield, until the battle ends", async () => {
    await Table.play(surface, fighterWizardAndSkeleton(), async (table) => {
      const shoved = await table.act(
        ({ label }) => label === "Unarmed Strike (Shove)",
        [reaches, resistsShove],
      );
      expect(shoved.operation.result.result?.tag).toBe("resolved");
      expect(await attackSummaries(table)).toContain(
        "Take the Attack action with Longsword.",
      );
      const struck = await table.act(withLongsword, [
        attacksFrom(SKELETON, 5),
        misses,
        declines,
      ]);
      expect(struck.operation.result.result?.tag).toBe("resolved");
      // The Shove and the Longsword are the two attacks of the action.
      expect(await attackSummaries(table)).toEqual([]);
      await table.endTurn();
      await table.endTurn();

      // The Skeleton's 14 hits the Wizard's AC; with Shield it misses.
      const hit = await table.act(
        ({ summary }) => summary.includes("with Shortsword"),
        [attacksFrom(WIZARD, 5), missesThroughShield, declines],
      );
      expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
      const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
      expect(reactionIsAvailable(shielded, WIZARD)).toBe(false);
      expect(hitPointsOf(shielded, WIZARD)).toBe(hitPointsOf(hit, WIZARD));
      await table.endTurn();

      const grappled = await table.act(
        ({ label }) => label === "Unarmed Strike (Grapple)",
        [reaches, isGrappled],
      );
      expect(grappled.operation.result.result?.tag).toBe("resolved");
      // The Grapple stowed the Longsword to free a hand.
      expect(await attackSummaries(table)).toContain(UNARMED_STRIKE);
      await table.act(withUnarmedStrike, [
        attacksFrom(SKELETON, 5),
        misses,
        declines,
      ]);
      expect(await attackSummaries(table)).toEqual([]);
      await table.goesOn();
    });
  });

  it("refuses a wrong target for the attack after a Grapple, then cancels it and the battle ends", async () => {
    await Table.play(surface, fighterWizardAndSkeleton(), async (table) => {
      await table.act(
        ({ label }) => label === "Unarmed Strike (Grapple)",
        [reaches, isGrappled],
      );
      await expect(
        table.act(withUnarmedStrike, [attacksFrom("nobody", 5)]),
      ).rejects.toThrow(
        "Attack target must be another combatant in this battle.",
      );
      const state = await table.call("read_battle_state", {});
      const cancellation = Schema.decodeUnknownSync(CancellationSchema)(
        state.json,
      );
      const cancelled = await table.call("cancel_battle_action", {
        ...(
          cancellation.operation.result.actionCancellation ??
          cancellation.chatGptBattleOperations?.cancellation
        )?.arguments,
      });
      expect(cancelled.refused).toBe(false);
      expect(cancelled.text).toContain("battleActionCancelled");
      // The cancelled attack is still the Fighter's to make.
      expect(await attackSummaries(table)).toContain(UNARMED_STRIKE);
      await table.goesOn();
    });
  });
});
