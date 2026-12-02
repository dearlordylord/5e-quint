import { Result } from "effect";
import {
  reconcileFindFamiliarRitualConcentration,
  type CharacterSheetId,
} from "@dnd/character-sheet-runtime";

import type {
  AvailableCharacterSession,
  CharacterSession,
  CharacterSessionRegistry,
  CharacterSessionRegistryIssue,
} from "./session-store.ts";

type CharacterId = CharacterSheetId;

export function createCharacterSessionRegistry(): CharacterSessionRegistry {
  let sessions = new Map<CharacterId, CharacterSession>();
  return {
    get size() {
      return sessions.size;
    },
    get(characterId: CharacterId): CharacterSession | undefined {
      return sessions.get(characterId);
    },
    has(characterId: CharacterId): boolean {
      return sessions.has(characterId);
    },
    set(session: CharacterSession): void {
      const id = characterSessionId(session);
      sessions.set(id, withCharacterRitual(sessions.get(id), session));
    },
    setAll(nextSessions: readonly CharacterSession[]) {
      const nextIds = new Set<CharacterId>();
      for (const session of nextSessions) {
        const id = characterSessionId(session);
        if (nextIds.has(id)) {
          return Result.fail({
            tag: "duplicateCharacterSession",
            characterId: id,
          } satisfies CharacterSessionRegistryIssue);
        }
        if (!sessions.has(id)) {
          return Result.fail({
            tag: "unknownCharacterSession",
            characterId: id,
          } satisfies CharacterSessionRegistryIssue);
        }
        const current = sessions.get(id);
        if (
          session.tag === "inBattle" &&
          current?.tag === "available" &&
          current.findFamiliarRitual?.active !== undefined
        ) {
          return Result.fail({
            tag: "characterSessionCastingRitual",
            characterId: id,
          } satisfies CharacterSessionRegistryIssue);
        }
        nextIds.add(id);
      }
      const next = new Map(sessions);
      for (const session of nextSessions) {
        const id = characterSessionId(session);
        next.set(id, withCharacterRitual(sessions.get(id), session));
      }
      sessions = next;
      return Result.succeed(undefined);
    },
    entries(): IterableIterator<readonly [CharacterId, CharacterSession]> {
      return sessions.entries();
    },
    keys(): IterableIterator<CharacterId> {
      return sessions.keys();
    },
  };
}

function withCharacterRitual(
  previous: CharacterSession | undefined,
  next: CharacterSession,
): CharacterSession {
  const prior = previous?.tag === "inBattle" ? previous.sheet : previous;
  const sheet = next.tag === "inBattle" ? next.sheet : next;
  const updated = availableSessionWithRitual(prior, sheet);
  if (updated === sheet) return next;
  return next.tag === "inBattle" ? { ...next, sheet: updated } : updated;
}

export function availableSessionWithRitual(
  previous: AvailableCharacterSession | undefined,
  sheet: AvailableCharacterSession,
): AvailableCharacterSession {
  const casting = sheet.findFamiliarRitual ?? previous?.findFamiliarRitual;
  if (casting === undefined) return sheet;
  const retained = reconcileFindFamiliarRitualConcentration(sheet, casting);
  return retained === sheet.findFamiliarRitual
    ? sheet
    : { ...sheet, findFamiliarRitual: retained };
}

export function claimedCompanionId(session: CharacterSession) {
  const sheet = session.tag === "inBattle" ? session.sheet : session;
  return (
    sheet.findFamiliarRitual?.active?.effect.companionId ??
    (sheet.companion.tag === "retainedOneAtATime"
      ? sheet.companion.companion.companionId
      : undefined)
  );
}

function characterSessionId(session: CharacterSession): CharacterId {
  return session.tag === "inBattle"
    ? session.sheet.characterId
    : session.characterId;
}
