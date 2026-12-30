// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-save-protected-creatures
import type {
  BattleActDiscoveryCandidate,
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleHole,
  BattleState,
} from "../battle-state-execution.ts";
import type { CharacterBattleMetamagicOptionFact } from "../character-battle-resource-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  CAREFUL_METAMAGIC_EFFECT_KIND,
  discoverSpellMetamagicSelections,
  HEIGHTENED_METAMAGIC_EFFECT_KIND,
  spellMetamagicApplications,
} from "./metamagic-support.ts";
import {
  carefulSpellProtectedTargetsHole,
  heightenedSpellTargetChoiceHole,
  spellSavingThrowTargeting,
} from "./spells-holes-fills.ts";
import { actionSpellCastCandidate } from "./spell-cast-candidate.ts";
import {
  spellSaveProtectedCreaturesForCast,
  spellSaveProtectedCreaturesHole,
} from "./spell-save-protected-creatures.ts";
import {
  NO_SAVE_METAMAGIC_SELECTIONS,
  spellSavingThrowOutcomeHole,
} from "./spells-damage-fills.ts";

type SavingThrowInvocation = Parameters<typeof spellSavingThrowTargeting>[0] &
  BattleExecutableSpellInvocation;

export function discoverSavingThrowSpellCastActs(
  state: BattleState,
  actorId: CombatantId,
  invocation: SavingThrowInvocation,
): readonly BattleActDiscoveryCandidate[] {
  const baseCastAct = actionSpellCastCandidate(
    actorId,
    invocation.sourceProcedureRef,
    savingThrowOpeningHoles(state, actorId, invocation),
  );
  return [
    baseCastAct,
    ...discoverSavingThrowMetamagicCastActs({
      state,
      actorId,
      actor: state.combatants.get(actorId),
      invocation,
      baseCastAct,
      initialHoles: (applications) =>
        savingThrowOpeningHoles(state, actorId, invocation, applications),
    }),
  ];
}

export function discoverTargetSavingThrowSpellCastActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly actor: BattleCreatureState;
  readonly invocation: SavingThrowInvocation;
  readonly targetHole: BattleHole;
  readonly additionalHoles?: readonly BattleHole[];
}): readonly BattleActDiscoveryCandidate[] {
  const additionalHoles = input.additionalHoles ?? [];
  const baseCastAct = actionSpellCastCandidate(
    input.actorId,
    input.invocation.sourceProcedureRef,
    [input.targetHole, ...additionalHoles],
  );
  return [
    baseCastAct,
    ...discoverSavingThrowMetamagicCastActs({
      ...input,
      baseCastAct,
      initialHoles: (applications) => [
        input.targetHole,
        ...savingThrowMetamagicHoles(
          input.state,
          input.actorId,
          input.invocation,
          applications,
        ),
        ...additionalHoles,
      ],
    }),
  ];
}

export function savingThrowMetamagicHoles(
  state: BattleState,
  actorId: CombatantId,
  invocation: SavingThrowInvocation,
  metamagicApplications: ReadonlyArray<{ readonly effectKind: string }>,
): readonly BattleHole[] {
  const targeting = spellSavingThrowTargeting(invocation);
  const holes: BattleHole[] = [];

  if (
    targeting.kind !== "singleCombatant" &&
    metamagicApplications.some(
      ({ effectKind }) => effectKind === CAREFUL_METAMAGIC_EFFECT_KIND,
    )
  ) {
    holes.push(carefulSpellProtectedTargetsHole(state, actorId, invocation));
  }
  if (
    targeting.kind !== "singleCombatant" &&
    metamagicApplications.some(
      ({ effectKind }) => effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
    )
  ) {
    holes.push(heightenedSpellTargetChoiceHole(state, actorId, invocation));
  }

  return holes;
}

/**
 * What a spell that opens with its save asks first: the choices the caster's
 * Metamagic and features make before the save, or else the save itself. The
 * resolver asks for the same choices before it reads the save
 * (spellSaveSelectionState).
 */
export function savingThrowOpeningHoles(
  state: BattleState,
  actorId: CombatantId,
  invocation: SavingThrowInvocation,
  metamagicApplications: ReadonlyArray<{ readonly effectKind: string }> = [],
): readonly BattleHole[] {
  const choices = [
    ...savingThrowMetamagicHoles(
      state,
      actorId,
      invocation,
      metamagicApplications,
    ),
    ...savingThrowFeatureProtectionHoles(state, actorId, invocation),
  ];
  return choices.length > 0
    ? choices
    : [
        spellSavingThrowOutcomeHole(state, actorId, invocation, {
          metamagicSelections: NO_SAVE_METAMAGIC_SELECTIONS,
        }),
      ];
}

/**
 * The hole a caster feature asks before a cast's save: the creatures it
 * protects from the save (Sculpt Spells). A single-target save has none.
 */
function savingThrowFeatureProtectionHoles(
  state: BattleState,
  actorId: CombatantId,
  invocation: SavingThrowInvocation,
): readonly BattleHole[] {
  if (spellSavingThrowTargeting(invocation).kind === "singleCombatant") {
    return [];
  }
  const protection = spellSaveProtectedCreaturesForCast(
    state.combatants.get(actorId),
    invocation,
  );
  if (protection === null) return [];
  const hole = spellSaveProtectedCreaturesHole({
    state,
    actorId,
    invocation,
    protection,
    battleObserverSenses: undefined,
    affects: { kind: "area" },
  });
  return hole === null ? [] : [hole];
}

export function discoverSavingThrowMetamagicCastActs(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly actor: BattleCreatureState | undefined;
  readonly invocation: SavingThrowInvocation;
  readonly baseCastAct: BattleActDiscoveryCandidate;
  readonly initialHoles: (
    applications: readonly CharacterBattleMetamagicOptionFact[],
  ) => readonly BattleHole[];
}): readonly BattleActDiscoveryCandidate[] {
  const actor = input.actor;
  if (actor === undefined) {
    return [];
  }

  return discoverSpellMetamagicSelections({
    actor,
    invocation: input.invocation,
  }).map((metamagic) => {
    const applications = spellMetamagicApplications(actor, metamagic);
    return {
      ...input.baseCastAct,
      subject: { ...input.baseCastAct.subject, metamagic },
      initialHoles: input.initialHoles(applications),
    };
  });
}
