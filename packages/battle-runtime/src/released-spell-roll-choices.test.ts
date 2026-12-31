// .references/srd-5.2.1/playing-the-game.md:697: "a Reaction takes place immediately
// after its trigger". So the attack roll of a spell, with everything its roller
// chose for it, is made before the Reactions to its hit, and none of those choices
// is made or judged again after them. That holds for a spell cast on the caster's
// own turn and for a readied one, whether the table's act or a Reaction window
// releases it (rules-glossary.md:1208).
// classes.md:274, Reckless Attack: "When you make your first attack roll on your turn,
// you can decide to attack recklessly." A caster releases its spell on its own turn
// when an Opportunity Attack hits it, for example.
// The battle is saved and opened again while the roll is asked again, in the window at
// its hit, and after it. `released-spell-window.test.ts` opens it at every question.
import { HEROIC_INSPIRATION_AVAILABLE } from "@dnd/shared/game-facts";
import { DieRollResult, classLevel, movementFeet } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import { battleTable } from "./battle-table.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleProcedureExecutionRefForSpellHoleForTest,
  battleFrontierInterruptDecisionForState,
  characterBattleFeatureInitForTest,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  characterAttackSubjectForTest,
  innateSorceryResource,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionModifierChoice,
  recklessAttackFeature,
  requireCharacterUnitProcedureRefForTest,
  requireResolved,
  resolveReadySpellForTest,
  supportedBattleUnitRef,
  testShortswordAttack,
  unitLibrary,
  withBardicInspirationDie,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  BARDIC_INSPIRATION_DIE_EFFECT_KIND,
  D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
} from "./battle-state-execution.ts";
import {
  combatantId,
  discoverBattleActs,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleRuntimeSession,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  castReactionSpell,
  castThroughReactions,
  nobodyReacts,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import { spellLeapTargetFact } from "./spell-leap-target.test-support.ts";
import {
  speciesHalflingLuckUnitId,
  spellCasterId as casterId,
  spellTargetId as bystanderId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  damageTypeChoiceFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { withDefense } from "./weapon-attack-routes.test-support.ts";

const strikerId = combatantId("striker");
const neighborId = combatantId("neighbor");
const HIT_POINTS = 60;
type AttackRollHole = Extract<BattleHole, { readonly kind: "attackRoll" }>;
type AttackRollFill = Extract<BattleFill, { readonly kind: "attackRoll" }>;
type Roll = AttackRollFill["value"];
type Rolled = { readonly total: number; readonly naturalD20: number };
type Seed = Partial<Parameters<typeof spellBattle>[0]>;

/** Hits an Armor Class of 10, but not once Shield or Cutting Words moves it. */
const HIT: Rolled = { total: 12, naturalD20: 9 };
const MISS: Rolled = { total: 5, naturalD20: 2 };

const single = ({ total, naturalD20 }: Rolled) => ({
  total,
  d20TestRoll: {
    tag: "single" as const,
    naturalD20: DieRollResult(naturalD20),
  },
});
/** The roll with one more reroll decision. */
const alsoRerolls = (
  roll: Roll,
  decision: NonNullable<Roll["d20TestRerolls"]>[number],
): Roll => ({
  ...roll,
  d20TestRerolls: [...(roll.d20TestRerolls ?? []), decision],
});

/** What the caster can choose for its attack roll. */
type Choice = {
  readonly name: string;
  readonly has: Seed;
  readonly rolls: Rolled;
  readonly prepares?: (session: BattleRuntimeSession) => BattleState;
  /** Whether the choice was made: it is spent, or it lasts. */
  readonly isMade: (state: BattleState) => boolean;
};

const caster = (state: BattleState) => {
  const creature = state.combatants.get(casterId);
  if (creature?.origin.kind !== "character")
    throw new Error("Expected the caster.");
  return { ...creature, origin: creature.origin };
};
const lasts = (state: BattleState) =>
  caster(state).activeOngoingFeatureOccurrences.size > 0;
const inspirationIsSpent = (state: BattleState) =>
  caster(state).origin.heroicInspiration.tag === "none";
const holdsBardicDie = (state: BattleState) =>
  caster(state).activeEffects.some(
    ({ kind }) => kind === "bardicInspirationDie",
  );

const reckless: Seed = {
  casterSpellcastingSourceClassName: "wizard",
  casterClassLevels: [
    { className: "barbarian", level: classLevel(2) },
    { className: "wizard", level: classLevel(1) },
  ],
  casterUnitFeatures: [recklessAttackFeature()],
};
const luck = unitLibrary.requireUnit(speciesHalflingLuckUnitId);
const givesBardicDie = ({ state }: BattleRuntimeSession) =>
  withBardicInspirationDie(state, casterId);

const CHOICES: readonly Choice[] = [
  { name: "Reckless Attack", has: reckless, rolls: HIT, isMade: lasts },
  {
    name: "a Heroic Inspiration reroll",
    has: { casterHeroicInspiration: HEROIC_INSPIRATION_AVAILABLE },
    rolls: MISS,
    isMade: inspirationIsSpent,
  },
  {
    name: "a Bardic Inspiration die",
    has: {},
    rolls: MISS,
    prepares: givesBardicDie,
    isMade: (state) => !holdsBardicDie(state),
  },
  {
    name: "a Halfling's Luck",
    has: {
      casterUnitRefs: [supportedBattleUnitRef(luck)],
      casterUnitFeatures: [characterBattleFeatureInitForTest(luck)],
    },
    rolls: { total: 4, naturalD20: 1 },
    isMade: () => true,
  },
  {
    name: "Innate Sorcery's Advantage",
    has: {
      casterSpellcastingSourceClassName: "sorcerer",
      casterClassLevels: [{ className: "sorcerer", level: classLevel(1) }],
      casterResources: [innateSorceryResource()],
    },
    rolls: HIT,
    prepares: (session) => {
      const table = battleTable(session);
      table.finish({
        tag: "unitFeature",
        actorId: casterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          casterId,
          "sorcerer_innate_sorcery",
        ),
      });
      return table.state();
    },
    isMade: lasts,
  },
  {
    name: "Reckless Attack, Heroic Inspiration and a Bardic Inspiration die",
    has: { ...reckless, casterHeroicInspiration: HEROIC_INSPIRATION_AVAILABLE },
    rolls: MISS,
    prepares: givesBardicDie,
    isMade: (state) =>
      lasts(state) && inspirationIsSpent(state) && !holdsBardicDie(state),
  },
];

/**
 * The caster's answers to its attack roll, one decision at a time. It uses all it
 * is offered on the roll that is `chosen`, and nothing on another. A reroll misses
 * if a die can still be added.
 */
function rollsWith(choice: Choice, chosen: number) {
  const made = new Map<AttackRollHole["holeId"], Roll>();
  return (hole: AttackRollHole): AttackRollFill => {
    const index = made.has(hole.holeId)
      ? [...made.keys()].indexOf(hole.holeId)
      : made.size;
    const uses = index === chosen;
    const roll = made.get(hole.holeId);
    const next = roll === undefined ? opening() : decided(roll);
    made.set(hole.holeId, next);
    return { kind: "attackRoll", holeId: hole.holeId, value: next };

    function opening(): Roll {
      const [activation] = hole.ongoingFeatureActivations ?? [];
      return {
        ...attackRollFill(hole, {
          ...(uses ? choice.rolls : HIT),
          rollMode: hole.rollMode ?? "normal",
        }).value,
        ...(uses && activation !== undefined
          ? { activatedOngoingFeatureProcedureRef: activation.procedureRef }
          : {}),
      };
    }
    function decided(before: Roll): Roll {
      if (hole.d20TestNaturalOneRerolls !== undefined)
        return alsoRerolls(before, {
          kind: "reroll",
          effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
          replacement: single(HIT),
        });
      if (hole.heroicInspirationRerolls !== undefined)
        return alsoRerolls(before, {
          effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
          ...(uses
            ? {
                kind: "reroll",
                replacement: single(choice.prepares === undefined ? HIT : MISS),
              }
            : { kind: "decline" }),
        });
      if (hole.bardicInspirationDice !== undefined)
        return {
          ...before,
          d20TestAddedDice: [
            {
              kind: "addDie",
              effectKind: BARDIC_INSPIRATION_DIE_EFFECT_KIND,
              dieRoll: DieRollResult(6),
            },
          ],
        };
      throw new Error("The roll is asked again with nothing to decide.");
    }
  };
}

const cuttingWords = cuttingWordsAttackOnlyUnit();

/** The caster's turn, with a neighbor in its reach. */
function battleWith(choice: Choice): BattleRuntimeSession {
  const session = spellBattle({
    cantrips: [spellRecord("fire_bolt")],
    preparedSpells: [spellRecord("chromatic_orb")],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    casterHp: HIT_POINTS,
    casterMaxHp: HIT_POINTS,
    targetHp: HIT_POINTS,
    targetMaxHp: HIT_POINTS,
    targetSpellcasting: wizardSpellcasting({ preparedSpells: [] }),
    targetClassLevels: [
      { className: "bard", level: 3 },
      { className: "wizard", level: 1 },
    ],
    targetResources: [cuttingWordsResource({ unit: cuttingWords })],
    targetUnitRefs: [
      {
        unit: cuttingWords,
        supportProfiles: ["reactionRollOrDamageReduction"],
      },
    ],
    extraTargetIds: [strikerId, neighborId],
    extraTargetAttack: testShortswordAttack(),
    extraTargetHp: HIT_POINTS,
    extraTargetMaxHp: HIT_POINTS,
    extraTargetSpellcasting: wizardSpellcasting({
      preparedSpells: [spellRecord("shield")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
    ...choice.has,
  });
  return choice.prepares === undefined
    ? session
    : battleRuntimeSessionForTest({
        ...session,
        state: choice.prepares(session),
      });
}

const SPELLS = {
  "Fire Bolt": { id: "fire_bolt", rolls: 1 },
  "the first attack of Chromatic Orb": { id: "chromatic_orb", rolls: 1 },
  "the leap of Chromatic Orb": { id: "chromatic_orb", rolls: 2 },
} as const;
type SpellAttack = keyof typeof SPELLS;
const WAYS = [
  "cast on its caster's turn",
  "released by the table's act",
  "released by a Reaction window",
] as const;
type Way = (typeof WAYS)[number];
const REACTIONS = ["nobody reacts", "Shield", "Cutting Words"] as const;
type Reaction = (typeof REACTIONS)[number];

const releaseIn = (state: BattleState) =>
  battleFrontierInterruptDecisionForState(state)?.choices.flatMap((choice) =>
    choice.kind === "nestedProcedure" &&
    choice.subject.command === "releaseReadiedSpell"
      ? [choice.subject]
      : [],
  )[0];

const releaseAct = (session: BattleRuntimeSession): BattleSubject => {
  const act = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "releaseReadiedSpell",
  );
  if (act === undefined) throw new Error("Expected the release's act.");
  return act.subject;
};

const cutsWords = (state: BattleState): BattleInterruptDecision => {
  const { modifier, initialHoles } = reactionModifierChoice(
    battleFrontierInterruptDecisionForState(state)?.choices ?? [],
    cuttingWords.id,
    "attackRollReduction",
  );
  return {
    kind: "resolve",
    responderId: bystanderId,
    choice: {
      kind: "reactionRollOrDamageReduction",
      procedureRef: modifier.procedureRef,
      modifierKind: modifier.kind,
      fills: initialHoles.map((hole) =>
        damageRollFillWithGroups(hole, [[DieRollResult(6)]]),
      ),
    },
  };
};

/** The neighbor's Shortsword, as the caster leaves its reach. */
const neighborStrikes = (state: BattleState): BattleInterruptDecision => {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "opportunityAttack",
  );
  if (choice?.kind !== "nestedProcedure")
    throw new Error("Expected the Opportunity Attack.");
  return {
    kind: "resolve",
    responderId: neighborId,
    choice: opportunityAttackProcedureSelectionForTest(choice),
  };
};

function played(
  way: Way,
  attack: SpellAttack,
  choice: Choice,
  reaction: Reaction,
) {
  const { id: spellId, rolls } = SPELLS[attack];
  const battle = battleWith(choice);
  const cast = spellAct({ session: battle, spellId }).subject;
  const session =
    way === "cast on its caster's turn"
      ? battle
      : battleRuntimeSessionForTest({
          ...battle,
          state: requireResolved(
            resolveReadySpellForTest({
              state: battle.state,
              actorId: casterId,
              procedureRef: cast.procedureRef,
              trigger: "attackHit",
            }),
          ).state,
        });
  const subject: BattleSubject =
    way === "cast on its caster's turn"
      ? cast
      : way === "released by the table's act"
        ? releaseAct(session)
        : { tag: "runtimeCommand", actorId: casterId, command: "move" };
  const castersRoll = rollsWith(choice, rolls - 1);
  let isReleased = way !== "released by a Reaction window";
  let attacks = 0;
  let windows = 0;
  let isRolled = false;
  const targetOf = (
    hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  ): BattleFill => {
    attacks++;
    const targetId = attacks === rolls ? strikerId : bystanderId;
    const fill = spellTargetFill(hole, spellId, casterId, targetId);
    const leap = hole.spellLeapTargetSpatialFactRequest;
    return leap === undefined
      ? fill
      : {
          ...fill,
          spatialFacts: [
            ...(fill.spatialFacts ?? []),
            spellLeapTargetFact(
              leap,
              targetId,
              battleProcedureExecutionRefForSpellHoleForTest(hole),
            ),
          ],
        };
  };
  const answer = (hole: BattleHole): BattleFill => {
    if (hole.kind === "movement")
      return movementFill(hole, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: neighborId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              characterAttackSubjectForTest(
                battle.state,
                neighborId,
                "Shortsword",
              ),
            ),
          },
        ],
      });
    if (hole.kind === "targetChoice") return targetOf(hole);
    if (hole.kind === "attackRoll" && isReleased) {
      isRolled ||= attacks === rolls;
      return castersRoll(hole);
    }
    if (hole.kind === "attackRoll")
      return attackRollFill(hole, {
        total: 18,
        naturalD20: 14,
        rollMode: hole.rollMode ?? "normal",
      });
    if (hole.kind === "damageTypeChoice")
      return damageTypeChoiceFill(hole, "fire");
    if (hole.kind === "rolledDice" && "duplicateHitInterceptionRoll" in hole)
      return damageRollFillWithGroups(hole, [
        Array.from(
          { length: hole.duplicateHitInterceptionRoll.remainingDuplicates },
          () => DieRollResult(1),
        ),
      ]);
    if (hole.kind === "rolledDice")
      return damageRollFillWithGroups(
        hole,
        [...hole.label.matchAll(/(\d+)d\d+/g)].map(([, count]) =>
          // The same dice let the orb leap.
          Array.from({ length: Number(count) }, (_, die) =>
            DieRollResult(attack.startsWith("the first") ? die + 1 : 2),
          ),
        ),
      );
    if (hole.kind === "concentrationSavingThrow")
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: {
          succeeded: true,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(18) },
        },
      };
    throw new Error(`Nobody answers ${hole.kind}.`);
  };
  const decide = (
    responderId: CombatantId,
    state: BattleState,
  ): BattleInterruptDecision => {
    if (responderId === neighborId) return neighborStrikes(state);
    const release = isReleased ? undefined : releaseIn(state);
    if (responderId === casterId && release !== undefined) {
      isReleased = true;
      return {
        kind: "resolve",
        responderId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: release.procedureRef,
          fills: [],
        },
      };
    }
    if (!isReleased || attacks !== rolls) return nobodyReacts(responderId);
    windows++;
    if (reaction === "Shield" && responderId === strikerId)
      return castReactionSpell(responderId, state);
    return reaction === "Cutting Words" && responderId === bystanderId
      ? cutsWords(state)
      : nobodyReacts(responderId);
  };
  /** Where the chosen roll stands, or null before it is made. */
  const stageOf = (state: BattleState) => {
    if (!isReleased || attacks !== rolls || !isRolled) return null;
    if (battleFrontierInterruptDecisionForState(state) !== null)
      return "window";
    return windows === 0 ? "asked again" : "after the window";
  };
  const saved = new Set<string>();
  const { outcome, state } = castThroughReactions({
    session,
    subject,
    answer,
    decide,
    reopen: (pending) => {
      const stage = stageOf(pending.session.state);
      if (stage === null || saved.has(stage)) return pending;
      saved.add(stage);
      return reopenedCast(pending);
    },
  });
  return {
    outcome,
    lost: HIT_POINTS - Number(state.combatants.get(strikerId)?.hp),
    windowsOpened: windows > 0,
    savedInAndAfterTheWindow:
      saved.has("window") &&
      (saved.has("after the window") || reaction !== "nobody reacts"),
    isMade: choice.isMade(state),
    stack: state.interruptStack,
    held: [...state.readiedSpells.keys()],
  };
}

