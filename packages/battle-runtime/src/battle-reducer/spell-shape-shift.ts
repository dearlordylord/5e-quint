// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-save-gated-shape-shift
//
// How a spell puts a creature in another form, and how that form ends. What a
// creature in such a form is lies in ../active-effect/assumed-form.ts.
// RAW: .references/srd-5.2.1/spells.md, "Polymorph" ("The target gains a number
// of Temporary Hit Points equal to the Hit Points of the Beast form. ... The
// spell ends early on the target if it has no Temporary Hit Points left.");
// .references/srd-5.2.1/rules-glossary.md, "Shape-Shifting" ("You revert to
// your true form if you die.").
import type { RuntimeActionResource } from "@dnd/shared-algebras/action-economy-algebra";
import { statBlockArmorClassState } from "@dnd/shared-algebras/armor-class-algebra";
import { Match } from "effect";

import { spellShapeShiftedFormEffect } from "../active-effect/assumed-form.ts";
import {
  activeEffectsWithoutShapeShiftOwner,
  battleCreatureWithSpellActiveEffects,
} from "../active-effect/lifecycle.ts";
import type {
  BattleEffectOccurrenceTemplate,
  SpellShapeShiftedFormActiveEffect,
} from "../active-effect/types.ts";
import type {
  BattleActForm,
  BattleCreatureState,
  BattleCreatureTrueForm,
  BattleShapeShiftForm,
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import { allocateBattleEffectOccurrenceForCreature } from "../effect-execution-ref.ts";
import {
  battleExecutionScopeCursor,
  battleExecutionScopeInitialOrNextOrdinal,
  isBattleStatBlockProcedureExecutionRef,
  type BattleProcedureExecutionRef,
  type BattleStatBlockProcedureExecutionRef,
  type CombatantId,
} from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  refreshStatBlockStartTurnExecution,
  statBlockProcedureBinding,
} from "../stat-block-execution-state.ts";
import { statBlockCombatantFromTemplate } from "../stat-block-combatant-template.ts";
import { zeroHpLifecycleIsTerminal } from "../zero-hp-lifecycle.ts";
import { battleWithCreature } from "./battle-with-creature.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { applyTemporaryHitPoints } from "./damage-apply.ts";
import { battleCreatureType } from "./domain-helpers.ts";
import { battleWithoutMistCloudForms } from "./mist-cloud-form-end.ts";
import { combatantsAfterConcentrationSpellEffectsEndedIfNoEffects } from "./spell-condition-effects-helpers.ts";

/**
 * The battle once the creature has taken the form. A new form replaces the one
 * it has: an earlier spell's, Wild Shape's or a cloud's (ASSUMPTIONS.md A221).
 */
export function battleWithShapeShiftedCreature(input: {
  readonly state: BattleState;
  readonly targetId: CombatantId;
  readonly form: BattleShapeShiftForm;
  readonly effect: BattleEffectOccurrenceTemplate<SpellShapeShiftedFormActiveEffect>;
}): BattleState {
  const { targetId, form } = input;
  // Its earlier form's effect can already be gone, with the casting's caster
  // now concentrating on this one.
  const state = battleWithSettledShapeShift(
    battleWithoutSpellShapeShift(
      battleWithoutMistCloudForms(input.state, targetId),
      targetId,
    ),
    targetId,
  );
  const target = state.combatants.get(targetId);
  /* v8 ignore next -- @preserve -- The target selection proved this combatant exists, and paying for the casting removes none. */
  if (target === undefined) return state;
  const admission = statBlockCombatantFromTemplate({
    battleId: state.battleId,
    combatantId: targetId,
    template: form.template,
    startingScopeOrdinal: battleExecutionScopeInitialOrNextOrdinal(
      state.executionScopeCursors.get(targetId)?.nextScopeOrdinal,
    ),
  });
  const { owner, effect } = allocateBattleEffectOccurrenceForCreature({
    owner: target,
    effect: input.effect,
  });
  const { initialization, origin } = admission;
  const formHitPoints = initialization.maxHp;
  const { inLights, ...shared } = owner;
  const shifted: BattleCreatureState = {
    ...shared,
    origin: {
      kind: "statBlock",
      ...origin,
      mechanics: {
        ...origin.mechanics,
        creatureType: battleCreatureType(target),
      },
    },
    armorClass: statBlockArmorClassState(initialization.armorClass),
    size: initialization.size,
    ammunitionStocks: [],
    activeOngoingFeatureOccurrences: new Map(),
    tempHp: applyTemporaryHitPoints(target, formHitPoints).tempHp,
    trueForm: {
      origin: owner.origin,
      armorClass: owner.armorClass,
      size: owner.size,
      ammunitionStocks: owner.ammunitionStocks,
      ...optionalProperty("inLights", inLights),
      formTemporaryHitPoints:
        target.tempHp > formHitPoints ? null : formHitPoints,
    },
  };
  return battleWithTurnResourcesOfCurrentForm({
    ...state,
    combatants: new Map(state.combatants).set(
      targetId,
      battleCreatureWithSpellActiveEffects(shifted, [
        ...activeEffectsWithoutShapeShiftOwner(
          activeEffectsWithoutOwnFeatures(owner),
        ),
        effect,
      ]),
    ),
    executionScopeCursors: new Map(state.executionScopeCursors).set(targetId, {
      kind: "active",
      nextScopeOrdinal: battleExecutionScopeCursor(
        admission.cursorTransition.to,
      ),
    }),
  });
}

