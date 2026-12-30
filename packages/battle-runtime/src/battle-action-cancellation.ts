// Which acts can be cancelled, and which accepted answers still allow it.
import { Match } from "effect";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import type { BattleRuntimeCommand, BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";

/**
 * What an answer says. A choice and a fact of the table commit nothing until
 * their act resolves, so the act can be cancelled with them. An outcome has
 * happened at the table: a roll, a creature's move, a swallowed potion or a
 * Reaction. It stands.
 */
const ANSWER_KINDS = {
  abilityChoice: "choice",
  attackDamageDisposition: "choice",
  cantripDamageTemporaryHitPointsRecipient: "choice",
  companionReappearancePlacement: "choice",
  compelledBehaviorOptionChoice: "choice",
  conditionChoice: "choice",
  controlledVerticalSuspensionAltitudeChange: "choice",
  controlledVerticalSuspensionInitialRise: "choice",
  cunningStrikeOption: "choice",
  damageTypeChoice: "choice",
  directedMoveDirectionChoice: "choice",
  directionalPersistentAreaDirectionChoice: "choice",
  endTurnOccurrenceOrder: "choice",
  helpAbilityCheckDecision: "choice",
  helpAttackAllyDecision: "choice",
  helpAttackEnemyDecision: "choice",
  heroicInspirationDamageDieDecision: "choice",
  hitPointHealingDistribution: "choice",
  healingPoolTouch: "choice",
  movableLightPlacement: "choice",
  movableZoneRamMovement: "choice",
  movableZoneRepositionMovement: "choice",
  objectContactTargets: "choice",
  objectTargetChoice: "choice",
  ongoingSpellTargetChoice: "choice",
  readyDeclaration: "choice",
  selfRestorationChoice: "choice",
  selfTransformationModeChoice: "choice",
  simultaneousDamageOrder: "choice",
  simultaneousEffectOrder: "choice",
  skillChoice: "choice",
  spatialMeleeSpellAttackProxyPosition: "choice",
  spellAreaChoice: "choice",
  spellCurseChoice: "choice",
  spellShapeShiftFormChoice: "choice",
  spellTargetAllocation: "choice",
  spellTargetList: "choice",
  startTurnOccurrenceOrder: "choice",
  targetAbilityChoices: "choice",
  targetChoice: "choice",
  summonedCreaturePlacement: "choice",
  reanimatedCreatures: "choice",
  summonedCreatureOrders: "choice",
  teleportDestination: "choice",
  temporaryHitPointChoice: "choice",
  triggeredUseDecision: "choice",
  turnStartHeroicInspirationChoice: "choice",
  unitFeatureDecision: "choice",
  weaponAttackDamageEnhancementTargetItem: "choice",
  wildShapeEquipmentDisposition: "choice",
  areaWindStrength: "tableFact",
  compelledDropPosition: "tableFact",
  cunningStrikeEndTurnCoverFacts: "tableFact",
  damageRelationshipDecisions: "tableFact",
  frightenedSourceSight: "tableFact",
  grantedFlightEndDisposition: "tableFact",
  heldObjectFacts: "tableFact",
  notTaken: "tableFact",
  objectInteractionRuling: "tableFact",
  persistentAreaSourceTurnTranslation: "tableFact",
  persistentAreaSourceTurnStrike: "tableFact",
  spawnedCompanionConnection: "tableFact",
  targetSpatialFacts: "tableFact",
  temporaryAbilityCheckRollModeActiveEffectCount: "tableFact",
  toolPossessionFacts: "tableFact",
  weaponDropPosition: "tableFact",
  abilityCheck: "outcome",
  // A blocked arrival has failed: cancelling would spare the travellers its damage.
  accompaniedTeleportation: "outcome",
  attackRoll: "outcome",
  companionReappearanceInitiative: "outcome",
  concentrationSavingThrow: "outcome",
  consumableRecipient: "outcome",
  deathSavingThrow: "outcome",
  fallDamageLanding: "outcome",
  grappleOutcome: "outcome",
  heroicInspirationDamageDieReplacement: "outcome",
  interruptDecision: "outcome",
  movement: "outcome",
  objectDropResolution: "outcome",
  rolledDice: "outcome",
  savingThrowOutcome: "outcome",
  shoveOutcome: "outcome",
  statBlockRechargeRoll: "outcome",
  targetingSaveInterdictionOutcome: "outcome",
  turnConstraintSomaticSpellFailureOutcome: "outcome",
} as const satisfies Record<
  BattleFill["kind"],
  "choice" | "tableFact" | "outcome"
>;

export const isOutcomeAnswer = ({ kind }: BattleFill): boolean =>
  ANSWER_KINDS[kind] === "outcome";

/** The answers that say whom or what an act is aimed at. */
const TARGET_ANSWERS: ReadonlySet<BattleFill["kind"]> = new Set([
  "ongoingSpellTargetChoice",
  "spellTargetAllocation",
  "spellTargetList",
  "targetChoice",
]);

/** A save that also asks for its area can turn out to be impossible. */
const asksForArea = (
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
): boolean => "areaInput" in hole && hole.areaInput !== undefined;

const tellsOfDefense = (hole: BattleHole): boolean =>
  Match.value(hole).pipe(
    Match.discriminators("kind")({
      spellcastingAbilityCheck: () => true,
      attackRoll: ({ rollMode }) => rollMode !== undefined,
      grappleOutcome: () => true,
      savingThrowOutcome: (save) => !asksForArea(save),
      shoveOutcome: () => true,
      targetingSaveInterdictionOutcome: () => true,
    }),
    Match.orElse(() => false),
  );

/**
 * The runtime commands that can be cancelled: what a creature's player chooses,
 * the report of a creature in a standing area, which the table can open for the
 * wrong creature, and the end of a Warding Bond, whose question has no true
 * answer while the two are within 60 feet. The others are what else the table
 * reports, a turn's start and end, what a creature has to do or roll, and
 * Reactions, which are declined and not cancelled.
 */
const CANCELLABLE_COMMANDS = {
  activateHeldItemCharge: true,
  changeWeaponAfterAttack: true,
  changeWeaponGrip: true,
  consumeHeldPotion: true,
  continueSpellCasting: true,
  controlledVerticalSuspensionAltitudeControl: true,
  designateDirectedMove: true,
  detachFromCreature: true,
  directionalPersistentAreaDirectionChange: true,
  dropProne: true,
  mountCreature: true,
  dismount: true,
  moveMount: true,
  directMount: true,
  standMountFromProne: true,
  saveToStayMounted: false,
  takeStatBlockBonusAction: true,
  shareRegainedHitPoints: false,
  endConcentration: true,
  endOngoingFeature: true,
  endMistCloudFormWithBonusAction: true,
  escapeGrappleWithMovement: true,
  exchangeSpellSlotForFeatureUse: true,
  fixedCostMovementReplacement: true,
  grantedAreaSaveDamageAction: true,
  dealPhantasmDamage: true,
  orderSummonedCreatures: true,
  moveIllusoryImage: true,
  interactWithObject: true,
  linkedDefenseResistanceDamageShareSeparation: true,
  movableZoneRam: true,
  movableZoneReposition: true,
  move: true,
  pickUpHeldWeapon: true,
  pickUpWeaponToCarry: true,
  releaseGrapple: true,
  releaseSpellCreatedHeldObject: true,
  replaceSelfTransformationMode: true,
  standFromProne: true,
  startSpellCasting: true,
  throwWornItemCharges: true,
  throwWeaponAsBolt: true,
  startTurn: false,
  endTurn: false,
  reportReadyTrigger: false,
  reportEmanationAuraMembers: false,
  reportLightExposure: false,
  reportCreatureTypeWardedAreaOccupants: false,
  creatureTypeWardedAreaCrossingSave: false,
  reportSoundlessAreaOccupants: false,
  reportIllusoryImageDiscerners: false,
  creatureFalls: false,
  creatureTypeProtectionConditionAttempt: false,
  creatureTypeProtectionPossessionAttempt: false,
  endAttachment: false,
  endBurningForEnvironment: false,
  endPersistentAreaSaveConditionEscapeForAreaRemoval: false,
  endPersistentAreaSaveConditionEscapeForDeparture: false,
  endPersistentAreaSaveDamageForEnvironment: false,
  endPersistentAreaTraitForEnvironment: false,
  completeSuggestedActivity: false,
  persistentAreaSaveDamageExit: false,
  directionalPersistentAreaSave: true,
  movableZoneSave: true,
  persistentAreaSaveCompositeSave: true,
  persistentAreaSaveConditionEscapeSave: true,
  persistentAreaSaveConditionSave: true,
  persistentAreaSaveDamageSave: true,
  protectionRelevantEffectSave: false,
  resolveFallDamageLanding: false,
  resolveGrantedFlightEnd: false,
  resolveMeleeHitRetaliatoryDamage: false,
  rollHeldItemDestruction: false,
  executeCompelledApproach: false,
  executeCompelledDrop: false,
  executeCompelledFlee: false,
  executeCompelledGrovel: false,
  executeDirectedMove: false,
  castTriggeredReactionSpell: false,
  opportunityAttack: false,
  releaseReadiedAction: false,
  releaseReadiedAttack: false,
  releaseReadiedMovement: false,
  releaseReadiedSpell: false,
  retaliationAttack: false,
  retaliationDamage: false,
} as const satisfies Record<BattleRuntimeCommand, boolean>;

type CancellableCommand = {
  [Command in BattleRuntimeCommand]: (typeof CANCELLABLE_COMMANDS)[Command] extends true
    ? Command
    : never;
}[BattleRuntimeCommand];
type CancellableAct =
  | Exclude<BattleSubject, { readonly tag: "runtimeCommand" }>
  | Extract<BattleSubject, { readonly command: CancellableCommand }>;

export const isCancellableAct = (
  subject: BattleSubject,
): subject is CancellableAct =>
  subject.tag !== "runtimeCommand" || CANCELLABLE_COMMANDS[subject.command];

type CreatureFieldOf<Act> = Act extends unknown
  ? {
      [Field in keyof Act]-?: [Act[Field]] extends [never]
        ? never
        : Act[Field] extends CombatantId
          ? Field
          : never;
    }[keyof Act]
  : never;

/**
 * The fields in which such an act names a creature, and whether that creature
 * is the one the act is aimed at.
 */
const CREATURE_FIELDS = {
  actorId: "own",
  companionId: "own",
  // The act is aimed at the effect, not at the creature that keeps it up.
  effectOwnerId: "own",
  familiarId: "own",
  mountId: "own",
  targetId: "target",
} as const satisfies Record<CreatureFieldOf<CancellableAct>, "own" | "target">;

/** A ram, for one, names its target itself, and no answer does. */
const namesItsTarget = (act: CancellableAct): boolean =>
  Object.entries(CREATURE_FIELDS).some(
    ([field, creature]) => creature === "target" && field in act,
  );

/**
 * Whether an open question tells the player how the target they named is
 * defended: a ward's save, the target's own save, the DC a spell on it sets, or
 * an attack roll with Advantage or Disadvantage. Cancelling then would let them
 * look, and act against somebody else. These questions always have a true
 * answer, so nobody gets stuck on them.
 */
export const tellsOfNamedTarget = (
  act: CancellableAct,
  fills: readonly BattleFill[],
  holes: readonly BattleHole[],
): boolean =>
  (namesItsTarget(act) || fills.some(({ kind }) => TARGET_ANSWERS.has(kind))) &&
  holes.some(tellsOfDefense);
