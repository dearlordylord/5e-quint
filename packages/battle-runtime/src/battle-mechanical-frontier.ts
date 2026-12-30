import { Match, Result, Schema } from "effect";
import { map as mapArray } from "effect/Array";

import {
  BattleFillSchema,
  BattleMechanicalInterruptDecisionHoleSchema as BattleMechanicalInterruptDecisionHoleCodecSchema,
  BattleMechanicalHoleSchema as BattleMechanicalHoleCodecSchema,
  BattleMechanicalInterruptProcedureChoiceSchema,
  BattleMechanicalOrdinaryHoleSchema as BattleMechanicalOrdinaryHoleCodecSchema,
  BattlePendingProcedureSchema,
  portableCodec,
} from "./battle-reducer/battle-codecs.ts";
import { projectMechanicalAttackActionOption } from "./battle-mechanical-attack-options.ts";
import type {
  BattleCheckOrSaveAddedDieHoleOptions,
  BattleD20TestAddedDieHoleOptions,
  BattleFailedSavingThrowSuccessHoleOptions,
  BattleSavingThrowRerollHoleOptions,
  BattleHole,
  BattleInputFrontier,
  BattleInterruptProcedureChoice,
  BattleFill,
  BattleOrdinaryHole,
  BattleSimultaneousEffectOrderOption,
} from "./battle-state-execution.ts";
import type { BattlePendingProcedure } from "./battle-pending-procedure.ts";
import { BattleSubjectSchema, type BattleSubject } from "./battle-subjects.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";

export const BattleMechanicalHoleSchema: typeof BattleMechanicalHoleCodecSchema =
  BattleMechanicalHoleCodecSchema;
export const BattleMechanicalOrdinaryHoleSchema: typeof BattleMechanicalOrdinaryHoleCodecSchema =
  BattleMechanicalOrdinaryHoleCodecSchema;
export const BattleMechanicalInterruptDecisionHoleSchema: typeof BattleMechanicalInterruptDecisionHoleCodecSchema =
  BattleMechanicalInterruptDecisionHoleCodecSchema;

export type BattleMechanicalHole = typeof BattleMechanicalHoleSchema.Type;
export type BattleMechanicalOrdinaryHole =
  typeof BattleMechanicalOrdinaryHoleSchema.Type;
export type BattleMechanicalInterruptDecisionHole =
  typeof BattleMechanicalInterruptDecisionHoleSchema.Type;

export type BattleMechanicalInterruptChoice =
  typeof BattleMechanicalInterruptProcedureChoiceSchema.Type;

export type BattleMechanicalOrdinaryFrontier = {
  readonly kind: "ordinaryHoles";
  readonly replaySubject: BattleSubject;
  readonly holes: ReadonlyNonEmptyArray<BattleMechanicalOrdinaryHole>;
  readonly pendingProcedure: BattlePendingProcedure;
  readonly acceptedFills: readonly BattleFill[];
};

export type BattleMechanicalInterruptFrontier = {
  readonly kind: "interruptDecision";
  readonly decisionHole: BattleMechanicalInterruptDecisionHole;
  readonly choices: ReadonlyNonEmptyArray<BattleMechanicalInterruptChoice>;
};

export type BattleMechanicalFrontier =
  | BattleMechanicalOrdinaryFrontier
  | BattleMechanicalInterruptFrontier;

/**
 * The single frontier projection consumed by the mechanical boundary.
 * Runtime resolution/session envelopes own this frontier; no committed
 * snapshot fields are duplicated here.
 */
export type BattleMechanicalFrontierResult = BattleInputFrontier;

export type BattleMechanicalFrontierIssue = {
  readonly tag: "interruptFrontierDecisionHoleMismatch";
};

export const BattleMechanicalInterruptChoiceSchema: typeof BattleMechanicalInterruptProcedureChoiceSchema =
  BattleMechanicalInterruptProcedureChoiceSchema;

type BattleMechanicalOrdinaryFrontierCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"ordinaryHoles">;
  readonly replaySubject: typeof BattleSubjectSchema;
  readonly holes: Schema.NonEmptyArray<
    typeof BattleMechanicalOrdinaryHoleSchema
  >;
  readonly pendingProcedure: typeof BattlePendingProcedureSchema;
  readonly acceptedFills: Schema.$Array<typeof BattleFillSchema>;
}>;

