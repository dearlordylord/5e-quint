// spells.md:4709, Sanctuary: a creature that targets the warded one saves "or
// either choose a new target or lose the attack or spell", and "The spell ends
// if the warded creature makes an attack roll, casts a spell, or deals damage."
// A Fighter's readied attack that a ward turned to another creature stays on
// that creature, whatever becomes of the wards while a Reaction interrupts it
// (ASSUMPTIONS.md A226).
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  attackTargetDistanceSpatialFact,
  attackTargetSpatialFact,
  battleFrontierInterruptDecisionForState,
  characterSeed,
  chosenTargetFactsForTest,
  concentrationSavingThrowFill,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  damageRollFill,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  greataxeWeaponMasterySelections,
  masteryCleaveUnitRefs,
  movementFeet,
  readyDeclarationFillForTest,
  spellRecord,
  tacticalMasterReplacementUnitRefs,
  targetFill,
  testGrazeWeaponUnitRef,
  testGreataxeAttack,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  battleRuntimeContextForTest,
  battleRuntimeSessionForTest,
} from "./battle-runtime-session.test-support.ts";
import {
  interruptChoiceResponderId,
  type BattleInterruptDecision,
} from "./battle-state-execution.ts";
import { battleWithCreature } from "./battle-reducer/battle-with-creature.ts";
import { removeCombatantsFromBattle } from "./battle-reducer/combatant-removal.ts";
import { battleTable } from "./battle-table.test-support.ts";
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { Hp } from "@dnd/shared/types";
import { combatantId } from "./identity.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
  CombatantId,
} from "./index.ts";
import { grazeSeed } from "./reaction-attack.test-support.ts";
import {
  hellishRebukeCaster,
  rebukerId,
  sanctuaryCleric,
  sanctuaryClericId,
  wardSaveFill,
  withSanctuaryOn,
} from "./sanctuary-reaction-attacks.test-support.ts";
import {
  castReactionSpell,
  castThroughReactions,
  nobodyReacts,
  reopenedCast,
  restoredCast,
  savedCast,
  type PendingCast,
} from "./spell-cast-reactions.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

const countererId = combatantId("counterspell-caster");
const shielderId = combatantId("shield-caster");
const bardId = combatantId("cutting-words-bard");

const reactionCaster = (
  id: CombatantId,
  spell: "counterspell" | "shield",
  initiative: number,
) =>
  characterSeed({
    combatantId: id,
    displayName: String(id),
    initiative,
    attack: null,
    currentHp: 60,
    maxHp: 60,
    spellcasting: wizardSpellcasting({
      className: "wizard",
      cantrips: [],
      preparedSpells: [spellRecord(spell)],
      spellSlots: [{ spellLevel: 3, count: 3 }],
    }),
  });

function cuttingWordsBard() {
  const unit = cuttingWordsDamageOnlyUnit();
  return characterSeed({
    combatantId: bardId,
    displayName: "Bard",
    initiative: 1,
    attack: null,
    classLevels: [{ className: "bard", level: 3 }],
    resources: [cuttingWordsResource({ unit })],
    characterUnitRefs: [
      { unit, supportProfiles: ["reactionRollOrDamageReduction"] },
    ],
  });
}

const GRAZE_WEAPON = String(testGrazeWeaponUnitRef().unit.id);
const WEAPONS = {
  graze: { name: GRAZE_WEAPON, seed: grazeSeed },
  cleave: {
    name: "Greataxe",
    seed: {
      characterUnitRefs: masteryCleaveUnitRefs(),
      weaponMasteries: greataxeWeaponMasterySelections(),
      attack: testGreataxeAttack(),
    },
  },
  // Tactical Master replaces Graze with Slow.
  slow: {
    name: GRAZE_WEAPON,
    seed: {
      ...grazeSeed,
      characterUnitRefs: [
        ...grazeSeed.characterUnitRefs,
        ...tacticalMasterReplacementUnitRefs(),
      ],
    },
  },
} as const;

