// A cast can wait at a Reaction window with what its Metamagic changed: the
// damage type, range, duration or components. The game saved there opens again.
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import { spellSlotInvocationRef } from "../../battle-runtime/src/battle-subjects.ts";
import { requireCharacterSpellProcedureRefForTest } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { says } from "./cancelled-battle-action.test-support.ts";
import {
  castsAt,
  hits,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Battle,
  CASTER,
  OGRE,
  type Json,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { WIZARD, sorcerer } from "./impossible-spell-battle.test-support.ts";

/** A Wizard with Counterspell and a Sorcerer with this Metamagic, in this order. */
const wizardAndSorcerer = (
  metamagic: string,
  wizardInitiative: number,
): Battle =>
  battleOf({
    battleIdText: "battle:saved-casts",
    characters: [
      {
        id: CASTER,
        initiative: 20,
        build: sorcerer(
          [metamagic, "sorcerer_careful_spell"],
          ["enlarge_reduce", "fly"],
        ),
      },
      {
        id: WIZARD,
        initiative: wizardInitiative,
        build: levelFiveWizardBuild({
          preparedSpells: ["shield", "counterspell", "mage_armor"].map(unitId),
        }),
      },
    ].map(({ id, ...character }) =>
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: combatantId(id),
        unitLibrary,
        ...character,
      }),
    ),
    monsters: [ogre(OGRE, 10)],
  });

/** Casts Light on a stone 30 feet away. */
const lightsAStone: Answer = (hole) =>
  hole.kind === "objectTargetChoice"
    ? {
        value: "stone",
        spatialFacts: [
          {
            kind: "spellDistantObjectLightTarget",
            casterId: CASTER,
            objectId: "stone",
            sourceProcedureRef: hole.sourceProcedureRef,
            rangeFeet: 30,
            size: "small",
            wornOrCarried: { kind: "nobody" },
          },
        ],
      }
    : undefined;

const castsOnItself = (hole: Json) =>
  says(
    "spellTargetList",
    { targetIds: [CASTER] },
    {
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId: CASTER,
          targetId: CASTER,
          sourceProcedureRef: hole.sourceProcedureRef,
        },
      ],
    },
  )(hole);

const CHANGED_CASTS = [
  {
    act: "Fire Bolt — Transmuted Spell (cold)",
    metamagic: "sorcerer_transmuted_spell",
    answers: [
      castsAt(OGRE, undefined, { distanceFeet: 30 }),
      hits,
      rollsSpellDamage(4, 5),
    ],
    ogreLoses: 9,
  },
  {
    act: "Light — Distant Spell",
    metamagic: "sorcerer_distant_spell",
    answers: [lightsAStone],
    ogreLoses: 0,
  },
  {
    act: "Enlarge/Reduce — Extended Spell",
    metamagic: "sorcerer_extended_spell",
    answers: [castsAt(CASTER)],
    ogreLoses: 0,
  },
  {
    act: "Fly — Subtle Spell",
    metamagic: "sorcerer_subtle_spell",
    answers: [castsOnItself, castsAt(CASTER)],
    ogreLoses: 0,
  },
] as const;

describe.each(SURFACES)(
  "a saved cast that waits for a Readied spell on the %s surface",
  (surface) => {
    it.each(CHANGED_CASTS)(
      "$act opens again, and is cast",
      async ({ act, metamagic, answers, ogreLoses }) => {
        const battle = wizardAndSorcerer(metamagic, 25);
        await Table.playSaved(surface, battle, async (table) => {
          await table.act(
            ({ summary }) =>
              summary.startsWith("Ready Ray of Frost for a spell cast."),
            [],
          );
          await table.endTurn();
          const seesNobody: Answer = (hole) =>
            hole.kind === "targetSpatialFacts"
              ? { spatialFacts: [] }
              : undefined;
          const offered = await table.act(
            ({ label }) => label === act,
            [seesNobody, ...answers],
          );
          expect(offeredCommands(offered)).toContain("releaseReadiedSpell");
          await table.reopen();
          const cast = await table.passes(offered, answers);
          expect(hitPointsOf(cast, OGRE)).toBe(68 - ogreLoses);
          await table.goesOn();
        });
      },
    );
  },
);

// Only the regular surface offers Counterspell against a cast that isn't a
// Reaction.
describe("a saved cast that waits for Counterspell", () => {
  /** The Wizard sees the Sorcerer cast, near enough for Counterspell. */
  const wizardSees =
    ({ session }: Battle): Answer =>
    (hole) =>
      hole.kind === "targetSpatialFacts"
        ? {
            spatialFacts: [
              {
                kind: "spellCasterWithinReactionRange",
                reactorId: WIZARD,
                casterId: CASTER,
                sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
                  session,
                  combatantId(WIZARD),
                  spellSlotInvocationRef(
                    "counterspell",
                    3,
                    "spellCastInterruptionReaction",
                  ),
                ),
                rangeFeet: 60,
                reactorCanSeeCaster: true,
              },
            ],
          }
        : undefined;

  const saves = (succeeded: boolean) =>
    says("savingThrowOutcome", {
      outcomes: [
        {
          targetId: CASTER,
          succeeded,
          d20TestRoll: { tag: "single", naturalD20: succeeded ? 18 : 2 },
        },
      ],
    });

  it.each([
    ["is declined, and the cast goes on", undefined, 9],
    ["fails, and the cast goes on", saves(true), 9],
    ["ends the cast", saves(false), 0],
  ])("%s", async (_how, save, ogreLoses) => {
    const { act, metamagic, answers } = CHANGED_CASTS[0];
    const battle = wizardAndSorcerer(metamagic, 7);
    await Table.playSaved("regular", battle, async (table) => {
      await expect(
        table.act(({ label }) => label === act, [wizardSees(battle)]),
      ).rejects.toThrow("Nobody answers");
      const seen = await table.played("read_battle_state", {});
      const offered = await table.settle(seen, answers);
      expect(offeredCommands(offered)).toContain("castTriggeredReactionSpell");
      await table.reopen();
      if (save === undefined) await table.passes(offered, answers);
      else {
        await table.react(offered, "castTriggeredReactionSpell", [
          says("targetSpatialFacts", undefined, { spatialFacts: [] }),
          save,
          ...answers,
        ]);
      }
      await table.reopen();
      expect(
        hitPointsOf(await table.played("read_battle_state", {}), OGRE),
      ).toBe(68 - ogreLoses);
      await table.goesOn();
    });
  });
});
