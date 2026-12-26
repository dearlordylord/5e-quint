import {
  battleResolutionHolesForTest,
  battleProcedureExecutionRefForTest,
  resolveBattleSubject,
  battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest,
  startBattleSessionRight,
  statBlockProcedurePresentationsForStateForTest,
} from "./battle-runtime.test-support.ts";
import { expect } from "vitest";
import {
  battleReducerStartRouteEvent,
  endTurn,
  snapshotBattle,
  type BattleReducerRouteEvent,
  type BattleFill,
  type BattleResolutionResult,
  type BattleState,
  battleId,
  characterId,
  combatantId,
  discoverBattleActCandidates,
  initiativeScore,
  resolveBattlePossessionAttempt,
  spellActiveEffectExecutionRef,
  type BattleAttackExecutionSelection,
  type BattleCreatureInit,
  type CharacterBattleCombatantInit,
  type BattleCreatureState,
  type BattleHole,
  type BattleProcedureExecutionRef,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { type ReducerRouteEvent } from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest } from "./low-level-effect-occurrence.test-support.ts";
import {
  givesCondition,
  isConditionActiveEffectEndingBy,
} from "./active-effect/condition-ledger.ts";
import {
  type ConditionActiveEffectEndingBy,
  type BattleActDiscoveryCandidate,
} from "./battle-state-execution.ts";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { statBlockId as parseSharedStatBlockId } from "@dnd/shared/game-facts";
import { battleActsWithReducerRouteEvents } from "./battle-act-composition.ts";
import { defaultArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  Hp,
  abilityModifier,
  attackBonus,
  difficultyClass,
  movementFeet,
  proficiencyBonus,
  resourceCount,
  type Condition,
} from "@dnd/shared/types";
import {
  srdStatBlockCollection,
  buildStatBlockCatalog,
} from "@dnd/surface/surface/stat-block-catalog";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import {
  type SpellRecord,
  type StatBlockRecord,
} from "@dnd/surface/surface/types";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import {
  applyFailedSaveSpellConditionEffects,
  selectFailedSaveConditionEffect,
} from "./battle-reducer/spells-active-effects.ts";
import { applyPreparedSlotSpellDamage } from "./battle-reducer/spells-damage-fills.ts";
import {
  characterSpellProcedure,
  type SpellProcedureExecution,
} from "./character-execution-admission.ts";

export type CreatureTypeProtectionAndCharmSelectedIdentityLastResult =
  | "init"
  | "discovered"
  | "resolved"
  | "damageBreakResolved"
  | "protectionResolved"
  | "protectionAttackProjected"
  | "protectionCharmPrevented"
  | "protectionRelevantSaveResolved";

export type AnimalFriendshipTargetAdmission = {
  readonly beastTargetAdmitted: boolean;
  readonly humanoidTargetAdmitted: boolean;
};

export type ProtectionFromEvilAndGoodEvidence = {
  readonly knownWillingProtectionTargetAdmitted: boolean;
  readonly plainProtectionTargetRejected: boolean;
  readonly protectionEffectPresent: boolean;
  readonly scopedAttackRollDisadvantage: boolean;
  readonly unscopedAttackRollNormal: boolean;
  readonly scopedCharmPrevented: boolean;
  readonly unscopedCharmApplied: boolean;
  readonly scopedPossessionPrevented: boolean;
  readonly unscopedPossessionUnprevented: boolean;
  readonly relevantCharmSaveHasAdvantage: boolean;
  readonly relevantCharmSaveCleared: boolean;
  readonly relevantCharmSiblingPreserved: boolean;
};

export type ProtectionRelevantCharmActiveEffect =
  ConditionActiveEffectEndingBy<"repeatSave">;

export type CreatureTypeProtectionAndCharmSelectedIdentityProjection = {
  readonly beastTargetAdmitted: boolean;
  readonly humanoidTargetAdmitted: boolean;
  readonly knownWillingProtectionTargetAdmitted: boolean;
  readonly plainProtectionTargetRejected: boolean;
  readonly protectionEffectPresent: boolean;
  readonly scopedAttackRollDisadvantage: boolean;
  readonly unscopedAttackRollNormal: boolean;
  readonly scopedCharmPrevented: boolean;
  readonly unscopedCharmApplied: boolean;
  readonly scopedPossessionPrevented: boolean;
  readonly unscopedPossessionUnprevented: boolean;
  readonly relevantCharmSaveHasAdvantage: boolean;
  readonly relevantCharmSaveCleared: boolean;
  readonly relevantCharmSiblingPreserved: boolean;
  readonly targetCharmed: boolean;
  readonly animalFriendshipEffectPresent: boolean;
  readonly actionAvailable: boolean;
  readonly firstLevelSlotsExpended: number;
  readonly lastResult: CreatureTypeProtectionAndCharmSelectedIdentityLastResult;
};

export type CreatureTypeProtectionAndCharmSelectedIdentityAction =
  | "doDiscoverAnimalFriendshipBeastTargetAdmission"
  | "doResolveAnimalFriendshipFailedSaveCharmed"
  | "doResolveAnimalFriendshipCasterDamageBreak"
  | "doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection"
  | "doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage"
  | "doPreventProtectionFromEvilAndGoodScopedCharmAndPossession"
  | "doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage";

export type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly CreatureTypeProtectionAndCharmSelectedIdentityAction[];
  readonly expected: CreatureTypeProtectionAndCharmSelectedIdentityProjection;
};

export type SelectedUnitIdentityReplay = {
  readonly taskId: "L1H-ANIMAL-FRIENDSHIP" | "L1H-PROTECTION-EVIL-GOOD";
  readonly unitId: SelectedCreatureTypeProtectionAndCharmSpellUnitId;
  readonly actions: readonly CreatureTypeProtectionAndCharmSelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

export const animalFriendshipUnitId = "animal_friendship";

export const charmPersonUnitId = "charm_person";

export const protectionFromEvilAndGoodUnitId = "protection_from_evil_and_good";

export type SelectedCreatureTypeProtectionAndCharmSpellUnitId =
  | typeof animalFriendshipUnitId
  | typeof protectionFromEvilAndGoodUnitId;

export type CreatureTypeProtectionAndCharmCatalogSpellUnitId =
  | SelectedCreatureTypeProtectionAndCharmSpellUnitId
  | typeof charmPersonUnitId;

export type ActionSpellAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<BattleSubject, { readonly tag: "actionSpell" }>;
};

