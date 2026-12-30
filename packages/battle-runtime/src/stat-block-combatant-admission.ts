import { armorClass } from "@dnd/shared-algebras/armor-class-algebra";
import type { SurfaceCondition } from "@dnd/shared/game-facts";
import { Hp, PositiveInteger } from "@dnd/shared/types";
import { Brand, Result } from "effect";

import { optionalProperty } from "./optional-property.ts";
import type {
  BattleStateInitIssueFacts,
  BattleStateInitLeafIssue,
  BattleStatBlockInitializationIssue,
} from "./battle-state-execution.ts";
import {
  type BattleExecutionScopeOrdinal,
  type BattleId,
  type CombatantId,
  type StatBlockSpellInvocationRef,
} from "./identity.ts";
import type {
  AdmittedBattleStatBlockCombatant,
  BattleStatBlockCombatantInitialization,
} from "./stat-block-combatant-execution-state.ts";
import {
  parseStatBlockCreatureUses,
  admitStatBlockResourceGraph,
  type BattleStatBlockCombatantFacts,
  type BattleStatBlockExecutionSource,
  type BattleStatBlockExecutionSourceInput,
  type BattleStatBlockRuntimeResource,
} from "./stat-block-execution-state.ts";
import { admitStatBlockSpellInvocationDelta } from "./procedure-admission/stat-block-spell-invocation-deltas.ts";
import {
  statBlockCombatantFromTemplate,
  type StatBlockCombatantTemplate,
} from "./stat-block-combatant-template.ts";
import { admittedStatBlockOccurrences } from "./stat-block-execution.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.INITIAL_CONDITION_IMMUNITY

const StatBlockCombatantTemplate = Brand.nominal<StatBlockCombatantTemplate>();

export type BattleStatBlockCombatantSource = {
  readonly id: BattleStatBlockExecutionSource["id"];
  readonly challengeRating: BattleStatBlockExecutionSource["challengeRating"];
  readonly statBlock: BattleStatBlockCombatantFacts;
  readonly procedures: BattleStatBlockExecutionSource["procedures"];
  readonly resources: readonly BattleStatBlockRuntimeResource[];
  readonly legendaryActionUses?: NonNullable<
    BattleStatBlockExecutionSource["legendaryActionUses"]
  >;
  readonly failedSavingThrowSuccessUses?: NonNullable<
    BattleStatBlockExecutionSource["failedSavingThrowSuccessUses"]
  >;
} & Brand.Brand<"BattleStatBlockCombatantSource">;

const BattleStatBlockCombatantSource =
  Brand.nominal<BattleStatBlockCombatantSource>();

type StatBlockCombatantAdmissionIssue = Extract<
  BattleStateInitLeafIssue,
  | { readonly tag: "battleStateInitIssue" }
  | { readonly tag: "statBlockResourceGraphIssue" }
>;

export type StatBlockResourceGraphCombatantAdmissionIssue = Extract<
  StatBlockCombatantAdmissionIssue,
  { readonly tag: "statBlockResourceGraphIssue" }
>;

export function statBlockInitialConditionImmunityIssue(
  source: BattleStatBlockCombatantSource,
  conditions: readonly SurfaceCondition[],
  combatantId: CombatantId,
): BattleStatBlockInitializationIssue | null {
  const authoredImmunities = source.statBlock.immunities;
  const fixedConditionImmunities: readonly SurfaceCondition[] =
    authoredImmunities !== undefined && "conditions" in authoredImmunities
      ? authoredImmunities.conditions
      : [];
  const immuneInitialCondition = conditions.find((condition) =>
    fixedConditionImmunities.includes(condition),
  );
  return immuneInitialCondition === undefined
    ? null
    : {
        tag: "battleStateInitIssue",
        message: `Stat Block combatant is immune to initial ${immuneInitialCondition} condition.`,
        kind: "initialConditionImmune",
        combatantId,
        condition: immuneInitialCondition,
      };
}

export function admitBattleStatBlockCombatant(input: {
  readonly battleId: BattleId;
  readonly combatantId: CombatantId;
  readonly statBlock: BattleStatBlockExecutionSource;
  readonly startingScopeOrdinal: BattleExecutionScopeOrdinal;
}): Result.Result<
  AdmittedBattleStatBlockCombatant,
  StatBlockCombatantAdmissionIssue
> {
  const source = battleStatBlockCombatantSource(input.statBlock);
  if (Result.isFailure(source)) return Result.fail(source.failure);
  return admitBattleStatBlockCombatantSource({
    battleId: input.battleId,
    combatantId: input.combatantId,
    source: source.success,
    startingScopeOrdinal: input.startingScopeOrdinal,
  });
}

export function admitBattleStatBlockCombatantSource(input: {
  readonly battleId: BattleId;
  readonly combatantId: CombatantId;
  readonly source: BattleStatBlockCombatantSource;
  readonly startingScopeOrdinal: BattleExecutionScopeOrdinal;
}): Result.Result<
  AdmittedBattleStatBlockCombatant,
  StatBlockCombatantAdmissionIssue
