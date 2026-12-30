// KERNEL-COVERAGE: parity-witness BATTLE.SPELL_ACCESS.SOURCE_SCOPED_CASTING
import { classLevel, type SpellSlotPool } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";

import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import {
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  characterBattleFeatureInitForTest,
  characterSpellInvocationRefForProcedureRefForTest,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  goblinAttackSubject,
  goblinId,
  innateSorceryResource,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  spellRecord,
  startBattle,
  startBattleSessionRight,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { CharacterBattleSpellSlotInit } from "./character-battle-resources.ts";
import {
  discoverBattleActCandidates,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleFill,
  type BattleState,
} from "./index.ts";
import {
  casterClass,
  castsOf,
  twoClassCaster,
  type Session,
} from "./two-class-spellcasting.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  FAILED_SAVE,
  releasedAtFailedSave,
} from "./readied-spell-trigger.test-support.ts";

const twoSpellSlots = {
  slotPool: "spellcasting",
  spellLevel: 1,
  count: 2,
} as const;
const onePactSlot = { slotPool: "pactMagic", spellLevel: 1, count: 1 } as const;
const BOTH_POOLS = [twoSpellSlots, onePactSlot] as const;

/** The invocations that cast the spell with a slot, one for each procedure. */
function slotCastsOf(session: Session, spellId: string) {
  const casts = castsOf(session, spellId).filter(
    ({ invocation }) => invocation.tag === "spellSlot",
  );
  return [
    ...new Map(
      casts.map(({ procedureRef, invocation }) => [procedureRef, invocation]),
    ).values(),
  ];
}

/** A Warlock / Wizard with two level 1 Spell Slots and one Pact Slot. */
function warlockWizard(
  spells: {
    readonly warlock?: readonly string[];
    readonly wizard?: readonly string[];
  } = {},
  spellSlots: readonly CharacterBattleSpellSlotInit[] = BOTH_POOLS,
  seed: Parameters<typeof twoClassCaster>[2] = {},
) {
  return twoClassCaster(
    casterClass("warlock", 1, {
      preparedSpells: (spells.warlock ?? []).map(spellRecord),
    }),
    casterClass("wizard", 3, {
      preparedSpells: (spells.wizard ?? []).map(spellRecord),
    }),
    seed,
    { spellSlots },
  );
}

function spellSlotsOf(state: BattleState) {
  const caster = state.combatants.get(fighterId);
  return caster?.origin.kind === "character"
    ? caster.origin.spellcasting?.spellSlots
    : undefined;
}

function castFrom(session: Session, spellId: string, slotPool: SpellSlotPool) {
  const cast = castsOf(session, spellId).find(
    ({ invocation }) =>
      invocation.tag === "spellSlot" && invocation.slotPool === slotPool,
  );
  if (cast === undefined) throw new Error(`Expected a ${slotPool} cast.`);
  return cast;
}

function savedAndRestored(
  session: Session,
  transaction: Parameters<typeof retainBattleRuntimeContinuation>[1] = null,
) {
  return Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(
        Result.getOrThrow(
          retainBattleRuntimeContinuation(session, transaction),
        ),
      ),
    ),
  );
}

test("each class's spell is offered with a slot from either pool", () => {
  const session = startBattleSessionRight(
    warlockWizard({ warlock: ["charm_person"], wizard: ["burning_hands"] }),
  );

  for (const [spellId, className] of [
    ["charm_person", "warlock"],
    ["burning_hands", "wizard"],
  ] as const) {
    expect(slotCastsOf(session, spellId)).toMatchObject(
      (["spellcasting", "pactMagic"] as const).map((slotPool) => ({
        tag: "spellSlot",
        slotLevel: 1,
        slotPool,
        source: { tag: "classSpellcasting", className },
      })),
    );
  }
});

test("a spent Pact Slot is no longer offered, while the Spell Slots still are", () => {
  const session = startBattleSessionRight(
    twoClassCaster(
      casterClass("warlock", 1, {
        preparedSpells: [spellRecord("charm_person")],
      }),
      casterClass("wizard", 3),
      {},
      {
        spellSlots: BOTH_POOLS,
        spellSlotExpenditures: [
          { slotPool: "spellcasting", spellLevel: 1, expended: 1 },
          { slotPool: "pactMagic", spellLevel: 1, expended: 1 },
        ],
      },
    ),
  );

  expect(slotCastsOf(session, "charm_person")).toMatchObject([
    { slotPool: "spellcasting" },
  ]);
});

