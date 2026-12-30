// Chromatic Orb deals each hit's damage before it leaps, and each answer after
// a Reaction window resumes the cast. However many Reactions open on the way,
// each hit deals its damage once and no window opens twice.
import { Match } from "effect";
import { describe, expect, test } from "vitest";
import { movementFeet } from "@dnd/shared/types";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { restoreBattleRuntimeContinuation } from "./battle-runtime-transaction.ts";
import {
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForSpellHoleForTest,
  concentrationSavingThrowFill,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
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
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  castThroughReactions,
  restoredCast,
  savedCast,
  type SavedCast,
  nobodyReacts,
} from "./spell-cast-reactions.test-support.ts";
import { spellTargetListFillForTest } from "./spell-target-list.test-support.ts";
import {
  rayOfFrostUnitId,
  spellCasterId as wizardId,
  spellTargetId as attackerId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  bonusSpellAct,
  damageTypeChoiceFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const CHROMATIC_ORB = "chromatic_orb";
const allyId = combatantId("chromatic-orb-reactions-ally");
const guardId = combatantId("chromatic-orb-reactions-guard");

/** Hits an Armor Class of 12, but not once Shield raises it. */
const HIT = { total: 14, naturalD20: 10 } as const;
/** By slot level: two d8s match, so the orb leaps if it can. */
const DAMAGE = { 1: [1, 1, 2], 2: [1, 1, 1, 1] } as const;
const HIT_DAMAGE = 4;

/** The attacker's turn. The orb can leap once, or twice from a level 2 slot. */
function orbBattle({
  wizardSpells = [],
  allySpells = [],
  beforeTurn = (session) => session.state,
  ...options
}: {
  readonly wizardSpells?: readonly string[];
  /** The spells that the ally and the guard both have. */
  readonly allySpells?: readonly string[];
  /** What the wizard does on the turn before the attacker's. */
  readonly beforeTurn?: (session: BattleRuntimeSession) => BattleState;
} & Pick<
  Parameters<typeof spellBattle>[0],
  "casterHp" | "casterClassLevels" | "casterUnitRefs" | "casterResources"
> = {}): BattleRuntimeSession {
  const session = spellBattle({
    ...options,
    cantrips: [spellRecord(rayOfFrostUnitId)],
    preparedSpells: wizardSpells.map(spellRecord),
    spellSlots: [{ spellLevel: 1, count: 2 }],
    extraTargetIds: [allyId, guardId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: allySpells.map(spellRecord),
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
    targetSpellcasting: wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord(CHROMATIC_ORB)],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 2, count: 1 },
      ],
    }),
  });
  return battleRuntimeSessionForTest({
    ...session,
    state: requireResolved(
      endTurn({ state: beforeTurn(session), actorId: wizardId }),
    ).state,
  });
}

/** A creature the orb attacks, or the one Sanctuary moves the attack to. */
type ChainStep = {
  readonly target: CombatantId;
  readonly redirectedTo?: CombatantId;
};

const at = (...targets: readonly CombatantId[]): readonly ChainStep[] =>
  targets.map((target) => ({ target }));

type TargetHole = Extract<BattleHole, { readonly kind: "targetChoice" }>;

/** The orb aimed at a creature, from the attacker or from the one before. */
function orbTargetFill(
  hole: TargetHole,
  targetId: CombatantId,
  previous: ChainStep | undefined,
) {
  const fill = spellTargetFill(hole, CHROMATIC_ORB, attackerId, targetId);
  if (previous === undefined) return fill;
  return {
    ...fill,
    spatialFacts: [
      ...(fill.spatialFacts ?? []),
      {
        kind: "spellLeapTargetWithinRange" as const,
        previousTargetId: previous.redirectedTo ?? previous.target,
        targetId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(hole),
        rangeFeet: movementFeet(30),
      },
    ],
  };
}

/** The slot that lets the orb go through the whole chain. */
function slotLevelFor(chain: readonly ChainStep[]): 1 | 2 {
  return chain.length > 2 ? 2 : 1;
}

