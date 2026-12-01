import { claimedCompanionId } from "./character-session-registry.ts";
import { characterSessionsOwnBattleState } from "./battle-session-store-commit.ts";
import {
  restoreBattleRuntimeContinuation,
  restoreInitialInitiativeSetup,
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
  restoreFindFamiliarRitual,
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
  const claimed = restored.success
    .map(claimedCompanionId)
    .filter((id) => id !== undefined);
  if (new Set(claimed).size !== claimed.length)
    return Result.fail("Saved characters claim the same companion identity.");
  return new Set(characterIds).size === characterIds.length
    ? restored
    : Result.fail("Saved character ownership is duplicated.");
}

function restoreContinuationCharacters(
  services: McpApplicationServices,
  characters: PlaySessionContinuation["characters"],
): Result.Result<readonly CharacterSession[], string> {
  return Result.all(
    characters.map((character): Result.Result<CharacterSession, string> => {
      const { findFamiliarRitual, ...retained } =
        character.tag === "inBattle" ? character.sheet : character;
      const restored = restoreCharacterSheet({
        retained,
        unitLibrary: services.unitLibrary,
        statBlockCatalog: services.statBlockCatalog,
        supportProfile: services.characterCreationSupportProfile,
      });
      if (Result.isFailure(restored))
        return Result.fail(
          `Saved Character Sheet is invalid: ${restored.failure.message}`,
        );
      const sheet = restored.success;
      if (findFamiliarRitual === undefined)
        return Result.succeed(
          character.tag === "inBattle" ? { ...character, sheet } : sheet,
        );
      if (
        character.tag === "inBattle" &&
        findFamiliarRitual.active !== undefined
      )
        return Result.fail(
          "An in-Battle character cannot retain an active Find Familiar Ritual.",
        );
      const casting = restoreFindFamiliarRitual(
        {
          sheet,
          unitLibrary: services.unitLibrary,
          statBlockCatalog: services.statBlockCatalog,
        },
        findFamiliarRitual,
      );
      if (Result.isFailure(casting))
        return Result.fail(casting.failure.message);
      const available = { ...sheet, findFamiliarRitual: casting.success };
      return Result.succeed(
        character.tag === "inBattle"
          ? { ...character, sheet: available }
          : available,
      );
    }),
  );
}
