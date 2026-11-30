import assert from "node:assert/strict";
import {
  battleObjectIsOnGround,
  battleStateWithGroundObjects,
  battleTablePositionId,
  combatantId,
  heldItemBattleObjectId,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { expect, test } from "vitest";
import { Option, Result, Schema } from "effect";
import { CharacterSessionDetailOutputSchema } from "./character-tool-output.ts";
import { characterFinalizationInput } from "./character-finalization-input.ts";
import { rebuildCharacterSheetForOperation } from "./character-session-sheet-rebuild.ts";
import {
  characterBuildCatalogEquipmentItem,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import { OwnedItemInstanceIdSchema, resourceCount } from "@dnd/shared/types";
import { decodeMagicItemRecordSync } from "@dnd/surface/surface/schema";
import type { MagicItemRecord, WeaponRecord } from "@dnd/surface/surface/types";
import { decodeDiceSeed, type DiceSeed } from "./dice-sampling-service.ts";
import {
  decodePlaySessionContinuation,
  encodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";
import { encodeContinuationGraph } from "./continuation-graph.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import { handleToolCall } from "./server.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { CHATGPT_EXECUTION_TOOLS } from "./chatgpt/tool-surface.ts";
import { jsonContentPayload } from "./tool-content.ts";

function fixture(
  includeSyntheticFlatWeapon = false,
  syntheticItem?: MagicItemRecord,
) {
  const services = createMcpApplicationServices();
  const catalog = services.unitLibrary;
  const spearRecord = catalog.requireUnit("weapon_spear");
  assert(spearRecord.kind === "weapon");
  const flatWeapon = {
    ...spearRecord,
    id: unitId("weapon_synthetic_flat"),
    name: "Synthetic Flat Weapon",
    provenance: { kind: "synthetic-test", section: "synthetic-test" },
    damage: { kind: "flat", amount: 1, damageType: "piercing" },
    properties: [],
  } satisfies WeaponRecord;
  // Battle can't resolve this weapon's mastery reference, so it refuses the
  // weapon itself.
  const unresolvedMasteryWeapon = {
    ...spearRecord,
    id: unitId("weapon_synthetic_unresolved_mastery"),
    name: "Synthetic Unresolved Mastery Weapon",
    provenance: { kind: "synthetic-test", section: "synthetic-test" },
    masteryUnitId: unitId("synthetic:mastery-missing"),
  } satisfies WeaponRecord;
  const syntheticWeapons: readonly WeaponRecord[] = includeSyntheticFlatWeapon
    ? [unresolvedMasteryWeapon, flatWeapon]
    : [unresolvedMasteryWeapon];
  const syntheticUnits =
    syntheticItem === undefined
      ? syntheticWeapons
      : [...syntheticWeapons, syntheticItem];
  const syntheticUnit = (id: string) =>
    syntheticUnits.find((unit) => unit.id === id);
  const root = createMcpPlaySessionRoot({
    ...services,
    unitLibrary: {
      getUnit: (id) =>
        Option.orElse(Option.fromNullishOr(syntheticUnit(id)), () =>
          catalog.getUnit(id),
        ),
      listUnits: () => [...catalog.listUnits(), ...syntheticUnits],
      requireUnit: (id) => syntheticUnit(id) ?? catalog.requireUnit(id),
    },
  });
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:weapon-battle-disclosure",
    unitLibrary: root.unitLibrary,
    progression: testProgression(root.unitLibrary, unitId("class_rogue"), 3),
  });
  root.sessionStore.drafts.set(draft.draftId, draft);
  const finalized = handleToolCall(root, "finalize_character", {
    draftId: draft.draftId,
  });
  expect(finalized).not.toHaveProperty("isError", true);
  const characterId = characterIdFromDraftId(draft.draftId);
  const sheet = root.sessionStore.characters.get(characterId);
  assert(sheet?.tag === "available");
  const item = <const Slot extends "main" | "off">(
    weaponId: string,
    slot: Slot,
  ) => {
    const parsed = characterEquipmentItemUnitId(weaponId);
    assert(Result.isSuccess(parsed));
    return characterEquipmentItemId({ slot, unitId: parsed.success });
  };
  const unresolved = item("weapon_synthetic_unresolved_mastery", "main");
  const dagger = item("weapon_dagger", "main");
  const spear = item("weapon_spear", "main");
  const quarterstaff = item("weapon_quarterstaff", "main");
  const offUnresolved = item("weapon_synthetic_unresolved_mastery", "off");
  const offFlatWeapon = item("weapon_synthetic_flat", "off");
  const mainFlatWeapon = item("weapon_synthetic_flat", "main");
  const owned = [
    unresolved,
    dagger,
    spear,
    quarterstaff,
    offUnresolved,
    ...(includeSyntheticFlatWeapon ? [offFlatWeapon, mainFlatWeapon] : []),
  ].map((itemId) => characterBuildCatalogEquipmentItem({ itemId }));
  const withOwnedWeapons = rebuildCharacterSheetForOperation(root, {
    sheet,
    build: {
      ...sheet.build,
      equipment: { ...sheet.build.equipment, owned, loadout: {} },
    },
  });
  assert(Result.isSuccess(withOwnedWeapons));
  root.sessionStore.characters.set(withOwnedWeapons.success);
  const equip = (loadout: unknown) =>
    CHATGPT_EXECUTION_TOOLS.set_equipment_loadout.handle(root, {
      characterId,
      operation: { kind: "setEquipmentLoadout", loadout },
    });
  return {
    root,
    characterId,
    draft,
    unresolved,
    dagger,
    spear,
    quarterstaff,
    offUnresolved,
    offFlatWeapon,
    mainFlatWeapon,
    equip,
  };
}

function unavailableMasteryFixture() {
  const setup = fixture();
  const sheet = setup.root.sessionStore.characters.get(setup.characterId);
  assert(sheet?.tag === "available");
  assert(!("spellSlotExpenditures" in sheet));
  const sources = [
    unitId("synthetic:missing-mastery-source"),
    unitId("synthetic:another-missing-mastery-source"),
  ];
  const build = {
    ...sheet.build,
    features: [
      ...sheet.build.features,
      ...sources.map((selectedFromUnitId) => ({
        kind: "selectedClassChoice" as const,
        selectedFromUnitId,
        unitId: unitId("weapon_dagger"),
      })),
    ],
  };
  setup.root.sessionStore.characters.set({ ...sheet, build });
  return { ...setup, build, sources };
}

test("sheet inspection reports unavailable mastery evidence instead of empty weapon advice", () => {
  const { root, characterId, sources } = unavailableMasteryFixture();
  const result = handleToolCall(root, "inspect_character_session", {
    characterId,
  });
  expect(result).toHaveProperty("isError", true);
  expect(jsonContentPayload(result)).toMatchObject({
    details: {
      code: "CHARACTER_SESSION_DETAIL_INVALID",
      issue: {
        tag: "equippedWeaponBattleBlockersUnavailable",
        issue: {
          tag: "battleCreatureInitIssues",
          issues: sources.map((source) =>
            expect.objectContaining({
              message: expect.stringContaining(source),
            }),
          ),
        },
      },
    },
  });
  expect(jsonContentPayload(result)).not.toHaveProperty(
    "detail.sheetProjection",
  );
});

test("finalization guidance preserves every unavailable mastery source", () => {
  const { root, draft, build, sources } = unavailableMasteryFixture();
  const guidance = characterFinalizationInput({
    root,
    draftId: draft.draftId,
    finalization: { tag: "ready", build },
  });
  assert(Result.isFailure(guidance));
  expect(jsonContentPayload(guidance.failure)).toMatchObject({
    details: {
      code: "CHARACTER_INITIALIZATION_DISCOVERY_FAILED",
      issue: {
        tag: "battleCreatureInitIssues",
        issues: sources.map((source) =>
          expect.objectContaining({ message: expect.stringContaining(source) }),
        ),
      },
    },
  });
});

test("character listing retains the unavailable weapon assessment issue", () => {
  const { root, characterId } = unavailableMasteryFixture();
  const result = handleToolCall(root, "list_characters", {});
  expect(result).toHaveProperty("isError", true);
  expect(jsonContentPayload(result)).toMatchObject({
    details: {
      code: "CHARACTER_LIST_INVALID",
      issues: [
        {
          characterId,
          issue: { tag: "equippedWeaponBattleBlockersUnavailable" },
        },
      ],
    },
  });
});

test("equipment mutation keeps the stored sheet when mastery diagnostics are unavailable", () => {
  const { root, characterId, equip } = unavailableMasteryFixture();
  const before = root.sessionStore.characters.get(characterId);
  const result = equip({ offHandWeapon: null });
  expect(result).toHaveProperty("isError", true);
  expect(jsonContentPayload(result)).toMatchObject({
    details: {
      code: "CHARACTER_SESSION_OPERATION_INVALID",
      issue: { tag: "equippedWeaponBattleBlockersUnavailable" },
    },
  });
  expect(root.sessionStore.characters.get(characterId)).toBe(before);
});

test("equipping an owned unsupported weapon discloses its canonical Battle blocker before starting Battle", () => {
  const { root, characterId, unresolved, dagger, spear, quarterstaff, equip } =
    fixture();
  const equipped = equip({
    weapon: { itemId: unresolved, grip: "one_handed" },
  });
  expect(equipped, JSON.stringify(equipped)).not.toHaveProperty(
    "isError",
    true,
  );
  const payload = jsonContentPayload(equipped);
  expect(payload).toMatchObject({
    detail: {
      sheetProjection: {
        equippedWeaponBattleBlockers: [
          {
            slot: "main",
            itemId: unresolved,
            weaponUnitId: "weapon_synthetic_unresolved_mastery",
            nextStep: {
              tag: "reviewWeaponDefinitionAdmittedOwnedAlternatives",
              itemIds: [dagger, spear, quarterstaff],
            },
            messages: expect.arrayContaining([
              expect.stringContaining(
                "synthetic:mastery-missing is missing from the Unit catalog",
              ),
            ]),
          },
        ],
      },
    },
  });
  const retained = root.sessionStore.characters.get(characterId);
  assert(retained?.tag === "available");
  expect(retained.build.equipment.loadout.weapon?.itemId).toBe(unresolved);
  const before = retained.build;
  const inspected = handleToolCall(root, "inspect_character_session", {
    characterId,
  });
  expect(jsonContentPayload(inspected)).toEqual(payload);
  const inspectedSheet = root.sessionStore.characters.get(characterId);
  assert(inspectedSheet?.tag === "available");
  expect(inspectedSheet.build).toEqual(before);
  const battleStart = handleToolCall(root, "start_battle", {
    battleId: "battle:weapon-disclosure",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: "rogue",
        ammunitionStocks: [],
        initiative: 20,
      },
    ],
  });
  expect(battleStart).toHaveProperty("isError", true);
  const detail = Schema.decodeUnknownSync(CharacterSessionDetailOutputSchema)(
    payload,
  );
  assert(detail.detail.tag === "available");
  const [blocker] = detail.detail.sheetProjection.equippedWeaponBattleBlockers;
  assert(blocker !== undefined);
  const instructions = blocker.nextStep.instructions;
  expect(instructions).toContain("set_equipment_loadout");
  expect(instructions).toContain("apply_character_session_operation");
  expect(instructions).toContain("operation.kind setEquipmentLoadout");
  expect(JSON.stringify(jsonContentPayload(battleStart))).toContain(
    blocker.messages[0],
  );
  for (const itemId of [dagger, spear, quarterstaff]) {
    const replacement = equip({ weapon: { itemId, grip: "one_handed" } });
    expect(replacement).not.toHaveProperty("isError", true);
    expect(jsonContentPayload(replacement)).toMatchObject({
      detail: { sheetProjection: { equippedWeaponBattleBlockers: [] } },
    });
  }
  const successfulStart = handleToolCall(root, "start_battle", {
    battleId: "battle:admitted-weapon",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: "rogue",
        ammunitionStocks: [],
        initiative: 20,
      },
    ],
  });
  expect(successfulStart, JSON.stringify(successfulStart)).not.toHaveProperty(
    "isError",
    true,
  );
});