/** What is on the creature without what its own features keep running. */
function activeEffectsWithoutOwnFeatures({
  combatantId,
  origin,
  activeEffects,
}: BattleCreatureState): BattleCreatureState["activeEffects"] {
  if (origin.kind !== "character") return activeEffects;
  const featureRefs = new Set(
    characterUnitProcedureBindings(origin.execution).map(
      ({ procedureRef }) => procedureRef,
    ),
  );
  return activeEffects.filter(
    (effect) =>
      effect.sourceCombatantId !== combatantId ||
      !("sourceProcedureRef" in effect) ||
      !featureRefs.has(effect.sourceProcedureRef),
  );
}

/** The battle with the creature back in its true form, and the casting over. */
export function battleWithoutSpellShapeShift(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const creature = state.combatants.get(creatureId);
  const form =
    creature === undefined ? undefined : spellShapeShiftedFormEffect(creature);
  if (creature === undefined || form === undefined) return state;
  return battleWithTurnResourcesOfCurrentForm({
    ...state,
    combatants: combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
      new Map(state.combatants).set(
        creatureId,
        battleCreatureWithSpellActiveEffects(
          creature,
          activeEffectsWithoutShapeShiftOwner(creature.activeEffects),
        ),
      ),
      form,
    ),
  });
}

/** The form that gives the act, if a spell put its creature in that form. */
export function spellShapeShiftFormOfAct(
  state: BattleState,
  subject: BattleSubject,
): BattleActForm | undefined {
  if (
    !("procedureRef" in subject) ||
    !isBattleStatBlockProcedureExecutionRef(subject.procedureRef)
  )
    return undefined;
  for (const creature of state.combatants.values()) {
    const effect = spellShapeShiftedFormEffect(creature);
    if (
      creature.trueForm === undefined ||
      effect === undefined ||
      !originHasStatBlockProcedure(creature.origin, subject.procedureRef)
    )
      continue;
    const { combatantId, origin } = creature;
    return {
      creatureId: combatantId,
      statistics: formStatistics(creature),
      effect,
      actionResources: state.currentTurnResources.actionResources.filter(
        (resource) =>
          (resource.source === "statBlockMultiattack" ||
            resource.source === "statBlockHitGrantedAttack") &&
          originHasStatBlockProcedure(origin, resource.sourceProcedureRef),
      ),
    };
  }
  return undefined;
}

const formStatistics = ({
  origin,
  armorClass,
  size,
  ammunitionStocks,
  inLights,
}: BattleCreatureState): BattleActForm["statistics"] => ({
  origin,
  armorClass,
  size,
  ammunitionStocks,
  ...optionalProperty("inLights", inLights),
});

/**
 * The battle with the creature in the form again that it had when its act began,
 * and with what paid for that act. `battleWithoutSpellShapeShift` ends both. The
 * form gives no Temporary Hit Points again, so the creature's own stay with it.
 */
export function battleWithShapeShiftOfAct(
  state: BattleState,
  creature: BattleCreatureState,
  { statistics, effect, actionResources }: BattleActForm,
): BattleState {
  const { inLights: _trueFormLights, ...shared } = creature;
  return battleWithCreature(
    {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        actionResources: [
          ...actionResources,
          ...state.currentTurnResources.actionResources,
        ],
      },
    },
    {
      ...shared,
      ...statistics,
      activeEffects: [...creature.activeEffects, effect],
      trueForm: { ...formStatistics(creature), formTemporaryHitPoints: null },
    },
  );
}

/**
 * The battle without the forms that are over: their creature died or has no
 * Temporary Hit Points left, or their effect ended with the casting. Any
 * procedure can do either, so this runs whenever one stops.
 */
export function battleWithoutEndedShapeShifts(state: BattleState): BattleState {
  let current = state;
  for (const { combatantId, trueForm } of state.combatants.values()) {
    if (trueForm === undefined) continue;
    current = battleWithSettledShapeShift(current, combatantId);
  }
  return battleWithTurnResourcesOfCurrentForm(
    battleWithGrapplesOfCurrentForms(
      battleWithHeldAttacksOfCurrentForms(current),
    ),
  );
}

/** A held attack goes with the form that would make it (ASSUMPTIONS.md A221). */
function battleWithHeldAttacksOfCurrentForms(state: BattleState): BattleState {
  const kept = [...state.readiedResponses].filter(([actorId, { response }]) => {
    const actor = state.combatants.get(actorId);
    return (
      actor === undefined ||
      response.kind !== "attack" ||
      creatureHasAttack(actor, response.selection.procedureRef)
    );
  });
  return kept.length === state.readiedResponses.size
    ? state
    : { ...state, readiedResponses: new Map(kept) };
}

