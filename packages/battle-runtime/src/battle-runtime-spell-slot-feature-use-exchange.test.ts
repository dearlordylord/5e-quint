// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.spell-slot-feature-use-exchange
import { Result } from "effect";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { describe, expect, test } from "vitest";

import {
  battleId,
  characterSeed,
  discoverBattleActCandidates,
  fighterId,
  goblinId,
  innateSorceryResource,
  requireResolved,
  resolveBattleSubject,
  resourceCount,
  startBattle,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { BattleState } from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleResourcePoolExecutionRef,
} from "./identity.ts";
import { unitId } from "@dnd/shared/game-facts";
import { NonNegativeInteger, spellSlotLevel } from "@dnd/shared/types";
import { spellSlotFeatureUseExchangeAdmission } from "./battle-reducer/spell-slot-feature-use-exchange.ts";

const innateSorcery = unitId("sorcerer_innate_sorcery");

function exchangeSeed(input: {
  readonly initiative?: number;
  readonly usesRemaining: number;
  readonly slotCount: number;
  readonly incapacitated?: true;
}) {
  return characterSeed({
    initiative: input.initiative ?? 20,
    ...(input.incapacitated === undefined
      ? {}
      : { conditions: ["incapacitated"] as const }),
    classLevels: [
      { className: "sorcerer", level: 5 },
      { className: "wizard", level: 1 },
    ],
    resources: [innateSorceryResource({ usesRemaining: input.usesRemaining })],
    spellcasting: wizardSpellcasting({
      spellSlots: [{ spellLevel: 1, count: input.slotCount }],
    }),
    spellSlotForFeatureUseExchanges: [{ resourceUnitId: innateSorcery }],
  });
}