type BattleMechanicalInterruptFrontierCodec = Schema.Struct<{
  readonly kind: Schema.Literal<"interruptDecision">;
  readonly decisionHole: typeof BattleMechanicalInterruptDecisionHoleSchema;
  readonly choices: Schema.NonEmptyArray<
    typeof BattleMechanicalInterruptChoiceSchema
  >;
}>;

type BattleMechanicalFrontierCodec = Schema.Union<
  readonly [
    BattleMechanicalOrdinaryFrontierCodec,
    BattleMechanicalInterruptFrontierCodec,
  ]
>;

export const BattleMechanicalFrontierSchema: Schema.Codec<
  BattleMechanicalFrontier,
  Schema.Codec.Encoded<BattleMechanicalFrontierCodec>,
  never,
  never
> = portableCodec<
  BattleMechanicalFrontier,
  Schema.Codec.Encoded<BattleMechanicalFrontierCodec>
>()(
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("ordinaryHoles"),
      replaySubject: BattleSubjectSchema,
      holes: Schema.NonEmptyArray(BattleMechanicalOrdinaryHoleSchema),
      pendingProcedure: BattlePendingProcedureSchema,
      acceptedFills: Schema.Array(BattleFillSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("interruptDecision"),
      decisionHole: BattleMechanicalInterruptDecisionHoleSchema,
      choices: Schema.NonEmptyArray(BattleMechanicalInterruptChoiceSchema),
    }),
  ]).annotate({
    identifier: "BattleMechanicalFrontier",
  }),
);

export function battleMechanicalFrontier(input: {
  readonly result: BattleMechanicalFrontierResult;
  readonly acceptedFills: readonly BattleFill[];
}): Result.Result<BattleMechanicalFrontier, BattleMechanicalFrontierIssue> {
  const { result } = input;
  if (result.kind === "interruptDecision") {
    if (result.trigger !== result.decisionHole.trigger) {
      return Result.fail({ tag: "interruptFrontierDecisionHoleMismatch" });
    }
    const mechanicalInterruptHole = projectMechanicalInterruptHole(
      result.decisionHole,
    );
    return Result.succeed({
      kind: "interruptDecision",
      decisionHole: mechanicalInterruptHole,
      choices: projectMechanicalChoices(result.choices),
    });
  }
  return Result.succeed({
    kind: "ordinaryHoles",
    replaySubject: result.replaySubject,
    holes: projectMechanicalOrdinaryHoles([
      result.holes[0],
      ...result.holes.slice(1),
    ]),
    pendingProcedure: result.pendingProcedure,
    acceptedFills: input.acceptedFills,
  });
}

function projectMechanicalOrdinaryHoles(
  holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>,
): ReadonlyNonEmptyArray<BattleMechanicalOrdinaryHole> {
  const [first, ...rest] = holes;
  return [
    projectMechanicalHole(first),
    ...rest.map((hole) => projectMechanicalHole(hole)),
  ];
}

function projectMechanicalChoices(
  choices: ReadonlyNonEmptyArray<BattleInterruptProcedureChoice>,
): ReadonlyNonEmptyArray<BattleMechanicalInterruptChoice> {
  const [first, ...rest] = choices;
  return [
    projectMechanicalInterruptChoice(first),
    ...rest.map(projectMechanicalInterruptChoice),
  ];
}

function projectMechanicalInterruptHole(
  hole: Extract<BattleHole, { readonly kind: "interruptDecision" }>,
): BattleMechanicalInterruptDecisionHole {
  return projectMechanicalHole(hole);
}

