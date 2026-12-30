import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, it } from "vitest";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  castsAt,
  hits,
  inTurn,
  keepsConcentration,
  losesConcentration,
  rollsSpellDamage,
} from "./damage-reaction-answers.test-support.ts";
import {
  battleOf,
  ogre,
  withHitPoints,
} from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";

const RAY_CASTER = "ray-caster";

const interruptedTouchBattle = () =>
  withHitPoints(
    battleOf({
      battleIdText: "battle:completed-concentration-save",
      characters: [
        { id: RAY_CASTER, initiative: 20 },
        { id: CASTER, initiative: 15 },
      ].map(({ id, initiative }) =>
        characterSheet({
          characterIdText: `character:${id}`,
          combatantId: combatantId(id),
          initiative,
          unitLibrary,
          build: levelFiveWizardBuild({
            preparedSpells: [
              "vampiric_touch",
              "magic_missile",
              "mage_armor",
              "detect_magic",
              "thunderwave",
              "ray_of_sickness",
              "sleep",
              "misty_step",
              "burning_hands",
            ].map(unitId),
          }),
        }),
      ),
      monsters: [ogre(OGRE, 10)],
    }),
    CASTER,
    18,
  );

describe.each(SURFACES)(
  "a completed Concentration save on the %s surface",
  (surface) => {
    it.each([
      ["maintained", keepsConcentration],
      ["lost", losesConcentration],
    ] as const)(
      "is refused while Vampiric Touch asks for damage after Concentration is %s",
      async (_concentration, saveAnswer) => {
        await Table.play(surface, interruptedTouchBattle(), async (table) => {
          await table.act(
            ({ summary }) =>
              summary.startsWith("Ready Ray of Frost for an attack hit."),
            [],
          );
          await table.endTurn();
          const offered = await table.act(castsSpell("Vampiric Touch"), [
            castsAt(OGRE, undefined, { distanceFeet: 5 }),
            hits,
          ]);
          expect(offeredCommands(offered)).toContain("releaseReadiedSpell");

          let completedSave: Json | undefined;
          const completesSave: Answer = (hole) => {
            const answer = saveAnswer(hole);
            if (answer !== undefined)
              completedSave = {
                kind: hole.kind,
                holeId: hole.holeId,
                ...answer,
              };
            return answer;
          };
          const repeatsSaveInsteadOfDamage: Answer = (hole) => {
            if (hole.kind !== "rolledDice") return undefined;
            if (completedSave === undefined)
              throw new Error("The Ray's Concentration save was never asked.");
            return completedSave;
          };
          await expect(
            table.react(offered, "releaseReadiedSpell", [
              inTurn(
                castsAt(CASTER, undefined, { distanceFeet: 30 }),
                hits,
                rollsSpellDamage(2, 2),
                completesSave,
                repeatsSaveInsteadOfDamage,
              ),
            ]),
          ).rejects.toThrow("BATTLE_FILL_HOLE_MISMATCH");

          const pending = await table.played("read_battle_state", {});
          expect(
            pending.operation.result.envelope.frontier.holes?.map(
              ({ kind }) => kind,
            ),
          ).toEqual(["rolledDice"]);
          expect(hitPointsOf(pending, CASTER)).toBe(14);
          expect(hitPointsOf(pending, OGRE)).toBe(68);
          const finished = await table.settle(pending, [
            rollsSpellDamage(1, 2, 3),
          ]);
          expect(hitPointsOf(finished, CASTER)).toBe(17);
          expect(hitPointsOf(finished, OGRE)).toBe(62);
          await table.goesOn();
        });
      },
    );
  },
);
