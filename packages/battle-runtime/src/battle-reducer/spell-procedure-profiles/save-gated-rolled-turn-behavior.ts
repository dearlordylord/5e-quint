// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ROLLED_TURN_BEHAVIOR
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-confusion
//
// SRD 5.2.1, spells.md, Confusion. Each creature in the Sphere makes a Wisdom
// save. One that fails can't take Bonus Actions or Reactions, rolls for its
// behavior at the start of each of its turns and repeats the save at the end
// of each. This file casts the spell. rolled-turn-behavior.ts reads the effect
// and turn-boundary-lifecycle.ts asks for its rolls and saves.

import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import {
  movementFeet,
  PositiveInteger,
  type MovementFeet as MovementFeetType,
  type SpellSlotLevel,
} from "@dnd/shared/types";
import { ElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  spellActivationAttachmentPath,
  spellActivationEffectPath,
  spellActivationPhasePath,
  spellActivationRepeatPath,
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type {
  ActivationPhase,
  EffectAtom,
  RollTurnBehaviorEffect,
  SpellMechanics,
} from "@dnd/surface/surface/types";
import { Result, Schema } from "effect";

import { battleCreatureWithSpellActiveEffects } from "../../active-effect/lifecycle.ts";
import type {
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../../effect-execution-ref.ts";
import type { CombatantId } from "../../identity.ts";
import {
  RolledTurnBehaviorTableSchema,
  type RolledTurnBehaviorTable,
} from "../../procedure-execution/rolled-turn-behavior.ts";
import { extendSavingThrowOngoingFeatures } from "../attack-roll.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet,
} from "../codec-building-blocks.ts";
import { fillsBelongToSpellCastHoles } from "../fill-hole-protocol.ts";
import { invalidResult, resolvedResult } from "../result-helpers.ts";
import { battleStateWithReconciledCurrentActorTurnConstraint } from "../save-gated-turn-constraint-turn-resources.ts";
import { discoverSavingThrowSpellCastActs } from "../saving-throw-metamagic-holes.ts";
import { failedSavingThrowTargetIds } from "../saving-throw-outcomes.ts";
import {
  maybeOpenConfiguredSpellCastReactionWindow,
  spendConfiguredSpellCastResources,
} from "../spell-active-effect-resolution.ts";
import { spellSavingThrowOutcomeHoleId } from "../spells-holes-fills.ts";
import { startSpellEffectConcentration } from "../spells-resolve-resources.ts";
import {
  maybeOpenSpellSaveFailedInterruptWindow,
  isStoredGlyphSpellRelease,
  resolveAreaSaveMetamagicFills,
} from "../spells-resolve-save-gates.ts";
import {
  leveledSpellInvocationOptions,
  spellProcedureExecutionSchema,
  SpellRuleExecutionFactsSchema,
  type AdmittedSpellFacts,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  combineSpellProcedureValidations,
  isSpellCanonicalDurationValue,
  spellDefinitionPointRangeFeet,
  spellDurationChildCoordinates,
  spellDurationEvidencePaths,
  spellDurationTicksFromCanonicalValue,
  spellProcedureNonEmpty,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
  type SpellProcedureValidation,
} from "./spell-mechanics-admission.ts";

const PROCEDURE = "saveGatedRolledTurnBehavior";
type Invocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: typeof PROCEDURE }
>;
type ExecutableInvocation = BattleExecutableSpellInvocation<Invocation>;
type Issue = SpellProcedureAdmissionIssue<typeof PROCEDURE>;
type ResolveInput = SpellProcedureProfileResolveInput<Invocation>;

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGatePhase = Extract<ActivationPhase, { readonly kind: "save_gate" }>;

/** A Sphere's radius that grows with the slot. */
type SlotRadius = {
  readonly base: number;
  readonly perLevel: number;
  readonly startingAtLevel: number;
};

const PHASE = PositiveInteger(1);
const REPEAT = PositiveInteger(1);

function issue(
  failedFact: string,
  mechanicsPath: Issue["mechanicsPath"],
): Issue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: PROCEDURE,
    failedFact,
    mechanicsPath,
    message: `Unsupported rolled turn behavior fact: ${failedFact}.`,
  };
}

function sameStructure(left: unknown, right: unknown): boolean {
  return canonicalStructuralKey(left) === canonicalStructuralKey(right);
}

function failedSaveEffects(phase: SaveGatePhase): readonly EffectAtom[] {
  return phase.onFail.kind === "composite"
    ? phase.onFail.effects
    : [phase.onFail];
}