test("an owned weapon whose mastery Battle lacks has no Battle blocker", () => {
  const { dagger, equip } = fixture();
  const equipped = equip({ weapon: { itemId: dagger, grip: "one_handed" } });
  expect(equipped, JSON.stringify(equipped)).not.toHaveProperty(
    "isError",
    true,
  );
  expect(jsonContentPayload(equipped)).toMatchObject({
    detail: { sheetProjection: { equippedWeaponBattleBlockers: [] } },
  });
});

test("off-hand blockers have no invented alternatives and clearing a slot removes its blocker", () => {
  const { root, characterId, offUnresolved, equip } = fixture();
  const equipped = equip({ offHandWeapon: { itemId: offUnresolved } });
  expect(equipped, JSON.stringify(equipped)).not.toHaveProperty(
    "isError",
    true,
  );
  expect(jsonContentPayload(equipped)).toMatchObject({
    detail: {
      sheetProjection: {
        equippedWeaponBattleBlockers: [
          {
            slot: "offHand",
            itemId: offUnresolved,
            nextStep: { tag: "inspectCatalogForAdmittedWeapon" },
          },
        ],
      },
    },
  });
  const cleared = equip({ offHandWeapon: null });
  expect(cleared).not.toHaveProperty("isError", true);
  expect(jsonContentPayload(cleared)).toMatchObject({
    detail: { sheetProjection: { equippedWeaponBattleBlockers: [] } },
  });
  const clearedSheet = root.sessionStore.characters.get(characterId);
  assert(clearedSheet?.tag === "available");
  expect(clearedSheet.build.equipment.loadout.offHandWeapon).toBeUndefined();
});