export type StatBlockAttackAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleSubject,
    {
      readonly tag: "action";
      readonly action: "attack";
      readonly procedureRef: unknown;
    }
  >;
};

export type CharacterCreatureInit = Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>;

export type CharacterClassName =
  CharacterCreatureInit["classLevels"][number]["className"];

export type CharacterSpellcastingInit = NonNullable<
  CharacterCreatureInit["spellcasting"]
>;

export const casterId = combatantId(
  "creature-type-protection-and-charm-selected-identity-caster",
);

export const casterAllyId = combatantId(
  "creature-type-protection-and-charm-selected-identity-caster-ally",
);

export const beastTargetId = combatantId(
  "creature-type-protection-and-charm-selected-identity-beast",
);

export const humanoidTargetId = combatantId(
  "creature-type-protection-and-charm-selected-identity-humanoid",
);

export const protectedTargetId = combatantId(
  "creature-type-protection-and-charm-selected-identity-protected-target",
);

export const undeadAttackerId = combatantId(
  "creature-type-protection-and-charm-selected-identity-undead-attacker",
);

export const humanoidAttackerId = combatantId(
  "creature-type-protection-and-charm-selected-identity-humanoid-attacker",
);

export const feySourceId = combatantId(
  "creature-type-protection-and-charm-selected-identity-fey-source",
);

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

export const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (unitCatalogResult.tag !== "ok" || statBlockCatalogResult.tag !== "ok") {
  throw new Error(
    "Creature Type Protection and Charm selected identity catalogs must build.",
  );
}

export const unitLibrary = unitCatalogResult.catalog;

export const statBlockCatalog = statBlockCatalogResult.catalog;

export const creatureTypeProtectionAndCharmDiscoveries = {
  doDiscoverAnimalFriendshipBeastTargetAdmission: () => {
    const state = animalFriendshipBattle();
    return projectCreatureTypeProtectionAndCharmSelectedIdentityState(
      state,
      animalFriendshipTargetAdmission(state),
      emptyProtectionFromEvilAndGoodEvidence(),
      "discovered",
    );
  },
  doResolveAnimalFriendshipFailedSaveCharmed: () => {
    const state = animalFriendshipBattle();
    return projectCreatureTypeProtectionAndCharmSelectedIdentityState(
      resolveAnimalFriendshipFailedSave(state),
      animalFriendshipTargetAdmission(state),
      emptyProtectionFromEvilAndGoodEvidence(),
      "resolved",
    );
  },
  doResolveAnimalFriendshipCasterDamageBreak: () => {
    const state = animalFriendshipBattle();
    return projectCreatureTypeProtectionAndCharmSelectedIdentityState(
      applyPreparedSlotSpellDamage(
        resolveAnimalFriendshipFailedSave(state),
        beastTargetId,
        { damageAmount: 1, damageTypes: ["slashing"] },
        {
          saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
          damageSourceId: casterId,
          spatialFacts: [],
        },
      ),
      animalFriendshipTargetAdmission(state),
      emptyProtectionFromEvilAndGoodEvidence(),
      "damageBreakResolved",
    );
  },
  doResolveProtectionFromEvilAndGoodKnownWillingTargetProtection: () =>
    protectionProjection(
      resolveProtectionFromEvilAndGood(),
      "protectionResolved",
    ),
  doProjectProtectionFromEvilAndGoodScopedAttackDisadvantage: () =>
    protectionProjection(
      projectProtectionFromEvilAndGoodAttackRollModes(),
      "protectionAttackProjected",
    ),
  doPreventProtectionFromEvilAndGoodScopedCharmAndPossession: () =>
    protectionProjection(
      projectProtectionFromEvilAndGoodCharmBoundary(),
      "protectionCharmPrevented",
    ),
  doResolveProtectionFromEvilAndGoodRelevantCharmSaveAdvantage: () =>
    protectionProjection(
      resolveProtectionFromEvilAndGoodRelevantCharmSave(),
      "protectionRelevantSaveResolved",
    ),
} as const satisfies Record<
  CreatureTypeProtectionAndCharmSelectedIdentityAction,
  () => CreatureTypeProtectionAndCharmSelectedIdentityProjection
>;

export function protectionRelevantCharmSaveSubject(
  effect: ProtectionRelevantCharmActiveEffect,
): Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "protectionRelevantEffectSave";
  }
> {
  return {
    tag: "runtimeCommand",
    actorId: protectedTargetId,
    command: "protectionRelevantEffectSave",
    effectRef: spellActiveEffectExecutionRef(effect),
    relevantEffect: "charmed",
  };
}

export function protectionProjection(
  result: {
    readonly state: BattleState;
    readonly evidence: ProtectionFromEvilAndGoodEvidence;
  },
  lastResult: Exclude<
    CreatureTypeProtectionAndCharmSelectedIdentityLastResult,
    "init" | "discovered" | "resolved" | "damageBreakResolved"
  >,
): CreatureTypeProtectionAndCharmSelectedIdentityProjection {
  return projectCreatureTypeProtectionAndCharmSelectedIdentityState(
    result.state,
    emptyAnimalFriendshipTargetAdmission(),
    result.evidence,
    lastResult,
  );
}

export function expectedProjection(
  overrides: Partial<CreatureTypeProtectionAndCharmSelectedIdentityProjection> = {},
): CreatureTypeProtectionAndCharmSelectedIdentityProjection {
  return {
    beastTargetAdmitted: false,
    humanoidTargetAdmitted: false,
    knownWillingProtectionTargetAdmitted: false,
    plainProtectionTargetRejected: false,
    protectionEffectPresent: false,
    scopedAttackRollDisadvantage: false,
    unscopedAttackRollNormal: false,
    scopedCharmPrevented: false,
    unscopedCharmApplied: false,
    scopedPossessionPrevented: false,
    unscopedPossessionUnprevented: false,
    relevantCharmSaveHasAdvantage: false,
    relevantCharmSaveCleared: false,
    relevantCharmSiblingPreserved: false,
    targetCharmed: false,
    animalFriendshipEffectPresent: false,
    actionAvailable: true,
    firstLevelSlotsExpended: 0,
    lastResult: "init",
    ...overrides,
  };
}