/** The die of each damage roll. With the Fighter's modifier, 7 damage. */
const DAMAGE_DIE = 4;
const HIT_DAMAGE = 7;

type Play = {
  readonly weapon?: keyof typeof WEAPONS;
  /** The first of these is the creature the attack is released at. */
  readonly warded: readonly [CombatantId, ...CombatantId[]];
  /** Where each failed save turns the attack. A creature not named is hit. */
  readonly turns: Readonly<Record<string, CombatantId>>;
  readonly reacts: readonly CombatantId[];
  /** Cleave's second target. */
  readonly cleaves?: CombatantId;
  readonly withBard?: boolean;
  readonly reopen?: (pending: PendingCast) => PendingCast;
};

const lostHitPoints = (before: BattleState, after: BattleState) =>
  Object.fromEntries(
    [...before.combatants].flatMap(([id, { hp }]) => {
      const lost = Number(hp) - Number(after.combatants.get(id)?.hp ?? 0);
      return lost === 0 ? [] : [[id, lost]];
    }),
  );

/**
 * The Fighter readies its attack and ends its turn, and the Goblin reports the
 * trigger. The Fighter releases the attack at the first warded creature.
 */
function releasesReadiedAttack(play: Play) {
  const { name, seed } = WEAPONS[play.weapon ?? "graze"];
  const unwarded = fighterVsGoblinBattle({
    ...seed,
    others: [
      sanctuaryCleric(),
      hellishRebukeCaster(),
      reactionCaster(countererId, "counterspell", 3),
      reactionCaster(shielderId, "shield", 2),
      ...(play.withBard === true ? [cuttingWordsBard()] : []),
    ],
  });
  const before = play.warded.reduce(
    (state, id) => withSanctuaryOn(state, id),
    unwarded,
  );
  const selection = attackExecutionSelectionForSubjectForTest(
    fighterAttackSubject(before, name),
  );
  const beside = (id: CombatantId) =>
    attackTargetDistanceSpatialFact(fighterId, id, selection, movementFeet(5));
  const [first] = play.warded;
  const questions: BattleHole[] = [];

  const answerTarget = (
    hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  ): BattleFill => {
    const isCleave =
      hole.targetSpatialFactRequest?.kind ===
      "cleaveSecondTargetWithin5FeetOfFirstTarget";
    if (isCleave && play.cleaves !== undefined) {
      return targetFill(hole, play.cleaves, [
        attackTargetSpatialFact(fighterId, play.cleaves, selection),
        ...chosenTargetFactsForTest(hole, play.cleaves),
      ]);
    }
    return hole.attack === undefined
      ? spellTargetFill(hole, "", countererId, shielderId)
      : {
          kind: "targetSpatialFacts",
          holeId: hole.holeId,
          spatialFacts: [beside(first)],
        };
  };
  const answerWard = (
    hole: Extract<
      BattleHole,
      { readonly kind: "targetingSaveInterdictionOutcome" }
    >,
  ): BattleFill => {
    const newTargetId = play.turns[hole.wardedCombatantId];
    return wardSaveFill(
      hole,
      newTargetId === undefined
        ? "passes"
        : {
            newTargetId,
            spatialFacts: [
              beside(newTargetId),
              ...(newTargetId === rebukerId
                ? damageSourceFactsAsAsked(hole, {
                    nearSourceId: fighterId,
                    reactorIds: [rebukerId],
                    reactorSeesSource: true,
                  })
                : []),
            ],
          },
    );
  };
  const answer = (hole: BattleHole): BattleFill => {
    questions.push(hole);
    switch (hole.kind) {
      case "targetChoice":
        return answerTarget(hole);
      case "targetingSaveInterdictionOutcome":
        return answerWard(hole);
      case "unitFeatureDecision":
        return unitFeatureDecisionFill(
          hole,
          play.weapon === "slow" ? "slow" : "use",
        );
      case "triggeredUseDecision":
        return triggeredUseDecisionFill(hole, "use");
      case "attackRoll":
        return attackRollFill(hole, { total: 25, naturalD20: 15 });
      case "rolledDice":
        return damageRollFillWithGroups(hole, [[DAMAGE_DIE]]);
      case "savingThrowOutcome":
        return savingThrowOutcomeFill(hole, [
          { targetId: shielderId, succeeded: false, withoutRoll: true },
        ]);
      case "concentrationSavingThrow":
        return concentrationSavingThrowFill(hole, true);
      case "targetSpatialFacts":
        return {
          kind: "targetSpatialFacts",
          holeId: hole.holeId,
          spatialFacts:
            "spellCastReactionRequests" in hole
              ? hole.spellCastReactionRequests.map(
                  ({ requiresVisibleCaster: _asked, ...fact }) => ({
                    ...fact,
                    reactorCanSeeCaster: true,
                  }),
                )
              : [],
        };
      default:
        throw new Error(`Unexpected question ${hole.kind}: ${hole.label}`);
    }
  };
  const decide = (
    responderId: CombatantId,
    pending: BattleState,
  ): BattleInterruptDecision => {
    if (responderId === fighterId) {
      return {
        kind: "resolve",
        responderId,
        choice: {
          kind: "releaseReadiedAttack",
          targetId: first,
          procedureRef: selection.procedureRef,
          fills: [],
        },
      };
    }
    if (!play.reacts.includes(responderId)) return nobodyReacts(responderId);
    const choice = battleFrontierInterruptDecisionForState(
      pending,
    )?.choices.find(
      (offered) => interruptChoiceResponderId(offered) === responderId,
    );
    if (choice?.kind === "reactionModifier") {
      return {
        kind: "resolve",
        responderId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: choice.modifier.procedureRef,
          modifierKind: choice.modifier.kind,
          fills: choice.initialHoles.map((hole) => damageRollFill(hole, 3)),
        },
      };
    }
    const cast = castReactionSpell(responderId, pending);
    if (
      cast.kind !== "resolve" ||
      cast.choice.kind !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected a Reaction spell.");
    }
    return {
      ...cast,
      choice: {
        ...cast.choice,
        fills: (choice?.initialHoles ?? []).flatMap((hole) =>
          hole.kind === "targetSpatialFacts" ? [answer(hole)] : [],
        ),
      },
    };
  };

  const table = battleTable(
    battleRuntimeSessionForTest({
      state: before,
      context: battleRuntimeContextForTest(new Map()),
    }),
  );
  const ready = { tag: "action", actorId: fighterId, action: "ready" } as const;
  const declaration = table.hole(table.answer(ready), "readyDeclaration");
  const response = declaration.responseChoices.find(
    (offered) =>
      offered.kind === "attack" &&
      offered.selection.procedureRef === selection.procedureRef,
  );
  if (response === undefined) throw new Error("Expected the Ready attack.");
  table.finish(
    ready,
    readyDeclarationFillForTest(declaration, "it comes near", response),
  );
  table.finish({
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "endTurn",
  });
  const played = castThroughReactions({
    session: battleRuntimeSessionForTest({
      state: table.state(),
      context: battleRuntimeContextForTest(new Map()),
    }),
    subject: {
      tag: "runtimeCommand",
      actorId: goblinId,
      command: "reportReadyTrigger",
      readiedActorId: fighterId,
    },
    answer,
    decide,
    ...(play.reopen === undefined ? {} : { reopen: play.reopen }),
  });
  const asked = (kind: BattleHole["kind"]) =>
    questions.filter((hole) => hole.kind === kind).length;
  return {
    ...played,
    before,
    lost: lostHitPoints(before, played.state),
    wardSaves: asked("targetingSaveInterdictionOutcome"),
    attackRolls: asked("attackRoll"),
  };
}

