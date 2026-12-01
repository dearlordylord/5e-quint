import {
  retainBattleRuntimeContinuation,
  retainInitialInitiativeSetup,
  type BattleRuntimeContinuation,
} from "@dnd/battle-runtime";
import {
  retainCharacterSheetState,
  type StoredCharacterSheet,
} from "@dnd/character-sheet-runtime";
import type { GeneratorState } from "@drdice/prng";
import { Match, Result } from "effect";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import type {
  AvailableCharacterSession,
  InBattleCharacterSession,
  McpSessionStoreContinuation,
} from "./session-store-types.ts";
import type { BattleActionSelectionId } from "./battle-action-selection-id.ts";

type BattleCheckpoint = Omit<BattleRuntimeContinuation, "pending"> & {
  readonly pending: null;
};
type PendingBattleContinuation = Omit<BattleRuntimeContinuation, "pending"> & {
  readonly pending: NonNullable<BattleRuntimeContinuation["pending"]>;
};

type BattleContinuation =
  | { readonly tag: "none" }
  | ({ readonly tag: "activeBattle" } & (
      | { readonly battle: BattleCheckpoint; readonly selectionId: null }
      | {
          readonly battle: PendingBattleContinuation;
          readonly selectionId: BattleActionSelectionId;
        }
    ))
  | {
      readonly tag: "initialInitiativeSetup";
      readonly battle: BattleCheckpoint;
      readonly consumedSwapSources: ReturnType<
        typeof retainInitialInitiativeSetup
      >["consumedSwapSources"];
    };

type StoredSessionSheet = StoredCharacterSheet &
  Pick<AvailableCharacterSession, "findFamiliarRitual">;

type StoredCharacterSession =
  | StoredSessionSheet
  | (Omit<InBattleCharacterSession, "sheet"> & {
      readonly sheet: StoredSessionSheet;
    });

export type PlaySessionContinuation = {
  readonly drafts: McpSessionStoreContinuation["drafts"];
  readonly characters: readonly StoredCharacterSession[];
  readonly selectedStatBlockId: McpSessionStoreContinuation["selectedStatBlockId"];
  readonly selectionOrdinal: bigint;
  readonly battle: BattleContinuation;
  readonly dice: GeneratorState;
};

function retainSessionSheet(
  root: McpPlaySessionRoot,
  sheet: AvailableCharacterSession,
): StoredSessionSheet {
  const stored = retainCharacterSheetState({
    sheet,
    unitLibrary: root.unitLibrary,
  });
  return sheet.findFamiliarRitual === undefined
    ? stored
    : { ...stored, findFamiliarRitual: sheet.findFamiliarRitual };
}

export function retainPlaySessionContinuation(
  root: McpPlaySessionRoot,
): Result.Result<PlaySessionContinuation, string> {
  const store = root.sessionStore.retainContinuation();
  const battle = Match.value(store.battleState).pipe(
    Match.when({ tag: "none" }, () => Result.succeed({ tag: "none" as const })),
    Match.when({ tag: "activeBattle" }, ({ session }) =>
      Result.flatMap(
        retainBattleRuntimeContinuation(
          session,
          store.actionSelection.selection?.transaction ?? null,
        ),
        (
          battle,
        ): Result.Result<
          Extract<BattleContinuation, { tag: "activeBattle" }>,
          string
        > => {
          const selection = store.actionSelection.selection;
          if (battle.pending === null) {
            if (selection !== null)
              return Result.fail(
                "The selected Battle action has no pending continuation.",
              );
            return Result.succeed({
              tag: "activeBattle" as const,
              battle: { ...battle, pending: null },
              selectionId: null,
            });
          }
          if (selection === null)
            return Result.fail(
              "The pending Battle action has no selection identity.",
            );
          return Result.succeed({
            tag: "activeBattle" as const,
            battle: { ...battle, pending: battle.pending },
            selectionId: selection.selectionId,
          });
        },
      ),
    ),
    Match.when({ tag: "initialInitiativeSetup" }, ({ setup }) => {
      const retained = retainInitialInitiativeSetup(setup);
      if (!retained.open)
        return Result.fail(
          "A finished initiative workflow cannot be retained as an open setup.",
        );
      return Result.flatMap(
        retainBattleRuntimeContinuation(retained.session, null),
        (battle) =>
          battle.pending === null
            ? Result.succeed({
                tag: "initialInitiativeSetup" as const,
                battle: { ...battle, pending: null },
                consumedSwapSources: retained.consumedSwapSources,
              })
            : Result.fail(
                "An initiative setup cannot own a pending Battle action.",
              ),
      );
    }),
    Match.exhaustive,
  );
  return Result.map(battle, (battle) => ({
    drafts: store.drafts,
    characters: store.characters.map((character) =>
      character.tag === "inBattle"
        ? {
            ...character,
            sheet: retainSessionSheet(root, character.sheet),
          }
        : retainSessionSheet(root, character),
    ),
    selectedStatBlockId: store.selectedStatBlockId,
    selectionOrdinal: store.actionSelection.ordinal,
    battle,
    dice: root.diceSampling.retainContinuation(),
  }));
}
