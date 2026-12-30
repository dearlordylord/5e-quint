import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import { maybeOpenInterruptWindow } from "./battle-reducer/interrupt-execution.ts";
import type { BattleInterruptProcedureChoice } from "./battle-state-execution.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import type { CombatantId } from "./index.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  armorClass,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleId,
  battleObjectId,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleFrontierInterruptDecisionForState,
  cantripSpellInvocationRef,
  characterSeed,
  damageRollFill,
  damageRollFillWithGroups,
  endTurn,
  findHole,
  Hp,
  interruptDecisionFill,
  movementFeet,
  objectTargetFill,
  reactionChoiceWithSubject,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireNeedsHoles,
  requireResolved,
  resolveReadySpellForTest,
  resolveBattleInterrupt,
  resolveBattleSubject,
  skeletonCreatureInit,
  skeletonId,
  spellRecord,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  targetFill,
  wizardId,
  wizardSpellcasting,
  type BattleFill,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";

type BattleSubjectResolution = ReturnType<typeof resolveBattleSubject>;
type ResolvedBattleResult = Extract<
  BattleSubjectResolution,
  { readonly tag: "resolved" }
>;
type NeedsHolesBattleResult = Extract<
  BattleSubjectResolution,
  { readonly tag: "needsHoles" }
>;
type ReadiedReleaseSubject = Extract<
  BattleSubject,
  {
    readonly tag: "runtimeCommand";
    readonly command: "releaseReadiedSpell";
  }
>;
type ObjectTargetChoiceFill = Extract<
  BattleFill,
  { readonly kind: "objectTargetChoice" }
>;

export type ReadiedFireBoltObjectScenario = {
  readonly skeletonTurn: ResolvedBattleResult;
  readonly awaitingRelease: NeedsHolesBattleResult;
  readonly releaseSubject: ReadiedReleaseSubject;
  readonly releaseStart: NeedsHolesBattleResult;
  readonly objectId: ObjectTargetChoiceFill["value"];
  readonly objectTarget: ObjectTargetChoiceFill;
  readonly resumedAttack: NeedsHolesBattleResult;
  readonly completed: ResolvedBattleResult;
};

/** The Skeleton hits the Wizard, who releases the spell readied for that. */
export function releaseReadiedSpellAfterHit(input: {
  readonly battleIdValue: ReturnType<typeof battleId>;
  readonly spells: NonNullable<Parameters<typeof wizardSpellcasting>[0]>;
  readonly invocation: Parameters<
    typeof requireCharacterSpellProcedureRefForTest
  >[2];
  readonly characterUnitRefs?: NonNullable<
    Parameters<typeof characterSeed>[0]["characterUnitRefs"]
  >;
  /** Others in the battle, after the Wizard and the Skeleton. */
  readonly others?: Parameters<typeof startBattleSessionRight>[0]["combatants"];
  /** A change to the battle before the Wizard readies the spell. */
  readonly before?: (state: BattleState) => BattleState;
}) {
  const started = startBattleSessionRight({
    battleId: input.battleIdValue,
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Wizard",
        initiative: 20,
        attack: null,
        classLevel: 5,
        spellcasting: wizardSpellcasting(input.spells),
        ...(input.characterUnitRefs === undefined
          ? {}
          : { characterUnitRefs: input.characterUnitRefs }),
      }),
      skeletonCreatureInit({ initiative: 10 }),
      ...(input.others ?? []),
    ],
  });
  const session =
    input.before === undefined
      ? started
      : battleRuntimeSessionForTest({
          context: started.context,
          state: input.before(started.state),
        });
  const procedureRef = requireCharacterSpellProcedureRefForTest(
    session,
    wizardId,
    input.invocation,
  );
  const ready = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: wizardId,
      procedureRef,
      trigger: "attackHit",
    }),
  );
  const skeletonTurn = requireResolved(
    endTurn({ state: ready.state, actorId: wizardId }),
  );
  const attackSubject = statBlockAttackSubjectForTest(
    skeletonTurn.state,
    skeletonId,
    "Shortsword",
    "actions",
  );
  const attackTarget = attackInitialTargetHole(
    skeletonTurn.state,
    attackSubject,
  );
  const attackRoll = attackRollHoleAfterTarget(
    skeletonTurn.state,
    attackTarget,
    attackSubject,
    wizardId,
  );
  const awaitingRelease = requireNeedsHoles(
    resolveBattleSubject({
      state: skeletonTurn.state,
      subject: attackSubject,
      fills: [
        targetFill(attackTarget, wizardId),
        attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
      ],
    }),
  );
  const pendingInterrupt = battleFrontierInterruptDecisionForState(
    awaitingRelease.state,
  );
  if (pendingInterrupt === null) {
    throw new Error("Expected an attack-hit interrupt checkpoint.");
  }
  const releaseChoice = reactionChoiceWithSubject(pendingInterrupt.choices);
  if (
    releaseChoice.subject.tag !== "runtimeCommand" ||
    releaseChoice.subject.command !== "releaseReadiedSpell"
  ) {
    throw new Error("Expected a readied-spell release subject.");
  }
  const releaseSubject = releaseChoice.subject;
  const releaseStart = requireNeedsHoles(
    resolveBattleInterrupt({
      state: awaitingRelease.state,
      fill: interruptDecisionFill(pendingInterrupt.decisionHole, {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: releaseSubject.procedureRef,
          fills: [],
        },
      }),
    }),
  );
  return {
    skeletonTurn,
    attackSubject,
    awaitingRelease,
    releaseSubject,
    releaseStart,
  };
}

