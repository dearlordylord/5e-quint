// Mirror Image's duplicates are rolled at a spell attack's hit, before the
// Reactions to that hit. A Reaction can turn the hit into a miss, or lower the
// roll of a hit that stands: the attack goes on either way, and the duplicates
// aren't rolled again.
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  interruptDecisionFill,
  reactionModifierChoice,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  rolledDiceGroup,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  cantripSpellInvocationRef,
  combatantId,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  fireBoltUnitId,
  mirrorImageUnitId,
  rayOfFrostUnitId,
  scorchingRayUnitId,
  spellCasterId as defenderId,
  spellTargetId as attackerId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const SPELL_ATTACKS = [
  { spellId: fireBoltUnitId, attacks: 1 },
  { spellId: scorchingRayUnitId, attacks: 3 },
  { spellId: "ice_knife", attacks: 1 },
] as const;
type SpellAttack = (typeof SPELL_ATTACKS)[number];

/** Hits the defender's Armor Class of 12, but not once Shield raises it. */
const HIT = { total: 14, naturalD20: 10 } as const;
const MISS = { total: 2, naturalD20: 1 } as const;
const DUPLICATES_MISSED = [[1, 1, 2]] as const;
const DUPLICATE_HIT = [[6, 6, 6]] as const;

const cuttingWords = cuttingWordsAttackOnlyUnit();

/** A bystander who can hold a Readied Ray of Frost for a failed save. */
const watcherId = combatantId("mirror-image-spell-attack-watcher");

/** The attacker's turn, with the defender's three duplicates up. */
function battleWithDuplicates() {
  const session = spellBattle({
    extraTargetIds: [watcherId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(rayOfFrostUnitId)],
      preparedSpells: [],
    }),
    preparedSpells: [spellRecord(mirrorImageUnitId), spellRecord("shield")],
    spellSlots: [
      { spellLevel: 1, count: 1 },
      { spellLevel: 2, count: 1 },
    ],
    casterClassLevels: [{ className: "bard", level: 3 }],
    casterUnitRefs: [
      {
        unit: cuttingWords,
        supportProfiles: ["reactionRollOrDamageReduction"],
      },
    ],
    casterResources: [cuttingWordsResource({ unit: cuttingWords })],
    targetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord(fireBoltUnitId)],
      preparedSpells: [
        spellRecord(scorchingRayUnitId),
        spellRecord("ice_knife"),
      ],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
      ],
    }),
  });
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: spellAct({ session, spellId: mirrorImageUnitId, slotLevel: 2 })
        .subject,
      fills: [],
    }),
  );
  const turn = requireResolved(
    endTurn({ state: cast.state, actorId: defenderId }),
  );
  return battleRuntimeSessionForTest({ ...session, state: turn.state });
}

/** The attacker's next turn, with the watcher's spell held for a failed save. */
function withWatcherReady(session: BattleRuntimeSession): BattleRuntimeSession {
  const pass = (state: BattleState, actorId: CombatantId) =>
    requireResolved(endTurn({ state, actorId })).state;
  const readied = requireResolved(
    resolveReadySpellForTest({
      state: pass(session.state, attackerId),
      actorId: watcherId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        watcherId,
        cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
      ),
      trigger: "saveFailed",
    }),
  );
  return battleRuntimeSessionForTest({
    ...session,
    state: pass(pass(readied.state, watcherId), defenderId),
  });
}

/** The spell cast at the defender, answered one question at a time. */
function castAtDefender(
  { spellId, attacks }: SpellAttack,
  session = battleWithDuplicates(),
) {
  const { subject } = spellAct({ session, spellId });
  let latest: BattleRuntimeTransactionResult | null = null;
  const settle = (operation: BattleRuntimeTransactionOperation) => {
    latest = settleBattleRuntimeTransaction({
      session: latest?.resolution.session ?? session,
      transaction: latest?.tag === "needsHoles" ? latest.transaction : null,
      operation,
    });
    return latest;
  };
  const answer = (...fills: readonly BattleFill[]) =>
    settle({ kind: "ordinarySubject", subject, fills });
  let asked = answer();
  for (let index = 0; index < attacks; index++) {
    asked = answer(
      spellTargetFill(
        requireAsked(asked, "targetChoice"),
        spellId,
        attackerId,
        defenderId,
      ),
    );
  }
  return {
    answer,
    decide: (decision: BattleInterruptDecision) => {
      if (latest === null) throw new Error("Expected a Reaction window.");
      return settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          requireAsked(latest, "interruptDecision"),
          decision,
        ),
      });
    },
    attackRoll: requireAsked(asked, "attackRoll"),
  };
}

