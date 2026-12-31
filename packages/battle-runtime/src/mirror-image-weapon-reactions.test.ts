// spells.md:3915, Mirror Image: "Each time a creature hits you with an attack
// roll during the spell's duration, roll a d6 for each of your remaining
// duplicates." The roll comes before the Reactions to the hit
// (playing-the-game.md, "Reactions": a Reaction "takes place immediately after
// its trigger"), and is made once for each hit. So an attack that no duplicate
// took ends as it does against a target without the spell, whatever the
// Reactions to its hit are. The battle is saved and opened again before each
// answer.
import { classLevel, DieRollResult, movementFeet } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import { DUPLICATES_ROLL_NOT_ASKED_MESSAGE } from "./battle-runtime-stray-answer.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  characterBattleFeatureInitForTest,
  characterSeed,
  combatantId,
  damageRollFillWithGroups,
  endTurn,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionModifierChoice,
  reactionModifierUnitRef,
  requireResolved,
  resolveReadySpellForTest,
  triggeredUseDecisionFill,
  uncannyDodgeUnit,
  unitFeatureDecisionFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { GRAZE_WEAPON, grazeSeed } from "./reaction-attack.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleInterruptDecision,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";
import {
  castReactionSpell,
  castThroughReactions,
  nobodyReacts,
  reopenedCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  attackOnWizard,
  fighterBattle,
  followUpTargetFill,
} from "./weapon-attack-routes.test-support.ts";

const RAY_OF_FROST = "ray_of_frost";
const GUIDING_BOLT = "guiding_bolt";
type ReadiedSpell = typeof RAY_OF_FROST | typeof GUIDING_BOLT;
const bystanderId = combatantId("bystander");
const ROUTES = [
  "a monster's attack",
  "a character's attack",
  "an Opportunity Attack",
  "Horde Breaker",
  "Cleave",
  "a hit before Horde Breaker",
  "a hit before Cleave",
] as const;
type Route = (typeof ROUTES)[number];

/** The extra attack of a route, on the Wizard or after the hit on the Wizard. */
const FOLLOW_UPS = {
  "Horde Breaker": "Horde Breaker",
  Cleave: "Cleave",
  "a hit before Horde Breaker": "Horde Breaker",
  "a hit before Cleave": "Cleave",
} as const;
const followUpOf = (route: Route) =>
  route in FOLLOW_UPS ? FOLLOW_UPS[route as keyof typeof FOLLOW_UPS] : null;

const cuttingWords = cuttingWordsAttackOnlyUnit();

/** The Wizard's answer to one modifier of an attack's roll or damage. */
const takesModifier =
  (kind: "attackRollReduction" | "attackDamageReduction", unitId: string) =>
  (state: BattleState): BattleInterruptDecision => {
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(state)?.choices ?? [],
      unitId,
      kind,
    );
    return {
      kind: "resolve",
      responderId: wizardId,
      choice: {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choice.modifier.procedureRef,
        modifierKind: kind,
        fills: choice.initialHoles.map((hole) =>
          damageRollFillWithGroups(hole, [[DieRollResult(6)]]),
        ),
      },
    };
  };

/** The holder releases the Ray of Frost that it readied. */
const releasesRay =
  (holderId: CombatantId) =>
  (state: BattleState): BattleInterruptDecision => {
    const release = battleFrontierInterruptDecisionForState(state)
      ?.choices.flatMap((choice) =>
        choice.kind === "nestedProcedure" ? [choice.subject] : [],
      )
      .find(({ command }) => command === "releaseReadiedSpell");
    if (release?.command !== "releaseReadiedSpell")
      throw new Error("Expected the readied spell.");
    return {
      kind: "resolve",
      responderId: holderId,
      choice: {
        kind: "releaseReadiedSpell",
        procedureRef: release.procedureRef,
        fills: [],
      },
    };
  };

type Reactor = {
  readonly wizard: Partial<Parameters<typeof characterSeed>[0]>;
  readonly spells?: Parameters<typeof fighterBattle>[0]["wizardSpells"];
  readonly takes: (state: BattleState) => BattleInterruptDecision;
  /** What the Reaction, once taken, does to the hit. */
  readonly makes: "a miss" | "less damage" | "no difference";
};

