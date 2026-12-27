// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-call-lightning-strikes
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CALL_LIGHTNING_STRIKES
//
// The repeatableAreaSaveDamage Spell Procedure Profile: an Action spell that
// sets a Concentration-owned area up at a point (the storm cloud), strikes a
// Sphere around a point under it at once, and grants its caster the granted
// area save-damage Magic Action to strike again while the spell lasts. Each
// strike is the granted action's strike: the same Saving Throw and damage
// holes, the casting's retained Spell Save DC and slot dice, and one damage
// roll modifier per casting (ASSUMPTIONS.md A95).
//
// RAW anchors:
//   - SRD 5.2.1 Spells "Call Lightning": Action; 120 feet; Concentration up
//     to 10 minutes; a 10-foot-tall, 60-foot-radius Cylinder storm cloud; a
//     bolt at a point under the cloud on casting and with a Magic Action
//     later; each creature within 5 feet of the point makes a Dexterity
//     Saving Throw for 3d10 Lightning damage or half; +1d10 per slot level
//     above 3.
//   - The outdoor-storm substitution and its extra 1d10 are table facts the
//     Surface record leaves out; this profile neither offers nor applies them.
//   - UBIQUITOUS_LANGUAGE.md: Magic Action, Concentration, Spell Slot,
//     Saving Throw, Spell Save DC, Area of Effect.