export function emptyProtectionFromEvilAndGoodEvidence(): ProtectionFromEvilAndGoodEvidence {
  return {
    knownWillingProtectionTargetAdmitted: false,
    plainProtectionTargetRejected: false,
    protectionEffectPresent: false,
    scopedAttackRollDisadvantage: false,
    unscopedAttackRollNormal: false,
    scopedCharmPrevented: false,
    unscopedCharmApplied: false,
    scopedPossessionPrevented: false,
    unscopedPossessionUnprevented: false,
    relevantCharmSaveHasAdvantage: false,
    relevantCharmSaveCleared: false,
    relevantCharmSiblingPreserved: false,
  };
}

export function emptyAnimalFriendshipTargetAdmission(): AnimalFriendshipTargetAdmission {
  return {
    beastTargetAdmitted: false,
    humanoidTargetAdmitted: false,
  };
}

export function srdSpellRecord(
  unitId: CreatureTypeProtectionAndCharmCatalogSpellUnitId,
): SpellRecord {
  const unit = unitLibrary.requireUnit(unitId);
  if (unit.kind !== "spell") {
    throw new Error(`Expected SRD catalog unit ${unitId} to be a Spell.`);
  }
  return unit;
}

export function animalFriendshipBattle(): BattleState {
  const spell = srdSpellRecord(animalFriendshipUnitId);
  return startBattleSessionRight({
    battleId: battleId("creature-type-protection-and-charm-selected-identity"),
    combatants: [
      spellcasterCreature({
        combatantId: casterId,
        displayName: "Animal Friendship caster",
        initiative: 20,
        className: "druid",
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "druid",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [spell],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        },
      }),
      statBlockCreature({
        combatantId: casterAllyId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 19,
      }),
      statBlockCreature({
        combatantId: beastTargetId,
        statBlock: statBlockWithCreatureType("beast"),
        initiative: 10,
      }),
      statBlockCreature({
        combatantId: humanoidTargetId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 9,
      }),
    ],
  }).state;
}

export function protectionFromEvilAndGoodBattle(): BattleState {
  const protection = srdSpellRecord(protectionFromEvilAndGoodUnitId);
  const charmPerson = srdSpellRecord(charmPersonUnitId);
  return startBattleSessionRight({
    battleId: battleId("creature-type-protection-and-charm-selected-identity"),
    combatants: [
      spellcasterCreature({
        combatantId: casterId,
        displayName: "Protection from Evil and Good caster",
        initiative: 20,
        className: "cleric",
        spellcasting: {
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: abilityModifier(3),
          },
          proficiencyBonus: proficiencyBonus(2),
          canCastSpells: true,
          cantrips: [],
          preparedSpells: [protection, charmPerson],
          featurePreparedSpells: [],
          spellAccesses: [],
          invocationSpellAccesses: [],
          spellbookRitualSpellAccesses: [],
          spellSlots: [{ spellLevel: 1, count: 1 }],
        },
      }),
      statBlockCreature({
        combatantId: undeadAttackerId,
        statBlock: statBlockWithCreatureType("undead"),
        initiative: 19,
      }),
      statBlockCreature({
        combatantId: humanoidAttackerId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 18,
      }),
      statBlockCreature({
        combatantId: feySourceId,
        statBlock: statBlockWithCreatureType("fey"),
        initiative: 17,
      }),
      statBlockCreature({
        combatantId: protectedTargetId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 10,
      }),
    ],
  }).state;
}

export function resolveProtectionFromEvilAndGood(): {
  readonly state: BattleState;
  readonly evidence: ProtectionFromEvilAndGoodEvidence;
} {
  const state = protectionFromEvilAndGoodBattle();
  const act = protectionFromEvilAndGoodSpellAct(state);
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const plainTarget = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetChoiceFill(
        targetHole,
        act.subject.procedureRef,
        casterId,
        protectedTargetId,
      ),
    ],
  });
  const protectedState = requireResolvedState(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetChoiceFill(
          targetHole,
          act.subject.procedureRef,
          casterId,
          protectedTargetId,
        ),
      ],
    }),
    "Expected Protection from Evil and Good to resolve.",
  );
  return {
    state: protectedState,
    evidence: {
      ...emptyProtectionFromEvilAndGoodEvidence(),
      knownWillingProtectionTargetAdmitted:
        targetHole.choices.includes(protectedTargetId),
      plainProtectionTargetRejected: plainTarget.tag === "invalid",
      protectionEffectPresent:
        protectionFromEvilAndGoodEffectPresentOnProtectedTarget(protectedState),
    },
  };
}

export function projectProtectionFromEvilAndGoodAttackRollModes(): {
  readonly state: BattleState;
  readonly evidence: ProtectionFromEvilAndGoodEvidence;
} {
  const resolved = resolveProtectionFromEvilAndGood();
  const undeadTurn = protectionFromEvilAndGoodUndeadAttackerTurn(
    resolved.state,
  );
  const humanoidTurn =
    protectionFromEvilAndGoodHumanoidAttackerTurn(undeadTurn);
  return {
    state: resolved.state,
    evidence: {
      ...resolved.evidence,
      scopedAttackRollDisadvantage:
        attackRollModeFor(
          undeadTurn,
          undeadAttackerId,
          protectedTargetId,
          "Scimitar",
        ) === "disadvantage",
      unscopedAttackRollNormal:
        attackRollModeFor(
          humanoidTurn,
          humanoidAttackerId,
          protectedTargetId,
          "Scimitar",
        ) === "normal",
    },
  };
}

