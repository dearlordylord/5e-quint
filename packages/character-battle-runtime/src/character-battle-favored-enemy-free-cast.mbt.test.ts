// KERNEL-COVERAGE: parity-witness CHARACTER.BATTLE.HANDOFF.SETTLEMENT SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE

import {
  battleActSpellPresentation,
  characterBattleResourceIsUseCount,
  characterBattleResourceMaxUses,
  discoverBattleActs,
  resolveBattleRuntimeSubject,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import {
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  startLongRest,
  startShortRest,
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_SHORT_REST_TICKS,
} from "@dnd/character-sheet-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";

import { settleCharacterSheetFromBattle } from "./index.ts";
import {
  castFavoredEnemyMark,
  discoverFavoredEnemyCast,
  endFavoredEnemyMark,
  favoredEnemyMark,
  favoredEnemyMarkSpellId,
  preyId,
  ranger,
  rangerId,
} from "./ranger-hunter-sdk.test-support.ts";
import {
  battleSessionFromSheets,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const driverSchema = {
  init: {},
  castAndSettle: {},
  completeShortRest: {},
  completeLongRest: {},
  step: {},
} as const;

type ReplayState = {
  readonly capacity: number;
  readonly remaining: number;
  readonly freeCastExpended: number;
  readonly spellSlotsExpended: number;
};

function rangerOrigin(session: BattleRuntimeSession) {
  const origin = session.state.combatants.get(rangerId)?.origin;
  if (origin?.kind !== "character") throw new Error("Expected Ranger caster.");
  return origin;
}

function project(
  session: BattleRuntimeSession,
  sheet: ReturnType<typeof ranger>["sheet"],
): ReplayState {
  const origin = rangerOrigin(session);
  const ownership = session.context.characters
    .get(rangerId)
    ?.resourceOwnership.find(
      ({ unit }) => unit.id === favoredEnemyMark.sourceUnitId,
    );
  if (ownership === undefined) {
    throw new Error("Expected Favored Enemy ownership.");
  }
  const pool = origin.resources.find(
    (resource) => resource.resourcePoolRef === ownership.resourcePoolRef,
  );
  const capacity = characterBattleResourceMaxUses({
    unit: ownership.unit,
    classLevels: origin.classLevels,
  });
  if (
    pool === undefined ||
    !characterBattleResourceIsUseCount(pool) ||
    pool.usesRemaining === undefined ||
    capacity === undefined
  ) {
    throw new Error("Expected a finite Favored Enemy pool.");
  }

  const access = Result.getOrThrow(
    characterSheetResources(sheet, unitLibrary),
  ).find(
    (resource) =>
      resource.tag === "spellAccessFreeCast" &&
      resource.sourceUnitId === favoredEnemyMark.sourceUnitId &&
      resource.spellId === favoredEnemyMark.spellId,
  );
  if (access === undefined)
    throw new Error("Expected keyed sheet Spell Access.");
  expect(access.count).toBe(capacity);
  return {
    capacity,
    remaining: pool.usesRemaining,
    freeCastExpended: access.expended,
    spellSlotsExpended:
      sheet.spellSlotExpenditures?.reduce(
        (total, slot) => total + slot.expended,
        0,
      ) ?? 0,
  };
}

function createDriver({
  reenterAfterSettlement,
}: {
  readonly reenterAfterSettlement: boolean;
}) {
  return defineDriver(driverSchema, () => {
    const fixture = ranger("escape_the_horde", 5);
    let sheet = fixture.sheet;
    let encounterNumber = 0;
    function startEncounter() {
      encounterNumber += 1;
      return battleSessionFromSheets({
        battleIdText: `battle:favored-enemy-replay:${encounterNumber}`,
        characters: [{ ...fixture, sheet }],
        monsters: [
          monsterBattleInput(
            preyId,
            10,
            srdStatBlock(statBlockId("stat_block_skeleton")),
          ),
        ],
      });
    }
    let session = startEncounter();
    const initialBattleSlots = rangerOrigin(session).spellcasting?.spellSlots;

    function settle() {
      return Result.getOrThrow(
        settleCharacterSheetFromBattle({
          sheet,
          battleSession: session,
          combatantId: rangerId,
          unitLibrary,
        }),
      );
    }

    function advanceToRangerTurn() {
      for (const actorId of [rangerId, preyId]) {
        const result = resolveBattleRuntimeSubject({
          session,
          subject: { tag: "runtimeCommand", command: "endTurn", actorId },
          fills: [],
        });
        if (result.tag !== "resolved") {
          throw new Error(
            `Expected end turn for ${actorId}: ${JSON.stringify(result)}`,
          );
        }
        session = result.session;
      }
    }

    return {
      init: () => {
        sheet = fixture.sheet;
        session = startEncounter();
      },
      castAndSettle: () => {
        session = endFavoredEnemyMark(castFavoredEnemyMark(session));
        sheet = settle();
        expect(settle().resourceExpenditures).toEqual(
          sheet.resourceExpenditures,
        );
        expect(sheet.spellSlotExpenditures).toEqual(
          fixture.sheet.spellSlotExpenditures,
        );
        expect(rangerOrigin(session).spellcasting?.spellSlots).toEqual(
          initialBattleSlots,
        );
        if (reenterAfterSettlement) {
          const settled = project(session, sheet);
          expect(sheet.resourceExpenditures).toEqual([
            { ...favoredEnemyMark, expended: settled.freeCastExpended },
          ]);
          session = startEncounter();
          expect(project(session, sheet)).toEqual(settled);
          expect(rangerOrigin(session).spellcasting?.spellSlots).toEqual(
            initialBattleSlots,
          );
          return;
        }
        advanceToRangerTurn();
      },
      completeShortRest: () => {
        expect(discoverFavoredEnemyCast(session)).toBeUndefined();
        expect(
          discoverBattleActs(session).some((act) => {
            const invocation = battleActSpellPresentation(act)?.invocation;
            return (
              act.subject.tag === "bonusActionSpell" &&
              act.subject.actorId === rangerId &&
              invocation?.tag === "spellSlot" &&
              invocation.spellId === favoredEnemyMarkSpellId
            );
          }),
        ).toBe(true);
        if (reenterAfterSettlement) {
          const exhausted = settle();
          expect(exhausted.resourceExpenditures).toEqual(
            sheet.resourceExpenditures,
          );
          expect(exhausted.spellSlotExpenditures).toEqual(
            sheet.spellSlotExpenditures,
          );
          sheet = exhausted;
        }

        const rest = Result.getOrThrow(startShortRest({ sheet }));
        const completion = Result.getOrThrow(
          finishShortRest({
            rest,
            restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
          }),
        );
        sheet = Result.getOrThrow(
          completeShortRest({ completion, unitLibrary }),
        );
        session = startEncounter();
        expect(discoverFavoredEnemyCast(session)).toBeUndefined();
      },
      completeLongRest: () => {
        const rest = Result.getOrThrow(
          startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
        );
        const completion = Result.getOrThrow(
          finishLongRest({
            rest,
            restedTicks: CHARACTER_SHEET_LONG_REST_BASE_TICKS,
          }),
        );
        sheet = Result.getOrThrow(
          completeLongRest({ completion, unitLibrary }),
        );
        session = startEncounter();
        expect(discoverFavoredEnemyCast(session)).toBeDefined();
      },
      step: () => {},
      getState: () => project(session, sheet),
    };
  });
}

function normalizeQuintState(raw: unknown): ReplayState {
  function record(value: unknown): Readonly<Record<string, unknown>> {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      throw new Error("Expected Quint record.");
    }
    return Object.fromEntries(Object.entries(value));
  }

  const state = record(record(raw)["qState"]);
  function integer(field: keyof ReplayState): number {
    const value = state[field];
    if (typeof value === "bigint") return Number(value);
    if (typeof value === "number") return value;
    throw new Error(`Expected Quint integer ${field}.`);
  }

  return {
    capacity: integer("capacity"),
    remaining: integer("remaining"),
    freeCastExpended: integer("freeCastExpended"),
    spellSlotsExpended: integer("spellSlotsExpended"),
  };
}

test.each([
  {
    name: "replays three Favored Enemy casts, settlement, and rest recovery",
    reenterAfterSettlement: false,
  },
  {
    name: "replays Favored Enemy expenditure across fresh encounters",
    reenterAfterSettlement: true,
  },
])(
  "$name",
  async ({ reenterAfterSettlement }) => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "character-battle-favored-enemy-free-cast.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createDriver({ reenterAfterSettlement }),
      maxSteps: 5,
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
