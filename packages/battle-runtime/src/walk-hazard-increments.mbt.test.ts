// The model deals each 5 feet of a walk through Spike Growth by itself; the
// Battle Runtime plays the same answers through its transactions.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  currentActorId,
  zeroHpLifecycleIsTerminal,
} from "./battle-reducer/creature-state-leaves.ts";
import {
  battleId,
  movementFill,
  startBattleSessionRight,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import {
  booleanField,
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintList,
  quintRecordField,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  A,
  C,
  D,
  huntTable,
  person,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";
import { spikeGrowthAreaFill } from "./unit-profile-admission-spell-fill.test-support.ts";

const actions = {
  init: {},
  prepare: {
    saved: mbtPickSchemas.bool,
    walker: mbtPickSchemas.stringLiteral("A", "D"),
    hitPoints: mbtPickSchemas.int,
    temporary: mbtPickSchemas.int,
    holdsRay: mbtPickSchemas.bool,
  },
  walks: {
    before: mbtPickSchemas.int,
    inside: mbtPickSchemas.int,
    after: mbtPickSchemas.int,
  },
  dashes: {},
  rolls: { first: mbtPickSchemas.int, second: mbtPickSchemas.int },
  saves: { keeps: mbtPickSchemas.bool },
  passes: {},
  misses: {},
  hits: { cold: mbtPickSchemas.int },
  savesFromRay: { keeps: mbtPickSchemas.bool },
} as const;

type Preparation = {
  readonly saved: boolean;
  readonly walker: "A" | "D";
  readonly hitPoints: number;
  readonly temporary: number;
  readonly holdsRay: boolean;
};
type Path = {
  readonly before: number;
  readonly inside: number;
  readonly after: number;
};

function createDriver() {
  let table: HuntTable | undefined;
  let walkerId = A;
  const t = () => {
    if (table === undefined) throw new Error("The battle hasn't begun.");
    return table;
  };
  const readyRay = (roll: number) => {
    t().take(C, "releaseReadiedSpell");
    t().spellTarget(C, walkerId);
    t().roll(roll);
  };
  const saves = ({ keeps }: { readonly keeps: boolean }) =>
    t().keepsConcentration(keeps);
  /** The question of the thorns' dice: always one creature's 2d4 for 5 feet. */
  const question = () => {
    const asks = t().asks();
    if (asks !== "rolledDice") return asks;
    const hole = t().hole("rolledDice");
    if (!("areaMovementDistanceDamage" in hole)) return asks;
    const { targetId, distanceFeet, damage } = hole.areaMovementDistanceDamage;
    return `${damage.expr.dice}d${damage.expr.dieSize} for ${distanceFeet} feet of ${targetId}`;
  };
  return {
    init() {
      table = undefined;
    },
    prepare({ saved, walker, hitPoints, temporary, holdsRay }: Preparation) {
      const druidWalks = walker === "D";
      walkerId = druidWalks ? D : A;
      const walks = { tempHp: temporary };
      table = huntTable(
        startBattleSessionRight({
          battleId: battleId("walk-hazard-increments"),
          combatants: [
            person(D, 50, 60, {
              ...spells(["spike_growth"], 2),
              ...(druidWalks ? walks : {}),
            }),
            person(C, 40, 20, spells([], 1, ["ray_of_frost"])),
            person(A, 30, hitPoints, druidWalks ? {} : walks),
          ],
        }),
        saved,
        false,
      );
      table.cast("spike_growth");
      table.answer(spikeGrowthAreaFill(table.hole("spellAreaChoice")));
      table.endTurn(D);
      if (holdsRay) table.cast("ray_of_frost", "ready", "afterDamage");
      table.endTurn(C);
      if (druidWalks) table.endTurn(A);
    },
    walks({ before, inside, after }: Path) {
      t().begin({ tag: "runtimeCommand", actorId: walkerId, command: "move" });
      const hole = t().hole("movement");
      const request = hole.factRequests.find(
        ({ kind }) => kind === "areaDifficultTerrain",
      );
      // Where the spell is over, the table has no spikes to tell of.
      const terrain =
        request?.kind === "areaDifficultTerrain"
          ? {
              areaDifficultTerrain: {
                ...request,
                sources: request.sources.flatMap((source) =>
                  source.kind === "areaMovementDistanceDamage"
                    ? [
                        {
                          ...source,
                          kind: source.kind,
                          damageDistanceFeet: movementFeet(inside),
                        },
                      ]
                    : [],
                ),
              },
            }
          : {};
      const amongSpikes = {
        distanceFeet: inside,
        ...("areaDifficultTerrain" in terrain
          ? { difficultTerrain: "areaDifficultTerrain" as const }
          : {}),
      };
      const past = after === 0 ? [] : [{ distanceFeet: after }];
      t().answer(
        movementFill(hole, {
          path:
            before === 0
              ? testMovementPath(amongSpikes, ...past)
              : testMovementPath(
                  { distanceFeet: before },
                  amongSpikes,
                  ...past,
                ),
          provokedOpportunityAttacks: [],
          ...terrain,
        }),
      );
    },
    dashes: () =>
      t().begin({
        tag: "action",
        actorId: walkerId,
        action: "dash",
        speedKind: "walk",
      }),
    rolls: ({
      first,
      second,
    }: {
      readonly first: number;
      readonly second: number;
    }) => t().damage([first, second]),
    saves,
    passes: () => t().pass(C),
    misses: () => readyRay(5),
    hits({ cold }: { readonly cold: number }) {
      readyRay(18);
      t().damage([cold]);
    },
    savesFromRay: saves,
    getState() {
      if (table === undefined) return { walker: "" };
      const asks = question();
      const save =
        asks === "concentrationSavingThrow"
          ? { dc: Number(t().hole("concentrationSavingThrow").dc) }
          : {};
      const open = { walker: String(walkerId), asks, ...save };
      // Between two answers the battle still stands where the Move or its last
      // Reaction window left it.
      if (asks !== "nothing" && !asks.startsWith("afterDamage?")) return open;
      const walker = t().creature(walkerId);
      const moveNow = t()
        .acts()
        .find(
          ({ subject }) =>
            subject.tag === "runtimeCommand" && subject.command === "move",
        )
        ?.initialHoles.find((hole) => hole.kind === "movement");
      return {
        ...open,
        hp: t().hp(walkerId),
        temporary: Number(walker.tempHp),
        dead: zeroHpLifecycleIsTerminal(walker),
        spent: t().feetSpent(walkerId),
        left:
          asks === "nothing" &&
          moveNow?.kind === "movement" &&
          currentActorId(t().state()) === walkerId
            ? Number(moveNow.movementBudgetFeet)
            : 0,
        moved:
          asks === "nothing"
            ? t()
                .moves()
                .map(({ feet }) => feet)
            : [],
        thorns: t().creature(D).concentration !== null,
        rayHeld: t().state().readiedSpells.has(C),
      };
    },
  };
}

const ASKS: Readonly<Record<string, string>> = {
  Nobody: "nothing",
  Window: `afterDamage? ${C}:releaseReadiedSpell`,
  Save: "concentrationSavingThrow",
  SaveFromRay: "concentrationSavingThrow",
};

function quintBattle(raw: unknown) {
  const battle = quintRecordField(quintStateRecord(raw), "battle");
  const { walker } = battle;
  if (walker === "") return { walker };
  const count = (record: Record<string, unknown>, key: string) =>
    numberFromQuintInt(record[key], key);
  const tag = String(quintRecordField(battle, "question").tag);
  const asks = ASKS[tag] ?? `2d4 for 5 feet of ${String(walker)}`;
  const save =
    asks === "concentrationSavingThrow" ? { dc: count(battle, "dc") } : {};
  const open = { walker, asks, ...save };
  if (tag !== "Nobody" && tag !== "Window") return open;
  const vitals = quintRecordField(battle, "vitals");
  const movement = quintRecordField(battle, "movement");
  const turn = quintRecordField(movement, "turn");
  const hp = count(vitals, "hitPoints");
  const spent = count(movement, "movementSpentFeet");
  return {
    ...open,
    hp,
    temporary: count(vitals, "temporaryHitPoints"),
    dead: booleanField(vitals, "dead"),
    spent,
    left:
      tag === "Nobody" && hp > 0
        ? Math.max(
            0,
            count(movement, "speedFeet") +
              count(turn, "dashMovementBonusFeet") -
              spent,
          )
        : 0,
    moved:
      tag === "Nobody"
        ? quintList(battle.moved, "moved").map((feet) =>
            numberFromQuintInt(feet, "moved"),
          )
        : [],
    thorns: booleanField(battle, "thorns"),
    rayHeld: booleanField(battle, "rayHeld"),
  };
}

it(
  "Spike Growth hurts a walk after each 5 feet, and stops it where it no longer fits",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-walk-hazard-increments.mbt.qnt",
      ),
      init: "init",
      step: "step",
      invariants: ["walkHazardSafety"],
      driver: defineDriver(actions, createDriver),
      maxSteps: 16,
      stateCheck: stateCheck(quintBattle, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