import { optionalProperty } from "../../optional-property.ts";
import { PositiveInteger, type MovementFeet } from "@dnd/shared/types";
import type { DcSource, SpellMechanics } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import {
  ElapsedTimeTicksSchema,
  type ElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import {
  spellMechanicsHeaderPath,
  spellMechanicsRootPath,
  spellOngoingAttachmentPath,
  spellOngoingInitialPhasePath,
  spellOngoingOperationEffectPath,
  spellOngoingOperationPath,
  spellDurationValuePath,
  type SpellMechanicsBranchPath,
} from "@dnd/surface/surface/spell-mechanics-path";
import type { UnitMechanicsPath } from "@dnd/surface/surface/mechanics-graph-path";
import {
  CombatantId,
  type BattleProcedureExecutionRef,
} from "../../identity.ts";
import type {
  BattleResolutionResult,
  BattleState,
  BattleSpellExecutionSource,
  SupportedSpellInvocation,
} from "../../battle-state-execution.ts";
import { BattleEffectOccurrenceTemplateSchemaFields } from "../../active-effect/template-codec.ts";
import type { SpellDefinitionRuleFacts } from "../../procedure-execution/spell-rule-facts.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "../battle-runtime-protocol.ts";
import { casterSeesPoint } from "../caster-sight.ts";
import { breakBattleConcentration } from "../damage-apply.ts";
import { REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS } from "../domain-constants.ts";
import { resolveGrantedAreaSaveDamageStrike } from "../granted-area-save-damage.ts";
import { needsHolesResult } from "../needs-holes-result.ts";
import { invalidResult } from "../result-helpers.ts";
import { discoverActionSpellAreaCastAct } from "../spell-area-cast-discovery.ts";
import { maybeOpenSpellCastReactionWindow } from "../spell-cast-reaction-window.ts";
import {
  boundGrantedAreaSaveDamageActionEffect,
  type BoundGrantedAreaSaveDamageActionEffect,
} from "../spell-modifier-binding.ts";
import { applyGrantedAreaSaveDamageActionSpellEffect } from "../spells-active-effects.ts";
import { spendSpellCastResources } from "../spells-resolve-resources.ts";
import { spellAreaChoiceHole } from "../spells-targeting.ts";
import {
  DcSourceSchema,
  LeveledSpellAccessSchema,
  LeveledSpellInvocationResourceSchema,
  MovementFeet as MovementFeetSchema,
} from "../codec-building-blocks.ts";
import {
  leveledSpellInvocationOptions,
  SpellRuleExecutionFactsSchema,
  spellProcedureExecutionSchema,
  type SpellAdmissionContext,
  type SpellProcedureDeclaration,
  type SpellProcedureProfileResolveInput,
} from "./profile.ts";
import {
  isSpellCanonicalDurationValue,
  spellConsumedMaterialEvidencePaths,
  spellDefinitionPointRangeFeet,
  spellDurationEvidencePaths,
  spellDurationTicksFromCanonicalValue,
  spellHasOnlyNamedFields,
  spellProcedureHasRedundantSignature,
  type SpellMechanicsAdmissionSource,
  type SpellProcedureAdmissionIssue,
  type SpellProcedureMechanicsInspection,
} from "./spell-mechanics-admission.ts";

type RepeatableAreaSaveDamageInvocation = Extract<
  SupportedSpellInvocation,
  { readonly procedure: "repeatableAreaSaveDamage" }
>;
type OngoingSpellMechanics = Extract<
  SpellMechanics,
  { readonly family: "ongoing_effect" }
>;

const FACTS = REPEATABLE_AREA_SAVE_DAMAGE_AUTHORED_FACTS;

type RepeatableAreaSaveDamageMechanicsFacts = SpellDefinitionRuleFacts & {
  readonly dc: DcSource;
  readonly rangeFeet: MovementFeet;
  readonly durationTicks: ElapsedTimeTicks;
};

const REPEATABLE_AREA_SAVE_DAMAGE_FAILED_FACT_MESSAGES = {
  level:
    "The repeatable area save-damage procedure requires a third-level spell.",
  castingTime:
    "The repeatable area save-damage procedure requires an Action casting time.",
  range:
    "The repeatable area save-damage procedure requires a 120-foot point range.",
  duration:
    "The repeatable area save-damage procedure requires ten minutes of Concentration.",
  rootShape:
    "The repeatable area save-damage procedure has unsupported ongoing root fields.",
  hostArea:
    "The repeatable area save-damage procedure requires a 60-foot-radius, 10-foot-tall Cylinder at a point within range.",
  initialStrike:
    "The repeatable area save-damage procedure requires a Dexterity save-for-half 3d10 Lightning strike in a 5-foot Sphere at casting.",
  operationCount:
    "The repeatable area save-damage procedure requires exactly one ongoing operation.",
  operation:
    "The repeatable area save-damage procedure requires the same strike on the caster's Magic Action.",
  requiredFacts:
    "The repeatable area save-damage procedure did not retain required projected facts.",
} as const;
type RepeatableAreaSaveDamageFailedFact =
  keyof typeof REPEATABLE_AREA_SAVE_DAMAGE_FAILED_FACT_MESSAGES;
type RepeatableAreaSaveDamageMechanicsIssue = SpellProcedureAdmissionIssue<
  "repeatableAreaSaveDamage",
  RepeatableAreaSaveDamageFailedFact,
  UnitMechanicsPath
>;

function repeatableAreaSaveDamageIssue(
  failedFact: RepeatableAreaSaveDamageFailedFact,
  mechanicsPath: UnitMechanicsPath,
): RepeatableAreaSaveDamageMechanicsIssue {
  return {
    tag: "spellProcedureAdmissionIssue",
    procedure: "repeatableAreaSaveDamage",
    failedFact,
    mechanicsPath,
    message: REPEATABLE_AREA_SAVE_DAMAGE_FAILED_FACT_MESSAGES[failedFact],
  };
}

/**
 * Whether an authored value is exactly the expected JSON value: the same
 * scalars, and objects and arrays with the same keys, so an added authored
 * field fails closed instead of being silently ignored.
 */
function authoredValueIs(actual: unknown, expected: unknown): boolean {
  if (typeof expected !== "object" || expected === null) {
    return actual === expected;
  }
  if (typeof actual !== "object" || actual === null) return false;
  if (Array.isArray(expected) !== Array.isArray(actual)) return false;
  const expectedKeys = Object.keys(expected);
  const actualKeys = Object.keys(actual);
  return (
    expectedKeys.length === actualKeys.length &&
    expectedKeys.every(
      (key) =>
        Object.hasOwn(actual, key) &&
        authoredValueIs(
          (actual as Readonly<Record<string, unknown>>)[key],
          (expected as Readonly<Record<string, unknown>>)[key],
        ),
    )
  );
}

const AREA_HOLE_FIELDS: ReadonlySet<PropertyKey> = new Set([
  "kind",
  "holeId",
  "label",
  "value",
]);

/** An area hole's value, once its wrapper has only the hole's own fields. */
function authoredAreaHoleValue(attachment: unknown): unknown {
  if (
    typeof attachment !== "object" ||
    attachment === null ||
    !("kind" in attachment) ||
    attachment.kind !== "hole" ||
    !("value" in attachment) ||
    !Reflect.ownKeys(attachment).every((field) => AREA_HOLE_FIELDS.has(field))
  ) {
    return undefined;
  }
  return attachment.value;
}

const HOST_AREA_VALUE = {
  kind: "area",
  origin: { kind: FACTS.hostArea.originKind },
  shape: {
    kind: FACTS.hostArea.shapeKind,
    radiusFeet: FACTS.hostArea.radiusFeet,
    heightFeet: FACTS.hostArea.heightFeet,
  },
} as const;
const STRIKE_AREA_VALUE = {
  kind: "area",
  origin: { kind: FACTS.strike.areaOriginKind },
  shape: {
    kind: FACTS.strike.areaShapeKind,
    radiusFeet: FACTS.strike.radiusFeet,
  },
} as const;
/** The strike's save gate, without the area its operation takes from the spell. */
const STRIKE_SAVE_GATE = {
  kind: FACTS.strike.effectKind,
  ability: FACTS.strike.ability,
  dc: { kind: FACTS.strike.dcKind },
  onFail: {
    kind: FACTS.strike.failureKind,
    damageType: FACTS.strike.damageType,
    amount: {
      kind: FACTS.damage.kind,
      axis: FACTS.damage.axis,
      base: { dice: FACTS.damage.baseDice, dieSize: FACTS.damage.dieSize },
      perLevel: { dice: FACTS.damage.perSlotDice },
      startingAtLevel: FACTS.damage.startingAtLevel,
    },
  },
  onSuccess: { kind: FACTS.strike.successKind },
} as const;
const STRIKE_OPERATION = {
  trigger: {
    kind: FACTS.operation.triggerKind,
    cost: { kind: FACTS.operation.costKind, action: FACTS.operation.action },
  },
  effect: STRIKE_SAVE_GATE,
} as const;

function initialStrikeSupported(phase: unknown): boolean {
  if (typeof phase !== "object" || phase === null || !("attachment" in phase)) {
    return false;
  }
  const { attachment, ...saveGate } = phase;
  return (
    authoredValueIs(authoredAreaHoleValue(attachment), STRIKE_AREA_VALUE) &&
    authoredValueIs(saveGate, STRIKE_SAVE_GATE)
  );
}

function headerSupported(mechanics: OngoingSpellMechanics): boolean {
  return (
    mechanics.level === FACTS.level &&
    authoredValueIs(mechanics.castingTime, { kind: FACTS.castingTimeKind }) &&
    authoredValueIs(mechanics.range, FACTS.range)
  );
}

function durationSupported(mechanics: OngoingSpellMechanics): boolean {
  return authoredValueIs(mechanics.duration, {
    kind: FACTS.duration.kind,
    upTo: { amount: FACTS.duration.amount, unit: FACTS.duration.unit },
  });
}

/**
 * Whether the spell is this profile's to judge: most of its characteristic
 * parts (its header, its Cylinder, its first strike, its Magic Action strike)
 * match, so a near miss reports its failed facts instead of passing to another
 * profile.
 */
function isRepeatableAreaSaveDamageRepresentation(
  mechanics: OngoingSpellMechanics,
): boolean {
  return spellProcedureHasRedundantSignature({
    kind: "twoWitnessesMayBeMissing",
    witnesses: [
      { name: "header", present: headerSupported(mechanics) },
      { name: "duration", present: durationSupported(mechanics) },
      {
        name: "hostArea",
        present: authoredValueIs(
          authoredAreaHoleValue(mechanics.attachment),
          HOST_AREA_VALUE,
        ),
      },
      {
        name: "initialStrike",
        present: initialStrikeSupported(mechanics.initialPhase),
      },
      {
        name: "operation",
        present: mechanics.operations.some((operation) =>
          authoredValueIs(operation, STRIKE_OPERATION),
        ),
      },
    ],
  });
}

function repeatableAreaSaveDamageIssues(
  mechanics: OngoingSpellMechanics,
): readonly RepeatableAreaSaveDamageMechanicsIssue[] {
  const checks: readonly [
    boolean,
    RepeatableAreaSaveDamageFailedFact,
    UnitMechanicsPath,
  ][] = [
    [
      mechanics.level === FACTS.level,
      "level",
      spellMechanicsHeaderPath("level"),
    ],
    [
      authoredValueIs(mechanics.castingTime, { kind: FACTS.castingTimeKind }),
      "castingTime",
      spellMechanicsHeaderPath("castingTime"),
    ],
    [
      authoredValueIs(mechanics.range, FACTS.range),
      "range",
      spellMechanicsHeaderPath("range"),
    ],
    [durationSupported(mechanics), "duration", spellDurationValuePath()],
    [
      spellHasOnlyNamedFields(mechanics, [
        "level",
        "school",
        "range",
        "components",
        "duration",
        "castingTime",
        "family",
        "attachment",
        "initialPhase",
        "operations",
      ]),
      "rootShape",
      spellMechanicsHeaderPath("family"),
    ],
    [
      authoredValueIs(
        authoredAreaHoleValue(mechanics.attachment),
        HOST_AREA_VALUE,
      ),
      "hostArea",
      spellOngoingAttachmentPath(),
    ],
    [
      initialStrikeSupported(mechanics.initialPhase),
      "initialStrike",
      spellOngoingInitialPhasePath(),
    ],
    [
      mechanics.operations.length === FACTS.operationCount,
      "operationCount",
      spellMechanicsRootPath(),
    ],
    [
      mechanics.operations.length !== FACTS.operationCount ||
        authoredValueIs(mechanics.operations[0], STRIKE_OPERATION),
      "operation",
      spellOngoingOperationPath(PositiveInteger(1)),
    ],
  ];
  return checks.flatMap(([supported, failedFact, path]) =>
    supported ? [] : [repeatableAreaSaveDamageIssue(failedFact, path)],
  );
}

function repeatableAreaSaveDamageConsumedPaths(
  mechanics: OngoingSpellMechanics,
): readonly [SpellMechanicsBranchPath, ...SpellMechanicsBranchPath[]] {
  return [
    spellMechanicsHeaderPath("level"),
    spellMechanicsHeaderPath("school"),
    spellMechanicsHeaderPath("range"),
    spellMechanicsHeaderPath("components"),
    spellMechanicsHeaderPath("duration"),
    spellMechanicsHeaderPath("castingTime"),
    spellMechanicsHeaderPath("family"),
    ...spellDurationEvidencePaths(mechanics.duration),
    spellOngoingAttachmentPath(),
    spellOngoingInitialPhasePath(),
    spellOngoingOperationPath(PositiveInteger(1)),
    spellOngoingOperationEffectPath(PositiveInteger(1)),
    ...spellConsumedMaterialEvidencePaths(mechanics.components),
  ];
}

function repeatableAreaSaveDamageFacts(
  source: SpellMechanicsAdmissionSource,
  mechanics: OngoingSpellMechanics,
): RepeatableAreaSaveDamageMechanicsFacts | null {
  const rangeFeet = spellDefinitionPointRangeFeet(
    source.spellDefinitionRuleFacts.range,
  );
  const duration = mechanics.duration;
  if (
    rangeFeet === undefined ||
    duration.kind !== FACTS.duration.kind ||
    !isSpellCanonicalDurationValue(duration.upTo)
  ) {
    return null;
  }
  return {
    ...source.spellDefinitionRuleFacts,
    dc: { kind: FACTS.strike.dcKind },
    rangeFeet,
    durationTicks: spellDurationTicksFromCanonicalValue(duration.upTo),
  };
}

function admitRepeatableAreaSaveDamageMechanics(
  source: SpellMechanicsAdmissionSource,
): SpellProcedureMechanicsInspection<
  "repeatableAreaSaveDamage",
  RepeatableAreaSaveDamageMechanicsFacts,
  RepeatableAreaSaveDamageInvocation,
  RepeatableAreaSaveDamageMechanicsIssue
> {
  if (source.mechanics.family !== "ongoing_effect") {
    return { tag: "notRepresented" };
  }
  const mechanics = source.mechanics;
  if (!isRepeatableAreaSaveDamageRepresentation(mechanics)) {
    return { tag: "notRepresented" };
  }
  const [firstIssue, ...otherIssues] =
    repeatableAreaSaveDamageIssues(mechanics);
  if (firstIssue !== undefined) {
    return { tag: "unsupported", issues: [firstIssue, ...otherIssues] };
  }
  const facts = repeatableAreaSaveDamageFacts(source, mechanics);
  if (facts === null) {
    return {
      tag: "unsupported",
      issues: [
        repeatableAreaSaveDamageIssue(
          "requiredFacts",
          spellMechanicsHeaderPath("duration"),
        ),
      ],
    };
  }
  return {
    tag: "supported",
    admitted: {
      binding: "ready",
      procedure: "repeatableAreaSaveDamage",
      facts,
      evidence: {
        consumed: repeatableAreaSaveDamageConsumedPaths(mechanics),
        unowned: [],
      },
      admit: (executionSource, ctx) =>
        repeatableAreaSaveDamageInvocations(executionSource, facts, ctx),
    },
  };
}

function repeatableAreaSaveDamageInvocations(
  spell: BattleSpellExecutionSource,
  facts: RepeatableAreaSaveDamageMechanicsFacts,
  ctx: SpellAdmissionContext,
): readonly RepeatableAreaSaveDamageInvocation[] {
  return leveledSpellInvocationOptions(spell, ctx).flatMap(
    (slot): readonly RepeatableAreaSaveDamageInvocation[] => {
      if (Number(slot.spellLevel) < FACTS.level) return [];
      return [
        {
          ...slot.facts,
          procedure: "repeatableAreaSaveDamage",
          actionCost: "magicAction",
          ability: FACTS.strike.ability,
          dc: facts.dc,
          targeting: {
            kind: "pointOriginCylinder",
            radiusFeet: HostAreaRadiusFeetSchema.make(
              FACTS.hostArea.radiusFeet,
            ),
            heightFeet: HostAreaHeightFeetSchema.make(
              FACTS.hostArea.heightFeet,
            ),
          },
          strikeRadiusFeet: StrikeRadiusFeetSchema.make(
            FACTS.strike.radiusFeet,
          ),
          damageType: FACTS.strike.damageType,
          damageDice: PositiveInteger(
            FACTS.damage.baseDice +
              (Number(slot.spellLevel) - FACTS.damage.startingAtLevel) *
                FACTS.damage.perSlotDice,
          ),
          damageDieSize: FACTS.damage.dieSize,
          rangeFeet: facts.rangeFeet,
          activeEffect: {
            kind: "grantedAreaSaveDamageAction",
            sourceCombatantId: ctx.actor.combatantId,
            expiresAt: {
              kind: "concentration",
              combatantId: ctx.actor.combatantId,
              durationTicks: facts.durationTicks,
            },
          },
        },
      ];
    },
  );
}

/** The granted strike effect a casting just attached to its caster. */
function castGrantedStrikeEffect(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): BoundGrantedAreaSaveDamageActionEffect | undefined {
  const granted = state.combatants
    .get(actorId)
    ?.activeEffects.find(
      (effect) =>
        effect.kind === "grantedAreaSaveDamageAction" &&
        effect.sourceProcedureRef === procedureRef,
    );
  return granted?.kind === "grantedAreaSaveDamageAction"
    ? boundGrantedAreaSaveDamageActionEffect(state, granted)
    : undefined;
}

/**
 * The cast: the table places the Cylinder (its area id), then the first
 * strike runs as the granted action's strike in the state the cast leaves
 * (Concentration on this spell, its Spell Slot and Magic Action spent, the
 * granted effect on its caster), so its holes, its damage modifier offer and
 * its recorded use are the later strikes' own.
 */
function resolveRepeatableAreaSaveDamage(
  input: SpellProcedureProfileResolveInput<RepeatableAreaSaveDamageInvocation>,
): BattleResolutionResult {
  const state = input.input.state;
  const areaChoice = input.fillSet.areaChoice;
  if (areaChoice === undefined) {
    return needsHolesResult(state, input.input.subject, [
      spellAreaChoiceHole(input.invocation),
    ]);
  }
  if (areaChoice.kind !== "unanchoredPointOriginCylinderArea") {
    return invalidResult(
      state,
      "invalidFill",
      "The storm area must be an unanchored point-origin Cylinder area.",
    );
  }
  if (
    !casterSeesPoint({
      state,
      casterId: input.actorId,
      battleObserverSenses: input.input.battleObserverSenses,
      sightFacts: areaChoice.casterSightFacts,
    })
  ) {
    return invalidResult(
      state,
      "invalidFill",
      "The caster must see the point the storm area appears at.",
    );
  }
  const spellCastReactionWindow = maybeOpenSpellCastReactionWindow(input, [], {
    kind: "magicAction",
  });
  if (spellCastReactionWindow !== null) {
    return spellCastReactionWindow;
  }
  const cast = spendSpellCastResources({
    state: applyGrantedAreaSaveDamageActionSpellEffect(
      breakBattleConcentration(state, input.actorId),
      input.actorId,
      input.actorId,
      input.invocation.damageType,
      input.invocation,
      input.input.subject.procedureRef,
      areaChoice.areaId,
    ),
    actorId: input.actorId,
    invocation: input.invocation,
    errorState: state,
    ...optionalProperty("metamagicApplications", input.metamagicApplications),
  });
  if (cast.tag === "invalid") return cast;
  const effect = castGrantedStrikeEffect(
    cast.state,
    input.actorId,
    input.input.subject.procedureRef,
  );
  /* v8 ignore start -- @preserve -- Defensive internal guard: the cast just attached this procedure's granted effect to its caster, and the effect binds to the procedure it was cast from. */
  if (effect === undefined) {
    return invalidResult(
      state,
      "invalidFill",
      "The storm's granted strike did not attach to its caster.",
    );
  }
  /* v8 ignore stop -- @preserve */
  return resolveGrantedAreaSaveDamageStrike({
    state: cast.state,
    holdState: state,
    subject: input.input.subject,
    actorId: input.actorId,
    battleObserverSenses: input.input.battleObserverSenses,
    // The cast took the area, Reaction facts and somatic failure fills; the
    // rest are the strike's.
    fills: input.input.fills.filter(
      (fill) =>
        fill.kind !== "spellAreaChoice" &&
        fill.kind !== "turnConstraintSomaticSpellFailureOutcome" &&
        fill.holeId !== SPELL_CAST_REACTION_FACTS_HOLE_ID,
    ),
    effect,
    // The cast's Magic Action is the strike's action.
    takeAction: (struck) => struck,
  });
}

const HostAreaRadiusFeetSchema = Schema.Literal(FACTS.hostArea.radiusFeet).pipe(
  Schema.brand("MovementFeet"),
);
const HostAreaHeightFeetSchema = Schema.Literal(FACTS.hostArea.heightFeet).pipe(
  Schema.brand("MovementFeet"),
);
const StrikeRadiusFeetSchema = Schema.Literal(FACTS.strike.radiusFeet).pipe(
  Schema.brand("MovementFeet"),
);
const PositiveIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThan(0)),
  Schema.brand("Integer"),
  Schema.brand("PositiveInteger"),
);