> {
  return Result.map(
    statBlockCombatantTemplateFromSource(input.source, input.combatantId),
    (template) =>
      statBlockCombatantFromTemplate({
        battleId: input.battleId,
        combatantId: input.combatantId,
        template,
        startingScopeOrdinal: input.startingScopeOrdinal,
      }),
  );
}

/** Admits the Stat Block of a creature that `summonerId` can bring in. */
export function admitStatBlockCombatantTemplate(
  statBlock: BattleStatBlockExecutionSource,
  summonerId: CombatantId,
): Result.Result<StatBlockCombatantTemplate, StatBlockCombatantAdmissionIssue> {
  return Result.flatMap(battleStatBlockCombatantSource(statBlock), (source) =>
    statBlockCombatantTemplateFromSource(source, summonerId),
  );
}

function statBlockCombatantTemplateFromSource(
  source: BattleStatBlockCombatantSource,
  combatantId: CombatantId,
): Result.Result<StatBlockCombatantTemplate, StatBlockCombatantAdmissionIssue> {
  const resourceGraph = admitStatBlockResourceGraph(source);
  if (Result.isFailure(resourceGraph)) {
    return Result.fail({
      tag: "statBlockResourceGraphIssue",
      issues: resourceGraph.failure,
    });
  }
  const statBlock = resourceGraph.success;
  if (typeof statBlock.statBlock.creatureType !== "string") {
    return issue("Battle runtime requires a concrete creature type.", {
      kind: "statBlockCombatantInvalid",
      combatantId: combatantId,
      constraint: "concreteCreatureTypeRequired",
    });
  }
  if (statBlock.statBlock.resistances?.kind === "choose_one_from") {
    return issue(
      "Battle runtime requires Stat Block resistance choices to be resolved before admission.",
      {
        kind: "statBlockCombatantInvalid",
        combatantId: combatantId,
        constraint: "resolvedResistanceChoiceRequired",
      },
    );
  }
  return Result.succeed(
    StatBlockCombatantTemplate({
      statBlockId: statBlock.id,
      mechanics: statBlockCombatantMechanics(
        statBlock.challengeRating,
        statBlock.statBlock,
        statBlock.statBlock.resistances?.damageTypes ?? [],
      ),
      initialization: {
        armorClass: armorClass(statBlock.statBlock.ac.value),
        maxHp: Hp(statBlock.statBlock.hp.value),
        size: statBlock.statBlock.size,
      },
      occurrences: admittedStatBlockOccurrences(statBlock),
    }),
  );
}

/** Derive evidence from the same bound invocations and Armor Class used at initialization. */
export function statBlockArmorClassInitializationEvidence(input: {
  readonly execution: AdmittedBattleStatBlockCombatant["origin"]["execution"];
  readonly armorClass: BattleStatBlockCombatantInitialization["armorClass"];
}): {
  readonly armorClass: BattleStatBlockCombatantInitialization["armorClass"];
  readonly includedEffects: readonly {
    readonly invocationRef: StatBlockSpellInvocationRef;
    readonly deltaOrdinal: PositiveInteger;
  }[];
} {
  const includedEffects = input.execution.procedureBindings.flatMap(
    ({ procedureRef, procedure }) => {
      if (procedure.kind !== "spellcasting") return [];
      return procedure.groups.flatMap((group) =>
        group.invocations.flatMap((invocation) => {
          if (invocation.kind !== "restricted") return [];
          return invocation.deltas.flatMap((delta, index) =>
            admitStatBlockSpellInvocationDelta(delta).kind ===
            "armorClassAlreadyIncludesEffect"
              ? [
                  {
                    invocationRef: {
                      procedureRef,
                      groupOrdinal: group.groupOrdinal,
                      invocationOrdinal: invocation.invocationOrdinal,
                    },
                    deltaOrdinal: PositiveInteger(index + 1),
                  },
                ]
              : [],
          );
        }),
      );
    },
  );
  return { armorClass: input.armorClass, includedEffects };
}

