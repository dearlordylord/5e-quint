// The Reactions to a spell's casting come first, and each answer after a
// Reaction window replays the cast. A replay from a later window (the hit's or
// the failed save's) must not ask for the Reactions to the casting again: the
// two windows would then open in turn without end.
import { describe, expect, test } from "vitest";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import type { BattleReadiedSpellTrigger } from "./battle-interrupt-triggers.ts";
import {
  attackRollFill,
  damageRollFillWithGroups,
  endTurn,
  interruptDecisionFill,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveReadySpellForTest,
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
  spellCasterId as casterId,
  spellTargetId as defenderId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  counterspellSeesCasterFact,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Cantrip = "ray_of_frost" | "sacred_flame";
type Spell = "fire_bolt" | "sacred_flame" | "scorching_ray";

/** Bystanders who can each hold a Readied cantrip. */
const releaserId = combatantId("casting-reactions-releaser");
const saveWatcherId = combatantId("casting-reactions-save-watcher");
const castingWatcherId = combatantId("casting-reactions-casting-watcher");
// Readying a spell casts it, so the one Readied for a casting comes last.
const bystanderIds = [releaserId, saveWatcherId, castingWatcherId] as const;

type ReadiedCantrip = {
  readonly cantrip: Cantrip;
  readonly trigger: BattleReadiedSpellTrigger;
};
type Readied = ReadonlyMap<CombatantId, ReadiedCantrip>;

/** One bystander waits for a casting, another for a failed save. */
const WATCHERS: Readied = new Map([
  [saveWatcherId, { cantrip: "ray_of_frost", trigger: "saveFailed" }],
  [castingWatcherId, { cantrip: "ray_of_frost", trigger: "spellCast" }],
]);

/** Every damage die shows this. */
const DIE = 2;

/**
 * The caster's turn, with the spell known. The defender can cast Shield and
 * Counterspell, and each bystander in `readied` holds its cantrip.
 */
function castingBattle(spell: Spell, readied: Readied): BattleRuntimeSession {
  const isCantrip = spell !== "scorching_ray";
  const session = spellBattle({
    cantrips: isCantrip ? [spellRecord(spell)] : [],
    preparedSpells: isCantrip ? [] : [spellRecord(spell)],
    spellSlots: [{ spellLevel: 2, count: 1 }],
    targetHp: 30,
    targetMaxHp: 30,
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("shield"), spellRecord("counterspell")],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    }),
    extraTargetIds: bystanderIds,
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord("ray_of_frost"), spellRecord("sacred_flame")],
      preparedSpells: [],
    }),
  });
  const pass = (state: BattleState, actorId: CombatantId) =>
    requireResolved(endTurn({ state, actorId })).state;
  const state = bystanderIds.reduce(
    (turn, actorId) => {
      const held = readied.get(actorId);
      if (held === undefined) return pass(turn, actorId);
      const ready = resolveReadySpellForTest({
        state: turn,
        actorId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          actorId,
          cantripSpellInvocationRef(
            held.cantrip,
            held.cantrip === "sacred_flame"
              ? "saveGatedDamage"
              : "spellAttackDamage",
          ),
        ),
        trigger: held.trigger,
      });
      return pass(requireResolved(ready).state, actorId);
    },
    pass(pass(session.state, casterId), defenderId),
  );
  return battleRuntimeSessionForTest({ ...session, state });
}

/** The answer to a question of the caster's spell, or of a released cantrip. */
function answerTo(
  hole: BattleHole,
  attackerId: CombatantId,
  damageDice: number,
): BattleFill {
  if (hole.kind === "targetChoice") {
    return spellTargetFill(hole, "", attackerId, defenderId);
  }
  if (hole.kind === "attackRoll") {
    return attackRollFill(hole, { total: 16, naturalD20: 10 });
  }
  if (hole.kind === "savingThrowOutcome") {
    return savingThrowOutcomeFill(hole, [
      { targetId: defenderId, succeeded: false },
    ]);
  }
  if (hole.kind === "rolledDice") {
    return damageRollFillWithGroups(hole, [
      Array.from({ length: damageDice }, () => DIE),
    ]);
  }
  throw new Error(`Unexpected question: ${hole.kind}.`);
}

type Window = Extract<BattleHole, { readonly kind: "interruptDecision" }>;

/** More questions than any cast here asks, so a repeated window ends the test. */
const QUESTION_LIMIT = 20;

/**
 * Casts the spell at the defender, whom it hits or who fails its save,
 * answering each Reaction window with `decide`.
 */