export function projectProtectionFromEvilAndGoodCharmBoundary(): {
  readonly state: BattleState;
  readonly evidence: ProtectionFromEvilAndGoodEvidence;
} {
  const resolved = resolveProtectionFromEvilAndGood();
  const charmState = protectionFromEvilAndGoodBattle();
  const charmAct = spellAct(
    charmState,
    charmPersonUnitId,
    "saveGatedCondition",
  );
  const charmActor = charmState.combatants.get(charmAct.subject.actorId);
  const executableCharmInvocation =
    charmActor?.origin.kind === "character"
      ? characterSpellProcedure(
          charmActor.origin.execution,
          charmAct.subject.procedureRef,
        )
      : undefined;
  if (
    executableCharmInvocation === undefined ||
    executableCharmInvocation.procedure !== "saveGatedCondition"
  ) {
    throw new Error("Expected Charm Person mechanical spell execution.");
  }
  const charmEffect = selectedFixedConditionEffect(executableCharmInvocation);
  const scopedSourceApplied = applyFailedSaveSpellConditionEffects(
    resolved.state,
    feySourceId,
    [protectedTargetId],
    executableCharmInvocation,
    charmEffect,
  );
  const unscopedSourceApplied = applyFailedSaveSpellConditionEffects(
    resolved.state,
    humanoidAttackerId,
    [protectedTargetId],
    executableCharmInvocation,
    charmEffect,
  );
  const scopedPossession = resolveBattlePossessionAttempt({
    state: resolved.state,
    sourceCombatantId: feySourceId,
    targetId: protectedTargetId,
  });
  const unscopedPossession = resolveBattlePossessionAttempt({
    state: resolved.state,
    sourceCombatantId: humanoidAttackerId,
    targetId: protectedTargetId,
  });
  return {
    state: resolved.state,
    evidence: {
      ...resolved.evidence,
      scopedCharmPrevented: !spellConditionPresentOnProtectedTarget(
        scopedSourceApplied,
        feySourceId,
        executableCharmInvocation.sourceProcedureRef,
        "charmed",
      ),
      unscopedCharmApplied: spellConditionPresentOnProtectedTarget(
        unscopedSourceApplied,
        humanoidAttackerId,
        executableCharmInvocation.sourceProcedureRef,
        "charmed",
      ),
      scopedPossessionPrevented:
        scopedPossession.tag === "prevented" &&
        scopedPossession.prevention === "creatureTypeProtection",
      unscopedPossessionUnprevented: unscopedPossession.tag === "unprevented",
    },
  };
}

export function selectedFixedConditionEffect(
  invocation: Extract<
    SpellProcedureExecution,
    { readonly procedure: "saveGatedCondition" }
  >,
) {
  const selected = selectFailedSaveConditionEffect(invocation.effect, null);
  if (selected.tag !== "selected") {
    throw new Error("Expected a fixed failed-save condition effect.");
  }
  return selected.effect;
}

export function resolveProtectionFromEvilAndGoodRelevantCharmSave(): {
  readonly state: BattleState;
  readonly evidence: ProtectionFromEvilAndGoodEvidence;
} {
  const resolved = resolveProtectionFromEvilAndGood();
  const targetTurn = protectionFromEvilAndGoodProtectedTargetTurn(
    resolved.state,
  );
  const fixture = stateWithProtectionRelevantCharmOccurrences(targetTurn);
  const subject = protectionRelevantCharmSaveSubject(fixture.selectedEffect);
  const needsHole = resolveBattleSubject({
    state: fixture.state,
    subject,
    fills: [],
  });
  const saveHole = requireResultHole(needsHole, "savingThrowOutcome");
  const resolvedSave = requireResolvedState(
    resolveBattleSubject({
      state: fixture.state,
      subject,
      fills: [
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: protectedTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Protection from Evil and Good relevant-effect save to resolve.",
  );
  return {
    state: resolved.state,
    evidence: {
      ...resolved.evidence,
      relevantCharmSaveHasAdvantage: saveHole.targetRollModes.some(
        (rollMode) =>
          rollMode.targetId === protectedTargetId &&
          rollMode.rollMode === "advantage",
      ),
      relevantCharmSaveCleared: !effectPresentOnProtectedTarget(
        resolvedSave,
        fixture.selectedEffect,
      ),
      relevantCharmSiblingPreserved: effectPresentOnProtectedTarget(
        resolvedSave,
        fixture.siblingEffect,
      ),
    },
  };
}

export function protectionFromEvilAndGoodUndeadAttackerTurn(
  protectedState: BattleState,
): BattleState {
  return requireResolvedState(
    endTurn({ state: protectedState, actorId: casterId }),
    "Expected to advance to the scoped undead attacker.",
  );
}

export function protectionFromEvilAndGoodHumanoidAttackerTurn(
  undeadTurn: BattleState,
): BattleState {
  return requireResolvedState(
    endTurn({ state: undeadTurn, actorId: undeadAttackerId }),
    "Expected to advance to the unscoped humanoid attacker.",
  );
}

export function protectionFromEvilAndGoodProtectedTargetTurn(
  protectedState: BattleState,
): BattleState {
  const undeadTurn =
    protectionFromEvilAndGoodUndeadAttackerTurn(protectedState);
  const humanoidTurn =
    protectionFromEvilAndGoodHumanoidAttackerTurn(undeadTurn);
  const feyTurn = requireResolvedState(
    endTurn({ state: humanoidTurn, actorId: humanoidAttackerId }),
    "Expected to advance to the scoped fey source.",
  );
  return requireResolvedState(
    endTurn({ state: feyTurn, actorId: feySourceId }),
    "Expected to advance to the protected target.",
  );
}

export function spellcasterCreature(input: {
  readonly combatantId: CombatantId;
  readonly displayName: string;
  readonly initiative: number;
  readonly className: CharacterClassName;
  readonly spellcasting: CharacterSpellcastingInit;
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    displayName: input.displayName,
    initiative: initiativeScore(input.initiative),
    creatureInit: {
      kind: "character",
      characterId: characterId(`${input.combatantId}-character`),
      characterUnitRefs: [],
      classLevels: [{ className: input.className, level: 1 }],
      knownLanguages: ["Common"],
      d20Statistics: testCharacterD20Statistics(),
      weaponMasteries: [],
      armorClass: defaultArmorClassState(),
      size: "medium",
      speed: { walkFeet: movementFeet(30) },
      currentHp: Hp(12),
      maxHp: Hp(12),
      tempHp: Hp(0),
      ammunitionStocks: [],
      selectedLoadout: {},
      attack: null,
      unarmedStrike: {
        kind: "unarmedStrike",
        effect: {
          kind: "damage",
          damage: { kind: "base", damageType: "bludgeoning", flat: 1 },
        },
        attackAbility: "str",
        attackAbilityModifier: abilityModifier(0),
        attackBonus: attackBonus(2),
        damageAbilityModifier: abilityModifier(0),
      },
      spellcasting: input.spellcasting,
    },
  };
}

export function statBlockCreature(input: {
  readonly combatantId: CombatantId;
  readonly statBlock: StatBlockRecord;
  readonly initiative: number;
}): BattleCreatureInit {
  return {
    combatantId: input.combatantId,
    initiative: initiativeScore(input.initiative),
    unitCatalog: unitLibrary,
    statBlock: input.statBlock,
    currentHp: Hp(input.statBlock.statBlock.hp.value),
    tempHp: Hp(0),
    ammunitionStocks: [{ ammunition: "arrow", remaining: resourceCount(20) }],
    conditions: [],
  };
}

export function statBlockWithCreatureType(
  creatureType: StatBlockRecord["statBlock"]["creatureType"],
): StatBlockRecord {
  const base = assertStatBlockForTest(
    statBlockCatalog,
    parseSharedStatBlockId("stat_block_goblin_warrior"),
  );
  return {
    ...base,
    id: parseSharedStatBlockId(`stat_block_selected_identity_${creatureType}`),
    name: `Selected Identity ${creatureType}`,
    statBlock: {
      ...base.statBlock,
      creatureType,
    },
  };
}

export function protectionFromEvilAndGoodSpellAct(
  state: BattleState,
): ActionSpellAct {
  return spellAct(
    state,
    protectionFromEvilAndGoodUnitId,
    "creatureTypeProtection",
  );
}

export function spellAct(
  state: BattleState,
  unitId: string,
  expectedProcedure: "creatureTypeProtection" | "saveGatedCondition",
): ActionSpellAct {
  const act = battleActsWithReducerRouteEvents(
    state,
    discoverBattleActCandidates(state),
  ).find((candidate): candidate is ActionSpellAct => {
    if (candidate.subject.tag !== "actionSpell") return false;
    const actor = state.combatants.get(candidate.subject.actorId);
    return (
      actor?.origin.kind === "character" &&
      characterSpellProcedure(
        actor.origin.execution,
        candidate.subject.procedureRef,
      )?.procedure === expectedProcedure
    );
  });
  if (act === undefined) {
    throw new Error(`Expected ${unitId} spell act.`);
  }
  return act;
}

export function attackRollModeFor(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId,
  attackName: string,
): "advantage" | "disadvantage" | "normal" {
  const act = statBlockAttackAct(state, actorId, attackName);
  const targetHole = requireResultHole(
    resolveBattleSubject({ state, subject: act.subject, fills: [] }),
    "targetChoice",
  );
  const rollHole = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [attackTargetFill(targetHole, actorId, targetId, act.subject)],
    }),
    "attackRoll",
  );
  return rollHole.rollMode ?? "normal";
}