function projectMechanicalHole(
  hole: Exclude<BattleHole, { readonly kind: "interruptDecision" }>,
): BattleMechanicalOrdinaryHole;
function projectMechanicalHole(
  hole: Extract<BattleHole, { readonly kind: "interruptDecision" }>,
): BattleMechanicalInterruptDecisionHole;
function projectMechanicalHole(hole: BattleHole): BattleMechanicalHole;
function projectMechanicalHole(hole: BattleHole): BattleMechanicalHole {
  return Match.value(hole).pipe(
    Match.discriminatorsExhaustive("kind")({
      abilityCheck: (value) => projectMechanicalD20Hole(value),
      abilityChoice: (value) => projectHoleWithoutPresentationLabel(value),
      areaWindStrength: (value) => projectHoleWithoutPresentationLabel(value),
      attackDamageDisposition: (value) =>
        projectHoleWithoutPresentationLabel(value),
      attackRoll: (value) => projectMechanicalAttackRollHole(value),
      companionReappearanceInitiative: (value) =>
        projectHoleWithoutPresentationLabel(value),
      companionReappearancePlacement: (value) =>
        projectHoleWithoutPresentationLabel(value),
      compelledBehaviorOptionChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      spellCurseChoice: (value) => projectHoleWithoutPresentationLabel(value),
      spellShapeShiftFormChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      concentrationSavingThrow: (value) => projectMechanicalD20Hole(value),
      conditionChoice: (value) => projectHoleWithoutPresentationLabel(value),
      controlledVerticalSuspensionAltitudeChange: (value) =>
        projectHoleWithoutPresentationLabel(value),
      controlledVerticalSuspensionInitialRise: (value) =>
        projectHoleWithoutPresentationLabel(value),
      cunningStrikeEndTurnCoverFacts: (value) =>
        projectHoleWithoutPresentationLabel(value),
      damageRelationshipDecisions: (value) =>
        projectHoleWithoutPresentationLabel(value),
      damageTypeChoice: (value) => projectHoleWithoutPresentationLabel(value),
      deathSavingThrow: (value) => projectMechanicalD20Hole(value),
      directionalPersistentAreaDirectionChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      directedMoveDirectionChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      grappleOutcome: (value) =>
        value.mode === "grappleSave"
          ? projectMechanicalD20Hole(value)
          : projectHoleWithoutPresentationLabel(value),
      heldObjectFacts: (value) => projectHoleWithoutPresentationLabel(value),
      frightenedSourceSight: (value) =>
        projectHoleWithoutPresentationLabel(value),
      objectInteractionRuling: (value) =>
        projectHoleWithoutPresentationLabel(value),
      compelledDropPosition: (value) =>
        projectHoleWithoutPresentationLabel(value),
      consumableRecipient: (value) =>
        projectHoleWithoutPresentationLabel(value),
      cantripDamageTemporaryHitPointsRecipient: (value) =>
        projectHoleWithoutPresentationLabel(value),
      weaponDropPosition: (value) => projectHoleWithoutPresentationLabel(value),
      helpAttackAllyDecision: (value) =>
        projectHoleWithoutPresentationLabel(value),
      helpAttackEnemyDecision: (value) =>
        projectHoleWithoutPresentationLabel(value),
      helpAbilityCheckDecision: (value) =>
        projectHoleWithoutPresentationLabel(value),
      hitPointHealingDistribution: (value) =>
        projectHoleWithoutPresentationLabel(value),
      healingPoolTouch: (value) => projectHoleWithoutPresentationLabel(value),
      interruptDecision: (value) => projectHoleWithoutPresentationLabel(value),
      movement: (value) => projectHoleWithoutPresentationLabel(value),
      movableLightPlacement: (value) =>
        projectHoleWithoutPresentationLabel(value),
      movableZoneRamMovement: (value) =>
        projectHoleWithoutPresentationLabel(value),
      movableZoneRepositionMovement: (value) =>
        projectHoleWithoutPresentationLabel(value),
      objectContactTargets: (value) =>
        projectHoleWithoutPresentationLabel(value),
      objectDropResolution: (value) =>
        projectHoleWithoutPresentationLabel(value),
      objectTargetChoice: (value) => projectHoleWithoutPresentationLabel(value),
      ongoingSpellTargetChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      persistentAreaSourceTurnTranslation: (value) =>
        projectHoleWithoutPresentationLabel(value),
      persistentAreaSourceTurnStrike: (value) =>
        projectHoleWithoutPresentationLabel(value),
      readyDeclaration: (value) => projectHoleWithoutPresentationLabel(value),
      rolledDice: (value) => projectMechanicalRolledDiceHole(value),
      savingThrowOutcome: (value) => projectMechanicalSavingThrowHole(value),
      selfTransformationModeChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      shoveOutcome: (value) => projectMechanicalD20Hole(value),
      skillChoice: (value) => projectHoleWithoutPresentationLabel(value),
      spatialMeleeSpellAttackProxyPosition: (value) =>
        projectHoleWithoutPresentationLabel(value),
      spawnedCompanionConnection: (value) =>
        projectHoleWithoutPresentationLabel(value),
      spellAreaChoice: (value) => projectHoleWithoutPresentationLabel(value),
      spellTargetAllocation: (value) =>
        projectHoleWithoutPresentationLabel(value),
      spellTargetList: (value) => projectHoleWithoutPresentationLabel(value),
      spellcastingAbilityCheck: (value) => projectMechanicalD20Hole(value),
      simultaneousDamageOrder: (value) =>
        projectHoleWithoutPresentationLabel(value),
      endTurnOccurrenceOrder: (value) =>
        projectHoleWithoutPresentationLabel(value),
      selfRestorationChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      startTurnOccurrenceOrder: (value) =>
        projectHoleWithoutPresentationLabel(value),
      statBlockRechargeRoll: (value) =>
        projectHoleWithoutPresentationLabel(value),
      targetAbilityChoices: (value) =>
        projectHoleWithoutPresentationLabel(value),
      targetChoice: (value) => projectHoleWithoutPresentationLabel(value),
      targetSpatialFacts: (value) => projectHoleWithoutPresentationLabel(value),
      targetingSaveInterdictionOutcome: (value) =>
        projectMechanicalD20Hole(value),
      teleportDestination: (value) =>
        projectHoleWithoutPresentationLabel(value),
      summonedCreaturePlacement: (value) =>
        projectHoleWithoutPresentationLabel(value),
      reanimatedCreatures: (value) =>
        projectHoleWithoutPresentationLabel(value),
      summonedCreatureOrders: (value) =>
        projectHoleWithoutPresentationLabel(value),
      accompaniedTeleportation: (value) =>
        projectHoleWithoutPresentationLabel(value),
      temporaryAbilityCheckRollModeActiveEffectCount: (value) =>
        projectHoleWithoutPresentationLabel(value),
      temporaryHitPointChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      triggeredUseDecision: (value) =>
        projectHoleWithoutPresentationLabel(value),
      simultaneousEffectOrder: (value) =>
        projectMechanicalSimultaneousEffectOrderHole(value),
      cunningStrikeOption: (value) =>
        projectHoleWithoutPresentationLabel(value),
      turnStartHeroicInspirationChoice: (value) =>
        projectHoleWithoutPresentationLabel(value),
      toolPossessionFacts: (value) =>
        projectHoleWithoutPresentationLabel(value),
      turnConstraintSomaticSpellFailureOutcome: (value) =>
        projectHoleWithoutPresentationLabel(value),
      heroicInspirationDamageDieDecision: projectHoleWithoutPresentationLabel,
      heroicInspirationDamageDieReplacement:
        projectHoleWithoutPresentationLabel,
      unitFeatureDecision: (value) =>
        projectHoleWithoutPresentationLabel(value),
      weaponAttackDamageEnhancementTargetItem: (value) =>
        projectHoleWithoutPresentationLabel(value),
      fallDamageLanding: projectHoleWithoutPresentationLabel,
      grantedFlightEndDisposition: projectHoleWithoutPresentationLabel,
      wildShapeEquipmentDisposition: (value) =>
        projectHoleWithoutPresentationLabel(value),
    }),
  );
}