const RepeatableAreaSaveDamageInvocationSchema = spellProcedureExecutionSchema(
  Schema.Struct({
    access: LeveledSpellAccessSchema,
    resource: LeveledSpellInvocationResourceSchema,
    procedure: Schema.Literal("repeatableAreaSaveDamage"),
    spellRuleFacts: SpellRuleExecutionFactsSchema,
    actionCost: Schema.Literal("magicAction"),
    ability: Schema.Literal(FACTS.strike.ability),
    dc: DcSourceSchema,
    targeting: Schema.Struct({
      kind: Schema.Literal("pointOriginCylinder"),
      radiusFeet: HostAreaRadiusFeetSchema,
      heightFeet: HostAreaHeightFeetSchema,
    }),
    strikeRadiusFeet: StrikeRadiusFeetSchema,
    damageType: Schema.Literal(FACTS.strike.damageType),
    damageDice: PositiveIntegerSchema,
    damageDieSize: Schema.Literal(FACTS.damage.dieSize),
    rangeFeet: MovementFeetSchema,
    activeEffect: Schema.Struct({
      ...BattleEffectOccurrenceTemplateSchemaFields,
      kind: Schema.Literal("grantedAreaSaveDamageAction"),
      sourceCombatantId: CombatantId,
      expiresAt: Schema.Struct({
        kind: Schema.Literal("concentration"),
        combatantId: CombatantId,
        durationTicks: ElapsedTimeTicksSchema,
      }),
    }),
  }),
);

export const repeatableAreaSaveDamageProfile: SpellProcedureDeclaration<
  "repeatableAreaSaveDamage",
  RepeatableAreaSaveDamageInvocation,
  RepeatableAreaSaveDamageMechanicsFacts,
  RepeatableAreaSaveDamageMechanicsIssue
> = {
  procedure: "repeatableAreaSaveDamage",
  executionSchema: RepeatableAreaSaveDamageInvocationSchema,
  casterRequirements: () => ({
    spellAttackBonus: "unused",
    spellSaveDc: "required",
  }),
  admitMechanics: admitRepeatableAreaSaveDamageMechanics,
  discoverCastAct: discoverActionSpellAreaCastAct,
  resolve: resolveRepeatableAreaSaveDamage,
};
