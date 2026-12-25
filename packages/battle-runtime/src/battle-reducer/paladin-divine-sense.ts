// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.paladin-divine-sense
// RAW: classes.md:5676, Divine Sense: "As a Bonus Action, you can open your
// awareness to detect Celestials, Fiends, and Undead. For the next 10 minutes
// or until you have the Incapacitated condition, you know the location of any
// creature of those types within 60 feet of yourself, and you know its
// creature type."
import {
  canSpendBonusAction,
  spendActivationResource,
} from "@dnd/shared-algebras/action-economy-algebra";
import { elapsedTimeTicksFromTimeSpanDuration } from "@dnd/shared-algebras/elapsed-time-algebra";
import * as Result from "effect/Result";
import type {
  BattleActDiscoveryCandidate,
  BattleDivineSenseOutcome,
  BattleResolutionResult,
  BattleState,
  CharacterBattleCreatureState,
  UnitFeatureBattleResolutionInput,
} from "../battle-state-execution.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterResourceUse,
} from "../character-battle-resource-execution.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { combatantsOnBattlefield } from "./away-from-battlefield.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import { invalidResult } from "./result-helpers.ts";
import type { UnitFeatureProcedureExecution } from "../character-execution-vocabulary.ts";

type DivineSense = Extract<
  UnitFeatureProcedureExecution,
  { readonly kind: "paladinDivineSense" }
>;

function divineSenseResource(
  actor: CharacterBattleCreatureState,
  unitFeature: DivineSense,
) {
  return actor.origin.resources.find(
    (candidate) =>
      candidate.resourcePoolRef ===
        unitFeature.divineSense.spends.resourcePoolRef &&
      resourceHasUsesRemaining(candidate),
  );
}

/** Divine Sense, offered while a Bonus Action and a Channel Divinity use remain. */
export function paladinDivineSenseActs(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleActDiscoveryCandidate[] {
  if (!canSpendBonusAction(state.currentTurnResources)) return [];
  return actor.origin.execution.procedureBindings.flatMap(
    ({ procedure, procedureRef }) =>
      procedure.kind === "unitFeature" &&
      procedure.execution.kind === "paladinDivineSense" &&
      procedureRef !== undefined &&
      divineSenseResource(actor, procedure.execution) !== undefined
        ? [
            {
              subject: {
                tag: "unitFeature" as const,
                actorId: actor.combatantId,
                procedureRef,
              },
              initialHoles: [],
            },
          ]
        : [],
  );
}

function sensedCreatures(
  state: BattleState,
  actor: CharacterBattleCreatureState,
  unitFeature: DivineSense,
): BattleDivineSenseOutcome {
  const types: readonly string[] = unitFeature.divineSense.creatureTypes;
  return {
    radiusFeet: unitFeature.divineSense.radiusFeet,
    // A dead creature or one away from the battle is not sensed.
    creatures: combatantsOnBattlefield(state).flatMap((creature) => {
      const creatureType = battleCreatureType(creature);
      return creature.combatantId !== actor.combatantId &&
        !zeroHpLifecycleIsTerminal(creature) &&
        types.includes(creatureType)
        ? [{ combatantId: creature.combatantId, creatureType }]
        : [];
    }),
  };
}

export function resolvePaladinDivineSenseUnitFeature(
  input: UnitFeatureBattleResolutionInput,
  actor: CharacterBattleCreatureState,
  unitFeature: DivineSense,
): BattleResolutionResult {
  const resource = divineSenseResource(actor, unitFeature);
  const spent = spendActivationResource(input.state.currentTurnResources, {
    kind: "bonusAction",
  });
  /* v8 ignore start -- @preserve -- Malformed resolution input: admission refuses a fill, a spent Channel Divinity and a spent Bonus Action before this resolver runs. */
  if (input.fills.length > 0) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Divine Sense does not accept battle fills.",
    );
  }
  if (resource === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Divine Sense has no Channel Divinity uses remaining.",
    );
  }
  if (Result.isFailure(spent)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Divine Sense needs a Bonus Action.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const durationTicks = elapsedTimeTicksFromTimeSpanDuration(
    unitFeature.divineSense.duration,
  );
  /* v8 ignore start -- @preserve -- Admitted Divine Sense invariant: the profile admits only the SRD 10-minute duration. */
  if (Result.isFailure(durationTicks)) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Divine Sense duration is not supported by battle runtime.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner: actor,
    effect: {
      kind: "paladinDivineSense",
      sourceProcedureRef: input.subject.procedureRef,
      sourceCombatantId: actor.combatantId,
      expiresAt: { kind: "duration", durationTicks: durationTicks.success },
    },
  });
  const nextActor: CharacterBattleCreatureState = {
    ...allocation.owner,
    // Using it again starts the 10 minutes over.
    activeEffects: [
      ...allocation.owner.activeEffects.filter(
        ({ kind }) => kind !== "paladinDivineSense",
      ),
      allocation.effect,
    ],
    origin: {
      ...actor.origin,
      resources: actor.origin.resources.map((candidate) =>
        candidate === resource && resourceHasUsesRemaining(candidate)
          ? spendCharacterResourceUse(candidate)
          : candidate,
      ),
    },
  };
  const state: BattleState = {
    ...input.state,
    currentTurnResources: spent.success,
    combatants: new Map(input.state.combatants).set(
      actor.combatantId,
      nextActor,
    ),
  };
  return {
    tag: "resolved",
    state,
    snapshot: snapshotBattle(state),
    divineSense: sensedCreatures(state, actor, unitFeature),
  };
}