function isTurnBehaviorEffect(
  effect: EffectAtom,
): effect is RollTurnBehaviorEffect {
  return effect.kind === "roll_turn_behavior";
}

/** The save gate whose failed save has its target roll for its behavior. */
function turnBehaviorPhase(
  mechanics: ActivationMechanics,
):
  | { readonly phase: SaveGatePhase; readonly effect: RollTurnBehaviorEffect }
  | undefined {
  for (const phase of mechanics.phases) {
    if (phase.kind !== "save_gate") continue;
    const effect = failedSaveEffects(phase).find(isTurnBehaviorEffect);
    if (effect !== undefined) return { phase, effect };
  }
  return undefined;
}

function concentrationTicks(
  duration: SpellMechanics["duration"],
): ElapsedTimeTicks | undefined {
  return duration.kind === "concentration" &&
    spellDurationChildCoordinates(duration).length === 0 &&
    isSpellCanonicalDurationValue(duration.upTo)
    ? spellDurationTicksFromCanonicalValue(duration.upTo)
    : undefined;
}

/** The radius of a Sphere centered on a point, if that is the whole area. */
function sphereRadius(
  attachment: SaveGatePhase["attachment"],
): SlotRadius | undefined {
  if (attachment?.kind !== "hole" || attachment.value.kind !== "area") {
    return undefined;
  }
  const { shape } = attachment.value;
  if (shape.kind !== "sphere" || typeof shape.radiusFeet === "number") {
    return undefined;
  }
  const { radiusFeet } = shape;
  return radiusFeet.kind === "linear_per_level" &&
    sameStructure(attachment.value, {
      kind: "area",
      origin: { kind: "point_within_range" },
      shape: {
        kind: "sphere",
        radiusFeet: {
          kind: "linear_per_level",
          axis: "slot",
          base: radiusFeet.base,
          perLevel: radiusFeet.perLevel,
          startingAtLevel: radiusFeet.startingAtLevel,
        },
      },
    })
    ? radiusFeet
    : undefined;
}

function radiusAtSlotLevel(
  radius: SlotRadius,
  slotLevel: SpellSlotLevel,
): MovementFeetType {
  const levelsAbove = Math.max(0, Number(slotLevel) - radius.startingAtLevel);
  return movementFeet(radius.base + radius.perLevel * levelsAbove);
}

function headerIssues(mechanics: ActivationMechanics): readonly Issue[] {
  const { components } = mechanics;
  const supported = {
    level: mechanics.level === 4,
    school: mechanics.school === "enchantment",
    castingTime: sameStructure(mechanics.castingTime, { kind: "action" }),
    components:
      typeof components.m === "string" &&
      sameStructure(components, { v: true, s: true, m: components.m }),
  };
  return (["level", "school", "castingTime", "components"] as const).flatMap(
    (fact) =>
      supported[fact] ? [] : [issue(fact, spellMechanicsHeaderPath(fact))],
  );
}

function phaseIssues(
  mechanics: ActivationMechanics,
  phase: SaveGatePhase,
  effect: RollTurnBehaviorEffect,
): readonly Issue[] {
  const { attachment: _attachment, onFail, repeatSaves, ...gate } = phase;
  return [
    ...(mechanics.phases.length === 1
      ? []
      : [issue("phases", spellMechanicsRootPath())]),
    ...(sameStructure(gate, {
      kind: "save_gate",
      ability: "wis",
      dc: { kind: "caster_spell_save_dc" },
      onSuccess: { kind: "none" },
    })
      ? []
      : [issue("saveGate", spellActivationPhasePath(PHASE))]),
    ...(sameStructure(onFail, {
      kind: "composite",
      effects: [
        {
          kind: "restrict_action_usage",
          actions: ["bonus_action", "reaction"],
        },
        effect,
      ],
    })
      ? []
      : [
          issue(
            "failedSaveEffects",
            spellActivationEffectPath(PHASE, PositiveInteger(1)),
          ),
        ]),
    ...(sameStructure(repeatSaves, [
      { cadence: "end_of_target_turn", onSuccess: "ends_on_target" },
    ])
      ? []
      : [issue("repeatSave", spellActivationRepeatPath(PHASE, REPEAT))]),
  ];
}