/** The Reactions that the Wizard has to its own hits. */
const REACTORS = {
  Shield: {
    wizard: {},
    spells: [spellRecord("shield")],
    takes: (state) => castReactionSpell(wizardId, state),
    makes: "a miss",
  },
  "Cutting Words": {
    wizard: {
      classLevels: [
        { className: "bard", level: 3 },
        { className: "wizard", level: 1 },
      ],
      resources: [cuttingWordsResource({ unit: cuttingWords })],
      characterUnitRefs: [
        {
          unit: cuttingWords,
          supportProfiles: ["reactionRollOrDamageReduction"],
        },
      ],
    },
    takes: takesModifier("attackRollReduction", cuttingWords.id),
    makes: "a miss",
  },
  "Uncanny Dodge": {
    wizard: {
      unitFeatures: [
        characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
          { className: "rogue", level: classLevel(5) },
        ]),
      ],
      characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
    },
    takes: takesModifier("attackDamageReduction", "rogue_uncanny_dodge"),
    makes: "less damage",
  },
  "a readied spell": {
    // The Wizard's turn comes first.
    wizard: {
      initiative: 30,
      spellcasting: wizardSpellcasting({
        cantrips: [spellRecord(RAY_OF_FROST)],
        preparedSpells: [],
      }),
    },
    takes: releasesRay(wizardId),
    makes: "no difference",
  },
} as const satisfies Record<string, Reactor>;
type ReactorName = keyof typeof REACTORS;

/** A hit on the Wizard's Armor Class that a Reaction can turn into a miss. */
const HIT = { total: 14, naturalD20: 10 } as const;
const GOBLIN_HIT = { total: 15, naturalD20: 11 } as const;
const CRITICAL_HIT = { total: 24, naturalD20: 20 } as const;

type Play = {
  readonly route: Route;
  readonly reactor: ReactorName;
  readonly takes: boolean;
  readonly roll?: typeof HIT | typeof CRITICAL_HIT;
  readonly defense?: "none";
  /** The Fighter's weapon has the Graze mastery property. */
  readonly grazes?: true;
  /** The Wizard has a Ray of Frost readied, so it concentrates. */
  readonly concentrates?: true;
  /** A bystander releases this at the Wizard, at the first hit on it. */
  readonly bystanderReleases?: ReadiedSpell;
  /** What each d6 shows, at each roll for the duplicates. */
  readonly duplicateDice?: readonly number[];
};

function battleFor(play: Play): BattleRuntimeSession {
  const { route, reactor, defense, grazes, concentrates, bystanderReleases } =
    play;
  const { wizard, spells }: Reactor = REACTORS[reactor];
  const followUp = followUpOf(route);
  const session = fighterBattle({
    sense: undefined,
    defenderId: wizardId,
    defense: defense ?? "mirrorImage",
    wizardSpells: spells ?? [],
    wizard: concentrates
      ? {
          initiative: 30,
          spellcasting: wizardSpellcasting({
            cantrips: [spellRecord(RAY_OF_FROST)],
            preparedSpells: spells ?? [],
          }),
        }
      : bystanderReleases === GUIDING_BOLT
        ? // Enough to stay up after the bolt and the hit.
          { ...wizard, currentHp: 40, maxHp: 40 }
        : wizard,
    ...(grazes ? { fighter: grazeSeed } : {}),
    ...(route === "a monster's attack" ? { goblinInitiative: 25 } : {}),
    ...(route === "an Opportunity Attack" ? { fighterInitiative: 1 } : {}),
    ...(followUp === null ? {} : { followUp }),
    ...(bystanderReleases ? { others: [bystander()] } : {}),
  });
  if (bystanderReleases) return holds(session, bystanderId, bystanderReleases);
  return reactor === "a readied spell" || concentrates
    ? holds(session, wizardId, RAY_OF_FROST)
    : session;
}

const bystander = () =>
  characterSeed({
    combatantId: bystanderId,
    displayName: "Bystander",
    initiative: 40,
    attack: null,
    spellcasting: wizardSpellcasting({
      cantrips: [spellRecord(RAY_OF_FROST)],
      preparedSpells: [spellRecord(GUIDING_BOLT)],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
  });

/** The holder readies the spell for an attack's hit, and ends its turn. */
function holds(
  session: BattleRuntimeSession,
  holderId: CombatantId,
  spellId: ReadiedSpell,
): BattleRuntimeSession {
  const { subject } = spellAct({ session, spellId });
  const held = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: holderId,
      procedureRef: subject.procedureRef,
      trigger: "attackHit",
    }),
  );
  const { state } = requireResolved(
    endTurn({ state: held.state, actorId: holderId }),
  );
  return battleRuntimeSessionForTest({ ...session, state });
}

