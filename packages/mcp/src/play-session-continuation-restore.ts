import { isDeepStrictEqual } from "node:util";
import { validateCharacterBattleHeldItemOwnership } from "@dnd/character-battle-runtime";
import { characterSessionsOwnBattleState } from "./battle-session-store-commit.ts";
import {
  restoreBattleRuntimeContinuation,
  restoreInitialInitiativeSetup,
  type BattleRuntimeContinuation,
  type CharacterBattleCreatureState,
} from "@dnd/battle-runtime";
import { Match, Option, Result } from "effect";
import type {
  McpApplicationServices,
  McpPlaySessionRoot,
} from "./composition-root.ts";
import { createMcpSessionStore } from "./session-store.ts";
import {
  createDiceSamplingService,
  type DiceSeed,
} from "./dice-sampling-service.ts";
import { disabledAdminMirrorPublication } from "./admin-mirror.ts";
import {
  restoreCharacterSheet,
  type CharacterSheet,
} from "@dnd/character-sheet-runtime";
import { selectionOrdinalOwnsId } from "./battle-action-selection-store.ts";
import type { CharacterSession } from "./session-store-types.ts";
import type { PlaySessionContinuation } from "./play-session-continuation.ts";

export function restorePlaySessionContinuation(
  services: McpApplicationServices,
  seed: DiceSeed,
  continuation: PlaySessionContinuation,
): Result.Result<McpPlaySessionRoot, string> {
  return Result.flatMap(
    restoreContinuationOwnership(services, continuation),
    (characters) => {
      if (continuation.battle.tag !== "none") {
        const heldItemOwnership = validateContinuationHeldItemOwnership(
          continuation.battle.battle,
          characters,
          services.unitLibrary,
        );
        if (Result.isFailure(heldItemOwnership)) return heldItemOwnership;
      }
      const battle = Match.value(continuation.battle).pipe(
        Match.when({ tag: "none" }, () =>
          Result.succeed({
            battleState: { tag: "none" as const },
            selection: null,
          }),
        ),
        Match.when({ tag: "activeBattle" }, (retained) =>
          Result.flatMap(
            restoreBattleRuntimeContinuation(
              retained.battle,
              services.battleStatBlockExecutionCatalog,
            ),
            ({ session, transaction }) => {
              if ((transaction === null) !== (retained.selectionId === null))
                return Result.fail(
                  "Saved Battle selection ownership is contradictory.",
                );
              if (
                retained.selectionId !== null &&
                !selectionOrdinalOwnsId(
                  continuation.selectionOrdinal,
                  retained.selectionId,
                )
              )
                return Result.fail(
                  "Saved Battle selection allocator does not own its selection identity.",
                );
              return Result.succeed({
                battleState: { tag: "activeBattle" as const, session },
                selection:
                  transaction === null || retained.selectionId === null
                    ? null
                    : { transaction, selectionId: retained.selectionId },
              });
            },
          ),
        ),
        Match.when({ tag: "initialInitiativeSetup" }, (retained) =>
          Result.map(
            restoreBattleRuntimeContinuation(
              retained.battle,
              services.battleStatBlockExecutionCatalog,
            ),
            ({ session }) => ({
              battleState: {
                tag: "initialInitiativeSetup" as const,
                setup: restoreInitialInitiativeSetup({
                  session,
                  consumedSwapSources: retained.consumedSwapSources,
                  open: true,
                }),
              },
              selection: null,
            }),
          ),
        ),
        Match.exhaustive,
      );
      return Result.flatMap(battle, ({ battleState, selection }) => {
        if (!characterSessionsOwnBattleState(battleState, characters))
          return Result.fail(
            "Saved Character Session Battle ownership is contradictory.",
          );
        return Result.succeed({
          ...services,
          adminMirrorPublication: disabledAdminMirrorPublication(),
          sessionStore: createMcpSessionStore({
            statBlockCatalog: services.statBlockCatalog,
            unitLibrary: services.unitLibrary,
            continuation: {
              drafts: continuation.drafts,
              characters,
              selectedStatBlockId: continuation.selectedStatBlockId,
              battleState,
              actionSelection: {
                selection,
                ordinal: continuation.selectionOrdinal,
              },
            },
          }),
          diceSampling: createDiceSamplingService(seed, continuation.dice),
        });
      });
    },
  );
}