function castSpell(input: {
  readonly spell: Spell;
  readonly readied?: Readied;
  /** Whether the defender sees the casting, so can cast Counterspell at it. */
  readonly defenderSeesCasting?: true;
  readonly decide?: (
    window: Window,
    state: BattleState,
  ) => BattleInterruptDecision;
}) {
  const session = castingBattle(input.spell, input.readied ?? new Map());
  const decide = input.decide ?? decline;
  const { subject } = spellAct({ session, spellId: input.spell });
  const windows: Window["trigger"][] = [];
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: input.defenderSeesCasting
        ? [
            {
              kind: "targetSpatialFacts",
              holeId: SPELL_CAST_REACTION_FACTS_HOLE_ID,
              spatialFacts: [counterspellSeesCasterFact(session)],
            },
          ]
        : [],
    },
  });
  const operationFor = ({
    session: asked,
    envelope: { frontier },
  }: Extract<
    BattleRuntimeTransactionResult,
    { readonly tag: "needsHoles" }
  >["resolution"]): BattleRuntimeTransactionOperation => {
    if (frontier.kind === "interruptDecision") {
      const window = frontier.decisionHole;
      windows.push(window.trigger);
      return {
        kind: "interruptDecision",
        fill: interruptDecisionFill(window, decide(window, asked.state)),
      };
    }
    const asker = frontier.replaySubject;
    return {
      kind: "ordinarySubject",
      subject: asker,
      fills: [
        asker.tag === "runtimeCommand"
          ? answerTo(frontier.holes[0], releaserId, 1)
          : answerTo(
              frontier.holes[0],
              casterId,
              input.spell === "scorching_ray" ? 2 : 1,
            ),
      ],
    };
  };
  for (
    let asked = 0;
    latest.tag === "needsHoles" && asked < QUESTION_LIMIT;
    asked++
  ) {
    latest = settleBattleRuntimeTransaction({
      session: latest.resolution.session,
      transaction: latest.transaction,
      operation: operationFor(latest.resolution),
    });
  }
  const hitPoints = (state: BattleState) =>
    Number(requireCombatant(state, defenderId).hp);
  return {
    outcome: latest.tag,
    windows,
    damage:
      hitPoints(session.state) - hitPoints(latest.resolution.session.state),
  };
}

function decline(window: Window): BattleInterruptDecision {
  const [responderId] = window.eligibleResponders;
  if (responderId === undefined) throw new Error("Expected a responder.");
  return { kind: "decline", responderId };
}

/** The releaser takes the first window it can, and every other is declined. */
function releaseReadied(
  window: Window,
  state: BattleState,
): BattleInterruptDecision {
  const held = state.readiedSpells.get(releaserId);
  return held !== undefined && window.eligibleResponders.includes(releaserId)
    ? {
        kind: "resolve",
        responderId: releaserId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: held.procedureRef,
          fills: [],
        },
      }
    : decline(window);
}

describe("Reactions to a casting and to what the spell does", () => {
  test.each([
    { spell: "fire_bolt", later: ["attackHit"], damage: DIE },
    { spell: "sacred_flame", later: ["saveFailed"], damage: DIE },
    {
      // Each of the three rays has a hit of its own.
      spell: "scorching_ray",
      later: ["attackHit", "attackHit", "attackHit"],
      damage: 3 * 2 * DIE,
    },
  ] satisfies readonly {
    readonly spell: Spell;
    readonly later: readonly Window["trigger"][];
    readonly damage: number;
  }[])(
    "each open once when all are declined: $spell",
    ({ spell, later, damage }) => {
      expect(castSpell({ spell, readied: WATCHERS })).toEqual({
        outcome: "settled",
        windows: ["spellCast", ...later],
        damage,
      });
    },
  );

  test("each open once when one creature declines Counterspell, then Shield", () => {
    expect(
      castSpell({ spell: "fire_bolt", defenderSeesCasting: true }),
    ).toEqual({
      outcome: "settled",
      windows: ["spellCast", "attackHit"],
      damage: DIE,
    });
  });

  test("each open once when a spell released at the casting hits first", () => {
    const hits: { attackerId: CombatantId; shieldOffered: boolean }[] = [];
    expect(
      castSpell({
        spell: "fire_bolt",
        readied: new Map([
          [releaserId, { cantrip: "ray_of_frost", trigger: "spellCast" }],
        ]),
        decide: (window, state) => {
          const open = state.interruptStack.at(-1);
          if (
            open?.kind === "interruptCheckpoint" &&
            open.frame.trigger === "attackHit"
          ) {
            hits.push({
              attackerId: open.frame.attackerId,
              shieldOffered: window.eligibleResponders.includes(defenderId),
            });
          }
          return releaseReadied(window, state);
        },
      }),
    ).toEqual({
      outcome: "settled",
      // The released Ray hits, then the Fire Bolt: each hit asks about Shield.
      windows: ["spellCast", "attackHit", "attackHit"],
      damage: DIE + DIE,
    });
    expect(hits).toEqual([
      { attackerId: releaserId, shieldOffered: true },
      { attackerId: casterId, shieldOffered: true },
    ]);
  });

  test("releasing a Readied spell is no casting, so only its failed save opens a window", () => {
    expect(
      castSpell({
        spell: "fire_bolt",
        readied: new Map([
          ...WATCHERS,
          [releaserId, { cantrip: "sacred_flame", trigger: "attackHit" }],
        ]),
        decide: releaseReadied,
      }),
    ).toEqual({
      outcome: "settled",
      // The bolt's hit asks the defender about Shield after the release.
      windows: ["spellCast", "attackHit", "saveFailed", "attackHit"],
      damage: DIE + DIE,
    });
  });
});