const fighterAttackOf = (
  { route, grazes }: Pick<Play, "route" | "grazes">,
  state: BattleState,
) =>
  fighterAttackSubject(
    state,
    grazes
      ? GRAZE_WEAPON
      : followUpOf(route) === "Cleave"
        ? "Greataxe"
        : "Longsword",
  );

function actOf(play: Play, state: BattleState): BattleSubject {
  const { route } = play;
  if (route === "a monster's attack")
    return goblinAttackSubject(state, "Scimitar");
  if (route === "an Opportunity Attack")
    return { tag: "runtimeCommand", actorId: wizardId, command: "move" };
  return fighterAttackOf(play, state);
}

function played(play: Play) {
  const { route, reactor, takes, roll = HIT, duplicateDice = [] } = play;
  const session = battleFor(play);
  const subject = actOf(play, session.state);
  const followUp = followUpOf(route);
  const goesFirst = route.startsWith("a hit before") ? wizardId : goblinId;
  const goesSecond = goesFirst === wizardId ? goblinId : wizardId;
  const fighterSelection = () =>
    attackExecutionSelectionForSubjectForTest(
      fighterAttackOf(play, session.state),
    );
  let targets = 0;
  let duplicateRolls = 0;
  let concentrationSaves = 0;
  const targetFor = (
    hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  ): BattleFill => {
    const releaserId = hole.spellTargetSpatialFactRequest?.casterId;
    if (releaserId !== undefined)
      return spellTargetFill(
        hole,
        RAY_OF_FROST,
        releaserId,
        releaserId === wizardId ? goblinId : wizardId,
      );
    targets++;
    if (followUp === null)
      return attackTargetFill(
        hole,
        route === "a monster's attack" ? goblinId : fighterId,
        wizardId,
      );
    return targets === 1
      ? attackTargetFill(hole, fighterId, goesFirst)
      : followUpTargetFill(
          hole,
          followUp,
          goesSecond,
          fighterSelection(),
          goesFirst,
        );
  };
  const answer = (hole: BattleHole): BattleFill => {
    if (hole.kind === "targetChoice") return targetFor(hole);
    if (hole.kind === "attackRoll")
      return attackRollFill(
        hole,
        followUp !== null && (targets === 1) === (goesFirst === goblinId)
          ? GOBLIN_HIT
          : roll,
      );
    if (hole.kind === "rolledDice") {
      const dice = Number(/(\d+)d/.exec(hole.label)?.[1]);
      const isForDuplicates = "duplicateHitInterceptionRoll" in hole;
      const shown = isForDuplicates
        ? (duplicateDice[duplicateRolls++] ?? 1)
        : 2;
      return damageRollFillWithGroups(hole, [
        Array.from({ length: dice }, () => DieRollResult(shown)),
      ]);
    }
    if (hole.kind === "triggeredUseDecision")
      return triggeredUseDecisionFill(hole, "use");
    if (hole.kind === "unitFeatureDecision")
      return unitFeatureDecisionFill(hole, "use");
    if (hole.kind === "movement")
      return movementFill(hole, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: fighterId,
            distanceFeet: movementFeet(5),
            ...fighterSelection(),
          },
        ],
      });
    if (hole.kind === "concentrationSavingThrow") {
      concentrationSaves++;
      return {
        kind: hole.kind,
        holeId: hole.holeId,
        value: {
          succeeded: true,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(18) },
        },
      };
    }
    throw new Error(`Nobody answers ${hole.kind}.`);
  };
  let windowsAtTheWizard = 0;
  const decide = (
    responderId: CombatantId,
    state: BattleState,
  ): BattleInterruptDecision => {
    if (responderId === fighterId) return takesOpportunityAttack(state);
    const frame = state.interruptStack.at(-1);
    const isAtTheWizard =
      frame?.kind === "interruptCheckpoint" &&
      frame.frame.trigger === "attackHit" &&
      frame.frame.targetId === wizardId;
    if (!isAtTheWizard) return nobodyReacts(responderId);
    if (responderId === bystanderId) return releasesRay(bystanderId)(state);
    windowsAtTheWizard++;
    return takes ? REACTORS[reactor].takes(state) : nobodyReacts(responderId);
  };
  const { outcome, state } = castThroughReactions({
    session,
    subject,
    answer,
    decide,
    reopen: reopenedCast,
  });
  const wizard = state.combatants.get(wizardId);
  return {
    outcome,
    duplicateRolls,
    concentrationSaves,
    windowsAtTheWizard,
    lost:
      Number(session.state.combatants.get(wizardId)?.hp) - Number(wizard?.hp),
    duplicates: wizard?.activeEffects.flatMap((effect) =>
      effect.kind === "duplicateHitInterception"
        ? [effect.remainingDuplicates]
        : [],
    ),
    nextRollHasAdvantage:
      wizard?.activeEffects.some(
        ({ kind }) => kind === "nextAttackRollAgainstSelf",
      ) === true,
    wizardReacted: wizard?.reactionAvailable === false,
    attackerReacted:
      state.combatants.get(fighterId)?.reactionAvailable === false,
  };
}

