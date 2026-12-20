// Attack rolls read the shared sight decision's special-sense rules: Truesight
// within range takes away an Invisible creature's attack benefit against that
// observer, the same way See Invisibility and Blindsight already did.
import { unitId } from "@dnd/shared/game-facts";
import { movementFeet, PositiveInteger } from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { expect, test } from "vitest";
import {
  attackTargetDistanceSpatialFact,
  battleId,
  characterAttackSubjectForTest,
  characterSeed,
  combatantId,
  startBattleSessionRight,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";

const attackerId = combatantId("truesight-attacker");
const defenderId = combatantId("truesight-defender");

const syntheticDruidTruesight = {
  kind: "class_feature",
  id: unitId("synthetic_druid_truesight"),
  name: "Synthetic Druid Truesight",
  provenance: { kind: "synthetic-test", section: "Synthetic test fixture" },
  className: "druid",
  acquiredAtLevel: PositiveInteger(2),
  mechanics: {
    family: "passive",
    grants: [{ kind: "grant_sense", sense: "truesight", rangeFeet: 30 }],
  },
} satisfies UnitRecord;

function attackRollMode(input: {
  readonly invisible: "defender" | "attacker";
  readonly truesight: "attacker" | "defender" | "none";
  readonly attackerBlinded?: boolean;
  readonly distanceFeet: number;
}) {
  const grant = [{ unit: syntheticDruidTruesight, supportProfiles: [] }];
  const session = startBattleSessionRight({
    battleId: battleId("battle:truesight-attack"),
    combatants: [
      characterSeed({
        combatantId: attackerId,
        initiative: 20,
        classLevels: [{ className: "druid", level: 2 }],
        conditions: [
          ...(input.invisible === "attacker" ? (["invisible"] as const) : []),
          ...(input.attackerBlinded === true ? (["blinded"] as const) : []),
        ],
        characterUnitRefs: input.truesight === "attacker" ? grant : [],
      }),
      characterSeed({
        combatantId: defenderId,
        initiative: 10,
        classLevels: [{ className: "druid", level: 2 }],
        conditions: input.invisible === "defender" ? ["invisible"] : [],
        characterUnitRefs: input.truesight === "defender" ? grant : [],
      }),
    ],
  });
  const subject = characterAttackSubjectForTest(
    session.state,
    attackerId,
    "Unarmed Strike",
  );
  const targetNeeded = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [],
  });
  if (
    targetNeeded.tag !== "needsHoles" ||
    targetNeeded.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected attack target selection.");
  const target = targetNeeded.envelope.frontier.holes.find(
    ({ kind }) => kind === "targetChoice",
  );
  if (target?.kind !== "targetChoice" || target.attack === undefined)
    throw new Error("Expected a scoped attack target hole.");
  const distance = attackTargetDistanceSpatialFact(
    attackerId,
    defenderId,
    target.attack.selection,
    movementFeet(input.distanceFeet),
  );
  const rolled = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [
      targetFill(target, defenderId, [
        { ...distance, attackerCover: "none" as const },
      ]),
    ],
  });
  if (rolled.tag !== "needsHoles" || rolled.envelope.frontier.kind !== "holes")
    throw new Error(JSON.stringify(rolled));
  const roll = rolled.envelope.frontier.holes.find(
    ({ kind }) => kind === "attackRoll",
  );
  if (roll?.kind !== "attackRoll") throw new Error("Expected attack roll.");
  return roll.rollMode ?? "normal";
}

test.each([
  // An Invisible defender: Disadvantage unless the attacker's Truesight reaches it.
  {
    invisible: "defender",
    truesight: "none",
    distanceFeet: 5,
    mode: "disadvantage",
  },
  {
    invisible: "defender",
    truesight: "attacker",
    distanceFeet: 5,
    mode: "normal",
  },
  // Blinded attackers keep Blinded's own Disadvantage; Truesight doesn't cure it.
  {
    invisible: "defender",
    truesight: "attacker",
    attackerBlinded: true,
    distanceFeet: 5,
    mode: "disadvantage",
  },
  // An Invisible attacker: Advantage unless the defender's Truesight reaches it.
  {
    invisible: "attacker",
    truesight: "none",
    distanceFeet: 5,
    mode: "advantage",
  },
  {
    invisible: "attacker",
    truesight: "defender",
    distanceFeet: 5,
    mode: "normal",
  },
] as const)(
  "Truesight against Invisible ($invisible Invisible, $truesight has Truesight) rolls $mode",
  ({ mode, ...input }) => {
    expect(attackRollMode(input)).toBe(mode);
  },
);