type Cast = ReturnType<typeof castAtDefender>;

function askedHoles(
  result: BattleRuntimeTransactionResult,
): readonly BattleHole[] {
  if (result.tag !== "needsHoles") {
    throw new Error(
      `Expected a question, got ${result.tag}${result.tag === "invalid" ? `: ${result.resolution.message}` : ""}.`,
    );
  }
  const { frontier } = result.resolution.envelope;
  return frontier.kind === "interruptDecision"
    ? [frontier.decisionHole]
    : frontier.holes;
}

function requireAsked<Kind extends BattleHole["kind"]>(
  result: BattleRuntimeTransactionResult,
  kind: Kind,
): Extract<BattleHole, { readonly kind: Kind }> {
  const holes = askedHoles(result);
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(
      `Expected ${kind}, got ${holes.map((candidate) => candidate.kind).join()}.`,
    );
  }
  return hole;
}

/** The roll for the duplicates that an attack's hit asks for. */
function duplicateRoll(cast: Cast, attackRoll = cast.attackRoll) {
  const hole = requireAsked(
    cast.answer(attackRollFill(attackRoll, HIT)),
    "rolledDice",
  );
  expect(hole).toMatchObject({
    duplicateHitInterceptionRoll: {
      targetId: defenderId,
      remainingDuplicates: 3,
    },
  });
  return hole;
}

/** The attack hits, no duplicate takes it, and the Reactions to it open. */
function hitPastDuplicates(cast: Cast): BattleState {
  return cast.answer(
    damageRollFillWithGroups(duplicateRoll(cast), DUPLICATES_MISSED),
  ).resolution.session.state;
}

function decline(responderId: CombatantId): BattleInterruptDecision {
  return { kind: "decline", responderId };
}

function castShield(state: BattleState): BattleInterruptDecision {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "castTriggeredReactionSpell",
  );
  if (
    choice?.kind !== "nestedProcedure" ||
    choice.subject.command !== "castTriggeredReactionSpell"
  ) {
    throw new Error("Expected the defender's Shield.");
  }
  return {
    kind: "resolve",
    responderId: defenderId,
    choice: {
      kind: "castTriggeredReactionSpell",
      procedureRef: choice.subject.procedureRef,
      fills: [],
    },
  };
}

function lowerAttackRoll(
  state: BattleState,
  reduction: number,
): BattleInterruptDecision {
  const decision = battleFrontierInterruptDecisionForState(state);
  const choice = reactionModifierChoice(
    decision?.choices ?? [],
    cuttingWords.id,
    "attackRollReduction",
  );
  return {
    kind: "resolve",
    responderId: defenderId,
    choice: {
      kind: "reactionRollOrDamageReduction",
      procedureRef: choice.modifier.procedureRef,
      modifierKind: "attackRollReduction",
      fills: choice.initialHoles.map((hole) => ({
        kind: "rolledDice",
        holeId: hole.holeId,
        value: [rolledDiceGroup([reduction])],
      })),
    },
  };
}

function defender(state: BattleState) {
  const creature = state.combatants.get(defenderId);
  if (creature === undefined) throw new Error("Expected the defender.");
  return {
    hp: Number(creature.hp),
    duplicates: creature.activeEffects.flatMap((effect) =>
      effect.kind === "duplicateHitInterception"
        ? [effect.remainingDuplicates]
        : [],
    ),
  };
}

const UNHURT = defender(battleWithDuplicates().state);

/** What comes after the first attack misses. */
function expectAttackMissed(
  { spellId }: SpellAttack,
  cast: Cast,
  after: BattleRuntimeTransactionResult,
) {
  expect(defender(after.resolution.session.state)).toEqual(UNHURT);
  switch (spellId) {
    case "fire_bolt":
      expect(after.tag).toBe("settled");
      break;
    case "scorching_ray":
      expect(requireAsked(after, "attackRoll").holeId).not.toBe(
        cast.attackRoll.holeId,
      );
      break;
    case "ice_knife":
      requireAsked(after, "savingThrowOutcome");
      break;
  }
}