test.each([
  { slotPool: "spellcasting", spent: [1, 0] },
  { slotPool: "pactMagic", spent: [0, 1] },
] as const)(
  "a readied spell keeps its $slotPool slot through a saved battle until its release",
  ({ slotPool, spent }) => {
    const session = startBattleSessionRight(
      warlockWizard({ wizard: ["burning_hands"] }),
    );
    const { procedureRef } = castFrom(session, "burning_hands", slotPool);
    const readied = requireResolved(
      resolveReadySpellForTest({
        state: session.state,
        actorId: fighterId,
        procedureRef,
        trigger: FAILED_SAVE,
      }),
    );
    const restored = savedAndRestored(
      battleRuntimeSessionForTest({
        state: readied.state,
        context: session.context,
      }),
    ).session;
    const { state, subject } = releasedAtFailedSave(
      requireResolved(endTurn({ state: restored.state, actorId: fighterId }))
        .state,
      fighterId,
    );
    expect(subject.procedureRef).toBe(procedureRef);

    expect(
      characterSpellInvocationRefForProcedureRefForTest(
        restored,
        fighterId,
        procedureRef,
      ),
    ).toMatchObject({ tag: "spellSlot", slotPool });
    requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "savingThrowOutcome",
    );
    expect(spellSlotsOf(state)).toEqual([
      { ...twoSpellSlots, expended: spent[0] },
      { ...onePactSlot, expended: spent[1] },
    ]);
  },
);

test.each([
  { slotPool: "spellcasting", spent: [1, 0] },
  { slotPool: "pactMagic", spent: [0, 1] },
] as const)(
  "a Reaction spell chosen with a $slotPool slot expends that slot after a saved interruption",
  ({ slotPool, spent }) => {
    const session = startBattleSessionRight(
      warlockWizard({ wizard: ["shield"] }),
    );
    const goblinTurn = battleRuntimeSessionForTest({
      state: requireResolved(
        endTurn({ state: session.state, actorId: fighterId }),
      ).state,
      context: session.context,
    });
    const subject = goblinAttackSubject(goblinTurn.state, "Scimitar");
    const attack = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: goblinTurn.state, subject, fills });
    const target = attackTargetFill(
      requireHole(attack([]), "targetChoice"),
      goblinId,
      fighterId,
    );
    const attackRoll = attackRollFill(
      requireHole(attack([target]), "attackRoll"),
      { total: 18, naturalD20: 14 },
    );
    const interrupted = settleBattleRuntimeTransaction({
      session: goblinTurn,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [target, attackRoll],
      },
    });
    if (
      interrupted.tag !== "needsHoles" ||
      interrupted.resolution.envelope.frontier.kind !== "interruptDecision"
    ) {
      throw new Error("Expected the hit to offer Shield.");
    }
    const { decisionHole } = interrupted.resolution.envelope.frontier;
    const restored = savedAndRestored(
      interrupted.resolution.session,
      interrupted.transaction,
    );
    const choices =
      battleFrontierInterruptDecisionForState(
        restored.session.state,
      )?.choices.flatMap((choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "castTriggeredReactionSpell"
          ? [choice.subject.procedureRef]
          : [],
      ) ?? [];
    expect(choices).toHaveLength(2);
    const procedureRef = choices.find((ref) => {
      const invocation = characterSpellInvocationRefForProcedureRefForTest(
        restored.session,
        fighterId,
        ref,
      );
      return invocation.tag === "spellSlot" && invocation.slotPool === slotPool;
    });
    if (procedureRef === undefined) {
      throw new Error(`Expected Shield from a ${slotPool} slot.`);
    }

    const resolved = settleBattleRuntimeTransaction({
      ...restored,
      operation: {
        kind: "interruptDecision",
        fill: {
          kind: "interruptDecision",
          holeId: decisionHole.holeId,
          value: {
            kind: "resolve",
            responderId: fighterId,
            choice: {
              kind: "castTriggeredReactionSpell",
              procedureRef,
              fills: [],
            },
          },
        },
      },
    });
    if (resolved.tag === "invalid")
      throw new Error(resolved.resolution.message);
    expect(spellSlotsOf(resolved.resolution.session.state)).toEqual([
      { ...twoSpellSlots, expended: spent[0] },
      { ...onePactSlot, expended: spent[1] },
    ]);
  },
);

test("a cast from one pool uses up the turn's Spell Slot for both pools", () => {
  const session = startBattleSessionRight(
    warlockWizard({ wizard: ["burning_hands", "expeditious_retreat"] }),
  );
  const { procedureRef } = castFrom(
    session,
    "expeditious_retreat",
    "pactMagic",
  );
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: {
        tag: "bonusActionDashSpell",
        actorId: fighterId,
        procedureRef,
        speedKind: "walk",
        mode: { tag: "cast" },
      },
      fills: [],
    }),
  );
  const slotPoolsOffered = (offeredIn: BattleState) =>
    slotCastsOf(
      battleRuntimeSessionForTest({
        state: offeredIn,
        context: session.context,
      }),
      "burning_hands",
    ).map((invocation) =>
      invocation.tag === "spellSlot" ? invocation.slotPool : undefined,
    );

  // The Bonus Action cast leaves the Action and both Spell Slots, so only the
  // turn's limit refuses Burning Hands, until the caster's next turn.
  expect(slotPoolsOffered(state)).toEqual([]);
  const goblinTurn = requireResolved(endTurn({ state, actorId: fighterId }));
  const nextTurn = requireResolved(
    endTurn({ state: goblinTurn.state, actorId: goblinId }),
  );
  expect(slotPoolsOffered(nextTurn.state)).toEqual(["spellcasting"]);
});