/** The record's table in Battle's words. */
function turnBehaviorTable({
  roll,
  behaviors: [direction, still, attack, free],
}: RollTurnBehaviorEffect): RolledTurnBehaviorTable {
  return {
    roll,
    behaviors: [
      {
        fromRoll: direction.fromRoll,
        kind: "moveInRolledDirection",
        direction: {
          roll: direction.directionRoll,
          directions: direction.directions,
        },
      },
      { fromRoll: still.fromRoll, kind: "noMovementOrAction" },
      {
        fromRoll: attack.fromRoll,
        kind: "oneMeleeAttackAgainstRandomCreature",
      },
      { fromRoll: free.fromRoll, kind: "creatureChooses" },
    ],
  };
}

type Validation<Value> = SpellProcedureValidation<Value, Issue>;

type CastingFacts = {
  readonly radius: SlotRadius;
  readonly rangeFeet: MovementFeetType;
  readonly durationTicks: ElapsedTimeTicks;
};
type Facts = SpellMechanicsAdmissionSource["spellDefinitionRuleFacts"] &
  CastingFacts & { readonly turnBehavior: RolledTurnBehaviorTable };

function required<Fact extends keyof CastingFacts>(
  fact: Fact,
  value: CastingFacts[Fact] | undefined,
  missing: Issue,
): Validation<Pick<CastingFacts, Fact>> {
  return value === undefined
    ? Result.fail([missing])
    : Result.succeed({ [fact]: value } as Pick<CastingFacts, Fact>);
}

function castingFacts(
  mechanics: ActivationMechanics,
  phase: SaveGatePhase,
): Validation<CastingFacts> {
  const area = combineSpellProcedureValidations(
    required(
      "radius",
      sphereRadius(phase.attachment),
      issue("attachment", spellActivationAttachmentPath(PHASE)),
    ),
    required(
      "rangeFeet",
      spellDefinitionPointRangeFeet(mechanics.range),
      issue("range", spellMechanicsHeaderPath("range")),
    ),
  );
  return combineSpellProcedureValidations(
    area,
    required(
      "durationTicks",
      concentrationTicks(mechanics.duration),
      issue("duration", spellMechanicsHeaderPath("duration")),
    ),
  );
}

function admitMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  typeof PROCEDURE,
  Facts,
  Invocation,
  Issue
> {
  const { mechanics } = source;
  if (mechanics.family !== "activation") return { tag: "notRepresented" };
  const represented = turnBehaviorPhase(mechanics);
  if (represented === undefined) return { tag: "notRepresented" };

  const { phase, effect } = represented;
  const issues = spellProcedureNonEmpty([
    ...headerIssues(mechanics),
    ...phaseIssues(mechanics, phase, effect),
  ]);
  const casting = combineSpellProcedureValidations(
    issues === undefined ? Result.succeed({}) : Result.fail(issues),
    castingFacts(mechanics, phase),
  );
  if (Result.isFailure(casting)) {
    return { tag: "unsupported", issues: casting.failure };
  }

  const { radius, rangeFeet, durationTicks } = casting.success;
  const facts = {
    ...source.spellDefinitionRuleFacts,
    ...casting.success,
    turnBehavior: turnBehaviorTable(effect),
  };
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: PROCEDURE,
      facts,
      evidence: {
        consumed: [
          spellMechanicsHeaderPath("family"),
          spellMechanicsHeaderPath("level"),
          spellMechanicsHeaderPath("school"),
          spellMechanicsHeaderPath("castingTime"),
          spellMechanicsHeaderPath("range"),
          spellMechanicsHeaderPath("components"),
          spellMechanicsHeaderPath("duration"),
          ...spellDurationEvidencePaths(mechanics.duration),
          spellActivationPhasePath(PHASE),
          spellActivationAttachmentPath(PHASE),
          spellActivationEffectPath(PHASE, PositiveInteger(1)),
          spellActivationEffectPath(PHASE, PositiveInteger(2)),
          spellActivationRepeatPath(PHASE, REPEAT),
        ],
        unowned: [],
      },
      admit: (spell, ctx) =>
        leveledSpellInvocationOptions(spell, ctx).map(
          ({ facts: atSlotLevel, spellLevel }): Invocation => ({
            ...atSlotLevel,
            procedure: PROCEDURE,
            actionCost: "magicAction",
            ability: "wis",
            dc: phase.dc,
            targeting: {
              kind: "pointOriginSphere",
              radiusFeet: radiusAtSlotLevel(radius, spellLevel),
            },
            rangeFeet,
            durationTicks,
            turnBehavior: facts.turnBehavior,
          }),
        ),
    },
  };
}

