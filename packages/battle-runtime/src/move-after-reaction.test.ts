// A walk or flight goes on, or stops, after the Reactions it provoked, the
// battle saved and loaded at every question.
// RAW: .references/srd-5.2.1/playing-the-game.md, "Opportunity Attacks": "The
// attack occurs right before it leaves your reach."
// ASSUMPTIONS A160: a hit that knocks the walker Prone or takes its Speed stops
// the walk; other attacks it provoked are still made; a flight that ends so
// falls once they are over.
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { classLevel, d20Roll, movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  attackDamageDispositionFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  fighterId,
  findHole,
  goblinId,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  requireAttackDamageDice,
  requireCharacterSpellProcedureRefForTest,
  requireResolved,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  simultaneousEffectOrderFill,
  spellSlotInvocationRef,
  startBattleSessionRight,
  statBlockAttackSubjectForTest,
  supportedBattleUnitRef,
  testLongswordAttack,
  testMovementPath,
  triggeredUseDecisionFill,
  uncannyDodgeUnit,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  interruptChoiceResponderId,
} from "./battle-state-execution.ts";
import {
  discoverBattleActCandidates,
  endTurn,
  type BattleFill,
  type BattleHole,
  type BattleInterruptDecision,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import {
  castThroughReactions,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  combatantHasCondition,
  monster,
  type TargetFact,
} from "./stat-block-attack-rider.test-support.ts";
import {
  flyUnitId,
  spikeGrowthAreaId,
  spikeGrowthUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  knownWillingSpellTargetFill,
  knownWillingSpellTargetListFill,
  spellAct,
  spikeGrowthAreaFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type Seed = Omit<Parameters<typeof characterSeed>[0], "initiative">;
type SessionSeed = Parameters<
  typeof startBattleSessionRight
>[0]["combatants"][number];
type MovementValue = Parameters<typeof movementFill>[1];
type WithoutThreats<Value> = Value extends unknown
  ? Omit<Value, "provokedOpportunityAttacks">
  : never;
type Movement = WithoutThreats<MovementValue>;

const moverId = fighterId;
const firstId = goblinId;
const secondId = combatantId("second-enemy");
const START_HP = 200;
/** Every damage die shows 3. */
const DIE = 3;

const caster = (
  spells: readonly string[],
  spellLevel: 1 | 2 | 3,
  count = 1,
): Seed => ({
  spellcasting: wizardSpellcasting({
    cantrips: [],
    preparedSpells: spells.map((id) => spellRecord(id)),
    spellSlots: [{ spellLevel, count }],
  }),
});

const units = (...ids: readonly string[]) =>
  ids.map((id) => supportedBattleUnitRef(unitLibrary.requireUnit(id)));

const uncannyDodge: Seed = {
  unitFeatures: [
    characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
      { className: "rogue", level: classLevel(5) },
    ]),
  ],
  characterUnitRefs: units("rogue_uncanny_dodge"),
};
const retaliation: Seed = {
  attack: testLongswordAttack(),
  unitFeatures: [
    characterBattleFeatureInitForTest(
      unitLibrary.requireUnit("barbarian_retaliation"),
      [{ className: "barbarian", level: classLevel(10) }],
    ),
  ],
  characterUnitRefs: units("barbarian_retaliation"),
};

const mover = (seed: Seed = {}): SessionSeed =>
  characterSeed({
    currentHp: START_HP,
    maxHp: START_HP,
    ...seed,
    initiative: 10,
  });
const enemy = (slug: string, id: CombatantId = firstId): SessionSeed =>
  monster(slug, id, 5);
const druid = characterSeed({
  combatantId: wizardId,
  displayName: "Druid",
  initiative: 20,
  attack: null,
  ...caster([spikeGrowthUnitId], 2),
});

const battle = (...combatants: readonly SessionSeed[]): BattleRuntimeSession =>
  startBattleSessionRight({
    battleId: battleId("move-after-reaction"),
    combatants: [...combatants],
  });

const strikeOf = (
  state: BattleState,
  id: CombatantId,
  attackName: string,
): MovementValue["provokedOpportunityAttacks"][number] => ({
  reactorId: id,
  distanceFeet: movementFeet(5),
  ...attackExecutionSelectionForSubjectForTest(
    statBlockAttackSubjectForTest(state, id, attackName, "actions"),
  ),
});

const HEROIC_INSPIRATION = HEROIC_INSPIRATION_REROLL_EFFECT_KIND;
const single = (d20: number) =>
  ({ tag: "single", naturalD20: d20Roll(d20) }) as const;