test("a feature use can be restored with a slot from either pool", () => {
  const innateSorcery = innateSorceryResource({ usesRemaining: 0 });
  const session = startBattleSessionRight(
    warlockWizard({}, undefined, {
      resources: [innateSorcery],
      spellSlotForFeatureUseExchanges: [
        { resourceUnitId: innateSorcery.unit.id },
      ],
    }),
  );
  const exchanges = discoverBattleActCandidates(session.state).flatMap(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "exchangeSpellSlotForFeatureUse"
        ? [subject]
        : [],
  );

  expect(exchanges).toMatchObject([
    { spellSlotPool: "spellcasting", spellSlotLevel: 1 },
    { spellSlotPool: "pactMagic", spellSlotLevel: 1 },
  ]);
  const pactExchange = exchanges[1];
  if (pactExchange === undefined) throw new Error("Expected the Pact Slot.");
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: pactExchange,
      fills: [],
    }),
  );
  expect(spellSlotsOf(state)).toEqual([
    { ...twoSpellSlots, expended: 0 },
    { ...onePactSlot, expended: 1 },
  ]);
});

// RAW: .references/srd-5.2.1/classes.md:2966, "Disciple of Life": "When a spell
// you cast with a spell slot restores Hit Points to a creature, that creature
// regains additional Hit Points on the turn you cast the spell. The additional
// Hit Points equal 2 plus the spell slot's level." classes.md:8982: "Pact Magic
// spell slots".
test.each(["spellcasting", "pactMagic"] as const)(
  "Disciple of Life adds to a Cure Wounds cast with a %s slot",
  (slotPool) => {
    const discipleOfLife = unitLibrary.requireUnit("cleric_disciple_of_life");
    const classLevels = [
      { className: "cleric", level: classLevel(3) },
      { className: "warlock", level: classLevel(1) },
    ] as const;
    const session = startBattleSessionRight(
      twoClassCaster(
        casterClass("cleric", 1, {
          preparedSpells: [spellRecord("cure_wounds")],
        }),
        casterClass("warlock", 3),
        {
          classLevels,
          currentHp: 1,
          maxHp: 40,
          unitFeatures: [
            characterBattleFeatureInitForTest(discipleOfLife, classLevels),
          ],
        },
        { spellSlots: BOTH_POOLS },
      ),
    );
    const subject = {
      tag: "actionSpell",
      actorId: fighterId,
      procedureRef: castFrom(session, "cure_wounds", slotPool).procedureRef,
      mode: { tag: "cast" },
    } as const;
    const cast = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state: session.state, subject, fills });
    const target = spellTargetFill(
      requireHole(cast([]), "targetChoice"),
      "cure_wounds",
      fighterId,
      fighterId,
    );
    const dice = damageRollFillWithGroups(
      requireHole(cast([target]), "rolledDice"),
      [[1, 1]],
    );
    const { state } = requireResolved(cast([target, dice]));

    // 2d8 and the Cleric's Wisdom +1, then 2 and the slot's level.
    expect(Number(state.combatants.get(fighterId)?.hp)).toBe(
      1 + (2 + 1) + (2 + 1),
    );
  },
);

test("a slot level occurs once in each pool", () => {
  const repeated = startBattle(warlockWizard({}, [onePactSlot, onePactSlot]));
  expect(
    Result.isFailure(repeated) &&
      battleInitializationIssueMessage(repeated.failure),
  ).toContain("Spell Slot levels must be unique within a slot pool.");
});

test("Pact Magic slots need a Warlock level and are all of one level", () => {
  const issueWith = (init: Parameters<typeof startBattle>[0]) => {
    const started = startBattle(init);
    return Result.isFailure(started)
      ? battleInitializationIssueMessage(started.failure)
      : null;
  };
  expect(issueWith(warlockWizard({}, [onePactSlot]))).toBeNull();

  expect(
    issueWith(
      twoClassCaster(
        casterClass("cleric", 1),
        casterClass("wizard", 3),
        {},
        { spellSlots: BOTH_POOLS },
      ),
    ),
  ).toContain("Pact Magic slots require a Warlock level.");
  expect(
    issueWith(
      warlockWizard({}, [onePactSlot, { ...onePactSlot, spellLevel: 2 }]),
    ),
  ).toContain("Pact Magic slots must all be of the same level.");
});