function exchangeSession(input: {
  readonly usesRemaining: number;
  readonly slotCount: number;
  readonly characterInitiative?: number;
  readonly incapacitated?: true;
}) {
  return startBattleSessionRight({
    battleId: battleId("battle-spell-slot-feature-use-exchange"),
    combatants: [
      exchangeSeed({
        usesRemaining: input.usesRemaining,
        slotCount: input.slotCount,
        ...(input.incapacitated === undefined
          ? {}
          : { incapacitated: input.incapacitated }),
        ...(input.characterInitiative === undefined
          ? {}
          : { initiative: input.characterInitiative }),
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
}

function exchangeSubject(session: BattleRuntimeSession) {
  const resourcePoolRef = session.context.characters
    .get(fighterId)
    ?.resourceOwnership.find(
      ({ unit }) => unit.id === innateSorcery,
    )?.resourcePoolRef;
  if (resourcePoolRef === undefined) throw new Error("Expected the pool.");
  return {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "exchangeSpellSlotForFeatureUse",
    resourcePoolRef,
    spellSlotLevel: spellSlotLevel(1),
    spellSlotPool: "spellcasting",
  } as const satisfies BattleSubject;
}

function exchangeActs(session: BattleRuntimeSession) {
  return discoverBattleActCandidates(session.state).filter(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "exchangeSpellSlotForFeatureUse",
  );
}

function characterOrigin(session: BattleRuntimeSession, state = session.state) {
  const character = state.combatants.get(fighterId);
  if (character?.origin.kind !== "character") {
    throw new Error("Expected the character.");
  }
  return character.origin;
}

describe("Spell Slot for feature use exchange", () => {
  test("gives one use for an unexpended Spell Slot and marks the turn", () => {
    const session = exchangeSession({ usesRemaining: 0, slotCount: 1 });
    const subject = exchangeSubject(session);
    expect(exchangeActs(session).map((act) => act.subject)).toEqual([subject]);

    const after = requireResolved(
      resolveBattleSubject({ state: session.state, subject, fills: [] }),
    ).state;
    const origin = characterOrigin(session, after);
    expect(origin.resources[0]?.usesRemaining).toBe(1);
    expect(origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 1, count: 1, expended: 1 },
    ]);
    expect(origin.spellSlotForFeatureUseExchanges).toEqual([
      expect.objectContaining({ madeInRound: 1 }),
    ]);
    expect(after.currentTurnResources.actionResources).toEqual(
      session.state.currentTurnResources.actionResources,
    );
  });

  test.each([
    {
      label: "with a use left",
      usesRemaining: 1,
      slotCount: 1,
      message: "The exchange needs the feature to have no uses left.",
    },
    {
      label: "without an unexpended slot of that level",
      usesRemaining: 0,
      slotCount: 0,
      message: "The character has no unexpended Spell Slot of that level.",
    },
  ])("is refused $label", ({ usesRemaining, slotCount, message }) => {
    const session = exchangeSession({ usesRemaining, slotCount });
    expect(exchangeActs(session)).toEqual([]);
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: exchangeSubject(session),
        fills: [],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject", message });
  });

  test("is refused for a resource without an exchange and with fills", () => {
    const session = exchangeSession({ usesRemaining: 0, slotCount: 1 });
    const subject = exchangeSubject(session);
    const withoutExchange: BattleSubject = {
      ...subject,
      resourcePoolRef: battleResourcePoolExecutionRef(
        battleCharacterExecutionScopeRef(
          battleId("battle-spell-slot-feature-use-exchange"),
          fighterId,
          battleExecutionScopeOrdinal(0),
        ),
        NonNegativeInteger(9),
      ),
    };
    expect(
      resolveBattleSubject({
        state: session.state,
        subject: withoutExchange,
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The character has no such Spell Slot exchange.",
    });
    expect(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [{ kind: "endTurnHoleFillForTest" } as never],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "A Spell Slot exchange takes no fills.",
    });
  });

  test("is offered and made under Command's Halt, since it takes no action", () => {
    const session = exchangeSession({ usesRemaining: 0, slotCount: 1 });
    const halted: BattleState = {
      ...session.state,
      currentTurnResources: {
        ...session.state.currentTurnResources,
        compelledHalt: { kind: "compelledHalt" },
      },
    };
    const subject = exchangeSubject(session);
    expect(
      discoverBattleActCandidates(halted)
        .map((act) => act.subject)
        .filter(
          (candidate) =>
            candidate.tag === "runtimeCommand" &&
            candidate.command === "exchangeSpellSlotForFeatureUse",
        ),
    ).toEqual([subject]);
    const after = requireResolved(
      resolveBattleSubject({ state: halted, subject, fills: [] }),
    ).state;
    expect(characterOrigin(session, after).resources[0]?.usesRemaining).toBe(1);
  });

  test("is refused while the character can't act", () => {
    const incapacitated = exchangeSession({
      usesRemaining: 0,
      slotCount: 1,
      incapacitated: true,
    });
    expect(exchangeActs(incapacitated)).toEqual([]);
    expect(
      resolveBattleSubject({
        state: incapacitated.state,
        subject: exchangeSubject(incapacitated),
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "A creature that can't act can't make this exchange.",
    });
  });

  test("is refused a second time in the same turn, off the character's turn, and for a stat block", () => {
    const session = exchangeSession({ usesRemaining: 0, slotCount: 2 });
    const subject = exchangeSubject(session);
    const after = requireResolved(
      resolveBattleSubject({ state: session.state, subject, fills: [] }),
    ).state;
    const character = after.combatants.get(fighterId);
    if (character?.origin.kind !== "character") {
      throw new Error("Expected the character.");
    }
    const spentAgain = {
      ...after,
      combatants: new Map(after.combatants).set(fighterId, {
        ...character,
        origin: {
          ...character.origin,
          resources: character.origin.resources.map((resource) =>
            resource.usesRemaining === undefined
              ? resource
              : { ...resource, usesRemaining: resourceCount(0) },
          ),
        },
      }),
    };
    expect(
      resolveBattleSubject({ state: spentAgain, subject, fills: [] }),
    ).toMatchObject({
      tag: "invalid",
      message: "The character already made this exchange this turn.",
    });

    const statBlockFirst = startBattleSessionRight({
      battleId: battleId("battle-spell-slot-feature-use-exchange-stat-block"),
      combatants: [
        exchangeSeed({ initiative: 5, usesRemaining: 0, slotCount: 1 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const goblin = statBlockFirst.state.combatants.get(goblinId);
    const fighter = statBlockFirst.state.combatants.get(fighterId);
    if (goblin === undefined || fighter === undefined) {
      throw new Error("Expected both combatants.");
    }
    const ref = exchangeSubject(statBlockFirst);
    expect(
      spellSlotFeatureUseExchangeAdmission(
        statBlockFirst.state,
        fighter,
        ref.resourcePoolRef,
        { slotPool: "spellcasting", slotLevel: spellSlotLevel(1) },
      ),
    ).toEqual(Result.fail("A creature makes this exchange on its own turn."));
    expect(
      spellSlotFeatureUseExchangeAdmission(
        statBlockFirst.state,
        goblin,
        ref.resourcePoolRef,
        { slotPool: "spellcasting", slotLevel: spellSlotLevel(1) },
      ),
    ).toEqual(Result.fail("Only a character has a Spell Slot exchange."));
  });

  test("admission needs spellcasting, one exchange per resource and a limited use-count resource", () => {
    const start = (seed: Parameters<typeof characterSeed>[0]) => {
      const result = startBattle({
        battleId: battleId("battle-spell-slot-feature-use-exchange-admission"),
        combatants: [
          characterSeed(seed),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      return Result.isFailure(result)
        ? battleInitializationIssueMessage(result.failure)
        : "started";
    };
    const base = {
      initiative: 20,
      classLevels: [
        { className: "sorcerer", level: 5 },
        { className: "wizard", level: 1 },
      ] as const,
      resources: [innateSorceryResource({ usesRemaining: 0 })],
    };
    expect(
      start({
        ...base,
        spellSlotForFeatureUseExchanges: [{ resourceUnitId: innateSorcery }],
      }),
    ).toContain("A Spell Slot exchange requires the character's spellcasting.");
    expect(
      start({
        ...base,
        spellcasting: wizardSpellcasting(),
        spellSlotForFeatureUseExchanges: [
          { resourceUnitId: innateSorcery },
          { resourceUnitId: innateSorcery },
        ],
      }),
    ).toContain("A resource's Spell Slot exchange must be named once.");
    expect(
      start({
        ...base,
        resources: [],
        spellcasting: wizardSpellcasting(),
        spellSlotForFeatureUseExchanges: [{ resourceUnitId: innateSorcery }],
      }),
    ).toContain(
      "A Spell Slot exchange requires its limited use-count resource.",
    );
  });
});