/**
 * Runs the public Ready → attack-hit interrupt → object-target release path.
 * Callers own the behavior assertions; this helper only returns the typed
 * protocol facts produced by the shared reducer sequence.
 */
export function resolveReadiedFireBoltObjectScenario(input: {
  readonly battleIdValue: ReturnType<typeof battleId>;
}): ReadiedFireBoltObjectScenario {
  const {
    skeletonTurn,
    attackSubject,
    awaitingRelease,
    releaseSubject,
    releaseStart,
  } = releaseReadiedSpellAfterHit({
    battleIdValue: input.battleIdValue,
    spells: { cantrips: [spellRecord("fire_bolt")], preparedSpells: [] },
    invocation: cantripSpellInvocationRef("fire_bolt", "spellAttackDamage"),
  });
  const objectHole = findHole(
    battleResolutionHolesForTest(releaseStart),
    "objectTargetChoice",
  );
  const objectId = battleObjectId("readied-fire-bolt-dummy");
  const objectTarget = objectTargetFill({
    hole: objectHole,
    objectId,
    rangeFeet: movementFeet(120),
    distanceFeet: movementFeet(30),
    damageDisposition: { kind: "hitPoints", hitPoints: Hp(8) },
    spatialFacts: [
      {
        kind: "spellObjectTarget",
        casterId: wizardId,
        objectId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(objectHole),
        rangeFeet: movementFeet(120),
        distanceFeet: movementFeet(30),
        armorClass: armorClass(13),
        damageDisposition: { kind: "hitPoints", hitPoints: Hp(8) },
      },
      {
        kind: "spellObjectIgnition",
        casterId: wizardId,
        objectId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(objectHole),
        disposition: { kind: "flammableUnattended" },
      },
    ],
  });
  const objectAttack = requireHole(
    resolveBattleSubject({
      state: releaseStart.state,
      subject: releaseSubject,
      fills: [objectTarget],
    }),
    "attackRoll",
  );
  const objectDamage = requireHole(
    resolveBattleSubject({
      state: releaseStart.state,
      subject: releaseSubject,
      fills: [
        objectTarget,
        attackRollFill(objectAttack, { total: 18, naturalD20: 12 }),
      ],
    }),
    "rolledDice",
  );
  const resumedAttack = requireNeedsHoles(
    resolveBattleSubject({
      state: releaseStart.state,
      subject: releaseSubject,
      fills: [
        objectTarget,
        attackRollFill(objectAttack, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(objectDamage, [[4, 5]]),
      ],
    }),
  );
  const triggeringAttackDamage = findHole(
    battleResolutionHolesForTest(resumedAttack),
    "rolledDice",
  );
  const completed = requireResolved(
    resolveBattleSubject({
      state: resumedAttack.state,
      subject: attackSubject,
      fills: [damageRollFill(triggeringAttackDamage, 3)],
    }),
  );
  return {
    skeletonTurn,
    awaitingRelease,
    releaseSubject,
    releaseStart,
    objectId,
    objectTarget,
    resumedAttack,
    completed,
  };
}

// SRD 5.2.1 Ready (rules-glossary.md:1206): "When the trigger occurs, you can
// either take your Reaction right after the trigger finishes or ignore the
// trigger." A test of what a released spell does needs its trigger to occur
// first, and nothing else to be going on.

type Release = Extract<
  BattleInterruptProcedureChoice,
  { readonly kind: "nestedProcedure" }
> & {
  readonly subject: { readonly command: "releaseReadiedSpell" };
};

/** The readied-spell trigger that {@link releasedAtFailedSave} sets off. */
export const FAILED_SAVE = "saveFailed" as const;

/**
 * The creature whose turn it is fails a saving throw that has no more to do,
 * and `casterId` takes its Reaction to release the spell it readied for that:
 * the battle as it asks the release its first question, the release's subject
 * and the questions it was offered with.
 */
export function releasedAtFailedSave(
  state: BattleState,
  casterId: CombatantId,
) {
  const actorId = currentActorId(state);
  const opened = maybeOpenInterruptWindow(
    state,
    {
      trigger: FAILED_SAVE,
      targetId: actorId,
      continuation: {
        kind: "resolved",
        subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
      },
    },
    undefined,
  );
  const window =
    opened === null
      ? null
      : battleFrontierInterruptDecisionForState(opened.state);
  const choice = window?.choices.find(
    (offered): offered is Release =>
      offered.kind === "nestedProcedure" &&
      offered.subject.command === "releaseReadiedSpell" &&
      offered.subject.readiedSpellCasterId === casterId,
  );
  if (opened === null || window === null || choice === undefined)
    throw new Error("No spell is readied for a failed save.");
  const asked = requireNeedsHoles(
    resolveBattleInterrupt({
      state: opened.state,
      fill: interruptDecisionFill(window.decisionHole, {
        kind: "resolve",
        responderId: casterId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    }),
  );
  return {
    state: asked.state,
    subject: choice.subject,
    initialHoles: choice.initialHoles,
  };
}
