import { characterBattleFeatureInitForTest } from "./battle-runtime.test-support.ts";
import { Result } from "effect";
import { damageAmountAfterTargetAdjustments } from "./battle-reducer/damage-helpers.ts";
import {
  AGAINST_NONMAGICAL_EFFECT,
  savingThrowTargetModifiers,
  type SavingThrowTargetModifiers,
} from "./battle-reducer/saving-throw-modifier-collector.ts";
import {
  battleId,
  combatantId,
  startBattle,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  dwarfDwarvenResilienceUnitId,
  speciesHalflingBraveUnitId,
  speciesDragonbornDamageResistanceUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  requireCombatant,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { battleUnitRefWithSupportProfiles } from "./unit-profile-admission.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  endTurn,
  resolveBattleSubject,
  grappleOutcomeFill,
  requireHole,
  requireResolved,
  targetFill,
} from "./battle-runtime.test-support.ts";
import {
  dragonbornDamageResistanceBattle,
  dwarvenResilienceBattle,
  speciesGoliathPowerfulBuildUnitId,
  dragonbornDamageResistanceTargetId,
  dwarvenResilienceTargetId,
} from "./species-passive-trait.test-support.ts";

// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.passive-ability-check-roll-mode unit-feature.passive-damage-resistance unit-feature.passive-saving-throw-roll-mode
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MSPEC-11-SPECIES-SELECTED-IDENTITY-AUDIT species_dragonborn_damage_resistance dwarf_dwarven_resilience species_goliath_powerful_build
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3-FOLLOWUP-HALFLING-BRAVE-RUNTIME species_halfling_brave
// UNIT-IDENTITY-REPLAY: L3MSPEC-11-SPECIES-SELECTED-IDENTITY-AUDIT species_dragonborn_damage_resistance doDragonbornDamageResistance
// UNIT-IDENTITY-REPLAY: L3MSPEC-11-SPECIES-SELECTED-IDENTITY-AUDIT dwarf_dwarven_resilience doDwarvenResilience
// UNIT-IDENTITY-REPLAY: L3MSPEC-11-SPECIES-SELECTED-IDENTITY-AUDIT species_goliath_powerful_build doGoliathPowerfulBuild
// UNIT-IDENTITY-REPLAY: L3-FOLLOWUP-HALFLING-BRAVE-RUNTIME species_halfling_brave doHalflingBrave

type SpeciesPassiveTraitLastResult =
  | "init"
  | "dragonbornDamageResistance"
  | "dwarvenResilience"
  | "halflingBrave"
  | "goliathPowerfulBuild";

type ProjectedRollMode = "advantage" | "disadvantage" | "normal";

type SpeciesPassiveTraitProjection = {
  readonly dragonbornFireDamageAfter: number;
  readonly dragonbornColdDamageAfter: number;
  readonly dwarfPoisonDamageAfter: number;
  readonly dwarfFireDamageAfter: number;
  readonly dwarfPoisonedSaveAdvantage: boolean;
  readonly dwarfCharmedSaveAdvantage: boolean;
  readonly halflingFrightenedAvoidSaveAdvantage: boolean;
  readonly halflingFrightenedEndSaveAdvantage: boolean;
  readonly halflingPoisonedSaveAdvantage: boolean;
  readonly goliathEscapeRollMode: ProjectedRollMode;
  readonly goliathPoisonedEscapeRollMode: ProjectedRollMode;
  readonly lastResult: SpeciesPassiveTraitLastResult;
};

const halflingBraveTargetId = combatantId("species-passive-halfling-target");
const traitlessTargetId = combatantId("species-passive-traitless-target");

