// SRD 5.2.1 classes.md:5665, Channel Divinity: "You can use this class's Channel
// Divinity twice. You regain one of its expended uses when you finish a Short
// Rest [...]. You gain an additional use when you reach Paladin level 11."
// The tools make the Paladin, and each battle spends one use on Divine Sense,
// from the act the tools offer to end_battle, until it isn't offered.
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { describe, expect, it } from "vitest";
import {
  createAndFinalizeOrcPaladin,
  retainAcceptancePlaySessionAccess,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { SURFACES, Table } from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const DRAFT = "draft:channel-divinity-paladin";
const PALADIN = `character:${encodeURIComponent(DRAFT)}`;

/** One battle: whether Divine Sense was offered, and used. */
async function sensesInBattle(table: Table, battle: string): Promise<boolean> {
  await table.played("start_battle", {
    battleId: `battle:channel-divinity-${battle}`,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: PALADIN,
        combatantId: "paladin",
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_zombie",
        combatantId: "zombie",
        initiative: 12,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  const isDivineSense = ({ label }: { readonly label: string }) =>
    label === "Divine Sense";
  const offered = (await table.acts()).some(isDivineSense);
  if (offered) await table.act(isDivineSense, []);
  await table.goesOn();
  return offered;
}

/** How many battles in a row offer Divine Sense. */
async function usesLeft(table: Table, stage: string): Promise<number> {
  let uses = 0;
  while (await sensesInBattle(table, `${stage}-${uses}`)) uses += 1;
  return uses;
}

describe.each(SURFACES)("Channel Divinity on the %s surface", (surface) => {
  it.each([
    { level: 10, uses: 2 },
    { level: 11, uses: 3 },
  ])(
    "gives a created Paladin $level $uses uses, and one of them back on a Short Rest",
    { timeout: 300_000 },
    async ({ level, uses }) => {
      await Table.open(surface, async (table) => {
        const { client, playSessionId } = table.connection;
        retainAcceptancePlaySessionAccess(client, { playSessionId });
        expect(
          await createAndFinalizeOrcPaladin(client, DRAFT, level),
        ).toMatchObject({ finalization: { tag: "ready" } });
        expect(await usesLeft(table, "fresh")).toBe(uses);

        const rested = await table.call(
          surface === "chatgpt"
            ? "complete_short_rest"
            : "apply_character_session_operation",
          {
            characterId: PALADIN,
            operation: {
              kind: "completeShortRest",
              restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
            },
          },
        );
        expect(rested.refused, rested.text).toBe(false);
        expect(await usesLeft(table, "rested")).toBe(1);
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