export function statBlockAttackAct(
  state: BattleState,
  actorId: CombatantId,
  attackName: string,
): StatBlockAttackAct {
  const creature = state.combatants.get(actorId);
  if (creature?.origin.kind !== "statBlock") {
    throw new Error(`Expected Stat Block attacker ${actorId}.`);
  }
  const procedureRef = statBlockProcedurePresentationsForStateForTest(
    state,
    actorId,
  ).find(
    (candidate) => candidate.kind === "attack" && candidate.name === attackName,
  )?.procedureRef;
  if (procedureRef === undefined) {
    throw new Error(`Expected ${attackName} procedure ref.`);
  }
  const matchingActs = discoverBattleActCandidates(state).filter(
    (candidate): candidate is StatBlockAttackAct =>
      candidate.subject.tag === "action" &&
      candidate.subject.actorId === actorId &&
      candidate.subject.action === "attack" &&
      candidate.subject.procedureRef === procedureRef &&
      battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest(
        candidate.subject,
        "rolled",
      ) &&
      candidate.subject.procedureRef !== undefined,
  );
  if (matchingActs.length !== 1) {
    throw new Error(`Expected one rolled ${attackName} stat block attack act.`);
  }
  const act = matchingActs[0];
  if (act === undefined) throw new Error("Expected one matching attack act.");
  return act;
}

export function animalFriendshipTargetAdmission(
  state: BattleState,
): AnimalFriendshipTargetAdmission {
  const targetHole = requireHole(
    animalFriendshipSpellAct(state).initialHoles,
    "spellTargetList",
  );
  return {
    beastTargetAdmitted: targetHole.choices.includes(beastTargetId),
    humanoidTargetAdmitted: targetHole.choices.includes(humanoidTargetId),
  };
}

export function resolveAnimalFriendshipFailedSave(
  state: BattleState,
): BattleState {
  const act = animalFriendshipSpellAct(state);
  const targetHole = requireHole(act.initialHoles, "spellTargetList");
  const targetFill = spellTargetListFill(
    targetHole,
    [beastTargetId],
    act.subject.procedureRef,
  );
  const saveHole = requireResultHole(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill],
    }),
    "savingThrowOutcome",
  );
  return requireResolvedState(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: beastTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Animal Friendship to resolve.",
  );
}

export function animalFriendshipSpellAct(state: BattleState): ActionSpellAct {
  return spellAct(state, animalFriendshipUnitId, "saveGatedCondition");
}

export function spellTargetListFill(
  hole: Extract<BattleHole, { readonly kind: "spellTargetList" }>,
  targetIds: readonly CombatantId[],
  sourceProcedureRef: BattleProcedureExecutionRef,
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  return {
    kind: "spellTargetList",
    holeId: hole.holeId,
    value: { targetIds },
    spatialFacts: targetIds.map((targetId) => ({
      kind: "spellTarget",
      casterId,
      targetId,
      sourceProcedureRef,
    })),
  };
}

export function spellTargetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  sourceProcedureRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "spellTarget",
        casterId: actorId,
        targetId,
        sourceProcedureRef,
      },
    ],
  };
}

export function knownWillingSpellTargetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  sourceProcedureRef: BattleProcedureExecutionRef,
  actorId: CombatantId,
  targetId: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  const base = spellTargetChoiceFill(
    hole,
    sourceProcedureRef,
    actorId,
    targetId,
  );
  return {
    ...base,
    spatialFacts: [
      ...(base.spatialFacts ?? []),
      {
        kind: "spellTargetKnownWilling",
        casterId: actorId,
        targetId,
        sourceProcedureRef,
      },
    ],
  };
}

export function attackTargetFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  actorId: CombatantId,
  targetId: CombatantId,
  selection: BattleAttackExecutionSelection,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value: targetId,
    spatialFacts: [
      {
        kind: "attackTargetDistance",
        actorId,
        targetId,
        ...selection,
        distanceFeet: movementFeet(5),
      },
    ],
  };
}

