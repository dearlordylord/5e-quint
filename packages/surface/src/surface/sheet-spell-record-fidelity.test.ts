import { describe, expect, test } from "vitest";
import { Result } from "effect";
import { decodeUnitRecordSync } from "./schema.ts";
import { traceUnit } from "../interpreter/tracer.ts";
import dominatePerson from "../../content/dominate_person.json";
import raiseDead from "../../content/raise_dead.json";
import revivify from "../../content/revivify.json";
import waterBreathing from "../../content/water_breathing.json";

describe("sheet-facing spell record fidelity", () => {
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
