// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3CF-03-PALADIN-SACRED-WEAPON-ACTIVATION paladin_sacred_weapon
// UNIT-IDENTITY-REPLAY: L3CF-03-PALADIN-SACRED-WEAPON-ACTIVATION paladin_sacred_weapon doActivateSacredWeapon doRejectSacredWeaponNoResource doRejectSacredWeaponRangedWeapon doRecastSacredWeapon
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3CF-04-PALADIN-SACRED-WEAPON-ATTACK-DAMAGE-LIGHT paladin_sacred_weapon
// UNIT-IDENTITY-REPLAY: L3CF-04-PALADIN-SACRED-WEAPON-ATTACK-DAMAGE-LIGHT paladin_sacred_weapon doProjectSacredWeaponAttackDamageAndLight doDismissSacredWeapon doEndSacredWeaponWhenNotCarryingWeapon
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.paladin-sacred-weapon
import { normalizeEarlyEndedOngoingFeatures } from "./battle-reducer/creature-state.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";
import { paladinSacredWeaponUnitId } from "./unit-profile-admission-catalog.test-support.ts";
import {
  requireSacredWeaponAct,
  resolveSacredWeapon,
  sacredWeaponBattle,
  sacredWeaponDismissAct,
  sacredWeaponProjection,
  withFreshAttackAction,
  withMainWeaponItemId,
} from "./paladin-sacred-weapon-activation.test-support.ts";

defineSelectedIdentityReplayWitness({
  describeLabel: "Paladin Sacred Weapon selected identity replay",
  taskId: "L3CF-03-PALADIN-SACRED-WEAPON-ACTIVATION",
  initialProjection: {
    activationOffered: false,
    channelDivinityUsesRemaining: 2,
    boundWeaponItemId: "none",
    activeEffectCount: 0,
    rejected: false,
    lastResult: "init",
  },
  expectedInitialProjection: {
    activationOffered: false,
    channelDivinityUsesRemaining: 2,
    boundWeaponItemId: "none",
    activeEffectCount: 0,
    rejected: false,
    lastResult: "init",
  },
  units: [
    {
      unitId: paladinSacredWeaponUnitId,
      procedures: [
        {
          projectionAfter: {
            activationOffered: false,
            channelDivinityUsesRemaining: 1,
            boundWeaponItemId: "main:weapon_longsword",
            activeEffectCount: 1,
            rejected: false,
            lastResult: "activated",
          },
          actionName: "doActivateSacredWeapon",
          discover: () => {
            const state = sacredWeaponBattle({});
            return sacredWeaponProjection(
              resolveSacredWeapon(state, requireSacredWeaponAct(state)),
              "activated",
            );
          },
        },
        {
          projectionAfter: {
            activationOffered: false,
            channelDivinityUsesRemaining: 0,
            boundWeaponItemId: "none",
            activeEffectCount: 0,
            rejected: true,
            lastResult: "noResource",
          },
          actionName: "doRejectSacredWeaponNoResource",
          discover: () =>
            sacredWeaponProjection(
              sacredWeaponBattle({ channelDivinityUsesRemaining: 0 }),
              "noResource",
            ),
        },
        {
          projectionAfter: {
            activationOffered: false,
            channelDivinityUsesRemaining: 2,
            boundWeaponItemId: "none",
            activeEffectCount: 0,
            rejected: true,
            lastResult: "rangedWeapon",
          },
          actionName: "doRejectSacredWeaponRangedWeapon",
          discover: () =>
            sacredWeaponProjection(
              sacredWeaponBattle({
                weaponUnitId: "weapon_shortbow",
                weaponAdmission: "syntheticMastery",
              }),
              "rangedWeapon",
            ),
        },
        {
          projectionAfter: {
            activationOffered: false,
            channelDivinityUsesRemaining: 0,
            boundWeaponItemId: "second:weapon_longsword",
            activeEffectCount: 1,
            rejected: false,
            lastResult: "recast",
          },
          actionName: "doRecastSacredWeapon",
          discover: () => {
            const state = sacredWeaponBattle({});
            const first = resolveSacredWeapon(
              state,
              requireSacredWeaponAct(state),
            );
            const secondReady = withFreshAttackAction(
              withMainWeaponItemId(first, "second:weapon_longsword"),
              state,
            );
            return sacredWeaponProjection(
              resolveSacredWeapon(
                secondReady,
                requireSacredWeaponAct(secondReady),
              ),
              "recast",
            );
          },
        },
        {
          projectionAfter: {
            activationOffered: false,
            channelDivinityUsesRemaining: 1,
            boundWeaponItemId: "main:weapon_longsword",
            activeEffectCount: 1,
            rejected: false,
            lastResult: "attackEffects",
          },
          actionName: "doProjectSacredWeaponAttackDamageAndLight",
          discover: () => {
            const state = sacredWeaponBattle({});
            return sacredWeaponProjection(
              resolveSacredWeapon(state, requireSacredWeaponAct(state)),
              "attackEffects",
            );
          },
        },
        {
          projectionAfter: {
            activationOffered: false,
            channelDivinityUsesRemaining: 1,
            boundWeaponItemId: "none",
            activeEffectCount: 0,
            rejected: false,
            lastResult: "dismissed",
          },
          actionName: "doDismissSacredWeapon",
          discover: () => {
            const state = sacredWeaponBattle({});
            const activated = resolveSacredWeapon(
              state,
              requireSacredWeaponAct(state),
            );
            const dismiss = sacredWeaponDismissAct(activated);
            if (dismiss === undefined) {
              throw new Error("Expected Sacred Weapon dismissal act.");
            }
            const dismissed = resolveBattleSubject({
              state: activated,
              subject: dismiss.subject,
              fills: [],
            });
            if (dismissed.tag !== "resolved") {
              throw new Error("Expected Sacred Weapon dismissal to resolve.");
            }
            return sacredWeaponProjection(dismissed.state, "dismissed");
          },
        },
        {
          projectionAfter: {
            activationOffered: false,
            channelDivinityUsesRemaining: 1,
            boundWeaponItemId: "none",
            activeEffectCount: 0,
            rejected: false,
            lastResult: "notCarryingWeapon",
          },
          actionName: "doEndSacredWeaponWhenNotCarryingWeapon",
          discover: () => {
            const state = sacredWeaponBattle({});
            const activated = resolveSacredWeapon(
              state,
              requireSacredWeaponAct(state),
            );
            return sacredWeaponProjection(
              normalizeEarlyEndedOngoingFeatures(
                withMainWeaponItemId(activated, "dropped:weapon_longsword"),
              ),
              "notCarryingWeapon",
            );
          },
        },
      ],
    },
  ],
});
