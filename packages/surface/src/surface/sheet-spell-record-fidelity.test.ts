import { describe, expect, test } from "vitest";
import { Result } from "effect";
import { decodeUnitRecordSync } from "./schema.ts";
import { traceUnit } from "../interpreter/tracer.ts";
import dominatePerson from "../../content/dominate_person.json";
import raiseDead from "../../content/raise_dead.json";
import revivify from "../../content/revivify.json";
import waterBreathing from "../../content/water_breathing.json";

describe("sheet-facing spell record fidelity", () => {
  // The whole mechanics of each record, so that no field drifts unnoticed.
  test("Dominate Person states its SRD header, target, save and repeat", () => {
    // SRD 5.2.1 spells.md:1961-1974.
    expect(decodeUnitRecordSync(dominatePerson)).toHaveProperty("mechanics", {
      family: "activation",
      level: 5,
      school: "enchantment",
      castingTime: { kind: "action" },
      range: { kind: "point", feet: 60 },
      components: { v: true, s: true, m: false },
      duration: expect.objectContaining({ kind: "concentration" }),
      phases: [
        {
          kind: "save_gate",
          attachment: {
            kind: "hole",
            holeId: "dominate_person_target",
            label: "target",
            value: {
              kind: "target",
              selection: {
                mode: "one",
                targetKinds: ["creature"],
                typeFilter: ["humanoid"],
                visibility: "caster_can_see",
              },
            },
          },
          ability: "wis",
          dc: { kind: "caster_spell_save_dc" },
          onFail: { kind: "apply_condition", condition: "charmed" },
          onSuccess: { kind: "none" },
          repeatSaves: [
            {
              cadence: "on_target_takes_damage",
              onSuccess: "ends_on_target",
            },
          ],
        },
      ],
    });
  });

  test("Raise Dead states its SRD header, target and returning state", () => {
    // SRD 5.2.1 spells.md:4473-4484; the state kept is the Dead glossary's.
    expect(decodeUnitRecordSync(raiseDead)).toHaveProperty("mechanics", {
      family: "activation",
      level: 5,
      school: "necromancy",
      castingTime: { kind: "hours", amount: 1, ritual: false },
      range: { kind: "touch" },
      components: {
        v: true,
        s: true,
        m: "a diamond worth 500+ GP, which the spell consumes",
        materialCostGp: 500,
        materialConsumed: true,
      },
      duration: { kind: "instantaneous" },
      phases: [
        {
          kind: "direct",
          attachment: {
            kind: "hole",
            holeId: "raise_dead_target",
            label: "dead creature",
            value: {
              kind: "target",
              selection: {
                mode: "one",
                targetKinds: ["creature"],
                stateFilter: ["dead"],
              },
            },
          },
          effects: [
            {
              kind: "revive_dead_creature",
              deathWindow: { unit: "day", amount: 10 },
              hitPoints: 1,
              spiritConsent: "can_refuse",
              excludedCreatureTypes: ["undead"],
              missingBodyParts: "not_restored",
              returningOngoingEffects: {
                conditions: "preserve_if_duration_ongoing",
                magicalContagions: "preserve_if_duration_ongoing",
                curses: "preserve_if_duration_ongoing",
                exhaustion: { kind: "reduce_by", amount: 1 },
                attunement: "ends",
              },
            },
          ],
        },
      ],
    });
  });

  test("Water Breathing states its SRD header and effect", () => {
    // SRD 5.2.1 spells.md:5886-5893.
    expect(decodeUnitRecordSync(waterBreathing)).toHaveProperty("mechanics", {
      family: "activation",
      level: 3,
      school: "transmutation",
      castingTime: { kind: "action", ritual: true },
      range: { kind: "point", feet: 30 },
      components: { v: true, s: true, m: "a short reed" },
      duration: { kind: "timed", value: { unit: "hour", amount: 24 } },
      phases: [
        {
          kind: "direct",
          attachment: expect.objectContaining({
            kind: "hole",
            holeId: "water_breathing_targets",
            label: "targets",
          }),
          effects: [{ kind: "water_breathing" }],
        },
      ],
    });
  });

  test("Dominate Person carries each longer concentration tier", () => {
    // SRD 5.2.1 spells.md:1974: 6=10 min, 7=1 hour, 8+=8 hours.
    expect(decodeUnitRecordSync(dominatePerson)).toMatchObject({
      mechanics: {
        duration: {
          kind: "concentration",
          upTo: {
            unit: "minute",
            amount: 1,
            upcastTiers: [
              { atSlot: 6, amount: 10 },
              { atSlot: 7, amount: 60 },
              { atSlot: 8, amount: 480 },
            ],
          },
        },
      },
    });
  });

  test("Raise Dead excludes former Undead, while only Revivify excludes old age", () => {
    // SRD 5.2.1 spells.md:4480 and :4672 distinguish these restrictions.
    const raised = decodeUnitRecordSync(raiseDead);
    expect(raised).toMatchObject({
      mechanics: {
        phases: [
          {
            effects: [
              {
                kind: "revive_dead_creature",
                deathWindow: { unit: "day", amount: 10 },
                hitPoints: 1,
                excludedCreatureTypes: ["undead"],
              },
            ],
          },
        ],
      },
    });
    expect(JSON.stringify(raised)).not.toContain("excludedDeathCauses");
    const raisedTrace = traceUnit(raised);
    expect(Result.isSuccess(raisedTrace)).toBe(true);
    if (Result.isSuccess(raisedTrace)) {
      const revival = raisedTrace.success.nodes.find(
        (node) => node.atomKind === "revive_dead_creature",
      );
      expect(revival?.label).toContain("excludes creature types: undead");
      expect(revival?.label).not.toContain("old_age");
    }
    expect(decodeUnitRecordSync(revivify)).toMatchObject({
      mechanics: {
        phases: [{ effects: [{ excludedDeathCauses: ["old_age"] }] }],
      },
    });
    const revivifyTrace = traceUnit(decodeUnitRecordSync(revivify));
    expect(Result.isSuccess(revivifyTrace)).toBe(true);
    if (Result.isSuccess(revivifyTrace)) {
      const revival = revivifyTrace.success.nodes.find(
        (node) => node.atomKind === "revive_dead_creature",
      );
      expect(revival?.label).toContain("excludes death causes: old_age");
      expect(revival?.label).not.toContain("undead");
    }
  });

  test("Water Breathing chooses up to ten willing creatures", () => {
    // SRD 5.2.1 spells.md:5893.
    expect(decodeUnitRecordSync(waterBreathing)).toMatchObject({
      mechanics: {
        phases: [
          {
            attachment: {
              value: {
                kind: "target",
                selection: {
                  mode: "choose_up_to",
                  count: 10,
                  targetKinds: ["creature"],
                  disposition: "willing",
                },
              },
            },
          },
        ],
      },
    });
  });
});
