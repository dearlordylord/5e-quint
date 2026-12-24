// A Multiattack holds back what its monster would start next, but no Reaction
// that a creature is offered meanwhile. It then goes on with the attacks left.
// RAW:
// - .references/srd-5.2.1/playing-the-game.md:693: "A Reaction is an instant
//   response to a trigger of some kind, which can occur on your turn or on
//   someone else's."
// - .references/srd-5.2.1/spells.md:4909, Shield: "Reaction, which you take when
//   you are hit by an attack roll". "Until the start of your next turn, you have
//   a +5 bonus to AC, including against the triggering attack".
import { classLevel, movementFeet } from "@dnd/shared/types";
import { Match, Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  battleUnitSupportProfilesForUnit,
  cantripSpellInvocationRef,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinId,
  monkDeflectAttacksFocusResource,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  readyDeclarationFillForTest,
  requireAttackDamageDice,
  requireCharacterSpellProcedureRefForTest,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  resolveReadySpellForTest,
  retaliationDamageSourceFactForTest,
  savingThrowOutcomeFill,
  spellSlotInvocationRef,
  startBattleSessionRight,
  statBlockProcedurePresentationsForStateForTest,
  uncannyDodgeUnit,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  interruptChoiceResponderId,
  type BattleInterruptProcedureChoice,
  type BattleInterruptProcedureSelection,
} from "./battle-state-execution.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  discoverBattleActCandidates,
  type BattleFill,
  type BattleHole,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  castReactionSpell,
  castThroughReactions,
  reopenedCast,
  type PendingCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  afterMultiattack,
  attackSubject,
  hpLost,
  monster,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Seed = Omit<Parameters<typeof characterSeed>[0], "initiative">;

const allyId = combatantId("ally");
/** The Armor Class of every character here, whatever its class. */
const ARMOR_CLASS = 10;

const spells = (
  preparedSpells: readonly string[],
  spellLevel: 1 | 3 = 1,
): Seed => ({
  attack: null,
  spellcasting: wizardSpellcasting({
    cantrips: [spellRecord("ray_of_frost")],
    preparedSpells: preparedSpells.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel, count: 1 }],
  }),
});

/** The monster, the character it attacks, and an ally who acts before both. */
const battle = (
  slug: string,
  target: Seed,
  { ally, targetFirst = false }: { ally?: Seed; targetFirst?: boolean } = {},
) =>
  startBattleSessionRight({
    battleId: battleId("reactions-to-a-multiattack"),
    combatants: [
      monster(slug, goblinId, 20),
      characterSeed({
        currentHp: 200,
        maxHp: 200,
        ...target,
        initiative: targetFirst ? 25 : 10,
      }),
      ...(ally === undefined
        ? []
        : [characterSeed({ ...ally, combatantId: allyId, initiative: 30 })]),
    ],
  });

/** The attacks the open Multiattack has left, and the ones it can make now. */
const attacksLeft = (state: BattleState) => {
  const names = new Map<string, string>(
    statBlockProcedurePresentationsForStateForTest(state, goblinId).flatMap(
      (procedure) =>
        "name" in procedure
          ? [[procedure.procedureRef, procedure.name] as const]
          : [],
    ),
  );
  return {
    count: state.currentTurnResources.actionResources.filter(
      ({ source }) => source === "statBlockMultiattack",
    ).length,
    offered: [
      ...new Set(
        discoverBattleActCandidates(state).flatMap(({ subject }) =>
          subject.tag === "action" &&
          subject.action === "attack" &&
          subject.actorId === goblinId
            ? [names.get(subject.procedureRef)]
            : [],
        ),
      ),
    ],
  };
};

/** What the table answers to the questions of an attack or a Reaction. */
type Answers = {
  /** The total of every attack roll. */
  readonly total?: number;
  /** The facts the monster's attack gives with its target. */
  readonly facts?: readonly TargetFact[];
  /** Who fails the Reaction's saving throw, when it isn't the monster. */
  readonly failsSave?: CombatantId;
  /** The dice of a Reaction spell's damage; every die shows 1. */
  readonly spellDice?: number;
};

