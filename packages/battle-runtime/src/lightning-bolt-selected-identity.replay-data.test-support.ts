import { expect } from "vitest";
import { battleActSpellPresentation } from "./battle-act-composition.ts";

import {
  lightningBoltUnitId,
  spellCasterId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellHoleInvocation,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { spellSlotInvocationRef } from "./unit-profile-admission.test-support.ts";
import type { SelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";

export const lightningBoltSelectedIdentityReplay = {
  describeLabel: "Lightning Bolt selected identity replay",
  taskId: "B24-LIGHTNING-BOLT-IDENTITY-WITNESS",
  initialProjection: { lastResult: "init" },
  expectedInitialProjection: { lastResult: "init" },
  units: [
    {
      unitId: lightningBoltUnitId,
      procedures: [
        {
          actionName: "doDiscoverLightningBoltSaveGatedDamage",
          projectionAfter: { lastResult: "lightningBoltSaveGatedDamage" },
          discover: () => {
            const spell = spellRecord(lightningBoltUnitId);
            const state = spellBattle({
              preparedSpells: [spell],
              spellSlots: [{ spellLevel: 3, count: 1 }],
            });
            const act = spellAct({
              session: state,
              spellId: lightningBoltUnitId,
              slotLevel: 3,
            });
            expect({
              ...act.subject,
              invocation: battleActSpellPresentation(act)?.invocation,
            }).toMatchObject({
              tag: "actionSpell",
              actorId: spellCasterId,
              invocation: spellSlotInvocationRef(
                lightningBoltUnitId,
                3,
                "saveGatedDamage",
              ),
              mode: { tag: "cast" },
            });
            const savingThrow = requireHole(
              act.initialHoles,
              "savingThrowOutcome",
            );
            expect(savingThrow).toEqual(
              expect.objectContaining({
                label: "Spell self-origin Line Saving Throw outcomes",
                ability: "dex",
                dc: { kind: "fixed", dc: 13 },
              }),
            );
            expect(spellHoleInvocation(state, [savingThrow])).toEqual(
              expect.objectContaining({
                procedure: "saveGatedDamage",
                resource: {
                  tag: "spellSlot",
                  slotPool: "spellcasting",
                  slotLevel: 3,
                },
                ability: "dex",
                targeting: {
                  kind: "selfOriginLine",
                  lengthFeet: 100,
                  widthFeet: 5,
                },
                damage: {
                  expr: { dice: 8, dieSize: 6 },
                  damageType: "lightning",
                },
                successDamage: "half",
                rangeFeet: 0,
                failedSavePostDamageRiders: [],
              }),
            );
            return { lastResult: "lightningBoltSaveGatedDamage" };
          },
        },
      ],
    },
  ],
} satisfies SelectedIdentityReplayWitness<Readonly<Record<string, unknown>>>;