// A creature without any of the traits, measured in every way that a row measures.
const traitless = traitlessBattle();
const initialProjection: SpeciesPassiveTraitProjection = {
  ...dragonbornDamage(traitless, traitlessTargetId),
  ...dwarfDamageAndSaves(traitless, traitlessTargetId),
  ...halflingSaves(traitless, traitlessTargetId),
  ...escapeGrappleRollModes({ selected: false }),
  lastResult: "init",
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Species passive trait selected identity replay",
  taskId: "L3MSPEC-11-SPECIES-SELECTED-IDENTITY-AUDIT",
  initialProjection,
  expectedInitialProjection: {
    dragonbornFireDamageAfter: 9,
    dragonbornColdDamageAfter: 9,
    dwarfPoisonDamageAfter: 9,
    dwarfFireDamageAfter: 9,
    dwarfPoisonedSaveAdvantage: false,
    dwarfCharmedSaveAdvantage: false,
    halflingFrightenedAvoidSaveAdvantage: false,
    halflingFrightenedEndSaveAdvantage: false,
    halflingPoisonedSaveAdvantage: false,
    goliathEscapeRollMode: "normal",
    goliathPoisonedEscapeRollMode: "disadvantage",
    lastResult: "init",
  },
  units: [
    {
      unitId: speciesDragonbornDamageResistanceUnitId,
      procedures: [
        {
          projectionAfter: {
            dragonbornFireDamageAfter: 4,
            dragonbornColdDamageAfter: 9,
            dwarfPoisonDamageAfter: 9,
            dwarfFireDamageAfter: 9,
            dwarfPoisonedSaveAdvantage: false,
            dwarfCharmedSaveAdvantage: false,
            halflingFrightenedAvoidSaveAdvantage: false,
            halflingFrightenedEndSaveAdvantage: false,
            halflingPoisonedSaveAdvantage: false,
            goliathEscapeRollMode: "normal",
            goliathPoisonedEscapeRollMode: "disadvantage",
            lastResult: "dragonbornDamageResistance",
          },
          actionName: "doDragonbornDamageResistance",
          discover: () => ({
            ...initialProjection,
            ...dragonbornDamage(
              dragonbornDamageResistanceBattle(),
              dragonbornDamageResistanceTargetId,
            ),
            lastResult: "dragonbornDamageResistance",
          }),
        },
      ],
    },
    {
      unitId: dwarfDwarvenResilienceUnitId,
      procedures: [
        {
          projectionAfter: {
            dragonbornFireDamageAfter: 9,
            dragonbornColdDamageAfter: 9,
            dwarfPoisonDamageAfter: 4,
            dwarfFireDamageAfter: 9,
            dwarfPoisonedSaveAdvantage: true,
            dwarfCharmedSaveAdvantage: false,
            halflingFrightenedAvoidSaveAdvantage: false,
            halflingFrightenedEndSaveAdvantage: false,
            halflingPoisonedSaveAdvantage: false,
            goliathEscapeRollMode: "normal",
            goliathPoisonedEscapeRollMode: "disadvantage",
            lastResult: "dwarvenResilience",
          },
          actionName: "doDwarvenResilience",
          discover: () => ({
            ...initialProjection,
            ...dwarfDamageAndSaves(
              dwarvenResilienceBattle(),
              dwarvenResilienceTargetId,
            ),
            lastResult: "dwarvenResilience",
          }),
        },
      ],
    },
    {
      unitId: speciesHalflingBraveUnitId,
      procedures: [
        {
          projectionAfter: {
            dragonbornFireDamageAfter: 9,
            dragonbornColdDamageAfter: 9,
            dwarfPoisonDamageAfter: 9,
            dwarfFireDamageAfter: 9,
            dwarfPoisonedSaveAdvantage: false,
            dwarfCharmedSaveAdvantage: false,
            halflingFrightenedAvoidSaveAdvantage: true,
            halflingFrightenedEndSaveAdvantage: true,
            halflingPoisonedSaveAdvantage: false,
            goliathEscapeRollMode: "normal",
            goliathPoisonedEscapeRollMode: "disadvantage",
            lastResult: "halflingBrave",
          },
          actionName: "doHalflingBrave",
          discover: () => ({
            ...initialProjection,
            ...halflingSaves(halflingBraveBattle(), halflingBraveTargetId),
            lastResult: "halflingBrave",
          }),
        },
      ],
    },
    {
      unitId: speciesGoliathPowerfulBuildUnitId,
      procedures: [
        {
          projectionAfter: {
            dragonbornFireDamageAfter: 9,
            dragonbornColdDamageAfter: 9,
            dwarfPoisonDamageAfter: 9,
            dwarfFireDamageAfter: 9,
            dwarfPoisonedSaveAdvantage: false,
            dwarfCharmedSaveAdvantage: false,
            halflingFrightenedAvoidSaveAdvantage: false,
            halflingFrightenedEndSaveAdvantage: false,
            halflingPoisonedSaveAdvantage: false,
            goliathEscapeRollMode: "advantage",
            goliathPoisonedEscapeRollMode: "normal",
            lastResult: "goliathPowerfulBuild",
          },
          actionName: "doGoliathPowerfulBuild",
          discover: () => ({
            ...initialProjection,
            ...escapeGrappleRollModes({ selected: true }),
            lastResult: "goliathPowerfulBuild",
          }),
        },
      ],
    },
  ],
});