export function savingThrowOutcomeFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    value: { outcomes },
  };
}

export function requireResultHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  return requireHole(
    battleResolutionHolesForTest(requireNeedsHolesResult(result)),
    kind,
  );
}

export function requireNeedsHolesResult(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "needsHoles" }> {
  if (result.tag !== "needsHoles") {
    throw new Error("Expected needsHoles result.");
  }
  return result;
}

export function requireResolvedState(
  result: BattleResolutionResult,
  message: string,
): BattleState {
  return requireResolvedResult(result, message).state;
}

export function requireResolvedResult(
  result: BattleResolutionResult,
  message: string,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "resolved") {
    throw new Error(
      result.tag === "invalid" ? `${message} ${result.message}` : message,
    );
  }
  return result;
}

export function requireHole<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

export function requireCombatantState(
  state: BattleState,
  combatantId: CombatantId,
): BattleCreatureState {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return combatant;
}

export function protectionFromEvilAndGoodEffectPresentOnProtectedTarget(
  state: BattleState,
): boolean {
  return (
    state.combatants
      .get(protectedTargetId)
      ?.activeEffects.some(
        (effect) =>
          effect.kind === "creatureTypeProtection" &&
          effect.sourceCombatantId === casterId &&
          effect.protections.some(
            (protection) =>
              protection.kind === "attack_rolls_against_target" &&
              protection.mode === "disadvantage",
          ) &&
          effect.protections.some(
            (protection) =>
              protection.kind === "relevant_effect_protection" &&
              protection.conditions.includes("charmed") &&
              protection.conditions.includes("frightened") &&
              protection.outcomes.some(
                (outcome) => outcome.kind === "new_applications",
              ) &&
              protection.outcomes.some(
                (outcome) =>
                  outcome.kind === "new_saves_against_existing_effects",
              ),
          ),
      ) ?? false
  );
}

export function spellConditionPresentOnProtectedTarget(
  state: BattleState,
  sourceCombatantId: CombatantId,
  sourceProcedureRef: BattleProcedureExecutionRef,
  condition: Condition,
): boolean {
  return (
    state.combatants
      .get(protectedTargetId)
      ?.activeEffects.some(
        (effect) =>
          effect.kind === "condition" &&
          effect.sourceProcedureRef === sourceProcedureRef &&
          effect.sourceCombatantId === sourceCombatantId &&
          givesCondition(effect, condition),
      ) ?? false
  );
}

export function protectionRelevantCharmEffect(): Omit<
  ConditionActiveEffectEndingBy<"repeatSave">,
  "effectRef" | "sourceProcedureRef" | "sourceCombatantId"
> {
  return {
    kind: "condition",
    conditions: ["charmed"],
    end: {
      kind: "repeatSave" as const,
      save: { ability: "wis", dc: { kind: "fixed", dc: difficultyClass(13) } },
    },
    expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
    turnStartDamage: null,
    turnRestriction: null,
    speed: null,
  };
}

export function stateWithProtectionRelevantCharmOccurrences(
  state: BattleState,
): {
  readonly state: BattleState;
  readonly selectedEffect: ProtectionRelevantCharmActiveEffect;
  readonly siblingEffect: ProtectionRelevantCharmActiveEffect;
} {
  // This witness deliberately begins below spell admission with two
  // pre-existing, same-shape effects. Canonical target-owned occurrence refs
  // make the runtime command's selected identity observable without claiming
  // an admitted Fey spell procedure.
  const selectedAllocation =
    battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
      state,
      sourceCombatantId: feySourceId,
      ownerId: protectedTargetId,
      effect: protectionRelevantCharmEffect(),
    });
  const siblingAllocation =
    battleStateWithLowLevelSourceOwnedEffectOccurrenceForTest({
      state: selectedAllocation.state,
      sourceCombatantId: feySourceId,
      ownerId: protectedTargetId,
      effect: protectionRelevantCharmEffect(),
    });
  const target = siblingAllocation.state.combatants.get(protectedTargetId);
  const selectedOccurrence = target?.activeEffects.find(
    (effect) => effect.effectRef === selectedAllocation.effectRef,
  );
  const siblingOccurrence = target?.activeEffects.find(
    (effect) => effect.effectRef === siblingAllocation.effectRef,
  );
  if (
    selectedOccurrence === undefined ||
    !isConditionActiveEffectEndingBy(selectedOccurrence, "repeatSave") ||
    siblingOccurrence === undefined ||
    !isConditionActiveEffectEndingBy(siblingOccurrence, "repeatSave")
  ) {
    throw new Error("Expected two allocated relevant-charm occurrences.");
  }
  if (selectedOccurrence.effectRef === siblingOccurrence.effectRef) {
    throw new Error("Relevant-charm occurrences must have distinct refs.");
  }
  return {
    state: siblingAllocation.state,
    selectedEffect: selectedOccurrence,
    siblingEffect: siblingOccurrence,
  };
}

export function effectPresentOnProtectedTarget(
  state: BattleState,
  effect: ProtectionRelevantCharmActiveEffect,
): boolean {
  const effectRef = spellActiveEffectExecutionRef(effect);
  return requireCombatantState(state, protectedTargetId).activeEffects.some(
    (candidate) =>
      "effectRef" in candidate && candidate.effectRef === effectRef,
  );
}

