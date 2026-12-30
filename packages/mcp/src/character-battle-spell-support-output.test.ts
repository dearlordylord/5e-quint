import { spellBattleSupport } from "@dnd/battle-runtime/consumer-protocol";
import assert from "node:assert/strict";
import {
  creationChoiceOptionId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId } from "@dnd/shared/game-facts";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Option, Schema } from "effect";
import { expect, test } from "vitest";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import { handleToolCall } from "./server.ts";
import { jsonContentPayload } from "./tool-content.ts";
import {
  CreationDraftOutputSchema,
  CharacterSessionDetailOutputSchema,
} from "./character-tool-output.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { characterBattleSpellSupportOutput } from "./character-battle-spell-support-output.ts";

type McpRoot = ReturnType<typeof createMcpPlaySessionRoot>;

/** Stores a complete Cleric 5 draft whose prepared spells include these. */
function clericFiveDraft(
  root: McpRoot,
  spellIds: readonly string[],
  unchosenSpellIds: readonly string[] = [],
) {
  const complete = completeSupportedProgressionDraft({
    draftId: "draft:cleric-spell-support",
    unitLibrary: root.unitLibrary,
    progression: testProgression(root.unitLibrary, unitId("class_cleric"), 5),
  });
  const draft = {
    ...complete,
    selections: {
      ...complete.selections,
      choices: complete.selections.choices.map((choice) =>
        choice.kind === "unitChoice" &&
        choice.source.choiceKey === "class_prepared_spell_choices"
          ? {
              ...choice,
              options: [
                ...spellIds.map((spellId) => ({
                  optionId: creationChoiceOptionId(spellId),
                  unitRef: { unitId: unitId(spellId) },
                })),
                ...choice.options.filter(
                  ({ optionId }) =>
                    !spellIds.includes(optionId) &&
                    !unchosenSpellIds.includes(optionId),
                ),
              ].slice(0, choice.options.length),
            }
          : choice,
      ),
    },
  };
  root.sessionStore.drafts.set(draft.draftId, draft);
  return draft;
}

function startClericBattle(
  root: McpRoot,
  { draftId }: ReturnType<typeof clericFiveDraft>,
) {
  return handleToolCall(root, "start_battle", {
    battleId: "battle:cleric-spell-support",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: characterIdFromDraftId(draftId),
        combatantId: "cleric",
        ammunitionStocks: [],
        initiative: 20,
      },
    ],
  });
}

/** An SRD root whose Cure Wounds has the wrong school, which Battle refuses. */
function rootWithRefusedCureWounds(): {
  readonly root: McpRoot;
  readonly refused: Extract<UnitRecord, { readonly kind: "spell" }>;
} {
  const services = createMcpApplicationServices();
  const catalog = services.unitLibrary;
  const cureWounds = catalog.requireUnit("cure_wounds");
  assert(cureWounds.kind === "spell");
  const refused: Extract<UnitRecord, { readonly kind: "spell" }> = {
    ...cureWounds,
    mechanics: { ...cureWounds.mechanics, school: "evocation" },
  };
  return {
    refused,
    root: createMcpPlaySessionRoot({
      ...services,
      unitLibrary: {
        getUnit: (id) =>
          id === refused.id ? Option.some(refused) : catalog.getUnit(id),
        listUnits: () =>
          catalog
            .listUnits()
            .map((unit) => (unit.id === refused.id ? refused : unit)),
        requireUnit: (id) =>
          id === refused.id ? refused : catalog.requireUnit(id),
      },
    }),
  };
}

test("a Cleric with Silence, Daylight and Remove Curse prepared starts a battle, which runs Silence and Daylight", () => {
  const root = createMcpPlaySessionRoot();
  const unrunSpellIds = ["remove_curse"];
  const draft = clericFiveDraft(root, [
    ...unrunSpellIds,
    "silence",
    "daylight",
  ]);
  handleToolCall(root, "finalize_character", { draftId: draft.draftId });
  const detail = Schema.decodeUnknownSync(CharacterSessionDetailOutputSchema)(
    jsonContentPayload(
      handleToolCall(root, "inspect_character_session", {
        characterId: characterIdFromDraftId(draft.draftId),
      }),
    ),
  );
  assert(detail.detail.tag === "available");
  expect(detail.detail.sheetProjection.classSpellBattleSupport).toEqual(
    expect.arrayContaining([
      ...unrunSpellIds.map((spellId) => ({
        spellId,
        tag: "notBattleOwned",
        reason: { kind: "noMatchingBattleProcedure" },
        nextStep: "planWithoutBattleCasting",
      })),
      ...["silence", "daylight"].map((spellId) => ({
        spellId,
        tag: "admitted",
        nextStep: "discoverBattleActs",
      })),
    ]),
  );

  expect(startClericBattle(root, draft)).not.toHaveProperty("isError", true);
  expect(root.sessionStore.battleSession?.state.combatants.size).toBe(1);
});

