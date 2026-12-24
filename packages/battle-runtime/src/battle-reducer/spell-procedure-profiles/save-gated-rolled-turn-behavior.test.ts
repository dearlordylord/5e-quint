import { spellSlotLevel, type SpellSlotLevel } from "@dnd/shared/types";
import type { SpellMechanics } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import { battleSpellExecutionSourceFromAdmission } from "../../battle-state-execution.ts";
import { spellProcedureExecution } from "../../character-execution-admission.ts";
import { spellCasterId } from "../../unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "../../unit-profile-admission-spell-battle.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
  spellRecord,
} from "../../unit-profile-admission-spell-record.test-support.ts";
import { spellAdmissionContextFor } from "./admission-context.ts";
import { registeredSpellProcedureDeclarations } from "./registry.ts";
import { saveGatedRolledTurnBehaviorProfile } from "./save-gated-rolled-turn-behavior.ts";

const confusion = spellAdmissionSource(spellRecord("confusion"));

type ActivationMechanics = Extract<
  SpellMechanics,
  { readonly family: "activation" }
>;
type SaveGate = Extract<
  ActivationMechanics["phases"][number],
  { readonly kind: "save_gate" }
>;

describe("a spell that has its targets roll for their turns", () => {
  test("is admitted from Confusion's record", () => {
    const { admitted } = supported();

    expect(admitted.facts).toMatchObject({
      radius: { base: 10, perLevel: 5, startingAtLevel: 4 },
      rangeFeet: 90,
      durationTicks: 10,
      turnBehavior: {
        roll: { dice: 1, dieSize: 10 },
        behaviors: [
          {
            fromRoll: 1,
            kind: "moveInRolledDirection",
            direction: {
              roll: { dice: 1, dieSize: 4 },
              directions: ["north", "east", "south", "west"],
            },
          },
          { fromRoll: 2, kind: "noMovementOrAction" },
          { fromRoll: 7, kind: "oneMeleeAttackAgainstRandomCreature" },
          { fromRoll: 9, kind: "creatureChooses" },
        ],
      },
    });
    expect(admitted.evidence.unowned).toEqual([]);
  });

  test("has a radius that grows by 5 feet for each slot level above 4", () => {
    expect(
      ([4, 5, 9] as const)
        .map((level) => invocation(spellSlotLevel(level)))
        .map(({ targeting }) => targeting),
    ).toEqual([
      { kind: "pointOriginSphere", radiusFeet: 10 },
      { kind: "pointOriginSphere", radiusFeet: 15 },
      { kind: "pointOriginSphere", radiusFeet: 35 },
    ]);
  });

  test("is claimed by this procedure alone, which claims no other save spell", () => {
    expect(
      Object.values(registeredSpellProcedureDeclarations())
        .filter(
          ({ admission }) =>
            admission.kind === "authored" &&
            admission.admitMechanics(confusion).tag !== "notRepresented",
        )
        .map(({ procedure }) => procedure),
    ).toEqual(["saveGatedRolledTurnBehavior"]);
    expect(
      ["slow", "hypnotic_pattern", "command", "fireball"].map(
        (spellId) =>
          admit(spellAdmissionSource(spellRecord(spellId)).mechanics).tag,
      ),
    ).toEqual(Array(4).fill("notRepresented"));
  });

  test.each<[string, ActivationMechanics, readonly string[]]>([
    ["level", { ...mechanics(), level: 5 }, ["level"]],
    ["school", { ...mechanics(), school: "illusion" }, ["school"]],
    [
      "casting time",
      { ...mechanics(), castingTime: { kind: "bonus_action" } },
      ["castingTime"],
    ],
    [
      "components",
      { ...mechanics(), components: { v: true, s: true, m: false } },
      ["components"],
    ],
    ["range", { ...mechanics(), range: { kind: "self" } }, ["range"]],
    [
      "duration",
      { ...mechanics(), duration: { kind: "instantaneous" } },
      ["duration"],
    ],
    [
      "second phase",
      { ...mechanics(), phases: [saveGate(), saveGate()] },
      ["phases"],
    ],
    ["save", withGate({ ability: "con" }), ["saveGate"]],
    ["area", withGate({ attachment: fixedSphere() }), ["attachment"]],
    [
      "failed save without the action limits",
      withGate({ onFail: turnBehaviorEffect() }),
      ["failedSaveEffects"],
    ],
    [
      "lack of a repeat save",
      withGate({ repeatSaves: undefined }),
      ["repeatSave"],
    ],
  ])("reports another %s", (_, changed, failedFacts) => {
    const result = admit(changed);

    expect(
      result.tag === "unsupported" &&
        result.issues.map(({ failedFact }) => failedFact),
    ).toEqual(failedFacts);
  });

  test("runs only the turns its table describes", () => {
    const execution = spellProcedureExecution(invocation(spellSlotLevel(4)));
    const isExecution = Schema.is(
      saveGatedRolledTurnBehaviorProfile.executionSchema,
    );
    const { turnBehavior } = execution;
    const [first, second, third, fourth] = turnBehavior.behaviors;

    expect(isExecution(execution)).toBe(true);
    for (const changed of [
      { ...turnBehavior, roll: { dice: 1, dieSize: 8 } },
      { ...turnBehavior, behaviors: [first, second, third] },
      { ...turnBehavior, behaviors: [second, first, third, fourth] },
    ]) {
      expect(isExecution({ ...execution, turnBehavior: changed })).toBe(false);
    }
  });
});

