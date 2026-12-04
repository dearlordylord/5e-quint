import {
  creationChoiceOptionId,
  decodeStoredCharacterBuild,
  finalizeCharacterDraft,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  characterSheetId,
  retainCharacterSheetState,
} from "@dnd/character-sheet-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import { Hp, classLevel, proficiencyBonus } from "@dnd/shared/types";
import assert from "node:assert/strict";
import { spellRecord } from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { ownedChargedItemFixture } from "../../character-creation-runtime/src/owned-charged-item.test-support.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { generatedDiceSeed } from "./dice-sampling-service.ts";
import { availableCharacterSession } from "./session-store.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import {
  encodePlaySessionContinuation,
  decodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import {
  retainBattleRuntimeContinuation,
  combatantId,
  restoreBattleRuntimeContinuation,
} from "@dnd/battle-runtime";
import {
  battleExecutionScopeCursor,
  battleExecutionScopeOrdinal,
} from "../../battle-runtime/src/identity.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import {
  decodeContinuationGraph,
  encodeContinuationGraph,
} from "./continuation-graph.ts";
import { parseCanonicalContinuation } from "./continuation-validation.ts";
import { parseContinuationDescriptors } from "./continuation-type-descriptor.ts";
import { handleToolCall } from "./server.ts";

function value<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

