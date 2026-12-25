// A Druid 2 / Monk 6 in Wolf form, whose Unarmed Strike has a choice of damage
// type with Empowered Strikes.
import { statBlockId } from "@dnd/shared/game-facts";
import { attackBonus, classLevel } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { battleActDruidWildShapePresentation } from "./battle-act-composition.ts";
import {
  battleId,
  battleResolutionHolesForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  discoverBattleActs,
  requireResolved,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCatalog,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  testUnarmedStrikeDamageAttack,
  testUnarmedStrikeDieAttack,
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
  return druidMonkBattle({
    form: "stat_block_wolf",
    martialArts: false,
    unarmedStrike: empoweredStrikes
      ? { ...testUnarmedStrikeDamageAttack(), alternateDamageType }
      : testUnarmedStrikeDamageAttack(),
  });
}

type FormStatBlock = Parameters<typeof statBlockId>[0];

/**
 * A Druid 2 / Monk 6 who knows one form, against a Skeleton. The Unarmed
 * Strike rolls a d4 unless given. With Martial Arts the character carries only
 * the given loadout, none by default.
 */
export function druidMonkBattle({
  form,
  martialArts,
  unarmedStrike = {
    ...testUnarmedStrikeDieAttack(),
    attackBonus: attackBonus(6),
  },
  selectedLoadout = {},
  attack,
}: {
  readonly form: FormStatBlock;
  readonly martialArts: boolean;
  readonly unarmedStrike?: ReturnType<typeof testUnarmedStrikeDieAttack>;
  readonly selectedLoadout?: Parameters<
    typeof characterSeed
  >[0]["selectedLoadout"];
  readonly attack?: Parameters<typeof characterSeed>[0]["attack"];
}) {
  const martialArtsUnit = unitLibrary.requireUnit("monk_martial_arts");
  return startBattleSessionRight({
    battleId: battleId("wild-shape-empowered-strikes"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: CLASS_LEVELS,
        resources: [{ unit: unitLibrary.requireUnit("druid_wild_shape") }],
        druidWildShapeAvailableForms: [
          assertStatBlockForTest(statBlockCatalog, statBlockId(form)),
        ],
        unarmedStrike,
        ...(attack === undefined ? {} : { attack }),
        ...(martialArts
          ? {
              selectedLoadout,
              unitFeatures: [
                characterBattleFeatureInitForTest(martialArtsUnit, [
                  { className: "monk", level: classLevel(6) },
                ]),
              ],
              characterUnitRefs: [supportedBattleUnitRef(martialArtsUnit)],
            }
          : {}),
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
  return assumeForm(session, "stat_block_wolf");
}

/** The character assumes the form with Wild Shape. */
export function assumeForm(
  session: ReturnType<typeof druidMonkBattle>,
  form: FormStatBlock,
  {
    worn = [],
    formLimbs = "cannotHandleObjects",
  }: {
    readonly worn?: readonly string[];
    readonly formLimbs?: "canHandleObjects" | "cannotHandleObjects";
  } = {},
): BattleState {
  const wildShape = discoverBattleActs(session).find(
    (act) =>
      act.subject.tag === "druidWildShape" &&
      act.subject.action === "assumeForm" &&
      battleActDruidWildShapePresentation(act)?.formStatBlockId === form,
  )?.subject;
  if (wildShape?.tag !== "druidWildShape") {
    throw new Error(`Expected the ${form} Wild Shape act.`);
  }
  const initial = resolveBattleSubject({
    state: session.state,
    subject: wildShape,
    fills: [],
  });
  const equipment =
    initial.tag === "needsHoles"
      ? battleResolutionHolesForTest(initial).find(
          (hole) => hole.kind === "wildShapeEquipmentDisposition",
        )
      : undefined;
  return requireResolved(
    equipment?.kind !== "wildShapeEquipmentDisposition"
      ? initial
      : resolveBattleSubject({
          state: session.state,
          subject: wildShape,
          fills: [
            {
              kind: "wildShapeEquipmentDisposition",
              holeId: equipment.holeId,
              value: {
                formLimbs: { kind: formLimbs },
                choices: equipment.candidates.map((item) =>
                  worn.includes(item.kind)
                    ? {
                        item,
                        disposition: "worn" as const,
                        practicality: { kind: "practicalToWear" as const },
                      }
                    : { item, disposition: "merges" as const },
                ),
              },
            },
          ],
        }),
  ).state;
}