function dragonbornDamage(state: BattleState, targetId: CombatantId) {
  const target = requireCombatant(state, targetId);
  return {
    dragonbornFireDamageAfter: damageAmountAfterTargetAdjustments(
      state,
      target,
      9,
      "fire",
    ),
    dragonbornColdDamageAfter: damageAmountAfterTargetAdjustments(
      state,
      target,
      9,
      "cold",
    ),
  };
}

function dwarfDamageAndSaves(state: BattleState, targetId: CombatantId) {
  const target = requireCombatant(state, targetId);
  const poisonedSaveTargets = advantageTargetIds(
    savingThrowTargetModifiers(
      state,
      {
        ability: "con",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["poisoned"],
      },
      "everyCombatant",
    ),
  );
  const charmedSaveTargets = advantageTargetIds(
    savingThrowTargetModifiers(
      state,
      {
        ability: "con",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["charmed"],
      },
      "everyCombatant",
    ),
  );
  return {
    dwarfPoisonDamageAfter: damageAmountAfterTargetAdjustments(
      state,
      target,
      9,
      "poison",
    ),
    dwarfFireDamageAfter: damageAmountAfterTargetAdjustments(
      state,
      target,
      9,
      "fire",
    ),
    dwarfPoisonedSaveAdvantage: poisonedSaveTargets.includes(targetId),
    dwarfCharmedSaveAdvantage: charmedSaveTargets.includes(targetId),
  };
}

// Dwarven Resilience and Brave give Advantage (character-origins.md), so another
// roll mode on a save is a fault and not an absent trait.
function advantageTargetIds({
  targetRollModes,
}: SavingThrowTargetModifiers): readonly CombatantId[] {
  return targetRollModes.map(({ targetId, rollMode }) => {
    if (rollMode !== "advantage") {
      throw new Error(`Expected Advantage, got ${rollMode} for ${targetId}.`);
    }
    return targetId;
  });
}