export function projectCreatureTypeProtectionAndCharmSelectedIdentityState(
  state: BattleState,
  targetAdmission: AnimalFriendshipTargetAdmission,
  protectionEvidence: ProtectionFromEvilAndGoodEvidence,
  lastResult: CreatureTypeProtectionAndCharmSelectedIdentityLastResult,
): CreatureTypeProtectionAndCharmSelectedIdentityProjection {
  const snapshot = snapshotBattle(state);
  const target = snapshot.combatants.find(
    (combatant) => combatant.combatantId === beastTargetId,
  );
  return {
    beastTargetAdmitted: targetAdmission.beastTargetAdmitted,
    humanoidTargetAdmitted: targetAdmission.humanoidTargetAdmitted,
    knownWillingProtectionTargetAdmitted:
      protectionEvidence.knownWillingProtectionTargetAdmitted,
    plainProtectionTargetRejected:
      protectionEvidence.plainProtectionTargetRejected,
    protectionEffectPresent:
      protectionEvidence.protectionEffectPresent ||
      protectionFromEvilAndGoodEffectPresentOnProtectedTarget(state),
    scopedAttackRollDisadvantage:
      protectionEvidence.scopedAttackRollDisadvantage,
    unscopedAttackRollNormal: protectionEvidence.unscopedAttackRollNormal,
    scopedCharmPrevented: protectionEvidence.scopedCharmPrevented,
    unscopedCharmApplied: protectionEvidence.unscopedCharmApplied,
    scopedPossessionPrevented: protectionEvidence.scopedPossessionPrevented,
    unscopedPossessionUnprevented:
      protectionEvidence.unscopedPossessionUnprevented,
    relevantCharmSaveHasAdvantage:
      protectionEvidence.relevantCharmSaveHasAdvantage,
    relevantCharmSaveCleared: protectionEvidence.relevantCharmSaveCleared,
    relevantCharmSiblingPreserved:
      protectionEvidence.relevantCharmSiblingPreserved,
    targetCharmed:
      target === undefined
        ? false
        : snapshotHasCondition(target.conditions, "charmed"),
    animalFriendshipEffectPresent:
      animalFriendshipEffectPresentOnBeastTarget(state),
    actionAvailable: snapshot.turn.actionResources.some(
      (resource) => resource.source === "turn",
    ),
    firstLevelSlotsExpended: expendedSlotsForSpellLevel(state, casterId, 1),
    lastResult,
  };
}

export function snapshotHasCondition(
  conditions: readonly Condition[],
  condition: Condition,
): boolean {
  return conditions.includes(condition);
}

export function animalFriendshipEffectPresentOnBeastTarget(
  state: BattleState,
): boolean {
  return (
    state.combatants
      .get(beastTargetId)
      ?.activeEffects.some(
        (effect) =>
          effect.kind === "condition" &&
          effect.sourceCombatantId === casterId &&
          givesCondition(effect, "charmed"),
      ) ?? false
  );
}

export function expendedSlotsForSpellLevel(
  state: BattleState,
  combatantId: CombatantId,
  spellLevel: number,
): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant?.origin.kind !== "character") {
    throw new Error(
      "Expected Creature Type Protection and Charm caster character origin.",
    );
  }
  return (
    combatant.origin.spellcasting?.spellSlots.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}

export function initialProtectionCharmRoute(): readonly ReducerRouteEvent[] {
  return [battleReducerStartRouteEvent()];
}

export function publicAnimalFriendshipFailedSaveRoute(): readonly ReducerRouteEvent[] {
  const walk = resolveAnimalFriendshipFailedSaveWalk(animalFriendshipBattle());
  return [
    ...initialProtectionCharmRoute(),
    ...routeEventsWithSubject(walk.act, "protectionCharmActiveEffect"),
    ...routeEventsOf(walk.awaitingSave),
    ...routeEventsOf(walk.resolved),
  ];
}

