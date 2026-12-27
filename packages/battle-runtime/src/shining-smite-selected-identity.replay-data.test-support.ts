import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { expect } from "vitest";
import {
  attackDamageSpellUseFill,
  attackDamageSpellUseHoles,
  characterSpellInvocationRefForProcedureRefForTest,
} from "./battle-runtime.test-support.ts";

import {
  shiningSmiteUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  requireHole,
  requireResultHole,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  elapsedTimeTicks,
  movementFeet,
  resolveBattleSubject,
  snapshotBattle,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import type { SelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";

export const shiningSmiteSelectedIdentityReplay = {
  describeLabel: "Shining Smite selected identity replay",
  taskId: "B25-SHINING-SMITE-IDENTITY-WITNESS",
  initialProjection: { lastResult: "init" },
  expectedInitialProjection: { lastResult: "init" },
  units: [
    {
      unitId: shiningSmiteUnitId,
      procedures: [
        {
          actionName: "doDiscoverShiningSmiteAfterHitDamageIllumination",
          projectionAfter: {
            lastResult: "shiningSmiteAfterHitDamageIllumination",
          },
          discover: () => {
            const spell = spellRecord(shiningSmiteUnitId);
            const state = spellBattle({
              preparedSpells: [spell],
              spellSlots: [{ spellLevel: 3, count: 1 }],
              attack: zeroAbilityWeaponAttack("weapon_longsword"),
              targetHp: 30,
              targetMaxHp: 30,
            });
            const subject = weaponAttackSubject(state, "Longsword");
            const target = requireResultHole(
              resolveBattleSubject({ state: state.state, subject, fills: [] }),
              "targetChoice",
            );
            const targetFill = attackTargetFill(
              target,
              spellCasterId,
              spellTargetId,
            );
            const roll = requireResultHole(
              resolveBattleSubject({
                state: state.state,
                subject,
                fills: [targetFill],
              }),
              "attackRoll",
            );
            const rollFill = attackRollFill(roll, {
              total: 15,
              naturalD20: 10,
            });
            const afterHit = resolveBattleSubject({
              state: state.state,
              subject,
              fills: [targetFill, rollFill],
            });
            const offer = attackDamageSpellUseHoles(afterHit).find(
              (candidate) =>
                characterSpellInvocationRefForProcedureRefForTest(
                  state,
                  candidate.actorId,
                  candidate.useRef,
                ).spellId === shiningSmiteUnitId,
            );
            if (offer === undefined) {
              throw new Error(
                "Expected selected Shining Smite offered at the hit's damage.",
              );
            }
            const selectedProcedureRef = offer.useRef;
            expect(
              characterSpellInvocationRefForProcedureRefForTest(
                state,
                offer.actorId,
                selectedProcedureRef,
              ),
            ).toEqual(
              spellSlotInvocationRef(
                shiningSmiteUnitId,
                3,
                "afterHitDamageAndIllumination",
              ),
            );

            const shiningFills = [
              targetFill,
              rollFill,
              attackDamageSpellUseFill(afterHit),
            ];
            const afterShining = resolveBattleSubject({
              state: state.state,
              subject,
              fills: shiningFills,
            });
            if (afterShining.tag !== "needsHoles") {
              throw new Error(
                "Expected Shining Smite to request attack damage.",
              );
            }
            const damage = requireHole(
              battleResolutionHolesForTest(afterShining),
              "rolledDice",
            );
            expect(damage).toEqual(
              expect.objectContaining({
                spellWeaponDamageRiders: [
                  expect.objectContaining({
                    sourceProcedureRef: selectedProcedureRef,
                    damage: {
                      expr: { dice: 3, dieSize: 6 },
                      damageType: "radiant",
                    },
                  }),
                ],
              }),
            );
            const afterWeaponDamage = resolveBattleSubject({
              state: state.state,
              subject,
              fills: [
                ...shiningFills,
                damageRollFillWithGroups(damage, [[4], [1, 2, 3]]),
              ],
            });
            if (afterWeaponDamage.tag !== "resolved") {
              throw new Error("Expected Shining Smite host attack to resolve.");
            }
            expect(
              snapshotBattle(afterWeaponDamage.state).lightEmitters,
            ).toEqual([
              {
                kind: "spellLightEmitter",
                sourceProcedureRef: selectedProcedureRef,
                sourceCombatantId: spellCasterId,
                attachment: { kind: "combatant", combatantId: spellTargetId },
                emission: {
                  kind: "bright",
                  radiusFeet: movementFeet(5),
                },
                opaqueCoverInteraction: { kind: "doesNotBlockEmission" },
                expiresAt: {
                  kind: "concentration",
                  combatantId: spellCasterId,
                  durationTicks: elapsedTimeTicks(10),
                },
              },
            ]);
            return {
              lastResult: "shiningSmiteAfterHitDamageIllumination",
            };
          },
        },
      ],
    },
  ],
} satisfies SelectedIdentityReplayWitness<Readonly<Record<string, unknown>>>;
