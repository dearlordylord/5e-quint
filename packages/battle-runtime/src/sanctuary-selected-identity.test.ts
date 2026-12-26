import {
  battleResolutionHolesForTest,
  resolveBattleSubject,
} from "./battle-runtime.test-support.ts";
import { expect } from "vitest";
import {
  type BattleHole,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  sanctuaryUnitId,
  initialWardedHp,
  battleWithSanctuary,
  wardedId,
  castSanctuary,
  advanceToAttacker,
  attackAct,
  requireHole,
  attackerId,
  requireNeedsHoles,
  sanctuaryInterdictionHole,
  requireResolved,
  sanctuaryOutcomeFill,
  battleSessionWithSanctuary,
  actionSpellAct,
  fireBoltUnitId,
  casterId,
  replacementId,
  advanceRoundToCaster,
  burningHandsUnitId,
  savingThrowOutcomeFill,
  progressedState,
  longstriderUnitId,
  resolveWardedFlamingSphereRamDamage,
  wardedFlamingSphereRamState,
  sanctuaryWard,
  combatant,
} from "./sanctuary-ward.test-support.ts";

// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-sanctuary-targeting-interdiction
// KERNEL-COVERAGE: parity-witness BATTLE.SANCTUARY.TARGETING_INTERDICTION
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L1H-SANCTUARY sanctuary
// UNIT-IDENTITY-REPLAY: L1H-SANCTUARY sanctuary doCastSanctuaryWardCreation doInterdictDirectAttackFailedSaveLoss doInterdictDirectSpellSuccessfulSavePassThrough doRetargetDirectAttackToLegalReplacement doRejectIllegalReplacementTarget doExcludeAreaEffectFromInterdiction doEndWardOnWardedAttackRoll doEndWardOnWardedSpellCast doEndWardOnWardedDamageDealt

type SanctuarySelectedIdentityLastResult =
  | "init"
  | "wardCreated"
  | "attackLost"
  | "spellSaveSucceeded"
  | "replacementAdmitted"
  | "replacementRejected"
  | "areaEffectExcluded"
  | "attackRollEndedWard"
  | "spellCastEndedWard"
  | "damageEndedWard";

type SanctuarySelectedIdentityProjection = {
  readonly wardPresent: boolean;
  readonly wardSourceIsSanctuary: boolean;
  readonly wisdomSaveRequested: boolean;
  readonly attackOrSpellLost: boolean;
  readonly successfulSavePassThrough: boolean;
  readonly legalReplacementPassThrough: boolean;
  readonly illegalReplacementRejected: boolean;
  readonly areaEffectBypassedInterdiction: boolean;
  readonly wardedHp: number;
  readonly lastResult: SanctuarySelectedIdentityLastResult;
};

type SanctuarySelectedIdentityAction =
  | "doCastSanctuaryWardCreation"
  | "doInterdictDirectAttackFailedSaveLoss"
  | "doInterdictDirectSpellSuccessfulSavePassThrough"
  | "doRetargetDirectAttackToLegalReplacement"
  | "doRejectIllegalReplacementTarget"
  | "doExcludeAreaEffectFromInterdiction"
  | "doEndWardOnWardedAttackRoll"
  | "doEndWardOnWardedSpellCast"
  | "doEndWardOnWardedDamageDealt";

type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly SanctuarySelectedIdentityAction[];
  readonly expected: SanctuarySelectedIdentityProjection;
};