describe.each(SPELL_ATTACKS)("$spellId against Mirror Image", (spell) => {
  test("Shield can turn the hit into a miss after the duplicates' roll", () => {
    const cast = castAtDefender(spell);
    expectAttackMissed(
      spell,
      cast,
      cast.decide(castShield(hitPastDuplicates(cast))),
    );
  });

  test("Cutting Words can turn the hit into a miss after the duplicates' roll", () => {
    const cast = castAtDefender(spell);
    expectAttackMissed(
      spell,
      cast,
      cast.decide(lowerAttackRoll(hitPastDuplicates(cast), 6)),
    );
  });

  test.each([
    ["declined Reactions", () => decline(defenderId)],
    ["a lowered roll that still hits", (state) => lowerAttackRoll(state, 1)],
  ] satisfies readonly (readonly [
    string,
    (state: BattleState) => BattleInterruptDecision,
  ])[])("the hit goes on to its damage after %s", (_name, decision) => {
    const cast = castAtDefender(spell);
    const damage = requireAsked(
      cast.decide(decision(hitPastDuplicates(cast))),
      "rolledDice",
    );

    expect(damage).not.toHaveProperty("duplicateHitInterceptionRoll");
  });

  test("a miss takes no roll for the duplicates", () => {
    const duplicates = duplicateRoll(castAtDefender(spell));
    const cast = castAtDefender(spell);

    expect(
      cast.answer(
        attackRollFill(cast.attackRoll, MISS),
        damageRollFillWithGroups(duplicates, DUPLICATES_MISSED),
      ),
    ).toMatchObject({
      tag: "invalid",
      resolution: { message: expect.stringMatching(/only valid after a/) },
    });
  });
});

test("a ray after the one that Shield stopped rolls for the duplicates", () => {
  const cast = castAtDefender(SPELL_ATTACKS[1]);
  const second = requireAsked(
    cast.decide(castShield(hitPastDuplicates(cast))),
    "attackRoll",
  );
  const hit = cast.answer(
    attackRollFill(second, { total: 25, naturalD20: 19 }),
  );

  expect(requireAsked(hit, "rolledDice")).toMatchObject({
    duplicateHitInterceptionRoll: { remainingDuplicates: 3 },
  });
});

describe("Ice Knife's burst against Mirror Image", () => {
  const ICE_KNIFE = SPELL_ATTACKS[2];

  /** Fails the burst's save and passes on the Reaction to it. */
  function failBurstSave(cast: Cast, asked: BattleRuntimeTransactionResult) {
    cast.answer(
      savingThrowOutcomeFill(requireAsked(asked, "savingThrowOutcome"), [
        { targetId: defenderId, succeeded: false },
      ]),
    );
    return cast.decide(decline(watcherId));
  }

  test.each([
    ["Shield", castShield],
    ["Cutting Words", (state) => lowerAttackRoll(state, 6)],
  ] satisfies readonly (readonly [
    string,
    (state: BattleState) => BattleInterruptDecision,
  ])[])(
    "a Reaction to the save leaves the attack that %s stopped a miss",
    (_name, stop) => {
      const cast = castAtDefender(
        ICE_KNIFE,
        withWatcherReady(battleWithDuplicates()),
      );
      const missed = cast.decide(stop(hitPastDuplicates(cast)));

      expect(
        requireAsked(failBurstSave(cast, missed), "rolledDice"),
      ).not.toHaveProperty("duplicateHitInterceptionRoll");
    },
  );

  test("a Reaction to the save leaves the duplicate that the attack hit destroyed once", () => {
    const cast = castAtDefender(
      ICE_KNIFE,
      withWatcherReady(battleWithDuplicates()),
    );
    const hitDuplicate = cast.answer(
      damageRollFillWithGroups(duplicateRoll(cast), DUPLICATE_HIT),
    );
    const burstDamage = requireAsked(
      failBurstSave(cast, hitDuplicate),
      "rolledDice",
    );
    const after = cast.answer(damageRollFillWithGroups(burstDamage, [[1, 1]]));

    expect(after.tag).toBe("settled");
    expect(defender(after.resolution.session.state)).toEqual({
      hp: UNHURT.hp - 2,
      duplicates: [2],
    });
  });
});
