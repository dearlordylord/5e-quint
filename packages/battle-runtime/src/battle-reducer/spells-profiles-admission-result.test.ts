import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { unitId } from "@dnd/shared/game-facts";
import { spellMechanicsHeaderPath } from "@dnd/surface/surface/spell-mechanics-path";
import type { SpellRecord } from "@dnd/surface/surface/types";

import { spellBattleSupport } from "../consumer-protocol.ts";
import { wizardSpellcasting } from "../battle-runtime.test-support.ts";
import { classSpellcastingSource } from "../character-battle-resource-execution.ts";
import { battleId, combatantId } from "../identity.ts";
import { characterCreature } from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellCasterId } from "../unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "../unit-profile-admission-spell-battle.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "../unit-profile-admission-spell-record.test-support.ts";
import {
  addBattleRuntimeCombatant,
  battleInitializationIssueLeaves,
} from "./api-lifecycle.ts";
import { startBattle } from "../battle-start.ts";
import { admittedSpellActs } from "./spells-profiles.ts";

const rejectedSpellCasterId = combatantId("bad-caster");

function malformedRestorationSpells() {
  return ["cure_wounds", "healing_word"].map((spellId) => {
    const spell = spellRecord(spellId);
    return decodeSpellRecordForTest({
      ...spell,
      mechanics: { ...spell.mechanics, school: "evocation" },
    });
  });
}

function expectRestorationProcedureIssues(
  result:
    | ReturnType<typeof startBattle>
    | ReturnType<typeof addBattleRuntimeCombatant>,
) {
  expect(Result.isFailure(result)).toBe(true);
  if (Result.isSuccess(result)) return;

  expect(
    battleInitializationIssueLeaves(result.failure).map((leaf) => {
      if (leaf.tag !== "battleAdmissionInitIssue") {
        throw new Error("Expected a battle-admission initialization issue.");
      }
      const { tag: _tag, ownerPath: _ownerPath, ...facts } = leaf;
      return facts;
    }),
  ).toEqual([
    {
      kind: "characterSpellProcedureInvalid",
      combatantId: rejectedSpellCasterId,
      issueIndex: 0,
      cause: {
        tag: "spellProcedureAdmissionIssue",
        procedure: "directHitPointRestoration",
        failedFact: "school",
        mechanicsPath: spellMechanicsHeaderPath("school"),
        message:
          "Unsupported directHitPointRestoration mechanics fact: school.",
      },
    },
    {
      kind: "characterSpellProcedureInvalid",
      combatantId: rejectedSpellCasterId,
      issueIndex: 1,
      cause: {
        tag: "spellProcedureAdmissionIssue",
        procedure: "directHitPointRestoration",
        failedFact: "school",
        mechanicsPath: spellMechanicsHeaderPath("school"),
        message:
          "Unsupported directHitPointRestoration mechanics fact: school.",
      },
    },
  ]);
}

const withFirstPhase =
  (change: object) =>
  ({ mechanics }: SpellRecord) => {
    if (mechanics.family !== "activation") {
      throw new Error("Expected an activation spell.");
    }
    const [first, ...rest] = mechanics.phases;
    return { ...mechanics, phases: [{ ...first, ...change }, ...rest] };
  };

function withoutSaves({ mechanics }: SpellRecord) {
  if (mechanics.family !== "ongoing_effect") {
    throw new Error("Expected an ongoing spell.");
  }
  const { initialPhase: _initialPhase, ...rest } = mechanics;
  return {
    ...rest,
    operations: rest.operations.filter(
      ({ effect }) => effect.kind !== "save_gate",
    ),
  };
}