test("creation and stored sheet explain the selected class spell Battle gap before initiative", () => {
  const { root, refused } = rootWithRefusedCureWounds();
  const draft = clericFiveDraft(root, [
    "speak_with_dead",
    "guiding_bolt",
    "create_or_destroy_water",
    "cure_wounds",
  ]);
  const output = Schema.decodeUnknownSync(CreationDraftOutputSchema)(
    jsonContentPayload(
      handleToolCall(root, "get_character_creation_choices", {
        draftId: draft.draftId,
      }),
    ),
  );
  assert(output.finalizationInput !== null);
  const support = output.finalizationInput.classSpellBattleSupport;
  expect(support).toContainEqual({
    spellId: "speak_with_dead",
    tag: "notBattleOwned",
    reason: { kind: "noMatchingBattleProcedure" },
    nextStep: "planWithoutBattleCasting",
  });
  expect(support).toContainEqual({
    spellId: "guiding_bolt",
    tag: "admitted",
    nextStep: "discoverBattleActs",
  });
  expect(
    support.some((spell) => spell.spellId === "create_or_destroy_water"),
  ).toBe(true);
  const rejected = spellBattleSupport(refused.mechanics);
  assert(rejected.tag === "rejected");
  expect(support).toContainEqual({
    spellId: "cure_wounds",
    ...rejected,
    nextStep: "resolveBattleEntryBlocker",
  });
  expect(output.finalizationInput.instructions.join(" ")).toContain(
    "live targets, resources, timing",
  );
  expect(output.finalizationInput.instructions.join(" ")).toContain(
    "choosing another tactic does not allow this character to enter Battle",
  );
  expect(output.finalizationInput.instructions.join(" ")).toContain(
    "Only if the caller explicitly chooses a separate alternative build, use create_character_draft",
  );
  const finalization = finalizeCharacterDraft({
    draft,
    unitLibrary: root.unitLibrary,
  });
  assert(finalization.tag === "ready");
  const before = finalization.build.spellcasting;
  handleToolCall(root, "finalize_character", { draftId: draft.draftId });
  const detail = Schema.decodeUnknownSync(CharacterSessionDetailOutputSchema)(
    jsonContentPayload(
      handleToolCall(root, "inspect_character_session", {
        characterId: characterIdFromDraftId(draft.draftId),
      }),
    ),
  );
  assert(detail.detail.tag === "available");
  expect(detail.detail.sheetProjection.classSpellBattleSupport).toEqual(
    support,
  );
  const session = root.sessionStore.characters.get(
    characterIdFromDraftId(draft.draftId),
  );
  assert(session !== undefined);
  assert(session.tag === "available");
  expect(session.build.spellcasting).toEqual(before);
  const battleStart = startClericBattle(root, draft);
  expect(battleStart).toMatchObject({ isError: true });
  expect(jsonContentPayload(battleStart)).toMatchObject({
    details: {
      code: "INVALID_BATTLE_COMBATANTS",
      issues: expect.arrayContaining([
        expect.objectContaining({
          kind: "battleInitialization",
          code: "BATTLE_INITIALIZATION_INVALID",
          reason: "characterSpellProcedureInvalid",
          cause: rejected.issues[0],
        }),
      ]),
    },
  });
  expect(
    root.sessionStore.characters.get(characterIdFromDraftId(draft.draftId)),
  ).toEqual(session);
  expect(handleToolCall(root, "create_character_draft", {})).not.toHaveProperty(
    "isError",
    true,
  );
  expect(
    root.sessionStore.characters.get(characterIdFromDraftId(draft.draftId)),
  ).toEqual(session);
  const spellcasting = finalization.build.spellcasting;
  assert(spellcasting !== undefined);
  const [source, ...sources] = spellcasting.sources;
  expect(
    characterBattleSpellSupportOutput({
      build: {
        ...finalization.build,
        spellcasting: {
          ...spellcasting,
          sources: [
            { ...source, preparedSpells: [unitId("synthetic_missing_spell")] },
            ...sources,
          ],
        },
      },
      unitLibrary: root.unitLibrary,
    }),
  ).toContainEqual({
    spellId: "synthetic_missing_spell",
    tag: "spellRecordUnavailable",
    nextStep: "resolveSpellRecordAvailability",
  });
  const { spellcasting: omittedSpellcasting, ...nonSpellcastingBuild } =
    finalization.build;
  expect(omittedSpellcasting).toBeDefined();
  expect(
    characterBattleSpellSupportOutput({
      build: nonSpellcastingBuild,
      unitLibrary: root.unitLibrary,
    }),
  ).toEqual([]);
});

test("a domain spell Battle refuses is not reported as blocking the battle", () => {
  const { root } = rootWithRefusedCureWounds();
  const draft = clericFiveDraft(
    root,
    ["speak_with_dead", "guiding_bolt", "create_or_destroy_water"],
    ["cure_wounds"],
  );
  handleToolCall(root, "finalize_character", { draftId: draft.draftId });
  const detail = Schema.decodeUnknownSync(CharacterSessionDetailOutputSchema)(
    jsonContentPayload(
      handleToolCall(root, "inspect_character_session", {
        characterId: characterIdFromDraftId(draft.draftId),
      }),
    ),
  );
  assert(detail.detail.tag === "available");
  const support = detail.detail.sheetProjection.classSpellBattleSupport;
  expect(support.map(({ spellId }) => spellId)).not.toContain("cure_wounds");
  expect(support).toContainEqual({
    spellId: "bless",
    tag: "admitted",
    nextStep: "discoverBattleActs",
  });
  expect(startClericBattle(root, draft)).not.toHaveProperty("isError", true);
});