describe("continuation storage integrity", () => {
  test("saves and reopens both seeded charge balances in the MCP continuation", () => {
    const seed = generatedDiceSeed();
    const srdServices = createMcpApplicationServices();
    const { unitCatalog, first, second } = ownedChargedItemFixture(
      srdServices.unitLibrary,
    );
    const services = { ...srdServices, unitLibrary: unitCatalog };
    const root = createMcpPlaySessionRoot(services, undefined, seed);
    const build = buildFor("fighter", 1);
    const retained = value(
      retainCharacterBuild({ build, unitLibrary: unitCatalog }),
    );
    const { equipment } = value(
      decodeStoredCharacterBuild({
        ...retained,
        equipment: {
          ...retained.equipment,
          owned: [...retained.equipment.owned, first, second],
        },
      }),
    );
    const sheet = value(
      availableCharacterSession({
        characterId: characterSheetId("character:seeded-charge-continuation"),
        build: { ...build, equipment: { ...build.equipment, ...equipment } },
        currentHp: Hp(1),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        unitLibrary: root.unitLibrary,
        statBlockCatalog: root.statBlockCatalog,
      }),
    );
    root.sessionStore.characters.set(sheet);

    const saved = value(encodePlaySessionContinuation(root));
    const graph = value(
      parseContinuationGraph(JSON.parse(JSON.stringify(saved))),
    );
    const reopened = value(
      decodePlaySessionContinuation(services, seed, graph),
    );
    const reopenedSheet = reopened.sessionStore.characters.get(
      sheet.characterId,
    );
    if (reopenedSheet?.tag !== "available")
      throw new Error("Expected the reopened Character Sheet.");
    expect(reopenedSheet.build.equipment.owned).toEqual([
      ...retained.equipment.owned,
      first,
      second,
    ]);

    expect(
      decodePlaySessionContinuation(srdServices, seed, graph),
    ).toMatchObject({
      _tag: "Failure",
      failure: expect.stringContaining(
        `Owned item instance ${first.instanceId} references unknown Unit ${first.definitionId}.`,
      ),
    });
  });

  test("keeps contextual Character Sheet HP validation when the primitive codec admits zero", () => {
    const seed = generatedDiceSeed();
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const sheet = value(
      availableCharacterSession({
        characterId: characterSheetId("character:synthetic-restored-sheet"),
        build: buildFor("fighter", 1),
        currentHp: Hp(1),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        unitLibrary: root.unitLibrary,
        statBlockCatalog: root.statBlockCatalog,
      }),
    );
    root.sessionStore.characters.set(sheet);
    value(
      decodePlaySessionContinuation(
        root,
        seed,
        value(encodePlaySessionContinuation(root)),
      ),
    );
    const retained = value(retainPlaySessionContinuation(root));
    const malformed = value(
      encodeContinuationGraph(root, {
        ...retained,
        characters: [
          {
            ...value(
              retainCharacterSheetState({
                sheet,
                unitLibrary: root.unitLibrary,
                supportProfile: root.characterCreationSupportProfile,
              }),
            ),
            hitPoints: { tag: "positive", currentHp: Hp(0), tempHp: Hp(0) },
          },
        ],
      }),
    );
    expect(decodePlaySessionContinuation(root, seed, malformed)).toMatchObject({
      _tag: "Failure",
      failure: expect.stringContaining("requires positive current HP"),
    });
  });

  test("reopens the earned Blessed Healer Battle procedure", () => {
    const seed = generatedDiceSeed();
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const { unitLibrary, statBlockCatalog } = root;
    const cleric = unitId("class_cleric");
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:blessed-healer-continuation",
      unitLibrary,
      progression: testProgression(unitLibrary, cleric, 6),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(cleric, "class_subclass_choice")]: [
          creationChoiceOptionId("subclass_cleric_life_domain"),
        ],
      },
    });
    const finalized = finalizeCharacterDraft({ draft, unitLibrary });
    if (finalized.tag !== "ready") {
      throw new Error(
        `Expected level-six Life Domain Cleric, got ${finalized.tag}.`,
      );
    }
    const sheet = value(
      availableCharacterSession({
        characterId: characterSheetId("character:blessed-healer-continuation"),
        build: finalized.build,
        currentHp: Hp(1),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        unitLibrary,
        statBlockCatalog,
      }),
    );
    root.sessionStore.characters.set(sheet);
    const actorId = combatantId("blessed-healer-cleric");
    const started = handleToolCall(root, "start_battle", {
      battleId: "blessed-healer-continuation",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: sheet.characterId,
          combatantId: actorId,
          initiative: 20,
          ammunitionStocks: [],
        },
      ],
    });
    expect("isError" in started && started.isError).not.toBe(true);
    const saved = value(encodePlaySessionContinuation(root));
    const wire = value(
      parseContinuationGraph(JSON.parse(JSON.stringify(saved))),
    );
    const restored = value(decodePlaySessionContinuation(root, seed, wire));
    for (const playSession of [root, restored]) {
      const battle = playSession.sessionStore.battleSession;
      const actor = battle?.state.combatants.get(actorId);
      if (actor?.origin.kind !== "character") {
        throw new Error(
          "Expected the active Cleric in the Battle continuation.",
        );
      }
      const owner = battle?.context.characters
        .get(actorId)
        ?.unitProcedureOwnership.find(
          ({ unitId: source }) => source === unitId("cleric_blessed_healer"),
        );
      expect(owner).toBeDefined();
      const binding = actor.origin.execution.procedureBindings.find(
        ({ procedureRef }) => procedureRef === owner?.procedureRef,
      );
      expect(binding?.procedure).toMatchObject({
        execution: { kind: "spellSlotHealingCasterRecovery", flatHealing: 2 },
      });
    }
  });

  test("rejects Character Session occupancy that contradicts the retained Battle", () => {
    const seed = generatedDiceSeed();
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const sheet = value(
      availableCharacterSession({
        characterId: characterSheetId("character:synthetic-restored-owner"),
        build: buildFor("fighter", 1),
        currentHp: Hp(1),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        unitLibrary: root.unitLibrary,
        statBlockCatalog: root.statBlockCatalog,
      }),
    );
    root.sessionStore.characters.set(sheet);
    const started = handleToolCall(root, "start_battle", {
      battleId: "synthetic-restored-owner",
      initiativeMode: "initialSetup",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "characterSession",
          characterId: sheet.characterId,
          combatantId: "synthetic-character",
          initiative: 20,
          ammunitionStocks: [],
        },
      ],
    });
    expect("isError" in started && started.isError).not.toBe(true);
    const retained = value(retainPlaySessionContinuation(root));
    for (const malformed of [
      {
        ...retained,
        characters: [
          value(
            retainCharacterSheetState({
              sheet,
              unitLibrary: root.unitLibrary,
              supportProfile: root.characterCreationSupportProfile,
            }),
          ),
        ],
      },
      { ...retained, battle: { tag: "none" } },
    ]) {
      const graph = value(encodeContinuationGraph(root, malformed));
      expect(decodePlaySessionContinuation(root, seed, graph)).toMatchObject({
        _tag: "Failure",
        failure: expect.stringContaining("ownership is contradictory"),
      });
    }
  });

  test("validates reanimation counts in retained spell presentation", () => {
    const root = createMcpPlaySessionRoot();
    const spell = spellRecord("animate_dead");
    const mechanics = spell.mechanics;
    assert(mechanics.family === "reanimated_creature");
    const battle = spellBattle({
      preparedSpells: [spell],
      casterClassLevels: [{ className: "wizard", level: classLevel(5) }],
      casterProficiencyBonus: proficiencyBonus(3),
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 3 },
        { spellLevel: 3, count: 2 },
      ],
    });
    const continuation = value(retainPlaySessionContinuation(root));
    const retained = value(retainBattleRuntimeContinuation(battle, null));
    const saved = {
      ...continuation,
      battle: { tag: "activeBattle", battle: retained, selectionId: null },
    };
    const reopen = (entry: unknown) => {
      const graph = value(encodeContinuationGraph(root, entry));
      const parsed = value(
        parseContinuationGraph(JSON.parse(JSON.stringify(graph))),
      );
      return parseCanonicalContinuation(
        value(decodeContinuationGraph(root, parsed)),
      );
    };

    const reopened = value(reopen(saved));
    assert(reopened.battle.tag === "activeBattle");
    const preparedSpells = reopened.battle.battle.sessions.flatMap((session) =>
      Array.from(session.characters.values()).flatMap(
        ({ spellcastingPresentationSource }) =>
          spellcastingPresentationSource?.preparedSpells ?? [],
      ),
    );
    expect(preparedSpells.map(({ spell }) => spell.mechanics)).toContainEqual(
      spell.mechanics,
    );

    const malformed = (count: number) => ({
      ...saved,
      battle: {
        ...saved.battle,
        battle: {
          ...retained,
          sessions: retained.sessions.map((session) => ({
            ...session,
            characters: new Map<ReturnType<typeof combatantId>, unknown>(
              Array.from(session.characters, ([id, character]) => {
                const presentation = character.spellcastingPresentationSource;
                if (presentation === undefined) return [id, character] as const;
                return [
                  id,
                  {
                    ...character,
                    spellcastingPresentationSource: {
                      ...presentation,
                      preparedSpells: presentation.preparedSpells.map(
                        (entry) => ({
                          ...entry,
                          spell: {
                            ...spell,
                            mechanics: {
                              ...mechanics,
                              menu: mechanics.menu.map((row) => ({
                                ...row,
                                options: row.options.map((option) => ({
                                  ...option,
                                  count,
                                })),
                              })),
                            },
                          },
                        }),
                      ),
                    },
                  },
                ] as const;
              }),
            ),
          })),
        },
      },
    });
    for (const count of [-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(Result.isFailure(reopen(malformed(count)))).toBe(true);
    }
  });

  test("rejects unrecognized descriptor fields and nested refinements", () => {
    expect(() =>
      parseContinuationDescriptors([
        { kind: "string", ignoredConstraint: true },
      ]),
    ).toThrow();
    expect(() =>
      parseContinuationDescriptors([
        {
          kind: "object",
          fields: {
            value: { type: 0, optional: false, ignoredConstraint: true },
          },
        },
      ]),
    ).toThrow();
    expect(() =>
      parseContinuationDescriptors([
        {
          kind: "refined",
          type: { kind: "refined", type: { kind: "string" }, refinement: 0 },
          refinement: 0,
        },
      ]),
    ).toThrow();
  });

  test("rejects duplicate Map keys, Set entries, and unreachable data", () => {
    const services = createMcpPlaySessionRoot();
    expect(
      Result.isFailure(
        decodeContinuationGraph(services, {
          root: 0,
          nodes: [
            {
              kind: "map",
              entries: [
                [1, 2],
                [1, 2],
              ],
            },
            { kind: "scalar", value: "key" },
            { kind: "scalar", value: 1 },
          ],
        }),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodeContinuationGraph(services, {
          root: 0,
          nodes: [
            { kind: "set", items: [1, 1] },
            { kind: "scalar", value: "entry" },
          ],
        }),
      ),
    ).toBe(true);
    const graph = value(encodeContinuationGraph(services, { value: 1 }));
    expect(
      Result.isFailure(
        decodeContinuationGraph(services, {
          ...graph,
          nodes: [...graph.nodes, { kind: "undefined" }],
        }),
      ),
    ).toBe(true);
  });

  test("rejects regressed allocation cursors and contradictory active ownership", () => {
    const seed = generatedDiceSeed();
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const started = handleToolCall(root, "start_battle", {
      battleId: "synthetic-continuation-integrity",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: ["first", "second"].map((combatantId, index) => ({
        kind: "statBlock",
        statBlockId: "stat_block_goblin_warrior",
        combatantId,
        initiative: 20 - index,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      })),
    });
    expect("isError" in started && started.isError).not.toBe(true);
    for (const operation of [
      { kind: "removeCombatant", combatantId: "second" },
      {
        kind: "addCombatant",
        combatant: {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "second",
          initiative: 19,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
      },
    ]) {
      const result = handleToolCall(root, "battle_lifecycle", { operation });
      expect("isError" in result && result.isError).not.toBe(true);
    }
    const session = root.sessionStore.battleSession;
    if (session === null) throw new Error("Expected an active Battle.");
    const retained = value(retainBattleRuntimeContinuation(session, null));
    const copied = value(
      decodePlaySessionContinuation(
        root,
        seed,
        value(encodePlaySessionContinuation(root)),
      ),
    );
    const previousScope = session.state.combatants.get(combatantId("second"))
      ?.origin.execution.scopeRef;
    for (const resumed of [root, copied]) {
      for (const operation of [
        { kind: "removeCombatant", combatantId: "second" },
        {
          kind: "addCombatant",
          combatant: {
            kind: "statBlock",
            statBlockId: "stat_block_goblin_warrior",
            combatantId: "second",
            initiative: 19,
            ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
            admissionSource: { kind: "encounterParticipant" },
          },
        },
      ]) {
        const result = handleToolCall(resumed, "battle_lifecycle", {
          operation,
        });
        expect("isError" in result && result.isError).not.toBe(true);
      }
    }
    const nextScope = copied.sessionStore.battleSession?.state.combatants.get(
      combatantId("second"),
    )?.origin.execution.scopeRef;
    expect(nextScope).toBeDefined();
    expect(nextScope).not.toBe(previousScope);
    expect(handleToolCall(copied, "read_battle_state", {})).toEqual(
      handleToolCall(root, "read_battle_state", {}),
    );

    const invalid = {
      ...retained,
      sessions: retained.sessions.map((entry) => ({
        ...entry,
        state: {
          ...entry.state,
          executionScopeCursors: new Map(
            [...entry.state.executionScopeCursors].map(([id, allocation]) => [
              id,
              {
                ...allocation,
                nextScopeOrdinal: battleExecutionScopeCursor(
                  battleExecutionScopeOrdinal(1),
                ),
              },
            ]),
          ),
        },
      })),
    };
    expect(
      Result.isFailure(
        restoreBattleRuntimeContinuation(
          invalid,
          root.battleStatBlockExecutionCatalog,
        ),
      ),
    ).toBe(true);
    const absent = {
      ...retained,
      sessions: retained.sessions.map((entry) => ({
        ...entry,
        state: { ...entry.state, executionScopeCursors: new Map() },
      })),
    };
    expect(
      Result.isFailure(
        restoreBattleRuntimeContinuation(
          absent,
          root.battleStatBlockExecutionCatalog,
        ),
      ),
    ).toBe(true);
  });
});