test("creation finalization guidance discloses an already-selected weapon before sheet initialization", () => {
  const { root, characterId, draft, unresolved, equip } = fixture();
  const equipped = Schema.decodeUnknownSync(CharacterSessionDetailOutputSchema)(
    jsonContentPayload(
      equip({ weapon: { itemId: unresolved, grip: "one_handed" } }),
    ),
  );
  assert(equipped.detail.tag === "available");
  const sheet = root.sessionStore.characters.get(characterId);
  assert(sheet?.tag === "available");
  const guidance = characterFinalizationInput({
    root,
    draftId: draft.draftId,
    finalization: { tag: "ready", build: sheet.build },
  });
  assert(Result.isSuccess(guidance));
  assert(guidance.success !== null);
  expect(guidance.success.equippedWeaponBattleBlockers).toEqual(
    equipped.detail.sheetProjection.equippedWeaponBattleBlockers,
  );
  expect(guidance.success.equippedWeaponBattleBlockers).toHaveLength(1);
  expect(guidance.success.instructions.join(" ")).toContain(
    "before planning an encounter",
  );
});

test("synthetic off-hand flat-damage weapons disclose the same slot-specific rejection as Battle entry while main-hand behavior is preserved", () => {
  const { root, characterId, offFlatWeapon, mainFlatWeapon, equip } =
    fixture(true);
  const equipped = equip({ offHandWeapon: { itemId: offFlatWeapon } });
  expect(equipped, JSON.stringify(equipped)).not.toHaveProperty(
    "isError",
    true,
  );
  const detail = Schema.decodeUnknownSync(CharacterSessionDetailOutputSchema)(
    jsonContentPayload(equipped),
  );
  assert(detail.detail.tag === "available");
  const blockers = detail.detail.sheetProjection.equippedWeaponBattleBlockers;
  expect(blockers).toMatchObject([
    {
      slot: "offHand",
      itemId: offFlatWeapon,
      messages: ["Off-hand weapon loadout must reference a Weapon Unit."],
    },
  ]);
  const battleStart = handleToolCall(root, "start_battle", {
    battleId: "battle:off-hand-flat-weapon",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: "rogue",
        ammunitionStocks: [],
        initiative: 20,
      },
    ],
  });
  expect(battleStart).toHaveProperty("isError", true);
  expect(JSON.stringify(jsonContentPayload(battleStart))).toContain(
    blockers[0]?.messages[0],
  );
  const main = equip({
    weapon: { itemId: mainFlatWeapon, grip: "one_handed" },
    offHandWeapon: null,
  });
  expect(main).not.toHaveProperty("isError", true);
  expect(jsonContentPayload(main)).toMatchObject({
    detail: { sheetProjection: { equippedWeaponBattleBlockers: [] } },
  });
});