function validateContinuationHeldItemOwnership(
  battle: BattleRuntimeContinuation,
  characters: readonly CharacterSession[],
  unitLibrary: McpApplicationServices["unitLibrary"],
): Result.Result<void, string> {
  const current = battle.sessions[battle.currentSession];
  if (current === undefined)
    return Result.fail("The saved Battle session reference is absent.");
  const openingCharacters = new Map(
    characters.flatMap((character) =>
      character.tag === "inBattle"
        ? [[character.sheet.characterId, character] as const]
        : [],
    ),
  );
  for (const { state } of battle.sessions) {
    let characterCount = 0;
    for (const [combatantId, { origin }] of state.combatants) {
      if (origin.kind !== "character") continue;
      characterCount += 1;
      const opening = openingCharacters.get(origin.characterId);
      if (opening === undefined || opening.battleId !== state.battleId)
        return Result.fail(
          `Saved Character Session Battle ownership is contradictory: no attached opening Sheet for ${origin.characterId}.`,
        );
      const currentOrigin = current.state.combatants.get(combatantId)?.origin;
      if (
        currentOrigin?.kind !== "character" ||
        currentOrigin.characterId !== origin.characterId ||
        currentOrigin.execution.scopeRef !== origin.execution.scopeRef
      ) {
        return Result.fail(
          `Saved Battle replay admission is contradictory for ${combatantId}.`,
        );
      }
      const ownership = validateCharacterBattleHeldItemOwnership({
        openingHeld: opening.sheet.build.equipment.loadout.heldItem,
        battleHeld: origin.selectedLoadout.heldItem,
      });
      if (Result.isFailure(ownership)) {
        return Result.fail(
          `Saved Battle held-item ownership is contradictory: ${ownership.failure.message}`,
        );
      }
      const chargeOwnership = validateContinuationHeldItemChargePool(
        origin,
        opening.sheet.build.equipment,
        unitLibrary,
      );
      if (Result.isFailure(chargeOwnership)) return chargeOwnership;
    }
    if (characterCount !== openingCharacters.size)
      return Result.fail(
        "Saved Character Session Battle ownership is contradictory: the archived character roster differs from the opening Sheets.",
      );
  }
  return Result.succeed(undefined);
}

function validateContinuationHeldItemChargePool(
  origin: CharacterBattleCreatureState["origin"],
  equipment: CharacterSheet["build"]["equipment"],
  unitLibrary: McpApplicationServices["unitLibrary"],
): Result.Result<void, string> {
  const held = origin.selectedLoadout.heldItem;
  const pool = origin.heldItemChargePool;
  if (held === undefined && pool === undefined)
    return Result.succeed(undefined);

  const invalid = () =>
    Result.fail(
      `Saved Battle held-item charge pool is contradictory for ${origin.characterId}.`,
    );
  if (held === undefined || pool === undefined) return invalid();
  const copy = equipment.owned.find(
    (item) => item.kind === "itemInstance" && item.instanceId === held.instanceId,
  );
  if (copy?.kind !== "itemInstance" || copy.definitionId !== pool.definitionId)
    return invalid();

  const definition = unitLibrary.getUnit(copy.definitionId);
  if (Option.isNone(definition)) return invalid();
  const unit = definition.value;
  if (
    unit.kind !== "magic_item" ||
    !("mechanics" in unit) ||
    unit.mechanics.family !== "shared_charge_pool" ||
    !isDeepStrictEqual(pool.mechanics, unit.mechanics) ||
    pool.remaining > copy.remaining ||
    pool.remaining > unit.mechanics.pool.cap.uses
  )
    return invalid();
  return Result.succeed(undefined);
}

function restoreContinuationOwnership(
  services: McpApplicationServices,
  continuation: PlaySessionContinuation,
): Result.Result<readonly CharacterSession[], string> {
  if (continuation.selectionOrdinal < 0n)
    return Result.fail("Saved Battle selection ordinal must be nonnegative.");
  if (
    continuation.selectedStatBlockId !== null &&
    Option.isNone(
      services.statBlockCatalog.getStatBlock(continuation.selectedStatBlockId),
    )
  )
    return Result.fail("Saved selected Stat Block is unavailable.");
  for (const [draftId, draft] of continuation.drafts) {
    if (draftId !== draft.draftId)
      return Result.fail("Saved Character Draft ownership is contradictory.");
  }
  const restored = restoreContinuationCharacters(
    services,
    continuation.characters,
  );
  if (Result.isFailure(restored)) return restored;
  const characterIds = restored.success.map((character) =>
    character.tag === "inBattle"
      ? character.sheet.characterId
      : character.characterId,
  );
  return new Set(characterIds).size === characterIds.length
    ? restored
    : Result.fail("Saved character ownership is duplicated.");
}

function restoreContinuationCharacters(
  services: McpApplicationServices,
  characters: PlaySessionContinuation["characters"],
): Result.Result<readonly CharacterSession[], string> {
  return Result.all(
    characters.map((character) =>
      Result.map(
        Result.mapError(
          restoreCharacterSheet({
            retained:
              character.tag === "inBattle" ? character.sheet : character,
            unitLibrary: services.unitLibrary,
            statBlockCatalog: services.statBlockCatalog,
            supportProfile: services.characterCreationSupportProfile,
          }),
          (issue) => `Saved Character Sheet is invalid: ${issue.message}`,
        ),
        (sheet) =>
          character.tag === "inBattle" ? { ...character, sheet } : sheet,
      ),
    ),
  );
}
