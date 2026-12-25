// The Push mastery between a grappler and the creature it holds.
// .references/srd-5.2.1/rules-glossary.md:842 (Ending a Grapple): "The condition
// also ends if [...] the distance between the Grappled target and the grappler
// exceeds the grapple's range." equipment.md:104 (Push): "you can push the
// creature up to 10 feet straight away from yourself if it is Large or smaller."
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  attacksFrom,
  declines,
  hits,
  keepsListedOrder,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  longswordFighterScenario,
  tacticalMasterAndBerserker,
  tenFeet,
} from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  FIGHTER,
  SURFACES,
  Table,
  ifAsked,
} from "./damage-reaction-table.test-support.ts";
import { forcedMovement } from "./push-answers.test-support.ts";

const BUGBEAR = "bugbear";

/** A Bugbear Warrior, on its turn before that of a Fighter 10 with Tactical Master. */
const bugbearAndTacticalMaster = () =>
  battleOf({
    battleIdText: "battle:grabbed",
    characters: [
      characterSheet({
        characterIdText: "character:fighter",
        combatantId: combatantId(FIGHTER),
        build: createClassLevelPathBuild(
          longswordFighterScenario,
          unitLibrary,
          10,
        ),
        initiative: 10,
        unitLibrary,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId(BUGBEAR),
        20,
        srdStatBlock(statBlockId("stat_block_bugbear_warrior")),
      ),
    ],
  });

/** The Champion's Heroic Warrior asks at the start of its turn. */
const declinesInspiration: Answer = (hole) =>
  hole.kind === "turnStartHeroicInspirationChoice"
    ? { value: "decline" }
    : undefined;

const GrappleTargetSchema = Schema.Struct({
  label: Schema.Literal("Grapple target"),
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});

/** The Fighter grapples the Berserker with an Unarmed Strike. */
const fighterGrapples = async (table: Table): Promise<Played> => {
  await table.act(({ label }) => label === "Start Turn", [declinesInspiration]);
  return table.act(
    ({ label }) => label === "Unarmed Strike (Grapple)",
    [
      (hole) =>
        Schema.is(GrappleTargetSchema)(hole)
          ? {
              value: BARBARIAN,
              spatialFacts: [
                { ...hole.targetSpatialFactRequest, targetId: BARBARIAN },
              ],
            }
          : undefined,
      (hole) =>
        hole.kind === "grappleOutcome"
          ? { value: { succeeded: false, withoutRoll: true } }
          : undefined,
    ],
  );
};

/** The Bugbear grabs the Fighter, whose turn starts then. */
const bugbearGrabs = async (table: Table): Promise<Played> => {
  const grabbed = await table.act(
    ({ summary }) => summary.includes("with Grab"),
    [attacksFrom(FIGHTER, 5), hits, rollsTwos],
  );
  await table.act(({ label }) => label === "End Turn", [declinesInspiration]);
  return grabbed;
};

const PushedHoleSchema = Schema.Struct({
  pushRequest: Schema.Record(Schema.String, Schema.Unknown),
});

/** The Fighter hits a creature 5 feet away and pushes it so many feet. */
const pushes = (
  table: Table,
  targetId: string,
  distanceFeet: number,
  ...first: readonly Answer[]
) =>
  table.act(
    ({ summary }) => summary.includes("with Longsword"),
    [
      ...first,
      attacksFrom(targetId, 5),
      (hole) =>
        hole.label === "Tactical Master mastery replacement"
          ? { value: "push" }
          : undefined,
      (hole) => (hole.label === "Use Push" ? { value: "use" } : undefined),
      (hole) =>
        Schema.is(PushedHoleSchema)(hole)
          ? {
              value: targetId,
              spatialFacts: [
                forcedMovement(hole.pushRequest, {
                  kind: "pushed",
                  distanceFeet,
                  destinationId: "pushed-away",
                  provokesOpportunityAttacks: false,
                }),
              ],
            }
          : undefined,
      ifAsked(hits),
      keepsListedOrder,
      rollsTwos,
      ifAsked(declines),
    ],
  );

const critically: Answer = (hole) =>
  hole.kind === "attackRoll"
    ? {
        value: { total: 28, d20TestRoll: { tag: "single", naturalD20: 20 } },
      }
    : undefined;

/** The Fighter walks around the creature it holds, and stays beside it. */
const walksAround: readonly Answer[] = [
  (hole) =>
    hole.label === "Remarkable Athlete" ? { value: "use" } : undefined,
  (hole) =>
    hole.kind === "movement" ? { value: tenFeet("walk", []) } : undefined,
];

const creature = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  );

describe.each(SURFACES)("a push in a grapple on the %s surface", (surface) => {
  describe.each([
    {
      grappler: "the pusher, who reaches 5 feet,",
      battle: tacticalMasterAndBerserker,
      grapples: fighterGrapples,
      pushed: BARBARIAN,
      held: BARBARIAN,
      pushFeet: { within: 0, beyond: 5 },
    },
    {
      // monsters-A-Z.md, Bugbear Warrior, Grab: "reach 10 ft."
      grappler: "the pushed creature, which reaches 10 feet,",
      battle: bugbearAndTacticalMaster,
      grapples: bugbearGrabs,
      pushed: BUGBEAR,
      held: FIGHTER,
      pushFeet: { within: 5, beyond: 10 },
    },
  ])("$grappler grapples", ({ battle, grapples, pushed, held, pushFeet }) => {
    it("ends the grapple beyond its range", async () => {
      await Table.play(surface, battle(), async (table) => {
        const before = creature(await grapples(table), held);
        expect(before?.conditions).toContain("grappled");
        expect(before?.movement.speedFeet).toBe(0);
        const struck = await pushes(table, pushed, pushFeet.beyond);
        const after = creature(await table.passes(struck, []), held);
        expect(after?.conditions).not.toContain("grappled");
        expect(after?.movement.speedFeet).toBeGreaterThan(0);
        await table.goesOn();
      });
    });

    it("leaves the grapple within its range", async () => {
      await Table.play(surface, battle(), async (table) => {
        await grapples(table);
        const struck = await pushes(table, pushed, pushFeet.within);
        const after = creature(await table.passes(struck, []), held);
        expect(after?.conditions).toContain("grappled");
        expect(after?.movement.speedFeet).toBe(0);
        await table.goesOn();
      });
    });
  });

  // classes.md:4874 (Remarkable Athlete): "immediately after you score a Critical
  // Hit, you can move up to half your Speed without provoking Opportunity Attacks."
  it("ends the grapple of a pusher who moved after the hit", async () => {
    await Table.play(surface, tacticalMasterAndBerserker(), async (table) => {
      await fighterGrapples(table);
      const struck = await pushes(
        table,
        BARBARIAN,
        5,
        critically,
        ...walksAround,
      );
      const after = creature(await table.passes(struck, []), BARBARIAN);
      expect(after?.conditions).not.toContain("grappled");
      await table.goesOn();
    });
  });
});
