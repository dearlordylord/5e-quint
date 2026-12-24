// A Druid 2 / Monk 6 in Wolf form, whose Unarmed Strike has a choice of damage
// type with Empowered Strikes.
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { battleActDruidWildShapePresentation } from "./battle-act-composition.ts";
import {
  battleId,
  battleResolutionHolesForTest,
  characterSeed,
  discoverBattleActs,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testUnarmedStrikeDamageAttack,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import { unarmedStrikeAlternateDamageTypeForUnit } from "./unit-feature-support.ts";

const CLASS_LEVELS = [
  { className: "druid", level: 2 },
  { className: "monk", level: 6 },
] as const;

/** A Druid 2 / Monk 6 who knows the Wolf form, against a Skeleton. */
export function wolfMonkBattle(empoweredStrikes: boolean) {
  const alternateDamageType = unarmedStrikeAlternateDamageTypeForUnit(
    unitLibrary.requireUnit("monk_empowered_strikes"),
  );
  if (alternateDamageType === null) {
    throw new Error("Expected the Empowered Strikes damage type choice.");
  }
  return startBattleSessionRight({
    battleId: battleId("wild-shape-empowered-strikes"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: CLASS_LEVELS,
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
        druidWildShapeAvailableForms: [
          assertStatBlockForTest(
            statBlockCatalog,
            statBlockId("stat_block_wolf"),
          ),
        ],
        unarmedStrike: empoweredStrikes
          ? { ...testUnarmedStrikeDamageAttack(), alternateDamageType }
          : testUnarmedStrikeDamageAttack(),
      }),
      statBlockCreatureInit({
        initiative: 10,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_skeleton"),
        ),
      }),
    ],
  });
}

/** The character assumes the Wolf form with Wild Shape. */
export function assumeWolfForm(
  session: ReturnType<typeof wolfMonkBattle>,
): BattleState {
  const wildShape = discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "druidWildShape" &&
      act.subject.action === "assumeForm" &&
      battleActDruidWildShapePresentation(act)?.formStatBlockId ===
        "stat_block_wolf",
  )?.subject;
  if (wildShape?.tag !== "druidWildShape") {
    throw new Error("Expected the Wolf Wild Shape act.");
  }
  const initial = resolveBattleSubject({
    state: session.state,
    subject: wildShape,
    fills: [],
  });
  const disposition =
    initial.tag === "needsHoles"
      ? battleResolutionHolesForTest(initial).find(
          (hole) => hole.kind === "wildShapeEquipmentDisposition",
        )
      : undefined;
  return requireResolved(
    disposition?.kind !== "wildShapeEquipmentDisposition"
      ? initial
      : resolveBattleSubject({
          state: session.state,
          subject: wildShape,
          fills: [
            {
              kind: "wildShapeEquipmentDisposition",
              holeId: disposition.holeId,
              value: {
                formLimbs: { kind: "cannotHandleObjects" },
                choices: disposition.candidates.map((item) => ({
                  item,
                  disposition: "merges" as const,
                })),
              },
            },
          ],
        }),
  ).state;
}