function projectHoleWithoutPresentationLabel<
  Hole extends { readonly label: string },
>(hole: Hole): MechanicalHoleProjection<Hole>;
function projectHoleWithoutPresentationLabel<
  Hole extends { readonly label: string },
>(hole: Hole) {
  const { label, ...mechanical } = hole;
  void label;
  return mechanical;
}

function projectNestedPresentationLabel<
  Option extends { readonly label: string },
>(option: Option): Omit<Option, "label"> {
  const { label, ...mechanical } = option;
  void label;
  return mechanical;
}

type MechanicalHoleProjection<Hole extends { readonly label: string }> =
  Hole extends unknown ? Omit<Hole, "label"> : never;

/** The rolls that carry after-roll options; a check to escape a grapple has none. */
type D20HoleDiscriminator =
  | {
      readonly kind:
        | "abilityCheck"
        | "concentrationSavingThrow"
        | "deathSavingThrow"
        | "shoveOutcome"
        | "spellcastingAbilityCheck"
        | "targetingSaveInterdictionOutcome";
    }
  | { readonly kind: "grappleOutcome"; readonly mode: "grappleSave" };

type BattleMechanicalD20Hole = Extract<
  BattleMechanicalOrdinaryHole,
  D20HoleDiscriminator
>;

function projectMechanicalD20Hole(
  hole: Extract<BattleHole, D20HoleDiscriminator>,
): BattleMechanicalD20Hole {
  const { label, d20TestNaturalOneRerolls, ...mechanical } = hole;
  void label;
  return {
    ...mechanical,
    ...(d20TestNaturalOneRerolls === undefined
      ? {}
      : {
          d20TestNaturalOneRerolls: d20TestNaturalOneRerolls.map(
            projectNestedPresentationLabel,
          ),
        }),
    ...("failedSavingThrowRerolls" in hole
      ? mechanicalFailedSavingThrowRerollOptions(hole)
      : {}),
    ...("failedSavingThrowSuccesses" in hole
      ? mechanicalFailedSavingThrowSuccessOptions(hole)
      : {}),
    ...("bardicInspirationDice" in hole
      ? mechanicalBardicInspirationDieOptions(hole)
      : {}),
    ...("d20TestFeatureDice" in hole
      ? mechanicalD20TestFeatureDieOptions(hole)
      : {}),
  };
}