function stateWithTargetsRolling(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly targetIds: readonly CombatantId[];
  readonly invocation: ExecutableInvocation;
}): BattleState {
  const { casterId, invocation } = input;
  const combatants = new Map(input.state.combatants);
  for (const targetId of input.targetIds) {
    const target = combatants.get(targetId);
    /* v8 ignore next -- @preserve -- The save outcomes named creatures in the battle, and paying for the casting removes none. */
    if (target === undefined) continue;
    const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "rolledTurnBehavior",
        sourceProcedureRef: invocation.sourceProcedureRef,
        sourceCombatantId: casterId,
        expiresAt: {
          kind: "concentration",
          combatantId: casterId,
          durationTicks: invocation.durationTicks,
        },
      },
    });
    combatants.set(
      targetId,
      battleCreatureWithSpellActiveEffects(owner, [
        ...owner.activeEffects,
        effect,
      ]),
    );
  }
  return battleStateWithReconciledCurrentActorTurnConstraint({
    ...input.state,
    combatants,
  });
}

function reactionWindow(
  input: ResolveInput,
  targetIds: readonly CombatantId[],
  failedTargetIds: readonly CombatantId[],
): BattleResolutionResult | null {
  // The casting's own Reactions came before the failed save it resumes from.
  const castingWindow =
    input.input.handledInterruptTrigger === "saveFailed"
      ? null
      : maybeOpenConfiguredSpellCastReactionWindow({
          resolution: input,
          targetIds,
        });
  return (
    castingWindow ??
    maybeOpenSpellSaveFailedInterruptWindow(
      input.input,
      input.invocation.sourceProcedureRef,
      failedTargetIds,
    )
  );
}

function resolve(input: ResolveInput): BattleResolutionResult {
  const { state, subject, fills } = input.input;
  const { actorId, invocation, fillSet } = input;
  if (
    !fillsBelongToSpellCastHoles(fills, [
      spellSavingThrowOutcomeHoleId(invocation),
    ])
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "The spell uses only its area's Saving Throw outcomes.",
    );
  }
  const areaSave = resolveAreaSaveMetamagicFills({
    state,
    subject,
    actorId,
    invocation,
    fills,
    metamagicApplications: input.metamagicApplications,
    savingThrowOutcomes: fillSet.savingThrowOutcomes,
    storedGlyphRelease: isStoredGlyphSpellRelease(input.input),
    battleObserverSenses: input.input.battleObserverSenses,
  });
  if (areaSave.tag !== "ready") return areaSave;

  const { outcomes } = areaSave.savingThrowOutcomes;
  const targetIds = outcomes.map(({ targetId }) => targetId);
  const failedTargetIds = failedSavingThrowTargetIds(outcomes);
  const window = reactionWindow(input, targetIds, failedTargetIds);
  if (window !== null) return window;

  const spent = spendConfiguredSpellCastResources({
    resolution: input,
    state,
    startConcentration: false,
  });
  if (spent.tag === "invalid") return spent;
  const affected =
    failedTargetIds.length === 0
      ? spent.state
      : startSpellEffectConcentration(
          stateWithTargetsRolling({
            state: spent.state,
            casterId: actorId,
            targetIds: failedTargetIds,
            invocation,
          }),
          actorId,
          invocation,
        );
  return resolvedResult(
    extendSavingThrowOngoingFeatures(
      affected,
      actorId,
      targetIds,
      fillSet.savingThrowRelationshipFacts,
    ),
  );
}

export const saveGatedRolledTurnBehaviorProfile: SpellProcedureDeclaration<
  typeof PROCEDURE,
  Invocation,
  AdmittedSpellFacts<typeof admitMechanics>
> = {
  procedure: PROCEDURE,
  executionSchema: spellProcedureExecutionSchema(
    Schema.Struct({
      access: LeveledSpellAccessSchema,
      resource: LeveledSpellInvocationResourceSchema,
      procedure: Schema.Literal(PROCEDURE),
      spellRuleFacts: SpellRuleExecutionFactsSchema,
      actionCost: Schema.Literals(["magicAction", "bonusAction"]),
      ability: Schema.Literal("wis"),
      dc: DcSourceSchema,
      targeting: Schema.Struct({
        kind: Schema.Literal("pointOriginSphere"),
        radiusFeet: MovementFeet,
      }),
      rangeFeet: MovementFeet,
      durationTicks: ElapsedTimeTicksSchema,
      turnBehavior: RolledTurnBehaviorTableSchema,
    }),
  ),
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics,
  discoverCastAct: discoverSavingThrowSpellCastActs,
  resolve,
};
