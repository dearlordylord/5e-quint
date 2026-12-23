// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
//
// A saving throw that an attack's hit calls for and nobody decides: a spell
// aura's, for the attacker (Holy Aura), or a Stat Block attack's, for the
// creature it hit (the Ghoul's Claw).
import { USE_OR_DECLINE_CHOICES } from "../battle-state-execution.ts";
import type {
  BattleAttackOutcomePoint,
  BattleCreatureState,
  BattleFill,
  BattleHitSavingThrowOutcomeHoleFacts,
  BattleOrdinaryHole,
  BattleState,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { SavingThrowAgainst } from "./saving-throw-modifier-collector.ts";
import { savingThrowOutcomesThatStand } from "./d20-test-rolls-that-stand.ts";
import {
  afterFailedSave,
  triggeredUseDecisionHoleId,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  withCombatantAtPoint,
  type OfferedTriggeredUse,
  type TriggeredUseBodyEntry,
  type TriggeredUseBodyResult,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";
import {
  stateWithUnitFeatureSavingThrowRelationships,
  unitFeatureSingleTargetSavingThrowProjection,
} from "./unit-feature-saving-throw.ts";

const HIT_SAVING_THROW_STEP = "save";

type SavingThrowOutcomeFill = Extract<
  BattleFill,
  { readonly kind: "savingThrowOutcome" }
>;

export type HitSavingThrow = {
  readonly useRef: BattleProcedureExecutionRef;
  /** How the hit's order names the saving throw. */
  readonly label: string;
  readonly attackerId: CombatantId;
  /** The creature whose effect calls for the saving throw. */
  readonly sourceId: CombatantId;
  readonly saverId: CombatantId;
  readonly fills: TriggeredUseFills;
  readonly ability: BattleHitSavingThrowOutcomeHoleFacts["ability"];
  /** Whether a magical effect asks for the saving throw, and which kind. */
  readonly against: SavingThrowAgainst;
  /** The DC when the saving throw is made, or null when there is none. */
  readonly dc: (state: BattleState) => number | null;
  /** The saving throw's hole, with what its owner adds to it. */
  readonly hole: (
    facts: BattleHitSavingThrowOutcomeHoleFacts,
  ) => BattleOrdinaryHole;
  /** Whether the table can answer with no outcome: the creature isn't affected. */
  readonly saverMayBeUnaffected: boolean;
  readonly afterFailure: (
    state: BattleState,
    saver: BattleCreatureState,
  ) => BattleState;
} & Pick<OfferedTriggeredUse, "actsOn" | "afterAttackDamage">;

/**
 * The saving throw among the things at the hit. It happens when its turn in
 * the order comes, and a decision for it is invalid.
 */
export function hitSavingThrowEntry(
  save: HitSavingThrow,
  point: BattleAttackOutcomePoint,
): TriggeredUseBodyEntry {
  const step = triggeredUseFollowUp(
    point,
    save.useRef,
    HIT_SAVING_THROW_STEP,
    "savingThrowOutcome",
  );
  return {
    kind: "body",
    offered: {
      useRef: save.useRef,
      actorId: save.attackerId,
      actsOn: save.actsOn,
      label: save.label,
      choices: USE_OR_DECLINE_CHOICES,
      ...(save.afterAttackDamage === true ? { afterAttackDamage: true } : {}),
    },
    decide: (decisions) =>
      decisions.some(
        (fill) =>
          fill.holeId === triggeredUseDecisionHoleId(point, save.useRef),
      )
        ? {
            tag: "invalid",
            message: "Nobody decides a saving throw that a hit calls for.",
          }
        : {
            tag: "chosen",
            body: {
              followUps: [step],
              run: (state) =>
                resolveHitSavingThrow(
                  state,
                  triggeredUseFollowUpFill(save.fills, step),
                  save,
                  step,
                ),
            },
          },
  };
}

function resolveHitSavingThrow(
  state: BattleState,
  savingThrow: SavingThrowOutcomeFill | undefined,
  save: HitSavingThrow,
  step: TriggeredUseFollowUp<"savingThrowOutcome">,
): TriggeredUseBodyResult {
  if (savingThrow !== undefined) {
    return applyHitSavingThrow(state, savingThrow, save);
  }
  const hole = hitSavingThrowHole(state, save, step);
  return hole === null
    ? {
        tag: "invalid",
        message: "The saving throw that a hit calls for has no DC.",
      }
    : { tag: "needsHoles", holes: [hole] };
}

/** What the saving throw does, or nothing when the creature isn't affected. */
function applyHitSavingThrow(
  state: BattleState,
  savingThrow: SavingThrowOutcomeFill,
  save: HitSavingThrow,
): TriggeredUseBodyResult {
  const { outcomes } = savingThrowOutcomesThatStand(savingThrow.value);
  if (outcomes.length === 0 && save.saverMayBeUnaffected) {
    return { tag: "ok", state, shovePushes: [], movedCreatureIds: [] };
  }
  const [outcome] = outcomes;
  if (outcomes.length !== 1 || outcome?.targetId !== save.saverId) {
    return {
      tag: "invalid",
      message:
        "A saving throw that a hit calls for must be made by its one creature.",
    };
  }
  const savingThrowState = stateWithUnitFeatureSavingThrowRelationships({
    relationshipRequestState: state,
    state,
    actorId: save.sourceId,
    targetId: save.saverId,
    savingThrow,
  });
  return savingThrowState === null
    ? {
        tag: "invalid",
        message:
          "A hit's saving throw relationship facts must answer its hole's request.",
      }
    : afterHitSavingThrow(savingThrowState, save, outcome.succeeded);
}

function afterHitSavingThrow(
  state: BattleState,
  save: HitSavingThrow,
  succeeded: boolean,
): TriggeredUseBodyResult {
  const applied = withCombatantAtPoint(state, save.saverId, (saver) => ({
    tag: "ok",
    state: succeeded ? state : save.afterFailure(state, saver),
    shovePushes: [],
    movedCreatureIds: [],
  }));
  return succeeded ? applied : afterFailedSave(applied, save.saverId);
}

function hitSavingThrowHole(
  state: BattleState,
  save: HitSavingThrow,
  step: TriggeredUseFollowUp<"savingThrowOutcome">,
): BattleOrdinaryHole | null {
  const dc = save.dc(state);
  return dc === null
    ? null
    : save.hole({
        kind: "savingThrowOutcome",
        holeId: step.holeId,
        holeInstanceKey: step.holeInstanceKey,
        label: save.label,
        ...unitFeatureSingleTargetSavingThrowProjection({
          state,
          actorId: save.sourceId,
          targetId: save.saverId,
          ability: save.ability,
          against: save.against,
          dc: { kind: "fixed", dc },
        }),
      });
}