const answerWith =
  ({ total = 20, facts = [], failsSave, spellDice = 0 }: Answers) =>
  (question: BattleHole): BattleFill =>
    Match.value(question).pipe(
      Match.discriminators("kind")({
        targetChoice: (hole): BattleFill => {
          if (hole.attack === undefined)
            return spellTargetFill(hole, "", allyId, goblinId);
          return hole.choices.includes(goblinId)
            ? attackTargetFill(hole, fighterId, goblinId)
            : attackTargetFill(hole, goblinId, fighterId, undefined, facts);
        },
        attackRoll: (hole): BattleFill =>
          attackRollFill(hole, {
            total,
            naturalD20: 12,
            ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
          }),
        movement: (hole): BattleFill =>
          movementFill(hole, {
            distanceFeet: 5,
            provokedOpportunityAttacks: [],
          }),
        savingThrowOutcome: (hole): BattleFill =>
          savingThrowOutcomeFill(hole, [
            {
              targetId: failsSave ?? goblinId,
              succeeded: false,
              withoutRoll: true,
            },
          ]),
        attackDamageDisposition: (hole): BattleFill =>
          attackDamageDispositionFill(hole, { kind: "ordinaryDamage" }),
        rolledDice: (hole): BattleFill =>
          damageRollFillWithGroups(
            hole,
            "damageDice" in hole
              ? requireAttackDamageDice(hole).map(({ dice }) => ones(dice))
              : [ones(spellDice)],
          ),
      }),
      Match.orElse(({ kind }) => {
        throw new Error(`Unexpected question ${kind}.`);
      }),
    );

const ones = (count: number): readonly number[] =>
  Array.from({ length: Number(count) }, () => 1);

/** The selection that takes the offered Reaction, its questions left open. */
const taken = (
  state: BattleState,
  choice: BattleInterruptProcedureChoice,
  facts: readonly TargetFact[],
): BattleInterruptProcedureSelection => {
  if (choice.kind === "reactionModifier")
    return {
      kind: "reactionRollOrDamageReduction",
      procedureRef: choice.modifier.procedureRef,
      modifierKind: choice.modifier.kind,
      fills: choice.initialHoles.map((hole) =>
        damageRollFillWithGroups(hole, [[1]]),
      ),
    };
  const { subject } = choice;
  return Match.value(subject).pipe(
    Match.discriminatorsExhaustive("command")({
      castTriggeredReactionSpell: ({ procedureRef }) => ({
        kind: "castTriggeredReactionSpell" as const,
        procedureRef,
        fills: choice.initialHoles.flatMap((hole): readonly BattleFill[] =>
          hole.kind === "targetSpatialFacts"
            ? [
                {
                  kind: "targetSpatialFacts",
                  holeId: hole.holeId,
                  spatialFacts: facts,
                },
              ]
            : [],
        ),
      }),
      opportunityAttack: () =>
        opportunityAttackProcedureSelectionForTest(choice),
      retaliationAttack: () => {
        const selection = attackExecutionSelectionForSubjectForTest(
          fighterAttackSubject(state),
        );
        const spatialFacts = [
          attackTargetDistanceSpatialFact(
            fighterId,
            goblinId,
            selection,
            movementFeet(5),
          ),
        ];
        return {
          kind: "retaliationAttack" as const,
          selection,
          fills: [
            {
              kind: "targetSpatialFacts" as const,
              holeId: ATTACK_TARGET_HOLE_ID,
              spatialFacts,
            },
          ],
        };
      },
      releaseReadiedAttack: ({ procedureRef, targetId }) => ({
        kind: "releaseReadiedAttack" as const,
        procedureRef,
        targetId,
        fills: [],
      }),
      releaseReadiedSpell: ({ procedureRef }) => ({
        kind: "releaseReadiedSpell" as const,
        procedureRef,
        fills: [],
      }),
      releaseReadiedMovement: () => ({
        kind: "releaseReadiedMovement" as const,
        fills: [],
      }),
      releaseReadiedAction: () => ({
        kind: "releaseReadiedAction" as const,
        fills: [],
      }),
    }),
  );
};

/**
 * Plays the subject to its end, the battle saved and loaded at each question,
 * with every Reaction offered on the way taken.
 */