/** Answers the orb's questions along the chain. Each attack hits. */
function orbAnswers(chain: readonly ChainStep[]) {
  const aimed: { readonly hole: TargetHole; readonly step: ChainStep }[] = [];
  return (asked: BattleHole): BattleFill =>
    Match.value(asked).pipe(
      Match.discriminators("kind")({
        damageTypeChoice: (hole) => damageTypeChoiceFill(hole, "fire"),
        targetChoice: (hole) => {
          const step = chain[aimed.length];
          if (step === undefined) throw new Error("The orb left its chain.");
          const previous = aimed.at(-1)?.step;
          aimed.push({ hole, step });
          return orbTargetFill(hole, step.target, previous);
        },
        targetingSaveInterdictionOutcome: (hole) => {
          const attack = aimed.at(-1);
          const redirectedTo = attack?.step.redirectedTo;
          return {
            kind: "targetingSaveInterdictionOutcome" as const,
            holeId: hole.holeId,
            value:
              attack === undefined || redirectedTo === undefined
                ? { succeeded: true, withoutRoll: true as const }
                : {
                    succeeded: false,
                    withoutRoll: true as const,
                    failedOutcome: {
                      kind: "newTarget" as const,
                      targetId: redirectedTo,
                      replacementTargetKind: "attackRoll" as const,
                      spatialFacts:
                        orbTargetFill(
                          attack.hole,
                          redirectedTo,
                          aimed.at(-2)?.step,
                        ).spatialFacts ?? [],
                    },
                  },
          };
        },
        attackRoll: (hole) => attackRollFill(hole, HIT),
        rolledDice: (hole) =>
          damageRollFillWithGroups(hole, [DAMAGE[slotLevelFor(chain)]]),
        concentrationSavingThrow: (hole) =>
          concentrationSavingThrowFill(hole, true),
      }),
      Match.orElse((hole) => {
        throw new Error(`Unexpected question: ${hole.kind}.`);
      }),
    );
}

/** Casts the orb along the chain. */
function castOrb({
  session,
  chain,
  subject = spellAct({
    session,
    spellId: CHROMATIC_ORB,
    slotLevel: slotLevelFor(chain),
  }).subject,
  otherwise,
  ...reactions
}: {
  readonly session: BattleRuntimeSession;
  readonly chain: readonly ChainStep[];
  /** Answers the wizard's own spell, which let a Readied orb go. */
  readonly otherwise?: (hole: BattleHole) => BattleFill;
  readonly subject?: BattleSubject;
} & Pick<Parameters<typeof castThroughReactions>[0], "decide" | "reopen">) {
  const orb = orbAnswers(chain);
  const { state, ...cast } = castThroughReactions({
    session,
    subject,
    answer: (hole) =>
      otherwise !== undefined &&
      battleProcedureExecutionRefForSpellHoleForTest(hole) ===
        battleProcedureRefOf(subject)
        ? otherwise(hole)
        : orb(hole),
    ...reactions,
  });
  const damageTo = (id: CombatantId) =>
    hitPoints(session.state, id) - hitPoints(state, id);
  return {
    ...cast,
    damage: {
      wizard: damageTo(wizardId),
      ally: damageTo(allyId),
      guard: damageTo(guardId),
    },
  };
}

const battleProcedureRefOf = (subject: BattleSubject) =>
  "procedureRef" in subject ? subject.procedureRef : undefined;

function hitPoints(state: BattleState, id: CombatantId): number {
  const creature = state.combatants.get(id);
  if (creature === undefined) throw new Error("Expected the creature.");
  return Number(creature.hp);
}

function castShield(
  responderId: CombatantId,
  state: BattleState,
): BattleInterruptDecision {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "castTriggeredReactionSpell",
  );
  if (
    choice?.kind !== "nestedProcedure" ||
    choice.subject.command !== "castTriggeredReactionSpell"
  ) {
    throw new Error("Expected Shield.");
  }
  return {
    kind: "resolve",
    responderId,
    choice: {
      kind: "castTriggeredReactionSpell",
      procedureRef: choice.subject.procedureRef,
      fills: [],
    },
  };
}

/** The wizard casts Sanctuary on a creature. */
function ward(targetId: CombatantId) {
  return (session: BattleRuntimeSession): BattleState => {
    const { subject, initialHoles } = bonusSpellAct({
      session,
      spellId: "sanctuary",
    });
    const targets = requireHole(initialHoles, "spellTargetList");
    return requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject,
        fills: [spellTargetListFillForTest(targets, wizardId, targetId)],
      }),
    ).state;
  };
}

const NO_DAMAGE = { wizard: 0, ally: 0, guard: 0 };

