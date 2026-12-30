// The model decides whether a declared movement still fits after each Reaction
// to it; the Battle Runtime plays the same answers through its transactions.
import { unitId } from "@dnd/shared/game-facts";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { movementFeet } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  defineDriver,
  mbtPickSchemas,
  numberFromQuintInt,
  quintList,
  quintRecordField,
  quintSet,
  quintStateRecord,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { interruptChoiceResponderId } from "./battle-state-execution.ts";
import {
  admittedWeaponMasteryUnitRef,
  battleId,
  movementFill,
  startBattleSessionRight,
  testLibraryWeaponAttack,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import {
  A,
  B,
  C,
  D,
  huntTable,
  person,
  spells,
  type HuntTable,
} from "./hunt-reactions-table.test-support.ts";

const slowClub = {
  attack: testLibraryWeaponAttack("weapon_club"),
  weaponMasteries: [{ weaponUnitId: unitId("weapon_club") }],
  characterUnitRefs: [admittedWeaponMasteryUnitRef("mastery_slow")],
};
const idOf = { B, C } as const;

const attacker = { who: mbtPickSchemas.stringLiteral("B", "C") };
const movement = {
  feet: mbtPickSchemas.int,
  ground: mbtPickSchemas.stringLiteral("ordinary", "difficult", "crawled"),
};
const actions = {
  init: {},
  prepare: {
    saved: mbtPickSchemas.bool,
    hitPoints: mbtPickSchemas.int,
    holdsRay: mbtPickSchemas.bool,
  },
  walks: movement,
  dashes: {},
  readiesStep: {},
  steps: movement,
  passes: attacker,
  misses: attacker,
  hits: {
    ...attacker,
    usesSlow: mbtPickSchemas.bool,
    ray: mbtPickSchemas.stringLiteral("ignored", "misses", "hits"),
  },
} as const;

type Preparation = {
  readonly saved: boolean;
  readonly hitPoints: number;
  readonly holdsRay: boolean;
};
type Movement = {
  readonly feet: number;
  readonly ground: "ordinary" | "difficult" | "crawled";
};
type Attacker = { readonly who: "B" | "C" };
type Hit = Attacker & {
  readonly usesSlow: boolean;
  readonly ray: "ignored" | "misses" | "hits";
};

function createDriver() {
  let table: HuntTable | undefined;
  const t = () => {
    if (table === undefined) throw new Error("The battle hasn't begun.");
    return table;
  };
  const goes = ({ feet, ground }: Movement) =>
    t().answer(
      movementFill(t().hole("movement"), {
        path: testMovementPath({
          distanceFeet: feet,
          ...(ground === "difficult"
            ? { difficultTerrain: "tableTerrain" }
            : ground === "crawled"
              ? { activity: "crawling" }
              : {}),
        }),
        provokedOpportunityAttacks: [B, C]
          .filter((id) => t().creature(id).reactionAvailable)
          .map((reactorId) => ({ reactorId, distanceFeet: movementFeet(5) })),
      }),
    );
  /** Damage that may drop A, which the table then takes as ordinary damage. */
  const deals = (die: number) => {
    const hole = t().hole("rolledDice");
    // The Ray can drop A between the Club's hit and its damage. The Runtime then
    // doubles the Club's die, which changes nothing at 0 Hit Points.
    const isDoubled = "critical" in hole && hole.critical === true;
    t().damage(isDoubled ? [die, 1] : [die]);
    if (t().asks() === "attackDamageDisposition") t().ordinaryDamage();
  };
  const move = { tag: "runtimeCommand", actorId: A, command: "move" } as const;
  return {
    init() {
      table = undefined;
    },
    prepare({ saved, hitPoints, holdsRay }: Preparation) {
      table = huntTable(
        startBattleSessionRight({
          battleId: battleId("walk-no-longer-fits"),
          combatants: [
            person(D, 50, 20, spells([], 1, ["ray_of_frost"])),
            person(A, 30, hitPoints),
            person(B, 20, 20, slowClub),
            person(C, 10, 20, slowClub),
          ],
        }),
        saved,
        false,
      );
      if (holdsRay) table.cast("ray_of_frost", "ready", "attackHit");
      table.endTurn(D);
    },
    walks(path: Movement) {
      t().begin(move);
      goes(path);
    },
    dashes: () =>
      t().begin({
        tag: "action",
        actorId: A,
        action: "dash",
        speedKind: "walk",
      }),
    readiesStep() {
      t().ready(A, ({ kind }) => kind === "movement");
      t().endTurn(A);
    },
    steps(path: Movement) {
      t().trigger(B, A);
      t().take(A, "releaseReadiedMovement");
      goes(path);
    },
    passes: ({ who }: Attacker) => t().pass(idOf[who]),
    misses({ who }: Attacker) {
      t().take(idOf[who], "opportunityAttack");
      t().roll(5);
    },
    hits({ who, usesSlow, ray }: Hit) {
      t().take(idOf[who], "opportunityAttack");
      t().roll(18);
      if (t().asks().startsWith("attackHit?")) {
        if (ray === "ignored") t().pass(D);
        else {
          t().take(D, "releaseReadiedSpell");
          t().spellTarget(D, A);
          t().roll(ray === "hits" ? 18 : 5);
          if (ray === "hits") deals(6);
        }
      }
      deals(3);
      if (t().asks() === "triggeredUseDecision")
        t().answer({
          kind: "triggeredUseDecision",
          holeId: t().hole("triggeredUseDecision").holeId,
          value: usesSlow ? "use" : "decline",
        });
    },
    getState() {
      if (table === undefined) return { actor: "" };
      const walking = currentActorId(t().state()) === A;
      const asks = t().asks();
      const moveNow = t()
        .acts()
        .find(
          ({ subject }) =>
            subject.tag === "runtimeCommand" && subject.command === "move",
        )
        ?.initialHoles.find((hole) => hole.kind === "movement");
      return {
        actor: String(currentActorId(t().state())),
        asked:
          asks === "nothing"
            ? []
            : [
                ...new Set(
                  t().window().choices.map(interruptChoiceResponderId),
                ),
              ].sort(),
        hp: t().hp(A),
        spent: walking ? t().feetSpent(A) : 0,
        left:
          walking && asks === "nothing" && moveNow?.kind === "movement"
            ? Number(moveNow.movementBudgetFeet)
            : 0,
        moved:
          asks === "nothing"
            ? t()
                .moves()
                .map(({ feet }) => feet)
            : [],
        reactions: [B, C].filter((id) => t().creature(id).reactionAvailable),
        rayHeld: t().state().readiedSpells.has(D),
        stepReadied: t().state().readiedResponses.has(A),
      };
    },
  };
}

function quintBattle(raw: unknown) {
  const battle = quintRecordField(quintStateRecord(raw), "battle");
  if (battle.actor === "") return { actor: "" };
  const count = (record: Record<string, unknown>, key: string) =>
    numberFromQuintInt(record[key], key);
  const people = (key: string) => quintSet(battle[key], key).map(String).sort();
  const movementState = quintRecordField(battle, "movement");
  const turn = quintRecordField(movementState, "turn");
  const hp = count(battle, "hp");
  const speed = count(movementState, "speedFeet");
  const spent = count(movementState, "movementSpentFeet");
  const asked = people("asked");
  const walking = battle.actor === "A";
  return {
    actor: battle.actor,
    asked,
    hp,
    spent: walking ? spent : 0,
    left:
      walking && hp > 0 && asked.length === 0
        ? Math.max(0, speed + count(turn, "dashMovementBonusFeet") - spent)
        : 0,
    moved:
      asked.length === 0
        ? quintList(battle.moved, "moved").map((feet) =>
            numberFromQuintInt(feet, "moved"),
          )
        : [],
    reactions: people("reactions"),
    rayHeld: battle.rayHeld,
    stepReadied: battle.stepReadied,
  };
}

it.each([
  ["every answer the rules allow", "step"],
  ["hits only", "stepOnlyHits"],
])(
  "A movement that no longer fits: %s",
  async (_what, step) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-walk-no-longer-fits.mbt.qnt",
      ),
      init: "init",
      step,
      driver: defineDriver(actions, createDriver),
      maxSteps: 14,
      stateCheck: stateCheck(quintBattle, (expected, actual) => {
        expect(actual).toEqual(expected);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