/** A D20 Test hole's Bardic Inspiration die option, without its label. */
function mechanicalBardicInspirationDieOptions(
  options: BattleD20TestAddedDieHoleOptions,
) {
  return options.bardicInspirationDice === undefined
    ? {}
    : {
        bardicInspirationDice: [
          projectNestedPresentationLabel(options.bardicInspirationDice[0]),
        ] as const,
      };
}

/** An ability check or saving throw hole's D20 Test feature die option, without its label. */
function mechanicalD20TestFeatureDieOptions(
  options: BattleCheckOrSaveAddedDieHoleOptions,
) {
  const dice = options.d20TestFeatureDice;
  if (dice === undefined) return {};
  const [first, ...rest] = dice;
  return {
    d20TestFeatureDice: [
      projectNestedPresentationLabel(first),
      ...rest.map(projectNestedPresentationLabel),
    ] as const,
  };
}

/** A saving throw hole's failed saving throw reroll option, without its label. */
function mechanicalFailedSavingThrowRerollOptions(
  options: BattleSavingThrowRerollHoleOptions,
) {
  return options.failedSavingThrowRerolls === undefined
    ? {}
    : {
        failedSavingThrowRerolls: [
          projectNestedPresentationLabel(options.failedSavingThrowRerolls[0]),
        ] as const,
      };
}

/** A saving throw hole's Reaction reroll options, without their labels. */
function mechanicalFailedSavingThrowReactionRerollOptions(
  options: BattleSavingThrowRerollHoleOptions,
) {
  if (options.failedSavingThrowReactionRerolls === undefined) return {};
  const [first, ...rest] = options.failedSavingThrowReactionRerolls;
  return {
    failedSavingThrowReactionRerolls: [
      projectNestedPresentationLabel(first),
      ...rest.map(projectNestedPresentationLabel),
    ] as const,
  };
}

/** A saving throw hole's choice to succeed on a failure, without its label. */
function mechanicalFailedSavingThrowSuccessOptions(
  options: BattleFailedSavingThrowSuccessHoleOptions,
) {
  return options.failedSavingThrowSuccesses === undefined
    ? {}
    : {
        failedSavingThrowSuccesses: [
          projectNestedPresentationLabel(options.failedSavingThrowSuccesses[0]),
        ] as const,
      };
}

function projectMechanicalAttackRollHole(
  hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
): Extract<BattleMechanicalOrdinaryHole, { readonly kind: "attackRoll" }> {
  if ("attack" in hole) {
    const {
      label,
      d20TestNaturalOneRerolls,
      heroicInspirationRerolls,
      bardicInspirationDice,
      attack,
      ...mechanical
    } = hole;
    void [
      label,
      d20TestNaturalOneRerolls,
      heroicInspirationRerolls,
      bardicInspirationDice,
    ];
    return {
      ...mechanical,
      attack: projectMechanicalAttackActionOption(attack),
      ...mechanicalD20TestRerollOptions(hole),
      ...mechanicalBardicInspirationDieOptions(hole),
    };
  }
  const {
    label,
    d20TestNaturalOneRerolls,
    heroicInspirationRerolls,
    bardicInspirationDice,
    spellAttackRerolls,
    ...mechanical
  } = hole;
  void [
    label,
    d20TestNaturalOneRerolls,
    heroicInspirationRerolls,
    bardicInspirationDice,
  ];
  return {
    ...mechanical,
    ...mechanicalD20TestRerollOptions(hole),
    ...mechanicalBardicInspirationDieOptions(hole),
    ...(spellAttackRerolls === undefined
      ? {}
      : {
          spellAttackRerolls: spellAttackRerolls.map(
            projectNestedPresentationLabel,
          ),
        }),
  };
}