type SelectedUnitIdentityReplay = {
  readonly taskId: "L1H-SANCTUARY";
  readonly unitId: typeof sanctuaryUnitId;
  readonly actions: readonly SanctuarySelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const damageDealtByWardedCreature = 1;

const selectedUnitIdentityReplays = [
  {
    taskId: "L1H-SANCTUARY",
    unitId: "sanctuary",
    actions: [
      "doCastSanctuaryWardCreation",
      "doInterdictDirectAttackFailedSaveLoss",
      "doInterdictDirectSpellSuccessfulSavePassThrough",
      "doRetargetDirectAttackToLegalReplacement",
      "doRejectIllegalReplacementTarget",
      "doExcludeAreaEffectFromInterdiction",
      "doEndWardOnWardedAttackRoll",
      "doEndWardOnWardedSpellCast",
      "doEndWardOnWardedDamageDealt",
    ],
    sequences: [
      {
        name: "bonus-action-cast-creates-source-owned-ward",
        actions: ["doCastSanctuaryWardCreation"],
        expected: expectedProjection({
          wardPresent: true,
          wardSourceIsSanctuary: true,
          lastResult: "wardCreated",
        }),
      },
      {
        name: "failed-wisdom-save-loses-direct-attack",
        actions: ["doInterdictDirectAttackFailedSaveLoss"],
        expected: expectedProjection({
          wardPresent: true,
          wardSourceIsSanctuary: true,
          wisdomSaveRequested: true,
          attackOrSpellLost: true,
          lastResult: "attackLost",
        }),
      },
      {
        name: "successful-wisdom-save-passes-direct-spell-through",
        actions: ["doInterdictDirectSpellSuccessfulSavePassThrough"],
        expected: expectedProjection({
          wardPresent: true,
          wardSourceIsSanctuary: true,
          wisdomSaveRequested: true,
          successfulSavePassThrough: true,
          lastResult: "spellSaveSucceeded",
        }),
      },
      {
        name: "failed-save-retargets-direct-attack-to-legal-replacement",
        actions: ["doRetargetDirectAttackToLegalReplacement"],
        expected: expectedProjection({
          wardPresent: true,
          wardSourceIsSanctuary: true,
          wisdomSaveRequested: true,
          legalReplacementPassThrough: true,
          lastResult: "replacementAdmitted",
        }),
      },
      {
        name: "failed-save-rechecks-replacement-target-legality",
        actions: ["doRejectIllegalReplacementTarget"],
        expected: expectedProjection({
          wardPresent: true,
          wardSourceIsSanctuary: true,
          wisdomSaveRequested: true,
          illegalReplacementRejected: true,
          lastResult: "replacementRejected",
        }),
      },
      {
        name: "area-effect-spell-bypasses-sanctuary-interdiction",
        actions: ["doExcludeAreaEffectFromInterdiction"],
        expected: expectedProjection({
          wardPresent: true,
          wardSourceIsSanctuary: true,
          areaEffectBypassedInterdiction: true,
          lastResult: "areaEffectExcluded",
        }),
      },
      {
        name: "warded-attack-roll-ends-ward",
        actions: ["doEndWardOnWardedAttackRoll"],
        expected: expectedProjection({ lastResult: "attackRollEndedWard" }),
      },
      {
        name: "warded-spell-cast-ends-ward",
        actions: ["doEndWardOnWardedSpellCast"],
        expected: expectedProjection({ lastResult: "spellCastEndedWard" }),
      },
      {
        name: "warded-damage-source-ends-ward",
        actions: ["doEndWardOnWardedDamageDealt"],
        expected: expectedProjection({
          wardedHp: initialWardedHp - damageDealtByWardedCreature,
          lastResult: "damageEndedWard",
        }),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

const sanctuaryDiscoveries = {
  doCastSanctuaryWardCreation: projectWardCreation,
  doInterdictDirectAttackFailedSaveLoss: projectDirectAttackLost,
  doInterdictDirectSpellSuccessfulSavePassThrough:
    projectDirectSpellSuccessfulSave,
  doRetargetDirectAttackToLegalReplacement: projectLegalReplacementTarget,
  doRejectIllegalReplacementTarget: projectIllegalReplacementTarget,
  doExcludeAreaEffectFromInterdiction: projectAreaEffectExclusion,
  doEndWardOnWardedAttackRoll: projectAttackRollEarlyEnd,
  doEndWardOnWardedSpellCast: projectSpellCastEarlyEnd,
  doEndWardOnWardedDamageDealt: projectDamageEarlyEnd,
} as const satisfies Record<
  SanctuarySelectedIdentityAction,
  () => SanctuarySelectedIdentityProjection
>;

defineSelectedIdentityReplayWitness({
  describeLabel: "Sanctuary selected identity replay",
  taskId: "sanctuary-selected-identity",
  initialProjection: projectInitialBattle(),
  expectedInitialProjection: {
    wardPresent: false,
    wardSourceIsSanctuary: false,
    wisdomSaveRequested: false,
    attackOrSpellLost: false,
    successfulSavePassThrough: false,
    legalReplacementPassThrough: false,
    illegalReplacementRejected: false,
    areaEffectBypassedInterdiction: false,
    wardedHp: 12,
    lastResult: "init",
  },
  units: selectedUnitIdentityReplays.map((replay) => ({
    unitId: replay.unitId,
    procedures: replay.sequences.map((sequence) => {
      const actionName = singleReplayAction(
        replay.unitId,
        sequence.name,
        sequence.actions,
      );
      return {
        actionName,
        projectionAfter: sequence.expected,
        discover: sanctuaryDiscoveries[actionName],
      };
    }),
  })),
});

function singleReplayAction(
  unitId: typeof sanctuaryUnitId,
  sequenceName: string,
  actions: readonly SanctuarySelectedIdentityAction[],
): SanctuarySelectedIdentityAction {
  if (actions.length !== 1 || actions[0] === undefined) {
    throw new Error(
      `Expected single Sanctuary selected identity replay action for ${unitId}:${sequenceName}.`,
    );
  }
  return actions[0];
}

function expectedProjection(
  overrides: Partial<SanctuarySelectedIdentityProjection> = {},
): SanctuarySelectedIdentityProjection {
  return {
    wardPresent: false,
    wardSourceIsSanctuary: false,
    wisdomSaveRequested: false,
    attackOrSpellLost: false,
    successfulSavePassThrough: false,
    legalReplacementPassThrough: false,
    illegalReplacementRejected: false,
    areaEffectBypassedInterdiction: false,
    wardedHp: initialWardedHp,
    lastResult: "init",
    ...overrides,
  };
}

function projectInitialBattle(): SanctuarySelectedIdentityProjection {
  return projectBattleState({
    state: battleWithSanctuary(),
    wardedCombatantId: wardedId,
    lastResult: "init",
  });
}

function projectWardCreation(): SanctuarySelectedIdentityProjection {
  const state = castSanctuary(battleWithSanctuary(), wardedId);
  return projectBattleState({
    state,
    wardedCombatantId: wardedId,
    lastResult: "wardCreated",
  });
}

function projectDirectAttackLost(): SanctuarySelectedIdentityProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected direct attack to request Sanctuary outcome.",
  );
  const sanctuaryHole = sanctuaryInterdictionHole(needsSanctuary);
  const lost = requireResolved(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryHole, {
          succeeded: false,
          withoutRoll: true,
          failedOutcome: { kind: "loseAttackOrSpell" },
        }),
      ],
    }),
  );

  return projectBattleState({
    state: lost.state,
    wardedCombatantId: wardedId,
    lastResult: "attackLost",
    overrides: { wisdomSaveRequested: true, attackOrSpellLost: true },
  });
}