const inspired = (state: BattleState) => {
  const { origin } = creature(state, moverId);
  return origin.kind === "character" ? origin.heroicInspiration : undefined;
};

type Choices = {
  readonly session: BattleRuntimeSession;
  readonly movement?: Movement;
  readonly threats: readonly (readonly [CombatantId, string])[];
  /** Who declines what it is offered; the rest react. */
  readonly declines?: readonly CombatantId[];
  /** The total of every attack roll. */
  readonly total?: number;
  /** The mover's own attack roll, if not that. */
  readonly ownRoll?: (
    hole: Extract<BattleHole, { readonly kind: "attackRoll" }>,
  ) => BattleFill;
  /** The facts about its damage that the first attacker's hit comes with. */
  readonly facts?: readonly TargetFact[];
  readonly concentration?: (asked: number, hole: BattleHole) => BattleFill;
};

/** Plays a declared move to its end, saved and loaded at every question. */
const walked = ({
  session,
  movement = { distanceFeet: 30 },
  threats,
  declines = [],
  total = 30,
  ownRoll,
  facts = [],
  concentration = (_asked, hole) => concentrationSavingThrowFill(hole, true),
}: Choices) => {
  const asked: string[] = [];
  let concentrationSaves = 0;
  const answer = (hole: BattleHole): BattleFill => {
    asked.push(
      hole.kind === "attackRoll" && hole.rollMode !== undefined
        ? `${hole.kind} (${hole.rollMode})`
        : hole.kind,
    );
    switch (hole.kind) {
      case "movement":
        return movementFill(hole, {
          ...movement,
          provokedOpportunityAttacks: threats.map(([id, attack]) =>
            strikeOf(session.state, id, attack),
          ),
        });
      case "attackRoll":
        if (ownRoll !== undefined && hole.label.includes("longsword"))
          return ownRoll(hole);
        return attackRollFill(hole, {
          total,
          naturalD20: 9,
          ...(hole.rollMode === undefined ? {} : { rollMode: hole.rollMode }),
        });
      case "concentrationSavingThrow":
        concentrationSaves += 1;
        return concentration(concentrationSaves, hole);
      case "attackDamageDisposition":
        return attackDamageDispositionFill(hole, { kind: "ordinaryDamage" });
      case "simultaneousEffectOrder":
        return simultaneousEffectOrderFill(hole);
      case "triggeredUseDecision":
        return triggeredUseDecisionFill(hole, "use");
      case "savingThrowOutcome":
        return savingThrowOutcomeFill(hole, [
          { targetId: firstId, succeeded: false, withoutRoll: true },
        ]);
      case "rolledDice":
        return damageRollFillWithGroups(
          hole,
          "damageDice" in hole
            ? requireAttackDamageDice(hole).map(({ dice }) =>
                Array.from({ length: Number(dice) }, () => DIE),
              )
            : [[DIE, DIE]],
        );
      default:
        throw new Error(`Unexpected question ${hole.kind} ${hole.label}.`);
    }
  };
  const { outcome, windows, state } = castThroughReactions({
    session,
    subject: { tag: "runtimeCommand", actorId: moverId, command: "move" },
    answer,
    decide: (responderId, pending) =>
      declines.includes(responderId)
        ? { kind: "decline", responderId }
        : reactionOf(
            responderId,
            pending,
            responderId === firstId ? facts : [],
          ),
    reopen: reopenedCast,
  });
  if (outcome !== "settled") throw new Error(`The move is ${outcome}.`);
  return { state, asked, offered: windows };
};

