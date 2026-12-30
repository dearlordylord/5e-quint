// spells.md:2902, Grease: "A creature that enters the area or ends its turn there
// must also succeed on that save or fall Prone." spells.md:2526, Flaming Sphere:
// "Any creature that ends its turn within 5 feet of the sphere makes a Dexterity
// saving throw". rules-glossary.md:1297: the person whose turn it is "decides the
// order in which those things happen", so both do.
// One Wizard's Grease and Flaming Sphere hold another as its turn ends. The game is
// saved and opened between the two saves, and goes on to end_battle.
import { describe, expect, it } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { createsCaster } from "./created-casters.test-support.ts";
import { characterIdOf } from "./created-character-table.test-support.ts";
import { failsSave } from "./damage-reaction-answers.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
  type Answer,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";

const CASTER = "area-caster";
const HELD = "held-wizard";
const NEXT = "next-wizard";
const ROSTER = [CASTER, HELD, NEXT] as const;

const greaseOnNobody: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          area: {
            kind: "persistentAreaSaveConditionArea",
            areaId: "grease",
            originAnchorId: CASTER,
            affectedTargetIds: [],
          },
          outcomes: [],
        },
      }
    : undefined;
const sphereAtAPoint: Answer = (hole) =>
  hole.kind === "spellAreaChoice"
    ? {
        value: {
          kind: "pointOriginSphereDiameterArea",
          areaId: "sphere",
          originAnchor: { kind: "tableSelectedPoint" },
        },
      }
    : undefined;
const rollsOnes: Answer = (hole) =>
  hole.kind === "rolledDice" ? { value: [{ results: [1, 1] }] } : undefined;

async function starts(table: Table) {
  for (const name of ROSTER)
    await createsCaster(table, "wizard9", {
      name,
      alsoPrefers: ["flaming_sphere"],
    });
  await table.played("start_battle", {
    battleId: "battle:turn-end-areas",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: ROSTER.map((id, index) => ({
      kind: "characterSession",
      characterId: characterIdOf(`draft:${id}`),
      combatantId: id,
      initiative: 20 - index,
      ammunitionStocks: [],
    })),
  });
}

describe.each(SURFACES)(
  "a turn that ends in two areas on the %s surface",
  (surface) => {
    it.each(["Grease", "Flaming Sphere"] as const)(
      "%s first: both areas act, with the game opened again between them",
      async (first) => {
        await Table.openSaved(surface, async (table) => {
          await starts(table);
          await table.act(castsSpell("Grease"), [greaseOnNobody]);
          for (const _ of ROSTER) await table.endTurn();
          await table.act(castsSpell("Flaming Sphere"), [sphereAtAPoint]);
          await table.endTurn();
          const checkpoint = async () => {
            const read = await table.played("read_battle_state", {});
            const { combatants, currentActorId } =
              read.operation.result.envelope.checkpoint;
            return {
              acting: currentActorId,
              hitPoints: hitPointsOf(read, HELD),
              prone: combatants
                .find(({ combatantId }) => combatantId === HELD)
                ?.conditions.includes("prone"),
            };
          };
          const before = await checkpoint();
          expect(before).toMatchObject({ acting: HELD, prone: false });
          const hitPoints = before.hitPoints ?? 0;
          const endsTurnIn = async (area: string) =>
            (await table.acts()).filter(
              ({ label, summary }) =>
                `${label} ${summary}`.includes(area) &&
                /ends? (its|the|this) turn/i.test(`${label} ${summary}`),
            );
          const second = first === "Grease" ? "Flaming Sphere" : "Grease";
          const [firstSave] = await endsTurnIn(first);
          if (firstSave === undefined)
            throw new Error(
              `No ${first} in ${JSON.stringify(
                (await table.acts()).map(({ label, summary }) => [
                  label,
                  summary,
                ]),
              )}`,
            );
          await table.act(
            ({ label, summary }) =>
              label === firstSave.label && summary === firstSave.summary,
            [failsSave(HELD), rollsOnes],
          );

          const burned = hitPoints - 2;
          const between = {
            acting: HELD,
            hitPoints: first === "Grease" ? hitPoints : burned,
            prone: first === "Grease",
          };
          expect(await checkpoint()).toEqual(between);
          await table.reopen();
          expect(await checkpoint()).toEqual(between);

          expect(await endsTurnIn(first)).toEqual([]);
          const left = (await table.acts()).map(({ label }) => label);
          expect(left).toContain("End Turn");
          expect(
            left.filter((label) => /^(Move|Dash|Dodge)/.test(label)),
          ).toEqual([]);
          const [secondSave] = await endsTurnIn(second);
          await table.act(
            ({ label, summary }) =>
              label === secondSave?.label && summary === secondSave.summary,
            [failsSave(HELD), rollsOnes],
          );

          expect(await checkpoint()).toEqual({
            acting: NEXT,
            hitPoints: burned,
            prone: true,
          });
          const ended = await table.call("end_battle", {});
          expect(ended.refused, ended.text).toBe(false);
        });
      },
      SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
    );
  },
);
