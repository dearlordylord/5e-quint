import { characterId } from "@dnd/battle-runtime";
import {
  advanceFindFamiliarRitual,
  type CharacterSheetRetainedCompanionId,
  type FindFamiliarRitualIssue,
  interruptFindFamiliarRitual,
  startFindFamiliarRitual,
} from "@dnd/character-sheet-runtime";
import { Match, Result } from "effect";
import type { AvailableCharacterSession } from "./session-store-types.ts";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import { retainedCompanionIdUsedByAnotherCharacter } from "./character-session-companion-operation.ts";
import type { ApplyCharacterSessionOperationToolInput } from "./character-session-operation-tool-input.ts";
import {
  type FindFamiliarRitualOutcomeSchema,
  CharacterSessionOperationOutputSchema,
} from "./character-tool-output.ts";
import { schemaJsonContent } from "./schema-codec.ts";
import { mcpSessionSummary } from "./session-snapshot-output.ts";
import { errorContent } from "./tool-content.ts";

type RitualStep = Extract<
  ApplyCharacterSessionOperationToolInput["operation"],
  { kind: "findFamiliarRitual" }
>["step"];

export function applyFindFamiliarRitualOperation(
  root: McpPlaySessionRoot,
  sheet: AvailableCharacterSession,
  step: RitualStep,
) {
  const casting = sheet.findFamiliarRitual;
  const owner = {
    sheet,
    unitLibrary: root.unitLibrary,
    statBlockCatalog: root.statBlockCatalog,
    ...(casting === undefined ? {} : { casting }),
  };
  const fail = (
    issue:
      | FindFamiliarRitualIssue
      | { readonly tag: "companionIdInUse"; readonly message: string },
  ) =>
    errorContent("Find Familiar Ritual failed.", {
      code: Match.value(issue.tag).pipe(
        Match.whenOr(
          "staleRitualProgress",
          "staleRitualGeneration",
          () => "FAMILIAR_RITUAL_STALE",
        ),
        Match.whenOr(
          "characterSheetIssue",
          "companionIdInUse",
          () => "CHARACTER_SESSION_OPERATION_INVALID",
        ),
        Match.exhaustive,
      ),
      characterId: sheet.characterId,
      issue: issue.tag,
      message: issue.message,
    });
  const occupied = (companionId: CharacterSheetRetainedCompanionId) =>
    retainedCompanionIdUsedByAnotherCharacter(root, {
      characterId: characterId(sheet.characterId),
      companionId,
    });
  const duplicate = () =>
    fail({
      tag: "companionIdInUse",
      message:
        "Retained companion id is already used by another character session.",
    });
  const output = (result: typeof FindFamiliarRitualOutcomeSchema.Type) =>
    schemaJsonContent(CharacterSessionOperationOutputSchema, {
      result,
      session: mcpSessionSummary(root.sessionStore.snapshot()),
    });
  if (step.kind === "interrupt") {
    const retired = interruptFindFamiliarRitual(owner, step);
    if (Result.isFailure(retired)) return fail(retired.failure);
    root.sessionStore.characters.set({
      ...sheet,
      findFamiliarRitual: retired.success,
    });
    return output({
      tag: "interrupted",
      expectedGeneration: retired.success.nextOrdinal,
      cause: step.cause,
    });
  }
  if (step.kind === "start") {
    const started = startFindFamiliarRitual(owner, step);
    if (Result.isFailure(started)) return fail(started.failure);
    const active = started.success.active;
    if (occupied(active.effect.companionId)) return duplicate();
    root.sessionStore.characters.set({
      ...sheet,
      findFamiliarRitual: started.success,
    });
    return output({ tag: "casting", progress: active.progress });
  }
  const advanced = advanceFindFamiliarRitual(owner, step);
  if (Result.isFailure(advanced)) return fail(advanced.failure);
  const result = advanced.success;
  if (result.tag === "settled") {
    const id = result.companionId;
    if (occupied(id)) return duplicate();
    root.sessionStore.characters.set({
      ...result.sheet,
      findFamiliarRitual: result.casting,
    });
    return output({
      tag: "settled",
      expectedGeneration: result.casting.nextOrdinal,
      companionId: id,
    });
  }
  if (result.tag === "interrupted") {
    root.sessionStore.characters.set({
      ...sheet,
      findFamiliarRitual: result.casting,
    });
    return output({
      tag: "interrupted",
      expectedGeneration: result.casting.nextOrdinal,
      cause: result.cause,
    });
  }
  const active = result.casting.active;
  root.sessionStore.characters.set({
    ...sheet,
    findFamiliarRitual: result.casting,
  });
  return output({ tag: "casting", progress: active.progress });
}