/** The Fighter takes the Opportunity Attack that the Wizard's move offers it. */
function takesOpportunityAttack(state: BattleState): BattleInterruptDecision {
  const choice = battleFrontierInterruptDecisionForState(state)?.choices.find(
    (candidate) =>
      candidate.kind === "nestedProcedure" &&
      candidate.subject.command === "opportunityAttack",
  );
  if (choice?.kind !== "nestedProcedure")
    throw new Error("Expected the Fighter's Opportunity Attack.");
  return {
    kind: "resolve",
    responderId: fighterId,
    choice: opportunityAttackProcedureSelectionForTest(choice),
  };
}

const PLAYS = ROUTES.flatMap((route) =>
  (Object.keys(REACTORS) as ReactorName[])
    // On its own turn the Wizard no longer holds a spell.
    .filter(
      (reactor) =>
        route !== "an Opportunity Attack" || reactor !== "a readied spell",
    )
    .flatMap((reactor) =>
      [true, false].map((takes) => ({
        route,
        reactor,
        takes,
        answer: takes ? "taken" : "declined",
      })),
    ),
);

describe("a weapon's hit that no duplicate of Mirror Image takes", () => {
  it.each(PLAYS)("$route goes on after $reactor is $answer", (play) => {
    const plain = played({ ...play, defense: "none" });
    const result = played(play);
    expect(plain).toMatchObject({ duplicateRolls: 0, windowsAtTheWizard: 1 });
    expect(result).toEqual({ ...plain, duplicateRolls: 1, duplicates: [3] });
    const { makes }: Reactor = REACTORS[play.reactor];
    if (play.takes && makes === "a miss") expect(result.lost).toBe(0);
    else expect(result.lost).toBeGreaterThan(0);
    expect(result.wizardReacted).toBe(play.takes);
  });

  it.each(ROUTES)(
    "%s deals a Critical Hit's dice after the window",
    (route) => {
      const play = { route, reactor: "Shield", takes: false } as const;
      const critical = played({ ...play, roll: CRITICAL_HIT });
      expect(critical).toEqual({
        ...played({ ...play, roll: CRITICAL_HIT, defense: "none" }),
        duplicateRolls: 1,
        duplicates: [3],
      });
      expect(critical.lost).toBeGreaterThan(played(play).lost);
    },
  );
});

describe("a weapon's hit during which another spell strikes a duplicate", () => {
  it.each(ROUTES)("%s still deals its damage", (route) => {
    const play = { route, reactor: "Shield", takes: false } as const;
    const { lost, duplicateRolls } = played(play);
    expect(
      played({
        ...play,
        bystanderReleases: RAY_OF_FROST,
        duplicateDice: [1, 6],
      }),
    ).toMatchObject({
      outcome: "settled",
      lost,
      duplicateRolls: duplicateRolls + 1,
      duplicates: [2],
    });
  });
});