const played = (
  session: BattleRuntimeSession,
  state: BattleState,
  subject: BattleSubject,
  {
    firstFills = [],
    castingFacts = [],
    ...answers
  }: Answers & {
    readonly firstFills?: readonly BattleFill[];
    /** The facts given with a Reaction spell that another could answer. */
    readonly castingFacts?: readonly TargetFact[];
  } = {},
) => {
  const {
    outcome,
    windows,
    state: after,
  } = castThroughReactions({
    session: battleRuntimeSessionWithState(session, state),
    subject,
    firstFills,
    answer: answerWith(answers),
    decide: (responderId, pending) => {
      const choice = battleFrontierInterruptDecisionForState(
        pending,
      )?.choices.find(
        (offered) => interruptChoiceResponderId(offered) === responderId,
      );
      if (choice === undefined) throw new Error("Expected a Reaction.");
      return {
        kind: "resolve",
        responderId,
        choice: taken(pending, choice, castingFacts),
      };
    },
    reopen: reopenedCast,
  });
  expect(outcome).toBe("settled");
  return { windows, after };
};

/** A hit that Shield's +5 turns into a miss, and one it doesn't. */
const TURNED = ARMOR_CLASS + 4;
const THROUGH = ARMOR_CLASS + 5;

describe.each([
  { slug: "brown_bear", attacks: ["Bite", "Claw"], damage: [7, 5] },
  { slug: "cloaker", attacks: ["Tail", "Tail"], damage: [8, 8], also: 1 },
  { slug: "centaur_trooper", attacks: ["Longbow", "Longbow"], damage: [6, 6] },
  // Its spells don't survive the structured clone that saves a battle here. The
  // MCP server's own save has a test of its own.
  {
    slug: "lich",
    attacks: ["Eldritch Burst", "Eldritch Burst"],
    damage: [31, 31],
    also: 1,
    unsaved: true,
  },
])(
  "Shield against the $attacks.0 of the $slug's Multiattack",
  ({ slug, attacks, damage, also = 0, unsaved = false }) => {
    const [first = "", second = ""] = attacks;
    const [firstDamage = 0, secondDamage = 0] = damage;
    const attacked = (
      session: BattleRuntimeSession,
      state: BattleState,
      attackName: string,
      total: number,
      shield: "cast" | "declined",
    ) =>
      castThroughReactions({
        session: battleRuntimeSessionWithState(session, state),
        subject: attackSubject(state, attackName),
        answer: answerWith({ total }),
        ...(shield === "cast" ? { decide: castReactionSpell } : {}),
        ...(unsaved ? {} : { reopen: reopenedCast }),
      });

    test.each([
      { shield: "cast", total: TURNED, lost: [0, 0], offers: [1, 0] },
      {
        shield: "cast",
        total: THROUGH,
        lost: [firstDamage, firstDamage + secondDamage],
        offers: [1, 0],
      },
      {
        shield: "declined",
        total: TURNED,
        lost: [firstDamage, firstDamage + secondDamage],
        offers: [1, 1],
      },
    ] as const)(
      "$shield at a roll of $total, through the next attack too",
      ({ shield, total, lost, offers }) => {
        const session = battle(slug, spells(["shield"]));
        const start = afterMultiattack(session.state);
        const whole = attacksLeft(start).count;
        expect(whole).toBe(attacks.length + also);

        const one = attacked(session, start, first, total, shield);
        expect(one.windows).toHaveLength(offers[0]);
        expect(hpLost(start, one.state)).toBe(lost[0]);
        expect(attacksLeft(one.state).count).toBe(whole - 1);
        expect(attacksLeft(one.state).offered).toContain(second);

        const two = attacked(session, one.state, second, total, shield);
        expect(two.windows).toHaveLength(offers[1]);
        expect(hpLost(start, two.state)).toBe(lost[1]);
        expect(attacksLeft(two.state).count).toBe(also);

        // The same attack on its own.
        const alone = attacked(session, session.state, first, total, shield);
        expect(alone.windows).toHaveLength(offers[0]);
        expect(hpLost(session.state, alone.state)).toBe(lost[0]);
      },
    );
  },
);