describe("Reactions to Chromatic Orb", () => {
  test.each([
    { name: "no Reactions", spells: {}, windows: [] },
    {
      name: "the first hit",
      spells: { wizardSpells: ["shield"] },
      windows: [wizardId],
    },
    {
      name: "the leap's hit",
      spells: { allySpells: ["shield"] },
      windows: [allyId],
    },
    {
      name: "both hits",
      spells: { wizardSpells: ["shield"], allySpells: ["shield"] },
      windows: [wizardId, allyId],
    },
  ])(
    "deals each hit's damage once after declined Reactions: $name",
    ({ spells, windows }) => {
      expect(
        castOrb({
          session: orbBattle(spells),
          chain: at(wizardId, allyId),
          decide: nobodyReacts,
        }),
      ).toEqual({
        outcome: "settled",
        windows,
        damage: { ...NO_DAMAGE, wizard: HIT_DAMAGE, ally: HIT_DAMAGE },
      });
    },
  );

  test("offers the Reactions to the hit of each of two leaps", () => {
    expect(
      castOrb({
        session: orbBattle({
          wizardSpells: ["shield"],
          allySpells: ["shield"],
        }),
        chain: at(wizardId, allyId, guardId),
        decide: nobodyReacts,
      }),
    ).toEqual({
      outcome: "settled",
      windows: [wizardId, allyId, guardId],
      damage: { wizard: HIT_DAMAGE, ally: HIT_DAMAGE, guard: HIT_DAMAGE },
    });
  });

  test("keeps the first hit's damage when Shield stops the leap", () => {
    expect(
      castOrb({
        session: orbBattle({ allySpells: ["shield"] }),
        chain: at(wizardId, allyId),
        decide: castShield,
      }),
    ).toEqual({
      outcome: "settled",
      windows: [allyId],
      damage: { ...NO_DAMAGE, wizard: HIT_DAMAGE },
    });
  });

  test("offers no Reaction at the leap to a creature the first hit dropped", () => {
    const cuttingWords = cuttingWordsAttackOnlyUnit();
    const bard: Parameters<typeof orbBattle>[0] = {
      casterClassLevels: [{ className: "bard", level: 3 }],
      casterUnitRefs: [
        {
          unit: cuttingWords,
          supportProfiles: ["reactionRollOrDamageReduction"],
        },
      ],
      casterResources: [cuttingWordsResource({ unit: cuttingWords })],
    };
    const castAt = (casterHp: number) =>
      castOrb({
        session: orbBattle({ ...bard, casterHp }),
        chain: at(wizardId, allyId),
        decide: nobodyReacts,
      });
    const damage = { ...NO_DAMAGE, wizard: HIT_DAMAGE, ally: HIT_DAMAGE };

    expect(castAt(HIT_DAMAGE + 1)).toEqual({
      outcome: "settled",
      windows: [wizardId, wizardId],
      damage,
    });
    expect(castAt(HIT_DAMAGE)).toEqual({
      outcome: "settled",
      windows: [wizardId],
      damage,
    });
  });

  test("keeps the first target's concentration save across the leap's window", () => {
    // The wizard concentrates on a Readied spell.
    const readyRay = (session: BattleRuntimeSession) =>
      requireResolved(
        resolveReadySpellForTest({
          state: session.state,
          actorId: wizardId,
          procedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            wizardId,
            cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
          ),
          trigger: "saveFailed",
        }),
      ).state;

    expect(
      castOrb({
        session: orbBattle({ allySpells: ["shield"], beforeTurn: readyRay }),
        chain: at(wizardId, allyId),
        decide: nobodyReacts,
      }),
    ).toEqual({
      outcome: "settled",
      windows: [allyId],
      damage: { ...NO_DAMAGE, wizard: HIT_DAMAGE, ally: HIT_DAMAGE },
    });
  });

  test.each([
    {
      name: "the attacker's save lets the leap through",
      chain: at(wizardId, allyId),
      damage: { ...NO_DAMAGE, wizard: HIT_DAMAGE, ally: HIT_DAMAGE },
    },
    {
      name: "Sanctuary moves the leap, and the orb leaps on from there",
      chain: [
        { target: wizardId },
        { target: allyId, redirectedTo: guardId },
        { target: allyId },
      ],
      damage: { wizard: HIT_DAMAGE, ally: HIT_DAMAGE, guard: HIT_DAMAGE },
    },
  ])(
    "leaps at a warded creature after a Reaction: $name",
    ({ chain, damage }) => {
      expect(
        castOrb({
          session: orbBattle({
            wizardSpells: ["shield", "sanctuary"],
            beforeTurn: ward(allyId),
          }),
          chain,
          decide: nobodyReacts,
        }),
      ).toEqual({ outcome: "settled", windows: [wizardId], damage });
    },
  );

  test("resumes after a Reaction to a hit on a warded creature", () => {
    expect(
      castOrb({
        session: orbBattle({
          wizardSpells: ["shield", "sanctuary"],
          beforeTurn: ward(wizardId),
        }),
        chain: at(wizardId, allyId),
        decide: nobodyReacts,
      }),
    ).toEqual({
      outcome: "settled",
      windows: [wizardId],
      damage: { ...NO_DAMAGE, wizard: HIT_DAMAGE, ally: HIT_DAMAGE },
    });
  });

  test.each([
    {
      name: "the first hit",
      spells: { wizardSpells: ["shield"] },
      reactor: wizardId,
    },
    {
      name: "the leap's hit",
      spells: { allySpells: ["shield"] },
      reactor: allyId,
    },
  ])(
    "deals each hit's damage once when the orb was Readied: $name",
    ({ spells, reactor }) => {
      const session = orbBattle(spells);
      const { subject } = spellAct({
        session,
        spellId: CHROMATIC_ORB,
        slotLevel: 1,
      });
      if (subject.tag !== "actionSpell") throw new Error("Expected an action.");
      const { state } = requireResolved(
        resolveReadySpellForTest({
          state: session.state,
          actorId: attackerId,
          procedureRef: subject.procedureRef,
          trigger: "spellCast",
        }),
      );
      // The wizard's own Ray of Frost, which misses, sets the orb off.
      const wizardTurn = battleRuntimeSessionForTest({
        ...session,
        state: [attackerId, allyId, guardId].reduce(
          (turn, actorId) =>
            requireResolved(endTurn({ state: turn, actorId })).state,
          state,
        ),
      });
      const ray = spellAct({ session: wizardTurn, spellId: rayOfFrostUnitId });

      expect(
        castOrb({
          session: wizardTurn,
          subject: ray.subject,
          chain: at(wizardId, allyId),
          otherwise: (hole) =>
            hole.kind === "targetChoice"
              ? spellTargetFill(hole, rayOfFrostUnitId, wizardId, guardId)
              : attackRollFill(requireHole([hole], "attackRoll"), {
                  total: 5,
                  naturalD20: 2,
                }),
          decide: (responderId) =>
            responderId === attackerId
              ? {
                  kind: "resolve",
                  responderId,
                  choice: {
                    kind: "releaseReadiedSpell",
                    procedureRef: subject.procedureRef,
                    fills: [],
                  },
                }
              : nobodyReacts(responderId),
        }),
      ).toEqual({
        outcome: "settled",
        windows: [attackerId, reactor],
        damage: { ...NO_DAMAGE, wizard: HIT_DAMAGE, ally: HIT_DAMAGE },
      });
    },
  );
});