/** Only the first attack roll of a turn offers Reckless Attack. */
const isFirstRollOnly = ({ has }: Choice) =>
  has.casterUnitFeatures === reckless.casterUnitFeatures;
/** The first attack of an orb differs only in what the turn's first roll offers. */
const choicesFor = (attack: SpellAttack) =>
  CHOICES.filter(
    (choice) =>
      attack === "Fire Bolt" ||
      isFirstRollOnly(choice) === attack.startsWith("the first"),
  );
const PLAYS = (Object.keys(SPELLS) as readonly SpellAttack[]).flatMap(
  (attack) =>
    choicesFor(attack).flatMap((choice) =>
      WAYS.flatMap((way) =>
        REACTIONS.filter(
          (reaction) =>
            reaction === "Shield" || way !== "cast on its caster's turn",
        ).map((reaction) => ({
          attack,
          way,
          choice,
          choiceName: choice.name,
          reaction,
        })),
      ),
    ),
);

describe("what the caster chose for a spell's attack roll", () => {
  it.each(PLAYS)(
    "stands after the window at its hit: $choiceName for $attack, $way ($reaction)",
    ({ attack, way, choice, reaction }) => {
      expect(played(way, attack, choice, reaction)).toEqual({
        outcome: "settled",
        lost:
          reaction === "nobody reacts"
            ? attack === "Fire Bolt"
              ? 2
              : 2 * 3
            : 0,
        windowsOpened: true,
        savedInAndAfterTheWindow: true,
        isMade: true,
        stack: [],
        held: [],
      });
    },
  );
});

// classes.md:858, Bardic Inspiration: "when the creature fails a D20 Test, the
// creature can roll the Bardic Inspiration die and add the number rolled to the
// d20, potentially turning the failure into a success." Shield can make a roll fail
// that has got past Mirror Image's duplicates (ASSUMPTIONS.md A70).
describe("a die added once Shield turned a hit past Mirror Image into a miss", () => {
  const choice: Choice = {
    name: "a Bardic Inspiration die",
    has: {},
    rolls: HIT,
    prepares: (session) =>
      withDefense(givesBardicDie(session), strikerId, "mirrorImage"),
    isMade: (state) => !holdsBardicDie(state),
  };
  it.each(
    (["Fire Bolt", "the first attack of Chromatic Orb"] as const).flatMap(
      (attack) => WAYS.map((way) => ({ attack, way })),
    ),
  )("hits after all: $attack, $way", ({ attack, way }) => {
    expect(played(way, attack, choice, "Shield")).toEqual({
      outcome: "settled",
      lost: attack === "Fire Bolt" ? 2 : 1 + 2 + 3,
      windowsOpened: true,
      savedInAndAfterTheWindow: true,
      isMade: true,
      stack: [],
      held: [],
    });
  });
});