// spells.md:2993, Guiding Bolt: "the next attack roll made against it before the end
// of your next turn has Advantage." The attack at whose hit the bolt strikes has made
// its roll, so it doesn't use that up.
describe("a weapon's hit during which a Guiding Bolt strikes the same creature", () => {
  it.each(ROUTES)("%s leaves the bolt's Advantage", (route) => {
    expect(
      played({
        route,
        reactor: "Shield",
        takes: false,
        defense: "none",
        bystanderReleases: GUIDING_BOLT,
      }),
    ).toMatchObject({ outcome: "settled", nextRollHasAdvantage: true });
  });
});

// equipment.md:100, Graze: "If your attack roll with this weapon misses a creature,
// you can deal damage to that creature equal to the ability modifier you used to
// make the attack roll."
describe("Graze after Shield made a hit past Mirror Image miss", () => {
  it.each([
    { route: "a character's attack", concentrates: true },
    // The Wizard moves on its own turn, when it no longer holds a spell.
    { route: "an Opportunity Attack" },
  ] as const)("$route goes on to its damage", (event) => {
    const play = {
      ...event,
      reactor: "Shield",
      takes: true,
      grazes: true,
    } as const;
    const result = played(play);
    expect(result).toEqual({
      ...played({ ...play, defense: "none" }),
      duplicateRolls: 1,
      duplicates: [3],
    });
    expect(result).toMatchObject({ outcome: "settled", lost: 3 });
    expect(result.concentrationSaves).toBe("concentrates" in event ? 1 : 0);
  });
});

describe("a roll for duplicates that nobody asked for", () => {
  const duplicatesRollOf = (route: "Attack" | "Cleave" | "Horde Breaker") => {
    const { table, subject, roll } = attackOnWizard(route);
    return damageRollFillWithGroups(
      table.hole(
        table.answer(subject, attackRollFill(roll, HIT)),
        "rolledDice",
      ),
      [[1, 1, 1].map(DieRollResult)],
    );
  };

  it("is refused after the window, and the attack goes on", () => {
    const stray = duplicatesRollOf("Attack");
    const { table, subject, roll } = attackOnWizard("Attack", {
      wizardSpells: [spellRecord("shield")],
      defense: "none",
    });
    table.answer(subject, attackRollFill(roll, HIT));
    const pending = battleFrontierInterruptDecisionForState(table.state());
    if (pending == null) throw new Error("Expected the Wizard's Shield.");
    const damage = table.hole(
      table.decide(
        interruptDecisionFill(pending.decisionHole, nobodyReacts(wizardId)),
      ),
      "rolledDice",
    );
    expect(table.refusal(subject, stray)).toBe(
      DUPLICATES_ROLL_NOT_ASKED_MESSAGE,
    );
    table.finish(
      subject,
      damageRollFillWithGroups(damage, [[DieRollResult(2)]]),
    );
  });

  it.each(["Cleave", "Horde Breaker"] as const)(
    "is refused before %s's attack roll, and the attack goes on",
    (route) => {
      const stray = duplicatesRollOf(route);
      const { table, subject, roll } = attackOnWizard(route, {
        defense: "none",
      });
      expect(table.refusal(subject, stray)).toBe(
        DUPLICATES_ROLL_NOT_ASKED_MESSAGE,
      );
      const damage = table.hole(
        table.answer(subject, attackRollFill(roll, HIT)),
        "rolledDice",
      );
      table.finish(
        subject,
        damageRollFillWithGroups(damage, [[DieRollResult(2)]]),
      );
    },
  );

  it("is no stray when it comes with the hit that asks for it", () => {
    const roll = duplicatesRollOf("Attack");
    const attack = attackOnWizard("Attack", {
      wizardSpells: [spellRecord("shield")],
    });
    const frontier = attack.table.answer(
      attack.subject,
      attackRollFill(attack.roll, HIT),
      roll,
    );
    expect(frontier.kind).toBe("interruptDecision");
  });
});

describe("a weapon's hit that a duplicate takes", () => {
  it.each(ROUTES)("%s opens no window at it", (route) => {
    expect(
      played({ route, reactor: "Shield", takes: true, duplicateDice: [6] }),
    ).toMatchObject({
      outcome: "settled",
      duplicateRolls: 1,
      windowsAtTheWizard: 0,
      lost: 0,
      duplicates: [2],
      wizardReacted: false,
    });
  });
});
