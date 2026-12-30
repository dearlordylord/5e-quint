import { expect, test } from "vitest";
import { resolveCoreReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { shieldRay } from "../../battle-runtime/src/lab1349-paid-owner/rule-ray.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { Table } from "./damage-reaction-table.test-support.ts";
import {
  SHIELD,
  connectRuleRayProcess,
  look,
  startFight,
  steps,
  type Step,
} from "./rule-ray-shield-public.test-support.ts";
import { inSavedPlayDirectory } from "./saved-play-directory.test-support.ts";
import { rayResolver } from "./selected-ray-mcp.test-support.ts";
import { SURFACES } from "./surface-connection.test-support.ts";
import {
  FIGHTER,
  WIZARD_A,
  WIZARD_B,
} from "./two-core-rays-public.test-support.ts";

type Seen = Awaited<ReturnType<typeof look>>;
type Line = {
  readonly step: Step;
  readonly then: Partial<Seen>;
  readonly harm?: number;
};
const after = (before: Seen, { then, harm = 0 }: Line): Seen => ({
  ...before,
  ...then,
  hp: before.hp - harm,
});

/** The held Ray would hit by one. Shield also stops the turn's own Ray. */
const shielded = (ac: number): readonly Line[] => [
  {
    step: steps.castTurnRay,
    then: { asks: "spellCast", offers: ["releaseReadiedSpell"] },
  },
  { step: steps.releaseHeldRay, then: { asks: "targetChoice", offers: [] } },
  { step: steps.aimHeldRay, then: { asks: "attackRoll" } },
  {
    step: steps.heldRayComesTo(ac + 1),
    then: { asks: "attackHit", offers: [SHIELD] },
  },
  {
    step: steps.castShield,
    then: {
      asks: "attackRoll",
      offers: [],
      armorClass: ac + 5,
      reaction: false,
    },
  },
  { step: steps.turnRayComesTo(ac + 4), then: { asks: "acts" } },
  {
    step: steps.endTurn,
    then: { turn: FIGHTER, armorClass: ac, reaction: true },
  },
  { step: steps.endTurn, then: { turn: WIZARD_A } },
  // It would miss by five if Shield still counted.
  { step: steps.castRayComingTo(ac), then: { asks: "acts" }, harm: 1 },
];

/** Neither Ray hits, so nobody is asked anything. */
const missed = (ac: number): readonly Line[] => [
  ...shielded(ac).slice(0, 3),
  { step: steps.heldRayComesTo(ac - 1), then: { asks: "attackRoll" } },
  { step: steps.turnRayComesTo(ac - 1), then: { asks: "acts" } },
];

const rays = [
  {
    name: "Core with native Shield",
    implementationId: "lab1349/rule-ray-shield-public-core",
    resolve: resolveCoreReadiedSpell,
  },
  { name: "Shield from its rule file", ...shieldRay },
];

test.each(
  SURFACES.flatMap((surface) =>
    rays.flatMap((ray) =>
      [
        { play: "Shield answers the hit and counts later", lines: shielded },
        { play: "a miss offers nothing", lines: missed },
      ].map((game) => ({ ...game, surface, ray, name: ray.name })),
    ),
  ),
)(
  "$surface: $play ($name)",
  { timeout: 200_000 },
  async ({ surface, ray, lines }) => {
    let calls = 0;
    const services = createMcpApplicationServices({
      selectOfferedInterruptProcedure: (subject) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "releaseReadiedSpell"
          ? ray.implementationId
          : undefined,
      battleProcedureDependencies: new Map([
        [
          ray.implementationId,
          rayResolver(
            () => false,
            (input, options) => {
              calls += 1;
              return ray.resolve(input, options);
            },
          ),
        ],
      ]),
    });
    await Table.open(
      surface,
      async (table) => {
        await startFight(table);
        let expected = await look(table);
        expect(expected).toMatchObject({ turn: WIZARD_B, reaction: true });
        for (const line of lines(expected.armorClass)) {
          await line.step(table, surface);
          expected = after(expected, line);
          expect(await look(table)).toEqual(expected);
        }
        expect(calls).toBeGreaterThan(0);
      },
      undefined,
      services,
    );
  },
);

test.each(SURFACES)(
  "%s: every question of the rule file's Shield is answered in a new process, and one without it refuses",
  { timeout: 600_000 },
  async (surface) => {
    await inSavedPlayDirectory(async (path) => {
      let playSessionId: string | undefined;
      const pids = new Set<number>();
      async function inNewProcess<A>(
        has: "installed" | "absent",
        game: (table: Table) => Promise<A>,
      ) {
        const { client, pid } = await connectRuleRayProcess(surface, path, has);
        pids.add(pid);
        try {
          return await Table.throughClient(
            surface,
            client,
            async (table) => {
              const result = await game(table);
              ({ playSessionId } = table.connection);
              return result;
            },
            playSessionId,
          );
        } finally {
          await client.close();
        }
      }

      let expected = await inNewProcess("installed", async (table) => {
        await startFight(table);
        return look(table);
      });
      const game = shielded(expected.armorClass);
      for (const [index, line] of game.entries()) {
        const before = expected;
        expected = await inNewProcess("installed", async (table) => {
          expect(await look(table)).toEqual(before);
          await line.step(table, surface);
          return look(table);
        });
        expect(expected).toEqual(after(before, line));
        // From the release to the end of the turn's own Ray the save needs it.
        const needsRay = index >= 1 && index <= 4;
        const refusal = await inNewProcess("absent", (table) =>
          table.call("read_battle_state", {}),
        ).catch((error: unknown) => ({ refused: true, text: String(error) }));
        expect({ index, refused: refusal.refused }).toEqual({
          index,
          refused: needsRay,
        });
      }
      expect(pids.size).toBe(1 + 2 * game.length);
    });
  },
);
