import {
  distantObjectLightBattle,
  resolveDistantObjectLightSubject,
} from "./sorcerer-metamagic-distant.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.metamagic-cast-range-increase
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3MMETA-15-DISTANT-OBJECT-LIGHT sorcerer_metamagic
// UNIT-IDENTITY-REPLAY: L3MMETA-15-DISTANT-OBJECT-LIGHT sorcerer_metamagic doResolveDistantObjectLight
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.METAMAGIC_DISTANT_CAST_RANGE_INCREASE
// RAW trace:
// - .references/srd-5.2.1/classes.md#Distant Spell: Touch range
//   becomes 30 feet for the selected cast and spends 1 Sorcery Point.
// - .references/srd-5.2.1/spells.md#Light: the object
//   emits Bright Light 20 feet plus Dim Light for 20 more feet.

import {
  characterBattleResourceIsPointPool,
  type CharacterBattlePointPoolResourceState,
} from "./character-battle-resources.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { spellCasterId } from "./unit-profile-admission-catalog.test-support.ts";
import { type BattleState } from "./unit-profile-admission.test-support.ts";

type DistantObjectLightProjection = {
  readonly sorceryPointsRemaining: number;
  readonly lightEmitterCount: number;
  readonly brightRadiusFeet: number;
  readonly dimAdditionalFeet: number;
  readonly lastResult: "init" | "distantObjectLight";
};

defineSelectedIdentityReplayWitness({
  describeLabel: "Sorcerer Distant Spell object-light selected identity replay",
  taskId: "L3MMETA-15-DISTANT-OBJECT-LIGHT",
  initialProjection: distantObjectLightProjection(
    distantObjectLightBattle().state,
    "init",
  ),
  expectedInitialProjection: {
    sorceryPointsRemaining: 2,
    lightEmitterCount: 0,
    brightRadiusFeet: 0,
    dimAdditionalFeet: 0,
    lastResult: "init",
  },
  units: [
    {
      unitId: "sorcerer_metamagic",
      procedures: [
        {
          projectionAfter: {
            sorceryPointsRemaining: 1,
            lightEmitterCount: 1,
            brightRadiusFeet: 20,
            dimAdditionalFeet: 20,
            lastResult: "distantObjectLight",
          },
          actionName: "doResolveDistantObjectLight",
          discover: () =>
            distantObjectLightProjection(
              resolveDistantObjectLight(),
              "distantObjectLight",
            ),
        },
      ],
    },
  ],
});

function resolveDistantObjectLight(): BattleState {
  const resolved = resolveDistantObjectLightSubject();
  return resolved.state;
}

function distantObjectLightProjection(
  state: BattleState,
  lastResult: DistantObjectLightProjection["lastResult"],
): DistantObjectLightProjection {
  const emitter = state.lightEmitters[0];
  const caster = state.combatants.get(spellCasterId);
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
  const sorceryPointsRemaining =
    sorceryPointResource === undefined
      ? 0
      : Number(sorceryPointResource.pointsRemaining);
  return {
    sorceryPointsRemaining,
    lightEmitterCount: state.lightEmitters.length,
    brightRadiusFeet:
      emitter?.emission.kind === "brightAndDim"
        ? Number(emitter.emission.brightRadiusFeet)
        : 0,
    dimAdditionalFeet:
      emitter?.emission.kind === "brightAndDim"
        ? Number(emitter.emission.dimAdditionalFeet)
        : 0,
    lastResult,
  };
}
