import {
  extendedCreatureSizeBattle,
  resolveExtendedCreatureSizeIncreaseSubject,
} from "./sorcerer-metamagic-extended.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-cast-duration-and-concentration
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MMETA-16-EXTENDED-CAST-DURATION-CONCENTRATION-SLICE sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3MMETA-16-EXTENDED-CAST-DURATION-CONCENTRATION-SLICE sorcerer_metamagic doResolveExtendedCreatureSizeIncrease
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION
// RAW trace:
// - .references/srd-5.2.1/classes.md#Extended Spell: a spell with
//   duration at least 1 minute doubles its duration to a 24-hour maximum and,
//   when it requires Concentration, grants Advantage on maintenance saves.
// - .references/srd-5.2.1/spells.md#Enlarge/Reduce:
//   Concentration up to 1 minute and a creature size-change effect.

import { concentrationSavingThrowHole } from "./battle-reducer/damage-apply.ts";
import {
  characterBattleResourceIsPointPool,
  type CharacterBattlePointPoolResourceState,
} from "./character-battle-resources.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import { type BattleState } from "./unit-profile-admission.test-support.ts";

type ExtendedCreatureSizeProjection = {
  readonly sorceryPointsRemaining: number;
  readonly durationTicks: number;
  readonly concentrationSavingThrowMode: "normal" | "advantage";
  readonly lastResult: "init" | "extendedCreatureSizeIncrease";
};

defineSelectedIdentityReplayWitness({
  describeLabel:
    "Sorcerer Extended Spell creature-size selected identity replay",
  taskId: "L3MMETA-16-EXTENDED-CAST-DURATION-CONCENTRATION-SLICE",
  initialProjection: extendedCreatureSizeProjection(
    extendedCreatureSizeBattle().state,
    "init",
  ),
  expectedInitialProjection: {
    sorceryPointsRemaining: 2,
    durationTicks: 0,
    concentrationSavingThrowMode: "normal",
    lastResult: "init",
  },
  units: [
    {
      unitId: "sorcerer_metamagic",
      procedures: [
        {
          projectionAfter: {
            sorceryPointsRemaining: 1,
            durationTicks: 20,
            concentrationSavingThrowMode: "advantage",
            lastResult: "extendedCreatureSizeIncrease",
          },
          actionName: "doResolveExtendedCreatureSizeIncrease",
          discover: () =>
            extendedCreatureSizeProjection(
              resolveExtendedCreatureSizeIncrease(),
              "extendedCreatureSizeIncrease",
            ),
        },
      ],
    },
  ],
});

function resolveExtendedCreatureSizeIncrease(): BattleState {
  return resolveExtendedCreatureSizeIncreaseSubject().state;
}

function extendedCreatureSizeProjection(
  state: BattleState,
  lastResult: ExtendedCreatureSizeProjection["lastResult"],
): ExtendedCreatureSizeProjection {
  const caster = state.combatants.get(spellCasterId);
  const sizeChangeEffect = caster?.activeEffects.find(
    (effect) => effect.kind === "spellCreatureSizeChange",
  );
  const sorceryPointResourceRef =
    caster?.origin.kind === "character"
      ? caster.origin.metamagic?.sorceryPointResourcePoolRef
      : undefined;
  const sorceryPointResource =
    caster?.origin.kind === "character"
      ? caster.origin.resources.find(
          (candidate): candidate is CharacterBattlePointPoolResourceState =>
            candidate.resourcePoolRef === sorceryPointResourceRef &&
            characterBattleResourceIsPointPool(candidate),
        )
      : undefined;
  const durationTicks =
    sizeChangeEffect?.expiresAt.kind === "concentration"
      ? Number(sizeChangeEffect.expiresAt.durationTicks)
      : 0;
  const concentrationSavingThrowMode =
    caster !== undefined &&
    concentrationSavingThrowHole(state, caster, 4)?.rollMode === "advantage"
      ? "advantage"
      : "normal";
  return {
    sorceryPointsRemaining:
      sorceryPointResource === undefined
        ? 0
        : Number(sorceryPointResource.pointsRemaining),
    durationTicks,
    concentrationSavingThrowMode,
    lastResult,
  };
}