describe("character spell procedure admission result", () => {
  // Each has one thing in common with a spell that no procedure runs, and is
  // still a malformed record of its own spell.
  test.each([
    {
      spellId: "longstrider",
      fault: "no effect, like Telepathic Bond",
      mechanics: withFirstPhase({ effects: [{ kind: "none" }] }),
      procedure: "scalarBuff",
    },
    {
      spellId: "fireball",
      fault: "a minute of casting, like Contact Other Plane",
      mechanics: ({ mechanics }: SpellRecord) => ({
        ...mechanics,
        castingTime: { kind: "minutes", amount: 1, ritual: true },
      }),
      procedure: "saveGatedDamage",
    },
    {
      spellId: "fireball",
      fault: "a save of the caster's own, like Contact Other Plane",
      mechanics: withFirstPhase({ attachment: { kind: "self" } }),
      procedure: "saveGatedDamage",
    },
    {
      spellId: "fireball",
      fault: "a fixed DC, like Contact Other Plane",
      mechanics: withFirstPhase({ dc: { kind: "fixed", dc: 15 } }),
      procedure: "saveGatedDamage",
    },
    {
      spellId: "cure_wounds",
      fault: "a condition it ends, like Greater Restoration",
      mechanics: withFirstPhase({
        effects: [
          {
            kind: "remove_condition",
            condition: { kind: "choose", from: ["charmed", "petrified"] },
          },
        ],
      }),
      procedure: "directHitPointRestoration",
    },
    {
      spellId: "charm_person",
      fault: "one target of any type, like Charm Monster",
      mechanics: withFirstPhase({
        attachment: {
          kind: "hole",
          holeId: "charm_person_target",
          value: {
            kind: "target",
            selection: { mode: "one", targetKinds: ["creature"] },
          },
        },
      }),
      procedure: "saveGatedCondition",
    },
    {
      spellId: "cloudkill",
      fault: "no saving throw, like Silence",
      mechanics: withoutSaves,
      procedure: "persistentAreaSaveDamage",
    },
    {
      spellId: "flaming_sphere",
      fault: "no saving throw, like Daylight",
      mechanics: withoutSaves,
      procedure: "persistentAreaSaveDamage",
    },
  ])(
    "refuses a malformed $spellId with $fault",
    ({ spellId, mechanics, procedure }) => {
      const spell = spellRecord(spellId);
      const malformed = decodeSpellRecordForTest({
        ...spell,
        mechanics: mechanics(spell),
      });
      expect(spellBattleSupport(malformed.mechanics)).toMatchObject({
        tag: "rejected",
        issues: expect.arrayContaining([
          expect.objectContaining({ procedure }),
        ]),
      });
    },
  );

  test.each([
    {
      spellId: "cure_wounds",
      className: "cleric",
      support: { tag: "admitted" },
      invocationCount: 1,
    },
    {
      spellId: "suggestion",
      className: "wizard",
      support: { tag: "admitted" },
      invocationCount: 0,
    },
    // All but Identify look like a spell that runs: Fireball, Dominate Beast,
    // Cure Wounds, Longstrider, Cloudkill or Flaming Sphere. None of them is a
    // malformed one.
    ...(
      [
        ["identify", "wizard"],
        ["contact_other_plane", "wizard"],
        ["dominate_person", "wizard"],
        ["geas", "wizard"],
        ["greater_restoration", "cleric"],
        ["telepathic_bond", "wizard"],
        ["silence", "cleric"],
        ["daylight", "cleric"],
        ["remove_curse", "cleric"],
      ] as const
    ).map(([spellId, className]) => ({
      spellId,
      className,
      support: {
        tag: "notBattleOwned",
        reason: { kind: "noMatchingBattleProcedure" },
      },
      invocationCount: 0,
    })),
  ] as const)(
    "preflight predicts Battle spell availability: $spellId",
    ({ spellId, className, support, invocationCount }) => {
      const spell = spellRecord(spellId);
      expect(spellBattleSupport(spell.mechanics)).toEqual(support);
      const session = spellBattle({
        preparedSpells: [spell],
        casterClassLevels: [{ className, level: 1 }],
      });
      const actor = session.state.combatants.get(spellCasterId);
      const spellcasting =
        session.context.characters.get(
          spellCasterId,
        )?.spellcastingPresentationSource;
      if (actor === undefined || spellcasting === undefined) {
        throw new Error(
          "Expected admitted test spellcaster and presentation source.",
        );
      }
      const acts = admittedSpellActs(actor, session.state, spellcasting);
      expect(acts.tag).toBe("admitted");
      if (acts.tag === "admitted") {
        expect(acts.invocations).toHaveLength(invocationCount);
      }
    },
  );

  test("retains spellbook ritual mechanics while ordinary casting is blocked", () => {
    const session = spellBattle({
      preparedSpells: [],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const actor = session.state.combatants.get(spellCasterId);
    const spellcasting =
      session.context.characters.get(
        spellCasterId,
      )?.spellcastingPresentationSource;
    if (actor === undefined || spellcasting === undefined) {
      throw new Error("Expected test spellcaster and presentation source.");
    }

    const result = admittedSpellActs(actor, session.state, {
      ...spellcasting,
      canCastSpells: false,
      spellbookRitualSpellAccesses: [
        {
          tag: "spellbookRitual",
          spell: spellRecord("find_familiar"),
          featureUnitId: unitId("synthetic_ritual_access"),
        },
      ],
    });

    expect(result.tag).toBe("admitted");
    if (result.tag === "admitted") {
      expect(result.invocations).toEqual([]);
      expect(result.staticMechanics.map(({ procedure }) => procedure)).toEqual([
        "spawnedCompanionLifecycle",
      ]);
    }

    const findFamiliar = spellRecord("find_familiar");
    const unsupportedFindFamiliar = decodeSpellRecordForTest({
      ...findFamiliar,
      mechanics: { ...findFamiliar.mechanics, level: 2 },
    });
    const rejected = admittedSpellActs(actor, session.state, {
      ...spellcasting,
      canCastSpells: false,
      spellbookRitualSpellAccesses: [
        {
          tag: "spellbookRitual",
          spell: unsupportedFindFamiliar,
          featureUnitId: unitId("synthetic_ritual_access"),
        },
      ],
    });

    expect(rejected.tag).toBe("rejected");
    if (rejected.tag === "rejected") {
      expect(
        rejected.issues.map(({ procedure, failedFact }) => ({
          procedure,
          failedFact,
        })),
      ).toContainEqual({
        procedure: "spawnedCompanionLifecycle",
        failedFact: "level",
      });
    }
  });

  test("accumulates typed issues from every rejected prepared spell", () => {
    const session = spellBattle({ preparedSpells: [] });
    const actor = session.state.combatants.get(spellCasterId);
    const characterContext = session.context.characters.get(spellCasterId);
    if (actor === undefined || characterContext === undefined) {
      throw new Error("Expected test spellcaster and runtime context.");
    }
    const spellcasting = characterContext.spellcastingPresentationSource;
    const [classSpellcasting] = spellcasting?.classSpellcastings ?? [];
    if (spellcasting === undefined || classSpellcasting === undefined) {
      throw new Error("Expected class spellcasting source.");
    }
    const castingSource = classSpellcastingSource(classSpellcasting);
    const malformedSpells = malformedRestorationSpells();
    const result = admittedSpellActs(actor, session.state, {
      ...spellcasting,
      preparedSpells: malformedSpells.map((spell) => ({
        spell,
        castingSource,
        spellAccessFreeCastResourcePoolRefs: [],
      })),
    });

    expect(result.tag).toBe("rejected");
    if (result.tag === "rejected") {
      expect(result.issues).toHaveLength(2);
      expect(
        result.issues.map(({ procedure, failedFact }) => ({
          procedure,
          failedFact,
        })),
      ).toEqual([
        { procedure: "directHitPointRestoration", failedFact: "school" },
        { procedure: "directHitPointRestoration", failedFact: "school" },
      ]);
    }
  });

  test("preserves every typed issue through battle start", () => {
    const spells = malformedRestorationSpells();
    for (const spell of spells) {
      expect(spellBattleSupport(spell.mechanics)).toEqual({
        tag: "rejected",
        issues: [
          {
            tag: "spellProcedureAdmissionIssue",
            procedure: "directHitPointRestoration",
            failedFact: "school",
            mechanicsPath: spellMechanicsHeaderPath("school"),
            message:
              "Unsupported directHitPointRestoration mechanics fact: school.",
          },
        ],
      });
    }
    expectRestorationProcedureIssues(
      startBattle({
        battleId: battleId("reject-spell"),
        combatants: [
          characterCreature({
            combatantId: rejectedSpellCasterId,
            displayName: "Rejected spellcaster",
            initiative: 20,
            spellcasting: wizardSpellcasting({
              cantrips: [],
              preparedSpells: spells,
            }),
          }),
        ],
      }),
    );
  });

  test("preserves every typed issue when adding a runtime combatant", () => {
    const session = spellBattle({ preparedSpells: [] });
    expectRestorationProcedureIssues(
      addBattleRuntimeCombatant({
        session,
        combatant: characterCreature({
          combatantId: rejectedSpellCasterId,
          displayName: "Rejected spellcaster",
          initiative: 5,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: malformedRestorationSpells(),
          }),
        }),
      }),
    );
  });
});