/** The attack is over, and its Reaction and readied response are spent. */
function expectSpentOnce(done: ReturnType<typeof releasesReadiedAttack>) {
  expect(done.outcome).toBe("settled");
  expect(done.state.interruptStack).toEqual([]);
  expect(done.state.readiedResponses.has(fighterId)).toBe(false);
  expect(requireCombatant(done.state, fighterId).reactionAvailable).toBe(false);
}

const isWarded = (state: BattleState, id: CombatantId) =>
  requireCombatant(state, id).activeEffects.some(
    ({ kind }) => kind === "targetingSaveInterdiction",
  );

/** While a Reaction's window is open on the turned attack, the battle changes. */
const whileWindowIsOpen =
  (change: (state: BattleState) => BattleState) => (pending: PendingCast) => {
    const decision = battleFrontierInterruptDecisionForState(
      pending.session.state,
    );
    if (decision?.trigger !== "attackHit") return pending;
    const saved = savedCast(pending);
    return restoredCast({
      ...saved,
      sessions: saved.sessions.map((session) => ({
        ...session,
        state: change(session.state),
      })),
    } as typeof saved);
  };

const withHitPoints =
  (id: CombatantId, hp: number) =>
  (state: BattleState): BattleState => {
    const creature = requireCombatant(state, id);
    if (creature.positiveHpUnconscious !== null) {
      throw new Error("Expected a creature that isn't knocked out.");
    }
    return battleWithCreature(state, { ...creature, hp: Hp(hp) });
  };

