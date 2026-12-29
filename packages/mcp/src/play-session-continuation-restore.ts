import {
  validateCharacterBattleHeldItem,
  validateCharacterBattleWornItems,
} from "@dnd/character-battle-runtime";
import { claimedCompanionId } from "./character-session-registry.ts";
import { characterSessionsOwnBattleState } from "./battle-session-store-commit.ts";
import {
  restoreBattleRuntimeContinuation,
  restoreInitialInitiativeSetup,
  type BattleRuntimeContinuation,
  type BattleRuntimeSessionContinuation,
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
  restoreFindFamiliarRitual,
} from "@dnd/character-sheet-runtime";
import { selectionOrdinalOwnsId } from "./battle-action-selection-store.ts";
import type {
  CharacterSession,
  InBattleCharacterSession,
} from "./session-store-types.ts";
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
        const itemOwnership = validateContinuationItemOwnership(
          continuation.battle.battle,
          characters,
          services.unitLibrary,
        );
        if (Result.isFailure(itemOwnership))
          return Result.fail(itemOwnership.failure);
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
              services.battleProcedureDependencies,
              services.moveDamageDeployment?.dependencies,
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
              services.battleProcedureDependencies,
              services.moveDamageDeployment?.dependencies,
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

function validateContinuationItemOwnership(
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
      const ownership = validateArchivedCharacterItems({
        origin,
        combatantId,
        battleId: state.battleId,
        opening: openingCharacters.get(origin.characterId),
        current,
        unitLibrary,
      });
      if (Result.isFailure(ownership)) return ownership;
    }
    if (characterCount !== openingCharacters.size)
      return Result.fail(
        "Saved Character Session Battle ownership is contradictory: the archived character roster differs from the opening Sheets.",
      );
  }
  return Result.succeed(undefined);
}

function validateArchivedCharacterItems(input: {
  readonly origin: CharacterBattleCreatureState["origin"];
  readonly combatantId: CharacterBattleCreatureState["combatantId"];
  readonly battleId: InBattleCharacterSession["battleId"];
  readonly opening: InBattleCharacterSession | undefined;
  readonly current: BattleRuntimeSessionContinuation;
  readonly unitLibrary: McpApplicationServices["unitLibrary"];
}): Result.Result<void, string> {
  const { origin, combatantId, opening } = input;
  if (opening === undefined || opening.battleId !== input.battleId)
    return Result.fail(
      `Saved Character Session Battle ownership is contradictory: no attached opening Sheet for ${origin.characterId}.`,
    );
  const currentOrigin = input.current.state.combatants.get(combatantId)?.origin;
  if (
    currentOrigin?.kind !== "character" ||
    currentOrigin.characterId !== origin.characterId ||
    currentOrigin.execution.scopeRef !== origin.execution.scopeRef
  )
    return Result.fail(
      `Saved Battle replay admission is contradictory for ${combatantId}.`,
    );
  const battleItems = {
    origin,
    equipment: opening.sheet.build.equipment,
    unitLibrary: input.unitLibrary,
  };
  return Result.mapBoth(
    Result.flatMap(validateCharacterBattleWornItems(battleItems), () =>
      validateCharacterBattleHeldItem(battleItems),
    ),
    {
      onFailure: (issue) =>
        `Saved Battle item ownership is contradictory for ${origin.characterId}: ${issue.message}`,
      onSuccess: () => undefined,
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
