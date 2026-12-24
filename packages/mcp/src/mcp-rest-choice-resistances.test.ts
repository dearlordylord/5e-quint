import { characterId as makeCharacterId } from "@dnd/battle-runtime";
import type { CharacterBuild } from "@dnd/character-creation-runtime";
import { ELAPSED_TIME_TICKS_PER_HOUR } from "@dnd/shared/elapsed-time";
import { statBlockId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  fiendWarlockLevelTenBuild,
  landDruidLevelTenBuild,
} from "../../character-creation-runtime/src/rest-choice-level-ten-builds.test-support.ts";
import { druidWildShapeFixtureKnownFormStatBlockIds } from "../../character-sheet-runtime/src/test-support.test-support.ts";
import { battleToolWireArgs } from "../test-support/battle-tool-wire-args.ts";
import { createMcpPlaySessionRoot, handleToolCall } from "./server.ts";
import {
  availableCharacterSession,
  type AvailableCharacterSessionInput,
} from "./session-store.ts";
import { jsonContentPayload } from "./tool-content.ts";

type Root = ReturnType<typeof createMcpPlaySessionRoot>;

function call(root: Root, name: string, args: unknown) {
  return jsonContentPayload(
    handleToolCall(root, name, battleToolWireArgs(name, args)),
  );
}

function withCharacter(
  root: Root,
  input: Pick<
    AvailableCharacterSessionInput,
    "druidCircleLand" | "fiendishResilience"
  > & { readonly characterId: string; readonly build: CharacterBuild },
) {
  const available = availableCharacterSession({
    ...input,
    characterId: makeCharacterId(input.characterId),
    tempHp: Hp(0),
    hitPointMaximumReduction: Hp(0),
    conditions: [],
    companion: { tag: "none" },
    unitLibrary: root.unitLibrary,
    ...(input.druidCircleLand === undefined
      ? {}
      : {
          druidWildShapeKnownFormStatBlockIds: [
            ...druidWildShapeFixtureKnownFormStatBlockIds,
            statBlockId("stat_block_cat"),
            statBlockId("stat_block_frog"),
            statBlockId("stat_block_lizard"),
            statBlockId("stat_block_weasel"),
          ],
          statBlockCatalog: root.statBlockCatalog,
        }),
  });
  if (Result.isFailure(available)) throw new Error(available.failure.message);
  root.sessionStore.characters.set(available.success);
}

const passiveDefenses = (root: Root, characterId: string) =>
  call(root, "inspect_character_session", { characterId }).detail
    .sheetProjection.passiveDefenses;

/** The chosen Resistances the battle's checkpoint shows for the character. */
function battleResistances(root: Root, characterId: string) {
  const started = call(root, "start_battle", {
    battleId: `battle:${characterId}`,
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: "hero",
        initiative: 18,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_goblin_warrior",
        combatantId: "goblin",
        initiative: 7,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  const hero = started.envelope.checkpoint.combatants.find(
    ({ combatantId }: { readonly combatantId: string }) =>
      combatantId === "hero",
  );
  return hero.origin.execution.procedureBindings.flatMap(
    ({
      procedure,
    }: {
      readonly procedure: {
        readonly execution?: {
          readonly kind?: string;
          readonly resistance?: unknown;
          readonly conditions?: unknown;
        };
      };
    }) =>
      procedure.execution?.kind === "passiveDamageResistance"
        ? [procedure.execution.resistance]
        : procedure.execution?.kind === "passiveConditionImmunity"
          ? [{ conditionImmunities: procedure.execution.conditions }]
          : [],
  );
}

describe("a level 10 character's rest-chosen Resistance over MCP", () => {
  test("the host sees a Fiend Warlock's choice on the sheet, after a rest and in the battle", () => {
    const root = createMcpPlaySessionRoot();
    withCharacter(root, {
      characterId: "character:fiend-warlock",
      build: fiendWarlockLevelTenBuild(),
      fiendishResilience: { damageType: "fire" },
    });
    expect(passiveDefenses(root, "character:fiend-warlock")).toEqual({
      damageResistances: ["fire"],
      damageImmunities: [],
      conditionImmunities: [],
    });

    call(root, "apply_character_session_operation", {
      characterId: "character:fiend-warlock",
      operation: {
        kind: "completeShortRest",
        restedTicks: ELAPSED_TIME_TICKS_PER_HOUR,
        fiendishResilienceDamageType: "cold",
      },
    });
    expect(
      passiveDefenses(root, "character:fiend-warlock").damageResistances,
    ).toEqual(["cold"]);
    expect(battleResistances(root, "character:fiend-warlock")).toEqual([
      {
        damageType: {
          kind: "restChoice",
          holeId: "warlock_fiendish_resilience_damage_type",
          value: "cold",
        },
      },
    ]);
  });

  test("the host sees a Land Druid's Resistance and Poisoned immunity on the sheet and in the battle", () => {
    const root = createMcpPlaySessionRoot();
    withCharacter(root, {
      characterId: "character:land-druid",
      build: landDruidLevelTenBuild(),
      druidCircleLand: { land: "tropical" },
    });
    expect(passiveDefenses(root, "character:land-druid")).toEqual({
      damageResistances: ["poison"],
      damageImmunities: [],
      conditionImmunities: ["poisoned"],
    });
    expect(battleResistances(root, "character:land-druid")).toEqual([
      {
        damageType: {
          kind: "restChoice",
          holeId: "druid_circle_land",
          value: "poison",
        },
      },
      { conditionImmunities: ["poisoned"] },
    ]);
  });
});
