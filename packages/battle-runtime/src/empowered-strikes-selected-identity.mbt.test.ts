// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.unarmed-strike-damage-type-choice
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay GH569-MONK-EMPOWERED-STRIKES monk_empowered_strikes
// UNIT-IDENTITY-REPLAY: GH569-MONK-EMPOWERED-STRIKES monk_empowered_strikes doBludgeoningStrike doForceStrike doForgedFireStrikeRejected
import { statBlockId } from "@dnd/shared/game-facts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import type { DamageType } from "@dnd/shared/types";
import { mbtSpecPath } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { defineSelectedIdentityReplayAndQntReplay } from "./selected-identity-witness.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  battleId,
  characterAttackSubjectForTest,
  characterSeed,
  fighterId,
  goblinId,
  requireHole,
  resolveBattleSubject,
  startBattleRight,
  statBlockCatalog,
  statBlockCreatureInit,
  testUnarmedStrikeDamageAttack,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import type { BattleState } from "./battle-runtime.test-support.ts";
import { unarmedStrikeAlternateDamageTypeForUnit } from "./unit-feature-support.ts";

type EmpoweredStrikesLastResult =
  | "init"
  | "bludgeoningStrike"
  | "forceStrike"
  | "forgedFireStrikeRejected";
type EmpoweredStrikesProjection = {
  readonly targetHpLost: number;
  readonly lastResult: EmpoweredStrikesLastResult;
  readonly lastInvalidReason: string;
};

defineSelectedIdentityReplayAndQntReplay({
  describeLabel: "Empowered Strikes selected identity replay",
  taskId: "GH569-MONK-EMPOWERED-STRIKES",
  specFile: mbtSpecPath(
    import.meta.dirname,
    "battle-runtime-empowered-strikes.mbt.qnt",
  ),
  quintStateField: "qState",
  quintStateFieldPrefix: "q",
  witnessProtocolField: "protocol",
  quintFieldNames: { lastResult: "qScenarioOutcome" },
  quintVariantFieldTags: {
    lastResult: {
      Init: "init",
      BludgeoningStrike: "bludgeoningStrike",
      ForceStrike: "forceStrike",
      ForgedFireStrikeRejected: "forgedFireStrikeRejected",
    },
  },
  witnessInvalidScenarioReasons: {
    forgedFireStrikeRejected: "unsupportedActOption",
  },
  projectionSchema: {
    targetHpLost: "int",
    lastResult: "variant",
    lastInvalidReason: "str",
  },
  initialProjection: {
    targetHpLost: 0,
    lastResult: "init",
    lastInvalidReason: "",
  },
  units: [
    {
      unitId: "monk_empowered_strikes",
      procedures: [
        {
          actionName: "doBludgeoningStrike",
          discover: () => unarmedStrikeHit("bludgeoning", "bludgeoningStrike"),
        },
        {
          actionName: "doForceStrike",
          discover: () => unarmedStrikeHit("force", "forceStrike"),
        },
        {
          actionName: "doForgedFireStrikeRejected",
          discover: () => unarmedStrikeHit("fire", "forgedFireStrikeRejected"),
        },
      ],
    },
  ],
});

/** An Unarmed Strike hit (1 + 3) of the chosen damage type on a Skeleton. */
function unarmedStrikeHit(
  damageType: DamageType,
  lastResult: EmpoweredStrikesLastResult,
): EmpoweredStrikesProjection {
  const alternateDamageType = unarmedStrikeAlternateDamageTypeForUnit(
    unitLibrary.requireUnit("monk_empowered_strikes"),
  );
  if (alternateDamageType === null) {
    throw new Error("Expected the Empowered Strikes damage type choice.");
  }
  const state = startBattleRight({
    battleId: battleId("empowered-strikes-selected-identity"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [{ className: "monk", level: 6 }],
        unarmedStrike: {
          ...testUnarmedStrikeDamageAttack(),
          alternateDamageType,
        },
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
  const subject = {
    ...characterAttackSubjectForTest(state, fighterId, "Unarmed Strike"),
    attackDamageType: damageType,
  };
  const opened = resolveBattleSubject({ state, subject, fills: [] });
  if (opened.tag === "invalid")
    return { targetHpLost: 0, lastResult, lastInvalidReason: opened.reason };
  const targetHole = requireHole(opened, "targetChoice");
  const target = attackTargetFill(
    targetHole,
    fighterId,
    goblinId,
    attackExecutionSelectionForSubjectForTest(subject),
  );
  const aimed = resolveBattleSubject({ state, subject, fills: [target] });
  const roll = requireHole(aimed, "attackRoll");
  const struck = resolveBattleSubject({
    state,
    subject,
    fills: [target, attackRollFill(roll, { total: 20, naturalD20: 15 })],
  });
  if (struck.tag !== "resolved") {
    throw new Error(`Expected a resolved Unarmed Strike, got ${struck.tag}.`);
  }
  return {
    targetHpLost: hp(state) - hp(struck.state),
    lastResult,
    lastInvalidReason: "",
  };
}

function hp(state: BattleState): number {
  const skeleton = state.combatants.get(goblinId);
  if (skeleton === undefined) throw new Error("Expected the Skeleton.");
  return Number(skeleton.hp);
}