function statBlockCombatantMechanics(
  challengeRating: BattleStatBlockCombatantSource["challengeRating"],
  statBlock: BattleStatBlockCombatantFacts,
  resistances: AdmittedBattleStatBlockCombatant["origin"]["mechanics"]["resistances"],
): AdmittedBattleStatBlockCombatant["origin"]["mechanics"] {
  return {
    challengeRating,
    creatureType: statBlock.creatureType,
    speeds: statBlock.speeds,
    abilityScores: statBlock.abilityScores,
    savingThrowModifiers: statBlock.savingThrowModifiers ?? [],
    savingThrowRollModes: statBlock.savingThrowRollModes,
    stateAttackRollModes: statBlock.stateAttackRollModes,
    abilityCheckRollModes: statBlock.abilityCheckRollModes,
    unprovokingMovements: statBlock.unprovokingMovements,
    reactionOnEveryTurn: statBlock.reactionOnEveryTurn,
    saveDamageReplacements: statBlock.saveDamageReplacements,
    constantConditions: statBlock.constantConditions,
    automaticMagicDefense: statBlock.automaticMagicDefense,
    ...optionalProperty("multipleHeads", statBlock.multipleHeads),
    opportunityAttackReactionPerExtraHead:
      statBlock.opportunityAttackReactionPerExtraHead,
    ...optionalProperty(
      "summonerHealingLinkRangeFeet",
      statBlock.summonerHealingLinkRangeFeet,
    ),
    skillModifiers: statBlock.skillModifiers ?? [],
    vulnerabilities: statBlock.vulnerabilities?.damageTypes ?? [],
    resistances,
    immunities: statBlockFixedImmunities(statBlock),
    specialSenses: statBlock.senses ?? [],
    initiativeModifier: statBlock.initiativeModifier,
    initiativeScore: statBlock.initiativeScore,
    passivePerception: statBlock.passivePerception,
  };
}

function statBlockFixedImmunities(
  statBlock: BattleStatBlockCombatantFacts,
): AdmittedBattleStatBlockCombatant["origin"]["mechanics"]["immunities"] {
  return {
    damageTypes:
      statBlock.immunities !== undefined &&
      "damageTypes" in statBlock.immunities
        ? statBlock.immunities.damageTypes
        : [],
    conditions:
      statBlock.immunities !== undefined && "conditions" in statBlock.immunities
        ? statBlock.immunities.conditions
        : [],
  };
}

export function battleStatBlockCombatantSource(
  statBlock: BattleStatBlockExecutionSourceInput,
): Result.Result<
  BattleStatBlockCombatantSource,
  StatBlockCombatantAdmissionIssue
> {
  if (statBlock.statBlock.ac.kind !== "literal") {
    return issue("Battle runtime requires literal Stat Block Armor Class.", {
      kind: "statBlockSourceInvalid",
      statBlockId: statBlock.id,
      constraint: "literalArmorClassRequired",
    });
  }
  if (statBlock.statBlock.hp.kind !== "literal") {
    return issue("Battle runtime requires literal Stat Block maximum HP.", {
      kind: "statBlockSourceInvalid",
      statBlockId: statBlock.id,
      constraint: "literalMaximumHitPointsRequired",
    });
  }
  const hp = PositiveInteger.result(statBlock.statBlock.hp.value);
  if (Result.isFailure(hp)) {
    return issue(
      "Battle runtime requires Stat Block maximum HP to be a positive integer.",
      {
        kind: "statBlockSourceInvalid",
        statBlockId: statBlock.id,
        constraint: "positiveMaximumHitPointsRequired",
      },
    );
  }
  if (typeof statBlock.statBlock.size !== "string") {
    return issue("Battle runtime requires a concrete creature Size.", {
      kind: "statBlockSourceInvalid",
      statBlockId: statBlock.id,
      constraint: "concreteSizeRequired",
    });
  }
  const uses = parseStatBlockCreatureUses(statBlock);
  if (Result.isFailure(uses)) {
    return issue(
      uses.failure === "legendaryActionUses"
        ? "Battle runtime requires Stat Block Legendary Action uses to be a positive integer."
        : "Battle runtime requires Stat Block uses of a choice to succeed on a failed saving throw to be a positive integer.",
    );
  }
  const resourceGraph = admitStatBlockResourceGraph(statBlock);
  if (Result.isFailure(resourceGraph)) {
    return Result.fail({
      tag: "statBlockResourceGraphIssue",
      issues: resourceGraph.failure,
    } satisfies StatBlockResourceGraphCombatantAdmissionIssue);
  }
  const {
    legendaryActionUses: _unbrandedLegendaryActionUses,
    failedSavingThrowSuccessUses: _unbrandedFailedSavingThrowSuccessUses,
    ...sourceWithoutUses
  } = statBlock;
  return Result.succeed(
    BattleStatBlockCombatantSource({
      ...sourceWithoutUses,
      ...optionalProperty(
        "legendaryActionUses",
        uses.success.legendaryActionUses,
      ),
      ...optionalProperty(
        "failedSavingThrowSuccessUses",
        uses.success.failedSavingThrowSuccessUses,
      ),
      resources: resourceGraph.success.resources,
      statBlock: {
        ...statBlock.statBlock,
        ac: statBlock.statBlock.ac,
        hp: { kind: "literal", value: hp.success },
        size: statBlock.statBlock.size,
      },
    }),
  );
}

function issue(
  message: string,
  facts?: BattleStateInitIssueFacts,
): Result.Result<never, StatBlockCombatantAdmissionIssue> {
  return facts === undefined
    ? Result.fail({ tag: "battleStateInitIssue", message })
    : Result.fail({
        tag: "battleStateInitIssue",
        message,
        ...facts,
      });
}