function projectDirectSpellSuccessfulSave(): SanctuarySelectedIdentityProjection {
  const battle = battleSessionWithSanctuary();
  const warded = castSanctuary(battle.state, wardedId);
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, warded),
    fireBoltUnitId,
  );
  const targetFill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    fireBoltUnitId,
    casterId,
    wardedId,
  );
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [targetFill],
    }),
    "Expected direct spell to request Sanctuary outcome.",
  );
  const afterSave = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: true,
          withoutRoll: true,
        }),
      ],
    }),
    "Expected successful Sanctuary save to continue to the spell attack roll.",
  );
  requireHole(battleResolutionHolesForTest(afterSave), "attackRoll");

  return projectBattleState({
    state: afterSave.state,
    wardedCombatantId: wardedId,
    lastResult: "spellSaveSucceeded",
    overrides: {
      wisdomSaveRequested: true,
      successfulSavePassThrough: true,
    },
  });
}

function projectLegalReplacementTarget(): SanctuarySelectedIdentityProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected original attack target to request Sanctuary outcome.",
  );
  const retargeted = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [
        targetFill,
        sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
          succeeded: false,
          withoutRoll: true,
          failedOutcome: {
            kind: "newTarget",
            targetId: replacementId,
            spatialFacts:
              attackTargetFill(targetHole, attackerId, replacementId)
                .spatialFacts ?? [],
            replacementTargetKind: "attackRoll",
          },
        }),
      ],
    }),
    "Expected legal Sanctuary replacement target to continue to attack roll.",
  );
  requireHole(battleResolutionHolesForTest(retargeted), "attackRoll");

  return projectBattleState({
    state: retargeted.state,
    wardedCombatantId: wardedId,
    lastResult: "replacementAdmitted",
    overrides: {
      wisdomSaveRequested: true,
      legalReplacementPassThrough: true,
    },
  });
}

function projectIllegalReplacementTarget(): SanctuarySelectedIdentityProjection {
  const warded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), wardedId),
  );
  const attack = attackAct(warded, wardedId);
  const targetHole = requireHole(attack.initialHoles, "targetChoice");
  const targetFill = attackTargetFill(targetHole, attackerId, wardedId);
  const needsSanctuary = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected original attack target to request Sanctuary outcome.",
  );
  const rejected = resolveBattleSubject({
    state: warded,
    subject: attack.subject,
    fills: [
      targetFill,
      sanctuaryOutcomeFill(sanctuaryInterdictionHole(needsSanctuary), {
        succeeded: false,
        withoutRoll: true,
        failedOutcome: {
          kind: "newTarget",
          targetId: attackerId,
          spatialFacts:
            attackTargetFill(targetHole, attackerId, attackerId).spatialFacts ??
            [],
          replacementTargetKind: "attackRoll",
        },
      }),
    ],
  });
  expect(rejected).toMatchObject({
    tag: "invalid",
    reason: "invalidFill",
    message:
      "sanctuary-selected-identity-attacker isn't one of the creatures that the attack or spell can target instead.",
  });

  return projectBattleState({
    state: warded,
    wardedCombatantId: wardedId,
    lastResult: "replacementRejected",
    overrides: {
      wisdomSaveRequested: true,
      illegalReplacementRejected: true,
    },
  });
}