const reactionOf = (
  responderId: CombatantId,
  state: BattleState,
  facts: readonly TargetFact[],
): BattleInterruptDecision => {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (offered) => interruptChoiceResponderId(offered) === responderId,
  );
  if (choice === undefined) throw new Error("Expected a Reaction.");
  if (choice.kind === "reactionModifier")
    return {
      kind: "resolve",
      responderId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: choice.modifier.kind,
        fills: [],
      },
    };
  const { subject } = choice;
  if (subject.command === "opportunityAttack") {
    const plain = opportunityAttackProcedureSelectionForTest(choice);
    return {
      kind: "resolve",
      responderId,
      choice:
        facts.length === 0
          ? plain
          : {
              ...plain,
              fills: [
                {
                  kind: "targetSpatialFacts",
                  holeId: ATTACK_TARGET_HOLE_ID,
                  spatialFacts: [
                    attackTargetDistanceSpatialFact(
                      responderId,
                      moverId,
                      plain.selection,
                      movementFeet(5),
                    ),
                    ...facts,
                  ],
                },
              ],
            },
    };
  }
  if (subject.command === "castTriggeredReactionSpell")
    return {
      kind: "resolve",
      responderId,
      choice: {
        kind: "castTriggeredReactionSpell",
        procedureRef: subject.procedureRef,
        fills: [],
      },
    };
  if (subject.command !== "retaliationAttack")
    throw new Error(`Unexpected Reaction ${subject.command}.`);
  const selection = attackExecutionSelectionForSubjectForTest(
    characterAttackSubjectForTest(state, moverId, "Longsword"),
  );
  return {
    kind: "resolve",
    responderId,
    choice: {
      kind: "retaliationAttack",
      selection,
      fills: [
        {
          kind: "targetSpatialFacts",
          holeId: ATTACK_TARGET_HOLE_ID,
          spatialFacts: [
            attackTargetDistanceSpatialFact(
              moverId,
              subject.targetId,
              selection,
              movementFeet(5),
            ),
          ],
        },
      ],
    },
  };
};

const creature = (state: BattleState, id: CombatantId) => {
  const found = state.combatants.get(id);
  if (found === undefined) throw new Error(`Expected ${id}.`);
  return found;
};
const lost = (before: BattleState, after: BattleState, id = moverId) =>
  Number(creature(before, id).hp) - Number(creature(after, id).hp);
const spent = (state: BattleState) =>
  Number(creature(state, moverId).movementSpentFeet);
const reacted = (state: BattleState) =>
  [...state.combatants.values()].flatMap(({ combatantId: id, ...rest }) =>
    rest.reactionAvailable ? [] : [id],
  );

const OGRE_DAMAGE = 2 * DIE + 4;
const twoOgres = [enemy("ogre"), enemy("ogre", secondId)];
const bothClubs = [
  [firstId, "Greatclub"],
  [secondId, "Greatclub"],
] as const;

describe("two enemies strike in turn", () => {
  test("the first hit halved by Uncanny Dodge", () => {
    const session = battle(mover(uncannyDodge), ...twoOgres);
    const { state, offered, asked } = walked({ session, threats: bothClubs });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(asked).toEqual([
      "movement",
      "attackRoll",
      "rolledDice",
      "attackRoll",
      "rolledDice",
    ]);
    expect(lost(session.state, state)).toBe(OGRE_DAMAGE / 2 + OGRE_DAMAGE);
    expect(spent(state)).toBe(30);
    expect(reacted(state)).toEqual([moverId, firstId, secondId]);
    expect(state.interruptStack).toEqual([]);
  });

  test("the first hit turned into a miss by Shield, which stops the second too", () => {
    const session = battle(mover(caster(["shield"], 1)), ...twoOgres);
    const armorClass = 10;
    const { state, offered } = walked({
      session,
      threats: bothClubs,
      total: armorClass + 4,
    });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(lost(session.state, state)).toBe(0);
    expect(spent(state)).toBe(30);
  });

  test("nobody left to react and everybody declining are the same walk", () => {
    const session = battle(mover(uncannyDodge), ...twoOgres);
    const nobody = walked({ session, threats: [] });
    const declined = walked({
      session,
      threats: bothClubs,
      declines: [firstId, secondId],
    });

    expect(declined.offered).toEqual([firstId, secondId]);
    expect(declined.asked).toEqual(nobody.asked);
    expect(declined.state).toEqual(nobody.state);
  });
});

describe("the walk stops where the hit took it", () => {
  test("knocked Prone: the second attack has Advantage, no movement is spent, and the walker can crawl on", () => {
    const session = battle(
      mover(),
      enemy("dire_wolf"),
      enemy("dire_wolf", secondId),
    );
    const { state, asked } = walked({
      session,
      threats: [
        [firstId, "Bite"],
        [secondId, "Bite"],
      ],
    });

    expect(combatantHasCondition(state, "prone")).toBe(true);
    expect(asked.filter((question) => question.startsWith("attack"))).toEqual([
      "attackRoll",
      "attackRoll (advantage)",
    ]);
    expect(spent(state)).toBe(0);

    const crawled = walked({
      session: battleRuntimeSessionWithState(session, state),
      movement: {
        path: testMovementPath({ distanceFeet: 10, activity: "crawling" }),
      },
      threats: [],
    });
    expect(spent(crawled.state)).toBe(20);
  });

  test("grappled: its Speed is 0", () => {
    const session = battle(mover(), enemy("crocodile"));
    const { state } = walked({ session, threats: [[firstId, "Bite"]] });

    expect(combatantHasCondition(state, "restrained")).toBe(true);
    expect(spent(state)).toBe(0);
  });
});