function admit(spellMechanics: SpellMechanics) {
  return saveGatedRolledTurnBehaviorProfile.admitMechanics({
    mechanics: spellMechanics,
    spellDefinitionRuleFacts: confusion.spellDefinitionRuleFacts,
  });
}

function supported() {
  const result = admit(confusion.mechanics);
  if (result.tag !== "supported") {
    throw new Error("Expected Confusion to be supported.");
  }
  return result;
}

function invocation(level: SpellSlotLevel) {
  const { state } = spellBattle({ preparedSpells: [] });
  const caster = state.combatants.get(spellCasterId);
  const context =
    caster === undefined ? null : spellAdmissionContextFor(caster, state);
  if (context === null) throw new Error("Expected a spellcaster.");
  const [admitted] = supported().admitted.admit(
    battleSpellExecutionSourceFromAdmission(confusion),
    {
      ...context,
      castingSource: confusion.castingSource,
      spellCastOptions: [
        {
          spellLevel: level,
          payment: { tag: "slot", slotPool: "spellcasting" },
        },
      ],
    },
  );
  if (admitted === undefined) throw new Error("Expected an invocation.");
  return admitted;
}

function mechanics(
  spellMechanics: SpellMechanics = confusion.mechanics,
): ActivationMechanics {
  if (spellMechanics.family !== "activation") {
    throw new Error("Expected an activation.");
  }
  return spellMechanics;
}

function saveGate(spellMechanics?: SpellMechanics): SaveGate {
  const [phase] = mechanics(spellMechanics).phases;
  if (phase?.kind !== "save_gate") throw new Error("Expected a save gate.");
  return phase;
}

function turnBehaviorEffect(): SaveGate["onFail"] {
  const { onFail } = saveGate();
  const effect =
    onFail.kind === "composite"
      ? onFail.effects.find(({ kind }) => kind === "roll_turn_behavior")
      : undefined;
  if (effect === undefined) throw new Error("Expected the turn's roll.");
  return effect;
}

/** Fireball's Sphere, which keeps its radius whatever the slot. */
function fixedSphere(): SaveGate["attachment"] {
  return saveGate(spellAdmissionSource(spellRecord("fireball")).mechanics)
    .attachment;
}

/** Confusion with some of its save gate changed, read as a record is. */
function withGate(changes: {
  readonly [Field in keyof SaveGate]?: SaveGate[Field] | undefined;
}): ActivationMechanics {
  const gate = Object.fromEntries(
    Object.entries({ ...saveGate(), ...changes }).filter(
      ([, value]) => value !== undefined,
    ),
  );
  const record = decodeSpellRecordForTest({
    ...spellRecord("confusion"),
    mechanics: { ...mechanics(), phases: [gate] },
  });
  return mechanics(record.mechanics);
}