const uncannyDodge: Seed = {
  classLevels: [{ className: "rogue", level: 5 }],
  attack: null,
  unitFeatures: [
    characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
      { className: "rogue", level: classLevel(5) },
    ]),
  ],
  characterUnitRefs: [unitRef("rogue_uncanny_dodge")],
};
const deflectAttacks: Seed = {
  classLevels: [{ className: "monk", level: 3 }],
  attack: null,
  resources: [monkDeflectAttacksFocusResource()],
  unitFeatures: [
    characterBattleFeatureInitForTest(
      unitLibrary.requireUnit("monk_deflect_attacks"),
      [{ className: "monk", level: classLevel(3) }],
    ),
  ],
  characterUnitRefs: [unitRef("monk_deflect_attacks")],
};
const cuttingWords: Seed = {
  classLevels: [{ className: "bard", level: 3 }],
  attack: null,
  resources: [cuttingWordsResource({ unit: cuttingWordsAttackOnlyUnit() })],
  characterUnitRefs: [
    {
      unit: cuttingWordsAttackOnlyUnit(),
      supportProfiles: ["reactionRollOrDamageReduction"],
    },
  ],
};
const retaliation: Seed = {
  classLevels: [{ className: "barbarian", level: 10 }],
  unitFeatures: [
    characterBattleFeatureInitForTest(
      unitLibrary.requireUnit("barbarian_retaliation"),
      [{ className: "barbarian", level: classLevel(10) }],
    ),
  ],
  characterUnitRefs: [unitRef("barbarian_retaliation")],
};

function unitRef(unitId: string) {
  const unit = unitLibrary.requireUnit(unitId);
  return {
    unit,
    supportProfiles: Result.getOrThrow(
      battleUnitSupportProfilesForUnit({ unit }),
    ),
  };
}

/** What starts the act that a creature may react to. */
type Opening = Parameters<typeof played>[3] & {
  readonly subject: BattleSubject;
};

const bite =
  (
    answers: (
      session: BattleRuntimeSession,
      state: BattleState,
    ) => Omit<Opening, "subject"> = () => ({}),
  ) =>
  (session: BattleRuntimeSession, state: BattleState): Opening => ({
    subject: attackSubject(state, "Bite"),
    ...answers(session, state),
  });

const spellRef = (
  session: BattleRuntimeSession,
  casterId: CombatantId,
  spell: Parameters<typeof requireCharacterSpellProcedureRefForTest>[2],
) => requireCharacterSpellProcedureRefForTest(session, casterId, spell);

/** The bear leaves the fighter's reach. */
const leaving = (_: BattleRuntimeSession, state: BattleState): Opening => {
  const subject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  } as const;
  const hole = requireHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "movement",
  );
  return {
    subject,
    firstFills: [
      movementFill(hole, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: fighterId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              fighterAttackSubject(state),
            ),
          },
        ],
      }),
    ],
  };
};

/** The table reports that what the fighter waits for has happened. */
const triggered = (): Opening => ({
  subject: {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "reportReadyTrigger",
    readiedActorId: fighterId,
  },
});

type ReadyResponse = Extract<
  BattleHole,
  { readonly kind: "readyDeclaration" }
>["responseChoices"][number];

/** The bear's turn, once the fighter has readied the response in its own. */
const readied =
  (isWanted: (response: ReadyResponse) => boolean) =>
  ({ state }: BattleRuntimeSession): BattleState => {
    const subject = {
      tag: "action",
      actorId: fighterId,
      action: "ready",
    } as const;
    const hole = requireHole(
      resolveBattleSubject({ state, subject, fills: [] }),
      "readyDeclaration",
    );
    const response = hole.responseChoices.find(isWanted);
    if (response === undefined) throw new Error("Expected the response.");
    const waiting = resolveBattleSubject({
      state,
      subject,
      fills: [readyDeclarationFillForTest(hole, "the bear attacks", response)],
    });
    return afterTurnOf(fighterId, requireResolved(waiting).state);
  };

const afterTurnOf = (actorId: CombatantId, state: BattleState): BattleState =>
  requireResolved(endTurn({ state, actorId })).state;

type ReactionCase = {
  readonly reaction: string;
  readonly session: () => BattleRuntimeSession;
  /** The start of the bear's turn, when it doesn't begin the battle. */
  readonly turn?: (session: BattleRuntimeSession) => BattleState;
  readonly opens: (
    session: BattleRuntimeSession,
    state: BattleState,
  ) => Opening;
  /** Who reacts, in order; the fighter when omitted. */
  readonly reactors?: readonly CombatantId[];
  /** The Hit Points that the fighter and the bear lose. */
  readonly lost: readonly [fighter: number, bear: number];
  /** The bear's attacks left; its Claw when omitted. */
  readonly left?: readonly string[];
};

const EVERY_ATTACK = ["Bite", "Claw"];

