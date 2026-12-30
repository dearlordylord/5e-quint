import { McpInitialInitiativeSetupSnapshotSchema } from "./session-snapshot-output.ts";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import type { HoleId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  battleObjectIsOnGround,
  battleStateWithGroundObjects,
  battleTablePositionId,
  combatantId,
  heldItemBattleObjectId,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { withKilledCreature } from "../../battle-runtime/src/revivify.test-support.ts";
import { expect, test } from "vitest";
import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS } from "../../../scripts/shared-host-test-policy.mjs";
import { Option, Result, Schema } from "effect";
import { CharacterSessionDetailOutputSchema } from "./character-tool-output.ts";
import { characterFinalizationInput } from "./character-finalization-input.ts";
import { availableSessionWithRitual } from "./character-session-registry.ts";
import type { AvailableCharacterSession } from "./session-store.ts";
import {
  characterBuildCatalogEquipmentItem,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import {
  characterSheetHitPointMaximum,
  characterSheetAfterEquipmentChange,
} from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import {
  Hp,
  OwnedItemInstanceIdSchema,
  resourceCount,
} from "@dnd/shared/types";
import { decodeMagicItemRecordSync } from "@dnd/surface/surface/schema";
import type {
  ItemDestructionPolicy,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { decodeDiceSeed, type DiceSeed } from "./dice-sampling-service.ts";
import {
  decodePlaySessionContinuation,
  encodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";
import {
  decodeContinuationGraph,
  encodeContinuationGraph,
} from "./continuation-graph.ts";
import { parseCanonicalContinuation } from "./continuation-validation.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import { handleToolCall } from "./server.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { CHATGPT_EXECUTION_TOOLS } from "./chatgpt/tool-surface.ts";
import {
  BattleResolutionOutputSchema,
  BattleSessionOutputSchema,
} from "./battle-tool-output.ts";
import { chatGptBattleGuidance } from "./chatgpt/battle-guidance.ts";
import { resolvePublicBattleSelection } from "./chatgpt/battle-public-selection.ts";
import { ChatGptBattleGuidanceSchema } from "./chatgpt/battle-guidance-schema.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { decodePrincipalId } from "./play-session-access.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";
import { jsonContentPayload } from "./tool-content.ts";
import {
  attunedWornItem,
  ownedWornItem,
} from "../../character-creation-runtime/src/worn-item.test-support.ts";

function fixture(
  includeSyntheticFlatWeapon = false,
  syntheticItem?: Extract<UnitRecord, { readonly kind: "magic_item" }>,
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
  } satisfies Extract<UnitRecord, { readonly kind: "weapon" }>;
  // Battle can't resolve this weapon's mastery reference, so it refuses the
  // weapon itself.
  const unresolvedMasteryWeapon = {
    ...spearRecord,
    id: unitId("weapon_synthetic_unresolved_mastery"),
    name: "Synthetic Unresolved Mastery Weapon",
    provenance: { kind: "synthetic-test", section: "synthetic-test" },
    masteryUnitId: unitId("synthetic:mastery-missing"),
  } satisfies Extract<UnitRecord, { readonly kind: "weapon" }>;
  const syntheticWeapons: readonly Extract<
    UnitRecord,
    { readonly kind: "weapon" }
  >[] = includeSyntheticFlatWeapon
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
  const withOwnedWeapons = sheetWithFixtureEquipment(root, {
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

function sheetWithFixtureEquipment(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  input: {
    readonly sheet: AvailableCharacterSession;
    readonly build: AvailableCharacterSession["build"];
  },
) {
  return characterSheetAfterEquipmentChange({
    sheet: input.sheet,
    equipment: input.build.equipment,
    unitLibrary: root.unitLibrary,
  }).pipe(
    Result.map((sheet) => availableSessionWithRitual(input.sheet, sheet)),
  );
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

test("synthetic flat-damage weapons enter Battle in either hand with no equipped weapon blockers", () => {
  const { root, characterId, offFlatWeapon, mainFlatWeapon, equip } =
    fixture(true);
  const equipped = equip({ offHandWeapon: { itemId: offFlatWeapon } });
  expect(equipped, JSON.stringify(equipped)).not.toHaveProperty(
    "isError",
    true,
  );
  expect(jsonContentPayload(equipped)).toMatchObject({
    detail: { sheetProjection: { equippedWeaponBattleBlockers: [] } },
  });
  const main = equip({
    weapon: { itemId: mainFlatWeapon, grip: "one_handed" },
    offHandWeapon: null,
  });
  expect(main).not.toHaveProperty("isError", true);
  expect(jsonContentPayload(main)).toMatchObject({
    detail: { sheetProjection: { equippedWeaponBattleBlockers: [] } },
  });
  const offHandAgain = equip({ offHandWeapon: { itemId: offFlatWeapon } });
  expect(offHandAgain).not.toHaveProperty("isError", true);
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
  expect(battleStart, JSON.stringify(battleStart)).not.toHaveProperty(
    "isError",
    true,
  );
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

function syntheticHeldChargeDefinition(
  destruction: ItemDestructionPolicy = { kind: "none" },
) {
  return decodeMagicItemRecordSync({
    kind: "magic_item",
    id: "synthetic_glimmer_coil",
    name: "Synthetic Glimmer Coil",
    rarity: "uncommon",
    requiresAttunement: false,
    destruction,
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
          chargeCost: 2,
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
}

const decodeOwnedItemId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema);
const heldItem = {
  instanceId: decodeOwnedItemId("copy:one"),
  hand: "left",
} as const;
const sibling = decodeOwnedItemId("copy:two");

function heldChargeFixture(
  definition: Extract<UnitRecord, { readonly kind: "magic_item" }>,
  openingCharges: number,
) {
  const { root, characterId, spear, equip } = fixture(false, definition);
  const sheet = root.sessionStore.characters.get(characterId);
  assert(sheet?.tag === "available");
  const withCopies = sheetWithFixtureEquipment(root, {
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
            remaining: resourceCount(openingCharges),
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
  return { root, characterId, spear, equip, withCopies };
}

function heldChargeBattleArgs(
  characterId: ReturnType<typeof characterIdFromDraftId>,
) {
  return {
    battleId: "battle:held-item-hands",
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
      {
        kind: "statBlock",
        statBlockId: "stat_block_goblin_warrior",
        combatantId: "holding-witness-goblin",
        initiative: 7,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  } as const;
}

test("a held copy blocks a two-handed grip and keeps its own charges through Battle replay", () => {
  const definition = syntheticHeldChargeDefinition();
  const seed = decodeDiceSeed(["12345678", "87654321", "11223344", "55667788"]);
  assert(Result.isSuccess(seed));
  const subject = {
    tag: "runtimeCommand",
    actorId: "rogue",
    command: "changeWeaponGrip",
    grip: "two_handed",
  } as const;

  for (const scenario of ["unheld", "finish", "remove"] as const) {
    const holding = scenario !== "unheld";
    const openingCharges = scenario === "finish" ? 3 : 0;
    const { root, characterId, spear, equip, withCopies } = heldChargeFixture(
      definition,
      openingCharges,
    );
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

    const battleArgs = heldChargeBattleArgs(characterId);
    const [characterCombatant] = battleArgs.initialCombatants;
    const battle = handleToolCall(restored, "start_battle", battleArgs);
    expect(battle).not.toHaveProperty("isError", true);
    let active = roundTrip(restored, seed.success);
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
      const { origin: openingOrigin } = combatant;
      const pool = openingOrigin.heldItemChargePool;
      assert(pool !== undefined);
      const { mechanics, disposition } = pool;
      assert(mechanics.family === "shared_charge_pool");
      assert(disposition.kind === "live");
      const wrongCopies = [sibling, decodeOwnedItemId("copy:unowned")].map(
        (instanceId) => ({
          origin: {
            ...openingOrigin,
            selectedLoadout: {
              ...openingOrigin.selectedLoadout,
              heldItem: { ...heldItem, instanceId },
            },
          },
          issue: "Saved Battle item ownership is contradictory",
        }),
      );
      const wrongPools = [
        { ...pool, definitionId: unitId("synthetic_foreign_pool") },
        {
          ...pool,
          disposition: { kind: "live" as const, remaining: resourceCount(4) },
        },
        {
          ...pool,
          disposition,
          mechanics: {
            ...mechanics,
            pool: {
              ...mechanics.pool,
              cap: { ...mechanics.pool.cap, uses: 5 },
            },
          },
        },
      ].map((heldItemChargePool) => ({
        origin: { ...openingOrigin, heldItemChargePool },
        issue:
          "Battle held item charge pool does not match the opening owned item instance",
      }));
      for (const { origin, issue } of [...wrongCopies, ...wrongPools]) {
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
                        origin,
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
          failure: expect.stringContaining(issue),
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

    if (scenario === "finish") {
      active = replayHeldItemActivation(
        active,
        heldItem.instanceId,
        (pending) => roundTrip(pending, seed.success),
      );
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
    const settledRoot =
      scenario === "finish" ? roundTrip(active, seed.success) : active;
    const available = settledRoot.sessionStore.characters.get(characterId);
    assert(available?.tag === "available");
    expect(available.build.equipment.loadout.heldItem).toBeUndefined();
    expect(available.build.equipment.owned).toEqual(
      withCopies.success.build.equipment.owned.map((item) =>
        scenario === "finish" &&
        item.kind === "itemInstance" &&
        item.instanceId === heldItem.instanceId
          ? { ...item, remaining: resourceCount(1) }
          : item,
      ),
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

test("worn items are chosen by loadout and must match the saved Battle", () => {
  const seed = decodeDiceSeed(["12345678", "87654321", "11223344", "55667788"]);
  assert(Result.isSuccess(seed));
  const { root, characterId, equip } = fixture();
  const sheet = root.sessionStore.characters.get(characterId);
  assert(sheet?.tag === "available");
  const cloak = ownedWornItem("cloak:one", "magic_item_cloak_of_protection");
  const ring = ownedWornItem("ring:one", "magic_item_ring_of_protection");
  const withItems = sheetWithFixtureEquipment(root, {
    sheet,
    build: {
      ...sheet.build,
      equipment: {
        ...sheet.build.equipment,
        owned: [...sheet.build.equipment.owned, cloak, ring],
        attunements: [
          attunedWornItem(cloak.instanceId),
          attunedWornItem(ring.instanceId),
        ],
      },
    },
  });
  assert(Result.isSuccess(withItems));
  root.sessionStore.characters.set(withItems.success);

  const wornItems = [cloak.instanceId, ring.instanceId];
  expect(
    jsonContentPayload(equip({ wornItems: ["cloak:missing"] })),
  ).toMatchObject({
    details: {
      code: "CHARACTER_SESSION_OPERATION_INVALID",
      issues: [{ tag: "wornItemNotOwned", instanceId: "cloak:missing" }],
    },
  });
  expect(equip({ wornItems })).not.toHaveProperty("isError", true);
  expect(
    jsonContentPayload(
      handleToolCall(root, "query_character_session", {
        characterId,
        query: { kind: "armorClass" },
      }),
    ),
  ).toMatchObject({
    query: {
      projection: {
        state: {
          bonuses: wornItems.map((wornItemInstanceId) => ({
            kind: "flat",
            bonus: 1,
            wornItemInstanceId,
          })),
        },
      },
    },
  });

  expect(
    handleToolCall(root, "start_battle", heldChargeBattleArgs(characterId)),
  ).not.toHaveProperty("isError", true);
  const stored = Result.getOrThrow(retainPlaySessionContinuation(root));
  assert(stored.battle.tag === "activeBattle");
  const { battle } = stored;
  const wearer = root.sessionStore.battleSession?.state.combatants.get(
    combatantId("rogue"),
  );
  assert(wearer?.origin.kind === "character");
  const { origin } = wearer;
  const { selectedLoadout } = origin;
  const { wornItems: inBattle } = selectedLoadout;
  assert(inBattle !== undefined);
  const restoredWearing = (kept: typeof inBattle) =>
    decodePlaySessionContinuation(
      root,
      seed.success,
      Result.getOrThrow(
        encodeContinuationGraph(root, {
          ...stored,
          battle: {
            ...battle,
            battle: {
              ...battle.battle,
              sessions: battle.battle.sessions.map((session) => ({
                ...session,
                state: {
                  ...session.state,
                  combatants: new Map(session.state.combatants).set(
                    wearer.combatantId,
                    {
                      ...wearer,
                      origin: {
                        ...origin,
                        selectedLoadout: {
                          ...selectedLoadout,
                          wornItems: kept,
                        },
                      },
                    },
                  ),
                },
              })),
            },
          },
        }),
      ),
    );
  expect(restoredWearing(inBattle)).toMatchObject({ _tag: "Success" });
  const [cloakInBattle, ...others] = inBattle;
  const savesOnly = {
    ...cloakInBattle,
    benefits: [{ kind: "savingThrowBonus", bonus: 2 }],
  } as const;
  for (const kept of [
    [cloakInBattle],
    [savesOnly, ...others],
  ] as const satisfies readonly (typeof inBattle)[])
    expect(restoredWearing(kept)).toMatchObject({
      _tag: "Failure",
      failure: expect.stringContaining(
        "Battle worn items do not match the Character Sheet loadout.",
      ),
    });
  assert(battle.selectionId === null);
  const available = origin.attunement;
  assert(available?.kind === "available");
  const throughJson = (continuation: typeof stored) => {
    const graph = Result.getOrThrow(
      encodeContinuationGraph(root, continuation),
    );
    const parsed = Result.getOrThrow(
      parseContinuationGraph(JSON.parse(JSON.stringify(graph))),
    );
    return decodePlaySessionContinuation(root, seed.success, parsed);
  };
  expect(throughJson(stored)).toMatchObject({ _tag: "Success" });
  const unchanged = Result.getOrThrow(encodePlaySessionContinuation(root));
  const replacement = available.end.wornItems[0];
  assert(replacement !== undefined);
  const foreignId = Schema.decodeUnknownSync(OwnedItemInstanceIdSchema)(
    "cloak:foreign-replacement",
  );
  for (const end of [
    { ...available.end, unknownEndFact: true },
    {
      ...available.end,
      wornItems: [{ ...replacement, instanceId: foreignId }],
    },
  ]) {
    expect(
      throughJson({
        ...stored,
        battle: {
          ...battle,
          battle: {
            ...battle.battle,
            sessions: battle.battle.sessions.map((checkpoint) => ({
              ...checkpoint,
              state: {
                ...checkpoint.state,
                combatants: new Map(checkpoint.state.combatants).set(
                  wearer.combatantId,
                  {
                    ...wearer,
                    origin: {
                      ...origin,
                      attunement: { kind: "available", end },
                    },
                  },
                ),
              },
            })),
          },
        },
      }),
    ).toMatchObject({ _tag: "Failure" });
    expect(Result.getOrThrow(encodePlaySessionContinuation(root))).toEqual(
      unchanged,
    );
  }
  // Canonical SDK/core death bridge; this is not an MCP death command.
  const session = root.sessionStore.battleSession;
  assert(session !== null);
  const dead = withKilledCreature(session, wearer.combatantId);
  expect(dead.state.combatants.get(wearer.combatantId)?.origin).toMatchObject({
    attunement: { kind: "ended" },
  });
  expect(root.sessionStore.storeActiveBattle(dead)).toMatchObject({
    _tag: "Success",
  });
  const restoredDead = Result.getOrThrow(
    throughJson(Result.getOrThrow(retainPlaySessionContinuation(root))),
  );
  expect(
    restoredDead.sessionStore.battleSession?.state.combatants.get(
      wearer.combatantId,
    )?.origin,
  ).toMatchObject({ attunement: { kind: "ended" } });
  expect(handleToolCall(restoredDead, "end_battle", {})).not.toHaveProperty(
    "isError",
    true,
  );
  const returned = restoredDead.sessionStore.characters.get(characterId);
  assert(returned?.tag === "available");
  expect(returned.build.equipment.attunements).toBeUndefined();
  expect(returned.build.equipment.loadout.wornItems).toEqual(wornItems);
  expect(returned.build.equipment.owned).toEqual(
    withItems.success.build.equipment.owned,
  );
  expect(
    jsonContentPayload(
      handleToolCall(restoredDead, "query_character_session", {
        characterId,
        query: { kind: "armorClass" },
      }),
    ),
  ).toMatchObject({ query: { projection: { state: { bonuses: [] } } } });
});

test("taking off the Amulet of Health brings Hit Points down to the new maximum", () => {
  const { root, characterId, equip } = fixture();
  const sheet = root.sessionStore.characters.get(characterId);
  assert(sheet?.tag === "available");
  const amulet = ownedWornItem("amulet:one", "magic_item_amulet_of_health");
  const wearing = sheetWithFixtureEquipment(root, {
    sheet,
    build: {
      ...sheet.build,
      equipment: {
        ...sheet.build.equipment,
        owned: [...sheet.build.equipment.owned, amulet],
        attunements: [attunedWornItem(amulet.instanceId)],
        loadout: {
          ...sheet.build.equipment.loadout,
          wornItems: [amulet.instanceId],
        },
      },
    },
  });
  assert(Result.isSuccess(wearing));
  const session = wearing.success;
  const maximum = (at: typeof session) =>
    Number(
      Result.getOrThrow(
        characterSheetHitPointMaximum({
          sheet: at,
          unitLibrary: root.unitLibrary,
        }),
      ),
    );
  const withAmulet = maximum(session);
  assert(session.hitPoints.tag === "positive");
  root.sessionStore.characters.set({
    ...session,
    hitPoints: { ...session.hitPoints, currentHp: Hp(withAmulet) },
  });

  expect(equip({ wornItems: null })).not.toHaveProperty("isError", true);
  const without = root.sessionStore.characters.get(characterId);
  assert(without?.tag === "available");
  expect(maximum(without)).toBeLessThan(withAmulet);
  expect(without.hitPoints).toMatchObject({ currentHp: maximum(without) });

  expect(equip({ wornItems: [amulet.instanceId] })).not.toHaveProperty(
    "isError",
    true,
  );
  const again = root.sessionStore.characters.get(characterId);
  assert(again?.tag === "available");
  expect(maximum(again)).toBe(withAmulet);
  expect(again.hitPoints).toEqual(without.hitPoints);
});

function replayHeldItemActivation(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  instanceId: typeof OwnedItemInstanceIdSchema.Type,
  roundTrip: (pending: typeof root) => typeof root,
): typeof root {
  const subject = {
    tag: "runtimeCommand",
    command: "activateHeldItemCharge",
    actorId: "rogue",
    instanceId,
    activationId: "restore_spark",
  } as const;
  const discovery = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
    jsonContentPayload(handleToolCall(root, "discover_battle_acts", {})),
  );
  const frontier = discovery.envelope?.frontier;
  assert(frontier?.kind === "acts");
  expect(frontier.acts).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        subject,
        initialHoles: [expect.objectContaining({ kind: "rolledDice" })],
      }),
    ]),
  );

  const playSessionId = Schema.decodeUnknownSync(PlaySessionIdSchema)(
    "play-session:00000000-0000-4000-8000-000000000001",
  );
  const tool = "activate_held_magic_item";
  const guidance = chatGptBattleGuidance(root, playSessionId);
  assert(guidance.kind === "acts");
  const call = guidance.acts
    .flatMap((act) => (act.kind === "ready" ? act.readyCalls : []))
    .find((candidate) => candidate.tool === tool);
  assert(call !== undefined);
  const selected = Result.getOrThrow(
    resolvePublicBattleSelection(root, playSessionId, tool, call.arguments),
  );
  expect(selected).toEqual({ subject });
  const opened = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
    jsonContentPayload(CHATGPT_EXECUTION_TOOLS[tool].handle(root, selected)),
  );
  expect(opened.result).toEqual({ tag: "needsHoles" });
  const pending = opened.envelope.frontier;
  assert(pending.kind === "holes");
  expect(pending.replaySubject).toEqual(subject);
  const hole = pending.holes[0];
  assert(hole?.kind === "rolledDice");

  const restored = roundTrip(root);
  const args = {
    subject: pending.replaySubject,
    fill: {
      kind: "rolledDice",
      holeId: hole.holeId,
      value: [{ results: [3] }],
    },
  };
  const uninterrupted = handleToolCall(root, "fill_battle_hole", args);
  const replayed = handleToolCall(restored, "fill_battle_hole", args);
  expect(jsonContentPayload(replayed)).toEqual(
    jsonContentPayload(uninterrupted),
  );
  expect(jsonContentPayload(replayed)).toMatchObject({
    result: { tag: "resolved" },
  });
  expect(handleToolCall(restored, "fill_battle_hole", args)).toHaveProperty(
    "isError",
    true,
  );
  return restored;
}

const registeredBattleResolution = Schema.decodeUnknownSync(
  Schema.Struct({
    operation: Schema.Struct({ result: BattleResolutionOutputSchema }),
  }),
);
const registeredBattleGuidance = Schema.decodeUnknownSync(
  Schema.Struct({ chatGptBattleOperations: ChatGptBattleGuidanceSchema }),
);
const heldChargeTool = "activate_held_magic_item";
const holderId = combatantId("rogue");

test.each(["regular", "chatgpt"] as const)(
  "registered %s tools reject an old held-charge input on a new affordable turn",
  async (toolSurface) => {
    const { root, characterId } = heldChargeFixture(
      syntheticHeldChargeDefinition(),
      4,
    );
    const battleArgs = heldChargeBattleArgs(characterId);
    expect(handleToolCall(root, "start_battle", battleArgs)).not.toHaveProperty(
      "isError",
      true,
    );
    const opening = root.sessionStore.battleSession;
    const holder = opening?.state.combatants.get(holderId);
    assert(opening !== null && holder?.origin.kind === "character");
    assert(holder.positiveHpUnconscious === null);
    const injured = battleRuntimeSessionForTest({
      ...opening,
      state: {
        ...opening.state,
        combatants: new Map(opening.state.combatants).set(holderId, {
          ...holder,
          hp: Hp(1),
        }),
      },
    });

    const requestIdentity = { tag: "localProcess" } as const;
    const host = createDndMcpProtocolServer(root, undefined, {
      toolSurface,
      requestIdentity,
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({
      name: "held-charge-witness",
      version: "1.0.0",
    });
    try {
      await host.server.connect(serverTransport);
      await client.connect(clientTransport);
      const created = await client.callTool({
        name: "create_play_session",
        arguments: {},
      });
      expect(created.isError).not.toBe(true);
      const { playSessionId } = Schema.decodeUnknownSync(
        Schema.Struct({ playSessionId: PlaySessionIdSchema }),
      )(created.structuredContent);
      const installed = await host.playSessions.run(
        playSessionId,
        requestIdentity,
        (sessionRoot) => sessionRoot.sessionStore.storeActiveBattle(injured),
      );
      expect(Result.getOrThrow(installed).value).toEqual(
        Result.succeed(undefined),
      );

      const call = (name: string, args: Record<string, unknown> = {}) =>
        client.callTool({ name, arguments: { playSessionId, ...args } });

      async function battleState() {
        return Result.getOrThrow(
          await host.playSessions.run(
            playSessionId,
            requestIdentity,
            (sessionRoot) => {
              const session = sessionRoot.sessionStore.battleSession;
              assert(session !== null);
              const actor = session.state.combatants.get(holderId);
              assert(actor?.origin.kind === "character");
              const pool = actor.origin.heldItemChargePool;
              assert(pool?.disposition.kind === "live");
              return {
                state: session.state,
                pending: sessionRoot.sessionStore.getPendingBattleTransaction(),
                selectionId:
                  sessionRoot.sessionStore.nextBattleActionSelectionId,
                round: session.state.initiative.round,
                hp: actor.hp,
                remaining: pool.disposition.remaining,
                magicAvailable: canSpendAction(
                  session.state.currentTurnResources,
                  "magic",
                ),
              };
            },
          ),
        ).value;
      }

      async function expectNeutral(
        before: Awaited<ReturnType<typeof battleState>>,
      ) {
        const after = await battleState();
        expect(after).toStrictEqual(before);
        expect(after.state).toBe(before.state);
        expect(after.pending).toBe(before.pending);
      }

      function expectResolved(response: Awaited<ReturnType<typeof call>>) {
        expect(response.isError).not.toBe(true);
        expect(
          registeredBattleResolution(response.structuredContent).operation
            .result.result,
        ).toEqual({ tag: "resolved" });
      }

      function expectRejected(
        response: Awaited<ReturnType<typeof call>>,
        code: string,
      ) {
        expect(response.isError).toBe(true);
        expect(response.structuredContent).toMatchObject({
          operation: { result: { details: { code } } },
        });
      }

      async function readyCall(tool: typeof heldChargeTool | "end_turn") {
        const response = await call("read_battle_state");
        expect(response.isError).not.toBe(true);
        const guidance = registeredBattleGuidance(
          response.structuredContent,
        ).chatGptBattleOperations;
        assert(guidance.kind === "acts");
        const ready = guidance.acts
          .flatMap((act) => (act.kind === "ready" ? act.readyCalls : []))
          .find((candidate) => candidate.tool === tool);
        assert(ready !== undefined);
        return ready.arguments;
      }

      async function advanceRound() {
        for (const actor of battleArgs.initialCombatants) {
          const args =
            toolSurface === "regular"
              ? { actorId: actor.combatantId }
              : await readyCall("end_turn");
          expectResolved(await call("end_turn", args));
        }
      }

      function healingFill(holeId: HoleId) {
        return { kind: "rolledDice", holeId, value: [{ results: [3] }] };
      }

      async function discoverInitialFill() {
        const response = await call("discover_battle_acts");
        expect(response.isError).not.toBe(true);
        const decoded = Schema.decodeUnknownSync(
          Schema.Struct({
            operation: Schema.Struct({ result: BattleSessionOutputSchema }),
          }),
        )(response.structuredContent);
        const frontier = decoded.operation.result.envelope?.frontier;
        assert(frontier?.kind === "acts");
        const act = frontier.acts.find(
          ({ subject }) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "activateHeldItemCharge" &&
            subject.actorId === holderId &&
            subject.instanceId === heldItem.instanceId &&
            subject.activationId === "restore_spark",
        );
        assert(act !== undefined);
        const [hole] = act.initialHoles;
        assert(hole?.kind === "rolledDice");
        return { subject: act.subject, fill: healingFill(hole.holeId) };
      }

      async function openChatGptActivation(
        args: Awaited<ReturnType<typeof readyCall>>,
      ) {
        const opened = await call(heldChargeTool, args);
        expect(opened.isError).not.toBe(true);
        const {
          operation: { result },
        } = registeredBattleResolution(opened.structuredContent);
        expect(result.result).toEqual({ tag: "needsHoles" });
        const frontier = result.envelope.frontier;
        assert(frontier.kind === "holes");
        expect(frontier.replaySubject).toMatchObject({
          command: "activateHeldItemCharge",
          actorId: holderId,
          instanceId: heldItem.instanceId,
          activationId: "restore_spark",
        });
        const [hole] = frontier.holes;
        assert(hole?.kind === "rolledDice");
        const { chatGptBattleOperations: guidance } = registeredBattleGuidance(
          opened.structuredContent,
        );
        assert(guidance.kind === "ordinaryContinuation");
        expect(guidance.inputs.map(({ holeId }) => holeId)).toEqual([
          hole.holeId,
        ]);
        return { fill: healingFill(hole.holeId) };
      }

      expect(await battleState()).toMatchObject({
        round: 1,
        hp: 1,
        remaining: 4,
        magicAvailable: true,
        pending: null,
      });
      if (toolSurface === "regular") {
        const first = await discoverInitialFill();
        expectResolved(await call("fill_battle_hole", first));
        expect(await battleState()).toMatchObject({
          hp: 4,
          remaining: 2,
          magicAvailable: false,
          pending: null,
        });
        await advanceRound();
        const fresh = await discoverInitialFill();
        expect(fresh.subject).toEqual(first.subject);
        expect(fresh.fill.holeId).not.toBe(first.fill.holeId);
        const before = await battleState();
        expect(before).toMatchObject({
          round: 2,
          hp: 4,
          remaining: 2,
          magicAvailable: true,
          pending: null,
        });
        expectRejected(
          await call("fill_battle_hole", {
            subject: fresh.subject,
            fill: first.fill,
          }),
          "BATTLE_FILL_HOLE_MISMATCH",
        );
        await expectNeutral(before);
        expectResolved(await call("fill_battle_hole", fresh));
      } else {
        const firstKey = await readyCall(heldChargeTool);
        const firstInput = await openChatGptActivation(firstKey);
        expectResolved(await call("provide_battle_input", firstInput));
        expect(await battleState()).toMatchObject({
          hp: 4,
          remaining: 2,
          magicAvailable: false,
          pending: null,
        });
        await advanceRound();
        const freshKey = await readyCall(heldChargeTool);
        expect(freshKey.actKey).not.toBe(firstKey.actKey);
        const before = await battleState();
        expect(before).toMatchObject({
          round: 2,
          hp: 4,
          remaining: 2,
          magicAvailable: true,
          pending: null,
        });
        expectRejected(
          await call(heldChargeTool, firstKey),
          "BATTLE_ACT_KEY_NOT_AVAILABLE",
        );
        await expectNeutral(before);

        const freshInput = await openChatGptActivation(freshKey);
        expect(freshInput.fill.holeId).not.toBe(firstInput.fill.holeId);
        const pending = await battleState();
        expect(pending.pending).not.toBeNull();
        expect(pending).toMatchObject({
          hp: 4,
          remaining: 2,
          magicAvailable: true,
        });
        expectRejected(
          await call("provide_battle_input", firstInput),
          "BATTLE_FILL_HOLE_MISMATCH",
        );
        await expectNeutral(pending);
        expectResolved(await call("provide_battle_input", freshInput));
      }
      expect(await battleState()).toMatchObject({
        hp: 7,
        remaining: 0,
        magicAvailable: false,
        pending: null,
      });
    } finally {
      await client.close();
      await host.server.close();
    }
  },
);

test.each([
  { toolSurface: "regular", terminalFace: 1 },
  { toolSurface: "chatgpt", terminalFace: 20 },
] as const)(
  "registered $toolSurface restores both last-charge rolls and settles the selected copy",
  async ({ toolSurface, terminalFace }) => {
    const { root, characterId, withCopies, spear } = heldChargeFixture(
      syntheticHeldChargeDefinition({
        kind: "last_charge_roll",
        die: 20,
        destroyOn: 1,
      }),
      2,
    );
    const repository = Result.getOrThrow(
      openSqlitePlaySessionRepository(":memory:", root),
    );
    const requestIdentity = {
      tag: "authenticated",
      principalId: Result.getOrThrow(
        decodePrincipalId("principal:last-charge-witness"),
      ),
    } as const;
    const host = createDndMcpProtocolServer(root, undefined, {
      toolSurface,
      requestIdentity,
      playSessionRepository: repository,
    });
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({
      name: "last-charge-recovery",
      version: "1.0.0",
    });
    try {
      await host.server.connect(serverTransport);
      await client.connect(clientTransport);
      const created = await client.callTool({
        name: "create_play_session",
        arguments: {},
      });
      expect(created.isError).not.toBe(true);
      const { playSessionId } = Schema.decodeUnknownSync(
        Schema.Struct({ playSessionId: PlaySessionIdSchema }),
      )(created.structuredContent);
      const call = (name: string, args: Record<string, unknown> = {}) =>
        client.callTool({ name, arguments: { playSessionId, ...args } });
      const seed = withCopies.success;
      assert(seed.hitPoints.tag === "positive");
      const injured = {
        ...seed,
        hitPoints: { ...seed.hitPoints, currentHp: Hp(1) },
      };
      Result.getOrThrow(
        await host.playSessions.run(
          playSessionId,
          requestIdentity,
          (sessionRoot) => sessionRoot.sessionStore.characters.set(injured),
        ),
      );
      const equipmentTool =
        toolSurface === "regular"
          ? "apply_character_session_operation"
          : "set_equipment_loadout";
      const equipmentArgs = {
        characterId,
        operation: {
          kind: "setEquipmentLoadout",
          loadout: { weapon: { itemId: spear, grip: "one_handed" }, heldItem },
        },
      };
      expect((await call(equipmentTool, equipmentArgs)).isError).not.toBe(true);
      expect(
        (await call("start_battle", heldChargeBattleArgs(characterId))).isError,
      ).not.toBe(true);
      const readRoot = async () =>
        Result.getOrThrow(
          await host.playSessions.run(
            playSessionId,
            requestIdentity,
            (sessionRoot) => sessionRoot,
          ),
        ).value;
      const direct = await readRoot();
      const discovery = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
        jsonContentPayload(handleToolCall(direct, "discover_battle_acts", {})),
      ).envelope?.frontier;
      assert(discovery?.kind === "acts");
      const act = discovery.acts.find(
        ({ subject }) =>
          subject.tag === "runtimeCommand" &&
          subject.command === "activateHeldItemCharge" &&
          subject.instanceId === heldItem.instanceId &&
          subject.activationId === "restore_spark",
      );
      assert(act !== undefined);
      const subject = act.subject;
      const [firstHole] = act.initialHoles;
      assert(firstHole?.kind === "rolledDice");
      const discoveryResponse = await call(
        toolSurface === "regular"
          ? "discover_battle_acts"
          : "read_battle_state",
      );
      expect(discoveryResponse.isError).not.toBe(true);
      async function initialHealingInput() {
        if (toolSurface === "regular") {
          const read = Schema.decodeUnknownSync(
            Schema.Struct({
              operation: Schema.Struct({ result: BattleSessionOutputSchema }),
            }),
          )(discoveryResponse.structuredContent);
          const frontier = read.operation.result.envelope?.frontier;
          assert(frontier?.kind === "acts");
          const offered = frontier.acts.find(
            (item) =>
              item.subject.tag === "runtimeCommand" &&
              item.subject.command === "activateHeldItemCharge" &&
              item.subject.instanceId === heldItem.instanceId,
          );
          assert(offered !== undefined);
          expect(offered.subject).toEqual(subject);
          expect(offered.initialHoles).toEqual([firstHole]);
          const [hole] = offered.initialHoles;
          assert(hole?.kind === "rolledDice");
          return {
            kind: "rolledDice" as const,
            holeId: hole.holeId,
            value: [{ results: [3] }],
          };
        }
        const guidance = registeredBattleGuidance(
          discoveryResponse.structuredContent,
        ).chatGptBattleOperations;
        assert(guidance.kind === "acts");
        const ready = guidance.acts
          .flatMap((act) => (act.kind === "ready" ? act.readyCalls : []))
          .find((call) => call.tool === heldChargeTool);
        assert(ready !== undefined);
        const directOpen = Schema.decodeUnknownSync(
          BattleResolutionOutputSchema,
        )(
          jsonContentPayload(
            CHATGPT_EXECUTION_TOOLS[heldChargeTool].handle(direct, { subject }),
          ),
        );
        return nextRoll(
          await call(heldChargeTool, ready.arguments),
          directOpen,
          3,
        );
      }
      function nextRoll(
        response: Awaited<ReturnType<typeof call>>,
        directResult: typeof BattleResolutionOutputSchema.Type,
        die: number,
      ) {
        expect(response.isError).not.toBe(true);
        const result = registeredBattleResolution(response.structuredContent)
          .operation.result;
        expect(result.result).toEqual({ tag: "needsHoles" });
        const frontier = result.envelope.frontier;
        assert(frontier.kind === "holes");
        expect(frontier).toEqual(directResult.envelope.frontier);
        expect(frontier.replaySubject).toEqual(subject);
        expect(frontier.holes).toHaveLength(1);
        const hole = frontier.holes[0];
        assert(hole?.kind === "rolledDice");
        if (toolSurface === "chatgpt") {
          const guidance = registeredBattleGuidance(
            response.structuredContent,
          ).chatGptBattleOperations;
          assert(guidance.kind === "ordinaryContinuation");
          expect(guidance.inputs.map((input) => input.holeId)).toEqual([
            hole.holeId,
          ]);
        }
        return {
          kind: "rolledDice" as const,
          holeId: hole.holeId,
          value: [{ results: [die] }],
        };
      }
      const fill = (answer: ReturnType<typeof nextRoll>) =>
        toolSurface === "regular"
          ? call("fill_battle_hole", { subject, fill: answer })
          : call("provide_battle_input", { fill: answer });
      function directFill(answer: ReturnType<typeof nextRoll>) {
        return Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
          jsonContentPayload(
            handleToolCall(direct, "fill_battle_hole", {
              subject,
              fill: answer,
            }),
          ),
        );
      }
      async function unpaid(
        answer: ReturnType<typeof nextRoll>,
        phase: "acts" | "holes",
      ) {
        const reopened = await readRoot();
        const session = reopened.sessionStore.battleSession;
        const actor = session?.state.combatants.get(holderId);
        assert(session !== null && actor?.origin.kind === "character");
        expect(actor.hp).toBe(1);
        expect(actor.origin.heldItemChargePool?.disposition).toEqual({
          kind: "live",
          remaining: 2,
        });
        expect(
          canSpendAction(session.state.currentTurnResources, "magic"),
        ).toBe(true);
        const read = await call("read_battle_state");
        expect(read.isError).not.toBe(true);
        const {
          operation: { result },
        } = Schema.decodeUnknownSync(
          Schema.Struct({
            operation: Schema.Struct({ result: BattleSessionOutputSchema }),
          }),
        )(read.structuredContent);
        const frontier = result.envelope?.frontier;
        if (phase === "acts") {
          assert(frontier?.kind === "acts");
          expect(frontier.acts).toEqual(
            expect.arrayContaining([
              expect.objectContaining({
                subject,
                initialHoles: [
                  expect.objectContaining({ holeId: answer.holeId }),
                ],
              }),
            ]),
          );
        } else {
          assert(frontier?.kind === "holes");
          expect(frontier.holes.map((hole) => hole.holeId)).toEqual([
            answer.holeId,
          ]);
        }
      }
      const healing = await initialHealingInput();
      expect(healing.holeId).toBe(firstHole.holeId);
      await unpaid(healing, toolSurface === "regular" ? "acts" : "holes");
      if (toolSurface === "chatgpt") {
        const firstPending = Result.getOrThrow(repository.load(playSessionId));
        assert(firstPending.tag === "found");
        const { continuation, diceReplay } = firstPending.record;
        const originalBytes = JSON.stringify(continuation);
        const original = Result.getOrThrow(
          parseContinuationGraph(JSON.parse(originalBytes)),
        );
        const restored = Result.getOrThrow(
          decodePlaySessionContinuation(root, diceReplay.seed, original),
        );
        const frontier = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
          jsonContentPayload(handleToolCall(restored, "read_battle_state", {})),
        ).envelope?.frontier;
        assert(frontier?.kind === "holes");
        expect(frontier.replaySubject).toEqual(subject);
        expect(
          frontier.holes.map(({ kind, holeId }) => ({ kind, holeId })),
        ).toEqual([{ kind: "rolledDice", holeId: healing.holeId }]);

        const decoded = Result.getOrThrow(
          decodeContinuationGraph(root, original),
        );
        const saved = Result.getOrThrow(parseCanonicalContinuation(decoded));
        assert(saved.battle.tag === "activeBattle");
        const pending = saved.battle.battle.pending;
        assert(pending !== null);
        expect(pending.subject).toEqual(subject);
        expect(pending.fills).toEqual([]);
        expect(pending.frontier).toEqual({
          kind: "heldChargeRoll",
          holeId: healing.holeId,
        });
        const predecessorFrontier = {
          kind: "ordinaryHoles",
          continuation: { kind: "ordinaryReplay" },
        } as const;
        assert(Reflect.set(pending, "frontier", predecessorFrontier));
        const oldFrontierGraph = Result.getOrThrow(
          parseContinuationGraph(
            JSON.parse(
              JSON.stringify(
                Result.getOrThrow(encodeContinuationGraph(root, saved)),
              ),
            ),
          ),
        );
        const reparsed = Result.getOrThrow(
          parseCanonicalContinuation(
            Result.getOrThrow(decodeContinuationGraph(root, oldFrontierGraph)),
          ),
        );
        assert(reparsed.battle.tag === "activeBattle");
        expect(reparsed.battle.battle.pending?.frontier).toEqual(
          predecessorFrontier,
        );
        expect(
          decodePlaySessionContinuation(
            root,
            diceReplay.seed,
            oldFrontierGraph,
          ),
        ).toEqual(
          Result.fail(
            "Saved ordinaryHoles transaction derived ordinaryHoles for runtimeCommand; checkpoint stack 0.",
          ),
        );
        expect(Result.getOrThrow(repository.load(playSessionId))).toEqual(
          firstPending,
        );
        expect(JSON.stringify(continuation)).toBe(originalBytes);
      }
      const directTerminal = directFill(healing);
      const terminal = nextRoll(
        await fill(healing),
        directTerminal,
        terminalFace,
      );
      expect(terminal.holeId).not.toBe(healing.holeId);
      await unpaid(terminal, "holes");
      expect((await fill(healing)).isError).toBe(true);
      await unpaid(terminal, "holes");
      const pendingRecord = Result.getOrThrow(repository.load(playSessionId));
      assert(pendingRecord.tag === "found");
      const prior = pendingRecord.record;
      const originalBytes = JSON.stringify(prior.continuation);
      const original = Result.getOrThrow(
        parseContinuationGraph(JSON.parse(originalBytes)),
      );
      const restored = Result.getOrThrow(
        decodePlaySessionContinuation(root, prior.diceReplay.seed, original),
      );
      const restoredState = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
        jsonContentPayload(handleToolCall(restored, "read_battle_state", {})),
      ).envelope?.frontier;
      assert(restoredState?.kind === "holes");
      expect(restoredState.holes.map((hole) => hole.holeId)).toEqual([
        terminal.holeId,
      ]);

      const decoded = Result.getOrThrow(
        decodeContinuationGraph(root, original),
      );
      const canonical = Result.getOrThrow(parseCanonicalContinuation(decoded));
      assert(canonical.battle.tag === "activeBattle");
      const pendingFrontier = canonical.battle.battle.pending?.frontier;
      assert(pendingFrontier?.kind === "heldChargeRoll");
      expect(pendingFrontier.holeId).toBe(terminal.holeId);
      assert(Reflect.deleteProperty(pendingFrontier, "holeId"));
      const withoutIssuedHole = Result.getOrThrow(
        parseContinuationGraph(
          JSON.parse(
            JSON.stringify(
              Result.getOrThrow(encodeContinuationGraph(root, canonical)),
            ),
          ),
        ),
      );
      const decodedWithoutIssuedHole = Result.getOrThrow(
        decodeContinuationGraph(root, withoutIssuedHole),
      );
      const missingHole =
        "Saved canonical state is invalid at continuation.battle.battle.pending.frontier.holeId.";
      expect(parseCanonicalContinuation(decodedWithoutIssuedHole)).toEqual(
        Result.fail(missingHole),
      );
      expect(
        decodePlaySessionContinuation(
          root,
          prior.diceReplay.seed,
          withoutIssuedHole,
        ),
      ).toEqual(Result.fail(missingHole));
      expect(JSON.stringify(prior.continuation)).toBe(originalBytes);

      const changedCatalog = fixture(
        false,
        syntheticHeldChargeDefinition(),
      ).root;
      const changedPolicy = decodePlaySessionContinuation(
        changedCatalog,
        prior.diceReplay.seed,
        prior.continuation,
      );
      expect(
        Result.isFailure(changedPolicy) && changedPolicy.failure,
      ).toContain(
        "Battle held item charge pool does not match the opening owned item instance",
      );
      const resolved = await fill(terminal);
      expect(resolved.isError).not.toBe(true);
      expect(
        registeredBattleResolution(resolved.structuredContent).operation.result,
      ).toEqual(directFill(terminal));
      const paid = (await readRoot()).sessionStore.battleSession;
      assert(paid !== null);
      expect(paid.state).toEqual(direct.sessionStore.battleSession?.state);
      const actor = paid.state.combatants.get(holderId);
      assert(actor?.origin.kind === "character");
      expect(actor.hp).toBe(4);
      expect(canSpendAction(paid.state.currentTurnResources, "magic")).toBe(
        false,
      );
      expect(actor.origin.heldItemChargePool?.disposition).toMatchObject(
        terminalFace === 1
          ? {
              kind: "destroyed",
              activationId: "restore_spark",
              result: 1,
              preSpendRemaining: 2,
              holeId: terminal.holeId,
            }
          : { kind: "live", remaining: 0 },
      );
      expect((await call("end_battle")).isError).not.toBe(true);
      expect(handleToolCall(direct, "end_battle", {})).not.toHaveProperty(
        "isError",
        true,
      );
      const ended = Result.getOrThrow(repository.load(playSessionId));
      assert(ended.tag === "found");
      expect(
        Result.getOrThrow(
          repository.commit(prior, {
            tenure: prior.tenure,
            continuation: prior.continuation,
          }),
        ),
      ).toEqual({ tag: "revisionConflict" });
      expect(Result.getOrThrow(repository.load(playSessionId))).toEqual(ended);
      expect((await fill(terminal)).isError).toBe(true);
      const released = await readRoot();
      expect(released.sessionStore.battleSession).toBeNull();
      const sheet = released.sessionStore.characters.get(characterId);
      assert(sheet?.tag === "available");
      expect(sheet).toEqual(direct.sessionStore.characters.get(characterId));
      expect(sheet.hitPoints).toMatchObject({ tag: "positive", currentHp: 4 });
      expect(sheet.build.equipment.loadout.heldItem).toEqual(
        terminalFace === 1 ? undefined : heldItem,
      );
      const selected = sheet.build.equipment.owned.filter(
        (item) => item.kind === "itemInstance",
      );
      expect(selected).toEqual([
        ...(terminalFace === 1
          ? []
          : [
              {
                kind: "itemInstance",
                instanceId: heldItem.instanceId,
                definitionId: "synthetic_glimmer_coil",
                remaining: 0,
              },
            ]),
        {
          kind: "itemInstance",
          instanceId: sibling,
          definitionId: "synthetic_glimmer_coil",
          remaining: 4,
        },
      ]);
    } finally {
      await client.close();
      await host.server.close();
      repository.close();
    }
  },
  SHARED_HOST_TEST_TIMEOUT_MILLISECONDS,
);

test("Initiative setup shows Luckstone item bonus without changing the supplied score", () => {
  for (const attuned of [false, true]) {
    const { root, characterId, equip } = fixture();
    const sheet = root.sessionStore.characters.get(characterId);
    assert(sheet?.tag === "available");
    const stone = ownedWornItem(
      "luckstone:one",
      "magic_item_stone_of_good_luck_luckstone",
    );
    const updated = sheetWithFixtureEquipment(root, {
      sheet,
      build: {
        ...sheet.build,
        equipment: {
          ...sheet.build.equipment,
          owned: [...sheet.build.equipment.owned, stone],
          ...(attuned
            ? { attunements: [attunedWornItem(stone.instanceId)] }
            : {}),
        },
      },
    });
    assert(Result.isSuccess(updated));
    root.sessionStore.characters.set(updated.success);
    expect(equip({ wornItems: [stone.instanceId] })).not.toHaveProperty(
      "isError",
      true,
    );
    const response = handleToolCall(root, "start_battle", {
      ...heldChargeBattleArgs(characterId),
      initiativeMode: "initialSetup",
    });
    expect(response).not.toHaveProperty("isError", true);
    const payload = jsonContentPayload(response);
    assert(
      typeof payload === "object" && payload !== null && "session" in payload,
    );
    const session = payload.session;
    assert(
      typeof session === "object" &&
        session !== null &&
        "battleState" in session,
    );
    const state = Schema.decodeUnknownSync(
      McpInitialInitiativeSetupSnapshotSchema,
    )(JSON.parse(JSON.stringify(session.battleState)), {
      onExcessProperty: "error",
    });
    expect(
      state.combatants.find(({ combatantId }) => combatantId === "rogue"),
    ).toEqual({
      combatantId: "rogue",
      initiative: 20,
      itemBonus: attuned ? 1 : 0,
      rollMode: "normal",
    });
    expect(
      state.combatants.find(
        ({ combatantId }) => combatantId === "holding-witness-goblin",
      )?.itemBonus,
    ).toBe(0);
  }
});