export function publicAnimalFriendshipCasterDamageBreakRoute(): readonly ReducerRouteEvent[] {
  const walk = resolveAnimalFriendshipFailedSaveWalk(animalFriendshipBattle());
  const allyTurn = requireResolvedState(
    endTurn({ state: walk.resolved.state, actorId: casterId }),
    "Expected to advance to the caster ally.",
  );
  const attack = statBlockAttackAct(allyTurn, casterAllyId, "Scimitar");
  const targetHole = requireResultHole(
    resolveBattleSubject({
      state: allyTurn,
      subject: attack.subject,
      fills: [],
    }),
    "targetChoice",
  );
  const attackTarget = attackTargetFill(
    targetHole,
    casterAllyId,
    beastTargetId,
    attack.subject,
  );
  const targetFill = attackTarget;
  const awaitingAttack = resolveBattleSubject({
    state: allyTurn,
    subject: attack.subject,
    fills: [targetFill],
  });
  const attackHole = requireResultHole(awaitingAttack, "attackRoll");
  const attackFill = attackRollFill(attackHole, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingDamage = resolveBattleSubject({
    state: allyTurn,
    subject: attack.subject,
    fills: [targetFill, attackFill],
  });
  const damageHole = requireResultHole(awaitingDamage, "rolledDice");
  const damageFill = damageRollFillWithGroups(damageHole, [[1]]);
  const relationshipHole = requireResultHole(
    resolveBattleSubject({
      state: allyTurn,
      subject: attack.subject,
      fills: [targetFill, attackFill, damageFill],
    }),
    "damageRelationshipDecisions",
  );
  expect(relationshipHole).toMatchObject({
    damageEventHoleId: damageHole.holeId,
    damageSourceId: casterAllyId,
    questions: [
      {
        kind: "targetDamagedByCasterOrAlly",
        targetId: beastTargetId,
        effectSourceId: casterId,
      },
    ],
  });
  expect(relationshipHole).not.toHaveProperty("targetIds");
  const resolvedDamage = requireResolvedResult(
    resolveBattleSubject({
      state: allyTurn,
      subject: attack.subject,
      fills: [
        targetFill,
        attackFill,
        damageFill,
        {
          kind: "damageRelationshipDecisions",
          holeId: relationshipHole.holeId,
          answers: [
            {
              questionId: relationshipHole.questions[0].questionId,
              answer: true,
            },
          ],
        },
      ],
    }),
    "Expected ally weapon damage to break Animal Friendship.",
  );
  expect(
    resolvedDamage.state.combatants
      .get(beastTargetId)
      ?.activeEffects.some(
        (effect) =>
          isConditionActiveEffectEndingBy(effect, "escape") &&
          effect.end.escape.kind === "targetDamagedByCasterOrAlly",
      ),
  ).toBe(false);
  return [
    ...publicAnimalFriendshipFailedSaveRoute(),
    ...routeEventsOf(resolvedDamage).filter(
      (event) =>
        "subject" in event && event.subject === "charmSourceDamageBreak",
    ),
  ];
}

export function publicProtectionFromEvilAndGoodAttackRollModeRoute(): readonly ReducerRouteEvent[] {
  const protectedState = resolveProtectionFromEvilAndGoodWalk().resolved.state;
  const undeadTurn =
    protectionFromEvilAndGoodUndeadAttackerTurn(protectedState);
  const attack = statBlockAttackAct(undeadTurn, undeadAttackerId, "Scimitar");
  const targetHole = requireResultHole(
    resolveBattleSubject({
      state: undeadTurn,
      subject: attack.subject,
      fills: [],
    }),
    "targetChoice",
  );
  const awaitingAttack = resolveBattleSubject({
    state: undeadTurn,
    subject: attack.subject,
    fills: [
      attackTargetFill(
        targetHole,
        undeadAttackerId,
        protectedTargetId,
        attack.subject,
      ),
    ],
  });
  return [
    ...initialProtectionCharmRoute(),
    ...routeEventsOf(awaitingAttack).filter(
      (event) =>
        "subject" in event && event.subject === "protectionCharmActiveEffect",
    ),
  ];
}

export function publicProtectionFromEvilAndGoodPreventionRoute(): readonly ReducerRouteEvent[] {
  const resolved = resolveProtectionFromEvilAndGood();
  const protectedTargetTurn = protectionFromEvilAndGoodProtectedTargetTurn(
    resolved.state,
  );
  const scopedCharm = requireResolvedResult(
    resolveBattleSubject({
      state: protectedTargetTurn,
      subject: {
        tag: "runtimeCommand",
        actorId: protectedTargetId,
        command: "creatureTypeProtectionConditionAttempt",
        sourceCombatantId: feySourceId,
        condition: "charmed",
      },
      fills: [],
    }),
    "Expected scoped Charmed condition attempt to resolve.",
  );
  if (
    spellConditionPresentOnProtectedTarget(
      scopedCharm.state,
      feySourceId,
      battleProcedureExecutionRefForTest(
        String(protectionFromEvilAndGoodUnitId),
      ),
      "charmed",
    )
  ) {
    throw new Error("Expected scoped charm to be prevented.");
  }
  const scopedPossession = resolveBattleSubject({
    state: protectedTargetTurn,
    subject: {
      tag: "runtimeCommand",
      actorId: protectedTargetId,
      command: "creatureTypeProtectionPossessionAttempt",
      sourceCombatantId: feySourceId,
    },
    fills: [],
  });
  requireResolvedResult(
    scopedPossession,
    "Expected scoped possession attempt to resolve.",
  );
  return [
    ...initialProtectionCharmRoute(),
    ...routeEventsOf(scopedCharm).filter(
      (event) =>
        "subject" in event && event.subject === "protectionCharmActiveEffect",
    ),
    ...routeEventsWithOwner(scopedPossession, "battleCreatureState"),
  ];
}

export function publicProtectionFromEvilAndGoodRelevantSaveRoute(): readonly ReducerRouteEvent[] {
  const resolved = resolveProtectionFromEvilAndGood();
  const targetTurn = protectionFromEvilAndGoodProtectedTargetTurn(
    resolved.state,
  );
  const fixture = stateWithProtectionRelevantCharmOccurrences(targetTurn);
  const subject = protectionRelevantCharmSaveSubject(fixture.selectedEffect);
  const needsSave = resolveBattleSubject({
    state: fixture.state,
    subject,
    fills: [],
  });
  return [...initialProtectionCharmRoute(), ...routeEventsOf(needsSave)];
}

export type AnimalFriendshipFailedSaveWalk = {
  readonly act: ActionSpellAct;
  readonly awaitingSave: Extract<
    BattleResolutionResult,
    { readonly tag: "needsHoles" }
  >;
  readonly resolved: Extract<
    BattleResolutionResult,
    { readonly tag: "resolved" }
  >;
};

export function resolveAnimalFriendshipFailedSaveWalk(
  state: BattleState,
): AnimalFriendshipFailedSaveWalk {
  const act = animalFriendshipSpellAct(state);
  const targetHole = requireHole(act.initialHoles, "spellTargetList");
  const targetFill = spellTargetListFill(
    targetHole,
    [beastTargetId],
    act.subject.procedureRef,
  );
  const awaitingSave = requireNeedsHolesResult(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [targetFill],
    }),
  );
  const saveHole = requireHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  const resolved = requireResolvedResult(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        targetFill,
        savingThrowOutcomeFill(saveHole, [
          {
            targetId: beastTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    }),
    "Expected Animal Friendship to resolve.",
  );
  return { act, awaitingSave, resolved };
}

export type ProtectionFromEvilAndGoodWalk = {
  readonly act: ActionSpellAct;
  readonly resolved: Extract<
    BattleResolutionResult,
    { readonly tag: "resolved" }
  >;
};

export function resolveProtectionFromEvilAndGoodWalk(): ProtectionFromEvilAndGoodWalk {
  const state = protectionFromEvilAndGoodBattle();
  const act = protectionFromEvilAndGoodSpellAct(state);
  const targetHole = requireHole(act.initialHoles, "targetChoice");
  const resolved = requireResolvedResult(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetChoiceFill(
          targetHole,
          act.subject.procedureRef,
          casterId,
          protectedTargetId,
        ),
      ],
    }),
    "Expected Protection from Evil and Good to resolve.",
  );
  return { act, resolved };
}

export function routeEventsOf(source: {
  readonly routeEvents?: readonly BattleReducerRouteEvent[];
}): readonly ReducerRouteEvent[] {
  if (source.routeEvents === undefined || source.routeEvents.length === 0) {
    throw new Error("Expected public protection/charm route events.");
  }
  return source.routeEvents;
}

export function routeEventsWithSubject(
  source: { readonly routeEvents?: readonly BattleReducerRouteEvent[] },
  subject: Extract<ReducerRouteEvent, { readonly subject: string }>["subject"],
): readonly ReducerRouteEvent[] {
  const routeEvents = routeEventsOf(source).filter(
    (event) => "subject" in event && event.subject === subject,
  );
  if (routeEvents.length === 0) {
    throw new Error(`Expected public route events for subject ${subject}.`);
  }
  return routeEvents;
}

export function routeEventsWithOwner(
  source: { readonly routeEvents?: readonly BattleReducerRouteEvent[] },
  owner: ReducerRouteEvent["owner"],
): readonly ReducerRouteEvent[] {
  const routeEvents = routeEventsOf(source).filter(
    (event) => "owner" in event && event.owner === owner,
  );
  if (routeEvents.length === 0) {
    throw new Error(`Expected public route events for owner ${owner}.`);
  }
  return routeEvents;
}