const REACTIONS: readonly ReactionCase[] = [
  {
    reaction: "Hellish Rebuke",
    session: () => battle("brown_bear", spells(["hellish_rebuke"])),
    opens: bite((session) => ({
      spellDice: 2,
      facts: [
        {
          kind: "damageSourceWithinReactionRange",
          reactorId: fighterId,
          damageSourceId: goblinId,
          sourceProcedureRef: spellRef(
            session,
            fighterId,
            spellSlotInvocationRef("hellish_rebuke", 1, "saveGatedDamage"),
          ),
          rangeFeet: movementFeet(60),
          reactorCanSeeSource: true,
        },
      ],
    })),
    lost: [7, 2],
  },
  {
    reaction: "Counterspell to the Shield",
    session: () =>
      battle("brown_bear", spells(["shield"]), {
        ally: spells(["counterspell"], 3),
      }),
    turn: ({ state }) => afterTurnOf(allyId, state),
    opens: bite((session) => ({
      total: TURNED,
      failsSave: fighterId,
      castingFacts: [
        {
          kind: "spellCasterWithinReactionRange",
          reactorId: allyId,
          casterId: fighterId,
          sourceProcedureRef: spellRef(
            session,
            allyId,
            spellSlotInvocationRef(
              "counterspell",
              3,
              "spellCastInterruptionReaction",
            ),
          ),
          rangeFeet: movementFeet(60),
          reactorCanSeeCaster: true,
        },
      ],
    })),
    reactors: [fighterId, allyId],
    lost: [7, 0],
  },
  {
    reaction: "Uncanny Dodge",
    session: () => battle("brown_bear", uncannyDodge),
    opens: bite(),
    lost: [3, 0],
  },
  {
    // The roll of 1, no Dexterity modifier and the Monk level 3.
    reaction: "Deflect Attacks",
    session: () => battle("brown_bear", deflectAttacks),
    opens: bite(),
    lost: [7 - 4, 0],
  },
  {
    reaction: "Cutting Words",
    session: () => battle("brown_bear", cuttingWords),
    opens: bite(() => ({ total: ARMOR_CLASS })),
    lost: [0, 0],
  },
  {
    reaction: "Retaliation",
    session: () => battle("brown_bear", retaliation),
    opens: bite((_, state) => ({
      facts: [
        retaliationDamageSourceFactForTest(state, {
          reactorId: fighterId,
          damageSourceId: goblinId,
        }),
      ],
    })),
    lost: [7, 4],
  },
  {
    reaction: "a readied Ray of Frost",
    session: () => battle("brown_bear", {}, { ally: spells([]) }),
    turn: (session) => {
      const ready = resolveReadySpellForTest({
        state: session.state,
        actorId: allyId,
        procedureRef: spellRef(
          session,
          allyId,
          cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
        ),
        trigger: "attackHit",
      });
      return afterTurnOf(allyId, requireResolved(ready).state);
    },
    opens: bite(() => ({ spellDice: 1 })),
    reactors: [allyId],
    lost: [7, 1],
  },
  {
    reaction: "an Opportunity Attack on the bear that moves away",
    session: () => battle("brown_bear", {}),
    opens: leaving,
    lost: [0, 4],
    left: EVERY_ATTACK,
  },
  {
    reaction: "a readied attack",
    session: () => battle("brown_bear", {}, { targetFirst: true }),
    turn: readied(({ kind }) => kind === "attack"),
    opens: triggered,
    lost: [0, 4],
    left: EVERY_ATTACK,
  },
  {
    reaction: "a readied move",
    session: () => battle("brown_bear", {}, { targetFirst: true }),
    turn: readied(({ kind }) => kind === "movement"),
    opens: triggered,
    lost: [0, 0],
    left: EVERY_ATTACK,
  },
  {
    reaction: "a readied Dodge",
    session: () => battle("brown_bear", {}, { targetFirst: true }),
    turn: readied(
      (response) =>
        response.kind === "action" &&
        response.subject.tag === "action" &&
        response.subject.action === "dodge",
    ),
    opens: triggered,
    lost: [0, 0],
    left: EVERY_ATTACK,
  },
];

const bearHpLost = (before: BattleState, after: BattleState) =>
  Number(before.combatants.get(goblinId)?.hp) -
  Number(after.combatants.get(goblinId)?.hp);