function traitlessBattle(): BattleState {
  const result = startBattle({
    battleId: battleId("species-passive-traitless"),
    combatants: [
      characterCreature({
        combatantId: traitlessTargetId,
        displayName: "Traitless Target",
        initiative: 10,
      }),
      characterCreature({
        combatantId: combatantId("species-passive-traitless-attacker"),
        displayName: "Attacker",
        initiative: 5,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

function halflingBraveBattle(): BattleState {
  const unit = unitLibrary.requireUnit(speciesHalflingBraveUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const result = startBattle({
    battleId: battleId("species-passive-halfling-brave"),
    combatants: [
      characterCreature({
        combatantId: halflingBraveTargetId,
        displayName: "Halfling Target",
        initiative: 10,
        unitFeatures: [characterBattleFeatureInitForTest(unit)],
        characterUnitRefs: [unitRef.success],
      }),
      characterCreature({
        combatantId: combatantId("species-passive-halfling-attacker"),
        displayName: "Attacker",
        initiative: 5,
      }),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success.state;
}

function halflingSaves(state: BattleState, targetId: CombatantId) {
  const frightenedAvoidSaveTargets = advantageTargetIds(
    savingThrowTargetModifiers(
      state,
      {
        ability: "wis",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["frightened"],
      },
      "everyCombatant",
    ),
  );
  const frightenedEndSaveTargets = advantageTargetIds(
    savingThrowTargetModifiers(
      state,
      {
        ability: "con",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["frightened"],
      },
      "everyCombatant",
    ),
  );
  const poisonedSaveTargets = advantageTargetIds(
    savingThrowTargetModifiers(
      state,
      {
        ability: "con",
        against: AGAINST_NONMAGICAL_EFFECT,
        avoidsConditions: ["poisoned"],
      },
      "everyCombatant",
    ),
  );
  return {
    halflingFrightenedAvoidSaveAdvantage:
      frightenedAvoidSaveTargets.includes(targetId),
    halflingFrightenedEndSaveAdvantage:
      frightenedEndSaveTargets.includes(targetId),
    halflingPoisonedSaveAdvantage: poisonedSaveTargets.includes(targetId),
  };
}

/** The creature's escape roll while healthy, and while Poisoned. */
function escapeGrappleRollModes({ selected }: { readonly selected: boolean }) {
  return {
    goliathEscapeRollMode: escapeGrappleRollMode({ selected }),
    goliathPoisonedEscapeRollMode: escapeGrappleRollMode({
      selected,
      poisoned: true,
    }),
  };
}

function escapeGrappleRollMode(input: {
  readonly selected: boolean;
  readonly poisoned?: boolean;
}): ProjectedRollMode {
  const unit = unitLibrary.requireUnit(speciesGoliathPowerfulBuildUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  const actorId = combatantId(
    input.poisoned === true
      ? "species-passive-poisoned-goliath"
      : "species-passive-goliath",
  );
  const grapplerId = combatantId(
    input.poisoned === true
      ? "species-passive-poisoned-grappler"
      : "species-passive-grappler",
  );
  const state = startBattle({
    battleId: battleId(
      input.poisoned === true
        ? "species-passive-poisoned-goliath-grapple"
        : "species-passive-goliath-grapple",
    ),
    combatants: [
      characterCreature({
        combatantId: grapplerId,
        displayName: "Grappler",
        initiative: 12,
      }),
      characterCreature({
        combatantId: actorId,
        displayName: "Goliath Target",
        initiative: 10,
        characterUnitRefs: input.selected ? [unitRef.success] : [],
        unitFeatures: input.selected
          ? [characterBattleFeatureInitForTest(unit)]
          : [],
        conditions: input.poisoned === true ? ["poisoned"] : [],
      }),
    ],
  });
  if (Result.isFailure(state)) {
    throw new Error(battleInitializationIssueMessage(state.failure));
  }
  const grappleSubject = {
    tag: "action",
    actorId: grapplerId,
    action: "grapple",
  } as const;
  const target = requireHole(
    resolveBattleSubject({
      state: state.success.state,
      subject: grappleSubject,
      fills: [],
    }),
    "targetChoice",
  );
  const targetChoice = targetFill(target, actorId);
  const outcome = requireHole(
    resolveBattleSubject({
      state: state.success.state,
      subject: grappleSubject,
      fills: [targetChoice],
    }),
    "grappleOutcome",
  );
  const grappled = requireResolved(
    resolveBattleSubject({
      state: state.success.state,
      subject: grappleSubject,
      fills: [targetChoice, grappleOutcomeFill(outcome, false)],
    }),
  );
  const actorTurn = requireResolved(
    endTurn({ state: grappled.state, actorId: grapplerId }),
  ).state;
  const escape = requireHole(
    resolveBattleSubject({
      state: actorTurn,
      subject: {
        tag: "action",
        actorId,
        action: "escapeGrapple",
        skill: "athletics",
      },
      fills: [],
    }),
    "grappleOutcome",
  );
  if (escape.kind !== "grappleOutcome") {
    throw new Error("Expected Escape Grapple outcome hole.");
  }
  return escape.rollMode ?? "normal";
}