describe("a saved Chromatic Orb", () => {
  const session = orbBattle({
    wizardSpells: ["shield"],
    allySpells: ["shield"],
  });
  const chain = at(wizardId, allyId, guardId);

  test("resumes at each question", () => {
    expect(
      castOrb({
        session,
        chain,
        reopen: (pending) => restoredCast(savedCast(pending)),
        decide: nobodyReacts,
      }),
    ).toEqual(castOrb({ session, chain, decide: nobodyReacts }));
  });

  test.each([
    { name: "a step past its slot's leaps", forged: { partIndex: 3 } },
    { name: "no damage before its leap", forged: { afterDamageEvents: [] } },
  ])("is refused with $name", ({ forged }) => {
    const archives: SavedCast[] = [];
    castOrb({
      session,
      chain,
      reopen: (pending) => {
        archives.push(savedCast(pending));
        return pending;
      },
      decide: nobodyReacts,
    });
    const progress = archives
      .flatMap((archive) =>
        openWindowProgress(archive.sessions).map((found) => ({
          archive,
          found,
        })),
      )
      .find(({ found }) => found.partIndex === 1);
    if (progress === undefined) throw new Error("Expected the leap's window.");
    Object.assign(progress.found, forged);

    expect(restoreBattleRuntimeContinuation(progress.archive)).toMatchObject({
      failure: "Saved spell attack sequence progress has no admitted attack.",
    });
  });

  test("doesn't resume at a step past its slot's leaps", () => {
    expect(() =>
      castOrb({
        session,
        chain,
        reopen: (pending) => {
          const reopened = restoredCast(savedCast(pending));
          for (const progress of openWindowProgress([reopened.session]))
            Object.assign(progress, { partIndex: 3 });
          return reopened;
        },
        decide: nobodyReacts,
      }),
    ).toThrow("Chained spell continuation does not match this cast.");
  });
});

function openWindowProgress(
  sessions: readonly Pick<BattleRuntimeSession, "state">[],
) {
  return sessions
    .flatMap(({ state }) => state.interruptStack)
    .flatMap((entry) =>
      entry.kind === "interruptCheckpoint" &&
      entry.frame.continuation.kind === "replay" &&
      entry.frame.continuation.spellAttackSequenceProgress !== undefined
        ? [entry.frame.continuation.spellAttackSequenceProgress]
        : [],
    );
}