/** The mover casts Fly on itself, which it concentrates on. */
const withFly = (session: BattleRuntimeSession) => {
  const act = spellAct({ session, spellId: flyUnitId, slotLevel: 3 });
  const [hole] = act.initialHoles;
  if (hole?.kind !== "targetChoice" && hole?.kind !== "spellTargetList")
    throw new Error("Expected Fly's target.");
  const { state } = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        hole.kind === "targetChoice"
          ? knownWillingSpellTargetFill(hole, flyUnitId, moverId, moverId)
          : knownWillingSpellTargetListFill(hole, moverId, flyUnitId, [
              moverId,
            ]),
      ],
    }),
  );
  return battleRuntimeSessionWithState(session, state);
};
const flier = caster([flyUnitId], 3);
const aloft = (...enemies: readonly SessionSeed[]) =>
  withFly(battle(mover(flier), ...enemies));

describe("a flight whose Concentration an Opportunity Attack breaks", () => {
  test("stops, takes the second attack, and then the fall is asked", () => {
    const session = aloft(...twoOgres);
    const { state, offered, asked } = walked({
      session,
      movement: { distanceFeet: 30, speedKind: "fly" },
      threats: bothClubs,
      concentration: (_asked, hole) =>
        concentrationSavingThrowFill(hole, false),
    });

    expect(offered).toEqual([firstId, secondId]);
    expect(asked).toEqual([
      "movement",
      "attackRoll",
      "rolledDice",
      "concentrationSavingThrow",
      "attackRoll",
      "rolledDice",
    ]);
    expect(spent(state)).toBe(0);
    expect(state.interruptStack.map(({ kind }) => kind)).toEqual([
      "grantedFlightEndFallCleanup",
    ]);
    const acts = discoverBattleActCandidates(state);
    expect(acts.map(({ subject }) => subject)).toEqual([
      {
        tag: "runtimeCommand",
        command: "resolveGrantedFlightEnd",
        actorId: moverId,
        targetId: moverId,
      },
    ]);
  });

  test("goes on when the Concentration holds", () => {
    const session = aloft(...twoOgres);
    const { state } = walked({
      session,
      movement: { distanceFeet: 30, speedKind: "fly" },
      threats: bothClubs,
    });

    expect(spent(state)).toBe(30);
    expect(state.interruptStack).toEqual([]);
  });
});

describe("the mover strikes back after the damage", () => {
  test("Retaliation, and the walk goes on", () => {
    const session = battle(mover(retaliation), ...twoOgres);
    const { state, offered } = walked({ session, threats: bothClubs });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(lost(session.state, state)).toBe(2 * OGRE_DAMAGE);
    expect(lost(session.state, state, firstId)).toBe(DIE + 3);
    expect(spent(state)).toBe(30);
  });

  test("Hellish Rebuke, and the walk goes on", () => {
    const session = battle(mover(caster(["hellish_rebuke"], 1)), ...twoOgres);
    const { state, offered } = walked({
      session,
      threats: bothClubs,
      facts: [
        {
          kind: "damageSourceWithinReactionRange",
          reactorId: moverId,
          damageSourceId: firstId,
          sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
            session,
            moverId,
            spellSlotInvocationRef("hellish_rebuke", 1, "saveGatedDamage"),
          ),
          rangeFeet: movementFeet(60),
          reactorCanSeeSource: true,
        },
      ],
    });

    expect(offered).toEqual([firstId, moverId, secondId]);
    expect(lost(session.state, state, firstId)).toBe(2 * DIE);
    expect(spent(state)).toBe(30);
  });
});

/** The druid's Spike Growth lies where the mover walks. */
const inSpikeGrowth = (seed: Seed, ...enemies: readonly SessionSeed[]) => {
  const session = battle(druid, mover(seed), ...enemies);
  const act = spellAct({ session, spellId: spikeGrowthUnitId, slotLevel: 2 });
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        spikeGrowthAreaFill(findHole(act.initialHoles, "spellAreaChoice")),
      ],
    }),
  ).state;
  const { state } = requireResolved(
    endTurn({ state: cast, actorId: wizardId }),
  );
  const hazard = creature(state, wizardId).activeEffects.find(
    ({ kind }) => kind === "areaMovementDistanceDamage",
  );
  if (hazard?.kind !== "areaMovementDistanceDamage")
    throw new Error("Expected Spike Growth.");
  const movement: Movement = {
    path: testMovementPath(
      { distanceFeet: 5, difficultTerrain: "areaDifficultTerrain" },
      { distanceFeet: 10 },
    ),
    areaDifficultTerrain: {
      kind: "areaDifficultTerrain",
      sources: [
        {
          kind: "areaMovementDistanceDamage",
          effectRef: hazard.effectRef,
          sourceCombatantId: wizardId,
          sourceProcedureRef: hazard.sourceProcedureRef,
          areaId: spikeGrowthAreaId,
          damageDistanceFeet: movementFeet(5),
        },
      ],
    },
  };
  return { session: battleRuntimeSessionWithState(session, state), movement };
};