test("a Versatile weapon can be equipped with the two-handed grip, which leaves no hand for an off-hand weapon", () => {
  const { root, characterId, quarterstaff, offUnresolved, equip } = fixture();
  const twoHanded = equip({
    weapon: { itemId: quarterstaff, grip: "two_handed" },
  });
  expect(twoHanded, JSON.stringify(twoHanded)).not.toHaveProperty(
    "isError",
    true,
  );
  const sheet = root.sessionStore.characters.get(characterId);
  assert(sheet?.tag === "available");
  expect(sheet.build.equipment.loadout.weapon).toEqual({
    itemId: quarterstaff,
    grip: "two_handed",
  });

  const conflict = equip({ offHandWeapon: { itemId: offUnresolved } });
  expect(conflict).toHaveProperty("isError", true);
  expect(JSON.stringify(jsonContentPayload(conflict))).toContain(
    `Weapon ${quarterstaff} is held two-handed, which leaves no hand for a shield or an off-hand weapon.`,
  );
});

test("a retained held copy blocks the public versatile grip change until cleared", () => {
  const definition = decodeMagicItemRecordSync({
    kind: "magic_item",
    id: "synthetic_glimmer_coil",
    name: "Synthetic Glimmer Coil",
    rarity: "uncommon",
    requiresAttunement: false,
    destruction: { kind: "none" },
    provenance: {
      kind: "synthetic-test",
      section: "Held item hand fixture",
    },
    mechanics: {
      family: "shared_charge_pool",
      pool: {
        kind: "charge_pool",
        poolId: "glimmer",
        cap: { kind: "fixed", uses: 4 },
      },
      activations: [
        {
          activationId: "restore_spark",
          poolId: "glimmer",
          chargeCost: 1,
          activationCost: { kind: "standard_action", action: "magic" },
          condition: { kind: "holding_item" },
          phase: {
            kind: "direct",
            attachment: { kind: "self" },
            effects: [
              {
                kind: "heal_hp",
                amount: { kind: "fixed", expr: { dice: 1, dieSize: 4 } },
                target: "self",
              },
            ],
          },
        },
      ],
    },
  });
  const seed = decodeDiceSeed(["12345678", "87654321", "11223344", "55667788"]);
  assert(Result.isSuccess(seed));
  const decodeId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema);
  const heldItem = { instanceId: decodeId("copy:one"), hand: "left" } as const;
  const sibling = decodeId("copy:two");
  const subject = {
    tag: "runtimeCommand",
    actorId: "rogue",
    command: "changeWeaponGrip",
    grip: "two_handed",
  } as const;

  for (const scenario of ["unheld", "finish", "remove"] as const) {
    const holding = scenario !== "unheld";
    const { root, characterId, spear, equip } = fixture(false, definition);
    const sheet = root.sessionStore.characters.get(characterId);
    assert(sheet?.tag === "available");
    const withCopies = rebuildCharacterSheetForOperation(root, {
      sheet,
      build: {
        ...sheet.build,
        equipment: {
          ...sheet.build.equipment,
          owned: [
            ...sheet.build.equipment.owned,
            {
              kind: "itemInstance",
              instanceId: heldItem.instanceId,
              definitionId: definition.id,
              remaining: resourceCount(0),
            },
            {
              kind: "itemInstance",
              instanceId: sibling,
              definitionId: definition.id,
              remaining: resourceCount(4),
            },
          ],
        },
      },
    });
    assert(Result.isSuccess(withCopies));
    root.sessionStore.characters.set(withCopies.success);
    expect(
      equip({ weapon: { itemId: spear, grip: "one_handed" }, heldItem }),
    ).not.toHaveProperty("isError", true);
    const unknownCopy = equip({
      heldItem: { ...heldItem, instanceId: "copy:missing" },
    });
    expect(jsonContentPayload(unknownCopy)).toMatchObject({
      details: {
        code: "CHARACTER_SESSION_OPERATION_INVALID",
        issues: [{ tag: "heldItemNotOwned", instanceId: "copy:missing" }],
      },
    });
    const occupiedHand = equip({
      weapon: { itemId: spear, grip: "two_handed" },
    });
    expect(jsonContentPayload(occupiedHand)).toMatchObject({
      details: {
        code: "CHARACTER_SESSION_OPERATION_INVALID",
        issues: [
          { tag: "heldItemHandOccupied", instanceId: heldItem.instanceId },
        ],
      },
    });
    if (!holding) {
      expect(equip({ heldItem: null })).not.toHaveProperty("isError", true);
    }
    function roundTrip(
      sessionRoot: typeof root,
      diceSeed: DiceSeed,
    ): typeof root {
      const encoded = encodePlaySessionContinuation(sessionRoot);
      assert(Result.isSuccess(encoded));
      const graph = parseContinuationGraph(
        JSON.parse(JSON.stringify(encoded.success)),
      );
      assert(Result.isSuccess(graph));
      const decoded = decodePlaySessionContinuation(
        sessionRoot,
        diceSeed,
        graph.success,
      );
      assert(Result.isSuccess(decoded));
      return decoded.success;
    }

    const restored = roundTrip(root, seed.success);
    const restoredSheet = restored.sessionStore.characters.get(characterId);
    assert(restoredSheet?.tag === "available");
    expect(restoredSheet.build.equipment.loadout.heldItem).toEqual(
      holding ? heldItem : undefined,
    );
    expect(restoredSheet.build.equipment.owned).toEqual(
      withCopies.success.build.equipment.owned,
    );

    const characterCombatant = {
      kind: "characterSession",
      characterId,
      combatantId: "rogue",
      ammunitionStocks: [],
      initiative: 20,
    };
    const battle = handleToolCall(restored, "start_battle", {
      battleId: "battle:held-item-hands",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          ...characterCombatant,
        },
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "holding-witness-goblin",
          initiative: 7,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });
    expect(battle).not.toHaveProperty("isError", true);
    const active = roundTrip(restored, seed.success);
    const combatant = active.sessionStore.battleSession?.state.combatants.get(
      combatantId("rogue"),
    );
    assert(combatant?.origin.kind === "character");
    expect(combatant.origin.selectedLoadout.heldItem).toEqual(
      holding ? heldItem : undefined,
    );
    if (scenario === "finish") {
      const stored = Result.getOrThrow(retainPlaySessionContinuation(active));
      assert(stored.battle.tag === "activeBattle");
      assert(stored.battle.selectionId === null);
      for (const instanceId of [sibling, decodeId("copy:unowned")]) {
        const malformed = Result.getOrThrow(
          encodeContinuationGraph(active, {
            ...stored,
            battle: {
              ...stored.battle,
              battle: {
                ...stored.battle.battle,
                sessions: stored.battle.battle.sessions.map((session) => ({
                  ...session,
                  state: {
                    ...session.state,
                    combatants: new Map(session.state.combatants).set(
                      combatant.combatantId,
                      {
                        ...combatant,
                        origin: {
                          ...combatant.origin,
                          selectedLoadout: {
                            ...combatant.origin.selectedLoadout,
                            heldItem: { ...heldItem, instanceId },
                          },
                        },
                      },
                    ),
                  },
                })),
              },
            },
          }),
        );
        expect(
          decodePlaySessionContinuation(active, seed.success, malformed),
        ).toMatchObject({
          _tag: "Failure",
          failure: expect.stringContaining(
            "Saved Battle held-item ownership is contradictory",
          ),
        });
      }
    }
    const offered = jsonContentPayload(
      handleToolCall(active, "discover_battle_acts", {}),
    );
    const expected = {
      envelope: {
        frontier: {
          acts: expect.arrayContaining([expect.objectContaining({ subject })]),
        },
      },
    };
    expect(offered).toMatchObject({
      envelope: { frontier: { kind: "acts", acts: expect.any(Array) } },
    });
    const changed = handleToolCall(active, "resolve_battle_act", {
      subject,
    });
    if (holding) {
      expect(offered).not.toMatchObject(expected);
      expect(changed).toHaveProperty("isError", true);
      expect(jsonContentPayload(changed)).toMatchObject({
        details: { code: "BATTLE_ACT_NOT_AVAILABLE" },
      });
    } else {
      expect(offered).toMatchObject(expected);
      expect(changed).not.toHaveProperty("isError", true);
      continue;
    }

    const activeBattle = active.sessionStore.battleSession;
    assert(activeBattle !== null);
    const actorId = combatant.combatantId;
    const openingScope = combatant.origin.execution.scopeRef;
    const groundedId = heldItemBattleObjectId(
      openingScope,
      heldItem.instanceId,
    );
    const grounded = battleStateWithGroundObjects(activeBattle.state, [
      {
        actorId,
        objectId: groundedId,
        positionId: battleTablePositionId("holding-witness-ground"),
        source: { kind: "attackWeaponChange" },
      },
    ]);
    assert(grounded.tag === "applied");
    expect(
      active.sessionStore.storeActiveBattle(
        battleRuntimeSessionForTest({
          state: grounded.state,
          context: activeBattle.context,
        }),
      ),
    ).toEqual(Result.succeed(undefined));

    const settled =
      scenario === "finish"
        ? handleToolCall(active, "end_battle", {})
        : handleToolCall(active, "battle_lifecycle", {
            operation: { kind: "removeCombatant", combatantId: actorId },
          });
    expect(settled).not.toHaveProperty("isError", true);
    const available = active.sessionStore.characters.get(characterId);
    assert(available?.tag === "available");
    expect(available.build.equipment.loadout.heldItem).toBeUndefined();
    expect(available.build.equipment.owned).toEqual(
      withCopies.success.build.equipment.owned,
    );
    if (scenario === "finish") continue;

    const reducedBattle = active.sessionStore.battleSession;
    assert(reducedBattle !== null);
    expect(
      battleObjectIsOnGround(reducedBattle.state, actorId, groundedId),
    ).toBe(true);
    expect(
      CHATGPT_EXECUTION_TOOLS.set_equipment_loadout.handle(active, {
        characterId,
        operation: { kind: "setEquipmentLoadout", loadout: { heldItem } },
      }),
    ).not.toHaveProperty("isError", true);
    expect(
      handleToolCall(active, "battle_lifecycle", {
        operation: { kind: "addCombatant", combatant: characterCombatant },
      }),
    ).not.toHaveProperty("isError", true);
    const readmitted = active.sessionStore.battleSession;
    assert(readmitted !== null);
    const returned = readmitted.state.combatants.get(actorId);
    assert(returned?.origin.kind === "character");
    expect(returned.origin.execution.scopeRef).not.toEqual(openingScope);
    expect(returned.origin.selectedLoadout.heldItem).toEqual(heldItem);
    expect(
      battleObjectIsOnGround(
        readmitted.state,
        actorId,
        heldItemBattleObjectId(
          returned.origin.execution.scopeRef,
          heldItem.instanceId,
        ),
      ),
    ).toBe(false);
    expect(handleToolCall(active, "end_battle", {})).not.toHaveProperty(
      "isError",
      true,
    );
    const afterReadmission = active.sessionStore.characters.get(characterId);
    assert(afterReadmission?.tag === "available");
    expect(afterReadmission.build.equipment.loadout.heldItem).toEqual(heldItem);
    expect(afterReadmission.build.equipment.owned).toEqual(
      withCopies.success.build.equipment.owned,
    );
  }
});