describe.each([
  ["played on", undefined],
  ["saved and reopened before every answer", reopenedCast],
] as const)("a readied attack that a ward turned, %s", (_name, reopen) => {
  const reopened = reopen === undefined ? {} : { reopen };

  test.each([
    {
      name: "from the Counterspell caster",
      warded: [countererId],
      turns: { [countererId]: shielderId },
      saves: 1,
    },
    {
      name: "from the Goblin, then from the Counterspell caster",
      warded: [goblinId, countererId],
      turns: { [goblinId]: countererId, [countererId]: shielderId },
      saves: 2,
    },
    {
      name: "from the Counterspell caster, then from the Goblin",
      warded: [countererId, goblinId],
      turns: { [countererId]: goblinId, [goblinId]: shielderId },
      saves: 2,
    },
  ] as const)(
    "$name, stays on its new target when Counterspell ends the ward",
    ({ warded, turns, saves }) => {
      const done = releasesReadiedAttack({
        warded,
        turns,
        reacts: [shielderId, countererId],
        ...reopened,
      });
      expect(isWarded(done.state, countererId)).toBe(false);
      expect(done.lost).toEqual({ [shielderId]: HIT_DAMAGE });
      expect(done).toMatchObject({ wardSaves: saves, attackRolls: 1 });
      expectSpentOnce(done);
    },
  );

  test("hits a warded new target whose own ward ended with its Shield", () => {
    const done = releasesReadiedAttack({
      warded: [countererId, shielderId],
      turns: { [countererId]: shielderId },
      reacts: [shielderId, countererId],
      ...reopened,
    });
    expect(isWarded(done.state, shielderId)).toBe(false);
    expect(done.lost).toEqual({ [shielderId]: HIT_DAMAGE });
    expect(done).toMatchObject({ wardSaves: 2, attackRolls: 1 });
    expectSpentOnce(done);
  });

  // equipment.md, Cleave: "against a second creature within 5 feet of the
  // first". The first is the creature the attack was turned to.
  test("is followed by Cleave at the creature whose ward has ended", () => {
    const done = releasesReadiedAttack({
      weapon: "cleave",
      warded: [countererId],
      turns: { [countererId]: shielderId },
      reacts: [shielderId, countererId],
      cleaves: countererId,
      ...reopened,
    });
    expect(Object.keys(done.lost).sort()).toEqual(
      [countererId, shielderId].sort(),
    );
    expect(done).toMatchObject({ wardSaves: 1, attackRolls: 2 });
    expect(
      done.state.currentTurnResources.weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([fighterId]);
    expectSpentOnce(done);
  });

  test("moves again when its new target is warded too", () => {
    const done = releasesReadiedAttack({
      warded: [goblinId, sanctuaryClericId],
      turns: {
        [goblinId]: sanctuaryClericId,
        [sanctuaryClericId]: shielderId,
      },
      reacts: [],
      ...reopened,
    });
    expect(done.windows).toContain(shielderId);
    expect(done.lost).toEqual({ [shielderId]: HIT_DAMAGE });
    expectSpentOnce(done);
  });

  // classes.md, Cutting Words: a Reaction to the damage roll.
  test("has its damage lowered by Cutting Words", () => {
    const done = releasesReadiedAttack({
      warded: [goblinId],
      turns: { [goblinId]: shielderId },
      reacts: [bardId],
      withBard: true,
      ...reopened,
    });
    expect(done.windows).toContain(bardId);
    expect(done.lost).toEqual({ [shielderId]: HIT_DAMAGE - 3 });
    expectSpentOnce(done);
  });

  // equipment.md, Slow: it comes once the hit dealt damage, after the
  // Reaction to that damage (ASSUMPTIONS.md A90).
  test("slows its new target after Hellish Rebuke's window", () => {
    const done = releasesReadiedAttack({
      weapon: "slow",
      warded: [goblinId],
      turns: { [goblinId]: rebukerId },
      reacts: [],
      ...reopened,
    });
    expect(done.windows).toContain(rebukerId);
    expect(done.lost).toEqual({ [rebukerId]: HIT_DAMAGE });
    const slowed = (id: CombatantId) =>
      requireCombatant(done.state, id).activeEffects.length;
    expect(slowed(rebukerId)).toBe(1);
    expectSpentOnce(done);
  });
});

describe("a readied attack that a ward turned, when the battle changes during the Reaction to its hit", () => {
  const turned = {
    warded: [goblinId],
    turns: { [goblinId]: shielderId },
    reacts: [],
  } as const;

  test("hits its new target after the warded creature dropped to 0 Hit Points", () => {
    const done = releasesReadiedAttack({
      ...turned,
      reopen: whileWindowIsOpen(withHitPoints(goblinId, 0)),
    });
    expect(done.lost).toMatchObject({ [shielderId]: HIT_DAMAGE });
    expectSpentOnce(done);
  });

  test("ends on its new target that dropped to 0 Hit Points", () => {
    const done = releasesReadiedAttack({
      ...turned,
      reopen: whileWindowIsOpen(withHitPoints(shielderId, 0)),
    });
    expect(Number(requireCombatant(done.state, shielderId).hp)).toBe(0);
    expect(done.lost).toEqual({ [shielderId]: 60 });
    expectSpentOnce(done);
  });

  test.each([
    ["the warded creature", goblinId],
    ["its new target", shielderId],
  ])("ends without damage when %s leaves the battle", (_who, leaverId) => {
    let left: BattleState | null = null;
    releasesReadiedAttack({
      ...turned,
      reopen: (pending) => {
        const { state } = pending.session;
        const decision = battleFrontierInterruptDecisionForState(state);
        if (decision?.trigger === "attackHit") {
          left = Result.getOrThrow(
            removeCombatantsFromBattle({ state, combatantIds: [leaverId] }),
          );
        }
        return pending;
      },
    });
    if (left === null) throw new Error("Expected the Reaction window.");
    const after: BattleState = left;
    expect(after.interruptStack).toEqual([]);
    expect(after.subjectResolutionPhase).toEqual({ kind: "subjectSelection" });
    for (const [id, { hp, maxHp }] of after.combatants) {
      expect([id, hp]).toEqual([id, maxHp]);
    }
  });
});