describe("Spike Growth's dice, asked after the window", () => {
  test("two attacks, the first dodged", () => {
    const { session, movement } = inSpikeGrowth(uncannyDodge, ...twoOgres);
    const { state, asked } = walked({ session, movement, threats: bothClubs });

    expect(asked).toEqual([
      "movement",
      "attackRoll",
      "rolledDice",
      "attackRoll",
      "rolledDice",
      "rolledDice",
    ]);
    expect(lost(session.state, state)).toBe(
      OGRE_DAMAGE / 2 + OGRE_DAMAGE + 2 * DIE,
    );
    expect(spent(state)).toBe(20);
  });

  test("not when a hit knocked the walker Prone", () => {
    const { session, movement } = inSpikeGrowth({}, enemy("dire_wolf"));
    const { state, asked } = walked({
      session,
      movement,
      threats: [[firstId, "Bite"]],
    });

    expect(asked).toEqual(["movement", "attackRoll", "rolledDice"]);
    expect(spent(state)).toBe(0);
  });
});

// A saving throw's decision is paid for on the battle its roll was made in.
describe("Heroic Inspiration on the Concentration save that Spike Growth asks", () => {
  const failed = (hole: BattleHole) =>
    concentrationSavingThrowFill(hole, {
      succeeded: false,
      d20TestRoll: single(2),
    });
  const rerolled = (hole: BattleHole) =>
    concentrationSavingThrowFill(hole, {
      succeeded: false,
      d20TestRoll: single(2),
      d20TestRerolls: [
        {
          kind: "reroll",
          effectKind: HEROIC_INSPIRATION,
          replacement: { succeeded: true, d20TestRoll: single(18) },
        },
      ],
    });
  const offersReroll = (hole: BattleHole) =>
    "heroicInspirationRerolls" in hole &&
    hole.heroicInspirationRerolls !== undefined;

  test("isn't offered again when the save against the attack's damage spent it", () => {
    const grown = inSpikeGrowth(
      { ...flier, heroicInspiration: HEROIC_INSPIRATION_AVAILABLE },
      enemy("ogre"),
    );
    const session = withFly(grown.session);
    const offers: boolean[] = [];
    const { state } = walked({
      session,
      movement: grown.movement,
      threats: [[firstId, "Greatclub"]],
      concentration: (_asked, hole) => {
        offers.push(offersReroll(hole));
        return offersReroll(hole) ? rerolled(hole) : failed(hole);
      },
    });

    expect(offers).toEqual([false, true, false]);
    expect(creature(state, moverId).concentration).toBeNull();
    expect(inspired(state)).toEqual(NO_HEROIC_INSPIRATION);
  });

  test("is there when the mover's own Retaliation declined it", () => {
    const grown = inSpikeGrowth(
      {
        ...flier,
        ...retaliation,
        heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
      },
      enemy("ogre"),
    );
    const session = withFly(grown.session);
    const offers: boolean[] = [];
    const { state } = walked({
      session,
      movement: grown.movement,
      threats: [[firstId, "Greatclub"]],
      ownRoll: (hole) =>
        attackRollFill(hole, {
          total: 4,
          naturalD20: 2,
          ...(hole.heroicInspirationRerolls === undefined
            ? {}
            : {
                d20TestRerolls: [
                  { kind: "decline", effectKind: HEROIC_INSPIRATION },
                ],
              }),
        }),
      concentration: (_asked, hole) => {
        offers.push(offersReroll(hole));
        if (offers.length === 1) return concentrationSavingThrowFill(hole, true);
        return offersReroll(hole) ? rerolled(hole) : failed(hole);
      },
    });

    expect(offers).toEqual([false, false, true]);
    expect(creature(state, moverId).concentration).not.toBeNull();
    expect(inspired(state)).toEqual(NO_HEROIC_INSPIRATION);
    expect(spent(state)).toBe(20);
  });
});