describe.each(REACTIONS)(
  "$reaction",
  ({ session: start, turn, opens, reactors = [fighterId], lost, left }) => {
    test.each(["during its Multiattack", "without one"] as const)(
      "answers a Brown Bear %s",
      (during) => {
        const session = start();
        const beginning = turn?.(session) ?? session.state;
        const before =
          during === "during its Multiattack"
            ? afterMultiattack(beginning)
            : beginning;
        const { subject, ...opening } = opens(session, before);
        const { windows, after } = played(session, before, subject, opening);

        expect(windows).toEqual(reactors);
        for (const reactorId of reactors)
          expect(after.combatants.get(reactorId)?.reactionAvailable).toBe(
            false,
          );
        expect([hpLost(before, after), bearHpLost(before, after)]).toEqual(
          lost,
        );
        if (during === "without one") return;
        const remaining = left ?? ["Claw"];
        expect(attacksLeft(after)).toEqual({
          count: remaining.length,
          offered: remaining,
        });
        const claw = played(session, after, attackSubject(after, "Claw"));
        expect(attacksLeft(claw.after).count).toBe(remaining.length - 1);
      },
    );
  },
);

describe("while a Goblin Boss's Multiattack is open", () => {
  type Pending = Pick<PendingCast, "session"> & {
    readonly transaction: PendingCast["transaction"] | null;
  };
  const answerTo = (at: Pending, subject: BattleSubject) =>
    settleBattleRuntimeTransaction({
      ...at,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }).tag;
  const wizardDodges = {
    tag: "action",
    actorId: fighterId,
    action: "dodge",
  } as const;
  const command = <const Command extends string>(name: Command) =>
    ({ tag: "runtimeCommand", actorId: goblinId, command: name }) as const;

  /** The boss's Scimitar that Shield turns, and what was asked on the way. */
  const shielded = () => {
    const session = battle("goblin_boss", spells(["shield"]));
    const offeredAtFirst = (isWanted: (subject: BattleSubject) => boolean) => {
      const act = discoverBattleActCandidates(session.state).find(
        ({ subject }) => isWanted(subject),
      );
      if (act === undefined) throw new Error("Expected the boss's act.");
      return act.subject;
    };
    const questions: PendingCast[] = [];
    const attack = (state: BattleState) =>
      castThroughReactions({
        session: battleRuntimeSessionWithState(session, state),
        subject: attackSubject(state, "Scimitar"),
        answer: answerWith({ total: TURNED }),
        decide: castReactionSpell,
        reopen: (pending) => {
          questions.push(pending);
          return pending;
        },
      }).state;
    const after = attack(afterMultiattack(session.state));
    const asked = questions.at(-1);
    const [offered] =
      asked === undefined
        ? []
        : (battleFrontierInterruptDecisionForState(asked.session.state)
            ?.choices ?? []);
    if (asked === undefined || offered?.kind !== "nestedProcedure")
      throw new Error("Expected Shield's question.");
    const between = (state: BattleState): Pending => ({
      session: battleRuntimeSessionWithState(session, state),
      transaction: null,
    });
    return {
      asked,
      between: between(after),
      spent: between(attack(after)),
      nimbleEscape: offeredAtFirst(
        (subject) =>
          subject.tag === "bonusAction" &&
          subject.action === "statBlockActionOption" &&
          subject.standardAction === "disengage",
      ),
      dash: offeredAtFirst(
        (subject) => subject.tag === "action" && subject.action === "dash",
      ),
      multiattack: offeredAtFirst(
        (subject) =>
          subject.tag === "action" && subject.action === "multiattack",
      ),
      shield: offered.subject,
    };
  };

  test("nobody acts before Shield's question is answered", () => {
    const { asked, nimbleEscape } = shielded();
    for (const subject of [
      attackSubject(asked.session.state, "Scimitar"),
      nimbleEscape,
      command("move"),
      command("endTurn"),
      wizardDodges,
    ])
      expect(answerTo(asked, subject)).toBe("invalid");
  });

  test("the boss has only its attacks left, and nobody a Reaction that isn't offered", () => {
    const { between, spent, nimbleEscape, multiattack, dash, shield } =
      shielded();
    for (const subject of [
      nimbleEscape,
      multiattack,
      dash,
      wizardDodges,
      shield,
      triggered().subject,
    ])
      expect(answerTo(between, subject)).toBe("invalid");
    expect(
      answerTo(between, attackSubject(between.session.state, "Scimitar")),
    ).toBe("needsHoles");
    // The Bonus Action waits for the last attack.
    expect(answerTo(spent, nimbleEscape)).toBe("settled");
  });
});