/** The D20 Test reroll options of an attack roll hole, without their labels. */
function mechanicalD20TestRerollOptions(
  options: Pick<
    Extract<BattleHole, { readonly kind: "attackRoll" }>,
    "d20TestNaturalOneRerolls" | "heroicInspirationRerolls"
  >,
) {
  return {
    ...(options.d20TestNaturalOneRerolls === undefined
      ? {}
      : {
          d20TestNaturalOneRerolls: options.d20TestNaturalOneRerolls.map(
            projectNestedPresentationLabel,
          ),
        }),
    ...(options.heroicInspirationRerolls === undefined
      ? {}
      : {
          heroicInspirationRerolls: [
            projectNestedPresentationLabel(options.heroicInspirationRerolls[0]),
          ] as const,
        }),
  };
}

function projectMechanicalRolledDiceHole(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
): Extract<BattleMechanicalOrdinaryHole, { readonly kind: "rolledDice" }> {
  const { label, ...withoutLabel } = hole;
  void label;
  const mechanical =
    "attack" in withoutLabel
      ? {
          ...withoutLabel,
          attack: projectMechanicalAttackActionOption(withoutLabel.attack),
        }
      : withoutLabel;
  return {
    ...mechanical,
    ...("spellDamageRerolls" in hole && hole.spellDamageRerolls !== undefined
      ? {
          spellDamageRerolls: hole.spellDamageRerolls.map(
            projectNestedPresentationLabel,
          ),
        }
      : {}),
    ...("spellDamageRollAbilityModifiers" in hole &&
    hole.spellDamageRollAbilityModifiers !== undefined
      ? {
          spellDamageRollAbilityModifiers: mapArray(
            hole.spellDamageRollAbilityModifiers,
            projectNestedPresentationLabel,
          ),
        }
      : {}),
  };
}

/** An order hole without its labels, its own and each listed effect's. */
function projectMechanicalSimultaneousEffectOrderHole(
  hole: Extract<BattleHole, { readonly kind: "simultaneousEffectOrder" }>,
): Extract<
  BattleMechanicalOrdinaryHole,
  { readonly kind: "simultaneousEffectOrder" }
> {
  const [first, second, ...rest] = hole.effects;
  return {
    ...projectHoleWithoutPresentationLabel(hole),
    effects: [
      projectMechanicalSimultaneousEffect(first),
      projectMechanicalSimultaneousEffect(second),
      ...rest.map(projectMechanicalSimultaneousEffect),
    ],
  };
}

function projectMechanicalSimultaneousEffect(
  effect: BattleSimultaneousEffectOrderOption,
): Extract<
  BattleMechanicalOrdinaryHole,
  { readonly kind: "simultaneousEffectOrder" }
>["effects"][number] {
  return Match.value(effect).pipe(
    Match.discriminatorsExhaustive("kind")({
      triggeredUse: (use) => ({
        kind: use.kind,
        useRef: use.useRef,
        actorId: use.actorId,
      }),
      attackDamage: (damage) => ({ kind: damage.kind }),
    }),
  );
}

function projectMechanicalSavingThrowHole(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
): Extract<
  BattleMechanicalOrdinaryHole,
  { readonly kind: "savingThrowOutcome" }
> {
  const { label, ...withoutLabel } = hole;
  void label;
  const mechanical = {
    ...withoutLabel,
    ...mechanicalFailedSavingThrowRerollOptions(hole),
    ...mechanicalFailedSavingThrowReactionRerollOptions(hole),
    ...mechanicalFailedSavingThrowSuccessOptions(hole),
    ...mechanicalBardicInspirationDieOptions(hole),
    ...mechanicalD20TestFeatureDieOptions(hole),
  };
  if (
    "d20TestNaturalOneRerolls" in hole &&
    hole.d20TestNaturalOneRerolls !== undefined
  ) {
    return {
      ...mechanical,
      d20TestNaturalOneRerolls: hole.d20TestNaturalOneRerolls.map(
        projectNestedPresentationLabel,
      ),
    };
  }
  return mechanical;
}

function projectMechanicalInterruptChoice(
  choice: BattleInterruptProcedureChoice,
): BattleMechanicalInterruptChoice {
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: (value) => projectChoiceWithMechanicalHoles(value),
      reactionModifier: (value) => projectChoiceWithMechanicalHoles(value),
    }),
  );
}

function projectChoiceWithMechanicalHoles<
  T extends BattleInterruptProcedureChoice,
>(choice: T) {
  const { initialHoles, ...mechanical } = choice;
  return {
    ...mechanical,
    initialHoles: initialHoles.map(projectMechanicalHole),
  };
}
