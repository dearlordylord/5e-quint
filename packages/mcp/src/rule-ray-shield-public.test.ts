import { Result } from "effect";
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
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";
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

/** What a server without the implementation says to the saved game. */
function withoutTheRay(path: string) {
  const opened = openSqlitePlaySessionRepository(
    path,
    createMcpApplicationServices(),
  );
  if (Result.isFailure(opened)) return opened.failure.message;
  opened.success.close();
  return "opens";
}
const MISSING = "The selected procedure dependency is unavailable.";
const REPLAY_REFUSED =
  "Saved pending Battle transaction does not replay to an input frontier.";
/** After each line of `shielded`. The Ray is pinned until the turn's act ends. */
const refusals = [
  "opens",
  MISSING,
  MISSING,
  REPLAY_REFUSED,
  REPLAY_REFUSED,
  "opens",
  "opens",
  "opens",
  "opens",
];

test.each(SURFACES)(
  "%s: every question of the rule file's Shield is answered in a new process",
  { timeout: 900_000 },
  async (surface) => {
    await inSavedPlayDirectory(async (path) => {
      let playSessionId: string | undefined;
      const pids = new Set<number>();
      async function inNewProcess<A>(game: (table: Table) => Promise<A>) {
        const { client, pid } = await connectRuleRayProcess(surface, path);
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

      let expected = await inNewProcess(async (table) => {
        await startFight(table);
        return look(table);
      });
      const game = shielded(expected.armorClass);
      const refused: string[] = [];
      for (const line of game) {
        const before = expected;
        expected = await inNewProcess(async (table) => {
          expect(await look(table)).toEqual(before);
          await line.step(table, surface);
          return look(table);
        });
        expect(expected).toEqual(after(before, line));
        refused.push(withoutTheRay(path));
      }
      expect(refused).toEqual(refusals);
      expect(pids.size).toBe(1 + game.length);
    });
  },
);