function projectAreaEffectExclusion(): SanctuarySelectedIdentityProjection {
  const battle = battleSessionWithSanctuary();
  const warded = advanceRoundToCaster(castSanctuary(battle.state, wardedId));
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, warded),
    burningHandsUnitId,
  );
  const needsDamage = requireNeedsHoles(
    resolveBattleSubject({
      state: warded,
      subject: act.subject,
      fills: [
        savingThrowOutcomeFill(
          requireHole(act.initialHoles, "savingThrowOutcome"),
          [
            {
              targetId: wardedId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ],
        ),
      ],
    }),
    "Expected area-effect spell to continue to damage roll.",
  );
  requireHole(battleResolutionHolesForTest(needsDamage), "rolledDice");
  if (
    hasHole(
      battleResolutionHolesForTest(needsDamage),
      "targetingSaveInterdictionOutcome",
    )
  ) {
    throw new Error("Area-effect spell must not request Sanctuary outcome.");
  }

  return projectBattleState({
    state: needsDamage.state,
    wardedCombatantId: wardedId,
    lastResult: "areaEffectExcluded",
    overrides: { areaEffectBypassedInterdiction: true },
  });
}

function projectAttackRollEarlyEnd(): SanctuarySelectedIdentityProjection {
  const selfWarded = advanceToAttacker(
    castSanctuary(battleWithSanctuary(), attackerId),
  );
  const attack = attackAct(selfWarded, wardedId);
  const targetFill = attackTargetFill(
    requireHole(attack.initialHoles, "targetChoice"),
    attackerId,
    wardedId,
  );
  const needsAttackRoll = requireNeedsHoles(
    resolveBattleSubject({
      state: selfWarded,
      subject: attack.subject,
      fills: [targetFill],
    }),
    "Expected warded attacker to reach attack roll.",
  );
  const afterAttackRoll = progressedState(
    resolveBattleSubject({
      state: selfWarded,
      subject: attack.subject,
      fills: [
        targetFill,
        attackRollFill(
          requireHole(
            battleResolutionHolesForTest(needsAttackRoll),
            "attackRoll",
          ),
          {
            total: 1,
            naturalD20: 1,
          },
        ),
      ],
    }),
  );

  return projectBattleState({
    state: afterAttackRoll,
    wardedCombatantId: attackerId,
    lastResult: "attackRollEndedWard",
  });
}

function projectSpellCastEarlyEnd(): SanctuarySelectedIdentityProjection {
  const battle = battleSessionWithSanctuary();
  const selfWarded = advanceRoundToCaster(
    castSanctuary(battle.state, casterId),
  );
  const act = actionSpellAct(
    battleRuntimeSessionWithState(battle, selfWarded),
    longstriderUnitId,
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: selfWarded,
      subject: act.subject,
      fills: [
        spellTargetFill(
          requireHole(act.initialHoles, "targetChoice"),
          longstriderUnitId,
          casterId,
          casterId,
        ),
      ],
    }),
  );

  return projectBattleState({
    state: resolved.state,
    wardedCombatantId: casterId,
    lastResult: "spellCastEndedWard",
  });
}

function projectDamageEarlyEnd(): SanctuarySelectedIdentityProjection {
  const afterDamage = resolveWardedFlamingSphereRamDamage(
    wardedFlamingSphereRamState(),
  );

  return projectBattleState({
    state: afterDamage.state,
    wardedCombatantId: attackerId,
    lastResult: "damageEndedWard",
  });
}

function projectBattleState(input: {
  readonly state: BattleState;
  readonly wardedCombatantId: CombatantId;
  readonly lastResult: SanctuarySelectedIdentityLastResult;
  readonly overrides?: Partial<SanctuarySelectedIdentityProjection>;
}): SanctuarySelectedIdentityProjection {
  const ward = sanctuaryWard(input.state, input.wardedCombatantId);
  return expectedProjection({
    wardPresent: ward !== undefined,
    wardSourceIsSanctuary:
      ward !== undefined &&
      ward.sourceCombatantId === casterId &&
      ward.save.ability === "wis",
    wardedHp: Number(combatant(input.state, wardedId).hp),
    lastResult: input.lastResult,
    ...input.overrides,
  });
}

function hasHole(holes: readonly BattleHole[], kind: BattleHole["kind"]) {
  return holes.some((hole) => hole.kind === kind);
}