function creatureHasAttack(
  { origin }: BattleCreatureState,
  procedureRef: BattleProcedureExecutionRef,
): boolean {
  return isBattleStatBlockProcedureExecutionRef(procedureRef)
    ? originHasStatBlockProcedure(origin, procedureRef)
    : origin.kind === "character";
}

/**
 * A grapple goes with the hand or the attack that held it: a creature that a
 * spell put in a Beast's form has neither its hands nor its own attacks.
 */
function battleWithGrapplesOfCurrentForms(state: BattleState): BattleState {
  const grapples = state.grapples.filter((link) => {
    const grappler = state.combatants.get(link.grapplerId);
    if (grappler === undefined) return true;
    return "attackProcedureRef" in link
      ? originHasStatBlockProcedure(grappler.origin, link.attackProcedureRef)
      : grappler.trueForm === undefined;
  });
  return grapples.length === state.grapples.length
    ? state
    : { ...state, grapples };
}

function battleWithSettledShapeShift(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const creature = state.combatants.get(creatureId);
  if (creature?.trueForm === undefined) return state;
  if (spellShapeShiftedFormEffect(creature) === undefined) {
    return battleWithCreature(
      state,
      battleCreatureWithSpellActiveEffects(creature, creature.activeEffects),
    );
  }
  if (creature.tempHp === 0 || zeroHpLifecycleIsTerminal(creature))
    return battleWithoutSpellShapeShift(state, creatureId);
  return battleWithFormTemporaryHitPointsLeft(
    state,
    creature,
    creature.trueForm,
  );
}

function battleWithFormTemporaryHitPointsLeft(
  state: BattleState,
  creature: BattleCreatureState,
  trueForm: BattleCreatureTrueForm,
): BattleState {
  const { formTemporaryHitPoints } = trueForm;
  if (
    formTemporaryHitPoints === null ||
    formTemporaryHitPoints === creature.tempHp
  )
    return state;
  // Temporary Hit Points only go up when others replace them.
  return battleWithCreature(state, {
    ...creature,
    trueForm: {
      ...trueForm,
      formTemporaryHitPoints:
        creature.tempHp > formTemporaryHitPoints ? null : creature.tempHp,
    },
  });
}

/**
 * The battle without the attacks that a form the current creature no longer has
 * still left to its turn.
 */
function battleWithTurnResourcesOfCurrentForm(state: BattleState): BattleState {
  const actor = state.combatants.get(currentActorId(state));
  if (actor === undefined) return state;
  const { actionResources } = state.currentTurnResources;
  const remaining = actionResources.filter((resource) =>
    resourceIsOfCurrentForm(resource, actor),
  );
  if (remaining.length === actionResources.length) return state;
  const currentTurnResources: BattleTurnResources = {
    ...state.currentTurnResources,
    actionResources: remaining,
  };
  return { ...state, currentTurnResources };
}

function originHasStatBlockProcedure(
  origin: BattleCreatureState["origin"],
  procedureRef: BattleStatBlockProcedureExecutionRef,
): boolean {
  const executions =
    origin.kind === "statBlock"
      ? [origin.execution]
      : (origin.druidWildShapeAvailableForms ?? []).map(
          ({ execution }) => execution,
        );
  return executions.some(
    (execution) =>
      statBlockProcedureBinding(execution, procedureRef) !== undefined,
  );
}

function resourceIsOfCurrentForm(
  resource: RuntimeActionResource,
  { origin }: BattleCreatureState,
): boolean {
  const statBlockGives = ({
    sourceProcedureRef,
  }: {
    readonly sourceProcedureRef: BattleStatBlockProcedureExecutionRef;
  }) => originHasStatBlockProcedure(origin, sourceProcedureRef);
  return Match.value(resource).pipe(
    Match.discriminatorsExhaustive("source")({
      turn: () => true,
      unit: () => true,
      spellEffect: () => true,
      statBlockMultiattack: statBlockGives,
      statBlockHitGrantedAttack: statBlockGives,
      classFeatureExtraAttack: () => origin.kind === "character",
      monkFocusFlurryOfBlows: () => origin.kind === "character",
    }),
  );
}

/**
 * The creature at the start of its turn, with what its true form's Stat Block
 * regains then: a legendary creature's actions are ready once it turns back.
 */
export function creatureWithTrueFormTurnStarted(
  creature: BattleCreatureState,
): BattleCreatureState {
  const { trueForm } = creature;
  if (trueForm?.origin.kind !== "statBlock") return creature;
  return {
    ...creature,
    trueForm: {
      ...trueForm,
      origin: {
        ...trueForm.origin,
        execution: refreshStatBlockStartTurnExecution(
          trueForm.origin.execution,
        ),
      },
    },
  };
}
