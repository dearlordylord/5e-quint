// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SPECIES-DWARF-STONECUNNING species_dwarf_stonecunning
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.ongoing-feature-sense-grant
import {
  combatantId,
  combatantSightOfTarget,
  discoverBattleActs,
  resolveBattleSubject,
  type AvailableBattleAct,
  type ObserverLocationSpatialFacts,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import {
  classUnitId,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import { completeSupportedProgressionDraft } from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterResources,
  characterSheet,
  monsterBattleInput,
  requireCharacterCombatant,
  requireResolved,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const dwarfId = combatantId("combatant:dwarf");
const opponentId = combatantId("opponent");

/** A real-catalog Dwarf Fighter of `level`, beside a Skeleton. */
function dwarfSession(level: number) {
  const fighter = classUnitId(unitId("class_fighter"));
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:dwarf-stonecunning-${level}`,
    unitLibrary,
    speciesUnitId: unitId("species_dwarf"),
    progression: {
      startingClass: fighter,
      advancements: Array.from({ length: level - 1 }, () => ({
        classUnitId: fighter,
        hitPointRule: { tag: "fixedHigherLevelGain" as const },
      })),
    },
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Dwarf creation: ${result.tag}`);
  return battleSessionFromSheets({
    battleIdText: `battle:dwarf-stonecunning-${level}`,
    characters: [
      characterSheet({
        characterIdText: `character:dwarf-stonecunning-${level}`,
        combatantId: dwarfId,
        build: result.build,
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        opponentId,
        10,
        srdStatBlock(statBlockId("stat_block_skeleton")),
      ),
    ],
  });
}

type DwarfSession = ReturnType<typeof dwarfSession>;

function stonecunningRef(session: DwarfSession) {
  return session.context.characters
    .get(dwarfId)
    ?.unitProcedureOwnership.find(
      (entry) => entry.unitId === "species_dwarf_stonecunning",
    )?.procedureRef;
}

function stonecunningAct(
  session: DwarfSession,
): AvailableBattleAct | undefined {
  const ref = stonecunningRef(session);
  return discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.procedureRef === ref,
  );
}

function usesRemaining(session: DwarfSession): number | undefined {
  const poolRef = session.context.characters
    .get(dwarfId)
    ?.resourceOwnership.find(
      ({ unit }) => unit.id === "species_dwarf_stonecunning",
    )?.resourcePoolRef;
  const pool = characterResources(
    requireCharacterCombatant(session.state, dwarfId),
  ).find((resource) => resource.resourcePoolRef === poolRef);
  return pool?.usesRemaining === undefined
    ? undefined
    : Number(pool.usesRemaining);
}

/** The Dwarf after spending its Bonus Action on Stonecunning. */
function afterStonecunning(session: DwarfSession): DwarfSession {
  const act = stonecunningAct(session);
  if (act === undefined) throw new Error("Expected the Stonecunning act.");
  const used = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
  );
  return battleRuntimeSessionForTest({
    context: session.context,
    state: used.state,
  });
}

// The Skeleton stands 30 feet away behind a wall, on the same floor.
const BEHIND_A_WALL: ObserverLocationSpatialFacts = {
  distanceFeet: movementFeet(30),
  cover: "total",
  hasSightLine: false,
  illumination: "brightLight",
  sharedSurfaceContact: true,
};

function locates(
  session: DwarfSession,
  spatial: ObserverLocationSpatialFacts,
): string {
  return combatantSightOfTarget({
    session,
    observerId: dwarfId,
    targetId: opponentId,
    spatial,
  }).tag;
}

// .references/srd-5.2.1/character-origins.md:176-178 (Stonecunning): "As a
// Bonus Action, you gain Tremorsense with a range of 60 feet for 10 minutes.
// You must be on a stone surface or touching a stone surface to use this
// Tremorsense. [...] You can use this Bonus Action a number of times equal to
// your Proficiency Bonus, and you regain all expended uses when you finish a
// Long Rest."
describe("Dwarf Stonecunning real-catalog SDK handoff", () => {
  test.each([
    { level: 1, uses: 2 },
    { level: 5, uses: 3 },
  ])(
    "a level $level Dwarf has $uses uses of Stonecunning",
    ({ level, uses }) => {
      const session = dwarfSession(level);
      expect(stonecunningAct(session)).toBeDefined();
      expect(usesRemaining(session)).toBe(uses);
    },
  );

  test("the Bonus Action spends one use, and the act is gone for the turn", () => {
    const session = afterStonecunning(dwarfSession(1));
    expect(usesRemaining(session)).toBe(1);
    expect(session.state.currentTurnResources.currentHasBonusAction).toBe(
      false,
    );
    expect(stonecunningAct(session)).toBeUndefined();
  });

  test("Tremorsense locates a creature behind a wall within 60 feet only while the Dwarf touches stone", () => {
    const before = dwarfSession(1);
    expect(
      locates(before, { ...BEHIND_A_WALL, observerTouchingStone: true }),
    ).toBe("notLocated");
    const session = afterStonecunning(before);
    expect(
      locates(session, { ...BEHIND_A_WALL, observerTouchingStone: true }),
    ).toBe("byTremorsense");
    expect(locates(session, BEHIND_A_WALL)).toBe("notLocated");
    expect(
      locates(session, {
        ...BEHIND_A_WALL,
        distanceFeet: movementFeet(60),
        observerTouchingStone: true,
      }),
    ).toBe("byTremorsense");
    expect(
      locates(session, {
        ...BEHIND_A_WALL,
        sharedSurfaceContact: false,
        observerTouchingStone: true,
      }),
    ).toBe("notLocated");
    expect(
      locates(session, {
        ...BEHIND_A_WALL,
        distanceFeet: movementFeet(65),
        observerTouchingStone: true,
      }),
    ).toBe("notLocated");
  });
});
